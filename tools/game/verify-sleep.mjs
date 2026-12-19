// Checks the rules of sleep: who can fall asleep, how much a sleep gives back, and that one long sleep pays best.
//
// It plays the simulation headless in node on the island of tools/game/game-fixture.mjs and asserts
// what the rules of sleep promise (packages/game/sim/content/sleep.ts, bed.ts and the `doze` action
// of content/actions.ts). None of them says when to sleep: they make a long sleep the one that pays,
// and the check shows it. Run it after a change to them; it is part of `npm run check`. Energy
// falling awake, tiredness, exhaustion and the cold's share of rest are tools/game/verify-islanders.mjs.
//
// Usage:
//   node tools/game/verify-sleep.mjs [--only part]
//
// Options:
//   --only PART   only the part named (a name below) and its planted faults
//
// The parts, each a set of promises:
// - falling asleep: above SLEEPY nobody can fall asleep: the body's actions list no sleep, only
//   rest, and a sleep asked for is refused as not sleepy; at SLEEPY, as the body feels it (whole),
//   sleep is listed and starts, and one asleep sleeps on above it until rested. The body is told it feels sleepy (the words of the
//   `strong` grade) exactly where sleep becomes possible, and its role tells it so.
// - depth: asleep, energy does not fall; the first sleep cycle (DEEP_AFTER) gives back half of what
//   a cycle of deep sleep gives, the second all of it; a game saved and loaded mid-sleep sleeps on
//   as deep, byte for byte.
// - a day: waking rested, staying up until sleepy (fourteen hours) and sleeping on the ground until
//   rested (ten) is a day of 24 hours; in a bed the sleep takes about seven hours.
// - best: a search over ways of sleeping, on the rules' own values: lying down once energy falls to
//   a line (each from just above the critical line to SLEEPY) and sleeping a while (ten minutes to
//   sixteen hours, in steps of ten, waking once rested), played for DAYS days, for the most hours
//   awake a day with energy never at the critical line: the best sleeps once or twice a day, and
//   every way that sleeps four times a day or more gives at least an hour less awake.
//
// Planted faults: each promise is shown to fail. The rules are loaded again with one line of their
// source changed (FAULTS), and the part must fail with the message named (planted-faults.mjs).
//
// Output: on stdout a line per part with what it measured (the search's table among them), a line
// for the planted faults, then `verify-sleep: all checks passed` with the count of assertions. A
// failed assertion prints node's assertion error on stderr.
//
// GPU lock and browser: neither. Cost: a few seconds, CPU only (Node 22.18+ strips the imported
// TypeScript).
//
// Exit codes: 0 every assertion holds; 1 one failed or an error; 2 a bad option.
import '../kit/help.mjs';
import '../kit/qos.mjs';
import { readFileSync } from 'node:fs';
import { assert } from '../kit/assert-count.mjs';
import { HOUR, input } from './game-fixture.mjs';
import { checkParts } from './planted-faults.mjs';

const CATALOGUES = [ 'zh-CN', 'en' ].map( ( name ) => JSON.parse( readFileSync( new URL( `../../packages/game/ui/i18n/${ name }.json`, import.meta.url ), 'utf8' ) ) );
const DAY = 24 * HOUR;
// the days the search plays each schedule for, the first two to settle
const DAYS = 12;

/** The faults: the part each must fail, the file (under packages/game/), the text changed, what
 * stands in its place and the message it fails with. */
const FAULTS = [
	[ 'falling asleep', 'sim/content/actions.ts', 'list: ( p ) => ( p.body.energy as number ) > SLEEPY ? [] :', 'list: ( p ) => ( p.body.energy as number ) >= 100 ? [] :', /not sleepy lists no sleep/ ],
	[ 'falling asleep', 'sim/content/sleep.ts', '( Math.round( body.needs.energy ) > SLEEPY ? \'not sleepy\' : null )', 'null', /refused as not sleepy/ ],
	[ 'falling asleep', 'sim/content/sleep.ts', 'Math.round( body.needs.energy ) > SLEEPY', 'body.needs.energy > SLEEPY', /and starts/ ],
	[ 'falling asleep', 'sim/content/sleep.ts', 'export const SLEEPY = 30;', 'export const SLEEPY = 45;', /feels sleepy where/ ],
	[ 'depth', 'sim/content/sleep.ts', 'return Math.min( Math.max( asleep / DEEP_AFTER, 0 ), 1 );', 'return 1;', /first cycle gives half/ ],
	[ 'depth', 'sim/content/sleep.ts', 'fill: ( saved ) => saved ?? null', 'fill: () => null', /sleeps on as deep/ ],
	[ 'a day', 'sim/content/sleep.ts', '( DAY_ASLEEP - DEEP_AFTER / 2 )', 'DAY_ASLEEP', /a day of 24 hours/ ],
	[ 'best', 'sim/content/sleep.ts', 'return Math.min( Math.max( asleep / DEEP_AFTER, 0 ), 1 );', 'return 1;', /one or two sleeps a day give the most|an hour less awake/ ],
];

// one islander in mild air (no cold to take from its rest), energy where asked
function sleeper( r, energy ) {

	const sim = r.newGame( input, { seed: 5, bodies: [ { sex: 'female', age: 30 } ] } ), v = sim.state.villagers[ 0 ];
	sim.airOverride = 25;
	v.needs.energy = energy;
	return { sim, v };

}

const sleeps = ( r, sim, v ) => r.perceive( sim, v ).can.filter( ( c ) => c.does === 'doze' );

// energy over a day of the rules' values, minute by minute: a sleep of each length gives back
// SLEEP_PER_DAY a day as deep as it is (depthOf), and holds energy where it is meanwhile
function gained( r, minutes, perDay = r.SLEEP_PER_DAY ) {

	let e = 0;
	for ( let m = 0; m < minutes; m ++ ) e += perDay * r.depthOf( ( m + 0.5 ) * 60 ) / 1440;
	return e;

}

const parts = {

	'falling asleep': ( r ) => {

		const { sim, v } = sleeper( r, r.SLEEPY + 1 );
		assert.deepEqual( sleeps( r, sim, v ), [], 'one not sleepy lists no sleep' );
		assert.ok( r.perceive( sim, v ).can.some( ( c ) => c.does === 'repose' ), 'resting is there' );
		const [ refused ] = r.act( sim, v.id, [ { tool: 'do', args: { action: 'sleep' } } ] );
		assert.ok( refused.ok === false && /not sleepy/.test( refused.reason ?? refused.error ?? '' ), `a sleep asked for is refused as not sleepy (${ JSON.stringify( refused ) })` );
		assert.equal( v.action, null );

		// (energy as the body feels it, whole: what is listed is what starts)
		v.needs.energy = r.SLEEPY + 0.4;
		assert.equal( sleeps( r, sim, v ).length, 1, 'sleepy: sleep is listed' );
		assert.deepEqual( r.act( sim, v.id, [ { tool: 'do', args: { action: 'sleep' } } ] ), [ { ok: true, value: 'under way' } ], 'and starts' );
		let slept = 0;
		while ( v.action && slept < DAY ) {

			sim.step( 60 );
			slept += 60;

		}
		assert.deepEqual( v.last.result, { ok: true, value: 'woke rested' }, 'asleep, one sleeps on above SLEEPY until rested' );

		// the body is told it is sleepy where sleep becomes possible, and not above it
		const tell = ( energy ) => {

			v.needs.energy = energy;
			const { request } = r.wordsReading.decide( r.perceive( sim, v ) );
			return Object.values( request.state ).join( '\n' );

		};
		const sleepy = CATALOGUES.map( ( c ) => c.islander.need.energy.strong ), above = tell( r.SLEEPY + 0.5 ), at = tell( r.SLEEPY );
		assert.ok( sleepy.some( ( w ) => at.includes( w ) ) && ! sleepy.some( ( w ) => above.includes( w ) ), `the body feels sleepy where it can fall asleep (${ r.SLEEPY })` );
		for ( const c of CATALOGUES ) for ( const role of [ c.islander.body.role, c.islander.brain.role ] ) assert.ok( /困了才睡得着|only once I am sleepy/.test( role ) && /一个半小时|hour and a half/.test( role ), 'both roles tell that one falls asleep only sleepy and that a sleep begins light' );
		return `nobody falls asleep above ${ r.SLEEPY } (refused, not listed, only rest); at it sleep starts and goes on to rested (${ ( slept / HOUR ).toFixed( 1 ) } h); the body feels sleepy from there`;

	},

	depth: ( r ) => {

		const { sim, v } = sleeper( r, 30 );
		r.act( sim, v.id, [ { tool: 'do', args: { action: 'sleep' } } ] );
		sim.step( 1 );
		assert.ok( Math.abs( v.needs.energy - 30 ) < 0.01, 'asleep, energy does not fall' );
		sim.step( r.DEEP_AFTER - 1 );
		const first = v.needs.energy - 30, cycle = r.SLEEP_PER_DAY * r.DEEP_AFTER / DAY;
		// (half the save: saved and loaded mid-sleep, it sleeps on as deep)
		const loaded = r.loadGame( sim.save(), input );
		loaded.airOverride = 25;
		sim.step( r.DEEP_AFTER );
		const second = v.needs.energy - 30 - first;
		assert.ok( Math.abs( first - cycle / 2 ) < 0.01, `the first cycle gives half of a deep one (${ first.toFixed( 2 ) } of ${ cycle.toFixed( 2 ) })` );
		assert.ok( Math.abs( second - cycle ) < 0.01, `the second gives all of it (${ second.toFixed( 2 ) })` );
		loaded.step( r.DEEP_AFTER );
		assert.equal( loaded.state.villagers[ 0 ].needs.energy, v.needs.energy, 'loaded mid-sleep, it sleeps on as deep' );
		assert.equal( loaded.save(), sim.save(), 'loaded mid-sleep, it sleeps on as deep, byte for byte' );
		return `asleep energy holds; the first ${ r.DEEP_AFTER / 60 } minutes give ${ first.toFixed( 2 ) }, the next ${ second.toFixed( 2 ) }; a save mid-sleep sleeps on alike`;

	},

	'a day': ( r ) => {

		const { sim, v } = sleeper( r, r.SLEEPY );
		r.act( sim, v.id, [ { tool: 'do', args: { action: 'sleep' } } ] );
		let slept = 0;
		while ( v.action ) {

			sim.step( 60 );
			slept += 60;

		}
		const awake = ( r.NEED_MAX - r.SLEEPY ) / r.ENERGY_PER_DAY * DAY;
		assert.ok( Math.abs( awake - 14 * HOUR ) < 1 && Math.abs( awake + slept - DAY ) <= 120, `awake until sleepy and asleep until rested make a day of 24 hours (${ ( awake / HOUR ).toFixed( 2 ) } + ${ ( slept / HOUR ).toFixed( 2 ) } h on the ground)` );
		let bed = 0;
		while ( gained( r, bed, r.BED_SLEEP * r.SLEEP_PER_DAY ) < r.NEED_MAX - r.SLEEPY ) bed ++;
		assert.ok( bed > 6.7 * 60 && bed < 7.1 * 60, `in a bed about seven hours (${ ( bed / 60 ).toFixed( 2 ) } h)` );
		return `${ ( awake / HOUR ).toFixed( 1 ) } h awake until sleepy, then ${ ( slept / HOUR ).toFixed( 1 ) } h asleep on the ground to rested, ${ ( bed / 60 ).toFixed( 1 ) } h in a bed`;

	},

	best: ( r ) => {

		// one way of sleeping: lie down once energy is at `at` or below (never above SLEEPY: one
		// cannot fall asleep there), sleep `length` minutes or until rested, from rested at the
		// start; the days after the first two are judged: energy above the critical line; the hours
		// awake and the sleeps a day, or null where it fails
		const play = ( at, length ) => {

			let e = r.NEED_MAX, into = null, slept = 0, sleeps = 0, ok = true;
			for ( let m = 0; m < DAYS * 1440; m ++ ) {

				const judged = m >= 2 * 1440;
				if ( into === null && e <= at ) {

					into = 0;
					if ( judged ) sleeps ++;

				}
				if ( into !== null ) {

					e = Math.min( r.NEED_MAX, e + r.SLEEP_PER_DAY * r.depthOf( ( into + 0.5 ) * 60 ) / 1440 );
					if ( judged ) slept ++;
					if ( ++ into >= length || e >= r.NEED_MAX ) into = null;

				} else e = Math.max( 0, e - r.ENERGY_PER_DAY / 1440 );
				if ( judged && e <= r.CRITICAL_NEED ) ok = false;

			}
			return ok ? { awake: 24 - slept / ( DAYS - 2 ) / 60, sleeps: sleeps / ( DAYS - 2 ) } : null;

		};
		// the most hours awake for each number of sleeps a day (rounded), over every way
		const best = new Map();
		for ( let at = r.CRITICAL_NEED + 1; at <= r.SLEEPY; at ++ ) for ( let length = 10; length <= 16 * 60; length += 10 ) {

			const got = play( at, length );
			if ( got === null ) continue;
			const n = Math.round( got.sleeps );
			if ( ! best.has( n ) || got.awake > best.get( n ).awake ) best.set( n, { at, length, ...got } );

		}
		const table = [ ...best ].sort( ( a, b ) => a[ 0 ] - b[ 0 ] ).map( ( [ n, t ] ) => ( { n, ...t } ) );
		const top = [ ...table ].sort( ( a, b ) => b.awake - a.awake )[ 0 ];
		const told = table.filter( ( t ) => t.n <= 8 ).map( ( t ) => `${ t.n } a day: ${ t.awake.toFixed( 1 ) } h awake (lying down at ${ t.at }, ${ ( t.length / 60 ).toFixed( 1 ) } h at most)` ).join( '; ' );
		assert.ok( top.n <= 2, `one or two sleeps a day give the most hours awake (${ told })` );
		for ( const t of table ) if ( t.n >= 4 ) assert.ok( top.awake - t.awake >= 1, `${ t.n } sleeps a day give at least an hour less awake than ${ top.n } (${ told })` );
		assert.ok( table.some( ( t ) => t.n >= 4 ), `ways of four or more sleeps a day were played (${ told })` );
		return `sleeps a day -> most hours awake: ${ told }; more sleeps a day give fewer still`;

	},

};

await checkParts( {
	tool: 'verify-sleep', faults: FAULTS, parts,
	files: [ 'sim/Sim.ts', 'sim/agent.ts', 'sim/needs.ts', 'sim/content/sleep.ts', 'sim/content/bed.ts', 'brain/Reading.ts' ],
} );
