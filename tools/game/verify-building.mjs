// Checks the two kinds of building's work: who is quicker at what, building together, the sums kept.
//
// It plays the simulation headless in node and asserts what a building's work promises
// (packages/game/sim/buildings.ts, `work`; content/build.ts, the option `build`): heavy work at the
// builder's strength and fine work at their dexterity, both done before the building stands. The
// building's other stages (its materials, an interruption, its own options) are verify-game.mjs, the
// words the islanders read of it verify-brain.mjs, an older save's sites verify-save.mjs. Run it
// after a change to building or to a kind's work; it is part of `npm run check`.
//
// Usage:
//   node tools/game/verify-building.mjs [--only part] [--faults]
//
// Options:
//   --only PART   only the part named (a name below)
//   --faults      its planted faults too: they prove the check, slowly (planted-faults.mjs)
//
// The parts, each a set of promises:
// - table: a bed, a chest and a campfire take as much work in all as their hours say, and each leans
//   to the kind of work it is known for.
// - alone: an ordinary adult takes a kind's work in all; anyone takes its heavy work over their
//   strength plus its fine work over their dexterity, so one strong and clumsy is quicker at the
//   campfire, one weak and deft at the bed, each by as much as the table says; both build both; a
//   game saved and loaded midway, with both parts left and with one, ends the same.
// - parts: the two parts go on together; one done, the whole second goes to the other at that
//   part's own ability, neither faster nor slower than an ordinary second of it, and never past it;
//   the building stands only with both done; hunger slows both alike, the cold the fine part more.
// - together: two on one site are done sooner than either alone, each adding their own seconds, and
//   both stop when it stands.
// - shown: the card's explanations say how far each kind of work has come and how much of it is left,
//   and a kind with one kind of work has one bar.
// - known: the work known to everyone says how much of what is left is fine work, as it changes.
//
// Planted faults: each part is shown to fail (FAULTS; planted-faults.mjs).
//
// Output: on stdout a line per part with what it measured, a line for the planted faults, then
// `verify-building: all checks passed` with the count of assertions. A failed assertion prints node's
// assertion error on stderr.
//
// GPU lock and browser: neither. Cost: seconds, CPU only (Node 22.18+ strips the imported
// TypeScript).
//
// Exit codes: 0 every assertion holds; 1 one failed or an error; 2 a bad option.
import '../kit/help.mjs';
import '../kit/qos.mjs';
import { assert } from '../kit/assert-count.mjs';
import { HOUR, input, placeFirst, supply } from './game-fixture.mjs';
import { checkParts } from './planted-faults.mjs';

/** The faults: the part each must fail, the file (under packages/game/), the text changed, what
 * stands in its place and the message it fails with. */
const FAULTS = [
	[ 'table', 'sim/content/bed.ts', 'BED_WORK = { heavy: 3600, fine: 2 * 3600 }', 'BED_WORK = { heavy: 3600, fine: 3600 }', /bed: its work in all/ ],
	[ 'table', 'sim/content/campfire.ts', '{ heavy: 12 * 60, fine: 3 * 60 }', '{ heavy: 3 * 60, fine: 12 * 60 }', /campfire: the work it leans to/ ],
	[ 'alone', 'sim/content/build.ts', 'fine: sim.ability( body, \'dexterity\' )', 'fine: sim.ability( body, \'strength\' )', /as their abilities say/ ],
	[ 'alone', 'sim/buildings.ts', 'left.fine === 0 ? 1 : left.heavy === 0 ? 0 : heavy / ( heavy + fine )', 'heavy / ( heavy + fine )', /as their abilities say/ ],
	[ 'alone', 'sim/buildings.ts', 'b.worked.fine + ( 1 - share ) * able.fine', 'b.worked.fine + able.fine', /as their abilities say/ ],
	[ 'parts', 'sim/buildings.ts', 'return left.heavy === 0 && left.fine === 0;', 'return left.heavy === 0;', /only with both/ ],
	[ 'parts', 'sim/buildings.ts', 'Math.min( heavy, b.worked.heavy + share * able.heavy )', 'b.worked.heavy + share * able.heavy', /never past/ ],
	[ 'parts', 'sim/buildings.ts', '( 1 - share ) * able.fine', '( share === 0 ? 2 : 1 - share ) * able.fine', /at that part's own ability/ ],
	[ 'parts', 'sim/abilities.ts', 'ATTRIBUTES.map( ( a ) => [ a, factor ] )', 'ATTRIBUTES.map( ( a ) => [ a, a === \'dexterity\' ? 1 : factor ] )', /hunger slows both/ ],
	[ 'together', 'sim/content/build.ts', 'return work( sim, b, {', 'return sim.state.villagers[ 0 ] !== body ? null : work( sim, b, {', /each adding their own/ ],
	[ 'shown', 'ui/data/explain.ts', 'workLeft( b )[ of ]', 'workLeft( b ).fine', /told by itself/ ],
	[ 'shown', 'sim/buildings.ts', '.filter( ( of ) => work[ of ] > 0 )', '', /that part alone/ ],
	[ 'known', 'sim/work.ts', 'fine / ( heavy + fine ) * 100', 'heavy / ( heavy + fine ) * 100', /of what is left/ ],
];

const ADULTS = [ { sex: 'male', age: 30 }, { sex: 'female', age: 30 } ];
/** what a builder is good at, as shares of an ordinary adult's */
const ORDINARY = { heavy: 1, fine: 1 }, STRONG = { heavy: 1.4, fine: 0.7 }, DEFT = { heavy: 0.7, fine: 1.4 };

const sum = ( { heavy, fine } ) => heavy + fine;

/** A game with a site of a kind, its materials there, and a builder for each of `ables` standing at
 * it, rested and fed in mild air, no agent. */
function site( m, kind, ables ) {

	const sim = m.newGame( input, { seed: 3, bodies: ADULTS.slice( 0, ables.length ) } );
	sim.airOverride = 25;
	const { id } = placeFirst( sim, kind );
	supply( sim, id );
	const b = sim.state.buildings.find( ( x ) => x.id === id ), at = sim.grid.centreOf( m.buildingById( sim, id ).near().find( ( k ) => sim.grid.region[ k ] === sim.grid.main ) );
	const who = sim.state.villagers;
	who.forEach( ( v, i ) => {

		Object.assign( v, { pos: { ...at }, prev: { ...at }, path: null, action: null } );
		// (at thirty an attribute is its peak: sim/attributes.ts)
		Object.assign( v.attributes, { strength: m.PEAK * ables[ i ].heavy, dexterity: m.PEAK * ables[ i ].fine } );
		assert.deepEqual( ableOf( sim, v ), ables[ i ], 'the builder does what was asked' );

	} );
	return { sim, b, who };

}
const ableOf = ( sim, v ) => ( { heavy: sim.ability( v, 'strength' ), fine: sim.ability( v, 'dexterity' ) } );

const start = ( m, sim, v, b ) => assert.equal( m.act( sim, v.id, [ { tool: 'do', args: { action: 'build', place: b.id } } ] )[ 0 ].ok, true, 'the building begins' );

/** plays a game second with everyone's needs whole, so nothing but the work changes */
function second( sim ) {

	for ( const v of sim.state.villagers ) for ( const need in v.needs ) v.needs[ need ] = 100;
	sim.step( 1 );

}

/** the game seconds the builders take to have a site of a kind stand */
function took( m, kind, ...ables ) {

	const { sim, b, who } = site( m, kind, ables );
	for ( const v of who ) start( m, sim, v, b );
	let t = 0;
	for ( ; ! m.isBuilt( b ); t ++ ) {

		assert.ok( t < 24 * HOUR, `the ${ kind } is built` );
		second( sim );

	}
	return t;

}

const parts = {

	table: ( m ) => {

		const told = [];
		// (the hours each took before its work was two: the build bar's)
		for ( const [ kind, hours, leans ] of [ [ 'bed', 3, 1 ], [ 'chest', 1, 0 ], [ 'campfire', 0.25, - 1 ] ] ) {

			const { work } = m.buildingKind( kind );
			assert.equal( sum( work ), hours * HOUR, `${ kind }: its work in all is as it was` );
			assert.equal( Math.sign( work.fine - work.heavy ), leans, `${ kind }: the work it leans to` );
			told.push( `${ kind } ${ Math.round( 100 * work.heavy / sum( work ) ) } % heavy` );

		}
		return told.join( ', ' );

	},

	alone: ( m ) => {

		const times = {};
		for ( const kind of [ 'bed', 'chest', 'campfire' ] ) {

			const { work } = m.buildingKind( kind );
			times[ kind ] = [ ORDINARY, STRONG, DEFT ].map( ( able ) => {

				const t = took( m, kind, able ), due = work.heavy / able.heavy + work.fine / able.fine;
				// (a second lost as each part ends within one)
				assert.ok( Math.abs( t - due ) <= 2, `one builder takes as long as their abilities say (${ kind }: ${ t } s, ${ due.toFixed( 1 ) } s)` );
				return t;

			} );
			assert.ok( Math.abs( times[ kind ][ 0 ] - sum( work ) ) <= 2, `an ordinary adult takes the ${ kind }'s work in all` );

		}
		assert.ok( times.campfire[ 1 ] < times.campfire[ 2 ], 'the strong and clumsy is quicker at the campfire' );
		assert.ok( times.bed[ 2 ] < times.bed[ 1 ], 'the weak and deft is quicker at the bed' );
		// saved and loaded with both parts left, and with one
		const { work } = m.buildingKind( 'bed' );
		for ( const at of [ 1000, Math.ceil( sum( work ) / STRONG.heavy ) + 500 ] ) {

			const { sim, b, who } = site( m, 'bed', [ STRONG ] );
			start( m, sim, who[ 0 ], b );
			for ( let t = 0; t < at; t ++ ) second( sim );
			const left = m.workLeft( b );
			assert.deepEqual( [ left.heavy > 0, left.fine > 0 ], [ at === 1000, true ], 'the save is where it is meant to be' );
			const loaded = m.loadGame( sim.save(), input );
			loaded.airOverride = 25;
			for ( const game of [ sim, loaded ] ) for ( let t = 0; game.state.villagers[ 0 ].action; t ++ ) {

				assert.ok( t < 24 * HOUR, 'the bed is built' );
				second( game );

			}
			assert.ok( m.isBuilt( b ), 'and built' );
			assert.equal( loaded.save(), sim.save(), 'a game saved midway ends the same' );

		}
		return Object.entries( times ).map( ( [ kind, [ ordinary, strong, deft ] ] ) => `${ kind } ${ ordinary } s by an ordinary adult, ${ strong } s by the strong, ${ deft } s by the deft` ).join( '; ' );

	},

	parts: ( m ) => {

		const { sim, b, who: [ v ] } = site( m, 'bed', [ DEFT ] ), { work } = m.buildingKind( 'bed' );
		start( m, sim, v, b );
		let both = 0, one = 0;
		for ( let t = 0; v.action && t < 24 * HOUR; t ++ ) {

			const was = { ...b.worked }, left = m.workLeft( b );
			second( sim );
			const did = { heavy: b.worked.heavy - was.heavy, fine: b.worked.fine - was.fine }, now = m.workLeft( b );
			assert.ok( b.worked.heavy <= work.heavy && b.worked.fine <= work.fine, 'the work done is never past the kind\'s' );
			assert.equal( m.stageOf( b ) === 'built', now.heavy === 0 && now.fine === 0, 'it stands only with both done' );
			if ( left.heavy > 0 && left.fine > 0 ) {

				assert.ok( did.heavy > 0 && did.fine > 0, 'both go on together' );
				both ++;

			} else if ( now.heavy > 0 || now.fine > 0 ) {

				const of = left.heavy > 0 ? 'heavy' : 'fine', other = of === 'heavy' ? 'fine' : 'heavy';
				assert.ok( Math.abs( did[ of ] - DEFT[ of ] ) < 1e-6 && did[ other ] === 0, `one part done, the second goes to the other at that part's own ability (${ did[ of ] })` );
				one ++;

			}

		}
		assert.ok( both > 0 && one > 0 && m.isBuilt( b ), 'the bed was built through both' );
		// each part in turn the one left, a second of it
		for ( const of of [ 'heavy', 'fine' ] ) {

			const s = site( m, 'chest', [ STRONG ] ), all = m.buildingKind( 'chest' ).work;
			s.b.worked = { heavy: 0, fine: 0, [ of === 'heavy' ? 'fine' : 'heavy' ]: all[ of === 'heavy' ? 'fine' : 'heavy' ] };
			assert.equal( m.isBuilt( s.b ), false, 'one part done is not built: it stands only with both done' );
			m.work( s.sim, s.b, STRONG );
			assert.equal( s.b.worked[ of ], STRONG[ of ], `the ${ of } part left takes the whole second at that part's own ability` );

		}
		// hunger slows both alike
		const h = site( m, 'chest', [ STRONG ] );
		h.who[ 0 ].needs.satiety = 10;
		h.sim.step( 1 );
		const slowed = ableOf( h.sim, h.who[ 0 ] );
		assert.ok( slowed.heavy < STRONG.heavy && Math.abs( slowed.heavy / STRONG.heavy - slowed.fine / STRONG.fine ) < 1e-12, 'hunger slows both alike' );
		const c = site( m, 'chest', [ STRONG ] );
		c.who[ 0 ].temperature = 34;
		c.sim.step( 1 );
		const cold = ableOf( c.sim, c.who[ 0 ] );
		assert.ok( cold.fine / STRONG.fine < cold.heavy / STRONG.heavy && cold.heavy < STRONG.heavy, 'the cold slows both, the fine part more' );
		return `a deft builder ${ both } s at both, then ${ one } s at the one left`;

	},

	together: ( m ) => {

		const alone = [ took( m, 'bed', STRONG ), took( m, 'bed', DEFT ) ], { work } = m.buildingKind( 'bed' );
		const { sim, b, who } = site( m, 'bed', [ STRONG, DEFT ] );
		for ( const v of who ) start( m, sim, v, b );
		const share = work.heavy / sum( work );
		let t = 0;
		for ( ; ! m.isBuilt( b ); t ++ ) {

			assert.ok( t < 24 * HOUR, 'the bed is built' );
			const was = { ...b.worked };
			second( sim );
			if ( t === 0 ) assert.ok( Math.abs( b.worked.heavy - was.heavy - share * ( STRONG.heavy + DEFT.heavy ) ) < 1e-9 && Math.abs( b.worked.fine - was.fine - ( 1 - share ) * ( STRONG.fine + DEFT.fine ) ) < 1e-9, 'two at it, each adding their own seconds' );

		}
		assert.ok( t < Math.min( ...alone ), `two are sooner done than either alone (${ t } s, ${ alone.join( ' s and ' ) } s)` );
		second( sim );
		assert.deepEqual( who.map( ( v ) => v.action ), [ null, null ], 'both stop when it stands' );
		assert.deepEqual( who.map( ( v ) => v.last.result.value ).sort(), [ `${ b.id } is built`, `built ${ b.id }` ], 'one having finished it, the other finding it done' );
		return `a bed ${ alone[ 0 ] } s by the strong, ${ alone[ 1 ] } s by the deft, ${ t } s by the two`;

	},

	shown: ( m ) => {

		const { b } = site( m, 'bed', [ ORDINARY ] ), { work } = m.buildingKind( 'bed' ), told = ( of ) => { const { name, value, lines } = m.explainWork( b, of ); return [ name, value, ...lines ].join( ' ' ); };
		b.worked = { heavy: work.heavy, fine: work.fine / 4 };
		assert.deepEqual( m.partsOf( b ), [ { of: 'heavy', done: 1 }, { of: 'fine', done: 0.25 } ], 'each kind of work as far as it has come' );
		assert.deepEqual( [ told( 'heavy' ), told( 'fine' ) ], [ '力气活 100%', '细活 25% 剩余工作量：一名成年人约 2 小时。' ], 'each kind of work told by itself' );
		m.register( { buildings: [ { id: 'pit', radius: 0.5, work: { heavy: 60, fine: 0 } } ] } );
		assert.deepEqual( m.partsOf( { ...b, kind: 'pit', worked: { heavy: 30, fine: 0 } } ), [ { of: 'heavy', done: 0.5 } ], 'a kind with heavy work alone has that part alone' );
		return `${ told( 'heavy' ) } / ${ told( 'fine' ) }`;

	},

	known: ( m ) => {

		const { sim, b } = site( m, 'bed', [ ORDINARY ] ), { work } = m.buildingKind( 'bed' ), known = () => m.workOf( sim ).find( ( w ) => w.place === b.id );
		const at = ( heavy, fine ) => {

			b.worked = { heavy: work.heavy * heavy, fine: work.fine * fine };
			return [ known().construction, known().fine ];

		};
		const share = 100 * work.fine / sum( work );
		assert.deepEqual( at( 0, 0 ), [ 0, Math.round( share ) ], 'before it is begun, how much of what is left is fine work is the kind\'s' );
		assert.deepEqual( at( 0.5, 0.5 ), [ 50, Math.round( share ) ], 'half of each done, the same of what is left' );
		assert.equal( at( 1, 0.5 )[ 1 ], 100, 'the heavy part done, all of what is left' );
		assert.equal( at( 0.5, 1 )[ 1 ], 0, 'the fine part done, none of what is left' );
		return `a bed's work is ${ Math.round( share ) } % fine as it is marked out`;

	},

};

await checkParts( { tool: 'verify-building', files: [ 'sim/Sim.ts', 'sim/content/index.ts', 'sim/agent.ts', 'sim/registry.ts', 'sim/buildings.ts', 'sim/work.ts', 'sim/attributes.ts', 'ui/data/explain.ts' ], faults: FAULTS, parts } );
