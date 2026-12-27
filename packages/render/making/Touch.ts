// What use and weather leave on a part, laid on it once it has grown: rust that runs down from a bolt,
// dust on what looks up, a handle worn bright, a face that is no longer quite even.
//
// A part's own numbers say how its material ages (Solid.ts). What comes from the place it is put to,
// from the bolt above it or the hand that turns it, is said point by point instead, by a function of
// where the point lies and how it looks.
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import { noise3, smoothstep } from '../util/noise.ts';
import type { Point } from './Drawing.ts';

/** A point of a grown part: where it lies, the way it looks, its colour, how rough it is, how low it lies against the face round it ( 0.5 even, 1 deep in a hollow ) and how much of its finish is gone. `lift` moves it out of its face. */
export interface Place { x: number; y: number; z: number; nx: number; ny: number; nz: number; r: number; g: number; b: number; rough: number; low: number; gone: number; lift: number }
export type Touch = ( p: Place ) => void;

/** Lets `touch` change every point of one of a part's surfaces, from the `first` on. */
export function touched( mesh: GrownMesh, surface: string, touch: Touch, first = 0 ): void {

	const { position, normal, tone, uv, count } = mesh.surface( surface ), p: Place = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, r: 0, g: 0, b: 0, rough: 0, low: 0, gone: 0, lift: 0 };
	for ( let i = first; i < count; i ++ ) {

		const k = 3 * i, t = tone.slice( 4 * i, 4 * i + 4 ), u = uv.slice( 2 * i, 2 * i + 2 );
		p.x = position.get( k );
		p.y = position.get( k + 1 );
		p.z = position.get( k + 2 );
		p.nx = normal.get( k );
		p.ny = normal.get( k + 1 );
		p.nz = normal.get( k + 2 );
		[ p.r, p.g, p.b, p.rough ] = t;
		[ p.low, p.gone ] = u;
		p.lift = 0;
		touch( p );
		t[ 0 ] = p.r;
		t[ 1 ] = p.g;
		t[ 2 ] = p.b;
		t[ 3 ] = Math.max( 0.05, Math.min( 1, p.rough ) );
		u[ 1 ] = Math.max( 0, Math.min( 1, p.gone ) );
		const l = Math.hypot( p.nx, p.ny, p.nz ) || 1;
		[ p.nx, p.ny, p.nz ].forEach( ( v, e ) => {

			normal.slice( k + e, k + e + 1 )[ 0 ] = v / l;
			// (blocks of the list may part a point's three numbers, so each is moved by itself)
			if ( p.lift ) position.slice( k + e, k + e + 1 )[ 0 ] += p.lift * v / l;

		} );

	}

}

/** What water carries down an upright face from one place, again and again: from where, how far, how broad, metres, and how much. */
export interface Run { at: Point; long: number; wide: number; much: number }

/** How much of it lies at a place of the face, 0 to 1: many thin threads in a broad one, that sway and fade out below. */
export function runsAt( runs: readonly Run[], x: number, y: number, own: number ): number {

	let most = 0;
	for ( const { at: [ X0, Y0 ], long, wide, much } of runs ) {

		const down = Y0 - y;
		if ( down < - 0.006 || down > 3 * long ) continue;
		const off = ( x - X0 + 0.3 * wide * noise3( y / 0.09 + own, X0 * 40, 1.7 ) ) / ( wide * ( 0.55 + 0.45 * Math.min( 1, down / 0.06 ) ) );
		if ( Math.abs( off ) > 1.7 ) continue;
		most = Math.max( most, much * Math.exp( - off * off * 2 ) * Math.exp( - Math.max( 0, down ) / long ) * smoothstep( - 0.006, 0.002, down ) * ( 1.05 + 0.45 * noise3( x / 0.006 + own, y / 0.2, X0 * 31 ) + 0.3 * noise3( x / 0.02 + own, y / 0.12, 3.3 ) ) );

	}
	return Math.max( 0, Math.min( 1, most ) );

}
