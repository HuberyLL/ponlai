// The arena two adepts fight over: hills, and tall pillars of stone to go round, hide behind and stand on.
//
// It is made up for this purpose from a few waves and the golden angle, and nothing in the game stands on it. The shapes are distances
// ( `World` ), so the same land answers the camera, keeps the bodies out ( `Solids` ) and is what ArenaView.ts draws. It loads without
// three.js.
import type { Solids } from '../../packages/adept/index.ts';
import { BUILT, GROUND, type Vec3, type World } from '../../packages/camera/index.ts';

/** the ground's height over the sea away from its hills, and how far it goes from the middle (m) */
export const LEVEL = 2, REACH = 190;

const bump = ( x: number, z: number, cx: number, cz: number, radius: number, height: number ) => {

	const r = Math.hypot( x - cx, z - cz ) / radius;
	return r >= 1 ? 0 : height * ( 0.5 + 0.5 * Math.cos( Math.PI * r ) );

};
/** over how much of its edge the arena comes to be level, as the land around it is (m) */
const EASES = 20;
// the ground's slope is under this everywhere
const SLOPE = 0.7;

export const landAt = ( x: number, z: number ): number => LEVEL + bump( x, z, - 90, - 70, 70, 26 ) + bump( x, z, 100, 60, 60, 18 ) + bump( x, z, - 60, 100, 50, 12 ) + bump( x, z, 60, - 110, 46, 14 )
	+ 0.25 * Math.sin( x * 0.13 ) * Math.cos( z * 0.11 ) * Math.min( 1, Math.max( 0, ( REACH - Math.hypot( x, z ) ) / EASES ) );

export interface Pillar { x: number; z: number; foot: number; height: number; radius: number; turn: number }
export const PILLARS: readonly Pillar[] = Array.from( { length: 15 }, ( _, i ) => {

	const a = i * 2.39996 + 0.9, r = 26 + 8.6 * i, x = Math.sin( a ) * r, z = Math.cos( a ) * r;
	return { x, z, foot: landAt( x, z ), height: 13 + 34 * Math.abs( Math.sin( i * 2.7 + 1 ) ), radius: 3.6 + 2.8 * Math.abs( Math.sin( i * 1.9 ) ), turn: i * 1.7 };

} );

/** How far a pillar's side is from its middle line, so high over its foot and so far round. */
export function girth( { height, radius, turn }: Pillar, high: number, round: number ): number {

	const h = Math.min( Math.max( high, - 2 ), height );
	return radius * ( 1.22 - 0.3 * h / height + 0.1 * Math.sin( 3 * round + turn ) + 0.07 * Math.sin( h * 0.55 + 2 * round + turn ) + 0.035 * Math.sin( h * 1.7 + turn ) );

}
// (its side is not steep, so its distance is this share of what is counted at least)
const TRUE = 0.8;
export function apart( p: Pillar, x: number, y: number, z: number ): number {

	const dx = x - p.x, dz = z - p.z, far = Math.hypot( dx, dz );
	if ( far > p.radius * 1.5 + 14 ) return ( far - p.radius * 1.5 ) * TRUE;
	const side = far - girth( p, y - p.foot, Math.atan2( dx, dz ) ), up = y - p.foot - p.height;
	return ( Math.hypot( Math.max( side, 0 ), Math.max( up, 0 ) ) + Math.min( Math.max( side, up ), 0 ) ) * TRUE;

}
function rock( x: number, y: number, z: number ): number {

	let d = Infinity;
	for ( const p of PILLARS ) d = Math.min( d, apart( p, x, y, z ) );
	return d;

}

export const arena: World = {

	// (the pillars are of the kind a view may see through: over the arena one is behind everybody)
	distance: ( { x, y, z }, solids ) => Math.min( solids & GROUND ? ( y - landAt( x, z ) ) / Math.hypot( 1, SLOPE ) : Infinity, solids & BUILT ? rock( x, y, z ) : Infinity ),

};

/** how far from a pillar's edge one still stands on its top (m) */
const EDGE = 0.55;

export const room: Solids = {

	ground( x, z ) {

		for ( const p of PILLARS ) {

			const dx = x - p.x, dz = z - p.z, far = Math.hypot( dx, dz );
			if ( far < p.radius * 1.5 && far < girth( p, p.height, Math.atan2( dx, dz ) ) - EDGE ) return p.foot + p.height;

		}
		return landAt( x, z );

	},
	clear( at: Vec3, radius: number ) {

		for ( let k = 0; k < 3; k ++ ) {

			const d = rock( at.x, at.y, at.z );
			if ( d >= radius * TRUE ) return;
			const e = 0.02, gx = rock( at.x + e, at.y, at.z ) - d, gy = rock( at.x, at.y + e, at.z ) - d, gz = rock( at.x, at.y, at.z + e ) - d, l = Math.hypot( gx, gy, gz );
			if ( l < 1e-9 ) return;
			const by = ( radius * TRUE - d ) / ( l / e ) / l;
			at.x += gx * by;
			at.y += gy * by;
			at.z += gz * by;

		}

	},

};
