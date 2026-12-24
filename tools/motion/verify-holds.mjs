// Checks that things of every shape, size and weight are held as people hold them, with no browser.
//
// A body of the motion library takes up each thing of a general set (app/motions/things.ts: a nut to a crate, with
// a handle and without) from the ground, walks off with it round two corners, and puts it down (packages/motion/):
// a grown man and woman, a left-handed man and a child (BODIES). No thing says how it is held; the check reads
// every frame what would be drawn, and holds that
// - it is taken up within TAKEN seconds and let go of within LET of arriving, and every hold (Load.ts `Hold`) comes up;
// - hands really hold it: a palm that holds it, the one that steadies it on the other's shoulder too, is within
//   OFF of its surface but for LOOSE of the frames, and turned to it (FACED) but for AWAY of them, and half of the
//   time at least TOUCHING of its five fingers lie on it;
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
// capture has them, whose fingers stay open, that takes a thing for a narrower one, that does not know what is open,
// whose load is in its hands at once, whose arm does not make way for the leg, that goes lower for what it carries, with
// a hand turned over, and that lets go in the air. Each must fail the rule it breaks.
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
import { THINGS } from '../../app/motions/things.ts';
import { Choice, Performer, holdOf, readLibrary, singly } from '../../packages/motion/index.ts';
import { pointOf } from '../../packages/motion/Arm.ts';
import { BONES } from '../../packages/motion/Fingers.ts';
import { gapTo } from '../../packages/motion/Load.ts';
import { COUNT, J, JOINTS, PARENT, STANDARD } from '../../packages/motion/Skeleton.ts';
import { from, mul, seenFrom, toVector, turn, wrap } from '../../packages/motion/quat.ts';
import { assert, assertions } from '../kit/assert-count.mjs';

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
const TAKEN = 7, LET = 6;
/** m, and the shares of the frames; the cosine of the palm's way and the way into the thing; fingers */
const OFF = 0.015, LOOSE = 0.15, FACED = 0.5, AWAY = 0.17, TOUCHING = 3;
/** rad; m/s in a frame, rad/s in a frame (of a grown body: a smaller one moves quicker); rad */
const TILTED = 0.05, LOADED = 2, JUMP = 4, JERK = 16, WRUNG = 1.3, BENT = 1.25;
/** m; legs; m */
const INSIDE = 0.06, STOOPED = 0.05, LAID = 0.005;
/** half as wide as this (legs) a thing is more than a body's arms go round: no one is asked to carry it */
const ROUND = 0.36;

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
/** legs */
const THICK = 0.04;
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
	const r = { hold, leg, frames: 0, taken: Infinity, let: Infinity, palms: [], facing: [], fingers: [], tilt: 0, load: [ 0, 0 ], joint: [ 0, '', 0 ], jerk: [ 0, '', 0 ], wrung: 0, bent: 0, inside: 0, lies: 0, stoops: [], marks: 0 };
	const palm = new Float64Array( 3 ), q = [ 0, 0, 0, 0 ], v = [ 0, 0, 0 ], w = [ 0, 0, 0 ];
	let last = null, had = false;
	for ( let n = 0; n < END / DT; n ++ ) {

		const t = n * DT, far = ( s ) => Math.max( Math.min( s, STOP ) - GOES, 0 ) * WALK;
		me.step( DT, { way: 'free', by: 'free', load: t > 1 && t < STOP ? lies : null, to: t < GOES ? { x: 0, z: 0, turn: 0 } : { x: 3, z: 6, turn: 0 }, where: ( a, out ) => along( far( t + a ), out ) }, ground );
		const { hands, place, turns, places } = me, { held, at, turned } = hands;
		r.frames ++;
		if ( held && ! had && r.taken === Infinity ) r.taken = t - 1;
		if ( ! held && had ) r.let = t - STOP;
		had = held;

		// how each joint, and what is held, goes on from the last frame
		const c = Math.cos( place.turn ), s = Math.sin( place.turn ), now = { at: new Float64Array( COUNT * 3 ), bends: new Float64Array( COUNT * 4 ), rate: null, spin: null, load: hands.load ? Float64Array.from( at ) : null, goes: null };
		for ( let j = 0; j < COUNT; j ++ ) {

			const [ x, y, z ] = places.subarray( j * 3, j * 3 + 3 );
			now.at.set( [ place.x + x * c + z * s, y, place.z + z * c - x * s ], j * 3 );
			if ( j ) from( now.bends, j * 4, turns, PARENT[ j ] * 4, turns, j * 4 );

		}
		for ( const x of now.at ) r.marks = ( r.marks * 31 + Math.fround( x ) * 1e6 ) % 1e9;
		if ( last ) {

			now.rate = now.at.map( ( x, i ) => ( x - last.at[ i ] ) / DT );
			now.spin = new Float64Array( COUNT * 3 );
			for ( let j = 1; j < COUNT; j ++ ) {

				from( q, 0, last.bends, j * 4, now.bends, j * 4 );
				toVector( now.spin, j * 3, q, 0 );

			}
			if ( now.load && last.load ) now.goes = now.load.map( ( x, k ) => ( x - last.load[ k ] ) / DT );
			const by = ( a, b, o ) => Math.hypot( a[ o ] - b[ o ], a[ o + 1 ] - b[ o + 1 ], a[ o + 2 ] - b[ o + 2 ] );
			if ( last.rate ) for ( let j = 0; j < COUNT; j ++ ) {

				const jump = by( now.rate, last.rate, j * 3 ), jerk = by( now.spin, last.spin, j * 3 ) / DT;
				if ( jump > r.joint[ 0 ] ) r.joint = [ jump, JOINTS[ j ], t ];
				if ( jerk > r.jerk[ 0 ] ) r.jerk = [ jerk, JOINTS[ j ], t ];

			}
			if ( now.goes && last.goes && by( now.goes, last.goes, 0 ) > r.load[ 0 ] ) r.load = [ by( now.goes, last.goes, 0 ), t ];

		}
		last = now;
		for ( const h of [ J.leftHand * 4, J.rightHand * 4 ] ) {

			r.wrung = Math.max( r.wrung, Math.abs( wrap( 2 * Math.atan2( now.bends[ h ], now.bends[ h + 3 ] ) ) ) );
			r.bent = Math.max( r.bent, 2 * Math.acos( Math.min( Math.hypot( now.bends[ h ], now.bends[ h + 3 ] ), 1 ) ) );

		}
		// (no part of it is in the ground; and off the hands it lies on it)
		if ( hands.load ) {

			const [ wide, tall, long ] = load.half.map( ( half, k ) => {

				turn( v, 0, turned, 0, [ + ( k === 0 ), + ( k === 1 ), + ( k === 2 ) ], 0 );
				return Math.abs( v[ 1 ] ) * half;

			} ), low = at[ 1 ] - ( load.shape === 'ball' ? load.half[ 1 ] : wide + tall + long );
			r.lies = Math.max( r.lies, held ? - low : Math.abs( low ) );

		}
		if ( ! held ) continue;

		// it as seen from the body, and how far points of the body are from its surface
		const X = at[ 0 ] - place.x, Z = at[ 2 ] - place.z, mid = [ X * c - Z * s, at[ 1 ], X * s + Z * c ], yaw = [ 0, Math.sin( place.turn / 2 ), 0, Math.cos( place.turn / 2 ) ];
		const seen = ( point, about, out ) => {

			for ( let k = 0; k < 3; k ++ ) out[ k ] = point[ k ] - about[ k ];
			turn( out, 0, yaw, 0, out, 0 );
			seenFrom( out, 0, turned, 0, out, 0 );
			return out;

		};
		const gap = ( point, by ) => gapTo( load, ...seen( point, mid, v ), by ), walks = t > GOES && t < STOP - 0.5;
		// (what lies on the shoulder the other hand steadies where the captured one does)
		const lead = leftHanded ? 0 : 1, holding = one || hold === 'shoulder' && hands.share[ 1 - lead ] < 0.95 ? [ lead ] : [ 0, 1 ], legs = places.map( ( x ) => x / leg );
		let off = 0, faces = 1, touch = 0;
		for ( const i of holding ) {

			const h = i ? J.rightHand : J.leftHand;
			pointOf( turns, legs, i, one ? hands.tool : [ 0.1, - 0.02, 0 ], palm );
			for ( let k = 0; k < 3; k ++ ) palm[ k ] *= leg;
			const here = gap( palm, one ), e = 1e-3;
			off = Math.max( off, Math.abs( here - ( one ? hands.apart * leg : 0 ) ) );
			turn( w, 0, turns, h * 4, [ 0, - 1, 0 ], 0 );
			// (the way to it from the back of the hand: down the slope of that distance)
			const back = Array.from( palm, ( x, k ) => x - w[ k ] * THICK * leg ), slope = [ 0, 1, 2 ].map( ( k ) => ( gap( back, one ) - gap( back.map( ( x, m ) => m === k ? x + e : x ), one ) ) / e ), steep = Math.hypot( ...slope ) || 1;
			faces = Math.min( faces, w.reduce( ( sum, x, k ) => sum + x * slope[ k ] / steep, 0 ) );
			FINGERS[ i ].forEach( ( { base, straight, bends, lengths, rest, thick }, f ) => {

				const root = [ ...base ];
				let a = 0, near = Infinity;
				for ( let k = 0; k < BONES; k ++ ) {

					a += rest[ k ] + me.bends[ ( i * 5 + f ) * 3 + k ];
					const bone = root.map( ( _, m ) => ( straight[ m ] * Math.cos( a ) + bends[ m ] * Math.sin( a ) ) * lengths[ k ] );
					for ( const u of [ 0.5, 1 ] ) {

						turn( w, 0, turns, h * 4, root.map( ( x, m ) => x + bone[ m ] * u ), 0 );
						near = Math.min( near, gap( w.map( ( x, m ) => x * leg + places[ h * 3 + m ] ), one ) );

					}
					bone.forEach( ( x, m ) => root[ m ] += x );

				}
				if ( near < thick * leg + NEAR ) touch ++;

			} );

		}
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
			inside = Math.max( inside, wide * leg - gap( [ 0, 1, 2 ].map( ( k ) => places[ p + k ] + ( places[ o + k ] - places[ p + k ] ) * u ) ) );

		}
		if ( walks ) {

			r.stoops.push( hands.stoop );
			r.inside = Math.max( r.inside, inside );

		}
		if ( trace && n % 6 === 0 ) console.log( [ t.toFixed( 1 ), me.shows ?? '-', me.moves, `at ${ Array.from( at, ( x ) => x.toFixed( 2 ) ) }`, `palm ${ ( off * 1e3 ).toFixed( 0 ) } mm`, `faces ${ faces.toFixed( 2 ) }`, `fingers ${ touch }`, `leg ${ ( inside * 1e3 ).toFixed( 0 ) } mm`, `stoop ${ hands.stoop.toFixed( 2 ) }` ].join( '\t' ) );

	}
	return r;

}

/** A choice from motion libraries' files. */
export async function read( names ) {

	return new Choice( await readLibrary( names.map( ( name ) => {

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

// ---- the planted faults: a body is a Performer with parts of its hands replaced
const with_ = ( change ) => class extends Performer {

	constructor( ...a ) {

		super( ...a );
		change( this.hands, this );

	}

};
const Snatching = with_( ( hands ) => {

	const fits = hands.fit.bind( hands );
	hands.fit = ( ...a ) => {

		fits( ...a );
		if ( hands.held ) for ( const o of [ hands.gap, hands.gapRate ] ) o.fill( 0 );

	};

} );
const Lower = with_( ( { arms } ) => {

	const reach = arms.reach.bind( arms );
	arms.reach = ( ...a ) => reach( ...a ) + 0.2;

} );
class Twisted extends Performer {

	step( ...a ) {

		super.step( ...a );
		mul( this.turns, J.rightHand * 4, this.turns, J.rightHand * 4, [ Math.SQRT1_2, 0, 0, Math.SQRT1_2 ], 0 );

	}

}
const FAULTS = [
	[ 'its hands not coming to it', 'box', { Body: with_( ( { arms } ) => arms.reach = () => 0 ) }, /palm off/ ],
	[ 'its palms as the capture has them', 'bundle', { Body: with_( ( { arms } ) => arms.lie = arms.face = () => {} ) }, /palm turned/ ],
	[ 'its fingers open', 'coconut', { Body: with_( ( { grasp } ) => grasp.close = () => {} ) }, /fingers off/ ],
	[ 'taking it for a narrower one', 'crate', { told: { half: [ 0.2, 0.2, 0.15 ] } }, /palm off/ ],
	[ 'not told that it is open', 'cup', { told: { open: false } }, /tilt/ ],
	[ 'it in the hands at once', 'log', { Body: Snatching }, /jump of its speed/ ],
	[ 'its arm not making way for the leg', 'bucket', { Body: with_( ( { arms } ) => arms.aside = () => {} ) }, /in a leg/ ],
	[ 'going lower for it', 'box', { Body: Lower }, /lower for it/ ],
	[ 'a hand turned over', 'stick', { Body: Twisted }, /wrung/ ],
	[ 'let go of in the air', 'pot', { floor: 0.1 }, /off the ground/ ],
];

if ( process.argv[ 1 ] === import.meta.filename ) {

	const args = process.argv.slice( 2 ), only = args.find( ( a ) => ! a.startsWith( '--' ) )?.split( ',' ), table = args.includes( '--table' ), unknown = [ ...only?.filter( ( id ) => ! THINGS[ id ] ) ?? [], ...args.filter( ( a ) => a.startsWith( '--' ) && ! [ '--table', '--faults', '--trace' ].includes( a ) ) ];
	if ( unknown.length ) {

		console.error( `verify-holds: unknown ${ unknown.join( ', ' ) } (node tools/motion/verify-holds.mjs --help)` );
		process.exit( 2 );

	}
	const choices = new Map(), worst = new Map(), holds = new Set(), broken = [];
	let frames = 0, first = null;
	for ( const { name, set, ...body } of BODIES ) {

		if ( ! choices.has( set ) ) choices.set( set, await read( [ set, 'work' ] ) );
		for ( const [ id, thing ] of Object.entries( THINGS ) ) {

			if ( only && ! only.includes( id ) || Math.min( thing.half[ 0 ], thing.half[ 2 ] ) / body.leg > ROUND ) continue;
			const load = { id, ...thing }, r = play( choices.get( set ), load, { ...body, trace: args.includes( '--trace' ) } );
			first ??= [ load, set, body, r.marks ];
			frames += r.frames;
			holds.add( r.hold );
			broken.push( ...judge( r ).map( ( said ) => `the ${ name } with the ${ id } (${ r.hold }), ${ said }` ) );
			for ( const [ rule, [ of ] ] of Object.entries( RULES ) ) if ( ! ( of( r ) <= ( worst.get( rule )?.[ 0 ] ?? - Infinity ) ) ) worst.set( rule, [ of( r ), `${ name }, ${ id }` ] );
			if ( table ) console.log( [ name, id, r.hold, `taken ${ r.taken.toFixed( 1 ) } let ${ r.let.toFixed( 1 ) }`, `palm ${ ( middle( r.palms ) * 1e3 ).toFixed( 0 ) }/${ ( middle( r.palms, 0.95 ) * 1e3 ).toFixed( 0 ) } mm off ${ ( share( r.palms, ( x ) => x > OFF ) * 100 ).toFixed( 0 ) } % away ${ ( share( r.facing, ( x ) => x < FACED ) * 100 ).toFixed( 0 ) } %`, `fingers ${ middle( r.fingers ) }`, `tilt ${ r.tilt.toFixed( 2 ) }`, `load ${ r.load[ 0 ].toFixed( 1 ) }@${ r.load[ 1 ].toFixed( 1 ) } joint ${ r.joint[ 0 ].toFixed( 1 ) } ${ r.joint[ 1 ] }@${ r.joint[ 2 ].toFixed( 1 ) } jerk ${ r.jerk[ 0 ].toFixed( 0 ) } ${ r.jerk[ 1 ] }@${ r.jerk[ 2 ].toFixed( 1 ) }`, `wrung ${ r.wrung.toFixed( 2 ) } bent ${ r.bent.toFixed( 2 ) }`, `leg ${ ( r.inside * 1e3 ).toFixed( 0 ) } mm`, `stoop ${ middle( r.stoops ).toFixed( 2 ) } lies ${ ( r.lies * 1e3 ).toFixed( 1 ) } mm` ].join( ' | ' ) );

		}

	}
	assert.equal( broken.join( '\n' ), '', 'every thing is held as the rules say' );
	if ( first ) assert.equal( play( choices.get( first[ 1 ] ), first[ 0 ], first[ 2 ] ).marks, first[ 3 ], 'the same calls give the same movements' );
	if ( ! only ) assert.equal( [ 'fingers', 'fist', 'hang', 'palms', 'sides', 'arms', 'shoulder' ].filter( ( hold ) => ! holds.has( hold ) ).join(), '', 'every hold comes up' );
	if ( args.includes( '--faults' ) ) for ( const [ fault, id, how, message ] of FAULTS ) {

		const said = judge( play( choices.get( 'man' ), { id, ...THINGS[ id ] }, how ) );
		assert.ok( said.some( ( s ) => message.test( s ) ), `a body with the ${ id }, ${ fault }, must break the rule ${ message }, and breaks: ${ said.join( '; ' ) || 'none' }` );

	}
	console.log( `verify-holds: ${ frames } frames; at worst ${ [ ...worst ].map( ( [ rule, [ value, who ] ] ) => `${ rule } ${ value.toFixed( 3 ) } (${ who })` ).join( ', ' ) }${ args.includes( '--faults' ) ? `; ${ FAULTS.length } planted faults found` : '' } (${ assertions() } assertions)` );

}
