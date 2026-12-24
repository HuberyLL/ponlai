// Reads a motion-capture take (BVH) as the motion package's poses: levelled, low-passed, 30 frames a
// second.
//
// A module of the library's build (tools/motion/README.md). The takes' skeleton rests in a T pose
// with every joint's frame along the world's axes, so a joint's turn in the world is its turn since
// the T pose, which is how the package writes a pose (packages/motion/Skeleton.ts); a library whose
// takes open with the T pose instead has each joint's turn since that frame. `SOURCES` says which of
// a take's joints each of the body's is; a joint named by none goes into the ones round it.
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
import { bend } from '../../packages/motion/Limb.ts';
import { between, from, mul, normalize, turn } from '../../packages/motion/quat.ts';

export const FPS = 30;

const sided = ( names ) => Object.fromEntries( [ 'left', 'right' ].flatMap( ( side ) => Object.entries( names ).map( ( [ part, name ] ) => [ side + part, side[ 0 ].toUpperCase() + side.slice( 1 ) + name ] ) ) );
const LIMBS = sided( { Shoulder: 'Shoulder', UpperArm: 'Arm', LowerArm: 'ForeArm', Hand: 'Hand', UpperLeg: 'UpLeg', LowerLeg: 'Leg', Foot: 'Foot', Toes: 'ToeBase' } );

/** Each library's own way of writing a take: which of its joints each of the body's is, the length
 * of its unit (m), whether its T pose is its joints at no turn or its first frame, and whether the arms
 * hang (`hangs`) where its joints have no turn. */
export const SOURCES = {
	robomocap: { names: { hips: 'Hips', spine: 'Spine1', chest: 'Spine3', neck: 'Neck', head: 'Head', ...LIMBS }, unit: 0.01, first: false },
	// (its unit is an inch over 0.45)
	cmu: { names: { hips: 'Hips', spine: 'LowerBack', chest: 'Spine1', neck: 'Neck', head: 'Head', ...LIMBS }, unit: 0.0254 / 0.45, first: true },
	mastic: { names: { hips: 'Hips', spine: 'Spine1', chest: 'Spine3', neck: 'Neck', head: 'Head', ...LIMBS }, unit: 0.01, first: false, hangs: true },
};

/** The file's joints and channels as they are (centimetres, degrees). */
export function readBVH( path ) {

	const text = readFileSync( path, 'latin1' );
	const at = text.indexOf( 'MOTION' );
	const joints = [], stack = [];
	let channels = 0, end = false;
	for ( const line of text.slice( 0, at ).split( '\n' ) ) {

		const w = line.trim().split( /\s+/ );
		if ( w[ 0 ] === 'ROOT' || w[ 0 ] === 'JOINT' ) {

			joints.push( { name: w[ 1 ], parent: stack.findLast( ( j ) => j >= 0 ) ?? - 1, offset: [ 0, 0, 0 ], channels: [], first: 0 } );
			stack.push( joints.length - 1 );

		} else if ( w[ 0 ] === 'End' ) {

			end = true;
			stack.push( - 1 );

		} else if ( w[ 0 ] === '}' ) {

			end = false;
			stack.pop();

		} else if ( w[ 0 ] === 'OFFSET' && ! end ) joints[ stack.at( - 1 ) ].offset = w.slice( 1, 4 ).map( Number );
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

/** A second-order Butterworth low-pass, forward and backward, of a signal's columns, in place. */
export function lowPass( x, width, count, cutoff, rate ) {

	if ( ! ( cutoff > 0 ) || count < 4 ) return;
	// (each pass takes its half of the attenuation at the cut-off)
	const c = Math.tan( Math.PI * cutoff / rate ) / ( Math.SQRT2 - 1 ) ** 0.25, a = c * c, d = 1 + Math.SQRT2 * c + a;
	const b0 = a / d, b1 = 2 * b0, a1 = 2 * ( a - 1 ) / d, a2 = ( 1 - Math.SQRT2 * c + a ) / d;
	const pad = Math.min( count - 1, Math.ceil( rate / cutoff ) );
	const line = new Float64Array( count + 2 * pad );
	for ( let k = 0; k < width; k ++ ) {

		// the ends carried on by their point reflections, so the filter starts settled
		const first = x[ k ], last = x[ ( count - 1 ) * width + k ];
		for ( let i = 0; i < pad; i ++ ) {

			line[ i ] = 2 * first - x[ ( pad - i ) * width + k ];
			line[ pad + count + i ] = 2 * last - x[ ( count - 2 - i ) * width + k ];

		}
		for ( let i = 0; i < count; i ++ ) line[ pad + i ] = x[ i * width + k ];
		for ( let pass = 0; pass < 2; pass ++ ) {

			let x1 = line[ 0 ], x2 = x1, y1 = x1, y2 = x1;
			for ( let i = 0; i < line.length; i ++ ) {

				const v = line[ i ], y = b0 * v + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2;
				x2 = x1;
				x1 = v;
				y2 = y1;
				y1 = y;
				line[ i ] = y;

			}
			line.reverse();

		}
		for ( let i = 0; i < count; i ++ ) x[ i * width + k ] = line[ pad + i ];

	}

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
		stands[ f ] = ( 1 - eased( ( y( f ) - ground ) / STANDS ) ) * eased( ( v[ 1 ] - UPRIGHT ) / 0.2 );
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

/** Puts a take on the standard body (Skeleton.ts STANDARD), whoever performed it: lengths come to be in
 * the performer's legs, the hips' place the middle between the hip joints, and the feet stay where they
 * stood, the legs bent to them as far as the performer's are. A performer's leg is as long as the take has
 * it when it is straightest: a solver's bones are a little longer than a person's, and its knees never
 * quite straight. Returns the performer's leg and the ground (m). */
function level( { count, good, local, hips, offsets }, places ) {

	const turns = new Float64Array( count * COUNT * 4 ), v = [ 0, 0, 0 ], legs = [ J.leftUpperLeg, J.rightUpperLeg ];
	const at = ( f ) => places.subarray( f * COUNT * 3, ( f + 1 ) * COUNT * 3 ), of = ( a, f ) => a.subarray( f * COUNT * 4, ( f + 1 ) * COUNT * 4 );
	const place = ( f, body ) => {

		at( f ).set( hips.subarray( f * 3, f * 3 + 3 ) );
		chain( of( local, f ), body, of( turns, f ), at( f ) );

	};
	for ( let f = 0; f < count; f ++ ) place( f, offsets );
	for ( const j of legs ) tread( count, good, local, turns, places, j + 2 );
	for ( let f = 0; f < count; f ++ ) place( f, offsets );
	// the ground, by the toes: their joints lie half a toe and a sole over it when a foot is planted
	const low = ( j ) => {

		const y = [];
		for ( let f = 0; f < count; f ++ ) if ( good[ f ] ) y.push( places[ ( f * COUNT + j ) * 3 + 1 ] );
		y.sort( ( a, b ) => a - b );
		return y[ Math.floor( y.length * 0.1 ) ];

	};
	const ground = Math.min( low( J.leftToes ), low( J.rightToes ) ) - TOE;
	const mean = ( i, k ) => ( offsets[ ( legs[ 0 ] + i ) * 3 + k ] + offsets[ ( legs[ 1 ] + i ) * 3 + k ] ) / 2;
	const long = ( i ) => legs.reduce( ( sum, j ) => sum + Math.hypot( ...offsets.subarray( ( j + i ) * 3, ( j + i ) * 3 + 3 ) ) / 2, 0 );
	const bones = legs.map( ( j ) => Math.hypot( ...offsets.subarray( ( j + 1 ) * 3, ( j + 1 ) * 3 + 3 ) ) + Math.hypot( ...offsets.subarray( ( j + 2 ) * 3, ( j + 2 ) * 3 + 3 ) ) );
	const stretch = ( f, i ) => Math.hypot( ...[ 0, 1, 2 ].map( ( k ) => at( f )[ ( legs[ i ] + 2 ) * 3 + k ] - at( f )[ legs[ i ] * 3 + k ] ) ) / bones[ i ];
	const upright = Array.from( { length: count }, ( _, f ) => good[ f ] ? Math.max( stretch( f, 0 ), stretch( f, 1 ) ) : 0 ).filter( ( s ) => s > UP ).sort( ( a, b ) => a - b );
	const real = Math.max( upright[ Math.floor( upright.length * 0.99 ) ] ?? 1, SHORTER );
	const ankle = - mean( 3, 1 ), leg = ( long( 1 ) + long( 2 ) ) * real + ankle + TOE;
	const middle = [ 0, 1, 2 ].map( ( k ) => mean( 0, k ) ), sole = [ 0, - STANDARD[ J.leftToes * 3 + 1 ] - ankle / leg, 0 ];
	const length = - STANDARD[ J.leftLowerLeg * 3 + 1 ] - STANDARD[ J.leftFoot * 3 + 1 ];
	const feet = new Float64Array( count * 6 ), reaches = [];
	for ( let f = 0; f < count; f ++ ) {

		turn( v, 0, local, f * COUNT * 4, middle, 0 );
		for ( let k = 0; k < 3; k ++ ) hips[ f * 3 + k ] = ( hips[ f * 3 + k ] + v[ k ] - ( k === 1 ? ground : 0 ) ) / leg;
		const own = legs.map( ( _, i ) => Math.min( stretch( f, i ) / real, 1 ) );
		legs.forEach( ( j, i ) => {

			turn( v, 0, turns, ( f * COUNT + j + 2 ) * 4, sole, 0 );
			for ( let k = 0; k < 3; k ++ ) feet[ f * 6 + i * 3 + k ] = ( at( f )[ ( j + 2 ) * 3 + k ] - ( k === 1 ? ground : 0 ) ) / leg + v[ k ];

		} );
		place( f, STANDARD );
		// how much more stretched than the captured one the leg it stands on would be
		const i = own[ 0 ] > own[ 1 ] ? 0 : 1;
		if ( good[ f ] && own[ i ] > UP ) reaches.push( Math.hypot( ...[ 0, 1, 2 ].map( ( k ) => at( f )[ legs[ i ] * 3 + k ] - feet[ f * 6 + i * 3 + k ] ) ) / length - own[ i ] );

	}
	reaches.sort( ( a, b ) => a - b );
	const sag = ( reaches[ reaches.length >> 1 ] ?? 0 ) * length;
	for ( let f = 0; f < count; f ++ ) {

		hips[ f * 3 + 1 ] -= sag;
		place( f, STANDARD );
		for ( const [ i, j ] of legs.entries() ) {

			// (a knee is a hinge: the shin starts from in line with the thigh and bends about that alone)
			turns.copyWithin( ( f * COUNT + j + 1 ) * 4, ( f * COUNT + j ) * 4, ( f * COUNT + j + 1 ) * 4 );
			bend( of( turns, f ), at( f ), STANDARD, j, j + 1, j + 2, feet.subarray( f * 6 + i * 3, f * 6 + i * 3 + 3 ), [ 1, 0, 0 ] );
			for ( const [ a, b ] of [ [ J.hips, j ], [ j, j + 1 ], [ j + 1, j + 2 ] ] ) {

				from( local, ( f * COUNT + b ) * 4, turns, ( f * COUNT + a ) * 4, turns, ( f * COUNT + b ) * 4 );
				normalize( local, ( f * COUNT + b ) * 4 );

			}

		}
		place( f, STANDARD );

	}
	return { leg, ground };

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
/** how far round from the way its foot and the pelvis have it the knee of a leg bent by no more than so
 * much (its sine) can lie (rad), and what the pelvis counts for beside the foot */
const KNEE = 0.8, BENT = 0.4, HIPS = 0.4;
/** how far a foot can be turned about its own length from its shin, and its toes be bent up from it and
 * down (rad) */
const ANKLE = 0.7, TOES = 1.1, CURLED = - 0.5;

const eased = ( x ) => {

	const t = Math.min( Math.max( x, 0 ), 1 );
	return t * t * ( 3 - 2 * t );

};

/** how a hand is mostly turned about its forearm from the palm's facing down at the T pose, how far to
 * either side of that hands mostly are, and how far they go (rad): less than half round in all */
const ROLLED = - 0.35, ROLLS = 0.7, ROUND = 1.95;
/** what a rad counts for by which a hand's turn jumps in a frame, against a second of it out of the way
 * by ROLLS, and what such a second counts for at most: a hand is not turned over for a moment's sake */
const JUMPS = 5, ASTRAY = 4;
/** how far a wrist can bend (rad) */
const WRIST = 1.45;

/** How a hand is turned about its forearm in each frame, from what the solver says of it (`spun`, rad), and
 * in which frames that has the hand half round the wrong way (`over`): a solver that takes a hand's
 * markers for one another turns it over about its own length, for a moment or a whole take, and the palm
 * faces out. A forearm turns by less than half round, so of the two ways one is a person's: the way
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
	return { over, rolled: Float64Array.from( spun, ( _, f ) => angle( f, over[ f ] ) + ROLLED ) };

}

/** Finds how a limb's two bones are turned about their own length, which markers hardly tell: the
 * solvers turn an upper arm or a thigh half round where the limb is nearly straight, and turn the
 * bone below it back. An elbow and a knee are hinges, so the bones' own directions say it: both
 * bones are turned so that the limb bends about its hinge (`axis`, at the T pose) and to the side a
 * person's does. Where it is too straight to say, the frames round it do, and how the limb hangs and
 * the foot points. A hand's turn about the forearm (`rolls`) is shared between them, as a person's
 * forearm turns along its length; a frame whose hand no person can bend or turn so is marked `empty`. */
function hinge( all, n, rate, offsets, upper, axis, empty ) {

	const lower = upper + 1, end = upper + 2, leg = upper === J.leftUpperLeg || upper === J.rightUpperLeg;
	const along = unit3( [ ...offsets.subarray( lower * 3, lower * 3 + 3 ) ] ), below = unit3( [ ...offsets.subarray( end * 3, end * 3 + 3 ) ] );
	// (both forearms turn about their length the same way round, whichever way they point)
	const length = below.map( ( x ) => x * Math.sign( below[ 0 ] ) );
	const at = ( f, j ) => ( f * COUNT + j ) * 4, v = [ 0, 0, 0 ], dirs = new Float64Array( n * 6 );
	// how far round the upper bone the hinge lies from the hint, and how surely
	const hints = new Float64Array( n * 6 ), round = new Float64Array( n ), sure = new Float64Array( n );
	let known = 0;
	for ( let f = 0; f < n; f ++ ) {

		turn( v, 0, all, at( f, upper ), along, 0 );
		const a = [ ...v ];
		turn( v, 0, all, at( f, lower ), below, 0 );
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

		}
		dirs.set( [ ...a, ...b ], f * 6 );
		const lean = dot3( hint, a ), h = unit3( hint.map( ( x, k ) => x - a[ k ] * lean ) ), side = cross( a, h );
		hints.set( [ ...h, ...side ], f * 6 );
		const raw = Math.atan2( dot3( bent, side ), dot3( bent, h ) ), size = Math.hypot( ...bent );
		let angle = known + Math.atan2( Math.sin( raw - known ), Math.cos( raw - known ) ), bend = size * size;
		if ( leg ) {

			// (one that is not much bent may have been solved bent sideways, and any backwards)
			const most = KNEE + ( Math.PI / 2 - KNEE ) * eased( ( size - BENT ) / BENT );
			angle = Math.min( Math.max( raw, - most ), most );
			bend *= 1 - eased( ( Math.abs( raw ) - Math.PI / 2 ) / ( Math.PI / 4 ) );

		} else if ( size > STRAIGHT ) known = angle;
		sure[ f ] = bend + 0.05 ** 2;
		round[ f ] = bend * angle + 0.05 ** 2 * Math.PI * 2 * Math.round( known / Math.PI / 2 );

	}
	const angles = spread( round, sure, rate * 0.045 ), spun = new Float64Array( n ), v2 = [ 0, 0, 0 ];
	for ( let f = 0; f < n; f ++ ) {

		const a = [ ...dirs.subarray( f * 6, f * 6 + 3 ) ], b = [ ...dirs.subarray( f * 6 + 3, f * 6 + 6 ) ];
		const angle = angles[ f ], w = [ 0, 1, 2 ].map( ( k ) => hints[ f * 6 + k ] * Math.cos( angle ) + hints[ f * 6 + 3 + k ] * Math.sin( angle ) );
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
		const q = [ 0, 0, 0, 1 ];
		from( q, 0, all, at( f, lower ), all, at( f, end ) );
		turn( v2, 0, q, 0, [ 1, 0, 0 ], 0 );
		if ( v2[ 0 ] < Math.cos( WRIST ) ) empty[ f ] = 1;
		spun[ f ] = 2 * Math.atan2( dot3( q, length ), q[ 3 ] );

	}
	if ( leg ) return ankle( all, n, rate, lower );
	const { over, rolled } = rolls( spun, rate );
	for ( let f = 0; f < n; f ++ ) {

		if ( Math.abs( rolled[ f ] - ROLLED ) > ROUND ) empty[ f ] = 1;
		const s = rolled[ f ] / 4;
		mul( all, at( f, lower ), all, at( f, lower ), [ ...length.map( ( x ) => x * Math.sin( s ) ), Math.cos( s ) ], 0 );
		if ( over[ f ] ) mul( all, at( f, end ), all, at( f, end ), [ 1, 0, 0, 0 ], 0 );

	}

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

/** Mends what the solver flipped: a joint that turns quicker than a person can (a marker lost or taken
 * for another) is carried over the gap from the last sound frame to the next, and a gap too long
 * for that is marked `empty`. */
function mend( local, n, rate, cutoff, empty ) {

	// rad/s: a blow or a throw (a take read with a high cutoff) is quicker than anything else
	const most = ( cutoff >= 12 ? 40 : 18 ) / rate, near = Math.round( rate * 0.3 ), pad = 2;
	const at = ( f, j ) => ( f * COUNT + j ) * 4;
	for ( let j = 0; j < COUNT; j ++ ) {

		const cuts = [];
		for ( let f = 1; f < n; f ++ ) {

			const a = at( f - 1, j ), b = at( f, j ), dot = Math.abs( local[ a ] * local[ b ] + local[ a + 1 ] * local[ b + 1 ] + local[ a + 2 ] * local[ b + 2 ] + local[ a + 3 ] * local[ b + 3 ] );
			if ( 2 * Math.acos( Math.min( dot, 1 ) ) > most ) cuts.push( f );

		}
		for ( let i = 0; i < cuts.length; ) {

			let e = i;
			while ( e + 1 < cuts.length && cuts[ e + 1 ] - cuts[ e ] < near ) e ++;
			const from = Math.max( cuts[ i ] - pad - 1, 0 ), to = Math.min( cuts[ e ] + pad, n - 1 );
			i = e + 1;
			if ( to - from > near * 1.5 ) {

				empty.fill( 1, from, to );
				continue;

			}
			const a = local.slice( at( from, j ), at( from, j ) + 4 ), b = local.slice( at( to, j ), at( to, j ) + 4 );
			const flip = a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ] + a[ 3 ] * b[ 3 ] < 0 ? - 1 : 1;
			for ( let f = from + 1; f < to; f ++ ) {

				const t = ( f - from ) / ( to - from ), s = t * t * ( 3 - 2 * t );
				for ( let k = 0; k < 4; k ++ ) local[ at( f, j ) + k ] = a[ k ] * ( 1 - s ) + b[ k ] * flip * s;
				normalize( local, at( f, j ) );

			}
			// (one sign along the take still)
			if ( flip < 0 ) for ( let f = to; f < n; f ++ ) for ( let k = 0; k < 4; k ++ ) local[ at( f, j ) + k ] *= - 1;

		}

	}

}

/** `source`: one of SOURCES. `cutoff`: the low-pass's, in Hz. `skeleton`: a take of the same person
 * whose joints' places are taken where this file has none (a skeleton solved from an empty first
 * frame). `uneven`: it goes over a slope or steps, and the ground is read from its feet. */
export function readTake( path, { source = 'robomocap', cutoff = 6, skeleton, uneven = false } = {} ) {

	const { names, unit, first, hangs } = SOURCES[ source ];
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
	const world = new Float64Array( bones * 4 ), one = new Float64Array( 4 ), axis = { X: 0, Y: 1, Z: 2 };
	const turnsAt = ( row ) => bvh.joints.forEach( ( j, i ) => {

		const o = i * 4;
		world.set( [ 0, 0, 0, 1 ], o );
		if ( j.parent >= 0 ) for ( let k = 0; k < 4; k ++ ) world[ o + k ] = world[ j.parent * 4 + k ];
		j.channels.forEach( ( c, k ) => {

			if ( c.endsWith( 'position' ) ) return;
			const h = bvh.values[ row * bvh.channels + j.first + k ] * Math.PI / 360;
			one.fill( 0 );
			one[ axis[ c[ 0 ] ] ] = Math.sin( h );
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
		else world.set( [ 0, 0, 0, 1 ], i * 4 );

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
	const all = new Float64Array( n * COUNT * 4 ), hips = new Float64Array( n * 3 );
	for ( let f = 0, last = whole; f < n; f ++ ) {

		if ( ! empty[ f ] ) last = f;
		turnsAt( last );
		bvh.joints[ 0 ].channels.forEach( ( c, k ) => {

			if ( c.endsWith( 'position' ) ) hips[ f * 3 + axis[ c[ 0 ] ] ] = bvh.values[ last * bvh.channels + k ] * unit;

		} );
		for ( let j = 0; j < COUNT; j ++ ) mul( all, ( f * COUNT + j ) * 4, world, index[ j ] * 4, back, index[ j ] * 4 );

	}
	for ( const side of [ 'left', 'right' ] ) {

		hinge( all, n, rate, offsets, J[ `${ side }UpperArm` ], [ 0, side === 'left' ? - 1 : 1, 0 ], empty );
		hinge( all, n, rate, offsets, J[ `${ side }UpperLeg` ], [ 1, 0, 0 ], empty );

	}
	untwist( all, n );
	const local = new Float64Array( n * COUNT * 4 );
	for ( let f = 0; f < n; f ++ ) for ( let j = 0; j < COUNT; j ++ ) {

		const o = ( f * COUNT + j ) * 4, w = o - COUNT * 4;
		if ( j === 0 ) for ( let k = 0; k < 4; k ++ ) local[ o + k ] = all[ o + k ];
		else from( local, o, all, ( f * COUNT + PARENT[ j ] ) * 4, all, o );
		// (one sign along the take, or a filter would mix a turn with its opposite)
		if ( f > 0 && local[ o ] * local[ w ] + local[ o + 1 ] * local[ w + 1 ] + local[ o + 2 ] * local[ w + 2 ] + local[ o + 3 ] * local[ w + 3 ] < 0 ) for ( let k = 0; k < 4; k ++ ) local[ o + k ] *= - 1;

	}
	mend( local, n, rate, cutoff, empty );
	lowPass( local, COUNT * 4, n, cutoff, rate );
	lowPass( hips, 3, n, cutoff, rate );

	// thinned to FPS
	const count = Math.floor( ( n - 1 ) * FPS / rate ) + 1;
	// what lies within a quarter of a second of an empty frame is not the person's motion
	const near = Math.ceil( rate / 4 ), good = new Uint8Array( count );
	for ( let f = 0; f < count; f ++ ) {

		const s = Math.round( f * rate / FPS );
		good[ f ] = empty.subarray( Math.max( s - near, 0 ), s + near + 1 ).includes( 1 ) ? 0 : 1;

	}
	const take = { count, good, offsets, local: new Float64Array( count * COUNT * 4 ), hips: new Float64Array( count * 3 ) };
	for ( let f = 0; f < count; f ++ ) {

		const s = Math.min( Math.round( f * rate / FPS ), n - 1 );
		take.local.set( local.subarray( s * COUNT * 4, ( s + 1 ) * COUNT * 4 ), f * COUNT * 4 );
		for ( let j = 0; j < COUNT; j ++ ) normalize( take.local, ( f * COUNT + j ) * 4 );
		take.hips.set( hips.subarray( s * 3, s * 3 + 3 ), f * 3 );

	}
	return settle( take, uneven );

}

// Places in the world, the ground at 0, lengths in legs, the root.
function settle( take, uneven ) {

	const { count, local, hips } = take, places = new Float64Array( count * COUNT * 3 ), { leg, ground } = level( take, places );

	// a leg whose ankle is under the ground was solved from the wrong markers
	if ( ! uneven ) for ( let f = 0; f < count; f ++ ) if ( Math.min( places[ ( f * COUNT + J.leftFoot ) * 3 + 1 ], places[ ( f * COUNT + J.rightFoot ) * 3 + 1 ] ) < 0 ) take.good.fill( 0, Math.max( f - FPS / 4, 0 ), f + FPS / 4 );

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
	return { ...take, leg, ground, places, root, floor, contact: contacts( places, floor, count, leg ) };

}

/** metres: a planted foot's toe joint over the ground */
const TOE = 0.02;

/** how fast a foot's toes go in the take (m/s) */
function toeSpeed( places, count, leg, j, f ) {

	const a = ( Math.max( f - 1, 0 ) * COUNT + j ) * 3, b = ( Math.min( f + 1, count - 1 ) * COUNT + j ) * 3;
	return Math.hypot( places[ b ] - places[ a ], places[ b + 1 ] - places[ a + 1 ], places[ b + 2 ] - places[ a + 2 ] ) * leg * FPS / 2;

}

/** The ground of a take that goes up and down, from where its feet stand: per frame (legs) the ground
 * under the root, and the ground each foot (the left, the right) stands on or is on its way to. */
function floors( places, count, leg ) {

	const out = new Float64Array( count * 3 ), under = new Float64Array( count );
	[ J.leftToes, J.rightToes ].forEach( ( j, side ) => {

		const y = ( f ) => places[ ( f * COUNT + j ) * 3 + 1 ] - TOE / leg;
		// where it stands for a fifth of a second and more, and how high
		const stood = [];
		for ( let f = 0; f < count; f ++ ) {

			const from = f, heights = [];
			while ( f < count && toeSpeed( places, count, leg, j, f ) < 0.3 ) heights.push( y( f ++ ) );
			if ( f - from >= FPS / 5 ) stood.push( [ from, f - 1, heights.sort( ( a, b ) => a - b )[ heights.length >> 1 ] ] );

		}
		if ( ! stood.length ) throw new Error( 'a foot of a take over uneven ground never stands' );
		for ( let f = 0, i = - 1; f < count; f ++ ) {

			while ( i + 1 < stood.length && stood[ i + 1 ][ 0 ] <= f ) i ++;
			const was = stood[ Math.max( i, 0 ) ], next = stood[ Math.min( i + 1, stood.length - 1 ) ];
			const t = f <= was[ 1 ] || next === was ? 0 : ( f - was[ 1 ] ) / ( next[ 0 ] - was[ 1 ] ), s = t * t * ( 3 - 2 * t );
			out[ f * 3 + 1 + side ] = was[ 2 ] + ( next[ 2 ] - was[ 2 ] ) * s;

		}

	} );
	for ( let f = 0; f < count; f ++ ) under[ f ] = ( out[ f * 3 + 1 ] + out[ f * 3 + 2 ] ) / 2;
	lowPass( under, 1, count, 1, FPS );
	for ( let f = 0; f < count; f ++ ) out[ f * 3 ] = under[ f ];
	return out;

}

/** Per frame, a bit for each foot that is planted (1 the left, 2 the right): its toes low over the
 * ground there and hardly moving; a gap or a touch of a frame or two is none. */
function contacts( places, floor, count, leg ) {

	const out = new Uint8Array( count );
	[ J.leftToes, J.rightToes ].forEach( ( j, side ) => {

		const on = new Uint8Array( count );
		for ( let f = 0; f < count; f ++ ) on[ f ] = toeSpeed( places, count, leg, j, f ) < 0.4 && ( places[ ( f * COUNT + j ) * 3 + 1 ] - floor[ f * 3 + 1 + side ] ) * leg < TOE + 0.045 ? 1 : 0;
		for ( const value of [ 1, 0 ] ) {

			for ( let f = 0; f < count; ) {

				let e = f;
				while ( e < count && on[ e ] === on[ f ] ) e ++;
				if ( on[ f ] !== value && e - f <= 3 && f > 0 && e < count ) on.fill( value, f, e );
				f = e;

			}

		}
		for ( let f = 0; f < count; f ++ ) if ( on[ f ] ) out[ f ] |= 1 << side;

	} );
	return out;

}
