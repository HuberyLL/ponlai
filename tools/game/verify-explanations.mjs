// Checks what the interface explains of a need, a shortage and a length of time against the rules.
//
// It plays the simulation headless in node and asserts that the explanations
// (packages/game/ui/data/explain.ts, data/ways.ts) say only what the rules then do, in the source
// language's words. A site's two kinds of work are verify-building.mjs, the catalogues' keys
// tools/game/verify-i18n.mjs. Run it after a change to those files, to what restores a need or to
// a way of taking; it is part of `npm run check`.
//
// Usage:
//   node tools/game/verify-explanations.mjs [--only part]
//
// Options:
//   --only PART   only the part named (a name below) and its planted faults
//
// The parts, each a set of promises:
// - falling: a need says how long until it is felt, and once felt until health drops, and the body
//   played on reaches both lines when it said.
// - asleep: energy says it is coming back, on the ground and in a bed, with no time counted down,
//   and it does come back; the other needs go on as they were.
// - held: on an island without palms hunger and thirst say no time, and neither falls.
// - lacking: what a site lacks says it waits for the player's mark where the islanders take none of
//   it by themselves (a bed's logs and culms), and that they gather it where they do.
// - spans: a length of time is told to the ten minutes, and one shorter than that as such.
//
// Planted faults: each part is shown to fail (FAULTS; planted-faults.mjs).
//
// Output: on stdout a line per part with what it read, a line for the planted faults, then
// `verify-explanations: all checks passed` with the count of assertions. A failed assertion prints
// node's assertion error on stderr.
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
	[ 'falling', 'ui/data/explain.ts', '( value - CRITICAL_NEED ) / perHour', 'value / perHour', /felt when it said/ ],
	[ 'falling', 'ui/data/explain.ts', 'span( value / perHour )', 'span( 2 * value / perHour )', /harmed when it said/ ],
	[ 'asleep', 'sim/content/sleep.ts', 'restores: \'energy\', ', '', /coming back on the ground/ ],
	[ 'asleep', 'sim/registry.ts', 'OPTIONS.find( ( o ) => o.id === id )?.restores', 'OPTIONS.some( ( o ) => o.id === id && o.restores ) ? \'satiety\' : undefined', /coming back on the ground/ ],
	[ 'held', 'ui/data/explain.ts', 'falls = shared.game.sim.falling.has( need )', 'falls = true', /no time/ ],
	[ 'lacking', 'ui/data/ways.ts', 'ways.find( ( y ) => ! y.own ) ?? ways[ 0 ]', 'ways[ 0 ]', /one of them/ ],
	[ 'lacking', 'sim/content/fell.ts', 'item: \'log\', each: logsOf, work: ( scale ) => logsOf( scale ) * FELL_WORK_PER_LOG, ability: \'strength\', own: false', 'item: \'log\', each: logsOf, work: ( scale ) => logsOf( scale ) * FELL_WORK_PER_LOG, ability: \'strength\', own: true', /waits for a mark/ ],
	[ 'spans', 'ui/data/explain.ts', 'if ( hours < 1 / 6 )', 'if ( hours < 0 )', /under ten/ ],
];

const AIR = 25, MENDING = '正在恢复。', TIME = /小时|分钟|天/;

/** A game of one adult in mild air, no agent, on an island's input, and the interface's view of it. */
function one( m, on = input ) {

	const sim = m.newGame( on, { seed: 3, bodies: [ { sex: 'female', age: 30 } ] } );
	sim.airOverride = AIR;
	return { sim, v: sim.state.villagers[ 0 ], shared: { game: { sim, air: () => AIR } } };

}
const told = ( m, { shared, v }, need ) => m.explainNeed( shared, v, need ).lines.join( '' );

/** the hours an explanation says */
const hoursIn = ( text ) => Number( /约 (\d+) 小时/.exec( text )?.[ 1 ] );

/** game hours until a need is at a line */
function until( { sim, v }, need, line ) {

	for ( let s = 0; ; s += 60 ) {

		assert.ok( s < 200 * HOUR, `${ need } comes to ${ line }` );
		if ( v.needs[ need ] <= line ) return s / HOUR;
		sim.step( 60 );

	}

}

const parts = {

	falling: ( m ) => {

		const read = [];
		for ( const { id } of m.needs() ) {

			const g = one( m );
			for ( const need in g.v.needs ) g.v.needs[ need ] = 100;
			g.v.needs[ id ] = m.CRITICAL_NEED + 20;
			const fine = told( m, g, id ), felt = until( g, id, m.CRITICAL_NEED );
			assert.ok( Math.abs( hoursIn( fine ) - felt ) <= 0.6, `${ id }: felt when it said (${ fine } ${ felt } h)` );
			const low = told( m, g, id ), harmed = until( g, id, 0 );
			assert.ok( Math.abs( hoursIn( low ) - harmed ) <= 0.6, `${ id }: harmed when it said (${ low } ${ harmed } h)` );
			assert.ok( low.includes( '健康开始下降' ) && low.includes( '可以恢复' ), `${ id }: a low need says what comes and what restores it` );
			read.push( fine );

		}
		return read.join( ' ' );

	},

	asleep: ( m ) => {

		const read = [];
		for ( const [ where, place ] of [ [ 'on the ground', ( _g ) => 'ground' ], [ 'in a bed', ( { sim, v } ) => {

			const { id } = placeFirst( sim, 'bed' );
			supply( sim, id );
			const b = sim.state.buildings.find( ( x ) => x.id === id ), at = sim.grid.centreOf( m.buildingById( sim, id ).near().find( ( k ) => sim.grid.region[ k ] === sim.grid.main ) );
			b.worked = { ...m.buildingKind( 'bed' ).work };
			Object.assign( v, { pos: { ...at }, prev: { ...at }, path: null, action: null } );
			return id;

		} ] ] ) {

			for ( const energy of [ 20, m.CRITICAL_NEED + 5 ] ) {

				const g = one( m );
				Object.assign( g.v.needs, { satiety: 90, hydration: 90, energy: 20 } );
				const answer = m.act( g.sim, g.v.id, [ { tool: 'do', args: { action: 'sleep', place: place( g ) } } ] )[ 0 ];
				assert.equal( answer.ok, true, `sleep begins ${ where }` );
				g.sim.step( 60 );
				g.v.needs.energy = energy;
				const text = told( m, g, 'energy' );
				assert.ok( text.endsWith( MENDING ) && ! TIME.test( text ), `energy is coming back ${ where }: ${ text }` );
				assert.match( told( m, g, 'satiety' ), TIME, 'hunger goes on while asleep' );
				g.sim.step( HOUR );
				assert.ok( g.v.needs.energy > energy, `energy does come back ${ where }` );
				if ( energy === 20 ) read.push( text );

			}

		}
		return read.join( ' ' );

	},

	held: ( m ) => {

		const g = one( m, { ...input, resources: input.resources.filter( ( r ) => r.kind !== 'palm' ) } ), read = [];
		for ( const need of [ 'satiety', 'hydration' ] ) for ( const value of [ 80, 20 ] ) {

			g.v.needs[ need ] = value;
			const text = told( m, g, need );
			assert.ok( text !== '' && ! TIME.test( text ), `${ need } at ${ value } counts no time down: no time is told (${ text })` );
			g.sim.step( HOUR );
			assert.equal( g.v.needs[ need ], value, `${ need } does not fall` );
			read.push( text );

		}
		return read.join( ' ' );

	},

	lacking: ( m ) => {

		const lines = ( item ) => m.explainNeeds( item, true ).lines.join( '' );
		// (from the rules: whether any way the islanders take by themselves gives it)
		for ( const item of new Set( m.yieldsOf().map( ( y ) => y.item ) ) ) {

			const own = m.yieldsOf().some( ( y ) => y.item === item && y.own );
			assert.equal( lines( item ).includes( '标记' ), ! own, `${ item }: whether it waits for a mark` );
			assert.ok( ! m.explainNeeds( item, false ).lines.join( '' ).includes( '不够' ), `${ item }: enough of it is not short` );

		}
		for ( const item of Object.keys( m.buildingKind( 'bed' ).materials ) ) assert.ok( lines( item ).includes( '标记砍伐' ), `a bed's ${ item } waits for a mark` );
		assert.ok( m.lackingWords( [ 'branch', 'log' ] ).includes( '标记' ), 'a mark is asked for where one of them has no other way' );
		assert.equal( m.lackingWords( [ 'nothing gives this' ] ), '', 'nothing is said of what nothing gives' );
		return `${ lines( 'log' ) } ${ lines( 'branch' ) }`;

	},

	spans: ( m ) => {

		const minutes = [ 3, 9, 10, 14, 40, 50, 120 ].map( ( n ) => m.span( n / 60 ) );
		assert.deepEqual( minutes, [ '不到 10 分钟', '不到 10 分钟', '约 10 分钟', '约 10 分钟', '约 40 分钟', '约 1 小时', '约 2 小时' ], 'a time under ten minutes is told as such, a longer one to the ten' );
		return minutes.join( ', ' );

	},

};

await checkParts( { tool: 'verify-explanations', files: [ 'sim/Sim.ts', 'sim/content/index.ts', 'sim/agent.ts', 'sim/registry.ts', 'sim/buildings.ts', 'sim/needs.ts', 'ui/data/explain.ts', 'ui/data/ways.ts' ], faults: FAULTS, parts } );
