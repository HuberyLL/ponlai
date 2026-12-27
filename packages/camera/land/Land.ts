// A stretch of land as whoever films it needs to know it: how high it lies, how high what grows on it reaches,
// and how far one sees from a place.
//
// It is told by two maps of heights, so a mountain range, a dune field and a city are the same to it. What it
// answers has to be cheap, since a move is chosen among hundreds that are looked at first (glance.ts): a
// sight line goes through the maps by their highest places, in squares that get as large as nothing stands in
// them (maximum mipmaps: A. Tevs et al., "Maximum Mipmaps for Fast, Accurate, and Scalable Dynamic Height Field
// Rendering", I3D 2008).
import type { Vec3 } from '../Vec.ts';

export interface Heights {
	/** how wide the land is (m), its middle at 0, 0 */
	side: number;
	/** how many places a side the maps have, a power of two */
	cells: number;
	/** the ground's height (m), row by row from the least x and z */
	ground: Float32Array;
	/** how high what stands on it reaches (m); the ground itself where nothing does */
	top?: Float32Array;
	/** the water's level (m), or null */
	sea: number | null;
}

/** What a sight line ends at. */
export type Met = 'land' | 'water' | 'sky' | 'nothing';

export class Land {

	readonly half: number;
	readonly cell: number;
	readonly cells: number;
	readonly sea: number | null;
	/** the least and the most height (m) */
	readonly low: number;
	readonly high: number;
	private readonly floor: Float32Array;
	// the highest places of squares, each level twice as wide as the one before
	private readonly highest: Float32Array[];

	constructor( { side, cells, ground, top = ground, sea }: Heights ) {

		this.half = side / 2;
		this.cells = cells;
		this.cell = side / cells;
		this.sea = sea;
		const level = sea ?? - Infinity, wet = ( from: Float32Array ) => from.map( ( v ) => Math.max( v, level ) );
		this.floor = wet( ground );
		this.highest = [ wet( top ) ];
		for ( let n = cells; n > 1; n >>= 1 ) {

			const from = this.highest[ this.highest.length - 1 ], m = n >> 1, to = new Float32Array( m * m );
			for ( let j = 0; j < m; j ++ ) for ( let i = 0; i < m; i ++ ) {

				const k = 2 * j * n + 2 * i;
				to[ j * m + i ] = Math.max( from[ k ], from[ k + 1 ], from[ k + n ], from[ k + n + 1 ] );

			}
			this.highest.push( to );

		}
		this.high = this.highest[ this.highest.length - 1 ][ 0 ];
		this.low = this.floor.reduce( ( a, b ) => Math.min( a, b ), Infinity );

	}

	inside( x: number, z: number, rim = 0 ): boolean { return Math.abs( x ) < this.half - rim && Math.abs( z ) < this.half - rim; }

	/** How high the ground or the water lies (m). */
	ground( x: number, z: number ): number { return this.between( this.floor, x, z ); }

	/** How high what stands there reaches (m). */
	top( x: number, z: number ): number { return this.between( this.highest[ 0 ], x, z ); }

	/** The highest anything reaches within about `reach` metres (m). */
	above( x: number, z: number, reach: number ): number {

		const level = Math.min( Math.max( Math.ceil( Math.log2( 2 * reach / this.cell ) ), 0 ), this.highest.length - 1 ), n = this.cells >> level, map = this.highest[ level ], wide = this.cell * 2 ** level;
		const at = ( v: number ) => Math.min( Math.max( Math.floor( ( v + this.half ) / wide ), 0 ), n - 1 ), i0 = at( x - reach ), i1 = at( x + reach ), j0 = at( z - reach ), j1 = at( z + reach );
		return Math.max( map[ j0 * n + i0 ], map[ j0 * n + i1 ], map[ j1 * n + i0 ], map[ j1 * n + i1 ] );

	}

	/** Whether water stands there. */
	wet( x: number, z: number ): boolean { return this.sea !== null && this.ground( x, z ) <= this.sea + 1e-3; }

	/** How far a point is from anything that stands or lies (m), looked for within `most`. */
	free( p: Readonly<Vec3>, most: number ): number {

		const { cells: n, cell, half } = this, map = this.highest[ 0 ], reach = Math.ceil( most / cell ), ci = Math.floor( ( p.x + half ) / cell ), cj = Math.floor( ( p.z + half ) / cell );
		if ( p.y - this.above( p.x, p.z, most ) >= most ) return most;
		let least = most;
		for ( let j = Math.max( cj - reach, 0 ); j <= Math.min( cj + reach, n - 1 ); j ++ ) for ( let i = Math.max( ci - reach, 0 ); i <= Math.min( ci + reach, n - 1 ); i ++ ) {

			const up = p.y - map[ j * n + i ];
			if ( up >= least ) continue;
			const x0 = i * cell - half, z0 = j * cell - half, dx = Math.max( x0 - p.x, 0, p.x - x0 - cell ), dz = Math.max( z0 - p.z, 0, p.z - z0 - cell );
			least = Math.min( least, up > 0 ? Math.hypot( dx, dz, up ) : dx === 0 && dz === 0 ? up : Math.hypot( dx, dz ) );

		}
		return least;

	}

	/** How far one sees from `from` along `way` (a unit vector): the distance to what is met (m), Infinity for the
	 * sky and for where the map ends. */
	see( from: Readonly<Vec3>, way: Readonly<Vec3>, far = Infinity ): number {

		const { half, cell, cells, highest } = this, last = highest.length - 1;
		let t = 0, level = 2;
		// (from outside, to where the map begins)
		for ( const [ p, d ] of [ [ from.x, way.x ], [ from.z, way.z ] ] ) if ( Math.abs( p ) >= half ) { if ( p * d >= 0 ) return Infinity; t = Math.max( t, ( Math.abs( p ) - half ) / Math.abs( d ) + 1e-3 ); }
		for ( let k = 0; k < 4000; k ++ ) {

			const x = from.x + way.x * t, y = from.y + way.y * t, z = from.z + way.z * t;
			if ( t > far || way.y >= 0 && y > this.high || Math.abs( x ) >= half || Math.abs( z ) >= half ) return Infinity;
			const wide = cell * 2 ** level, i = Math.floor( ( x + half ) / wide ), j = Math.floor( ( z + half ) / wide );
			const ox = way.x === 0 ? Infinity : ( ( i + ( way.x > 0 ? 1 : 0 ) ) * wide - half - from.x ) / way.x, oz = way.z === 0 ? Infinity : ( ( j + ( way.z > 0 ? 1 : 0 ) ) * wide - half - from.z ) / way.z;
			const out = Math.max( Math.min( ox, oz ), t ) + 1e-3, most = highest[ level ][ j * ( cells >> level ) + i ];
			if ( Math.min( y, from.y + way.y * out ) > most ) {

				t = out;
				if ( level < last ) level ++;
				continue;

			}
			if ( level > 0 ) { level --; continue; }
			return y <= most ? t : Math.min( t + ( y - most ) / - way.y, out );

		}
		return t;

	}

	/** Whether nothing stands between two points; within `near` of the second one it does not count (m). */
	sees( from: Readonly<Vec3>, to: Readonly<Vec3>, near = 12 ): boolean {

		const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, l = Math.hypot( dx, dy, dz );
		return l < near || this.see( from, { x: dx / l, y: dy / l, z: dz / l }, l - near ) >= l - near;

	}

	private between( map: Float32Array, x: number, z: number ): number {

		const { cells: n } = this, u = Math.min( Math.max( ( x + this.half ) / this.cell - 0.5, 0 ), n - 1.001 ), v = Math.min( Math.max( ( z + this.half ) / this.cell - 0.5, 0 ), n - 1.001 );
		const i = Math.floor( u ), j = Math.floor( v ), f = u - i, g = v - j, k = j * n + i;
		return ( map[ k ] * ( 1 - f ) + map[ k + 1 ] * f ) * ( 1 - g ) + ( map[ k + n ] * ( 1 - f ) + map[ k + n + 1 ] * f ) * g;

	}

}
