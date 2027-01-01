// Reads a motion-capture take (BVH) as the motion package's poses: on the standard body and a level floor, low-passed, 30
// frames a second.
//
// A module of the library's build; the order it goes in, and why, is in tools/motion/README.md, From a take to the
// library. The floor and the feet on it are floor.mjs's, the standard body standard.mjs's. The takes' skeleton rests in a T pose
// with every joint's frame along the world's axes, so a joint's turn in the world is its turn since
// the T pose, which is how the package writes a pose (packages/motion/Skeleton.ts); a library whose
// takes open with the T pose instead has each joint's turn since that frame, and of one whose joints' frames
// lie otherwise it is said how. `SOURCES` says that, and which of a take's joints each of the body's is; a joint
// named by none goes into the ones round it.
//
// The low-pass is the one biomechanics uses for captured motion: a Butterworth filter run forward
// and backward, so nothing is delayed (Winter, Biomechanics and Motor Control of Human Movement),
// on each joint's turn relative to its parent, as a quaternion, and on the hips' place. It runs
// before the frames are thinned out, which would otherwise fold the noise above 15 Hz into them.
//
// The root is the place on the ground a body goes along with: the hips' place over the ground and
// the way the body faces, both smoothed over about a stride, so neither sways with each step
// (Clavet, "Motion Matching and the Road to Next-Gen Animation", GDC 2016, and Holden et al.,
// "Learned Motion Matching", SIGGRAPH 2020, take theirs the same way).
import { readFileSync } from 'node:fs';
import { COUNT, J, JOINTS, PARENT, STANDARD, chain } from '../../packages/motion/Skeleton.ts';
import { REACHES, SOLE, smooth } from '../../packages/motion/Feet.ts';
import { BONES, SHAPE, TOLD } from '../../packages/motion/Fingers.ts';
import { bend } from '../../packages/motion/Limb.ts';
import { TOE, contacts, floors, levelFloor, stand } from './floor.mjs';
import { FPS, lowPass } from './signal.mjs';
import { likeOwn } from './standard.mjs';
import { between, from, mul, normalize, seenFrom, turn, wrap } from '../../packages/motion/quat.ts';

const sided = ( names ) => Object.fromEntries( [ 'left', 'right' ].flatMap( ( side ) => Object.entries( names ).map( ( [ part, name ] ) => [ side + part, side[ 0 ].toUpperCase() + side.slice( 1 ) + name ] ) ) );
const LIMBS = sided( { Shoulder: 'Shoulder', UpperArm: 'Arm', LowerArm: 'ForeArm', Hand: 'Hand', UpperLeg: 'UpLeg', LowerLeg: 'Leg', Foot: 'Foot', Toes: 'ToeBase' } );
/** the joints of the Ohio State University's motion-capture lab */
const LAB = { hips: 'Hips', spine: 'Spine', chest: 'Spine1', neck: 'Neck', head: 'Head', ...LIMBS };

/** which of the package's axes, and which way along it, each of a file's is: of one that has y up as the package does, and of one with z up whose
 * people face against y (Blender's) */
const AXES = [ 'X', 'Y', 'Z' ], Y_UP = { X: [ 0, 1 ], Y: [ 1, 1 ], Z: [ 2, 1 ] }, Z_UP = { X: [ 0, 1 ], Y: [ 2, - 1 ], Z: [ 1, 1 ] };

/** Each library's own way of writing a take: which of its joints each of the body's is, the length
 * of its unit (m), whether its T pose is its joints at no turn or its first frame, whether the arms hang
 * (`hangs`) where its joints have no turn, how a joint's frame lies in the T pose where that is not along the world's axes
 * (`rests`), how its axes lie where y is not up (`axes`), and whether it was captured by a suit's sensors (`suit`) and not by markers, which can be lost. And what it calls
 * the joints of its fingers where that is not as in `DIGITS` (`fingers`). */
const DIGITS = ( side, finger, joint ) => `${ side }Hand${ [ 'Thumb', 'Index', 'Middle', 'Ring', 'Pinky' ][ finger ] }${ joint + 1 }`;
export const SOURCES = {
	robomocap: { names: { hips: 'Hips', spine: 'Spine1', chest: 'Spine3', neck: 'Neck', head: 'Head', ...LIMBS }, unit: 0.01, first: false },
	// (its unit is an inch over 0.45)
	cmu: { names: { hips: 'Hips', spine: 'LowerBack', chest: 'Spine1', neck: 'Neck', head: 'Head', ...LIMBS }, unit: 0.0254 / 0.45, first: true },
	mastic: { names: { hips: 'Hips', spine: 'Spine1', chest: 'Spine3', neck: 'Neck', head: 'Head', ...LIMBS }, unit: 0.01, first: false, hangs: true, suit: true },
	// (the lab solved its two people on two skeletons: the woman's rests in a T pose, and in the man's the bones of the trunk and
	// the arms run along their joints' x)
	'accad.woman': { names: LAB, unit: 0.01, first: false },
	'accad.man': { names: LAB, unit: 0.01, first: false, rests: {
		Hips: [ - 0.421, - 0.557, 0.412, 0.586 ], Spine: [ 0.401, 0.423, 0.509, 0.634 ], Spine1: [ 0.487, 0.519, 0.486, 0.507 ], Neck: [ - 0.442, - 0.695, 0.248, 0.51 ], Head: [ 0.098, - 0.009, 0.697, 0.71 ],
		LeftShoulder: [ 0.5, 0.5, 0.5, 0.5 ], RightShoulder: [ 0.5, 0.5, 0.5, 0.5 ], RightArm: [ 0, 1, 0, 0 ], RightForeArm: [ 0, 1, 0, 0 ], RightHand: [ 0, 1, 0, 0 ],
	} },
};
// (its second man, who fights, was solved on a skeleton that rests as the first one's)
SOURCES[ 'accad.fighter' ] = SOURCES[ 'accad.man' ];
SOURCES[ '100style' ] = { names: { hips: 'Hips', spine: 'Chest', chest: 'Chest4', neck: 'Neck', head: 'Head', ...sided( { Shoulder: 'Collar', UpperArm: 'Shoulder', LowerArm: 'Elbow', Hand: 'Wrist', UpperLeg: 'Hip', LowerLeg: 'Knee', Foot: 'Ankle', Toes: 'Toe' } ) }, unit: 0.01, first: false, suit: true };
SOURCES.haley = { names: { hips: 'Hip', spine: 'LowerSpine', chest: 'Chest', neck: 'Neck', head: 'Head', ...Object.fromEntries( [ 'left', 'right' ].flatMap( ( side ) => Object.entries( { Shoulder: 'Clavicle', UpperArm: 'Shoulder', LowerArm: 'Forearm', Hand: 'Hand', UpperLeg: 'Thigh', LowerLeg: 'Shin', Foot: 'Foot', Toes: 'Toe' } ).map( ( [ part, name ] ) => [ side + part, side[ 0 ].toUpperCase() + name ] ) ) ) }, unit: 0.01, first: false, axes: Z_UP, fingers: ( side, finger, joint ) => `${ side[ 0 ] }Finger${ finger }${ joint || '' }` };
// (what the converters in tools/motion/convert write)
SOURCES.course = SOURCES.rocketbox = SOURCES.pushes = SOURCES.jbear = SOURCES.rapa = SOURCES.backalley = SOURCES.karate = SOURCES.lanna = SOURCES.emokine = SOURCES[ 'rapa-mage' ] = SOURCES.mixamo = { names: LAB, unit: 0.01, first: false };
SOURCES.kickcap = { ...SOURCES.pushes, suit: true };
SOURCES[ 'emm-upc' ] = SOURCES[ '100style' ];

/** The file's joints and channels as they are (centimetres, degrees), with where each joint's bone ends (`tip`) if no other hangs on it. */
export function readBVH( path ) {

	const text = readFileSync( path, 'latin1' );
	const at = text.indexOf( 'MOTION' );
	const joints = [], stack = [];
	let channels = 0, end = false;
	for ( const line of text.slice( 0, at ).split( '\n' ) ) {

		const w = line.trim().split( /\s+/ );
		if ( w[ 0 ] === 'ROOT' || w[ 0 ] === 'JOINT' ) {

			joints.push( { name: w[ 1 ], parent: stack.findLast( ( j ) => j >= 0 ) ?? - 1, offset: [ 0, 0, 0 ], tip: null, channels: [], first: 0 } );
			stack.push( joints.length - 1 );

		} else if ( w[ 0 ] === 'End' ) {

			end = true;
			stack.push( - 1 );

		} else if ( w[ 0 ] === '}' ) {

			end = false;
			stack.pop();

		} else if ( w[ 0 ] === 'OFFSET' ) joints[ stack.at( end ? - 2 : - 1 ) ][ end ? 'tip' : 'offset' ] = w.slice( 1, 4 ).map( Number );
		else if ( w[ 0 ] === 'CHANNELS' ) {

			const j = joints[ stack.at( - 1 ) ];
			j.channels = w.slice( 2 );
			j.first = channels;
			channels += j.channels.length;

		}

	}
	const head = /MOTION\s+Frames:\s*(\d+)\s+Frame Time:\s*([\d.eE+-]+)\s*/.exec( text.slice( at, at + 200 ) );
	const count = Number( head[ 1 ] ), step = Number( head[ 2 ] );
	const values = new Float64Array( count * channels );
	// (a hand-written reader: splitting tens of megabytes into strings takes most of the build)
	let p = at + head[ 0 ].length;
	for ( let i = 0; i < values.length; i ++ ) {

		let c = text.charCodeAt( p );
		while ( c <= 32 ) c = text.charCodeAt( ++ p );
		const start = p;
		while ( c > 32 ) c = text.charCodeAt( ++ p );
		values[ i ] = Number( text.slice( start, p ) );

	}
	return { joints, channels, count, step, values };

}

/** how far a foot that stands is tipped at most, how far one is bent up to its shin, and how far over where
 * the foot stands its ankle is off the ground for sure (rad, rad, m) */
const TIPPED = 0.6, LIFTED = 1.15, STANDS = 0.05;
/** how far up the shin of a leg that stands points at least (the cosine of its lean) */
const UPRIGHT = 0.6;

/** Sets a foot right that the solver has pointing up from the ground it stands on, or bent up further than
 * an ankle goes: it lies flat where it stands, and hangs from the shin as it does at the T pose where it
 * is lifted. */
function tread( count, good, local, turns, places, foot ) {

	const o = ( f, j ) => ( f * COUNT + j ) * 4, y = ( f ) => places[ ( f * COUNT + foot ) * 3 + 1 ], v = [ 0, 0, 0 ];
	const low = Array.from( { length: count }, ( _, f ) => f ).filter( ( f ) => good[ f ] ).map( y ).sort( ( a, b ) => a - b ), ground = low[ Math.floor( low.length * 0.1 ) ];
	const stands = new Float64Array( count ), wrong = new Float64Array( count );
	for ( let f = 0; f < count; f ++ ) {

		// (one that kneels has its instep on the ground)
		turn( v, 0, turns, o( f, foot - 1 ), [ 0, 1, 0 ], 0 );
		stands[ f ] = ( 1 - smooth( ( y( f ) - ground ) / STANDS ) ) * smooth( ( v[ 1 ] - UPRIGHT ) / 0.2 );
		turn( v, 0, turns, o( f, foot ), [ 0, 1, 0 ], 0 );
		const q = o( f, foot ), bent = 2 * Math.atan2( local[ q ], local[ q + 3 ] );
		wrong[ f ] = stands[ f ] > 0.5 && v[ 1 ] < Math.cos( TIPPED ) || bent - 2 * Math.PI * Math.round( bent / 2 / Math.PI ) < - LIFTED ? 1 : 0;

	}
	if ( ! wrong.includes( 1 ) ) return;
	const share = spread( wrong, wrong.map( () => 1 ), FPS * 0.1 );
	for ( let f = 0; f < count; f ++ ) {

		// (all of it where it is wrong, and passing over to that round it)
		const s = Math.min( share[ f ] * 2, 1 ), q = o( f, foot );
		if ( s < 1e-3 ) continue;
		turn( v, 0, turns, o( f, foot - 1 ), [ 1, 0, 0 ], 0 );
		const way = Math.atan2( - v[ 2 ], v[ 0 ] ) / 2, flat = [ 0, 0, 0, 1 ];
		from( flat, 0, turns, o( f, foot - 1 ), [ 0, Math.sin( way ), 0, Math.cos( way ) ], 0 );
		blend( flat, 0, [ 0, 0, 0, 1 ], 0, 1 - stands[ f ] );
		blend( local, q, flat, 0, s );

	}

}

/** A turn carried by a share of the way to another, in place. */
function blend( a, i, b, j, share ) {

	const sign = a[ i ] * b[ j ] + a[ i + 1 ] * b[ j + 1 ] + a[ i + 2 ] * b[ j + 2 ] + a[ i + 3 ] * b[ j + 3 ] < 0 ? - 1 : 1;
	for ( let k = 0; k < 4; k ++ ) a[ i + k ] = a[ i + k ] * ( 1 - share ) + b[ j + k ] * sign * share;
	normalize( a, i );

}

/** the share of its bones' length a leg is stretched to at least in a body on its feet, and the least of
 * it that a person's straight leg is */
const UP = 0.9, SHORTER = 0.97;
/** how long before a leg would be too straight the hips are lower for it (frames), and how gently they go (the low-pass,
 * Hz) */
const SOON = 5, SINKS = 1.5;
/** how high the hips are at least of somebody who gets up, on his feet from twice that (legs) */
const RISEN = 0.35;
/** higher over the ground than anything is that has to do with it (legs) */
const FAR = 100;
/** how far over the ground an ankle is that cannot be there (m) */
const UNDER = - 0.03;
/** seconds about what is wanted of a take that are put on the standard body with it */
const ROUND_IT = 0.5;

/** Puts a take on the standard body (Skeleton.ts STANDARD), whoever performed it: lengths come to be in
 * the performer's legs, the hips' place the middle between the hip joints, the floor level and the feet on it
 * where they stood (floor.mjs), the hips as low as the legs need to reach them bent as far as the performer's are, and what
 * touches what as on his own body (standard.mjs). A performer's leg is as long as the take has
 * it when it is straightest: a solver's bones are a little longer than a person's, and its knees never
 * quite straight. Returns the performer's leg and the ground (m), and his own body in it (legs). */
function level( { count, good, local, hips, offsets }, places, uneven, wanted ) {

	const turns = new Float64Array( count * COUNT * 4 ), v = [ 0, 0, 0 ], legs = [ J.leftUpperLeg, J.rightUpperLeg ];
	const at = ( f ) => places.subarray( f * COUNT * 3, ( f + 1 ) * COUNT * 3 ), of = ( a, f ) => a.subarray( f * COUNT * 4, ( f + 1 ) * COUNT * 4 );
	const place = ( f, body ) => {

		at( f ).set( hips.subarray( f * 3, f * 3 + 3 ) );
		chain( of( local, f ), body, of( turns, f ), at( f ) );

	};
	const mean = ( i, k ) => ( offsets[ ( legs[ 0 ] + i ) * 3 + k ] + offsets[ ( legs[ 1 ] + i ) * 3 + k ] ) / 2;
	const long = ( i ) => legs.reduce( ( sum, j ) => sum + Math.hypot( ...offsets.subarray( ( j + i ) * 3, ( j + i ) * 3 + 3 ) ) / 2, 0 );
	const bones = legs.map( ( j ) => Math.hypot( ...offsets.subarray( ( j + 1 ) * 3, ( j + 1 ) * 3 + 3 ) ) + Math.hypot( ...offsets.subarray( ( j + 2 ) * 3, ( j + 2 ) * 3 + 3 ) ) );
	const stretch = ( f, i ) => Math.hypot( ...[ 0, 1, 2 ].map( ( k ) => at( f )[ ( legs[ i ] + 2 ) * 3 + k ] - at( f )[ legs[ i ] * 3 + k ] ) ) / bones[ i ];
	for ( let f = 0; f < count; f ++ ) place( f, offsets );
	const upright = Array.from( { length: count }, ( _, f ) => good[ f ] ? Math.max( stretch( f, 0 ), stretch( f, 1 ) ) : 0 ).filter( ( s ) => s > UP ).sort( ( a, b ) => a - b );
	const real = Math.max( upright[ Math.floor( upright.length * 0.99 ) ] ?? 1, SHORTER );
	const ankle = - mean( 3, 1 ), leg = ( long( 1 ) + long( 2 ) ) * real + ankle + TOE;
	// the floor, by the feet that stand on it: over slopes and steps, or where none does, by their toes' joints, which lie half
	// a toe and a sole over it
	const stood = levelFloor( { count, good, local, hips }, ( f ) => place( f, offsets ), turns, places, ankle, leg, uneven );
	for ( const j of legs ) tread( count, good, local, turns, places, j + 2 );
	for ( let f = 0; f < count; f ++ ) place( f, offsets );
	const low = ( j ) => {

		const y = [];
		for ( let f = 0; f < count; f ++ ) if ( good[ f ] ) y.push( places[ ( f * COUNT + j ) * 3 + 1 ] );
		y.sort( ( a, b ) => a - b );
		return y[ Math.floor( y.length * 0.1 ) ];

	};
	const { ground, off } = stood ?? { ground: Math.min( low( J.leftToes ), low( J.rightToes ) ) - TOE, off: [ 0, 0 ] };
	// a leg whose ankle is under the ground was solved from the wrong markers
	if ( ! uneven ) for ( let f = 0; f < count; f ++ ) if ( legs.some( ( j, i ) => at( f )[ ( j + 2 ) * 3 + 1 ] - ground - off[ i ] < UNDER ) ) good.fill( 0, Math.max( f - FPS / 4, 0 ), f + FPS / 4 );
	const raised = uneven ? new Float64Array( count * 2 ) : stand( { count, good, local }, ( f ) => place( f, offsets ), turns, places, ankle, leg, off.map( ( o ) => ground + o ) );
	const middle = [ 0, 1, 2 ].map( ( k ) => mean( 0, k ) ), sole = [ 0, - SOLE[ 1 ][ 1 ] - ( ankle + TOE ) / leg, 0 ];
	const length = - STANDARD[ J.leftLowerLeg * 3 + 1 ] - STANDARD[ J.leftFoot * 3 + 1 ];
	const feet = new Float64Array( count * 6 ), reaches = [], own = { offsets: offsets.map( ( x, i ) => ( x - ( PARENT[ Math.floor( i / 3 ) ] === 0 ? middle[ i % 3 ] : 0 ) ) / leg ), turns: turns.slice(), places: places.slice() };
	for ( let f = 0; f < count; f ++ ) {

		turn( v, 0, local, f * COUNT * 4, middle, 0 );
		for ( let k = 0; k < 3; k ++ ) hips[ f * 3 + k ] = ( hips[ f * 3 + k ] + v[ k ] - ( k === 1 ? ground : 0 ) ) / leg;
		const straight = legs.map( ( _, i ) => Math.min( stretch( f, i ) / real, 1 ) );
		legs.forEach( ( j, i ) => {

			turn( v, 0, turns, ( f * COUNT + j + 2 ) * 4, sole, 0 );
			for ( let k = 0; k < 3; k ++ ) feet[ f * 6 + i * 3 + k ] = ( at( f )[ ( j + 2 ) * 3 + k ] - ( k === 1 ? ground + off[ i ] - raised[ f * 2 + i ] : 0 ) ) / leg + v[ k ];

		} );
		// (where nothing is known of the ground, on slopes and steps, he is far over it)
		at( f ).forEach( ( x, i ) => own.places[ f * COUNT * 3 + i ] = i < 3 ? hips[ f * 3 + i ] : ( x - ( i % 3 === 1 ? ground : 0 ) ) / leg );
		if ( uneven ) for ( let j = 0; j < COUNT; j ++ ) own.places[ ( f * COUNT + j ) * 3 + 1 ] += FAR;
		place( f, STANDARD );
		// how much more stretched than the captured one the leg it stands on would be
		const i = straight[ 0 ] > straight[ 1 ] ? 0 : 1;
		if ( good[ f ] && straight[ i ] > UP ) reaches.push( Math.hypot( ...[ 0, 1, 2 ].map( ( k ) => at( f )[ legs[ i ] * 3 + k ] - feet[ f * 6 + i * 3 + k ] ) ) / length - straight[ i ] );

	}
	reaches.sort( ( a, b ) => a - b );
	const sag = ( reaches[ reaches.length >> 1 ] ?? 0 ) * length, kept = ( f, joints ) => {

		for ( let i = 1; i < joints.length; i ++ ) {

			const o = ( f * COUNT + joints[ i ] ) * 4;
			from( local, o, turns, ( f * COUNT + joints[ i - 1 ] ) * 4, turns, o );
			normalize( local, o );

		}

	};
	// and lower yet where a leg would be stretched further than one is for a body that moves (Feet.ts)
	const lower = new Float64Array( count );
	for ( let f = 0; f < count; f ++ ) {

		hips[ f * 3 + 1 ] -= sag;
		place( f, STANDARD );
		legs.forEach( ( j, i ) => {

			const [ x, y, z ] = [ 0, 1, 2 ].map( ( k ) => at( f )[ j * 3 + k ] - feet[ f * 6 + i * 3 + k ] ), flat = Math.hypot( x, z ), most = length * REACHES;
			if ( flat < most ) lower[ f ] = Math.max( lower[ f ], ( y - Math.sqrt( most * most - flat * flat ) ) * smooth( ( y - RISEN ) / RISEN ) );

		} );

	}
	const least = lower.map( ( _, f ) => Math.max( ...lower.subarray( Math.max( f - SOON, 0 ), f + SOON + 1 ) ) );
	lowPass( least, 1, count, SINKS, FPS );
	for ( let f = 0; f < count; f ++ ) {

		hips[ f * 3 + 1 ] -= Math.max( least[ f ], 0 );
		place( f, STANDARD );
		for ( const [ i, j ] of legs.entries() ) {

			// (a knee is a hinge: the shin starts from in line with the thigh and bends about that alone)
			turns.copyWithin( ( f * COUNT + j + 1 ) * 4, ( f * COUNT + j ) * 4, ( f * COUNT + j + 1 ) * 4 );
			bend( of( turns, f ), at( f ), STANDARD, j, j + 1, j + 2, feet.subarray( f * 6 + i * 3, f * 6 + i * 3 + 3 ), [ 1, 0, 0 ] );
			kept( f, [ J.hips, j, j + 1, j + 2 ] );

		}

	}
	likeOwn( { count, wanted, local, hips }, own, feet );
	for ( let f = 0; f < count; f ++ ) place( f, STANDARD );
	return { leg, ground, own };

}

const unit3 = ( v ) => {

	const l = Math.hypot( ...v ) || 1;
	return v.map( ( x ) => x / l );

};
const cross = ( a, b ) => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
const dot3 = ( a, b ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];

/** The turn that takes the directions `along` and `axis` (square to each other) to `along2` and
 * `axis2`. */
function frameTo( along, axis, along2, axis2 ) {

	const q = [ 0, 0, 0, 1 ], v = [ 0, 0, 0 ], r = [ 0, 0, 0, 1 ];
	between( q, 0, along, 0, along2, 0 );
	turn( v, 0, q, 0, axis, 0 );
	const angle = Math.atan2( dot3( cross( v, axis2 ), along2 ), dot3( v, axis2 ) ), s = Math.sin( angle / 2 );
	r[ 0 ] = along2[ 0 ] * s;
	r[ 1 ] = along2[ 1 ] * s;
	r[ 2 ] = along2[ 2 ] * s;
	r[ 3 ] = Math.cos( angle / 2 );
	mul( q, 0, r, 0, q, 0 );
	return q;

}

/** The mean about each frame, by a bell `width` frames wide, of values that come multiplied by their
 * weights. */
function spread( sums, weights, width ) {

	const half = Math.ceil( width * 3 ), bell = Float64Array.from( { length: half * 2 + 1 }, ( _, i ) => Math.exp( - 0.5 * ( ( i - half ) / width ) ** 2 ) );
	return sums.map( ( _, f ) => {

		let sum = 0, weight = 0;
		for ( let i = Math.max( - half, - f ); i <= half && f + i < sums.length; i ++ ) {

			sum += sums[ f + i ] * bell[ i + half ];
			weight += weights[ f + i ] * bell[ i + half ];

		}
		return sum / weight;

	} );

}

/** the sine of a limb's bend under which it is too straight to say how its hinge lies */
const STRAIGHT = 0.2;
/** how far down an arm points (the sine) from which on it hangs, and as much again till it surely does */
const HANGS = 0.4;
/** how far round from the way its foot and the pelvis have it the knee of a leg bent by no more than so
 * much (its sine) can lie (rad), and what the pelvis counts for beside the foot */
const KNEE = 0.8, BENT = 0.4, HIPS = 0.4;
/** how far a foot can be turned about its own length from its shin, and its toes be bent up from it and
 * down (rad) */
const ANKLE = 0.7, TOES = 1.1, CURLED = - 0.5;

/** how a hand is mostly turned about its forearm from the palm's facing down at the T pose, how far to
 * either side of that hands mostly are, and how far they go (rad): less than half round in all */
const ROLLED = - 0.35, ROLLS = 0.7, ROUND = 1.95;
/** how far from there it goes easily (rad), beyond which an arm held straight turns from the shoulder on */
const EASILY = 0.9;
/** what a rad counts for by which a hand's turn jumps in a frame, against a second of it out of the way
 * by ROLLS, and what such a second counts for at most: a hand is not turned over for a moment's sake */
const JUMPS = 5, ASTRAY = 4;
/** how far a wrist bends, towards the palm, towards the back of the hand by itself and as the hand is pressed on the
 * ground, and towards the little finger and the thumb (rad) */
const BENDS = 1.4, BACK = 1.2, PRESSED = 1.7, ASIDE = [ 0.65, 0.4 ];
/** how high a hand is over the lower foot (m) as it is pressed on the ground, and from how much higher on it is not */
const DOWN = 0.12, OFF = 0.25;
/** the last share of that, over which it stiffens; how many times as far a hand goes whose markers are lost; how long it
 * goes no further than a person's before they count as found, and how long a lost one takes to come to its ease (s); and
 * by how much of its way in a tenth of a second it still comes back from there, or already leaves for there */
const STIFF = 0.2, LOST = 1.3, FOUND = 1, COMES = 0.1;
/** how far a hand at its ease is bent towards the little finger (rad) */
const EASE = 0.2;
/** by how much slower than a person can a joint whose markers were lost is carried from the last sound frame to the next */
const CALM = 3;

/** In which frames the solver has a hand half round the wrong way, from how it says that is turned about its
 * forearm (`spun`, rad): one that takes a hand's markers for one another turns it over about its own length,
 * for a moment or a whole take, and the palm faces out. A forearm turns by less than half round, so of the two ways one is a person's: the way
 * through both in which the hand stays the nearest to how hands are, and jumps the least (Viterbi's
 * algorithm). An angle here is one, never a sum along the take: that would keep every whole round the
 * solver makes. */
function rolls( spun, rate ) {

	const n = spun.length, angle = ( f, over ) => {

		const a = spun[ f ] - ROLLED - over * Math.PI;
		return a - 2 * Math.PI * Math.round( a / 2 / Math.PI );

	};
	const from = new Uint8Array( n * 2 ), over = new Uint8Array( n );
	let cost = [ 0, 0 ];
	for ( let f = 0; f < n; f ++ ) cost = [ 0, 1 ].map( ( way ) => {

		const a = angle( f, way ), ways = f === 0 ? cost : cost.map( ( c, was ) => c + Math.abs( a - angle( f - 1, was ) ) * JUMPS );
		from[ f * 2 + way ] = ways[ 1 ] < ways[ 0 ] ? 1 : 0;
		return Math.min( ...ways ) + Math.min( ( a / ROLLS ) ** 2, ASTRAY ) / rate;

	} );
	for ( let f = n - 1, way = cost[ 1 ] < cost[ 0 ] ? 1 : 0; f >= 0; f -- ) {

		over[ f ] = way;
		way = from[ f * 2 + way ];

	}
	return over;

}

/** Finds how a limb's two bones are turned about their own length, which markers hardly tell: the
 * solvers turn an upper arm or a thigh half round where the limb is nearly straight, and turn the
 * bone below it back. An elbow and a knee are hinges, so the bones' own directions say it: both
 * bones are turned so that the limb bends about its hinge (`axis`, at the T pose) and to the side a
 * person's does. Where it is too straight to say, the frames round it do, and how the limb hangs and
 * the foot points. A suit's sensors do measure how an upper arm is turned (`told`), and an elbow bent by
 * little is no hinge to them: there the arm's own turn says it, till the elbow is well bent. A hand is turned back that is half round (`rolls`). */
function hinge( all, n, rate, offsets, upper, axis, told = false ) {

	const lower = upper + 1, end = upper + 2, leg = upper === J.leftUpperLeg || upper === J.rightUpperLeg;
	// (the T pose of a take may have them a little off the ways they run in that of the body the library's are kept on)
	const [ along, below ] = [ lower, end ].map( ( j ) => unit3( STANDARD.slice( j * 3, j * 3 + 3 ) ) ), taken = [ lower, end ].map( ( j ) => unit3( [ ...offsets.subarray( j * 3, j * 3 + 3 ) ] ) );
	const at = ( f, j ) => ( f * COUNT + j ) * 4, v = [ 0, 0, 0 ], dirs = new Float64Array( n * 6 );
	// how far round the upper bone the hinge lies from the hint, as a direction and never as an angle (one near half round is as near
	// to minus that), and how surely
	const hints = new Float64Array( n * 6 ), sure = new Float64Array( n ), round = [ new Float64Array( n ), new Float64Array( n ) ];
	for ( let f = 0; f < n; f ++ ) {

		turn( v, 0, all, at( f, upper ), taken[ 0 ], 0 );
		const a = [ ...v ];
		turn( v, 0, all, at( f, lower ), taken[ 1 ], 0 );
		const b = [ ...v ], bent = cross( a, b ), hint = [ 0, 0, 0 ];
		// as the limb would come from the T pose the shortest way, in the frame of what it hangs from
		const q = [ 0, 0, 0, 1 ], own = [ 0, 0, 0 ], o = at( f, leg ? J.hips : J.chest );
		turn( own, 0, [ - all[ o ], - all[ o + 1 ], - all[ o + 2 ], all[ o + 3 ] ], 0, a, 0 );
		between( q, 0, along, 0, own, 0 );
		turn( hint, 0, q, 0, axis, 0 );
		turn( hint, 0, all, o, hint, 0 );
		if ( leg ) {

			// and a knee points where its foot does, so far as that is not in line with the shin (by the
			// foot's length alone: a solver turns it over about that)
			turn( v, 0, all, at( f, end ), [ 0, 0, 1 ], 0 );
			cross( v, b ).forEach( ( x, k ) => hint[ k ] = x + hint[ k ] * HIPS );

		} else if ( told ) turn( hint, 0, all, at( f, upper ), axis, 0 );
		dirs.set( [ ...a, ...b ], f * 6 );
		const lean = dot3( hint, a ), h = unit3( hint.map( ( x, k ) => x - a[ k ] * lean ) ), side = cross( a, h );
		hints.set( [ ...h, ...side ], f * 6 );
		const raw = Math.atan2( dot3( bent, side ), dot3( bent, h ) ), size = Math.hypot( ...bent );
		let angle = raw;
		if ( leg ) {

			// (one that is not much bent may have been solved bent sideways)
			const most = KNEE + ( Math.PI / 2 - KNEE ) * smooth( ( size - BENT ) / BENT );
			angle = Math.min( Math.max( raw, - most ), most );

		}
		// (a knee may have been solved bent backwards; and an elbow held straight does go a few degrees the other way as the arm hangs,
		// which is not its being turned half round. How one that is raised is turned the hint does not know)
		const backwards = smooth( ( Math.abs( raw ) - Math.PI / 2 ) / ( Math.PI / 4 ) ) * ( leg ? 1 : ( 1 - smooth( ( size - STRAIGHT ) / STRAIGHT ) ) * smooth( ( - own[ 1 ] - HANGS ) / HANGS ) );
		const trusted = told && dot3( a, b ) > 0 ? smooth( ( size - BENT ) / BENT ) : 1 - backwards;
		sure[ f ] = size * size * trusted;
		round[ 0 ][ f ] = sure[ f ] * Math.cos( angle );
		round[ 1 ][ f ] = sure[ f ] * Math.sin( angle );

	}
	// where it is too straight to say, the hint does
	const least = 0.05 ** 2, weights = sure.map( ( a ) => a + least ), [ cos, sin ] = round.map( ( v, k ) => spread( k ? v : v.map( ( a ) => a + least ), weights, rate * 0.045 ) );
	const spun = new Float64Array( n ), q = [ 0, 0, 0, 1 ], off = [ 0, 0, 0, 1 ];
	between( off, 0, below, 0, taken[ 1 ], 0 );
	for ( const [ i, j ] of [ lower, end ].entries() ) offsets.set( [ along, below ][ i ].map( ( x ) => x * Math.hypot( ...offsets.subarray( j * 3, j * 3 + 3 ) ) ), j * 3 );
	for ( let f = 0; f < n; f ++ ) {

		const a = [ ...dirs.subarray( f * 6, f * 6 + 3 ) ], b = [ ...dirs.subarray( f * 6 + 3, f * 6 + 6 ) ];
		const long = Math.hypot( cos[ f ], sin[ f ] ) || 1, w = [ 0, 1, 2 ].map( ( k ) => ( hints[ f * 6 + k ] * cos[ f ] + hints[ f * 6 + 3 + k ] * sin[ f ] ) / long );
		// the hinge square to each bone in turn
		const about = ( d ) => {

			const k = dot3( d, w );
			return unit3( w.map( ( x, i ) => x - d[ i ] * k ) );

		};
		const flat = ( d ) => {

			const k = dot3( d, axis );
			return unit3( axis.map( ( x, i ) => x - d[ i ] * k ) );

		};
		all.set( frameTo( along, flat( along ), a, about( a ) ), at( f, upper ) );
		all.set( frameTo( below, flat( below ), b, about( b ) ), at( f, lower ) );
		if ( leg ) continue;
		mul( all, at( f, end ), all, at( f, end ), off, 0 );
		from( q, 0, all, at( f, lower ), all, at( f, end ) );
		spun[ f ] = 2 * Math.atan2( q[ 0 ], q[ 3 ] );

	}
	if ( leg ) return ankle( all, n, rate, lower );
	rolls( spun, rate ).forEach( ( over, f ) => over && mul( all, at( f, end ), all, at( f, end ), [ 1, 0, 0, 0 ], 0 ) );

}

/** The spine is turned about its own length half as far as the chest is from the hips: a solver has it
 * turn one way and the chest back. */
function untwist( all, n ) {

	const q = [ 0, 0, 0, 1 ], about = ( a, b ) => {

		from( q, 0, all, a, all, b );
		const t = 2 * Math.atan2( q[ 1 ], q[ 3 ] );
		return t - 2 * Math.PI * Math.round( t / 2 / Math.PI );

	};
	for ( let f = 0; f < n; f ++ ) {

		const o = f * COUNT * 4, s = o + J.spine * 4, h = ( about( o, o + J.chest * 4 ) / 2 - about( o, s ) ) / 2;
		mul( all, s, all, s, [ 0, Math.sin( h ), 0, Math.cos( h ) ], 0 );

	}

}

/** how much lower than at the T pose a shoulder is as its arm hangs, and how much higher it comes with an arm raised by a quarter round (rad);
 * and how far off that a take's shoulders mostly are for it to be the performer, and from where on it is his skeleton */
const LOWER = 0.12, RAISES = 0.31, OWN = 0.14, DRAWN = 0.24;

/** Has the shoulders of a take as high as a person's are. A solver's T pose is its maker's drawing: where that has the collar bones higher than
 * they are in a person who stands so, everybody's shoulders are turned down from it all the time, by a quarter of a right angle and more. The bones
 * are where the performer had them; but laid on another body that turn drags its shoulders down, and the skin of its neck and back with them. So the
 * drawing is put right and not the motion: the collar bone points down at the T pose by what it is mostly lower than a person's, and is turned by as
 * much less. */
function girdle( all, n, offsets, empty ) {

	const q = [ 0, 0, 0, 1 ], v = [ 0, 0, 0 ];
	for ( const side of [ 'left', 'right' ] ) {

		const shoulder = J[ `${ side }Shoulder` ], arm = shoulder + 1, out = [ side === 'left' ? 1 : - 1, 0, 0 ], offs = [], up = ( f, j ) => {

			from( q, 0, all, ( f * COUNT + J.chest ) * 4, all, ( f * COUNT + j ) * 4 );
			turn( v, 0, q, 0, out, 0 );
			return Math.asin( Math.min( Math.max( v[ 1 ], - 1 ), 1 ) );

		};
		for ( let f = 0; f < n; f ++ ) if ( ! empty[ f ] ) offs.push( up( f, shoulder ) + LOWER - RAISES * ( up( f, arm ) / ( Math.PI / 2 ) + 1 ) );
		const off = offs.sort( ( a, b ) => a - b )[ offs.length >> 1 ], h = off * smooth( ( Math.abs( off ) - OWN ) / ( DRAWN - OWN ) ) * out[ 0 ] / 2;
		if ( h === 0 ) continue;
		for ( let f = 0; f < n; f ++ ) mul( all, ( f * COUNT + shoulder ) * 4, all, ( f * COUNT + shoulder ) * 4, [ 0, 0, - Math.sin( h ), Math.cos( h ) ], 0 );
		turn( offsets, arm * 3, [ 0, 0, Math.sin( h ), Math.cos( h ) ], 0, offsets, arm * 3 );

	}

}

/** Turns a foot back that the solver has turned over about its own length, as it does with a hand, by any
 * angle and for a moment or minutes: where it is further round from its shin than an ankle goes, it is as
 * in the sound frames about it. The toes are a hinge on the foot. */
function ankle( all, n, rate, shin ) {

	const at = ( f, j ) => ( f * COUNT + j ) * 4, foot = shin + 1, q = [ 0, 0, 0, 1 ];
	const own = Float64Array.from( { length: n }, ( _, f ) => {

		from( q, 0, all, at( f, shin ), all, at( f, foot ) );
		const a = 2 * Math.atan2( q[ 2 ], q[ 3 ] );
		return a - 2 * Math.PI * Math.round( a / 2 / Math.PI );

	} );
	const sure = own.map( ( a ) => Math.abs( a ) < ANKLE ? 1 : 1e-6 ), sound = spread( own.map( ( a, f ) => Math.abs( a ) < ANKLE ? a : 0 ), sure, rate * 0.045 );
	for ( let f = 0; f < n; f ++ ) {

		from( q, 0, all, at( f, foot ), all, at( f, foot + 1 ) );
		const a = 2 * Math.atan2( q[ 0 ], q[ 3 ] ), up = Math.min( Math.max( a - 2 * Math.PI * Math.round( a / 2 / Math.PI ), - TOES ), - CURLED ) / 2;
		const h = sure[ f ] === 1 ? 0 : ( sound[ f ] - own[ f ] ) / 2;
		mul( all, at( f, foot ), all, at( f, foot ), [ 0, 0, Math.sin( h ), Math.cos( h ) ], 0 );
		mul( all, at( f, foot + 1 ), all, at( f, foot ), [ Math.sin( up ), 0, 0, Math.cos( up ) ], 0 );

	}

}

/** How a hand is on its forearm (rad): turned about its length, by no more than half round from how hands mostly are, and
 * then bent, about its own y (aside) and z (towards the palm or the back of it). */
function wristOf( local, o ) {

	const [ x, y, z, w ] = local.subarray( o, o + 4 ), l = Math.hypot( x, w ), s = Math.hypot( y, z ), k = s ? 2 * Math.atan2( s, l ) / s / l : 0, turned = 2 * Math.atan2( x, w );
	return [ turned - 2 * Math.PI * Math.round( ( turned - ROLLED ) / 2 / Math.PI ), ( y * w + z * x ) * k, ( z * w - y * x ) * k ];

}

// (of one sign as long as it does not jump)
function setWrist( local, o, [ turned, y, z ] ) {

	const bent = Math.hypot( y, z ), s = bent ? Math.sin( bent / 2 ) / bent : 0;
	mul( local, o, [ Math.sin( turned / 2 ), 0, 0, Math.cos( turned / 2 ) ], 0, [ 0, y * s, z * s, Math.cos( bent / 2 ) ], 0 );

}

/** How far each of a hand's three angles goes at most, the way it goes now, the hand so much `pressed` on the ground
 * (0 to 1). */
const reaches = ( j, [ , y, z ], pressed ) => {

	const left = j === J.leftHand;
	return [ ROUND, ASIDE[ y > 0 === left ? 0 : 1 ], z < 0 === left ? BENDS : BACK + ( PRESSED - BACK ) * pressed ];

};

/** Bends and turns the hands no further than a person's go, and shares what a hand is turned (with what its forearm is,
 * already) among the bones of its arm: one held straight turns as a whole once that is more than a forearm easily does, as the elbow of such a one does not say
 * how it lies; and of the rest the forearm has half, as a person's turns along its length. */
function wrists( local, n, rate, pressed ) {

	const soft = ( a, most ) => {

		const x = Math.abs( a ) / most;
		return x <= 1 - STIFF ? a : Math.sign( a ) * most * ( 1 - STIFF * Math.exp( ( 1 - STIFF - x ) / STIFF ) );

	};
	for ( const j of [ J.leftHand, J.rightHand ] ) {

		const at = ( f, k ) => ( f * COUNT + k ) * 4, about = ( angle ) => [ Math.sin( angle / 2 ), 0, 0, Math.cos( angle / 2 ) ];
		for ( let f = 0; f < n; f ++ ) {

			const hand = at( f, j ), fore = hand - 4, own = 2 * Math.atan2( local[ fore ], local[ fore + 3 ] );
			mul( local, hand, about( own ), 0, local, hand );
			mul( local, fore, local, fore, about( - own ), 0 );

		}
		const whole = spread( Float64Array.from( { length: n }, ( _, f ) => {

			const more = wristOf( local, at( f, j ) )[ 0 ] - ROLLED, [ , y, z ] = local.subarray( at( f, j - 1 ) );
			return Math.sign( more ) * Math.max( Math.abs( more ) - EASILY, 0 ) * ( 1 - smooth( ( 2 * Math.hypot( y, z ) - STRAIGHT ) / STRAIGHT ) );

		} ), new Float64Array( n ).fill( 1 ), rate * 0.1 );
		for ( let f = 0; f < n; f ++ ) {

			const hand = at( f, j ), fore = hand - 4, upper = fore - 4, wrist = wristOf( local, hand ), most = reaches( j, wrist, pressed( f, j ) );
			const half = ( ROLLED + soft( wrist[ 0 ] - whole[ f ] - ROLLED, most[ 0 ] ) ) / 2;
			mul( local, upper, local, upper, about( whole[ f ] ), 0 );
			mul( local, fore, about( - whole[ f ] ), 0, local, fore );
			mul( local, fore, local, fore, about( whole[ f ] + half ), 0 );
			setWrist( local, hand, [ half, soft( wrist[ 1 ], most[ 1 ] ), soft( wrist[ 2 ], most[ 2 ] ) ] );

		}

	}

}

/** Mends what the solver flipped: a joint that turns quicker than a person can, or a hand as no person's goes (its
 * markers lost or taken for one another, for a moment or minutes), is carried over the gap from the last sound frame to
 * the next, no quicker than a joint mostly turns. A gap too long for that is marked `empty`, but for a hand's: nothing
 * else hangs on it. */
function mend( local, n, rate, cutoff, empty, pressed, suit ) {

	// rad/s: a blow or a throw (a take read with a high cutoff) is quicker than anything else
	const most = ( cutoff >= 12 ? 40 : 18 ) / rate, near = Math.round( rate * 0.3 ), longest = near * 1.5, pad = 2, tenth = Math.round( rate / 10 );
	const at = ( f, j ) => ( f * COUNT + j ) * 4, turned = ( a, b ) => 2 * Math.acos( Math.min( Math.abs( local[ a ] * local[ b ] + local[ a + 1 ] * local[ b + 1 ] + local[ a + 2 ] * local[ b + 2 ] + local[ a + 3 ] * local[ b + 3 ] ), 1 ) );
	for ( let j = 0; j < COUNT; j ++ ) {

		// (how far a hand is bent of how far a person's goes)
		const hand = j === J.leftHand || j === J.rightHand, wrists = hand ? Array.from( { length: n }, ( _, f ) => wristOf( local, at( f, j ) ) ) : [];
		const strains = wrists.map( ( wrist, f ) => {

			const most = reaches( j, wrist, pressed( f, j ) );
			setWrist( local, at( f, j ), wrist );
			return Math.hypot( wrist[ 1 ] / most[ 1 ], wrist[ 2 ] / most[ 2 ] );

		} );
		// (at its ease it lies in line with the forearm, turned as it is about then: that is the last to be lost of it)
		const cuts = [], lost = ( f ) => hand && ! suit && strains[ f ] > LOST, turns = hand && strains.some( ( _, f ) => lost( f ) ) ? spread( wrists.map( ( [ turned ] ) => turned ), wrists.map( () => 1 ), rate * FOUND / 2 ) : [];
		for ( let f = 0; f < n; f ++ ) if ( lost( f ) || f > 0 && turned( at( f - 1, j ), at( f, j ) ) > most ) cuts.push( f );
		for ( let i = 0; i < cuts.length; ) {

			let from = Math.max( cuts[ i ] - pad - 1, 0 ), to = from, astray = false;
			do {

				astray ||= lost( cuts[ i ] );
				to = Math.min( cuts[ i ] + pad, n - 1 );
				i ++;

			} while ( i < cuts.length && cuts[ i ] - cuts[ i - 1 ] < ( lost( cuts[ i - 1 ] ) && lost( cuts[ i ] ) ? rate * FOUND : near ) );
			if ( astray ) {

				const comes = ( f, way ) => strains[ f ] > 1 || strains[ Math.min( Math.max( f + way * tenth, 0 ), n - 1 ) ] < strains[ f ] - COMES;
				while ( from > 0 && comes( from, - 1 ) ) from --;
				while ( to < n - 1 && comes( to, 1 ) ) to ++;

			}
			if ( ! hand && to - from > longest ) {

				empty.fill( 1, from, to );
				continue;

			}
			while ( to - from < longest && turned( at( from, j ), at( to, j ) ) > ( to - from ) * most / CALM ) from = Math.max( from - 1, 0 ), to = Math.min( to + 1, n - 1 );
			const eased = ( f ) => smooth( ( f - from ) / ( to - from ) );
			if ( hand ) {

				// (bent to the other side it goes through straight; one lost from the take's start or to its end is as in the one
				// sound frame, one lost for longer than a moment is at its ease but on the ground, and one never found stays)
				const [ a, b = a ] = [ from, to ].filter( ( f ) => ! astray || strains[ f ] <= 1 ).map( ( f ) => wristOf( local, at( f, j ) ) );
				if ( a ) for ( let f = from; f <= to; f ++ ) {

					const far = ( g ) => smooth( Math.abs( f - g ) / rate / FOUND ), eases = astray ? Math.max( far( from ) + far( to ) - 1, 0 ) * ( 1 - pressed( f, j ) ) : 0;
					const ease = eases ? [ turns[ f ], j === J.leftHand ? EASE : - EASE, 0 ] : a;
					setWrist( local, at( f, j ), a.map( ( x, k ) => x + ( b[ k ] - x ) * eased( f ) ).map( ( x, k ) => x + ( ease[ k ] - x ) * eases ) );

				}
				continue;

			}
			const a = local.slice( at( from, j ), at( from, j ) + 4 ), b = local.slice( at( to, j ), at( to, j ) + 4 ), flip = a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ] + a[ 3 ] * b[ 3 ] < 0 ? - 1 : 1;
			for ( let f = from + 1; f < to; f ++ ) {

				for ( let k = 0; k < 4; k ++ ) local[ at( f, j ) + k ] = a[ k ] + ( b[ k ] * flip - a[ k ] ) * eased( f );
				normalize( local, at( f, j ) );

			}
			// (one sign along the take still)
			if ( flip < 0 ) for ( let f = to; f < n; f ++ ) for ( let k = 0; k < 4; k ++ ) local[ at( f, j ) + k ] *= - 1;

		}

	}

}

// The fingers of the left hand and of the right, each its three joints and where its tip is from the last (null: the take has not all of them).
function handsOf( joints, named ) {

	return [ 'Left', 'Right' ].map( ( side ) => {

		const hand = Array.from( { length: SHAPE / TOLD }, ( _, i ) => {

			const bones = Array.from( { length: BONES }, ( _, k ) => joints.findIndex( ( { name } ) => name === named( side, i, k ) ) ), last = joints[ bones.at( - 1 ) ];
			return { bones, tip: last?.tip && Math.hypot( ...last.tip ) > 0 ? last.tip : last?.offset };

		} );
		return hand.some( ( { bones } ) => bones.includes( - 1 ) ) ? null : hand.map( ( { bones, tip } ) => bones.map( ( at, k ) => ( { at, to: k + 1 < BONES ? joints[ bones[ k + 1 ] ].offset : tip } ) ) );

	} );

}

/** where the thumb of a left hand bends to: across the palm */
const ACROSS = [ 0.35, - 0.5, - 0.8 ];

// A hand's shape as a file has it at a moment (packages/motion Fingers.ts `Shape`): from where each bone of a finger points, seen from the palm.
function shapeOf( hand, side, world, all, wrist, out, o ) {

	const way = [ 0, 0, 0 ], before = [ 0, 0, 0 ], about = [ 0, 0, 0 ], cross = ( a, b ) => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ], dot = ( a, b ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
	hand.forEach( ( bones, i ) => bones.forEach( ( { at, to }, k ) => {

		turn( way, 0, world, at * 4, to, 0 );
		seenFrom( way, 0, all, wrist, way, 0 );
		const long = Math.hypot( ...way ), from = o + i * TOLD;
		// (as of a left hand)
		for ( let n = 0; n < 3; n ++ ) way[ n ] *= ( n === 0 && side ? - 1 : 1 ) / long;
		if ( k === 0 ) {

			out[ from ] = Math.asin( way[ 2 ] );
			out[ from + 1 ] = Math.atan2( - way[ 1 ], way[ 0 ] );
			cross( way, i ? [ way[ 1 ], - way[ 0 ], 0 ] : ACROSS ).forEach( ( v, n ) => about[ n ] = v );

		} else {

			const off = cross( before, way );
			out[ from + 1 + k ] = Math.atan2( Math.hypot( ...off ) * Math.sign( dot( off, about ) ), dot( before, way ) );

		}
		for ( let n = 0; n < 3; n ++ ) before[ n ] = way[ n ];

	} ) );

}

/** the least that some joint of a hand is turned from how the skeleton rests, at some time, in a take that shows its fingers (rad): one
 * whose fingers were not captured has them at rest all along */
const TURNED = 0.12;

/** `source`: one of SOURCES. `cutoff`: the low-pass's, in Hz. `skeleton`: a take of the same person
 * whose joints' places are taken where this file has none (a skeleton solved from an empty first
 * frame). `uneven`: it goes over a slope or steps, and the ground is read from its feet. `cuts`: the seconds (from, to)
 * of it that are wanted, where the rest need not be put on the standard body with care. */
export function readTake( path, { source = 'robomocap', cutoff = 6, skeleton, uneven = false, cuts = [ [ 0, Infinity ] ] } = {} ) {

	const { names, unit, first, hangs, suit, rests, axes = Y_UP, fingers = DIGITS } = SOURCES[ source ];
	const bvh = readBVH( path ), n = bvh.count, rate = 1 / bvh.step, bones = bvh.joints.length;
	if ( bvh.joints.every( ( j ) => j.offset.every( ( v ) => v === 0 ) ) ) {

		if ( ! skeleton ) throw new Error( `${ path }: its skeleton is empty, and no take lends one` );
		const lent = new Map( readBVH( skeleton ).joints.map( ( j ) => [ j.name, j.offset ] ) );
		for ( const j of bvh.joints ) j.offset = lent.get( j.name );

	}
	const byName = new Map( bvh.joints.map( ( j, i ) => [ j.name, i ] ) );
	const index = JOINTS.map( ( j ) => byName.get( names[ j ] ) );
	if ( index.includes( undefined ) ) throw new Error( `${ path }: no joint ${ names[ JOINTS[ index.indexOf( undefined ) ] ] }` );

	// every joint's turn in the world at a row of the file
	const world = new Float64Array( bones * 4 ), one = new Float64Array( 4 );
	for ( const j of bvh.joints ) for ( const of of [ 'offset', 'tip' ] ) if ( j[ of ] ) j[ of ] = AXES.reduce( ( out, a, k ) => ( out[ axes[ a ][ 0 ] ] = j[ of ][ k ] * axes[ a ][ 1 ], out ), [ 0, 0, 0 ] );
	const turnsAt = ( row ) => bvh.joints.forEach( ( j, i ) => {

		const o = i * 4;
		world.set( [ 0, 0, 0, 1 ], o );
		if ( j.parent >= 0 ) for ( let k = 0; k < 4; k ++ ) world[ o + k ] = world[ j.parent * 4 + k ];
		j.channels.forEach( ( c, k ) => {

			if ( c.endsWith( 'position' ) ) return;
			const h = bvh.values[ row * bvh.channels + j.first + k ] * Math.PI / 360, [ to, sign ] = axes[ c[ 0 ] ];
			one.fill( 0 );
			one[ to ] = Math.sin( h ) * sign;
			one[ 3 ] = Math.cos( h );
			mul( world, o, world, o, one, 0 );

		} );

	} );
	// the T pose: every joint's turn and place (metres)
	if ( first ) turnsAt( 0 );
	else bvh.joints.forEach( ( j, i ) => {

		// (an arm that hangs is a quarter round from it)
		const side = [ 'LeftArm', 'RightArm' ].indexOf( j.name );
		if ( hangs && side >= 0 ) world.set( [ 0, 0, side ? - Math.SQRT1_2 : Math.SQRT1_2, Math.SQRT1_2 ], i * 4 );
		else if ( hangs && j.parent >= 0 ) world.copyWithin( i * 4, j.parent * 4, j.parent * 4 + 4 );
		else {

			world.set( rests?.[ j.name ] ?? [ 0, 0, 0, 1 ], i * 4 );
			normalize( world, i * 4 );

		}

	} );
	const back = world.slice(), rest = new Float64Array( bones * 3 );
	for ( let i = 0; i < bones; i ++ ) for ( let k = 0; k < 3; k ++ ) back[ i * 4 + k ] *= - 1;
	bvh.joints.forEach( ( j, i ) => {

		if ( i === 0 ) return;
		turn( rest, i * 3, world, j.parent * 4, j.offset, 0 );
		for ( let k = 0; k < 3; k ++ ) rest[ i * 3 + k ] = rest[ i * 3 + k ] * unit + rest[ j.parent * 3 + k ];

	} );
	const offsets = new Float64Array( COUNT * 3 );
	for ( let j = 1; j < COUNT; j ++ ) for ( let k = 0; k < 3; k ++ ) offsets[ j * 3 + k ] = rest[ index[ j ] * 3 + k ] - rest[ index[ PARENT[ j ] ] * 3 + k ];

	// a frame the solver found no body in is written as the T pose exactly: it takes the last body's
	const empty = new Uint8Array( n );
	for ( let f = 0; f < n; f ++ ) {

		let any = false;
		for ( let k = 6; k < bvh.channels && ! any; k ++ ) any = Math.abs( bvh.values[ f * bvh.channels + k ] ) > 1e-4;
		empty[ f ] = any && ! ( first && f === 0 ) ? 0 : 1;

	}
	const whole = empty.indexOf( 0 );
	if ( whole < 0 ) throw new Error( `${ path }: no frame holds a body` );
	const all = new Float64Array( n * COUNT * 4 ), hips = new Float64Array( n * 3 ), hands = handsOf( bvh.joints, fingers ), shapes = new Float64Array( n * SHAPE * 2 );
	for ( let f = 0, last = whole; f < n; f ++ ) {

		if ( ! empty[ f ] ) last = f;
		turnsAt( last );
		bvh.joints[ 0 ].channels.forEach( ( c, k ) => {

			const [ to, sign ] = axes[ c[ 0 ] ] ;
			if ( c.endsWith( 'position' ) ) hips[ f * 3 + to ] = bvh.values[ last * bvh.channels + k ] * unit * sign;

		} );
		for ( let j = 0; j < COUNT; j ++ ) mul( all, ( f * COUNT + j ) * 4, world, index[ j ] * 4, back, index[ j ] * 4 );
		hands.forEach( ( hand, side ) => hand && shapeOf( hand, side, world, all, ( f * COUNT + ( side ? J.rightHand : J.leftHand ) ) * 4, shapes, ( f * 2 + side ) * SHAPE ) );

	}
	for ( const side of [ 'left', 'right' ] ) {

		hinge( all, n, rate, offsets, J[ `${ side }UpperArm` ], [ 0, side === 'left' ? - 1 : 1, 0 ], suit );
		hinge( all, n, rate, offsets, J[ `${ side }UpperLeg` ], [ 1, 0, 0 ] );

	}
	untwist( all, n );
	girdle( all, n, offsets, empty );
	const local = new Float64Array( n * COUNT * 4 );
	for ( let f = 0; f < n; f ++ ) for ( let j = 0; j < COUNT; j ++ ) {

		const o = ( f * COUNT + j ) * 4, w = o - COUNT * 4;
		if ( j === 0 ) for ( let k = 0; k < 4; k ++ ) local[ o + k ] = all[ o + k ];
		else from( local, o, all, ( f * COUNT + PARENT[ j ] ) * 4, all, o );
		// (one sign along the take, or a filter would mix a turn with its opposite)
		if ( f > 0 && local[ o ] * local[ w ] + local[ o + 1 ] * local[ w + 1 ] + local[ o + 2 ] * local[ w + 2 ] + local[ o + 3 ] * local[ w + 3 ] < 0 ) for ( let k = 0; k < 4; k ++ ) local[ o + k ] *= - 1;

	}
	const down = [ 0, 0, 0 ], high = ( f, j ) => {

		let y = 0;
		for ( let i = j; i > 0; i = PARENT[ i ] ) {

			turn( down, 0, all, ( f * COUNT + PARENT[ i ] ) * 4, offsets, i * 3 );
			y += down[ 1 ];

		}
		return y;

	};
	const pressed = ( f, j ) => 1 - smooth( ( high( f, j ) - Math.min( high( f, J.leftToes ), high( f, J.rightToes ) ) - DOWN ) / OFF );
	mend( local, n, rate, cutoff, empty, pressed, suit );
	lowPass( local, COUNT * 4, n, cutoff, rate );
	lowPass( hips, 3, n, cutoff, rate );
	lowPass( shapes, SHAPE * 2, n, cutoff, rate );

	const past = ( channel ) => {

		for ( let i = channel; i < bvh.values.length; i += bvh.channels ) if ( Math.abs( wrap( bvh.values[ i ] * Math.PI / 180 ) ) > TURNED ) return true;
		return false;

	};
	// thinned to FPS
	const count = Math.floor( ( n - 1 ) * FPS / rate ) + 1, even = Math.abs( rate / FPS - Math.round( rate / FPS ) ) < 0.01;
	// what lies within a quarter of a second of an empty frame is not the person's motion
	const near = Math.ceil( rate / 4 ), good = new Uint8Array( count ), taken = ( f ) => Math.min( Math.round( f * rate / FPS ), n - 1 );
	for ( let f = 0; f < count; f ++ ) {

		const s = taken( f );
		good[ f ] = empty.subarray( Math.max( s - near, 0 ), s + near + 1 ).includes( 1 ) ? 0 : 1;

	}
	const take = { count, good, offsets, local: new Float64Array( count * COUNT * 4 ), hips: new Float64Array( count * 3 ), fingers: new Float64Array( count * SHAPE * 2 ), fingered: hands.reduce( ( sum, hand, side ) => hand?.flat().some( ( { at } ) => bvh.joints[ at ].channels.some( ( c, k ) => c.endsWith( 'rotation' ) && past( bvh.joints[ at ].first + k ) ) ) ? sum | 1 << side : sum, 0 ) };
	for ( let f = 0; f < count; f ++ ) {

		// (a take of another beat is read between its rows: 24 a second told by the nearest stand still at every fifth)
		const s = taken( f ), at = even ? s : Math.min( f * rate / FPS, n - 1 ), a = Math.floor( at ), b = Math.min( a + 1, n - 1 ), t = at - a;
		const reads = ( out, rows, wide ) => { for ( let k = 0; k < wide; k ++ ) out[ f * wide + k ] = rows[ a * wide + k ] + ( rows[ b * wide + k ] - rows[ a * wide + k ] ) * t; };
		reads( take.local, local, COUNT * 4 );
		for ( let j = 0; j < COUNT; j ++ ) normalize( take.local, ( f * COUNT + j ) * 4 );
		reads( take.hips, hips, 3 );
		reads( take.fingers, shapes, SHAPE * 2 );

	}
	// (first of all, as what is asked of the standard body is read from them; and last, whatever else has moved an arm)
	const range = () => wrists( take.local, count, FPS, ( f, j ) => pressed( taken( f ), j ) );
	range();
	const out = settle( take, uneven, good.map( ( is, f ) => is && cuts.some( ( [ from, to ] ) => f > ( from - ROUND_IT ) * FPS && f < ( to + ROUND_IT ) * FPS ) ? 1 : 0 ) );
	range();
	return out;

}

// Places in the world, the ground at 0, lengths in legs, the root.
function settle( take, uneven, wanted ) {

	const { count, local, hips } = take, places = new Float64Array( count * COUNT * 3 ), { leg, ground, own } = level( take, places, uneven, wanted );

	// the root
	const root = new Float64Array( count * 3 ), way = new Float64Array( count * 2 ), v = [ 0, 0, 0 ];
	for ( let f = 0; f < count; f ++ ) {

		root[ f * 3 ] = hips[ f * 3 ];
		root[ f * 3 + 1 ] = hips[ f * 3 + 2 ];
		// the way the hips face: their side axis turned a quarter, which a stoop does not tip
		turn( v, 0, local, f * COUNT * 4, [ 1, 0, 0 ], 0 );
		const l = Math.hypot( v[ 0 ], v[ 2 ] ) || 1;
		way[ f * 2 ] = - v[ 2 ] / l;
		way[ f * 2 + 1 ] = v[ 0 ] / l;

	}
	const track = new Float64Array( count * 2 );
	for ( let f = 0; f < count; f ++ ) track.set( [ root[ f * 3 ], root[ f * 3 + 1 ] ], f * 2 );
	lowPass( track, 2, count, 1, FPS );
	lowPass( way, 2, count, 1, FPS );
	let turned = 0, before = 0;
	for ( let f = 0; f < count; f ++ ) {

		const a = Math.atan2( way[ f * 2 ], way[ f * 2 + 1 ] );
		turned = f === 0 ? a : turned + Math.atan2( Math.sin( a - before ), Math.cos( a - before ) );
		before = a;
		root.set( [ track[ f * 2 ], track[ f * 2 + 1 ], turned ], f * 3 );

	}
	const floor = uneven ? floors( places, count, leg ) : new Float64Array( count * 3 );
	return { ...take, leg, ground, own, places, root, floor, contact: contacts( places, floor, count, leg ) };

}

