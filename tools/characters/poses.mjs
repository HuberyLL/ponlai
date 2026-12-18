// Reads the poses of a motion-capture take and finds where to cut it: the frames where two poses are nearest.
//
// A module of the clips' build (tools/characters/README.md, The cuts): build-motions.mjs searches
// each clip's take with it before cutting, so a loop's two ends and the frames where one clip
// hands over to the next are chosen by a measure, not by eye. The take is a BVH of CMU's
// MotionBuilder-friendly release (Y up, frame 0 a T pose), read as cut.py reads it.
//
// The measure is the one the game's blends use (packages/game/view/Blend.ts): a pose is each
// bone's turn under its parent on the islanders' rig, and the body's place on the ground, and two
// poses are as far apart as the seconds a blend needs to pass from one to the other without
// turning a bone faster than people ordinarily do (`need`, the blend's length before Blend.ts
// clamps it). A bone of the rig takes the take's turn since its T pose (tools/characters/blender/
// retarget.py), so its turn from one pose to another is the take's, between its mapped bone and
// that bone's mapped parent, whatever the T pose: poses of different takes compare as the clips
// will. The turns of the bones turned in the world (the body, and the feet, which the rig hangs
// under its root) and the body's place are read in the clip's own frame: held where its `origin`
// frame stands and turned to face +Z there, as cut.py places a cut.
// Two moments are compared over a window, as motion graphs do (Kovar, Gleicher and Pighin, "Motion
// Graphs", SIGGRAPH 2002, compare 1/3 s windows of point clouds; Lee et al., "Interactive Control of
// Avatars Animated with Human Motion Data", SIGGRAPH 2002, joint angles with their velocities): the
// mean of the frames' distances over WINDOW seconds around each, sampled at 30 frames a second, so
// two moments match in their motion as well as in their pose.
//
// What the check (tools/island/verify-motions.mjs) flags at a clip's ends is read here from the
// take too: a gesture that stands out in a loop (`standout`), a bone turning faster at a clip's
// start or end than in the rest of it (`seams`), the body's speed at an end (`speedAt`). The check
// reads our figure after the retarget, whose feet and floor steps move the legs a little more, so
// these steer the search and the check stays the judge.
//
// Usage (a module):
//   import { readTake, originAt, nearest, handover, loop, standout, seams, speedAt } from './poses.mjs';
import { readFileSync } from 'node:fs';
import { DRIFT, STEEPEST, TURNING, groupOf } from '../../packages/game/view/Blend.ts';

/** seconds: the window two moments are compared over (Kovar et al.'s 1/3 s) */
export const WINDOW = 1 / 3;
/** the clips' frame rate: poses are compared at it */
export const RATE = 30;

// our bone <- the take's joint, and our bone's parent in the rig (null: its turn is the world's,
// Body under the rig's root and the feet, which are IK targets under it); retarget.py `MAP`
const MAP = { Body: [ 'Hips', null ], Abdomen: [ 'LowerBack', 'Body' ], Torso: [ 'Spine', 'Abdomen' ], Chest: [ 'Spine1', 'Torso' ], Neck: [ 'Neck', 'Chest' ], Head: [ 'Head', 'Neck' ] };
for ( const [ s, side ] of [ [ 'L', 'Left' ], [ 'R', 'Right' ] ] ) {

	Object.assign( MAP, {
		[ `Shoulder.${ s }` ]: [ `${ side }Shoulder`, 'Chest' ], [ `UpperArm.${ s }` ]: [ `${ side }Arm`, `Shoulder.${ s }` ],
		[ `LowerArm.${ s }` ]: [ `${ side }ForeArm`, `UpperArm.${ s }` ], [ `Wrist.${ s }` ]: [ `${ side }Hand`, `LowerArm.${ s }` ],
		[ `UpperLeg.${ s }` ]: [ `${ side }UpLeg`, 'Body' ], [ `LowerLeg.${ s }` ]: [ `${ side }Leg`, `UpperLeg.${ s }` ], [ `Foot.${ s }` ]: [ `${ side }Foot`, null ],
	} );

}
export const BONES = Object.keys( MAP );
const NB = BONES.length;
// the bones whose turn is the world's, not under a parent's
const WORLD = BONES.map( ( b ) => ! MAP[ b ][ 1 ] );

// 3x3 matrices as arrays of 9, row-major
const mul = ( a, b ) => {

	const o = new Array( 9 );
	for ( let i = 0; i < 3; i ++ ) for ( let j = 0; j < 3; j ++ ) o[ i * 3 + j ] = a[ i * 3 ] * b[ j ] + a[ i * 3 + 1 ] * b[ 3 + j ] + a[ i * 3 + 2 ] * b[ 6 + j ];
	return o;

};
const T = ( a ) => [ a[ 0 ], a[ 3 ], a[ 6 ], a[ 1 ], a[ 4 ], a[ 7 ], a[ 2 ], a[ 5 ], a[ 8 ] ];
const I3 = [ 1, 0, 0, 0, 1, 0, 0, 0, 1 ];
function rot( axis, deg ) {

	const r = deg * Math.PI / 180, c = Math.cos( r ), s = Math.sin( r );
	if ( axis === 'X' ) return [ 1, 0, 0, 0, c, - s, 0, s, c ];
	if ( axis === 'Y' ) return [ c, 0, s, 0, 1, 0, - s, 0, c ];
	return [ c, - s, 0, s, c, 0, 0, 0, 1 ];

}
const apply = ( m, v ) => [ m[ 0 ] * v[ 0 ] + m[ 1 ] * v[ 1 ] + m[ 2 ] * v[ 2 ], m[ 3 ] * v[ 0 ] + m[ 4 ] * v[ 1 ] + m[ 5 ] * v[ 2 ], m[ 6 ] * v[ 0 ] + m[ 7 ] * v[ 1 ] + m[ 8 ] * v[ 2 ] ];
// degrees between two rotations
const angle = ( a, b ) => {

	let t = 0;
	for ( let k = 0; k < 9; k ++ ) t += a[ k ] * b[ k ];
	return Math.acos( Math.min( Math.max( ( t - 1 ) / 2, - 1 ), 1 ) ) * 180 / Math.PI;

};

/** A take: its frame rate, its frames, and per frame each mapped bone's turn since the T pose
 * under its mapped parent, the hips' place on the ground (m) and the way they face (rad). */
export function readTake( file ) {

	const text = readFileSync( file, 'utf8' );
	const [ head, motion ] = text.split( 'MOTION' );
	const lines = motion.trim().split( '\n' );
	const dt = parseFloat( lines[ 1 ].split( ':' )[ 1 ] );
	const data = lines.slice( 2 ).map( ( l ) => l.trim().split( /\s+/ ).map( Number ) );
	const joints = [], stack = [];
	let cur = null;
	for ( const m of head.matchAll( /(ROOT|JOINT)\s+(\S+)|End Site|OFFSET\s+(\S+)\s+(\S+)\s+(\S+)|CHANNELS\s+\d+\s+([^\n]+)|\{|\}/g ) ) {

		if ( m[ 1 ] ) {

			cur = { name: m[ 2 ], parent: stack.at( - 1 ) ?? null };
			joints.push( cur );

		} else if ( m[ 0 ] === 'End Site' ) cur = { name: null, parent: stack.at( - 1 ) };
		else if ( m[ 3 ] ) cur.offset = [ + m[ 3 ], + m[ 4 ], + m[ 5 ] ];
		else if ( m[ 6 ] ) cur.channels = m[ 6 ].trim().split( /\s+/ );
		else if ( m[ 0 ] === '{' ) stack.push( cur );
		else if ( m[ 0 ] === '}' ) stack.pop();

	}
	let col = 0;
	for ( const j of joints ) {

		j.col = col;
		col += j.channels.length;

	}
	const by = Object.fromEntries( joints.map( ( j ) => [ j.name, j ] ) );
	const length = ( j ) => Math.hypot( ...j.offset );
	// metres per unit: the hip-to-ankle length taken as 0.87 m, as cut.py takes it
	const unit = 0.87 / ( length( by.LeftLeg ) + length( by.LeftFoot ) );
	const n = data.length;
	const world = ( row ) => {

		const R = {};
		for ( const j of joints ) {

			let m = j.parent ? R[ j.parent.name ] : I3;
			j.channels.forEach( ( ch, k ) => {

				if ( ch.endsWith( 'rotation' ) ) m = mul( m, rot( ch[ 0 ], row[ j.col + k ] ) );

			} );
			R[ j.name ] = m;

		}
		return R;

	};
	// each bone's turn since the T pose under its parent's: P0 P^T B B0^T (P, B the world turns of
	// the parent's joint and the bone's, 0 the T pose)
	const rest = world( data[ 0 ] );
	const turns = new Array( n );
	const place = new Float64Array( n * 2 ), facing = new Float64Array( n );
	for ( let f = 0; f < n; f ++ ) {

		const R = world( data[ f ] );
		const own = {};
		for ( const b of BONES ) own[ b ] = mul( R[ MAP[ b ][ 0 ] ], T( rest[ MAP[ b ][ 0 ] ] ) );
		turns[ f ] = BONES.map( ( b ) => MAP[ b ][ 1 ] ? mul( T( own[ MAP[ b ][ 1 ] ] ), own[ b ] ) : own[ b ] );
		place[ f * 2 ] = data[ f ][ 0 ] * unit;
		place[ f * 2 + 1 ] = data[ f ][ 2 ] * unit;
		// the way the hips face, as cut.py reads it: the root's turn applied to +Z
		const hips = by.Hips;
		let m = I3;
		hips.channels.forEach( ( ch, k ) => {

			if ( ch.endsWith( 'rotation' ) ) m = mul( m, rot( ch[ 0 ], data[ f ][ hips.col + k ] ) );

		} );
		const z = apply( m, [ 0, 0, 1 ] );
		facing[ f ] = Math.atan2( z[ 0 ], z[ 2 ] );

	}
	return { file, fps: Math.round( 1 / dt ), frames: n, unit, turns, place, facing, data, joints, by, world };

}

/** Where a clip stands: the take's frame whose hips' place and facing it is held at, the turn
 * (rad) it is turned by beyond that facing, and the place (m) that frame's hips are put at. */
export const originAt = ( frame, turn = 0, shift = [ 0, 0 ] ) => ( { frame, turn, shift } );

/** A pose of a take at frame f, in the frame of a clip that stands at `o` (originAt): each bone's
 * turn and the body's place on the ground. */
function pose( take, f, o ) {

	const h = take.facing[ o.frame ] + o.turn, c = Math.cos( h ), s = Math.sin( h );
	const dx = take.place[ f * 2 ] - take.place[ o.frame * 2 ], dz = take.place[ f * 2 + 1 ] - take.place[ o.frame * 2 + 1 ];
	// the bones turned in the world (the body, the feet under the root) turn with the clip's facing
	const y = rot( 'Y', - h * 180 / Math.PI );
	const turns = take.turns[ f ].map( ( t, k ) => WORLD[ k ] ? mul( y, t ) : t );
	return { turns, place: [ dx * c - dz * s + o.shift[ 0 ], dx * s + dz * c + o.shift[ 1 ] ] };

}

/** The place (m) and facing (rad, from +Z) of a clip's body at frame f, in its frame. */
export function placeOf( take, f, o ) {

	return { place: pose( take, f, o ).place, facing: take.facing[ f ] - take.facing[ o.frame ] - o.turn };

}

/** Seconds a blend needs between two poses (Blend.ts `blendTime` before its clamp), and the bone
 * (or `place`) that needs it. */
function need( a, b ) {

	let most = STEEPEST * Math.hypot( a.place[ 0 ] - b.place[ 0 ], a.place[ 1 ] - b.place[ 1 ] ) / DRIFT, by = 'place';
	for ( let k = 0; k < NB; k ++ ) {

		const s = STEEPEST * angle( a.turns[ k ], b.turns[ k ] ) / TURNING[ groupOf( BONES[ k ] ) ];
		if ( s > most ) {

			most = s;
			by = BONES[ k ];

		}

	}
	return { seconds: most, by };

}

const clampFrame = ( take, f ) => Math.min( Math.max( f, 1 ), take.frames - 1 );

/** How far apart two moments are, each { take, frame, origin } (a clip's frame and where the clip
 * stands): the mean, over WINDOW seconds around them, of the seconds a blend needs between their
 * poses (`seconds`), the bone that needs most where it is most, and the seconds between the two
 * frames' own poses (`at`). */
export function distance( a, b, window = WINDOW ) {

	const sa = a.take.fps / RATE, sb = b.take.fps / RATE;
	const half = Math.round( window * RATE / 2 );
	let sum = 0, worst = { seconds: - 1 };
	for ( let k = - half; k <= half; k ++ ) {

		const d = need( pose( a.take, clampFrame( a.take, a.frame + k * sa ), a.origin ), pose( b.take, clampFrame( b.take, b.frame + k * sb ), b.origin ) );
		sum += d.seconds;
		if ( d.seconds > worst.seconds ) worst = d;

	}
	return { seconds: sum / ( 2 * half + 1 ), by: worst.by, at: need( pose( a.take, a.frame, a.origin ), pose( b.take, b.frame, b.origin ) ).seconds };

}

// the frames of a window [ lo, hi ] at the clips' rate: the take's frames on its own 30-a-second
// grid (frame 0 its first), so every choice is one of the frames a cut samples
const grid = ( take, [ lo, hi ] ) => {

	const step = take.fps / RATE, out = [];
	for ( let f = Math.ceil( lo / step ) * step; f <= hi; f += step ) out.push( f );
	return out;

};

/** The frame of a take in the window [ lo, hi ] whose moment is nearest another's (`toOf( f )`, a
 * moment as `distance` takes it, which may depend on the frame chosen: a clip placed where this one
 * ends); `originOf( f )` is where the clip stands if it starts or ends at f. Of the frames, those
 * that miss the fewest of what a clip's end must meet (`misses( f )`, a count) are taken first. */
export function nearest( take, window, toOf, originOf, misses = () => 0 ) {

	let best = null;
	for ( const f of grid( take, window ) ) {

		const miss = misses( f );
		if ( best && miss > best.miss ) continue;
		const d = distance( { take, frame: f, origin: originOf( f ) }, toOf( f ) );
		if ( ! best || miss < best.miss || d.seconds < best.seconds ) best = { frame: f, miss, ...d };

	}
	return best;

}

/** A clip's last frame in one window and the next clip's first in another, chosen together where
 * the one runs most nearly into the other: `a` and `b` give each its take, window and where it
 * stands (`a.originOf( last )`, `b.originOf( first, last )`: a clip may be placed where the one
 * before it ends); the pairs that miss the fewest of what the ends must meet (`misses( last,
 * first )`) first. */
export function handover( a, b, misses = () => 0 ) {

	let best = null;
	for ( const fa of grid( a.take, a.window ) ) for ( const fb of grid( b.take, b.window ) ) {

		const miss = misses( fa, fb );
		if ( best && miss > best.miss ) continue;
		const d = distance( { take: a.take, frame: fa, origin: a.originOf( fa ) }, { take: b.take, frame: fb, origin: b.originOf( fb, fa ) } );
		if ( ! best || miss < best.miss || d.seconds < best.seconds ) best = { last: fa, first: fb, miss, ...d };

	}
	return best;

}

/** The body's speed along the ground (m/s) at a frame of a take, over the clips' frame before it
 * (`side` -1: a clip's last frame), after it (+1: a first frame) or both (0), as the check reads a
 * clip's ends. */
export function speedAt( take, f, side = 0 ) {

	const step = take.fps / RATE, a = clampFrame( take, side > 0 ? f : f - step ), b = clampFrame( take, side < 0 ? f : f + step );
	return Math.hypot( take.place[ b * 2 ] - take.place[ a * 2 ], take.place[ b * 2 + 1 ] - take.place[ a * 2 + 1 ] ) * take.fps / ( b - a );

}

// degrees a second a 0.5 s stretch of a loop may turn a bone faster than the rest of the loop does:
// the 99th percentile of how much a 0.5 s stretch of the raw captures (not gait) turns quicker
// than the 4 s around it, by group of bones (tools/island/verify-motions.mjs SEAM_EXCESS, the same
// measurement: the check holds a loop's seam to it, the search every stretch of a loop)
export const STANDOUT = { pelvis: 38.5, trunk: 41.7, neck: 69.1, head: 105, upperArm: 143, foreArm: 62.3, hand: 456, thigh: 175, shin: 71.4, foot: 89.3 };
/** seconds: the stretch a gesture is looked for in */
export const GESTURE = 0.5;

/** Each mapped bone's turning rate (deg/s) between the frames of the take's 30-a-second grid, and
 * its quickest over each GESTURE-long stretch from each. */
function ratesOf( take ) {

	if ( take.rates ) return take.rates;
	const step = take.fps / RATE, n = Math.floor( ( take.frames - 1 ) / step ), w = Math.round( GESTURE * RATE );
	take.rates = BONES.map( ( _, k ) => {

		const r = Float64Array.from( { length: n }, ( _2, i ) => angle( take.turns[ i * step ][ k ], take.turns[ ( i + 1 ) * step ][ k ] ) * RATE );
		return { r, most: Float64Array.from( { length: n }, ( _2, i ) => Math.max( ...r.subarray( i, Math.min( i + w, n ) ) ) ) };

	} );
	return take.rates;

}

/** the groups of bones that do a loop of work's work: their gestures are the work, not standing out */
export const WORKING = new Set( [ 'upperArm', 'foreArm', 'hand' ] );

/** The gesture that stands out most in the take's frames a to b (a loop): for each bone (but those
 * of WORKING in a loop of `work`), how much a GESTURE-long stretch's quickest turn exceeds the
 * quickest anywhere else in the loop, over its group's STANDOUT (above 1: a gesture stands out, as
 * the check's seam rule would flag it there); with the bone, the stretch's time from a (s), its
 * rate and the rest's. */
export function standout( take, a, b, work = false ) {

	const step = take.fps / RATE, i0 = a / step, w = Math.round( GESTURE * RATE ), n = ( b - a ) / step;
	let worst = { share: - Infinity };
	if ( n <= w ) return worst;
	ratesOf( take ).forEach( ( { r, most }, k ) => {

		if ( work && WORKING.has( groupOf( BONES[ k ] ) ) ) return;
		// the quickest before each frame of the loop and from each on
		const pre = new Float64Array( n + 1 ), post = new Float64Array( n + 1 );
		for ( let i = 0; i < n; i ++ ) pre[ i + 1 ] = Math.max( pre[ i ], r[ i0 + i ] );
		for ( let i = n - 1; i >= 0; i -- ) post[ i ] = Math.max( post[ i + 1 ], r[ i0 + i ] );
		const limit = STANDOUT[ groupOf( BONES[ k ] ) ];
		for ( let s = 0; s + w <= n; s ++ ) {

			const rest = Math.max( pre[ s ], post[ s + w ] );
			const share = ( most[ i0 + s ] - rest ) / limit;
			if ( share > worst.share ) worst = { share, bone: BONES[ k ], time: s / RATE, rate: most[ i0 + s ], rest };

		}

	} );
	return worst;

}

/** How much a clip's first and last GESTURE seconds (the take's frames a to b) turn a bone faster
 * than the rest of it does, over its group's STANDOUT (above 1: the check's seam rule flags that
 * end; tools/island/verify-motions.mjs, seam), each with its bone; -Infinity where the clip has no
 * rest between its ends. */
export function seams( take, a, b ) {

	const step = take.fps / RATE, i0 = a / step, w = Math.round( GESTURE * RATE ), n = ( b - a ) / step;
	const out = { start: { share: - Infinity }, end: { share: - Infinity } };
	if ( n <= 2 * w ) return out;
	ratesOf( take ).forEach( ( { r }, k ) => {

		const limit = STANDOUT[ groupOf( BONES[ k ] ) ];
		const top = ( from, to ) => Math.max( ...r.subarray( i0 + from, i0 + to ) );
		const rest = top( w, n - w );
		for ( const [ end, most ] of [ [ 'start', top( 0, w ) ], [ 'end', top( n - w, n ) ] ] ) {

			const share = ( most - rest ) / limit;
			if ( share > out[ end ].share ) out[ end ] = { share, bone: BONES[ k ] };

		}

	} );
	return out;

}

/** A loop's two ends: a in the window `as`, b in `bs`, b - a at least `shortest` seconds and no
 * gesture between them reaching `calm` of what stands out (`standout`, of a loop of `work` if
 * `work`), where the moment after b runs on into a's most nearly (the loop plays b's frame as
 * a's); `originOf( a )` is where it stands. */
export function loop( take, as, bs, { shortest = 0, calm = 1, work = false }, originOf ) {

	let best = null, quiet = 0, all = 0;
	for ( const a of grid( take, as ) ) for ( const b of grid( take, bs ) ) {

		if ( ( b - a ) / take.fps < shortest ) continue;
		all ++;
		if ( standout( take, a, b, work ).share > calm ) continue;
		quiet ++;
		const o = originOf( a );
		const d = distance( { take, frame: a, origin: o }, { take, frame: b, origin: o } );
		if ( ! best || d.seconds < best.seconds ) best = { first: a, last: b, ...d };

	}
	return best && { ...best, calm: quiet, all };

}
