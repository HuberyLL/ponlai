// Checks that things of every shape, size and weight are held as people hold them, with no browser.
//
// A body of the motion library takes up each thing of a general set (demos/motions/things.ts: a nut to a crate, with
// a handle and without) from the ground, walks off with it round two corners, and puts it down (packages/motion/):
// a grown man and woman, a left-handed man and a child (BODIES). No thing says how it is held; the check reads
// every frame what would be drawn, and holds that
// - it is taken up within TAKEN seconds and let go of within LET of arriving, and every hold (Load.ts `Hold`) comes up;
// - what lies near a body it takes up within COMES seconds, on whichever side of it that is and whichever way it faces (`about`);
// - hands really hold it: a palm that holds it, the one that steadies it on the other's shoulder too, is within
//   OFF of its surface but for LOOSE of the frames, and turned to it (FACED) but for AWAY of them, and half of the
//   time at least TOUCHING of its five fingers lie on it;
// - a palm that has come to lie on it stays so until it is to put it down: it turns from it again by at most BACK;
// - what is open is kept upright, within TILTED of it;
// - nothing jumps: the speed of what is held changes by at most LOADED in a frame, a joint's by JUMP, and a joint's
//   turning speed by JERK;
// - no arm is wrung: a hand is turned about its forearm by at most WRUNG and bends from it by at most BENT;
// - it is carried clear of the legs: as the body walks it is at most INSIDE in them;
// - the body walks upright with it: it goes no lower than STOOPED for it;
// - it lies on the ground, never in it or over it, to LAID;
// - the same calls give the same movements, to the last bit.
//
// What it measures today is in its output; the limits stand about a half over that, and well under what a planted
// fault reads. `--faults` plants those: a body whose hands do not come to what it holds, whose palms stay as the
// capture has them, or turn to it by the shorter way where no arm turns so, whose fingers stay open, that takes a
// thing for a narrower one, that does not know what is open, whose load is in its hands at once, whose arm does not
// make way for the leg, that goes lower for what it carries, with a hand turned over, that lets go in the air, and that
// stands still a step from where it is to begin. Each must fail the rule it breaks.
//
// Run it after a change to packages/motion/ or to the motion libraries (tools/motion/README.md).
//
// Usage:
//   node tools/motion/verify-holds.mjs [<thing>,...] [--table] [--faults] [--trace]
//
// Options:
//   <thing>,...   only these things
//   --table       prints a line for each body and thing: every measure, and the second of the worst
//   --faults      its planted faults too: they prove the check
//   --trace       prints every sixth frame of each play, for reading a fault
//
// Output: one line on stdout with the frames read, the worst of each measure and the count of assertions made; a
// failed assertion's message and stack on stderr.
//
// GPU lock and browser: neither. Cost: some seconds, CPU only.
//
// Exit codes: 0 every check passes; 1 a check failed (the assertion is thrown); 2 bad usage, or the motion libraries
// are missing (fetch them: node tools/repo/assets.mjs pull).
import '../kit/help.mjs';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { THINGS, fits } from '../../demos/motions/things.ts';
import { MotionChoice, Performer, holdOf, readLibrary, singly } from '../../packages/motion/index.ts';
import { BONES } from '../../packages/motion/Fingers.ts';
import { J, STANDARD } from '../../packages/motion/Skeleton.ts';
import { turn } from '../../packages/motion/quat.ts';
import { assert, assertions } from '../kit/assert-count.mjs';
import { Aloof, Snatching, Through, Unturned, after, bodyWith, nothing, twisted } from './faults.mjs';
import { HANDS, Seen } from './seen.mjs';

const ROOT = resolve( import.meta.dirname, '../..' ), DT = 1 / 60, WALK = 1.3;
/** the hip joints' height of a grown body (m) */
const LEG = 0.92;
const BODIES = [
	{ name: 'man', set: 'man', leg: LEG },
	{ name: 'woman', set: 'woman', leg: 0.86 },
	{ name: 'left-handed man', set: 'man', leg: LEG, leftHanded: true, pick: 0.6 },
	{ name: 'child', set: 'woman', leg: 0.55, pick: 0.15 },
];
/** s */
const TAKEN = 7, LET = 6, COMES = 10;
/** how far from a body what it is to take up from wherever it stands lies (m), and how many ways round */
const NEAR_BY = [ 0.35, 0.65, 1.1 ], ROUND = 8;
/** m, and the shares of the frames; the cosine of the palm's way and the way into the thing; rad; fingers */
const OFF = 0.015, LOOSE = 0.15, FACED = 0.5, AWAY = 0.17, BACK = 0.85, TOUCHING = 3;
/** rad; m/s in a frame, rad/s in a frame (of a grown body: a smaller one moves quicker); rad */
const TILTED = 0.05, LOADED = 2, JUMP = 4, JERK = 16, WRUNG = 1.3, BENT = 1.25;
/** m; legs; m */
const INSIDE = 0.06, STOOPED = 0.05, LAID = 0.005;

// A grown person's fingers (Fingers.ts), the left hand's: each one's root from the wrist, the way it is straight and
// the way it bends to, and its bones' lengths (m, at legs of 0.94 m).
const hand = ( flip ) => [
	[ [ 0.028, 0, 0.001 ], [ 0.65, - 0.2, 0.73 ], [ 0.6, - 0.6, - 0.5 ], [ 0.082, 0.031, 0.036 ] ],
	...[ [ 0.149, 0.03, [ 0.033, 0.03, 0.032 ] ], [ 0.1515, 0.003, [ 0.04, 0.04, 0.038 ] ], [ 0.148, - 0.024, [ 0.034, 0.033, 0.035 ] ], [ 0.1375, - 0.046, [ 0.027, 0.028, 0.024 ] ] ].map( ( [ x, z, l ] ) => [ [ x, 0.004, z ], [ 1, 0, 0 ], [ 0, - 1, 0 ], l ] ),
].map( ( [ base, straight, bends, lengths ] ) => {

	const long = Math.hypot( ...straight ), s = straight.map( ( v ) => v / long ), on = s.reduce( ( sum, v, k ) => sum + v * bends[ k ], 0 ), b = bends.map( ( v, k ) => v - s[ k ] * on ), l = Math.hypot( ...b );
	const mirrored = ( v ) => [ v[ 0 ] * flip, v[ 1 ], v[ 2 ] ], legs = ( v ) => v / 0.94;
	return { base: mirrored( base.map( legs ) ), straight: mirrored( s ), bends: mirrored( b.map( ( v ) => v / l ) ), lengths: lengths.map( legs ), rest: [ 0.3, 0.35, 0.2 ], thick: 0.0125 };

} );
const FINGERS = [ hand( 1 ), hand( - 1 ) ], NEAR = 0.006;
/** the way it walks (m), and when it sets off (s) */
const LINE = [ [ 0, 0 ], [ 0, 3 ], [ 3, 3 ], [ 3, 6 ] ], GOES = 7;
function along( far, out ) {

	let [ x, z ] = LINE[ 0 ], left = Math.max( far, 0 );
	for ( const [ a, b ] of LINE.slice( 1 ) ) {

		const d = Math.hypot( a - x, b - z ), k = Math.min( left / d, 1 );
		x += ( a - x ) * k;
		z += ( b - z ) * k;
		left -= d * k;
		if ( k < 1 ) break;

	}
	out[ 0 ] = x;
	out[ 1 ] = z;

}

const share = ( list, over ) => list.length ? list.filter( over ).length / list.length : 1;
const middle = ( list, u = 0.5 ) => list.toSorted( ( a, b ) => a - b )[ Math.floor( ( list.length - 1 ) * u ) ] ?? NaN;
const UP = [ 0, 1, 0 ];

/** The measures of a body that takes up `load`, walks with it and puts it down. `told`: what it is told of the thing,
 * if not what it is; `floor`: the ground it is told of. */
export function play( choice, load, { pick = 0.35, leg = LEG, leftHanded = false, Body = Performer, told = {}, floor = 0, trace = false } = {} ) {

	const me = new Body( choice, { leg, offsets: STANDARD, fingers: FINGERS } ), ground = () => floor, lies = { ...load, ...told };
	me.leftHanded = leftHanded;
	me.put( { x: 0, z: 0, turn: 0 }, 'free', pick, null, ground );
	const hold = holdOf( load, leg ), one = singly( hold ), STOP = GOES + 9 / WALK + 1, END = STOP + LET + 1;
	const r = { hold, leg, frames: 0, taken: Infinity, let: Infinity, palms: [], facing: [], back: [ 0, '', 0 ], fingers: [], tilt: 0, load: [ 0, 0 ], joint: [ 0, '', 0 ], jerk: [ 0, '', 0 ], wrung: 0, bent: 0, inside: 0, lies: 0, stoops: [], marks: 0 };
	const seen = new Seen( DT, me.body ), w = [ 0, 0, 0 ];
	// (the least each palm that lies on it was turned from it since it does)
	let had = false, least = [ Infinity, Infinity ];
	for ( let n = 0; n < END / DT; n ++ ) {

		const t = n * DT, far = ( s ) => Math.max( Math.min( s, STOP ) - GOES, 0 ) * WALK;
		me.step( DT, { way: 'free', by: 'free', load: t > 1 && t < STOP ? lies : null, to: t < GOES ? { x: 0, z: 0, turn: 0 } : { x: 3, z: 6, turn: 0 }, where: ( a, out ) => along( far( t + a ), out ) }, ground );
		const { hands, shown } = me, { turns, places, held, at, turned } = shown;
		r.frames ++;
		if ( held && ! had && r.taken === Infinity ) r.taken = t - 1;
		if ( ! held && had ) r.let = t - STOP;
		had = held;

		// how each joint, and what is held, goes on from the last frame
		seen.read( shown, shown.load && load );
		for ( const x of seen.at ) r.marks = ( r.marks * 31 + Math.fround( x ) * 1e6 ) % 1e9;
		if ( seen.jump[ 0 ] > r.joint[ 0 ] ) r.joint = [ ...seen.jump, t ];
		if ( seen.jerk[ 0 ] > r.jerk[ 0 ] ) r.jerk = [ ...seen.jerk, t ];
		if ( seen.flung > r.load[ 0 ] ) r.load = [ seen.flung, t ];
		r.wrung = Math.max( r.wrung, seen.wrung );
		r.bent = Math.max( r.bent, seen.bent );
		// (no part of it is in the ground; and off the hands it lies on it)
		if ( shown.load ) {

			const low = Math.min( ...seen.lies( () => 0 ) );
			r.lies = Math.max( r.lies, held ? - low : Math.abs( low ) );

		}
		const lay = [ Infinity, Infinity ];
		if ( ! held ) {

			least = lay;
			continue;

		}

		// (what lies on the shoulder the other hand steadies where the captured one does)
		const walks = t > GOES && t < STOP - 0.5, lead = leftHanded ? 0 : 1, holding = one || hold === 'shoulder' && hands.share[ 1 - lead ] < 0.95 ? [ lead ] : [ 0, 1 ];
		let off = 0, faces = 1, touch = 0;
		for ( const i of holding ) {

			const h = HANDS[ i ], palm = seen.palm( i, hands.tool, one );
			const gap = Math.abs( palm.off - ( one ? hands.apart * leg : 0 ) ), from = Math.acos( Math.min( Math.max( palm.faces, - 1 ), 1 ) );
			off = Math.max( off, gap );
			faces = Math.min( faces, palm.faces );
			lay[ i ] = gap > OFF ? Infinity : Math.min( least[ i ], from );
			if ( t < STOP && from - lay[ i ] > r.back[ 0 ] ) r.back = [ from - lay[ i ], i ? 'right' : 'left', t ];
			FINGERS[ i ].forEach( ( { base, straight, bends, lengths, rest, thick }, f ) => {

				const root = [ ...base ];
				let a = 0, near = Infinity;
				for ( let k = 0; k < BONES; k ++ ) {

					a += rest[ k ] + shown.bends[ ( i * 5 + f ) * 3 + k ];
					const bone = root.map( ( _, m ) => ( straight[ m ] * Math.cos( a ) + bends[ m ] * Math.sin( a ) ) * lengths[ k ] );
					for ( const u of [ 0.5, 1 ] ) {

						turn( w, 0, turns, h * 4, root.map( ( x, m ) => x + bone[ m ] * u ), 0 );
						near = Math.min( near, seen.gap( w.map( ( x, m ) => x * leg + places[ h * 3 + m ] ), one ) );

					}
					bone.forEach( ( x, m ) => root[ m ] += x );

				}
				if ( near < thick * leg + NEAR ) touch ++;

			} );

		}
		least = lay;
		r.palms.push( off );
		r.facing.push( faces );
		r.fingers.push( touch / holding.length );
		if ( load.open && t > r.taken + 2 && t < STOP - 0.5 ) {

			turn( w, 0, turned, 0, UP, 0 );
			r.tilt = Math.max( r.tilt, Math.acos( Math.min( w[ 1 ], 1 ) ) );

		}
		let inside = 0;
		for ( const [ a, b, wide ] of [ [ 'UpperLeg', 'LowerLeg', 0.08 ], [ 'LowerLeg', 'Foot', 0.055 ] ] ) for ( const side of [ 'left', 'right' ] ) for ( const u of [ 0, 0.25, 0.5, 0.75 ] ) {

			const p = J[ side + a ] * 3, o = J[ side + b ] * 3;
			inside = Math.max( inside, wide * leg - seen.gap( [ 0, 1, 2 ].map( ( k ) => places[ p + k ] + ( places[ o + k ] - places[ p + k ] ) * u ) ) );

		}
		if ( walks ) {

			r.stoops.push( - me.whole.way[ 1 ] );
			r.inside = Math.max( r.inside, inside );

		}
		if ( trace && n % 6 === 0 ) console.log( [ t.toFixed( 1 ), shown.way ?? '-', me.moves, `at ${ Array.from( at, ( x ) => x.toFixed( 2 ) ) }`, `palm ${ ( off * 1e3 ).toFixed( 0 ) } mm`, `faces ${ faces.toFixed( 2 ) }`, `fingers ${ touch }`, `leg ${ ( inside * 1e3 ).toFixed( 0 ) } mm`, `lower ${ ( - me.whole.way[ 1 ] ).toFixed( 2 ) }` ].join( '\t' ) );

	}
	return r;

}

/** The seconds in which a body takes up what lies near it, from each place about it: the most, and where it then lies. */
function about( choice, { pick = 0.35, leg = LEG, leftHanded = false, Body = Performer } ) {

	const ground = () => 0, DT = 1 / 30;
	let worst = [ 0, '' ];
	NEAR_BY.forEach( ( far, d ) => {

		for ( let k = 0; k < ROUND; k ++ ) {

			const me = new Body( choice, { leg, offsets: STANDARD } ), way = ( k + 0.25 ) * 2 * Math.PI / ROUND, faces = ( k + d ) % 4, turn = faces * Math.PI / 2 + 0.1, id = k % 2 ? 'box' : 'cup';
			const load = { id, ...THINGS[ id ] }, lies = { x: Math.sin( way ) * far, z: Math.cos( way ) * far, turn: 0.7 };
			me.leftHanded = leftHanded;
			me.put( { x: 0, z: 0, turn }, 'free', ( pick + k * 0.11 + faces * 0.23 ) % 1, null, ground );
			let t = - 1;
			for ( ; ! me.shown.held && t < 2 * COMES; t += DT ) me.step( DT, { way: 'free', by: 'free', load: t > 0 ? load : null, lies, to: { x: 0, z: 0, turn }, where: ( _, out ) => out.fill( 0 ) }, ground );
			if ( t > worst[ 0 ] ) worst = [ t, `the ${ id } ${ far } m from it, ${ ( ( way - turn ) * 180 / Math.PI ).toFixed( 0 ) }° from where it faces` ];

		}

	} );
	return worst;

}

/** A choice from motion libraries' files. */
export async function read( names ) {

	return new MotionChoice( await readLibrary( names.map( ( name ) => {

		const file = `${ ROOT }/public/characters/motions/${ name }.motion`;
		if ( ! existsSync( file ) ) {

			console.error( `verify-holds: ${ file } is missing; fetch the assets (node tools/repo/assets.mjs pull)` );
			process.exit( 2 );

		}
		const b = readFileSync( file );
		return b.buffer.slice( b.byteOffset, b.byteOffset + b.length );

	} ) ) );

}

/** What each rule says of a play: its name, what was read, and the most it may be. */
const RULES = {
	'seconds to take it up': [ ( r ) => r.taken, TAKEN ],
	'seconds to let go of it': [ ( r ) => r.let, LET ],
	'share of frames with a palm off it': [ ( r ) => share( r.palms, ( x ) => x > OFF ), LOOSE ],
	'share of frames with a palm turned from it': [ ( r ) => share( r.facing, ( x ) => x < FACED ), AWAY ],
	'a palm turned from it again (rad)': [ ( r ) => r.back[ 0 ], BACK ],
	'fingers off it': [ ( r ) => 5 - middle( r.fingers ), 5 - TOUCHING ],
	'tilt of what is open (rad)': [ ( r ) => r.tilt, TILTED ],
	'jump of its speed (m/s)': [ ( r ) => r.load[ 0 ], LOADED ],
	'jump of a joint\'s speed (m/s)': [ ( r ) => r.joint[ 0 ], JUMP ],
	'jerk of a joint (rad/s)': [ ( r ) => r.jerk[ 0 ] * r.leg / LEG, JERK ],
	'a hand wrung (rad)': [ ( r ) => r.wrung, WRUNG ],
	'a hand bent (rad)': [ ( r ) => r.bent, BENT ],
	'in a leg as it walks (m)': [ ( r ) => r.inside, INSIDE ],
	'lower for it as it walks (legs)': [ ( r ) => middle( r.stoops ), STOOPED ],
	'off the ground it lies on (m)': [ ( r ) => r.lies, LAID ],
};
const judge = ( r ) => Object.entries( RULES ).filter( ( [ , [ of, most ] ] ) => ! ( of( r ) <= most ) ).map( ( [ rule, [ of, most ] ] ) => `${ rule }: ${ of( r ).toFixed( 3 ) }, at most ${ most }` );

// ---- the planted faults (faults.mjs)
const Stooping = bodyWith( ( hands ) => after( hands, 'ask', ( fit ) => {

	if ( ! hands.held ) return;
	fit.pull( J.hips, 0, 0, 0, UP, 1 );
	fit.end( fit.way[ 1 ] + 0.2, 1000 );

} ) );
const FAULTS = [
	[ 'its hands not coming to it', 'box', { Body: Aloof }, /palm off/ ],
	[ 'its palms as the capture has them', 'bundle', { Body: Unturned }, /palm turned/ ],
	[ 'its palms turned to it by the shorter way, whatever way an arm turns', 'pole', { Body: bodyWith( ( hands ) => hands.goesRound = () => 0 ) }, /turned from it again/ ],
	[ 'its fingers open', 'coconut', { Body: bodyWith( ( { grasp } ) => grasp.close = nothing ) }, /fingers off/ ],
	[ 'taking it for a narrower one', 'crate', { told: { half: [ 0.2, 0.2, 0.15 ] } }, /palm off/ ],
	[ 'not told that it is open', 'cup', { told: { open: false } }, /tilt/ ],
	[ 'it in the hands at once', 'log', { Body: Snatching }, /jump of its speed/ ],
	[ 'its arm not making way for the leg', 'basket', { who: 'woman', Body: Through }, /in a leg/ ],
	[ 'going lower for it', 'box', { Body: Stooping }, /lower for it/ ],
	[ 'a hand turned over', 'stick', { Body: twisted( J.rightHand, 0, () => Math.PI / 2 ) }, /wrung/ ],
	[ 'let go of in the air', 'pot', { floor: 0.1 }, /off the ground/ ],
];
/** it stands still a step from where it is to begin, as if it were there, and never grows impatient of that */
class Idle extends Performer {

	travel( ...step ) {

		super.travel( ...step );
		this.stalled = this.waited = 0;

	}

}

if ( process.argv[ 1 ] === import.meta.filename ) {

	const args = process.argv.slice( 2 ), only = args.find( ( a ) => ! a.startsWith( '--' ) )?.split( ',' ), table = args.includes( '--table' ), unknown = [ ...only?.filter( ( id ) => ! THINGS[ id ] ) ?? [], ...args.filter( ( a ) => a.startsWith( '--' ) && ! [ '--table', '--faults', '--trace' ].includes( a ) ) ];
	if ( unknown.length ) {

		console.error( `verify-holds: unknown ${ unknown.join( ', ' ) } (node tools/motion/verify-holds.mjs --help)` );
		process.exit( 2 );

	}
	const choices = new Map(), worst = new Map(), holds = new Set(), broken = [];
	let frames = 0, first = null, slowest = [ 0, '' ];
	for ( const { name, set, ...body } of BODIES ) {

		if ( ! choices.has( set ) ) choices.set( set, await read( [ set, 'work' ] ) );
		for ( const [ id, thing ] of Object.entries( THINGS ) ) {

			if ( only && ! only.includes( id ) || ! fits( thing, body.leg ) ) continue;
			const load = { id, ...thing }, r = play( choices.get( set ), load, { ...body, trace: args.includes( '--trace' ) } );
			first ??= [ load, set, body, r.marks ];
			frames += r.frames;
			holds.add( r.hold );
			broken.push( ...judge( r ).map( ( said ) => `the ${ name } with the ${ id } (${ r.hold }), ${ said }` ) );
			for ( const [ rule, [ of ] ] of Object.entries( RULES ) ) if ( ! ( of( r ) <= ( worst.get( rule )?.[ 0 ] ?? - Infinity ) ) ) worst.set( rule, [ of( r ), `${ name }, ${ id }` ] );
			if ( table ) console.log( [ name, id, r.hold, `taken ${ r.taken.toFixed( 1 ) } let ${ r.let.toFixed( 1 ) }`, `palm ${ ( middle( r.palms ) * 1e3 ).toFixed( 0 ) }/${ ( middle( r.palms, 0.95 ) * 1e3 ).toFixed( 0 ) } mm off ${ ( share( r.palms, ( x ) => x > OFF ) * 100 ).toFixed( 0 ) } % away ${ ( share( r.facing, ( x ) => x < FACED ) * 100 ).toFixed( 0 ) } % again ${ r.back[ 0 ].toFixed( 2 ) } ${ r.back[ 1 ] }@${ r.back[ 2 ].toFixed( 1 ) }`, `fingers ${ middle( r.fingers ) }`, `tilt ${ r.tilt.toFixed( 2 ) }`, `load ${ r.load[ 0 ].toFixed( 1 ) }@${ r.load[ 1 ].toFixed( 1 ) } joint ${ r.joint[ 0 ].toFixed( 1 ) } ${ r.joint[ 1 ] }@${ r.joint[ 2 ].toFixed( 1 ) } jerk ${ r.jerk[ 0 ].toFixed( 0 ) } ${ r.jerk[ 1 ] }@${ r.jerk[ 2 ].toFixed( 1 ) }`, `wrung ${ r.wrung.toFixed( 2 ) } bent ${ r.bent.toFixed( 2 ) }`, `leg ${ ( r.inside * 1e3 ).toFixed( 0 ) } mm`, `stoop ${ middle( r.stoops ).toFixed( 2 ) } lies ${ ( r.lies * 1e3 ).toFixed( 1 ) } mm` ].join( ' | ' ) );

		}
		if ( only ) continue;
		const [ comes, where ] = about( choices.get( set ), body );
		if ( comes > slowest[ 0 ] ) slowest = [ comes, `${ name }, ${ where }` ];
		if ( ! ( comes < COMES ) ) broken.push( `the ${ name } takes up ${ where }, in ${ comes.toFixed( 1 ) } s, at most ${ COMES }` );

	}
	assert.equal( broken.join( '\n' ), '', 'every thing is held as the rules say' );
	if ( first ) assert.equal( play( choices.get( first[ 1 ] ), first[ 0 ], first[ 2 ] ).marks, first[ 3 ], 'the same calls give the same movements' );
	if ( ! only ) assert.equal( [ 'fingers', 'fist', 'hang', 'palms', 'sides', 'arms', 'shoulder' ].filter( ( hold ) => ! holds.has( hold ) ).join(), '', 'every hold comes up' );
	if ( args.includes( '--faults' ) ) for ( const [ fault, id, { who, ...how }, message ] of FAULTS ) {

		const { name, set = 'man', ...body } = BODIES.find( ( { name } ) => name === who ) ?? {}, said = judge( play( choices.get( set ), { id, ...THINGS[ id ] }, { ...body, ...how } ) );
		if ( table ) console.log( `with the ${ id }, ${ fault }: ${ said.join( '; ' ) || 'none' }` );
		assert.ok( said.some( ( s ) => message.test( s ) ), `a ${ name ?? 'body' } with the ${ id }, ${ fault }, must break the rule ${ message }, and breaks: ${ said.join( '; ' ) || 'none' }` );

	}
	if ( args.includes( '--faults' ) ) {

		const { name, set, ...body } = BODIES.at( - 1 ), [ comes, where ] = about( choices.get( set ), { ...body, Body: Idle } );
		assert.ok( ! ( comes < COMES ), `the ${ name }, standing still a step from where it is to begin, must be longer than ${ COMES } s about it, and takes ${ comes.toFixed( 1 ) } s at most (${ where })` );

	}
	console.log( `verify-holds: ${ frames } frames; at worst ${ [ ...worst ].map( ( [ rule, [ value, who ] ] ) => `${ rule } ${ value.toFixed( 3 ) } (${ who })` ).join( ', ' ) }${ only ? '' : `, seconds to take up what lies about it ${ slowest[ 0 ].toFixed( 1 ) } (${ slowest[ 1 ] })` }${ args.includes( '--faults' ) ? `; ${ FAULTS.length + 1 } planted faults found` : '' } (${ assertions() } assertions)` );

}
