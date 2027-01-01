// Makes the strides an adept goes by on its feet (packages/adept/strides.data.ts) from a person's captured ones.
//
// A captured walk has two things in it: how a body with a weight gets from one foot onto the other, which is what no hand draws, and how the performer
// happens to hold himself, which is nobody else's. This takes them apart. The movement is the captured one, at its own time; the middle it goes on about
// is the adept's bearing, as it is told below (PEOPLE), and so is how much of it is seen.
//
// How fast he goes comes first, and how long his steps are: a grown man's pace. The time of a stride follows from both, and his feet from that: what of a foot is
// on the ground goes back under him exactly as fast as he goes on.
//
// In this order:
// 1. the take, which is a loop already, as turns since the T pose; one stride of it, with what trembles taken off (`hz`);
// 2. both sides made alike, each moment the mean of itself and of its mirror image half a stride on (`evened`);
// 3. its mean trunk, its arms and its feet put where the bearing has them, and so much of its turning, nodding and rocking kept (`borne`);
// 4. its feet held where they stand (`planted`), and its legs brought to them;
// 5. told as a stance (packages/adept/Stance.ts), KEYS of them a stride, with when each foot stands.
//
// Run it after a change to a bearing here or to what a stance is made of, then look at it moving on `adept.html`.
//
// Usage:
//   node tools/adept/make-strides.mjs
//
// Options: none.
//
// Input: the takes of the Microsoft Rocketbox library (MIT; CREDITS.md) in artifacts/motion-takes/rocketbox, brought there as tools/motion/README.md says.
// Output: packages/adept/strides.data.ts, and a line for each loop on stdout: its pace, its time and how far a standing foot slides (m/s).
//
// GPU lock and browser: neither. Cost: under a minute, CPU only.
//
// Exit codes: 0 written; 2 a take or the people are missing.
import '../kit/help.mjs';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { BVHLoader } from 'three/examples/jsm/loaders/BVHLoader.js';
import { COUNT, J, PARENT } from '../../packages/motion/Skeleton.ts';
import { openFigures } from '../motion/figures.mjs';

const ROOT = resolve( import.meta.dirname, '../..' ), TAKES = resolve( ROOT, 'artifacts/motion-takes/rocketbox' ), OUT = resolve( ROOT, 'packages/adept/strides.data.ts' );
/** how many moments of a stride are kept, and of how one stands */
const KEYS = 40, STILL_KEYS = 16;

// ---- how they bear themselves

/** In the mean (degrees):
 * - `trunk`: how far the hips, the spine and the chest are pitched ahead (where the head is, is Adept.ts's to say);
 * - `shoulders`: how far they are drawn back and down;
 * - `arms`: how far ahead (behind: -) and off his sides the upper arms hang, how bent the elbows are, and how much of the captured swing they keep; or, as a runner's, `pumps`: how far
 *   the upper arm goes from end to end and how much more the elbow is bent ahead than behind, and `inward`, how far in before him the forearm points;
 * - `feet`: how far apart they are set down (from ankle to ankle, legs), how far they point outward, and how much they keep of their own way to the sides as they swing;
 * - `turns`: how much the hips and the shoulders keep of their captured turning against each other, `nods` of their nodding, `rocks` of their rocking from side to side;
 * - `goes`: how fast he goes (m/s), how long a step is (m), how much lower his hips are for it (legs), and how far his body rises with his steps and runs ahead of an even pace, from
 *   end to end (m).
 * A man is upright, his chest open, his shoulders back and low. A woman's steps are shorter and closer to one line, her arms nearer and quieter, and she leans less. */
const PEOPLE = {
	MAN_STRIDES: { figure: 'p10', stands: {
		take: 'm_idle_breathe_01', hz: 6, trunk: [ 0, - 1, - 5 ], shoulders: [ 3, 3 ], arms: { ahead: - 3, out: 9, elbow: 16, swing: 1 }, feet: { apart: 0.26, out: 11, wander: 1 }, turns: [ 1, 1 ], nods: 1, goes: null,
	}, walk: {
		take: 'm_walk_neutral', hz: 6, trunk: [ 1, 0, - 4 ], shoulders: [ 3, 3 ], arms: { ahead: - 5, out: 9, elbow: 18, swing: 0.5 }, feet: { apart: 0.225, out: 8, wander: 0.35 }, turns: [ 0.7, 0.6 ], nods: 0.4, goes: { speed: 1.55, step: 0.9, lower: - 0.004, rides: [ 0.05, 0.006 ] },
	}, run: {
		take: 'm_run_fast_02', hz: 7, trunk: [ 8, 9, 7 ], shoulders: [ 3, 3 ], arms: { ahead: - 20, out: 17, elbow: 95, swing: 0, inward: 2, pumps: [ 42, 8 ] }, feet: { apart: 0.165, out: 5, wander: 0.5 }, turns: [ 0.6, 0.22 ], nods: 0.25, rocks: 0.35, goes: { speed: 4.8, step: 1.8, lower: 0.014, rides: [ 0.065, 0.006 ] },
	} },
	WOMAN_STRIDES: { figure: 'p03', stands: {
		take: 'f_idle_breathe_01', hz: 6, trunk: [ 0, - 1, - 4 ], shoulders: [ 2, 4 ], arms: { ahead: - 1, out: 8, elbow: 20, swing: 1 }, feet: { apart: 0.19, out: 7, wander: 1 }, turns: [ 1, 1 ], nods: 1, goes: null,
	}, walk: {
		take: 'f_walk_neutral_01', hz: 6, trunk: [ 1, 0, - 4 ], shoulders: [ 2, 4 ], arms: { ahead: - 2, out: 8, elbow: 22, swing: 0.42 }, feet: { apart: 0.196, out: 4, wander: 0.35 }, turns: [ 0.55, 0.45 ], nods: 0.4, goes: { speed: 1.3, step: 0.72, lower: - 0.002, rides: [ 0.034, 0.006 ] },
	}, run: {
		take: 'f_run_neutral', hz: 6, trunk: [ 6, 7, 5 ], shoulders: [ 2, 4 ], arms: { ahead: - 12, out: 12, elbow: 64, swing: 0.36 }, feet: { apart: 0.14, out: 3, wander: 0.5 }, turns: [ 0.6, 0.2 ], nods: 0.25, goes: { speed: 3.6, step: 1.35, lower: 0.008, rides: [ 0.048, 0.006 ] },
	} },
};
/** how much of his rocking from side to side a person keeps, and of what a trunk's joints keep of how they lean to and fro, turn about the upright and lean to the sides beside what the
 * bearing says: that the hips and the shoulders turn against each other is what is alive in a walk, and that he rocks is what is not wanted. */
const ROCKS = 0.3, TRUNK = [ J.hips, J.spine, J.chest ], KEEPS = [ [ 1, 1, 1.6 ], [ 1, 1, 1 ], [ 1, 1, 1 ] ];

// ---- a take as a loop

/** Rocketbox's joints as the converter names them (tools/motion/convert/biped.py) */
const NAMES = { hips: 'Hips', spine: 'Spine', chest: 'Spine1', neck: 'Neck', head: 'Head' };
for ( const [ side, Side ] of [ [ 'left', 'Left' ], [ 'right', 'Right' ] ] ) for ( const [ ours, theirs ] of [ [ 'Shoulder', 'Shoulder' ], [ 'UpperArm', 'Arm' ], [ 'LowerArm', 'ForeArm' ], [ 'Hand', 'Hand' ], [ 'UpperLeg', 'UpLeg' ], [ 'LowerLeg', 'Leg' ], [ 'Foot', 'Foot' ], [ 'Toes', 'ToeBase' ] ] ) NAMES[ `${ side }${ ours }` ] = `${ Side }${ theirs }`;
/** the limbs that lie along x, or hang, at the T pose */
const LIMBS = [ [ 'left', 1 ], [ 'right', - 1 ] ].flatMap( ( [ s, x ] ) => [ [ `${ s }UpperArm`, `${ s }LowerArm`, x, 0 ], [ `${ s }LowerArm`, `${ s }Hand`, x, 0 ], [ `${ s }UpperLeg`, `${ s }LowerLeg`, 0, - 1 ], [ `${ s }LowerLeg`, `${ s }Foot`, 0, - 1 ] ] );
const SIDES = [ [ 'left', 1 ], [ 'right', - 1 ] ], RAD = Math.PI / 180, X = new THREE.Vector3( 1, 0, 0 ), Y = new THREE.Vector3( 0, 1, 0 ), Z = new THREE.Vector3( 0, 0, 1 );
/** a leg's two bones and how far a hip joint is from the middle (legs), and what an ankle is over the sole with them for the whole to be one */
const HALF = 0.125, THIGH = 0.471, SHIN = 0.455, LEG = 0.926;
const _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _n = new THREE.Quaternion(), _v = new THREE.Vector3(), _b = new THREE.Vector3();
const mean = ( all ) => all.reduce( ( a, b ) => a + b, 0 ) / all.length;

// A pose: each joint's turn since the T pose, the middle of the hips (legs), and where the neck is to the side of that (legs).
const newPose = () => ( { turns: new Float64Array( COUNT * 4 ), hips: new THREE.Vector3(), neck: 0 } );
const of = ( { turns }, joint ) => new THREE.Quaternion().fromArray( turns, joint * 4 );

function skeletonOf( model ) {

	model.updateMatrixWorld( true );
	const bones = Object.keys( J ).map( ( joint ) => model.getObjectByName( NAMES[ joint ] ) ), where = ( j ) => bones[ J[ j ] ].getWorldPosition( new THREE.Vector3() ), rests = bones.map( ( bone ) => bone.getWorldQuaternion( new THREE.Quaternion() ) );
	for ( const [ a, b, x, y ] of LIMBS ) {

		const turn = _q.setFromUnitVectors( where( b ).sub( where( a ) ).normalize(), _v.set( x, y, 0 ) );
		rests[ J[ a ] ].premultiply( turn );
		if ( a.endsWith( 'LowerArm' ) ) rests[ J[ b ] ].premultiply( turn );

	}
	const far = ( a, b ) => where( a ).distanceTo( where( b ) );
	return { bones, rests, leg: ( far( 'leftUpperLeg', 'leftLowerLeg' ) + far( 'leftLowerLeg', 'leftFoot' ) ) / LEG };

}

/** A take that is a loop, on the spot: how one stands, or one stride from when the left foot is farthest ahead. */
function loopOf( name, goes ) {

	const { skeleton, clip } = new BVHLoader().parse( readFileSync( resolve( TAKES, `${ name }.bvh` ), 'utf8' ) ), group = new THREE.Group(), model = new THREE.Group();
	model.add( group );
	group.add( skeleton.bones[ 0 ] );
	const { bones, rests, leg } = skeletonOf( model ), root = clip.tracks.find( ( t ) => t.name === `${ NAMES.hips }.position` ), { times, values } = root, count = times.length, rate = ( count - 1 ) / ( times[ count - 1 ] - times[ 0 ] );
	// (so that he goes along z)
	const a = Math.floor( count * 0.2 ) * 3, b = Math.floor( count * 0.8 ) * 3;
	if ( goes ) group.rotation.y = - Math.atan2( values[ b ] - values[ a ], values[ b + 2 ] - values[ a + 2 ] );
	const tracks = clip.tracks.filter( ( t ) => t.name.endsWith( '.quaternion' ) || t === root ).map( ( t ) => [ model.getObjectByName( t.name.split( '.' )[ 0 ] ), t ] );
	// (the first frame is the T pose)
	const all = Array.from( { length: count - 2 }, ( _, f ) => {

		for ( const [ bone, t ] of tracks ) if ( t === root ) bone.position.fromArray( t.values, ( f + 2 ) * 3 ); else bone.quaternion.fromArray( t.values, ( f + 2 ) * 4 );
		model.updateMatrixWorld( true );
		const p = newPose();
		bones.forEach( ( bone, j ) => bone.getWorldQuaternion( _q ).multiply( _r.copy( rests[ j ] ).invert() ).normalize().toArray( p.turns, j * 4 ) );
		bones[ J.leftUpperLeg ].getWorldPosition( p.hips ).add( bones[ J.rightUpperLeg ].getWorldPosition( _v ) ).multiplyScalar( 0.5 / leg );
		p.neck = bones[ J.neck ].getWorldPosition( _v ).x / leg - p.hips.x;
		return p;

	} );
	let from = 0, to = all.length - 1;
	if ( goes ) {

		const ahead = all.map( ( p ) => { const [ l, r ] = anklesOf( p ); return l.z - r.z; } ), near = Math.round( rate * 0.3 ), peaks = ahead.flatMap( ( x, i ) => i >= near && i < ahead.length - near && x === Math.max( ...ahead.slice( i - near, i + near + 1 ) ) ? [ i ] : [] );
		[ from, to ] = peaks;

	}
	const n = to - from, went = all[ to ].hips.clone().sub( all[ from ].hips ).setY( 0 ), poses = all.slice( from, to );
	poses.forEach( ( p, i ) => p.hips.addScaledVector( went, - i / n ) );
	const x = mean( poses.map( ( p ) => p.hips.x ) ), z = mean( poses.map( ( p ) => p.hips.z ) );
	for ( const p of poses ) p.hips.x -= x, p.hips.z -= z;
	return { poses, time: n / rate, far: Math.hypot( went.x, went.z ) };

}

/** The loop as one curve that closes on itself: what is quicker than `hz` taken off, and drawn out to 120 poses a second, so that nothing between two has a corner. */
function smoothed( { poses, time, far }, hz ) {

	const n = poses.length, many = Math.max( Math.round( time * 120 ), n ), top = Math.min( Math.floor( hz * 2.5 * time ), ( n - 1 ) >> 1 ), rows = poses.map( ( p ) => [ ...p.turns, ...p.hips, p.neck ] );
	rows.forEach( ( row, i ) => { if ( i ) for ( let j = 0; j < COUNT * 4; j += 4 ) if ( [ 0, 1, 2, 3 ].reduce( ( sum, k ) => sum + row[ j + k ] * rows[ i - 1 ][ j + k ], 0 ) < 0 ) for ( let k = 0; k < 4; k ++ ) row[ j + k ] *= - 1; } );
	const waves = Array.from( { length: top + 1 }, ( _, f ) => [ Math.cos, Math.sin ].map( ( wave ) => rows[ 0 ].map( ( _, c ) => rows.reduce( ( sum, row, i ) => sum + row[ c ] * wave( 2 * Math.PI * f * i / n ), 0 ) * ( f ? 2 : 1 ) / n ) ) );
	return { time, far, poses: Array.from( { length: many }, ( _, i ) => {

		const row = rows[ 0 ].map( ( _, c ) => waves.reduce( ( sum, [ cos, sin ], f ) => sum + ( cos[ c ] * Math.cos( 2 * Math.PI * f * i / many ) + sin[ c ] * Math.sin( 2 * Math.PI * f * i / many ) ) / ( 1 + ( f / time / hz ) ** 4 ), 0 ) ), p = newPose();
		for ( let j = 0; j < COUNT * 4; j += 4 ) _q.fromArray( row, j ).normalize().toArray( p.turns, j );
		p.hips.fromArray( row, COUNT * 4 );
		p.neck = row[ COUNT * 4 + 3 ];
		return p;

	} ) };

}

/** With the lowest that the balls of its feet come where a standing person's are. */
function grounded( loop ) {

	const low = Math.min( ...loop.poses.flatMap( ( p ) => anklesOf( p ).map( ( at, i ) => at.y + _v.set( 0, - 0.054, 0.184 ).applyQuaternion( of( p, i ? J.rightFoot : J.leftFoot ) ).y ) ) );
	for ( const p of loop.poses ) p.hips.y -= low - 0.02;
	return loop;

}

/** With both sides alike. */
function evened( loop ) {

	const { poses } = loop, n = poses.length, half = Math.round( n / 2 ), other = ( name ) => J[ name.startsWith( 'left' ) ? name.replace( 'left', 'right' ) : name.replace( 'right', 'left' ) ];
	return { ...loop, poses: poses.map( ( p, i ) => {

		const q = poses[ ( i + half ) % n ], out = newPose();
		out.hips.copy( p.hips ).add( _v.set( - q.hips.x, q.hips.y, q.hips.z ) ).multiplyScalar( 0.5 );
		out.neck = ( p.neck - q.neck ) / 2;
		for ( const [ name, j ] of Object.entries( J ) ) { const m = other( name ) * 4; _q.fromArray( p.turns, j * 4 ).slerp( _r.set( q.turns[ m ], - q.turns[ m + 1 ], - q.turns[ m + 2 ], q.turns[ m + 3 ] ), 0.5 ).toArray( out.turns, j * 4 ); }
		return out;

	} ) };

}

// ---- the legs

/** Where a pose's ankles are (legs). */
function anklesOf( p ) {

	return SIDES.map( ( [ s, w ] ) => _v.set( w * HALF, 0, 0 ).applyQuaternion( of( p, J.hips ) ).clone().add( p.hips ).add( _v.set( 0, - THIGH, 0 ).applyQuaternion( of( p, J[ `${ s }UpperLeg` ] ) ) ).add( _v.set( 0, - SHIN, 0 ).applyQuaternion( of( p, J[ `${ s }LowerLeg` ] ) ) ) );

}

/** A pose's legs from where its hips are to these ankles, each knee to the side it was bent to. */
function reach( p, ankles ) {

	SIDES.forEach( ( [ s, w ], i ) => {

		const thigh = of( p, J[ `${ s }UpperLeg` ] ), shin = of( p, J[ `${ s }LowerLeg` ] ), to = ankles[ i ].clone().sub( _v.set( w * HALF, 0, 0 ).applyQuaternion( of( p, J.hips ) ).add( p.hips ) );
		const down = new THREE.Vector3( 0, - 1, 0 ).applyQuaternion( thigh ), fore = new THREE.Vector3( 0, - 1, 0 ).applyQuaternion( shin ), axis = down.clone().cross( fore ), hinge = X.clone().applyQuaternion( thigh );
		// (a leg nearly straight does not say which way it is bent: the thigh's own hinge does, the more the straighter it is; and no knee is bent backwards)
		axis.addScaledVector( hinge, 0.12 - Math.min( axis.dot( hinge ), 0 ) ).addScaledVector( down, - axis.dot( down ) ).normalize();
		// (how far short of straight it is, eased to nothing where the ankle is at its full reach: a knee that is stretched to the last goes there infinitely fast)
		const short = ( ( THIGH + SHIN ) ** 2 - to.lengthSq() ) / ( 2 * THIGH * SHIN ), bent = down.clone().applyAxisAngle( axis, Math.acos( Math.max( 1 - ( short + Math.hypot( short, 0.012 ) ) / 2, - 1 ) ) );
		shin.premultiply( _n.setFromUnitVectors( fore, bent ) );
		_n.setFromUnitVectors( down.multiplyScalar( THIGH ).addScaledVector( bent, SHIN ).normalize(), to.normalize() );
		thigh.premultiply( _n ).toArray( p.turns, J[ `${ s }UpperLeg` ] * 4 );
		shin.premultiply( _n ).toArray( p.turns, J[ `${ s }LowerLeg` ] * 4 );

	} );

}

/** a sole's heel and ball from the ankle, and the tip of its toes (legs); how near the ground a foot is that stands, how high one that swings goes over it, and how long a leg is at the most */
const SOLE = [ new THREE.Vector3( 0, - 0.054, - 0.05 ), new THREE.Vector3( 0, - 0.054, 0.135 ) ], TIP = new THREE.Vector3( 0, - 0.05, 0.2 ), LOW = 0.014, CLEARS = 0.032, LONGEST = 0.996;
const smoothest = ( u ) => u * u * u * ( u * ( u * 6 - 15 ) + 10 );

/** With each foot held where it stands: what of it is on the ground (the heel, the ball, or both) goes back under him exactly as fast as he goes on, and at the ground's
 * height. What that takes is added by and by, and is given up again while the foot is in the air. Tells when each foot stands, too (`stands`: from and to, in poses). */
function planted( loop ) {

	const { poses } = loop, n = poses.length, on = loop.far / n, was = poses.map( anklesOf ), ankles = poses.map( anklesOf ), wrap = ( i ) => ( i % n + n ) % n, FEET = [ J.leftFoot, J.rightFoot ];
	const soles = FEET.map( ( foot, k ) => poses.map( ( p, i ) => SOLE.map( ( v ) => v.clone().applyQuaternion( of( p, foot ) ).add( was[ i ][ k ] ) ) ) ), grounds = soles.map( ( all ) => Math.min( ...all.flat().map( ( v ) => v.y ) ) ), floor = Math.min( ...grounds );
	const stands = FEET.map( ( foot, k ) => {

		const ground = grounds[ k ];
		// how the part of the sole that is on the ground goes over it from this pose to the next, how high it is, and whether it stands
		const steps = soles[ k ].map( ( here, i ) => {

			const next = soles[ k ][ wrap( i + 1 ) ], w = here.map( ( v ) => Math.exp( - ( v.y - ground ) / 0.006 ) ), all = Math.max( w[ 0 ] + w[ 1 ], 1e-12 ), low = Math.min( here[ 0 ].y, here[ 1 ].y );
			const [ x, z ] = [ 'x', 'z' ].map( ( a ) => ( ( next[ 0 ][ a ] - here[ 0 ][ a ] ) * w[ 0 ] + ( next[ 1 ][ a ] - here[ 1 ][ a ] ) * w[ 1 ] ) / all );
			return { x, z: z + on * ( w[ 0 ] + w[ 1 ] ) / all, y: floor - low, stands: low < ground + LOW && Math.hypot( x, z + on ) < on * 0.4 };

		} );
		// the time it stands, from when to when (a break of a pose or two is none)
		const first = steps.findIndex( ( s, i ) => ! s.stands && ! steps[ wrap( i - 1 ) ].stands && ! steps[ wrap( i - 2 ) ].stands ), spans = [];
		for ( let i = first; i < first + n; i ++ ) if ( steps[ wrap( i ) ].stands ) { const last = spans.at( - 1 ); if ( last && i - last.to < 6 ) last.to = i; else spans.push( { from: i, to: i } ); }
		const span = spans.reduce( ( a, b ) => b.to - b.from > a.to - a.from ? b : a ), at = [], go = { x: 0, z: 0 };
		for ( let i = span.from; i <= span.to; i ++ ) { const s = steps[ wrap( i ) ]; at.push( new THREE.Vector3( go.x, s.y, go.z ) ); go.x -= s.x; go.z -= s.z; }
		for ( const a of [ 'x', 'z' ] ) { const by = mean( at.map( ( v ) => v[ a ] ) ); for ( const v of at ) v[ a ] -= by; }
		at.forEach( ( v, i ) => ankles[ wrap( span.from + i ) ][ k ].add( v ) );
		// (through the air from how it left to how it is to come down; how fast it was being moved dies away at once, or it would carry the foot into the ground)
		const from = at.at( - 1 ), before = at.at( - 4 ), to = at[ 0 ], after = at[ 3 ], long = ( span.from - span.to + n * 2 ) % n || n;
		for ( let i = 1; i < long; i ++ ) {

			const u = i / long, left = long - i, pose = wrap( span.to + i ), ankle = ankles[ pose ][ k ], turn = of( poses[ pose ], foot );
			ankle.add( from ).addScaledVector( _v.copy( to ).sub( from ), smoothest( u ) ).addScaledVector( _v.copy( from ).sub( before ), i * Math.exp( - i / 4 ) / 3 ).addScaledVector( _v.copy( after ).sub( to ), - left * Math.exp( - left / 4 ) / 3 );
			// (and it goes over the ground clear of it)
			const edge = Math.min( Math.min( i, left ) / long / 0.22, 1 ), lacks = floor + CLEARS * edge * edge * ( 3 - 2 * edge ) - Math.min( ...[ ...SOLE, TIP ].map( ( v ) => _v.copy( v ).applyQuaternion( turn ).y + ankle.y ) );
			ankle.y += ( lacks + Math.hypot( lacks, 0.004 * edge ) ) / 2;

		}
		return [ span.from / n, span.to / n ];

	} );
	// (what is added comes and goes gently, over some hundredths of a second: a foot put right at a stroke jerks the whole leg)
	const WIDE = 5, bell = Array.from( { length: WIDE * 6 + 1 }, ( _, i ) => Math.exp( - ( ( ( i - WIDE * 3 ) / WIDE ) ** 2 ) / 2 ) ), all = bell.reduce( ( a, b ) => a + b, 0 ), added = [ 0, 1 ].map( ( k ) => ankles.map( ( a, i ) => a[ k ].clone().sub( was[ i ][ k ] ) ) );
	for ( const k of [ 0, 1 ] ) for ( let i = 0; i < n; i ++ ) { ankles[ i ][ k ].copy( was[ i ][ k ] ); bell.forEach( ( w, o ) => ankles[ i ][ k ].addScaledVector( added[ k ][ wrap( i + o - WIDE * 3 ) ], w / all ) ); }
	poses.forEach( ( p, i ) => {

		// (no leg is stretched to the last: where the foot would be further off it comes with the leg, its heel first)
		ankles[ i ].forEach( ( a, k ) => { const from = _b.set( k ? - HALF : HALF, 0, 0 ).applyQuaternion( of( p, J.hips ) ).add( p.hips ), d = a.distanceTo( from ) / ( THIGH + SHIN ), over = d - LONGEST; a.sub( from ).multiplyScalar( ( d - ( over + Math.hypot( over, 0.008 ) ) / 2 ) / d ).add( from ); } );
		reach( p, ankles[ i ] );

	} );
	return { ...loop, stands };

}

// ---- the bearing

/** The mean of turns that are all near one another. */
const middle = ( all ) => all.reduce( ( s, q ) => { const w = q.dot( all[ 0 ] ) < 0 ? - 1 : 1; return s.set( s.x + q.x * w, s.y + q.y * w, s.z + q.z * w, s.w + q.w * w ); }, new THREE.Quaternion( 0, 0, 0, 0 ) ).normalize();
/** A turn times so much, or each of the three things it is (about x, y and z) by its own. */
function part( q, x, y = x, z = x ) {

	const s = q.w < 0 ? - 1 : 1, half = Math.acos( Math.min( q.w * s, 1 ) ), by = half > 1e-6 ? 2 * half / Math.sin( half ) * s : 2 * s, v = new THREE.Vector3( q.x * by * x, q.y * by * y, q.z * by * z ), angle = v.length();
	return new THREE.Quaternion().setFromAxisAngle( angle > 1e-6 ? v.divideScalar( angle ) : Y, angle );

}

/** The loop as he bears himself. `leg`: his (m). */
function borne( captured, { trunk, shoulders: [ back, down ], arms: { ahead, out, elbow, swing, inward, pumps }, feet: { apart, out: points, wander }, turns, nods, rocks = 1, goes }, leg ) {

	const loop = goes ? evened( captured ) : captured, { poses } = loop, stride = goes ? goes.step * 2 / leg / loop.far : 1, keep = ROCKS * rocks;
	const means = TRUNK.map( ( j ) => middle( poses.map( ( p ) => of( p, j ) ) ) ), held = trunk.map( ( by ) => new THREE.Quaternion().setFromAxisAngle( X, by * RAD ) ), keeps = KEEPS.map( ( [ x, y, z ], k ) => [ x * nods, y * [ turns[ 0 ], ( turns[ 0 ] + turns[ 1 ] ) / 2, turns[ 1 ] ][ k ], z * keep ] );
	const arms = SIDES.map( ( [ s, w ] ) => {

		const [ clavicle, upper, lower, hand ] = [ 'Shoulder', 'UpperArm', 'LowerArm', 'Hand' ].map( ( n ) => J[ `${ s }${ n }` ] ), hangs = middle( poses.map( ( p ) => of( p, upper ) ) ), bends = middle( poses.map( ( p ) => of( p, upper ).invert().multiply( of( p, lower ) ) ) );
		// (the upper arm the shortest way to where it is to hang, and the elbow about the axis it is bent about)
		const way = new THREE.Vector3( w, 0, 0 ), to = new THREE.Vector3( w * Math.sin( out * RAD ), - Math.cos( out * RAD ) * Math.cos( ahead * RAD ), Math.cos( out * RAD ) * Math.sin( ahead * RAD ) ), low = way.clone().applyQuaternion( bends );
		const hung = new THREE.Quaternion().setFromUnitVectors( way.clone().applyQuaternion( hangs ), to ).multiply( hangs ), bent = new THREE.Quaternion().setFromAxisAngle( way.clone().cross( low ).normalize(), elbow * RAD - way.angleTo( low ) ).multiply( bends );
		// (how far ahead the captured arm is, moment by moment: from -0.5 to 0.5 about its middle)
		const sways = poses.map( ( p ) => { const v = way.clone().applyQuaternion( of( p, upper ) ); return Math.atan2( v.z, - v.y ); } ), most = Math.max( ...sways ), least = Math.min( ...sways ), beats = sways.map( ( v ) => ( v - ( most + least ) / 2 ) / ( most - least ) );
		return { w, beats, clavicle, upper, lower, hand, hangs, bends, hung, bent, back: new THREE.Quaternion().setFromAxisAngle( Y, w * back * RAD ).multiply( _q.setFromAxisAngle( Z, - w * down * RAD ) ) };

	} );
	// where each foot is set down to the side, and which way it points as it stands
	const ankles = poses.map( anklesOf ), feet = SIDES.map( ( [ s, w ], k ) => {

		const low = Math.min( ...ankles.map( ( a ) => a[ k ].y ) ), stand = poses.flatMap( ( _, i ) => ankles[ i ][ k ].y < low + 0.02 && Math.abs( ankles[ i ][ k ].z ) < 0.25 ? [ i ] : [] ), out = mean( stand.map( ( i ) => { const v = Z.clone().applyQuaternion( of( poses[ i ], J[ `${ s }Foot` ] ) ); return Math.atan2( v.x * w, v.z ); } ) );
		return { joints: [ 'UpperLeg', 'LowerLeg', 'Foot', 'Toes' ].map( ( n ) => J[ `${ s }${ n }` ] ), middle: mean( stand.map( ( i ) => ankles[ i ][ k ].x ) ), to: w * apart / 2, turn: new THREE.Quaternion().setFromAxisAngle( Y, w * ( points * RAD - out ) ) };

	} );
	const aside = mean( poses.map( ( p ) => p.hips.x + p.neck ) );
	// (how far his body goes up and down and to and fro with his steps: about where it is lowest, or his legs would be too short for it)
	const [ up, on ] = [ 'y', 'z' ].map( ( a, k ) => { const all = poses.map( ( p ) => p.hips[ a ] ), low = Math.min( ...all ), far = ( Math.max( ...all ) - low ) * leg, about = k ? mean( all ) : low, by = goes ? Math.min( goes.rides[ k ] / far, 1 ) : 1; return ( x ) => about + ( x - about ) * by; } );
	const done = { far: loop.far * stride, time: goes ? goes.step * 2 / goes.speed : loop.time, poses: poses.map( ( was, i ) => {

		const p = newPose(), puts = ( q, j ) => q.toArray( p.turns, j * 4 );
		p.turns.set( was.turns );
		TRUNK.forEach( ( j, k ) => puts( part( of( was, j ).multiply( _r.copy( means[ k ] ).invert() ), ...keeps[ k ] ).multiply( held[ k ] ), j ) );
		const chest = of( p, J.chest );
		for ( const a of arms ) {

			puts( chest.clone().multiply( a.back ).multiply( of( was, J.chest ).invert() ).multiply( of( was, a.clavicle ) ), a.clavicle );
			if ( pumps ) {

				// (the axis the elbow is bent about lies across him, so that the forearm goes ahead and the thumb is up)
				const beat = a.beats[ i ], tip = ( ahead + pumps[ 0 ] * beat ) * RAD, bend = ( elbow + pumps[ 1 ] * beat ) * RAD, hangs = new THREE.Vector3( a.w * Math.sin( out * RAD ), - Math.cos( out * RAD ) * Math.cos( tip ), Math.cos( out * RAD ) * Math.sin( tip ) ), hinge = new THREE.Vector3( a.w * Math.cos( inward * RAD ), 0, Math.sin( inward * RAD ) ).projectOnPlane( hangs ).normalize();
				const turned = ( v ) => { const x = v.clone().multiplyScalar( a.w ); return new THREE.Quaternion().setFromRotationMatrix( new THREE.Matrix4().makeBasis( x, hinge, x.clone().cross( hinge ) ) ); };
				const low = turned( hangs.clone().multiplyScalar( Math.cos( bend ) ).add( hangs.clone().multiplyScalar( a.w ).cross( hinge ).multiplyScalar( Math.sin( bend ) ) ) );
				puts( turned( hangs ), a.upper );
				puts( low, a.lower );
				puts( low, a.hand );
				continue;

			}
			const upper = part( of( was, a.upper ).multiply( _r.copy( a.hangs ).invert() ), swing ).multiply( a.hung ), lower = upper.clone().multiply( part( of( was, a.upper ).invert().multiply( of( was, a.lower ) ).multiply( _r.copy( a.bends ).invert() ), swing ).multiply( a.bent ) );
			puts( upper, a.upper );
			puts( lower, a.lower );
			puts( lower.clone().multiply( of( was, a.lower ).invert().multiply( of( was, a.hand ) ) ), a.hand );

		}
		p.hips.set( was.hips.x * keep, up( was.hips.y ) - ( goes?.lower ?? 0 ), on( was.hips.z ) );
		p.neck = keep * ( was.hips.x + was.neck - aside ) - p.hips.x;
		feet.forEach( ( { joints, middle, to, turn }, k ) => {

			ankles[ i ][ k ].x = to + ( ankles[ i ][ k ].x - middle ) * wander;
			ankles[ i ][ k ].z *= stride;
			for ( const j of joints ) puts( of( p, j ).premultiply( turn ), j );

		} );
		reach( p, ankles[ i ] );
		return p;

	} ) };
	return goes ? planted( done ) : done;

}

// ---- as a stance

const figures = existsSync( TAKES ) ? await openFigures() : null;
if ( ! figures ) {

	console.error( `make-strides: ${ TAKES } is missing (tools/motion/README.md, Where the takes come from)` );
	process.exit( 2 );

}
const { AT, FINGERS, LIMBS: ENDS, T, jointsOf, newJoints, newStance, stanceOf } = await import( '../../packages/adept/Stance.ts' ), { QUAT } = await import( '../../packages/motion/index.ts' );
/** what is turned of a stance that a stride says: not the neck and the head */
const TURNED = Object.entries( T ).filter( ( [ name ] ) => name !== 'neck' && name !== 'head' ).map( ( [ , t ] ) => t );

/** A pose as the stance of a figure, whose neck is as far to the side as the pose says and not where its own joints, which lie before or behind one another, would throw it as it turns. */
function stanceOfPose( p, { offsets, leg } ) {

	const turns = p.turns.slice(), all = { turns }, { x } = _v.fromArray( offsets, J.spine * 3 ).applyQuaternion( of( all, J.hips ) ), up = _v.fromArray( offsets, J.chest * 3 ).applyQuaternion( of( all, J.spine ) ).clone().add( _b.fromArray( offsets, J.neck * 3 ).applyQuaternion( of( all, J.chest ) ) );
	_n.setFromAxisAngle( Z, ( x + up.x - p.neck ) / up.y );
	for ( const j of [ J.spine, J.chest, ...Array.from( { length: 8 }, ( _, k ) => J.leftShoulder + k ) ] ) of( all, j ).premultiply( _n ).toArray( turns, j * 4 );
	const places = new Float64Array( COUNT * 3 );
	p.hips.toArray( places );
	for ( let j = 1; j < COUNT; j ++ ) _v.fromArray( offsets, j * 3 ).applyQuaternion( of( all, PARENT[ j ] ) ).add( _b.fromArray( places, PARENT[ j ] * 3 ) ).toArray( places, j * 3 );
	const stance = newStance();
	stanceOf( { turns, places: places.map( ( v ) => v * leg ), bends: new Float64Array( 200 ) }, { offsets, leg }, stance );
	return stance;

}

const rounded = ( v ) => Math.round( v * 1e4 ), all = [];
for ( const [ name, { figure, ...ways } ] of Object.entries( PEOPLE ) ) {

	const { body } = await figures.load( figure ), told = [];
	for ( const [ way, bearing ] of Object.entries( ways ) ) {

		const { goes } = bearing, loop = borne( grounded( smoothed( loopOf( bearing.take, goes !== null ), bearing.hz ) ), bearing, body.leg ), { poses, time } = loop, count = goes ? KEYS : STILL_KEYS, n = poses.length;
		const rows = Array.from( { length: count }, ( _, k ) => {

			// (between two poses, which are a hundredth of a second apart)
			const at = k / count * n, i = Math.floor( at ), [ a, b ] = [ poses[ i ], poses[ ( i + 1 ) % n ] ].map( ( p ) => stanceOfPose( p, body ) ), v = [ 0, 0, 0 ];
			const read = ( s ) => [ ...TURNED.flatMap( ( t ) => { QUAT.toVector( v, 0, s.turns, t * 4 ); return [ ...v ]; } ), ...s.numbers.subarray( AT, FINGERS ) ], [ x, y ] = [ read( a ), read( b ) ];
			return x.map( ( v, c ) => rounded( v + ( y[ c ] - v ) * ( at - i ) ) );

		} );
		told.push( `\t${ way }: { speed: ${ goes?.speed ?? 0 }, time: ${ +time.toFixed( 4 ) }, stands: ${ goes ? `[ ${ loop.stands.map( ( [ a, b ] ) => `[ ${ a.toFixed( 3 ) }, ${ b.toFixed( 3 ) } ]` ).join( ', ' ) } ]` : 'null' }, keys: [\n${ rows.map( ( row ) => `\t\t[ ${ row.join( ', ' ) } ],\n` ).join( '' ) }\t] },\n` );
		console.log( `make-strides: ${ name } ${ way }: ${ goes ? `${ goes.speed } m/s, ` : '' }${ time.toFixed( 2 ) } s${ goes ? `, a standing foot slides ${ slides( rows, loop, body ).toFixed( 2 ) } m/s at the most` : '' }` );

	}
	all.push( `export const ${ name }: Strides = {\n${ told.join( '' ) }};\n` );

}
writeFileSync( OUT, `// How an adept stands, walks and runs: a captured person's steps under an adept's bearing, as stances (Walk.ts says how they are read).
//
// Made by tools/adept/make-strides.mjs, which holds the bearing; change nothing here by hand. From the Microsoft Rocketbox Avatar Library, Copyright (c)
// Microsoft Corporation, MIT (LICENSES/MIT.txt).
import type { Strides } from './Walk.ts';

${ all.join( '\n' ) }` );
await figures.close();

/** How fast the ball or the heel of a foot goes over the ground while it stands, at the most, as the keys have it (m/s). */
function slides( rows, { stands, far, time }, body ) {

	const joints = newJoints(), stance = newStance(), at = ( k ) => {

		const row = rows[ ( k % KEYS + KEYS ) % KEYS ];
		TURNED.forEach( ( t, i ) => QUAT.fromVector( stance.turns, t * 4, row.slice( i * 3, i * 3 + 3 ).map( ( v ) => v / 1e4 ), 0 ) );
		stance.numbers.set( row.slice( TURNED.length * 3 ).map( ( v ) => v / 1e4 ), AT );
		jointsOf( stance, body, joints );
		return [ J.leftFoot, J.rightFoot ].map( ( j ) => SOLE.map( ( v ) => _v.copy( v ).applyQuaternion( _q.fromArray( joints.turns, j * 4 ) ).add( _b.fromArray( joints.places, j * 3 ) ).clone() ) );

	};
	let most = 0;
	stands.forEach( ( [ from, to ], k ) => {

		for ( let i = Math.ceil( from * KEYS ) + 1; i < to * KEYS - 1; i ++ ) {

			const [ a, b ] = [ at( i )[ k ], at( i + 1 )[ k ] ], on = a[ 0 ].y < a[ 1 ].y ? 0 : 1;
			most = Math.max( most, Math.hypot( b[ on ].x - a[ on ].x, b[ on ].z - a[ on ].z + far / KEYS ) * body.leg / ( time / KEYS ) );

		}

	} );
	return most;

}
