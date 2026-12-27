// Loose parts thrown down together: a pile of stones, tiles taken off a roof, bricks left over.
//
// They are laid down one after another, and each comes to rest on those below. What lies there is kept
// as the height of its upper side over a fine lattice of the ground. A part is let down over its place
// and tilts until its middle can sink no lower without a point of it passing into what is there: that is
// how a loose thing lies still, on the three or four places that carry it.
import { mulberry32, type Rng } from '../util/noise.ts';
import { type Vec, cross, squareTo, unit } from '../vegetation/grown/Axis.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import type { Structure } from './Build.ts';

/** how many points of a part are asked whether they pass into what lies below */
const FELT = 700;

export class Heap {

	private readonly top: Float32Array;
	private readonly side: number;
	private readonly step: number;
	private readonly rng: Rng;

	/** `wide`: the side of the square round the middle on which anything may lie, metres; `step`: the lattice's cell; `ground`: the height of the bare ground */
	constructor( wide: number, seed: number, step = 0.005, ground: ( x: number, z: number ) => number = () => 0 ) {

		this.side = Math.ceil( wide / step );
		this.step = step;
		this.rng = mulberry32( seed );
		this.top = new Float32Array( this.side * this.side );
		for ( let j = 0; j < this.side; j ++ ) for ( let i = 0; i < this.side; i ++ ) this.top[ i + j * this.side ] = ground( ( i - this.side / 2 ) * step, ( j - this.side / 2 ) * step );

	}

	private cell( x: number, z: number ): number {

		const n = this.side, i = Math.round( x / this.step + n / 2 ), j = Math.round( z / this.step + n / 2 );
		return Math.max( 0, Math.min( n - 1, i ) ) + Math.max( 0, Math.min( n - 1, j ) ) * n;

	}

	/** Lets a part of the stock down over a place, lying as `x` and `y` say when it is let go, and puts it into the structure where it comes to rest. `sunk`: how far it has sunk into what is under it, metres; `least`: how upright it has to stay, 1 as it was let go, 0 any way it falls. */
	lay( s: Structure, kind: number, mesh: GrownMesh, x: number, z: number, along: Readonly<Vec>, up: Readonly<Vec>, { sunk = 0, least = 0.3, older = 0 }: { sunk?: number; least?: number; older?: number } = {} ): void {

		const all = Object.values( mesh.arrays() ).map( ( a ) => a.position ), count = all.reduce( ( n, a ) => n + a.length / 3, 0 ), felt: number[] = [];
		for ( const a of all ) for ( let p = 0; p < a.length; p += 3 * Math.max( 1, Math.floor( count / FELT ) ) ) felt.push( a[ p ], a[ p + 1 ], a[ p + 2 ] );
		// (its own middle: a nail is measured from its head, and would come to rest standing on it)
		const middle: Vec = [ 0, 0, 0 ];
		for ( let p = 0; p < felt.length; p ++ ) middle[ p % 3 ] += felt[ p ] * 3 / felt.length;
		for ( let p = 0; p < felt.length; p ++ ) felt[ p ] -= middle[ p % 3 ];
		const X = unit( along ), Y = squareTo( up, X ), Z = cross( X, Y ), at: Vec = [ x, 0, z ];
		/** The two axes after a tilt about its own length and across it. */
		const tilted = ( a: number, b: number ): [ Vec, Vec, Vec ] => {

			const cb = Math.cos( b ), sb = Math.sin( b ), ca = Math.cos( a ), sa = Math.sin( a );
			const x1 = X.map( ( v, k ) => v * cb + Y[ k ] * sb ) as Vec, y0 = Y.map( ( v, k ) => v * cb - X[ k ] * sb ) as Vec, y1 = y0.map( ( v, k ) => v * ca + Z[ k ] * sa ) as Vec;
			return [ x1, y1, cross( x1, y1 ) ];

		};
		/** How high its middle has to stand, tilted so, for no point of it to pass into what is there. */
		const stands = ( a: number, b: number ): number => {

			const [ u, v, w ] = tilted( a, b );
			let h = - Infinity;
			for ( let p = 0; p < felt.length; p += 3 ) {

				const i = felt[ p ], j = felt[ p + 1 ], k = felt[ p + 2 ], low = this.top[ this.cell( at[ 0 ] + i * u[ 0 ] + j * v[ 0 ] + k * w[ 0 ], at[ 2 ] + i * u[ 2 ] + j * v[ 2 ] + k * w[ 2 ] ) ] - ( i * u[ 1 ] + j * v[ 1 ] + k * w[ 1 ] );
				if ( low > h ) h = low;

			}
			return h;

		};
		// (down the slope of that height, by ever smaller tilts; and a small step aside where that lets it down)
		let a = 0, b = 0, h = stands( 0, 0 );
		for ( let by = 0.3; by > 0.004; by *= 0.6 ) for ( let turn = 0; turn < 10; turn ++ ) {

			let moved = false;
			for ( const [ da, db, dx, dz ] of [ [ by, 0, 0, 0 ], [ - by, 0, 0, 0 ], [ 0, by, 0, 0 ], [ 0, - by, 0, 0 ], [ 0, 0, by * 0.05, 0 ], [ 0, 0, - by * 0.05, 0 ], [ 0, 0, 0, by * 0.05 ], [ 0, 0, 0, - by * 0.05 ] ] ) {

				const [ , v ] = tilted( a + da, b + db );
				if ( v[ 1 ] * Math.sign( Y[ 1 ] || 1 ) < least * Math.abs( Y[ 1 ] ) ) continue;
				at[ 0 ] += dx;
				at[ 2 ] += dz;
				const next = stands( a + da, b + db ) + ( dx || dz ? 0.0002 : 0 );
				if ( next < h - 1e-5 ) {

					a += da;
					b += db;
					h = next;
					moved = true;

				} else {

					at[ 0 ] -= dx;
					at[ 2 ] -= dz;

				}

			}
			if ( ! moved ) break;

		}
		const [ u, v, w ] = tilted( a, b );
		at[ 1 ] = h - sunk;
		for ( const face of all ) for ( let p = 0; p < face.length; p += 3 ) {

			const i = face[ p ] - middle[ 0 ], j = face[ p + 1 ] - middle[ 1 ], k = face[ p + 2 ] - middle[ 2 ], c = this.cell( at[ 0 ] + i * u[ 0 ] + j * v[ 0 ] + k * w[ 0 ], at[ 2 ] + i * u[ 2 ] + j * v[ 2 ] + k * w[ 2 ] ), y = at[ 1 ] + i * u[ 1 ] + j * v[ 1 ] + k * w[ 1 ];
			if ( y > this.top[ c ] ) this.top[ c ] = y;

		}
		s.place( kind, at.map( ( c, n ) => c - u[ n ] * middle[ 0 ] - v[ n ] * middle[ 1 ] - w[ n ] * middle[ 2 ] ) as Vec, u, v, { older } );

	}

	/** A place for the next one: thick in the middle, thin at the rim. */
	place( wide: number, deep = wide ): [ number, number ] {

		const r = Math.sqrt( this.rng() ) * ( 0.35 + 0.65 * this.rng() ), a = this.rng() * 2 * Math.PI;
		return [ 0.5 * wide * r * Math.cos( a ), 0.5 * deep * r * Math.sin( a ) ];

	}

}
