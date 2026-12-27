// What use and weather leave on a part, laid on it once it is grown ( `touched` ): dust on what looks up, rust,
// the threads of dirt the rain has drawn. What a part has of these depends on where it stands, so its own numbers
// do not know it.
import type { Colour, TouchedPlace as Place } from '../../../packages/render/building.ts';
import { noise3, smoothstep } from '../../../packages/render/data.ts';

export const clamped = ( v: number ) => Math.max( 0, Math.min( 1, v ) );
/** 1 in its middle, a third one unit off it. */
export const bell = ( ...off: number[] ) => Math.exp( - off.reduce( ( t, d ) => t + d * d, 0 ) );
export const tinted = ( p: Place, c: Colour, k: number, rough = p.rough ): void => {

	p.r += ( c[ 0 ] - p.r ) * k;
	p.g += ( c[ 1 ] - p.g ) * k;
	p.b += ( c[ 2 ] - p.b ) * k;
	p.rough += ( rough - p.rough ) * k;

};
export const shaded = ( p: Place, k: number ): void => {

	p.r *= k;
	p.g *= k;
	p.b *= k;

};
/** Waves of three sizes, about - 1 to 1. */
export const uneven = ( x: number, y: number, z: number ): number => noise3( x, y, z ) + 0.5 * noise3( 2.1 * x + 7.3, 2.1 * y, 2.1 * z + 3.1 ) + 0.27 * noise3( 4.3 * x, 4.3 * y + 9.7, 4.3 * z );
/** Dust: it lies on what looks up, thin and patchy, and hides a metal's shine. `up`: how far a place looks up, for a part that will stand otherwise than it was grown. */
export const DUST: Colour = [ 0.3, 0.27, 0.22 ];
export const dusted = ( p: Place, much: number, own: number, colour = DUST, up = p.ny ): void => {

	const k = much * smoothstep( 0.25, 0.95, up ) * clamped( 0.75 + 0.5 * uneven( p.x / 0.05 + own, p.y / 0.05, p.z / 0.03 ) + 0.2 * noise3( p.x / 0.004, p.y / 0.004, p.z / 0.004 + own ) );
	if ( k <= 0 ) return;
	tinted( p, colour, k, 0.92 );
	p.gone = Math.max( p.gone, k );

};
/** Rust: `much` 0 none, 0.4 a stain on what is still whole, 1 all through; orange where it is young, brown where it is old. */
export const rusted = ( p: Place, much: number, own: number ): void => {

	if ( much < 0.03 ) return;
	const { x, y, z } = p, e = much + 0.22 * uneven( x / 0.022 + own, y / 0.03, z / 0.022 ) + 0.12 * uneven( x / 0.005, y / 0.005 + own, z / 0.005 ), stain = 0.5 * smoothstep( 0.18, 0.5, e ), full = smoothstep( 0.46, 0.66, e ), t = clamped( 0.45 + 0.4 * uneven( x / 0.03 - own, y / 0.045, z / 0.03 ) + 0.3 * uneven( x / 0.004, y / 0.004, z / 0.004 + own ) - 0.35 * ( much - 0.7 ) );
	tinted( p, [ 0.27, 0.14, 0.062 ], stain * ( 1 - full ), 0.8 );
	tinted( p, [ 0.085 + 0.215 * t, 0.037 + 0.091 * t, 0.02 + 0.026 * t ], full, 0.94 );
	p.gone = Math.max( p.gone, full, 0.6 * stain );
	p.lift += 0.0001 * full * ( 0.6 + uneven( x / 0.004, y / 0.004 + own, z / 0.004 ) );

};

/** Threads of dirt that rain has drawn down an upright face, 0 to 1. */
export const threads = ( x: number, y: number, own: number, broad = 0.012 ): number => smoothstep( 0.05, 0.75, 0.75 * noise3( x / broad + own, y / 0.5, 2.2 ) + 0.45 * noise3( x / broad * 3.1, y / 0.3 + own, 5.1 ) + 0.4 * noise3( x / 0.16, y / 0.4, own ) );

/** How much of each a part has, from 0 to 1, as a list of materials says it: dust on what looks up, dirt drawn down its upright faces, rust in patches. `worn`: how much its colour differs from place to place. */
export interface Wear { dust?: number; rain?: number; rust?: number; worn?: number }
/** All of them at one place of a part. `along`: the part lies along x, and rain runs across it. */
export function weathered( p: Place, { dust = 0, rain = 0, rust = 0, worn = 0 }: Wear, own: number, up = p.ny ): void {

	if ( worn ) shaded( p, 1 + 0.22 * worn * uneven( p.x / 0.3 + own, p.y / 0.12, p.z / 0.12 ) );
	if ( rain ) { const k = rain * 0.5 * threads( p.x + 0.7 * p.z, p.y, own, 0.014 ) * smoothstep( 0.6, 0.1, Math.abs( up ) ); tinted( p, [ 0.13, 0.12, 0.1 ], k, 0.85 ); p.gone = Math.max( p.gone, 0.6 * k ); }
	// ( it breaks out in few places, and there for good )
	if ( rust ) rusted( p, smoothstep( 0.72 - 0.7 * rust, 1.05 - 0.6 * rust, 0.5 + 0.5 * uneven( p.x / 0.14 + own, p.y / 0.07, p.z / 0.07 ) ), own );
	if ( dust ) dusted( p, dust, own, DUST, up );

}
