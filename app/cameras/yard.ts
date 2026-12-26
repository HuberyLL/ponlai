// The yard the camera is tried in: everything a camera has trouble with, in one place, as plain shapes.
//
// A slope and a hill, a rock with a bent tunnel and a hall in it, a house of two rooms under a roof, a
// narrow lane with a corner, a row of posts, steps up to a terrace, and a grove. It is made up by hand
// for this purpose, as a test track is, and nothing in the game stands on it.
//
// The shapes are distances ( `World` ), so the same list answers the camera, lets the figures walk and
// is what YardView.ts draws. It loads without three.js: tools/camera/verify-camera.mjs walks the camera
// through it in Node.js.
import { BUILT, GROUND, LEAVES, THIN, floorAt, type Vec3, type World } from '../../packages/camera/index.ts';

/** `size` is the whole extent (m), `turn` about the vertical (radians). */
export interface Box { kind: 'box'; at: Vec3; size: Vec3; turn: number; of: string }
/** Upright: `at` is its foot. */
export interface Post { kind: 'post'; at: Vec3; radius: number; height: number; of: string }
export interface Ball { kind: 'ball'; at: Vec3; radius: number; of: string }
export type Solid = Box | Post | Ball;

/** the ground's height over the sea away from its hills (m) */
export const LEVEL = 2;
/** how far the ground goes from the middle (m) */
export const REACH = 90;

const bump = ( x: number, z: number, cx: number, cz: number, radius: number, height: number ) => {

	const r = Math.hypot( x - cx, z - cz ) / radius;
	return r >= 1 ? 0 : height * ( 0.5 + 0.5 * Math.cos( Math.PI * r ) );

};
// the ground's slope is under this everywhere
const SLOPE = 0.75;

export const groundHeight = ( x: number, z: number ): number => LEVEL + bump( x, z, - 42, - 34, 34, 14 ) + bump( x, z, 48, 34, 26, 7 ) + bump( x, z, - 30, 40, 22, 4 )
	+ 0.12 * Math.sin( x * 0.31 ) * Math.cos( z * 0.27 );

// ---- the rock

const capsule = ( p: Vec3, a: Vec3, b: Vec3, radius: number ) => {

	const bx = b.x - a.x, by = b.y - a.y, bz = b.z - a.z, px = p.x - a.x, py = p.y - a.y, pz = p.z - a.z;
	const t = Math.min( Math.max( ( px * bx + py * by + pz * bz ) / ( bx * bx + by * by + bz * bz ), 0 ), 1 );
	return Math.hypot( px - bx * t, py - by * t, pz - bz * t ) - radius;

};
/** the rock's box, for whoever draws it */
export const ROCK = { low: { x: 22, y: LEVEL - 2, z: - 52 }, high: { x: 66, y: LEVEL + 16, z: - 16 } };
const MOUTH: Vec3 = { x: 44, y: LEVEL + 1.3, z: - 14 }, BEND: Vec3 = { x: 44, y: LEVEL + 1.3, z: - 33 }, BACK: Vec3 = { x: 20, y: LEVEL + 1.3, z: - 38 };

/** The rock's distance: a rough block with a tunnel of two ways and a hall where they meet. */
export function rock( p: Vec3 ): number {

	const rough = 0.5 * Math.sin( p.x * 0.7 + 1.3 * Math.sin( p.z * 0.4 ) ) * Math.sin( p.y * 0.9 + p.z * 0.6 );
	const dx = Math.abs( p.x - 44 ) - 13, dy = Math.abs( p.y - LEVEL - 3 ) - 6, dz = Math.abs( p.z + 34 ) - 9;
	const block = Math.hypot( Math.max( dx, 0 ), Math.max( dy, 0 ), Math.max( dz, 0 ) ) + Math.min( Math.max( dx, dy, dz ), 0 ) - 4;
	const hall = Math.hypot( p.x - BEND.x, ( p.y - LEVEL - 1.4 ) * 1.25, p.z - BEND.z ) / 1.25 - 4.2;
	const hollow = Math.min( capsule( p, MOUTH, BEND, 1.7 ), capsule( p, BEND, BACK, 1.7 ), hall );
	return Math.max( ( block + rough ) * 0.62, - hollow - rough * 0.12 );

}

// ---- what is built and what grows

function wall( out: Solid[], ax: number, az: number, bx: number, bz: number, { height = 3, thick = 0.3, foot = LEVEL - 0.3, of = 'wall', door }: { height?: number; thick?: number; foot?: number; of?: string; door?: { at: number; wide: number; low?: number; high: number } } = {} ): void {

	const length = Math.hypot( bx - ax, bz - az ), turn = Math.atan2( - ( bz - az ), bx - ax ), top = LEVEL + height;
	const part = ( from: number, to: number, low: number, high: number ) => {

		if ( to - from < 0.01 || high - low < 0.01 ) return;
		const m = ( from + to ) / 2 / length;
		out.push( { kind: 'box', at: { x: ax + ( bx - ax ) * m, y: ( low + high ) / 2, z: az + ( bz - az ) * m }, size: { x: to - from, y: high - low, z: thick }, turn, of } );

	};
	if ( ! door ) { part( 0, length, foot, top ); return; }
	part( 0, door.at, foot, top );
	part( door.at + door.wide, length, foot, top );
	part( door.at, door.at + door.wide, LEVEL + door.high, top );
	if ( door.low ) part( door.at, door.at + door.wide, foot, LEVEL + door.low );

}

const built: Solid[] = [], thin: Solid[] = [], leaves: Solid[] = [];
// the house: 11 by 8 m, its door to the south, a wall with a doorway between its two rooms
wall( built, 12, 18, 23, 18, { thick: 0.3, door: { at: 2.4, wide: 1.4, high: 2.3 } } );
wall( built, 12, 10, 23, 10, { door: { at: 6.5, wide: 2, low: 1, high: 2.2 } } );
wall( built, 12, 10, 12, 18 );
wall( built, 23, 10, 23, 18, { door: { at: 3, wide: 2, low: 1, high: 2.2 } } );
wall( built, 17.5, 10, 17.5, 18, { thick: 0.2, door: { at: 2, wide: 1.3, high: 2.2 } } );
built.push( { kind: 'box', at: { x: 17.5, y: LEVEL + 3.15, z: 14 }, size: { x: 12.2, y: 0.3, z: 9.2 }, turn: 0, of: 'roof' } );
// the lane, 2.2 m wide, with a corner
wall( built, - 26, 8, - 10, 8, { height: 3.6 } );
wall( built, - 23.5, 10.5, - 10, 10.5, { height: 3.6 } );
wall( built, - 26, 8, - 26, 24, { height: 3.6 } );
wall( built, - 23.5, 10.5, - 23.5, 24, { height: 3.6 } );
// the posts, and the beam over them
for ( let i = 0; i < 7; i ++ ) thin.push( { kind: 'post', at: { x: - 9 + i * 3, y: LEVEL - 0.3, z: - 10 }, radius: 0.28, height: 4.3, of: 'post' } );
built.push( { kind: 'box', at: { x: 0, y: LEVEL + 4.2, z: - 10 }, size: { x: 19, y: 0.4, z: 0.7 }, turn: 0, of: 'beam' } );
// the steps to the terrace
for ( let i = 0; i < 8; i ++ ) built.push( { kind: 'box', at: { x: - 6, y: LEVEL - 0.3 + 0.1 * ( i + 1 ), z: 26 + i * 0.4 }, size: { x: 5, y: 0.6 + 0.2 * i - 0.0, z: 0.4 }, turn: 0, of: 'step' } );
built.push( { kind: 'box', at: { x: - 6, y: LEVEL + 0.65, z: 33.2 }, size: { x: 12, y: 1.9, z: 8.4 }, turn: 0, of: 'terrace' } );
// the grove
for ( let i = 0; i < 22; i ++ ) {

	const a = i * 2.39996, r = 3.2 * Math.sqrt( i + 0.6 ), x = - 4 + Math.cos( a ) * r * 1.3, z = - 34 + Math.sin( a ) * r, y = groundHeight( x, z ), tall = 5.5 + 2.2 * Math.abs( Math.sin( i * 1.7 ) );
	thin.push( { kind: 'post', at: { x, y: y - 0.3, z }, radius: 0.2, height: tall, of: 'trunk' } );
	leaves.push( { kind: 'ball', at: { x, y: y + tall + 0.6, z }, radius: 1.9 + 0.5 * Math.sin( i ), of: 'crown' } );

}

export const SOLIDS: readonly Solid[] = [ ...built, ...thin ], CROWNS: readonly Solid[] = leaves;

function far( s: Solid, p: Readonly<Vec3> ): number {

	const x = p.x - s.at.x, y = p.y - s.at.y, z = p.z - s.at.z;
	if ( s.kind === 'ball' ) return Math.hypot( x, y, z ) - s.radius;
	if ( s.kind === 'post' ) {

		const side = Math.hypot( x, z ) - s.radius, end = Math.abs( y - s.height / 2 ) - s.height / 2;
		return Math.hypot( Math.max( side, 0 ), Math.max( end, 0 ) ) + Math.min( Math.max( side, end ), 0 );

	}
	const c = Math.cos( s.turn ), i = Math.sin( s.turn ), dx = Math.abs( x * c - z * i ) - s.size.x / 2, dy = Math.abs( y ) - s.size.y / 2, dz = Math.abs( x * i + z * c ) - s.size.z / 2;
	return Math.hypot( Math.max( dx, 0 ), Math.max( dy, 0 ), Math.max( dz, 0 ) ) + Math.min( Math.max( dx, dy, dz ), 0 );

}

export const yard: World = {

	distance( p, solids ) {

		let d = Infinity;
		if ( solids & GROUND ) d = Math.min( ( p.y - groundHeight( p.x, p.z ) ) / Math.hypot( 1, SLOPE ), rock( p ) );
		if ( solids & BUILT ) for ( const s of built ) d = Math.min( d, far( s, p ) );
		if ( solids & THIN ) for ( const s of thin ) d = Math.min( d, far( s, p ) );
		if ( solids & LEAVES ) for ( const s of leaves ) d = Math.min( d, far( s, p ) );
		return d;

	},

};

// ---- walking

/** half a person's width (m), and how high a step they take */
const BODY = 0.3, STEP = 0.5;
const BODIES = GROUND | BUILT | THIN;

/** Where someone at `from` gets who wants to go by ( x, z ): round what stands there, on the ground, the
 * steps and the terrace. */
export function walk( from: Readonly<Vec3>, x: number, z: number ): Vec3 {

	const p = { x: from.x + x, y: from.y + 1, z: from.z + z };
	for ( let k = 0; k < 4; k ++ ) {

		const d = yard.distance( p, BODIES );
		if ( d >= BODY ) break;
		// out of it, level, the way the distance grows
		const e = 0.01, gx = yard.distance( { ...p, x: p.x + e }, BODIES ) - d, gz = yard.distance( { ...p, z: p.z + e }, BODIES ) - d, l = Math.hypot( gx, gz );
		if ( l < 1e-6 ) break;
		p.x += gx / l * ( BODY - d );
		p.z += gz / l * ( BODY - d );

	}
	const y = floorAt( yard, p.x, from.y + STEP + 0.05, p.z, GROUND | BUILT );
	// (a wall's height is no step)
	if ( y > from.y + STEP + 0.1 ) return { ...from };
	return { x: p.x, y, z: p.z };

}

/** A walk that takes in everything: the lane, the house, the posts, the grove, the tunnel, the steps. */
export const ROUND: readonly ( readonly [ number, number ] )[] = [
	[ 0, 2 ], [ - 7, 9.2 ], [ - 24.7, 9.2 ], [ - 24.7, 26 ], [ - 14, 24.5 ], [ - 6, 24.8 ], [ - 6, 32 ], [ - 6, 24.8 ], [ 6, 21 ], [ 15.1, 20 ], [ 15.1, 15.3 ], [ 17.5, 12.65 ], [ 20.5, 14 ], [ 17.5, 12.65 ], [ 15.1, 15.3 ], [ 15.1, 20 ],
	[ 26, 20 ], [ 27, 4 ], [ 10.5, - 9 ], [ 0, - 11.2 ], [ - 10, - 9 ], [ - 9, - 24 ], [ - 2, - 31 ], [ 5, - 26 ], [ 12, - 14 ], [ 30, - 9 ], [ 44, - 8 ], [ 44, - 33 ], [ 19, - 38.2 ], [ 12, - 24 ], [ 4, - 6 ],
];
