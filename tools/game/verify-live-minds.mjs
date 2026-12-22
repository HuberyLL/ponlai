// Checks how the page's islanders think: live or the stand-in, when they are down, and the pause.
//
// It plays packages/game/LiveMinds.ts and PauseHold.ts headless in node, over a made-up server for
// the minds (no network, no keys, nothing spent), and asserts what they promise:
// - defaults: the page's islanders think live in a player's page, and with the stand-in in the
//   test mode and in an automated browser, as the app layer tells; the `minds` URL option wins.
// - outage: each model's failures are counted apart: a language model that fails OUTAGE_AFTER times
//   in a row while the decision model answers takes the minds down, the game stops, and the minds
//   come up again (the game going on) once the server's check answers; fewer failures, or failures
//   with answers between, do not.
// - limit: the server's refusal for its spending limit takes the minds down at once, told as such
//   with the limit; they stay down while the check is refused for it.
// - pause: the pause the player wants is kept apart from the minds' hold: a pause menu or the
//   record opened while they are down puts back the player's pause once they are up, a game
//   installed while they are down waits; the menu and the record read the player's pause
//   (Game `wantsPaused`), never the simulation's own.
// - forget: what the islanders of a game read and answered is forgotten with a new game or a load,
//   an answer to the game before that comes later included.
// - own: with nothing chosen the islanders think with Sonnet where the server has a key for it, and
//   with DeepSeek where it has none; so does one whose choice has no key. Minds down from the
//   start come up with what there is a key for once the server says.
// - paid: a paid tier's models are offered and chosen only where the host says.
// - build: what only the dev server may run (DEV_ONLY: the minds' panel, the scripted minds, which
//   would ask nothing of a model but whose script and lines are no player's) is imported only under
//   a condition that opens with `import.meta.env.DEV &&` and has no `||`, so a player's build, where
//   the bundler knows the condition false, drops the import and the module's chunk. Read from the
//   source, no build made.
// Each part has planted faults (tools/game/planted-faults.mjs).
//
// Usage:
//   node tools/game/verify-live-minds.mjs [--only part] [--faults]
//
// Output: a line per part, the planted faults, then `verify-live-minds: all checks passed` with the
// count of assertions; a failed assertion prints node's assertion error on stderr.
//
// GPU lock and browser: neither. Cost: seconds, CPU only.
//
// Exit codes: 0 every assertion holds; 1 an assertion failed or an error; 2 a bad option.
import '../kit/help.mjs';
import { readFileSync } from 'node:fs';
import { assert } from '../kit/assert-count.mjs';
import { input } from './game-fixture.mjs';
import { checkParts } from './planted-faults.mjs';

const FAULTS = [
	[ 'defaults', 'LiveMinds.ts', 'return ! page.testMode && ! page.automated;', 'return ! page.automated;', /test mode/ ],
	[ 'defaults', 'LiveMinds.ts', 'return ! page.testMode && ! page.automated;', 'return ! page.testMode;', /automated/ ],
	[ 'defaults', 'LiveMinds.ts', 'if ( asked === \'live\' || asked === \'standin\' ) return asked === \'live\';', '', /option wins/ ],
	[ 'outage', 'LiveMinds.ts', 'this.failures.delete( model( request ) );', 'this.failures.clear();', /language model that fails/ ],
	[ 'outage', 'LiveMinds.ts', 'if ( n >= OUTAGE_AFTER ) this.goDown', 'if ( n > OUTAGE_AFTER ) this.goDown', /language model that fails/ ],
	[ 'outage', 'LiveMinds.ts', 'this.options.changed( null );', '', /up again/ ],
	[ 'limit', 'LiveMinds.ts', 'if ( limit !== null ) return this.goDown( { why: \'limit\', limit } );', '', /down at once/ ],
	[ 'limit', 'LiveMinds.ts', 'const down: MindsDown = limit !== null ? { why: \'limit\', limit } : this.down ?? { why: \'unreachable\' };', 'const down: MindsDown = { why: \'unreachable\' };', /refused for its limit/ ],
	[ 'pause', 'PauseHold.ts', 'return this.wish;', 'return this.target.paused;', /pause menu|record/ ],
	[ 'pause', 'PauseHold.ts', 'this.target.paused = this.wish || this.held;', 'this.target.paused = this.wish;', /hold stops the game/ ],
	[ 'pause', 'ui/Record.ts', 'this.resume = ! game.wantsPaused;', 'this.resume = ! game.sim.paused;', /reads the player's pause/ ],
	[ 'pause', 'front/Front.ts', 'this.heldPause = game.wantsPaused;', 'this.heldPause = game.sim.paused;', /reads the player's pause/ ],
	[ 'forget', 'LiveMinds.ts', 'if ( era !== this.era ) return;', '', /game before/ ],
	[ 'forget', 'LiveMinds.ts', 'this.told.clear();', '', /forgotten/ ],
	[ 'paid', 'LiveMinds.ts', 'offered.models.includes( MODELS[ id ] ) && ( this.options.paid || ! PAID_MODELS.includes( id ) )', 'offered.models.includes( MODELS[ id ] )', /paid tier/ ],
	[ 'paid', 'LiveMinds.ts', '&& ( this.options.paid || ! PAID_MODELS.includes( id ) ) && can( id )', '&& can( id )', /paid tier/ ],
	[ 'own', 'brain/Waking.ts', '[ \'claude-sonnet\', \'deepseek-flash\' ]', '[ \'deepseek-flash\', \'claude-sonnet\' ]', /Sonnet is the game's own/ ],
	[ 'own', 'brain/Waking.ts', 'DEFAULTS.find( can ) ?? DEFAULTS[ 0 ]', 'DEFAULTS[ 0 ]', /DeepSeek without a key/ ],
	[ 'own', 'LiveMinds.ts', ' && can( id ) ? id', ' ? id', /DeepSeek without a key/ ],
	[ 'own', 'LiveMinds.ts', 'this.offered = offered ?? this.offered;\n				return', 'return', /what there is a key for/ ],
	[ 'build', 'Game.ts', 'if ( import.meta.env.DEV && context.params.has( \'scriptedMinds\' ) )', 'if ( ( import.meta.env.DEV || context.params.has( \'debug\' ) ) && context.params.has( \'scriptedMinds\' ) )', /ScriptedMinds/ ],
	[ 'build', 'GameDebug.ts', 'if ( import.meta.env.DEV && ! this.minds && on ) {', 'if ( ! this.minds && on ) {', /MindsPanel/ ],
];

// the modules only the dev server may load, and the file of packages/game/ that imports each
const DEV_ONLY = [ [ 'Game.ts', 'ScriptedMinds.ts' ], [ 'GameDebug.ts', 'MindsPanel.ts' ] ];

// a file of packages/game/ as it reads, or with the planted fault n in it
const source = ( file, n ) => {

	const text = readFileSync( new URL( `../../packages/game/${ file }`, import.meta.url ), 'utf8' );
	return n !== undefined && FAULTS[ n ][ 1 ] === file ? text.replace( FAULTS[ n ][ 2 ], () => FAULTS[ n ][ 3 ] ) : text;

};

// the files that read the player's pause to put it back, and what they must read
const READERS = [ 'front/Front.ts', 'ui/Record.ts' ];

const query = ( q ) => ( { get: ( name ) => new URLSearchParams( q ).get( name ), has: ( name ) => new URLSearchParams( q ).has( name ) } );
const until = async ( f, what ) => {

	for ( let i = 0; i < 400 && ! f(); i ++ ) await new Promise( ( resolve ) => setTimeout( resolve, 2 ) );
	assert.ok( f(), what );

};

/** A made-up server for the minds: each route answers as `routes` says at the time (a status and
 * JSON, or a function of the request's body giving them, or a promise of them). */
function server( routes ) {

	const asked = [];
	const fetch = async ( url, init = {} ) => {

		const route = String( url ).split( '/m/' )[ 1 ], body = init.body ? JSON.parse( init.body ) : null;
		asked.push( route );
		const reply = await ( typeof routes[ route ] === 'function' ? routes[ route ]( body ) : routes[ route ] );
		return new Response( JSON.stringify( reply.json ), { status: reply.status } );

	};
	return { fetch, asked };

}

const OK = { status: 200, json: { ok: true } };
const OFFERED = { status: 200, json: { jev: true, models: [ 'anthropic:claude-sonnet-5-5', 'anthropic:claude-haiku-5-5', 'anthropic:claude-opus-5-5' ] } };
const DECIDED = { status: 200, json: { model: 'jev-1.16.0', choices: { next: { choice: 'a', probabilities: { a: 1 } } }, nouls: {}, usage: { input: 1, output: 1 }, dollars: 0 } };
const BUSY = ( model ) => ( { status: 502, json: { model, status: 529, what: 'HTTP 529' } } );
const LIMIT = ( model ) => ( { status: 402, json: { model, status: 402, what: 'the server has spent its limit', limit: 5 } } );
const REQUEST = { state: 's', questions: { next: { type: 'choice', instructions: 'i', criteria: { a: null } } } };
const WRITE = { model: 'anthropic:claude-sonnet-5-5', tools: {}, kept: [], settled: [], prompt: 'p' };

/** LiveMinds over a made-up server, its hold on a made-up simulation. */
function live( r, routes, more = {} ) {

	const { fetch, asked } = server( routes ), sim = { paused: false }, hold = new r.PauseHold( sim ), downs = [];
	const minds = new r.LiveMinds( { base: '/m/', fetch, chosen: () => 'claude-sonnet', paid: false, checkEvery: 1, changed: ( down ) => {

		downs.push( down );
		hold.hold( down !== null );

	}, ...more } );
	return { minds, sim, hold, downs, asked };

}

const settle = () => new Promise( ( resolve ) => setTimeout( resolve, 5 ) );
const fails = async ( ask ) => {

	try {

		await ask();
		return false;

	} catch {

		return true;

	}

};

const parts = {

	defaults: async ( r ) => {

		const player = { automated: false, testMode: false };
		assert.equal( r.livesMinds( query( '' ), player ), true, 'a player\'s page thinks live' );
		assert.equal( r.livesMinds( query( 'paused' ), { automated: false, testMode: true } ), false, 'the test mode plays with the stand-in' );
		assert.equal( r.livesMinds( query( '' ), { automated: true, testMode: false } ), false, 'an automated browser plays with the stand-in' );
		assert.equal( r.livesMinds( query( 'minds=live' ), { automated: true, testMode: true } ), true, 'the option wins: live' );
		assert.equal( r.livesMinds( query( 'minds=standin' ), player ), false, 'the option wins: the stand-in' );
		return 'live in a player\'s page; the stand-in in the test mode and an automated browser; the option wins';

	},

	outage: async ( r ) => {

		const routes = { offered: OFFERED, decide: DECIDED, write: BUSY( WRITE.model ), check: BUSY( WRITE.model ) };
		const { minds, sim, downs } = live( r, routes );
		await settle();
		// (the body asks far more often than the mind: every answer of the decision model between)
		for ( let n = 1; n < r.OUTAGE_AFTER; n ++ ) {

			for ( let k = 0; k < 5; k ++ ) await minds.decide( REQUEST );
			assert.ok( await fails( () => minds.write( WRITE ) ) );

		}
		assert.ok( minds.down === null && ! sim.paused, `${ r.OUTAGE_AFTER - 1 } failures in a row are not down yet` );
		await minds.decide( REQUEST );
		assert.ok( await fails( () => minds.write( WRITE ) ) );
		assert.ok( minds.down?.why === 'unreachable' && sim.paused, 'a language model that fails while the decision model answers takes the minds down, and the game stops' );
		await minds.decide( REQUEST );
		assert.ok( minds.down !== null && sim.paused, 'the decision model\'s answers do not bring it back' );
		routes.check = OK;
		await until( () => minds.down === null, 'the minds are up again once the check answers' );
		assert.ok( ! sim.paused && downs.at( - 1 ) === null, 'up again, and the game goes on' );
		// a failure between answers of its own model starts the count again
		let writes = 0;
		const second = live( r, { offered: OFFERED, decide: DECIDED, write: () => ++ writes % r.OUTAGE_AFTER === 0 ? DECIDED : BUSY( WRITE.model ), check: OK } );
		for ( let n = 0; n < 3 * r.OUTAGE_AFTER; n ++ ) await fails( () => second.minds.write( WRITE ) );
		assert.equal( second.minds.down, null, `${ r.OUTAGE_AFTER - 1 } failures, an answer, and again: not down` );
		return `a language model down after ${ r.OUTAGE_AFTER } failures in a row, whatever the decision model answers; up again with the check`;

	},

	limit: async ( r ) => {

		const routes = { offered: OFFERED, decide: DECIDED, write: LIMIT( WRITE.model ), check: LIMIT( 'the models' ) };
		const { minds, sim } = live( r, routes );
		assert.ok( await fails( () => minds.write( WRITE ) ) );
		assert.deepEqual( minds.down, { why: 'limit', limit: 5 }, 'the server\'s spending limit takes the minds down at once, with the limit' );
		assert.ok( sim.paused, 'and the game stops' );
		await new Promise( ( resolve ) => setTimeout( resolve, 20 ) );
		assert.deepEqual( minds.down, { why: 'limit', limit: 5 }, 'still down while the check is refused for its limit' );
		// down for want of an answer, then refused for the limit: told as the limit
		const other = live( r, { offered: OFFERED, decide: BUSY( 'jev-1.16.0' ), write: DECIDED, check: BUSY( 'the models' ) } );
		for ( let n = 0; n < r.OUTAGE_AFTER; n ++ ) await fails( () => other.minds.decide( REQUEST ) );
		assert.equal( other.minds.down?.why, 'unreachable' );
		const refused = { status: 402, json: { model: 'the models', status: 402, what: 'limit', limit: 3 } };
		other.minds[ 'remote' ].check = async () => {

			throw new r.ModelError( 'the models', refused.json.status, refused.json.what, refused.json.limit );

		};
		await until( () => other.minds.down?.why === 'limit', 'a check refused for its limit is told as the limit' );
		routes.check = OK;
		other.minds[ 'remote' ].check = async () => {};
		await until( () => minds.down === null && other.minds.down === null, 'both up once the check answers' );
		return 'the spending limit down at once, told with its limit, kept while the check is refused for it';

	},

	pause: async ( r, fault ) => {

		// the pause menu opened while down: what it puts back is the player's pause
		const sim = { paused: false }, hold = new r.PauseHold( sim );
		hold.hold( true );
		assert.ok( sim.paused, 'the minds\' hold stops the game' );
		const heldPause = hold.wanted;
		hold.want( true );
		hold.want( heldPause );
		hold.hold( false );
		assert.equal( sim.paused, false, 'the pause menu opened while down puts back the player\'s pause: the game goes on once up' );
		// the record opened while down: up again, the game waits behind it until it closes
		hold.hold( true );
		const resume = ! hold.wanted;
		hold.want( true );
		hold.hold( false );
		assert.equal( sim.paused, true, 'up again while the record is open: the game waits behind it' );
		if ( hold.wanted && resume ) hold.want( false );
		assert.equal( sim.paused, false, 'and goes on once the record closes' );
		// the player pauses while down: still paused once up
		hold.hold( true );
		hold.want( true );
		hold.hold( false );
		assert.equal( sim.paused, true, 'the player\'s pause while down holds once up' );
		// a game installed while down waits, its own pause the player's
		hold.want( false );
		hold.hold( true );
		const next = { paused: false };
		hold.install( next );
		assert.ok( next.paused && ! hold.wanted, 'a game installed while the minds are down waits, and the hold holds the game' );
		hold.hold( false );
		assert.equal( next.paused, false );
		// the menu and the record read the player's pause, never the simulation's own
		for ( const file of READERS ) {

			let text = readFileSync( new URL( `../../packages/game/${ file }`, import.meta.url ), 'utf8' );
			const f = fault === undefined ? null : FAULTS[ fault ];
			if ( f && f[ 1 ] === file ) text = text.replace( f[ 2 ], f[ 3 ] );
			assert.ok( ! /game\.sim\.paused/.test( text ) && text.includes( 'game.wantsPaused' ), `${ file } reads the player's pause (Game wantsPaused), never the simulation's own` );

		}
		return 'the player\'s pause apart from the minds\' hold: the pause menu, the record, the player\'s own pause and a game installed while down';

	},

	forget: async ( r ) => {

		const sim = r.newGame( input, { seed: 3 } ), [ a ] = sim.state.villagers, p = r.perceive( sim, a );
		const first = ( body ) => ( { status: 200, json: { model: 'jev-1.16.0', choices: { next: { choice: Object.keys( body.questions.next.criteria )[ 0 ], probabilities: {} } }, nouls: {}, usage: { input: 1, output: 1 }, dollars: 0.001 } } );
		let release = null;
		const routes = { offered: OFFERED, decide: first, write: DECIDED, check: OK };
		const { minds } = live( r, routes );
		await minds.brain.choose( p, a.id );
		assert.ok( minds.told.get( a.id )?.choice, 'a decision is kept for the panel' );
		minds.forget();
		assert.equal( minds.told.size, 0, 'a new game or a load: what was kept is forgotten' );
		// an answer to the game before, come after
		routes.decide = ( body ) => new Promise( ( resolve ) => release = () => resolve( first( body ) ) );
		const late = minds.brain.choose( p, a.id );
		await until( () => release !== null, 'asked' );
		minds.forget();
		release();
		await late;
		assert.equal( minds.told.size, 0, 'an answer to the game before is not kept' );
		assert.ok( minds.dollars > 0.0015, 'what it cost is counted all the same' );
		return 'forgotten with a new game or a load, an answer to the game before included';

	},

	build: async ( r, n ) => {

		for ( const [ file, module ] of DEV_ONLY ) {

			const lines = source( file, n ).split( '\n' ), at = lines.flatMap( ( line, i ) => line.includes( `import( './${ module }' )` ) ? [ i ] : [] );
			assert.equal( at.length, 1, `${ file } imports ${ module } once` );
			// the nearest `if (` at or above the import, and its condition up to the line's end
			let i = at[ 0 ];
			while ( i >= 0 && ! /\bif \(/.test( lines[ i ] ) ) i --;
			const condition = i < 0 ? '' : lines[ i ].slice( lines[ i ].search( /\bif \(/ ) );
			assert.ok( /^if \( import\.meta\.env\.DEV && /.test( condition ) && ! condition.includes( '||' ), `${ module } is imported only under import.meta.env.DEV && (no ||), so a player's build drops it: ${ condition.trim() || 'no condition' }` );

		}
		return `${ DEV_ONLY.map( ( [ , module ] ) => module ).join( ', ' ) } imported only under the dev server's switch`;

	},

	own: async ( r ) => {

		const DEEPSEEK = 'deepseek:deepseek-flash', SONNET = 'anthropic:claude-sonnet-5-5', standard = r.defaultChoice();
		const withKeys = ( ...models ) => ( { status: 200, json: { jev: true, models } } );
		const think = async ( offered, chosen = standard ) => {

			const { minds } = live( r, { offered, decide: DECIDED, write: DECIDED, check: OK }, { chosen: () => chosen } );
			await settle();
			return [ minds.model(), minds.choice(), minds.choices() ];

		};
		assert.deepEqual( await think( withKeys( DEEPSEEK, SONNET ) ), [ SONNET, 'claude-sonnet', [ 'claude-sonnet', 'deepseek-flash' ] ], 'with nothing chosen, Sonnet is the game\'s own' );
		assert.deepEqual( await think( withKeys( DEEPSEEK ) ), [ DEEPSEEK, 'deepseek-flash', [ 'deepseek-flash' ] ], 'and DeepSeek without a key for it, which the menu names' );
		assert.equal( ( await think( withKeys( DEEPSEEK, SONNET ), 'deepseek-flash' ) )[ 0 ], DEEPSEEK, 'DeepSeek where the player chose it' );
		assert.equal( ( await think( withKeys( DEEPSEEK, SONNET ), 'gpt-sol' ) )[ 0 ], SONNET, 'a choice there is no key for: the game\'s own' );
		// a server that was not there at first, and has no key for Sonnet
		const routes = { offered: BUSY( 'x' ), decide: DECIDED, write: BUSY( SONNET ), check: ( { model } ) => model === DEEPSEEK ? OK : BUSY( model ) };
		const { minds } = live( r, routes, { chosen: () => standard } );
		for ( let n = 0; n < r.OUTAGE_AFTER; n ++ ) await fails( () => minds.write( { ...WRITE, model: minds.model() } ) );
		assert.equal( minds.down?.why, 'unreachable' );
		routes.offered = withKeys( DEEPSEEK );
		await until( () => minds.down === null, 'minds down from the start come up with what there is a key for' );
		assert.equal( minds.model(), DEEPSEEK );
		return 'Sonnet where there is a key for it, else DeepSeek; down from the start, up with what there is a key for';

	},

	paid: async ( r ) => {

		const plain = live( r, { offered: OFFERED, decide: DECIDED, write: DECIDED, check: OK }, { chosen: () => 'claude-opus' } );
		await settle();
		assert.ok( ! plain.minds.choices().includes( 'claude-opus' ) && plain.minds.choices().includes( 'claude-haiku' ), 'a paid tier\'s model is not offered' );
		assert.equal( plain.minds.model(), 'anthropic:claude-sonnet-5-5', 'nor thought with when chosen before: the paid tier' );
		const dev = live( r, { offered: OFFERED, decide: DECIDED, write: DECIDED, check: OK }, { chosen: () => 'claude-opus', paid: true } );
		await settle();
		assert.ok( dev.minds.choices().includes( 'claude-opus' ) && dev.minds.model() === 'anthropic:claude-opus-5-5', 'offered and chosen where the host says: the paid tier' );
		return 'a paid tier\'s models only where the host offers them';

	},

};

await checkParts( {
	tool: 'verify-live-minds', faults: FAULTS, parts, own: [],
	files: [ 'sim/Sim.ts', 'sim/agent.ts', 'ui/i18n/catalogue.ts', 'brain/Jev.ts', 'brain/ModelError.ts', 'brain/Waking.ts', 'brain/Reading.ts', 'brain/Brain.ts', 'brain/Remote.ts', 'LiveMinds.ts', 'PauseHold.ts' ],
} );
// (the minds a planted fault left down go on asking the made-up server whether they are back)
process.exit( 0 );
