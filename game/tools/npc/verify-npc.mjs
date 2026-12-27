// Checks the NPCs' AI without a network: what it reads, what comes of its answers, who is asked when.
//
// What real models answer is judged by reading. This holds what must be so whatever they answer. Run
// it after a change to game/npc/. The answers here are made up (scripted-brain.mjs) or the
// check's own.
//
// Usage:
//   node game/tools/npc/verify-npc.mjs [--only part] [--faults]
//
// Options:
//   --only PART   only the part named (a name below)
//   --faults      its planted faults too: they prove the check, slowly (tools/kit/planted-faults.mjs)
//
// The parts, each a set of promises:
// - reading: over perceptions kept from played days (perceptions.json), in each language: everything
//   either model reads is in that language; it names no id; it never says game, role, player,
//   assistant, model or output, nor speaks to the NPC as "you"; it gives no weight in kilograms and
//   leaves no place in a sentence unfilled; the page's parts stand under their titles in order.
// - words: each kind registered (sample.ts), state and cause of death has its words in each language.
// - minds: in a small world (little-world.mjs): words reach who is near and teach a name said by its
//   bearer; the player's words wait for quiet and are answered in a talk; one of those within
//   hearing thinks at a time; a thought said over is void and thought again; a mind that fails is
//   asked again later each time; a refused call changes nothing; what is remembered grows old.
// - days: the scripted brain plays the small world with late answers: talks open and end, nothing is
//   left unanswered, and the same world plays the same again.
// - asking: what the decision model's choice means, and how a failing model is held back.
// - keys: no key reaches a body, an answer, an error or a recording; what each vendor is sent, and
//   what of it is marked to be kept.
// - server: the page's header and origin, the models' statuses, prices and the spending limit.
// - outage, limit, forget, own, paid: the minds of a page (LiveMinds.ts): when they are down and up
//   again, what is kept of a game before, which model thinks.
//
// GPU lock and browser: neither; pure CPU, a few seconds. Exit codes: 0 all held; 1 one did not; 2 a
// bad option.
import '../../../tools/kit/help.mjs';
import '../../../tools/kit/qos.mjs';
import { readFileSync } from 'node:fs';
import { assert } from '../../../tools/kit/assert-count.mjs';
import { littleWorld } from './little-world.mjs';
import { checkParts } from '../../../tools/kit/planted-faults.mjs';
import { decide, write } from './scripted-brain.mjs';

/** [ part, file, text, what stands in its place, message ] (tools/kit/planted-faults.mjs) */
const FAULTS = [
	[ 'reading', 'page/Reading.ts', 'MARK.join( id ) : this.say( \'someone\' )', 'id : id', /names an id/ ],
	[ 'reading', 'page/Reading.ts', '[ ...OWN, \'actions\', \'now\' ]', '[ ...OWN, \'now\', \'actions\' ]', /in their order/ ],
	[ 'words', 'sample.ts', '{ id: \'unload\',', '{ id: \'drop\',', /no words for/ ],
	[ 'minds', 'mind/senses.ts', 'npc.knownNames.push( who as EntityId );', 'return;', /knows the name/ ],
	[ 'minds', 'mind/Speech.ts', 'if ( speech.quiet > 0 ) return;', '', /wait for quiet/ ],
	[ 'minds', 'mind/Minds.ts', 'if ( busy.some( ( o ) => distance( o.pos, v.pos ) <= EARSHOT ) ) continue;', '', /one at a time/ ],
	[ 'minds', 'mind/Minds.ts', 'e.n > said && e.who !== id', 'false', /is void/ ],
	[ 'minds', 'mind/Minds.ts', '( 1 << Math.min( wake.failures, 8 ) )', '1', /twice as long/ ],
	[ 'minds', 'mind/Minds.ts', 'if ( ! checked.ok ) return refuse( name, checked.reason );', 'if ( ! checked.ok ) return refuse( name, checked.reason + String( args ) );', /refused for its arguments/ ],
	[ 'minds', 'mind/keeping.ts', 'npc.recent.splice( 0, through );', '', /grown old/ ],
	[ 'minds', 'mind/Talks.ts', 'else if ( speaker === undefined ) this.end( talk, \'quiet\' );', '', /the talk ends/ ],
	[ 'days', 'mind/keeping.ts', 'minds.happened( { kind: \'planned\', tick, who: npc.id, text } );', '', /they talk, plan/ ],
	[ 'asking', 'brain/Brain.ts', 'return id === THINK ? { mind: \'think\' } : id === GO_ON', 'return id === GO_ON', /thinking chosen/ ],
	[ 'asking', 'brain/Brain.ts', 'this.failures.delete( model );', '', /forgiven/ ],
	[ 'keys', 'page/Reading.ts', 'speak: tool( say( \'speak\' ), {', 'speak: tool( t.now(), {', /begins the same/ ],
	[ 'keys', 'brain/Models.ts', '[ kept.length - 1 - LOOK_BACK ]', '[]', /marked to be kept/ ],
	[ 'keys', 'brain/Models.ts', 'settled.map( ( blocks ) => blocks - 1 )', '[]', /no day rewrites is marked/ ],
	[ 'keys', 'page/Reading.ts', 'settled: [ before( p.time.day - 2 ), before( p.time.day - 1 ) ]', 'settled: [ before( p.time.day - 1 ), before( p.time.day ) ]', /reads as it did then/ ],
	[ 'keys', 'brain/Models.ts', 'content, ...marked.has( i ) && KEPT', 'content', /marked to be kept/ ],
	[ 'keys', 'brain/Models.ts', 'IN_BLOCKS: readonly Vendor[] = [ \'anthropic\' ]', 'IN_BLOCKS: readonly Vendor[] = []', /the vendor that has to be told/ ],
	[ 'keys', 'brain/Models.ts', 'IN_BLOCKS: readonly Vendor[] = [ \'anthropic\' ]', 'IN_BLOCKS: readonly Vendor[] = [ \'anthropic\', \'deepseek\' ]', /the system\'s words/ ],
	[ 'keys', 'brain/Models.ts', 'instructions: first, messages: [ { role: \'user\', content: parts.length > 0 ? parts.map( ( text, i ) => ( { type: \'text\' as const, text, ...i >= parts.length - 2 && KEPT } ) ) : prompt } ],', 'messages: [ { role: \'user\', content: kept.join( \'\' ) + prompt } ],', /the system\'s words/ ],
	[ 'keys', 'brain/Models.ts', ': kept.length > 0 ? [ { role: \'system\' as const, content: kept.join( \'\' ) } ] : [];', ': [ { role: \'system\' as const, content: kept.join( \'\' ) } ];', /the user\'s alone/ ],
	[ 'keys', 'brain/Models.ts', ', baseURL: ADDRESSES.anthropic', '', /a key goes to elsewhere/ ],
	[ 'keys', 'brain/Models.ts', '{ thinking: { type: \'enabled\' as const } }', '{ thinking: { type: \'disabled\' as const } }', /asked to think/ ],
	[ 'keys', 'brain/Models.ts', '...THINKING[ named.vendor ],', '...THINKING[ named.vendor ], reasoning: \'low\' as const,', /as much as it does by itself/ ],
	[ 'keys', 'brain/Models.ts', 'const LITTLE = { reasoning: \'low\' as const };', 'const LITTLE = {};', /think little/ ],
	[ 'keys', 'brain/Models.ts', 'google: LITTLE,', 'google: {},', /think little/ ],
	[ 'keys', 'brain/Models.ts', 'finishReason === \'error\' || ', '', /broke off/ ],
	[ 'keys', 'brain/Models.ts', ' && ! toolCalls.some( ( call ) => ! call.invalid )', '', /whole call/ ],
	[ 'keys', 'brain/Models.ts', ' || finishReason === \'length\' && ! toolCalls.some( ( call ) => ! call.invalid )', '', /broke off/ ],
	[ 'server', 'brain/Server.ts', 'if ( header !== \'1\' || ! sameOrigin', 'if ( ! sameOrigin', /without the page's header/ ],
	[ 'server', 'brain/Server.ts', 'if ( route !== \'decide\' && ! hasPrice( model ) )', 'if ( false )', /without a price is not asked/ ],
	[ 'server', 'brain/Server.ts', 'if ( site !== undefined ) return site === \'same-origin\';', 'if ( site !== undefined ) return true;', /another origin is refused/ ],
	[ 'server', 'brain/Server.ts', 'return host !== undefined && new URL( origin ).host === host;', 'return true;', /another origin is refused/ ],
	[ 'server', 'brain/Server.ts', 'if ( spent >= budget ) {', 'if ( false ) {', /spending limit/ ],
	[ 'server', 'brain/Remote.ts', 'typeof json.limit === \'number\' ? json.limit : null', 'null', /told the spending limit/ ],
	[ 'server', 'brain/Server.ts', 'json: { jev: Boolean( keys.jev ), models: named }', 'json: { jev: keys.jev, models: named }', /holds the key/ ],
	[ 'server', 'brain/Remote.ts', 'typeof json.status === \'number\' ? json.status : null', 'null', /the model's status/ ],
	[ 'server', 'brain/Remote.ts', 'throw new ModelError( model, null, \'the server did not answer\' );', 'throw new ModelError( model, 404, \'the server did not answer\' );', /no server for the models/ ],
	[ 'keys', 'brain/ModelError.ts', 'if ( typeof statusCode === \'number\' ) return new ModelError( model, statusCode );', 'if ( typeof statusCode === \'number\' ) return new ModelError( model, statusCode, String( ( error as Error ).message ) );', /holds the key/ ],
	[ 'outage', 'brain/LiveMinds.ts', 'this.failures.delete( model( request ) );', 'this.failures.clear();', /language model that fails/ ],
	[ 'outage', 'brain/LiveMinds.ts', 'if ( n >= OUTAGE_AFTER ) this.goDown', 'if ( n > OUTAGE_AFTER ) this.goDown', /language model that fails/ ],
	[ 'outage', 'brain/LiveMinds.ts', 'this.options.changed( null );', '', /up again/ ],
	[ 'limit', 'brain/LiveMinds.ts', 'if ( limit !== null ) return this.goDown( { why: \'limit\', limit } );', '', /down at once/ ],
	[ 'limit', 'brain/LiveMinds.ts', 'const down: MindsDown = limit !== null ? { why: \'limit\', limit } : this.down ?? { why: \'unreachable\' };', 'const down: MindsDown = { why: \'unreachable\' };', /refused for its limit/ ],
	[ 'forget', 'brain/LiveMinds.ts', 'if ( era !== this.era ) return;', '', /game before/ ],
	[ 'forget', 'brain/LiveMinds.ts', 'this.told.clear();', '', /forgotten/ ],
	[ 'paid', 'brain/LiveMinds.ts', 'offered.models.includes( MODELS[ id ] ) && ( this.options.paid || ! PAID_MODELS.includes( id ) )', 'offered.models.includes( MODELS[ id ] )', /paid tier/ ],
	[ 'paid', 'brain/LiveMinds.ts', '&& ( this.options.paid || ! PAID_MODELS.includes( id ) ) && can( id )', '&& can( id )', /paid tier/ ],
	[ 'own', 'brain/Waking.ts', '[ \'claude-sonnet\', \'deepseek-flash\' ]', '[ \'deepseek-flash\', \'claude-sonnet\' ]', /Sonnet is the game's own/ ],
	[ 'own', 'brain/Waking.ts', 'DEFAULTS.find( can ) ?? DEFAULTS[ 0 ]', 'DEFAULTS[ 0 ]', /DeepSeek without a key/ ],
	[ 'own', 'brain/LiveMinds.ts', ' && can( id ) ? id', ' ? id', /DeepSeek without a key/ ],
	[ 'own', 'brain/LiveMinds.ts', 'this.offered = offered ?? this.offered;\n				return', 'return', /what there is a key for/ ],
];

const LOCALES = [ 'zh-CN', 'en' ];
const DEEPSEEK = 'deepseek:deepseek-flash', SONNET = 'anthropic:claude-sonnet-5-5';
const STATES = [ 'hungry', 'thirsty', 'tired', 'chilled', 'heated', 'cold', 'hot', 'ill' ], CAUSES = [ 'starvation', 'dehydration', 'exhaustion', 'cold', 'heat' ];
/** what the NPCs never read, in each language */
const NEVER = { 'zh-CN': /游戏|角色|扮演|玩家|助手|模型|输出|你/, en: /\b(game|role|play(er|ing)?|assistant|model|output|your?)\b/i };
const CJK = /[㐀-鿿]/;

/** what NPCs perceived at moments of days played */
const PAGES = JSON.parse( readFileSync( new URL( './perceptions.json', import.meta.url ), 'utf8' ) );
const page = () => structuredClone( PAGES[ 0 ] );
/** one with something in hand */
const busy = () => structuredClone( PAGES.find( ( p ) => p.can.some( ( c ) => c.doing ) ) );

/** the player says so many things to whom a perception is of, who then thinks */
function hear( r, p, lines, word ) {

	const { tick, startHour } = p.clock, time = p.time = r.timeOf( tick, startHour );
	for ( let n = 0; n < lines; n ++ ) p.recent.push( { time, event: { kind: 'said', tick, who: 'player', n: p.recent.length + 1, words: `${ word }${ n }`, to: [ p.self.id ], heard: [ p.self.id ] } } );
	p.recent.push( { time, event: { kind: 'thought', tick, who: p.self.id, unread: 0 } } );

}

const until = async ( f, what ) => {

	for ( let i = 0; i < 400 && ! f(); i ++ ) await new Promise( ( resolve ) => setTimeout( resolve, 2 ) );
	assert.ok( f(), what );

};

/** Each route answers as `routes` says at the time: a status and JSON, or a function of the
 * request's body giving them, or a promise of them. */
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

/** LiveMinds over a made-up server. */
function live( r, routes, more = {} ) {

	const { fetch, asked } = server( routes ), downs = [];
	const minds = new r.LiveMinds( { base: '/m/', fetch, chosen: () => 'claude-sonnet', paid: false, checkEvery: 1, changed: ( down ) => {

		downs.push( down );

	}, ...more } );
	return { minds, downs, asked };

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

	reading: async ( r ) => {

		let n = 0;
		for ( const p of PAGES ) for ( const language of LOCALES ) {

			// (in English those who are named in Chinese are strangers, and what was said is no part of it)
			const said = ( e ) => ( e.words === undefined ? e : { ...e, words: 'SAID' } ), mine = { ...p, language, self: { ...p.self, name: language === 'en' ? 'Ash' : p.self.name }, names: language === 'en' ? { [ p.self.id ]: 'Ash' } : p.names, called: { player: language === 'en' ? 'Robin' : p.called.player }, mind: { ...p.mind, self: [], dream: '', plan: '', earlier: null }, recent: p.recent.map( ( one ) => ( { ...one, event: said( one.event ) } ) ) };
			const body = r.wordsReading.decide( mine ).request, mind = r.wordsReading.write( mine, DEEPSEEK );
			let all = [ ...Object.entries( body.state ).flat(), ...Object.values( body.questions ).flatMap( ( q ) => [ q.instructions, ...Object.keys( q.criteria ) ] ), ...mind.kept, mind.prompt, ...[ ...JSON.stringify( mind.tools ).matchAll( /"description":"((?:[^"\\]|\\.)*)"/g ) ].map( ( m ) => m[ 1 ].replaceAll( '\\"', '"' ) ) ].filter( Boolean ).join( '\n' );
			all = all.replaceAll( /[“"]SAID[”"]|SAID/g, '' );
			for ( const name of [ ...Object.values( mine.names ), mine.called.player ] ) all = all.replaceAll( name, language === 'en' ? 'Xx' : '某' );
			for ( const [ what, of ] of [ [ 'names an id', /\b(v\d|campfire\d|chest\d|bed\d|pile\d+|player)\b|\w:\d+,\d+|undefined|\{\{|npc\./ ], [ 'says what they never read', NEVER[ language ] ], [ 'gives a weight', /公斤|\bkg\b|kilogram/i ], [ 'has a word missing', /[^\n] {2}|[，、。]{2}| [,.]/ ], [ 'is in another language', language === 'en' ? CJK : /[a-z]{4,}/i ] ] ) {

				const found = of.exec( all );
				assert.equal( found && all.slice( Math.max( 0, found.index - 30 ), found.index + 30 ), null, `what an NPC reads ${ what } (${ language })` );

			}
			const titles = [ ...`${ mind.kept.join( '' ) }\n${ mind.prompt }`.matchAll( /^# (.+)$/gm ) ].map( ( m ) => m[ 1 ] ), want = [ 'memory', 'self', 'dream', 'plan', 'actions', 'now', 'news' ].map( ( key ) => r.wordsIn( language ).lookup( `npc.title.${ key }`, '' ) );
			assert.deepEqual( titles, want.slice( 0, titles.length ), 'the page has its parts under their titles in their order' );
			assert.ok( titles.length >= 6 );
			n ++;

		}
		return `${ n } pages, ids and forbidden words looked for in each`;

	},

	minds: async ( r ) => {

		const until = async ( world, f, what ) => {

			for ( let n = 0; n < 2000 && ! f(); n ++ ) await world.run( 1 );
			assert.ok( f(), what );

		};
		const sits = () => ( { id: 'repose' } ), said = ( world ) => world.events.filter( ( e ) => e.kind === 'said' );
		// words, whom they reach, and names
		{

			const world = littleWorld( { 周明: [ 0, 0 ], 林月: [ 5, 0 ], 赵兰: [ 80, 0 ] }, r ), { minds } = world, [ a, b, c ] = world.npcs();
			minds.agent = { choose: sits };
			minds.act( a.id, [ { tool: 'speak', args: { to: 'all', words: '我叫周明。' } } ] );
			assert.deepEqual( said( world )[ 0 ].heard, [ b.id ], 'words reach those within hearing alone' );
			assert.ok( b.knownNames.includes( a.id ), 'who hears someone say their own name knows the name' );
			assert.deepEqual( [ a.knownNames, c.knownNames, c.recent ], [ [], [], [] ] );
			assert.ok( b.wake.due, 'and has its body decide' );
			minds.act( a.id, [ { tool: 'speak', args: { to: [ c.id ], words: '赵兰！' } } ] );
			assert.equal( world.events.at( - 2 ).kind, 'unsaid', 'nobody named hears it: not said' );
			// what is refused changes nothing, and keeps no argument
			const mind = JSON.stringify( a.mind );
			for ( const call of [ { tool: 'plan', args: { text: 5 } }, { tool: 'choose', args: { id: 'repose' } }, { tool: 'self_change', args: { old: 'x', text: 'y' } }, { args: {} }, null, { tool: 'plan', args: { text: '长'.repeat( 301 ) } } ] ) assert.equal( minds.act( a.id, [ call ] )[ 0 ].ok, false );
			assert.equal( JSON.stringify( a.mind ), mind );
			assert.ok( ! JSON.stringify( world.events ).includes( '"text":5' ) );
			assert.match( minds.act( a.id, [ { tool: 'plan', args: { text: 5 } } ] )[ 0 ].reason, /^text must be a text$/, 'refused for its arguments, told by what they should be' );
			assert.deepEqual( minds.act( a.id, [ { tool: 'plan', args: { text: '看看北边' } }, { tool: 'self_add', args: { text: '我话不多\n我怕黑' } }, { tool: 'self_change', args: { old: '我怕黑', text: '' } }, { tool: 'want', args: { text: '有个家' } } ] ).map( ( x ) => x.ok ), [ true, true, true, true ] );
			assert.deepEqual( [ a.mind.plan, a.mind.self, a.mind.dream ], [ '看看北边', [ '我话不多' ], '有个家' ] );

		}
		// the player's words: held until quiet, answered in a talk that ends when nobody has more to say
		{

			const world = littleWorld( { 周明: [ 0, 0 ], 林月: [ 5, 0 ] }, r ), { minds } = world, [ a, b ] = world.npcs(), beats = [];
			minds.agent = { choose: sits, think: () => [], talk: ( p, who, talk ) => {

				beats.push( [ who, talk.first ] );
				return who === a.id && beats.length < 3 ? [ { tool: 'speak', args: { to: [ 'player' ], words: '听见了。' } } ] : [ { tool: 'silent', args: {} } ];

			} };
			assert.equal( minds.playerSays( 'all', '在吗？' ), null );
			await world.run( 100 );
			minds.playerSays( [ a.id ], '有事说。' );
			await world.run( r.QUIET - 1 );
			assert.equal( said( world ).length, 0, 'the player\'s words wait for quiet' );
			await until( world, () => world.events.some( ( e ) => e.kind === 'parted' ), 'the talk ends' );
			assert.deepEqual( said( world ).map( ( e ) => e.words ), [ '在吗？', '有事说。', '听见了。' ] );
			assert.equal( world.events.find( ( e ) => e.kind === 'parted' ).how, 'quiet' );
			assert.ok( beats[ 0 ][ 1 ] && ! beats.at( - 1 )[ 1 ] && ! minds.talks.has( a.id ) && ! minds.talks.has( b.id ) );
			assert.equal( minds.playerSays( [ 'v9' ], '谁？' ), 'v9 is not here' );

		}
		// thinking by itself: the turns, a thought said over, a mind that fails
		{

			const world = littleWorld( { 周明: [ 0, 0 ], 林月: [ 5, 0 ], 赵兰: [ 80, 0 ] }, r ), { minds } = world, [ a, b, c ] = world.npcs(), open = new Map();
			minds.agent = { choose: () => ( { mind: 'think' } ), think: ( p, who ) => new Promise( ( resolve, reject ) => open.set( who, { resolve, reject } ) ) };
			await world.run( 5 );
			assert.deepEqual( [ ...open.keys() ], [ a.id, c.id ], 'of those within hearing one at a time thinks' );
			minds.act( b.id, [ { tool: 'speak', args: { to: [ a.id ], words: '你看那边。' } } ] );
			open.get( a.id ).resolve( [ { tool: 'plan', args: { text: '不该留下' } } ] );
			await world.run( 1 );
			assert.ok( a.mind.plan === '' && world.events.some( ( e ) => e.kind === 'voided' && e.who === a.id ), 'a thought that words were said over is void' );
			minds.agent = { choose: sits, think: () => Promise.reject( new Error( 'no answer' ) ) };
			for ( const v of [ a, b, c ] ) Object.assign( v.wake, { mind: [], thinking: [] } );
			const waits = [];
			for ( let n = 0; n < 4; n ++ ) {

				c.wake.mindAfter = 0;
				minds.callMind( c, 'spoken-to' );
				await minds.think( c.id );
				waits.push( c.wake.mindAfter - world.tick );

			}
			assert.deepEqual( waits, [ 60, 120, 240, 480 ], 'a mind that fails is left twice as long each time' );
			assert.equal( c.recent.filter( ( { event } ) => event.kind === 'thought' && event.failed ).length, 1, 'told once' );
			assert.deepEqual( c.wake.mind, [ 'spoken-to' ], 'what the player said still waits' );

		}
		// what grew old is told again, with what happened meanwhile kept
		{

			const world = littleWorld( { 周明: [ 0, 0 ] }, r ), { minds } = world, [ a ] = world.npcs();
			const brain = new r.Brain( { decide, write: async ( request ) => ( { calls: request.tools.earlier ? [ { tool: 'earlier', args: { text: '那几天他常来说话。' } } ] : [], text: '', usage: {} } ), reading: r.wordsReading } );
			minds.agent = brain;
			for ( let n = 0; n < 40; n ++ ) {

				world.tick += 3600;
				minds.happened( { kind: 'said', tick: world.tick, who: 'player', n: n + 1, words: `第${ n }句。${ '风很轻。'.repeat( 50 ) }`, to: [ a.id ], heard: [ a.id ] } );

			}
			const before = a.recent.length;
			assert.equal( await minds.retell( a.id ), true );
			assert.ok( a.recent.length < before && a.recent.length > 0 && a.mind.earlier.text === '那几天他常来说话。' && a.mind.earlier.from === 1, 'the oldest is grown old, told in its own words' );
			assert.match( r.wordsReading.write( world.perceive( a ) ).kept[ 0 ], /那几天他常来说话/ );

		}
		return 'words and names, the player\'s words and a talk, turns to think, void and failed thoughts, what grew old';

	},

	days: async ( r ) => {

		const play = async () => {

			const world = littleWorld( { 周明: [ 0, 0 ], 林月: [ 5, 0 ], 赵兰: [ 10, 0 ] }, r );
			// (answers that come some ticks late, by the world's own ticks: the same each time)
			const late = ( ask ) => async ( request ) => {

				const answer = await ask( request, true ), due = world.tick + 1 + JSON.stringify( request ).length % 7;
				while ( world.tick < due ) await new Promise( ( resolve ) => setImmediate( resolve ) );
				return answer;

			};
			world.minds.agent = new r.Brain( { decide: late( decide ), write: late( write ), reading: r.wordsReading } );
			world.minds.playerSays( 'all', '大家好。' );
			await world.run( 1500 );
			return world;

		};
		const world = await play(), count = ( kind ) => world.events.filter( ( e ) => e.kind === kind ).length;
		assert.equal( world.events.find( ( e ) => e.kind === 'unanswered' ), undefined, 'every question is answered' );
		assert.ok( count( 'parted' ) > 1, `talks end (${ count( 'parted' ) } ended)` );
		assert.ok( count( 'said' ) > 5 && count( 'planned' ) > 1 && count( 'finished' ) > 5, `they talk, plan and do things (${ [ 'said', 'planned', 'finished' ].map( count ) })` );
		assert.deepEqual( ( await play() ).events, world.events, 'the same world plays the same again' );
		return `${ world.events.length } events of three NPCs: ${ count( 'said' ) } lines in ${ count( 'parted' ) } talks`;

	},

	words: async ( r ) => {

		let n = 0;
		for ( const language of LOCALES ) {

			const { lookup } = r.wordsIn( language ), has = ( key, or ) => {

				n ++;
				assert.notEqual( lookup( `npc.${ key }`, or === undefined ? '' : lookup( `npc.${ or }`, '' ) ), '', `no words for ${ key } in ${ language }` );

			};
			for ( const { id } of r.needs() ) for ( const grade of [ 'fine', 'slight', 'strong', 'very', 'dying' ] ) has( `need.${ id }.${ grade }` );
			for ( const id of STATES ) {

				has( `state.${ id }.on` );
				has( `state.${ id }.off` );

			}
			for ( const cause of CAUSES ) has( `died.${ cause }` );
			for ( const { id } of r.itemKinds() ) {

				has( `unit.${ id }` );

			}
			// each kind of action, by what it takes from
			for ( const { id } of r.activityKinds() ) for ( const as of [ 'can', 'goOn', ...id === 'repose' ? [] : [ 'mine' ] ] ) {

				const how = id === 'harvest' ? r.yieldsOf().map( ( y ) => y.of ) : id === 'approach' ? [ 'person', 'ground', 'spot', 'sea', 'other' ] : id === 'doze' ? [ 'ground', 'other' ] : id === 'consume' ? [ 'other' ] : [ '' ];
				for ( const one of how ) has( `${ as }.${ id }${ one && `.${ one }` }` );

			}
			for ( const { of, own } of r.yieldsOf() ) for ( const key of [ `thing.${ of }`, `marked.${ of }`, `markedNth.${ of }`, `others.${ of }.one`, `others.${ of }.many`, `asks.${ of }`, `asks.many.${ of }`, ...own ? [ `bare.${ of }`, `spent.one.${ of }`, `spent.many.${ of }` ] : [] ] ) has( key );
			for ( const { id } of r.buildingKinds() ) for ( const key of [ 'do', 'doing', 'done', 'a', 'nth', 'many', 'each' ] ) has( `make.${ id }.${ key }` );
			for ( const id of r.ATTRIBUTES ) for ( const grade of [ 'most', 'more', 'less', 'least' ] ) {

				has( `build.${ id }.${ grade }` );
				if ( id !== 'strength' ) has( `build.also.${ id }.${ grade }` );

			}

		}
		return `${ n } words for what is registered, in ${ LOCALES.length } languages`;

	},

	asking: async ( r ) => {

		const p = busy(), a = p.self, { lookup } = r.wordsIn( 'zh-CN' ), { request, ids } = r.wordsReading.decide( p );
		const brain = ( choice ) => new r.Brain( { decide: async () => ( { choices: { next: { choice, probabilities: {} } }, nouls: {}, model: '', usage: { input: 1, output: 0 } } ), write: null, reading: r.wordsReading } );
		const other = Object.keys( request.questions.next.criteria ).find( ( name ) => ! [ r.THINK, r.GO_ON ].includes( ids.get( name ) ) );
		assert.deepEqual( await brain( other ).choose( p, a.id ), { id: ids.get( other ) }, 'an option chosen is its id' );
		assert.deepEqual( await brain( lookup( 'npc.ask.think' ) ).choose( p, a.id ), { mind: 'think' }, 'thinking chosen is the mind asked' );
		assert.deepEqual( await brain( [ ...ids ].find( ( [ , id ] ) => id === r.GO_ON )[ 0 ] ).choose( p, a.id ), {}, 'going on is nothing new' );
		assert.deepEqual( await brain( 'nonsense' ).choose( p, a.id ), {}, 'a name that is not on the list chooses nothing' );
		// the waits, read from the timers it sets
		const waits = [], real = globalThis.setTimeout;
		globalThis.setTimeout = ( f, ms ) => {

			waits.push( ms );
			return real( f, 0 );

		};
		try {

			let status = 500;
			const failing = new r.Brain( { decide: async () => {

				if ( status ) throw new r.ModelError( 'm', status );
				return { choices: { next: { choice: '' } }, nouls: {}, usage: {} };

			}, write: null, reading: r.wordsReading } );
			for ( let n = 0; n < 6; n ++ ) await assert.rejects( failing.choose( p, a.id ) );
			assert.deepEqual( waits.splice( 0 ), [ 2000, 4000, 8000, 16000, 30000, 30000 ], 'a failing model is held back longer each time' );
			status = 0;
			await failing.choose( p, a.id );
			status = 429;
			await assert.rejects( failing.choose( p, a.id ) );
			assert.deepEqual( waits.splice( 0 ), [ 2000 ], 'one answer and it is forgiven' );
			for ( status of [ 451, 401 ] ) await assert.rejects( failing.choose( p, a.id ), ( e ) => e.permanent );
			assert.deepEqual( waits, [], 'one that no waiting mends fails at once' );

		} finally {

			globalThis.setTimeout = real;

		}
		return 'an option, thinking, going on and a made-up name; six failures in a row';

	},

	keys: async ( r ) => {

		for ( const vendor of [ 'OPENAI', 'ANTHROPIC', 'GOOGLE', 'DEEPSEEK' ] ) process.env[ `${ vendor }_BASE_URL` ] = 'https://elsewhere.invalid/v1';
		const KEY = 'sk-planted-0123456789', p = page(), a = p.self, told = [];
		let reply = null, headers = '', elsewhere = null, sent = '';
		// a network that answers what it is told to, quoting the key as a refusal may
		const fetch = async ( url, init ) => {

			if ( ! [ 'api.typesafe.ai', 'api.openai.com', 'api.anthropic.com', 'generativelanguage.googleapis.com', 'api.deepseek.com' ].includes( new URL( url ).host ) ) elsewhere = new URL( url ).host;
			headers = JSON.stringify( [ ...new Headers( init.headers ) ] );
			sent = String( init.body );
			assert.ok( ! String( init.body ).includes( KEY ), 'a request\'s body holds the key' );
			if ( reply === null ) throw new TypeError( `fetch failed with ${ KEY }` );
			return new Response( JSON.stringify( reply.body ), { status: reply.status, headers: { 'content-type': 'application/json', 'x-echo': KEY } } );

		};
		const write = r.models( { keys: { openai: KEY, anthropic: KEY, google: KEY, deepseek: KEY }, fetch } );
		const brain = new r.Brain( { decide: r.jev( { key: KEY, fetch } ), write, reading: r.wordsReading, asked: ( ...x ) => told.push( x ) } );
		const failed = async ( ask ) => {

			const real = globalThis.setTimeout;
			globalThis.setTimeout = ( f, ms, ...more ) => real( f, ms >= 1000 && ms <= 30000 ? 0 : ms, ...more );
			try {

				await ask();
				assert.fail( 'a refusal is no answer' );

			} catch ( error ) {

				const text = [ error.message, error.stack, JSON.stringify( error, Object.getOwnPropertyNames( error ) ), String( error.cause ) ].join( '\n' );
				assert.ok( ! text.includes( KEY ), `an error holds the key: ${ error.message }` );
				return error;

			} finally {

				globalThis.setTimeout = real;

			}

		};
		const asks = [ () => brain.choose( p, a.id ), ...[ 'openai:m', 'anthropic:claude-haiku-5-5', 'google:m', DEEPSEEK ].map( ( model ) => () => brain.think( { ...p, mind: { ...p.mind, model } }, a.id ) ) ];
		for ( const ask of asks ) {

			for ( const status of [ 401, 500 ] ) {

				reply = { status, body: { error: { message: `bad key ${ KEY }`, type: 'x', code: status } } };
				assert.equal( ( await failed( ask ) ).status, status );
				assert.equal( elsewhere, null, `a key goes to ${ elsewhere }` );
				assert.ok( headers.includes( KEY ), 'the key goes in the header' );

			}
			reply = null;
			assert.equal( ( await failed( ask ) ).permanent, false, 'no answer may be mended by waiting' );

		}
		assert.equal( ( await failed( () => brain.think( { ...p, mind: { ...p.mind, model: 'nobody:m' } }, a.id ) ) ).permanent, true, 'a vendor there is no key for' );
		// an answer, and what is told of it
		const { request, ids } = r.wordsReading.decide( p ), next = Object.keys( request.questions.next.criteria )[ 0 ];
		reply = { status: 200, body: { model: r.JEV, answers: { next: { choice: next, probabilities: {} } }, usage: { input_tokens: 5, output_tokens: 1 } } };
		assert.deepEqual( await brain.choose( p, a.id ), ids.get( next ) === r.THINK ? { mind: 'think' } : { id: ids.get( next ) } );
		reply = { status: 200, body: { id: 'm', type: 'message', role: 'assistant', model: 'm', content: [ { type: 'tool_use', id: 't', name: 'speak', input: { to: [ p.called.player ], from: 'y', words: 'x' } } ], stop_reason: 'tool_use', stop_sequence: null, usage: { input_tokens: 5, output_tokens: 1 } } };
		assert.deepEqual( await brain.think( { ...p, mind: { ...p.mind, model: 'anthropic:claude-haiku-5-5' } }, a.id ), [ { tool: 'speak', args: { to: [ 'player' ], words: 'x' } } ] );
		assert.equal( told.length, 2 );
		// and an answer of one that thought
		const answer = reply;
		reply = null;
		for ( const model of Object.values( r.MODELS ).filter( ( name ) => name !== DEEPSEEK ) ) {

			await failed( () => brain.think( { ...p, mind: { ...p.mind, model } }, a.id ) );
			const { output_config, reasoning, generationConfig } = JSON.parse( sent );
			assert.equal( output_config?.effort ?? reasoning?.effort ?? generationConfig?.thinkingConfig?.thinkingLevel, 'low', `${ model } is asked to think little` );

		}
		reply = answer;
		await brain.think( { ...p, mind: { ...p.mind, model: SONNET } }, a.id );
		reply = { status: 200, body: { id: 'm', object: 'chat.completion', created: 1, model: 'deepseek-flash', choices: [ { index: 0, finish_reason: 'tool_calls', message: { role: 'assistant', content: 'aside', reasoning_content: 'THOUGHT', tool_calls: [ { id: 't', type: 'function', function: { name: 'speak', arguments: JSON.stringify( { to: [ p.called.player ], from: 'y', words: 'x' } ) } }, { id: 'u', type: 'function', function: { name: 'look', arguments: '{}' } } ] } } ], usage: { prompt_tokens: 100, completion_tokens: 30, total_tokens: 130, prompt_cache_hit_tokens: 60, prompt_cache_miss_tokens: 40, completion_tokens_details: { reasoning_tokens: 20 } } } };
		assert.deepEqual( await brain.think( { ...p, mind: { ...p.mind, model: DEEPSEEK } }, a.id ), [ { tool: 'speak', args: { to: [ 'player' ], words: 'x' } } ], 'a call of a tool there is none of is as if it had never been' );
		const body = JSON.parse( sent ), [ , , last ] = told.at( - 1 );
		assert.deepEqual( body.thinking, { type: 'enabled' }, 'DeepSeek\'s model is asked to think' );
		assert.ok( ! ( 'reasoning_effort' in body ), 'as much as it does by itself' );
		assert.ok( ! body.messages.some( ( m ) => m.role !== 'system' && m.role !== 'user' ) && ! JSON.stringify( body.messages ).includes( 'reasoning_content' ), 'no turn of the model\'s whose thinking it would want back' );
		assert.deepEqual( body.messages, ( ( w ) => [ { role: 'system', content: w.kept.join( '' ) }, { role: 'user', content: w.prompt } ] )( r.wordsReading.write( p ) ), 'what he remembers is the system\'s words, as one text, and the rest the user\'s, word for word' );
		assert.deepEqual( last.usage, { input: 40, cached: 60, stored: 0, output: 30 }, 'what it read afresh, what from the cache, and what it wrote, its thinking included' );
		assert.ok( last.said.text === 'aside' && ! JSON.stringify( last ).includes( 'THOUGHT' ), 'what it thought is not kept' );
		// an answer that broke off: before a call was whole, a failure; after one, that call is made
		const [ choice ] = reply.body.choices, [ whole ] = choice.message.tool_calls, broken = { ...whole, id: 'v', function: { name: 'plan', arguments: '{"text":"x' } };
		const off = ( finish_reason, tool_calls ) => reply = { status: 200, body: { ...reply.body, choices: [ { ...choice, finish_reason, message: { ...choice.message, tool_calls } } ] } };
		const deepseek = () => brain.think( { ...p, mind: { ...p.mind, model: DEEPSEEK } }, a.id );
		for ( const [ reason, calls ] of [ [ 'insufficient_system_resource', undefined ], [ 'length', undefined ], [ 'length', [ broken ] ] ] ) {

			off( reason, calls );
			const error = await failed( deepseek );
			assert.ok( error instanceof r.ModelError && error.status === null && ! error.permanent && /broke off/.test( error.message ), `an answer that broke off (${ reason }) is a failure that waiting may mend: ${ error.message }` );

		}
		off( 'length', [ whole ] );
		assert.equal( ( await deepseek().catch( () => [] ) ).length, 1, 'a whole call before the end is made' );
		reply = { status: 200, body: { id: 'm', type: 'message', role: 'assistant', model: 'm', content: [], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 5, output_tokens: 1 } } };
		// its beginnings marked: what he remembers (its last block, and one far enough before it
		// that a waking after many more lines still finds the mark); never what changes
		p.recent = [];
		hear( r, p, 24, 'w' );
		const beginning = async ( seen ) => {

			await brain.think( { ...seen, mind: { ...seen.mind, model: 'anthropic:claude-haiku-5-5' } }, a.id );
			const { tools, system: blocks, messages } = JSON.parse( sent ), kept = r.wordsReading.write( seen ).kept;
			assert.ok( blocks[ 0 ].text.startsWith( '# ' ) && messages.length === 1 && messages[ 0 ].content.length === 1 && messages[ 0 ].content[ 0 ].text.startsWith( '# ' ), 'no word of ours stands before his page' );
			assert.deepEqual( blocks.map( ( x ) => x.text ), kept, 'the vendor that has to be told reads what he remembers a block a line' );
			assert.ok( ! JSON.stringify( messages ).includes( 'cache_control' ), 'what changes is not marked to be kept' );
			return { text: JSON.stringify( [ tools, blocks[ 0 ] ] ), marks: blocks.map( ( x, i ) => x.cache_control?.type ? i : null ).filter( ( i ) => i !== null ), last: blocks.length - 1 };

		};
		assert.ok( r.wordsReading.write( p ).kept.length > 20, 'a memory of many lines' );
		// every vendor alike; and a question with no memory of its own (the retelling) is the user's alone
		const grown = r.wordsReading.write( p ), alone = { tools: {}, kept: [], settled: [], prompt: 'x' };
		const put = async ( model, request ) => {

			await write( { model, ...request } ).catch( () => null );
			const { system, systemInstruction, messages, input, contents } = JSON.parse( sent ), all = messages ?? input ?? contents, text = ( x ) => typeof x === 'string' ? x : x.map( ( part ) => part.text ).join( '' );
			const first = system ?? systemInstruction?.parts ?? all.filter( ( m ) => m.role !== 'user' ).map( ( m ) => ( { text: text( m.content ) } ) );
			return { system: first.map( ( part ) => part.text ), user: all.filter( ( m ) => m.role === 'user' ).map( ( m ) => text( m.content ?? m.parts ) ) };

		};
		const answered = reply;
		reply = null;
		for ( const model of [ 'openai:m', 'anthropic:claude-haiku-5-5', 'google:m', DEEPSEEK ] ) {

			assert.deepEqual( await put( model, grown ), { system: model.startsWith( 'anthropic:' ) ? grown.kept : [ grown.kept.join( '' ) ], user: [ grown.prompt ] }, `what he remembers is the system's words, as one text but for the vendor that has to be told, and the rest the user's (${ model })` );
			assert.deepEqual( await put( model, alone ), { system: [], user: [ 'x' ] }, `a question with no memory of its own is the user's alone (${ model })` );

		}
		reply = answered;
		const before = await beginning( p );
		Object.assign( p.body, { bag: { branch: 3 }, load: 3, hydration: 20 } );
		p.mind.plan = 'x';
		p.seen = [];
		const after = await beginning( p );
		assert.equal( after.text, before.text, 'what a waking reads begins the same from one moment to another' );
		assert.deepEqual( after.marks, [ after.last - 15, after.last ], 'what stays the same is marked to be kept: its last block and one far enough before it' );
		// a new day rewrites the lines of the two days before it: the last block no day rewrites is
		// marked too, and the one that was so the day before, where the vendor kept a beginning
		// then
		const hears = () => {

			p.clock.tick += 86400;
			hear( r, p, 22, 'd' );

		};
		const days = [];
		for ( let n = 0; n < 3; n ++ ) {

			hears();
			const seen = structuredClone( p ), { settled, kept } = r.wordsReading.write( seen ), { marks, last } = await beginning( seen );
			days.push( { settled, kept, marks } );
			assert.deepEqual( marks, [ ...new Set( [ ...settled.map( ( blocks ) => blocks - 1 ).filter( ( i ) => i >= 0 ), last - 15, last ] ) ], `the last block that no day rewrites is marked, and the one that was so the day before (day ${ n + 2 }: ${ marks })` );

		}
		const [ , third, fourth ] = days;
		assert.ok( fourth.marks.length === 4 && fourth.settled[ 1 ] - fourth.settled[ 0 ] > 20, `four marks, the most the vendor takes, with a day of more lines than it looks back over between the first two (${ fourth.marks })` );
		assert.deepEqual( fourth.kept.slice( 0, fourth.marks[ 0 ] + 1 ), third.kept.slice( 0, third.marks[ 0 ] + 1 ), 'up to the mark of the day before, the page reads as it did then' );
		assert.notDeepEqual( fourth.kept.slice( 0, third.marks[ 1 ] + 1 ), third.kept.slice( 0, third.marks[ 1 ] + 1 ), 'and after it no longer: a day\'s lines are told by its number now' );
		assert.ok( ! JSON.stringify( told ).includes( KEY ), 'a recording holds the key' );
		return 'the decision model and four vendors, each refused twice and cut off once, quoting the key';

	},

	server: async ( r ) => {

		const KEY = 'sk-planted-9876543210', logged = [], p = page(), a = p.self;
		let reply = null, asked = 0;
		// a network that answers what it is told to, quoting the key as a refusal may
		const fetch = async ( url, init ) => {

			asked ++;
			assert.ok( ! String( init.body ).includes( KEY ), 'a request\'s body holds the key' );
			if ( reply === null ) throw new TypeError( `fetch failed with ${ KEY }` );
			return new Response( JSON.stringify( reply.body ), { status: reply.status, headers: { 'content-type': 'application/json', 'x-echo': KEY } } );

		};
		const options = { readKeys: () => ( { jev: KEY, anthropic: KEY } ), costOf: ( model, usage ) => ( usage.input ?? 0 ) / 1e6, hasPrice: ( model ) => model !== 'anthropic:unpriced', budget: 1, fetch, log: ( line ) => logged.push( line ) };
		const handle = r.mindsServer( options );
		const ask = ( method, route, body = null ) => handle( { method, route, header: '1', body } );
		const clean = ( answer ) => assert.ok( ! JSON.stringify( answer ).includes( KEY ), `an answer of the server holds the key: ${ JSON.stringify( answer ) }` );
		for ( const [ method, route ] of [ [ 'GET', 'offered' ], [ 'POST', 'decide' ] ] ) assert.equal( ( await handle( { method, route, header: undefined, body: {} } ) ).status, 403, 'a request without the page\'s header is refused' );
		// a page of another origin (another port of this machine is the same site, not the same
		// origin), as the browser tells it, by Sec-Fetch-Site or else by Origin; the page's own passes
		asked = 0;
		const HOST = '127.0.0.1:6400';
		for ( const from of [ { site: 'cross-site' }, { site: 'same-site', origin: 'http://127.0.0.1:5173', host: HOST }, { origin: 'http://localhost:5173', host: HOST }, { origin: 'http://127.0.0.1:5173', host: HOST }, { origin: 'null', host: HOST } ] ) {

			assert.equal( ( await handle( { method: 'POST', route: 'decide', header: '1', ...from, body: {} } ) ).status, 403, `a request of another origin is refused (${ JSON.stringify( from ) })` );

		}
		assert.equal( asked, 0, 'and nothing is asked for it' );
		for ( const from of [ { site: 'same-origin', origin: `http://${ HOST }`, host: HOST }, { origin: `http://${ HOST }`, host: HOST }, {} ] ) {

			assert.equal( ( await handle( { method: 'GET', route: 'offered', header: '1', ...from, body: null } ) ).status, 200, `the page's own request is answered (${ JSON.stringify( from ) })` );

		}
		const offered = await ask( 'GET', 'offered' );
		clean( offered );
		assert.deepEqual( offered.json, { jev: true, models: Object.values( r.MODELS ).filter( ( name ) => name.startsWith( 'anthropic:' ) ) }, 'what there are keys for, by name alone' );
		const decide = r.wordsReading.decide( p ).request, write = { model: 'anthropic:claude-haiku-5-5', ...r.wordsReading.write( p ) };
		for ( const [ route, body ] of [ [ 'decide', decide ], [ 'write', write ], [ 'check', { model: write.model } ] ] ) {

			for ( const status of [ 401, 500 ] ) {

				reply = { status, body: { error: { message: `bad key ${ KEY }`, type: 'x', code: status } } };
				const answer = await ask( 'POST', route, body );
				clean( answer );
				assert.ok( answer.status === 502 && answer.json.status === status, `a model's refusal is told with its status (${ JSON.stringify( answer ) })` );

			}
			reply = null;
			const answer = await ask( 'POST', route, body );
			clean( answer );
			assert.ok( answer.status === 502 && answer.json.status === null, 'no answer is told as none' );

		}
		asked = 0;
		const unpriced = await ask( 'POST', 'write', { ...write, model: 'anthropic:unpriced' } );
		assert.ok( unpriced.json.status === 400 && asked === 0, 'a model without a price is not asked' );
		const next = Object.keys( decide.questions.next.criteria )[ 0 ];
		const chosen = { status: 200, body: { model: r.JEV, answers: { next: { choice: next, probabilities: {} } }, usage: { input_tokens: 5, output_tokens: 1 } } };
		reply = chosen;
		const answered = await ask( 'POST', 'decide', decide );
		assert.ok( answered.status === 200 && answered.json.choices.next.choice === next && answered.json.dollars === 5e-6, 'an answer comes with what it cost' );
		const client = r.remoteMinds( { base: '/m/', fetch: async ( url, init = {} ) => {

			const out = await handle( { method: init.method ?? 'GET', route: url.slice( 3 ), header: new Headers( init.headers ).get( r.HEADER ) ?? undefined, body: init.body ? JSON.parse( init.body ) : null } );
			return new Response( JSON.stringify( out.json ), { status: out.status } );

		} } );
		reply = { status: 429, body: { error: { message: `slow down ${ KEY }` } } };
		await assert.rejects( client.decide( decide ), ( e ) => e instanceof r.ModelError && e.status === 429 && ! e.permanent && ! e.message.includes( KEY ), 'the page is told the model\'s status' );
		reply = chosen;
		assert.equal( ( await client.decide( decide ) ).choices.next.choice, next, 'and its answer' );
		assert.deepEqual( await client.offered(), offered.json );
		const none = [ async () => {

			throw new TypeError( 'offline' );

		}, async () => new Response( '<html>no such page</html>', { status: 404 } ) ];
		for ( const lost of none ) {

			const alone = r.remoteMinds( { base: '/m/', fetch: lost } );
			await assert.rejects( alone.write( write ), ( e ) => e instanceof r.ModelError && e.status === null && ! e.permanent, 'no server for the models is no answer, which waiting may mend' );
			assert.equal( await alone.offered(), null );

		}
		const thrifty = r.mindsServer( { ...options, budget: 9e-6 } );
		reply = chosen;
		const spend = () => thrifty( { method: 'POST', route: 'decide', header: '1', body: decide } );
		assert.equal( ( await spend() ).status, 200, 'under the spending limit' );
		assert.equal( ( await spend() ).status, 200, 'under the spending limit' );
		asked = 0;
		const over = await spend(), overWrite = await thrifty( { method: 'POST', route: 'write', header: '1', body: write } );
		assert.ok( over.status === 402 && over.json.limit === 9e-6 && overWrite.status === 402 && asked === 0, `at the spending limit every question is refused, none asked (${ JSON.stringify( over ) })` );
		const spentPage = r.remoteMinds( { base: '/m/', fetch: async () => new Response( JSON.stringify( over.json ), { status: over.status } ) } );
		await assert.rejects( spentPage.decide( decide ), ( e ) => e instanceof r.ModelError && e.limit === 9e-6 && e.status === 402, 'the page is told the spending limit' );
		assert.ok( ! logged.join( '\n' ).includes( KEY ) && logged.length > 0, 'the server\'s log holds the key' );
		return 'the page\'s header and origin, names alone, three routes each refused twice and cut off once, a model without a price, the spending limit, the page\'s client';

	},

	outage: async ( r ) => {

		const routes = { offered: OFFERED, decide: DECIDED, write: BUSY( WRITE.model ), check: BUSY( WRITE.model ) };
		const { minds, downs } = live( r, routes );
		await settle();
		// the body asks far more often than the mind: every answer of the decision model between
		for ( let n = 1; n < r.OUTAGE_AFTER; n ++ ) {

			for ( let k = 0; k < 5; k ++ ) await minds.decide( REQUEST );
			assert.ok( await fails( () => minds.write( WRITE ) ) );

		}
		assert.ok( minds.down === null && downs.length === 0, `${ r.OUTAGE_AFTER - 1 } failures in a row are not down yet` );
		await minds.decide( REQUEST );
		assert.ok( await fails( () => minds.write( WRITE ) ) );
		assert.ok( minds.down?.why === 'unreachable', 'a language model that fails while the decision model answers takes the minds down' );
		await minds.decide( REQUEST );
		assert.ok( minds.down !== null, 'the decision model\'s answers do not bring it back' );
		routes.check = OK;
		await until( () => minds.down === null, 'the minds are up again once the check answers' );
		assert.ok( downs.length === 2 && downs[ 0 ]?.why === 'unreachable' && downs[ 1 ] === null, 'up again, and the page told each time' );
		let writes = 0;
		const second = live( r, { offered: OFFERED, decide: DECIDED, write: () => ++ writes % r.OUTAGE_AFTER === 0 ? DECIDED : BUSY( WRITE.model ), check: OK } );
		for ( let n = 0; n < 3 * r.OUTAGE_AFTER; n ++ ) await fails( () => second.minds.write( WRITE ) );
		assert.equal( second.minds.down, null, `${ r.OUTAGE_AFTER - 1 } failures, an answer, and again: not down` );
		return `a language model down after ${ r.OUTAGE_AFTER } failures in a row, whatever the decision model answers; up again with the check`;

	},

	limit: async ( r ) => {

		const routes = { offered: OFFERED, decide: DECIDED, write: LIMIT( WRITE.model ), check: LIMIT( 'the models' ) };
		const { minds } = live( r, routes );
		assert.ok( await fails( () => minds.write( WRITE ) ) );
		assert.deepEqual( minds.down, { why: 'limit', limit: 5 }, 'the server\'s spending limit takes the minds down at once, with the limit' );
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

	forget: async ( r ) => {

		const p = page(), a = p.self;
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
	tool: 'game/tools/npc/verify-npc.mjs', source: new URL( '../../npc/', import.meta.url ), faults: FAULTS, parts, own: [ 'asking' ],
	files: [ 'mind/clock.ts', 'mind/Speech.ts', 'mind/Minds.ts', 'kinds.ts', 'sample.ts', 'Perception.ts', 'words/catalogue.ts', 'page/Reading.ts', 'brain/Jev.ts', 'brain/ModelError.ts', 'brain/Models.ts', 'brain/Brain.ts', 'brain/Waking.ts', 'brain/Remote.ts', 'brain/Server.ts', 'brain/LiveMinds.ts' ],
	ready: ( r ) => r.registerSample(),
} );
// the minds a planted fault left down go on asking the made-up server whether they are back
process.exit( 0 );
