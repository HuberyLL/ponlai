// The skin of a body: a mesh of its own points, each with its age and its lightness, before it is
// written out as one of a colony's surfaces.
//
// Everything that goes over a body starts from this: relief that lifts the skin, patterns that
// spread from point to neighbouring point, a crust that grows over part of it, and the places
// where cups, tufts or whole corals stand.
import type { Rng } from '../util/noise.ts';
import type { Vec } from '../vegetation/grown/Axis.ts';
import type { SurfaceMesh } from '../vegetation/grown/GrownMesh.ts';

/** A place on a skin. */
export interface Spot {
	p: Vec;
	n: Vec;
	age: number;
	light: number;
	/** the nearest of the skin's points */
	at: number;
}

/** What a skin's points are written out with, beyond their place. */
export interface Look {
	warmth?: number | ( ( at: number ) => number );
	/** the body's own number, 0 to 1 */
	own: number;
	/** metres from the root, and how loose it is there, for the water that moves it */
	reach?: ( at: number ) => number;
	loose?: ( at: number ) => number;
	phase?: number;
	uv?: ( at: number ) => readonly [ number, number ];
}

export class Hull {

	position: Float32Array;
	index: Uint32Array;
	age: Float32Array;
	light: Float32Array;
	private normal: Float32Array | null = null;
	private ring: { first: Uint32Array; next: Uint32Array } | null = null;

	constructor( position: Float32Array, index: Uint32Array, age: Float32Array, light: Float32Array ) {

		this.position = position;
		this.index = index;
		this.age = age;
		this.light = light;

	}

	get count(): number {

		return this.position.length / 3;

	}

	point( at: number ): Vec {

		return [ this.position[ at * 3 ], this.position[ at * 3 + 1 ], this.position[ at * 3 + 2 ] ];

	}

	/** Three numbers a point: the way the skin faces there. */
	get normals(): Float32Array {

		if ( this.normal ) return this.normal;
		const { position: p, index } = this, n = this.normal = new Float32Array( p.length );
		for ( let f = 0; f < index.length; f += 3 ) {

			const a = index[ f ] * 3, b = index[ f + 1 ] * 3, c = index[ f + 2 ] * 3;
			const ux = p[ b ] - p[ a ], uy = p[ b + 1 ] - p[ a + 1 ], uz = p[ b + 2 ] - p[ a + 2 ], vx = p[ c ] - p[ a ], vy = p[ c + 1 ] - p[ a + 1 ], vz = p[ c + 2 ] - p[ a + 2 ];
			const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
			for ( const v of [ a, b, c ] ) {

				n[ v ] += x;
				n[ v + 1 ] += y;
				n[ v + 2 ] += z;

			}

		}
		for ( let i = 0; i < n.length; i += 3 ) {

			const l = Math.hypot( n[ i ], n[ i + 1 ], n[ i + 2 ] ) || 1;
			n[ i ] /= l;
			n[ i + 1 ] /= l;
			n[ i + 2 ] /= l;

		}
		return n;

	}

	facing( at: number ): Vec {

		const n = this.normals;
		return [ n[ at * 3 ], n[ at * 3 + 1 ], n[ at * 3 + 2 ] ];

	}

	/** Each point's neighbours: those of point `i` are `next[ first[ i ] ]` up to `next[ first[ i + 1 ] - 1 ]`. */
	get neighbours(): { first: Uint32Array; next: Uint32Array } {

		if ( this.ring ) return this.ring;
		const { index, count } = this, first = new Uint32Array( count + 1 ), next = new Uint32Array( index.length ), fill = new Uint32Array( count );
		// (round a point of a closed skin each neighbour follows it in one triangle and goes before it in the next)
		for ( let i = 0; i < index.length; i ++ ) first[ index[ i ] + 1 ] ++;
		for ( let i = 0; i < count; i ++ ) first[ i + 1 ] += first[ i ];
		for ( let f = 0; f < index.length; f += 3 ) for ( let k = 0; k < 3; k ++ ) {

			const a = index[ f + k ];
			next[ first[ a ] + fill[ a ] ++ ] = index[ f + ( k + 1 ) % 3 ];

		}
		return this.ring = { first, next };

	}

	/** The mean of each point's neighbours, for a number that every point has. */
	spread( from: Float32Array, into: Float32Array ): void {

		const { first, next } = this.neighbours;
		for ( let i = 0; i < into.length; i ++ ) {

			let sum = 0;
			const end = first[ i + 1 ];
			for ( let k = first[ i ]; k < end; k ++ ) sum += from[ next[ k ] ];
			into[ i ] = end > first[ i ] ? sum / ( end - first[ i ] ) : from[ i ];

		}

	}

	/** Eases the skin's own steps out of it, without shrinking it. */
	smooth( times: number ): this {

		const { first, next } = this.neighbours;
		for ( let t = 0; t < times * 2; t ++ ) {

			// (once in by the neighbours' mean, once out again by a little more: Taubin's)
			const k = t % 2 ? - 0.53 : 0.5, p = this.position, out = new Float32Array( p.length );
			for ( let i = 0; i < this.count; i ++ ) {

				let x = 0, y = 0, z = 0;
				const from = first[ i ], n = first[ i + 1 ] - from;
				for ( let q = from; q < from + n; q ++ ) {

					const v = next[ q ] * 3;
					x += p[ v ];
					y += p[ v + 1 ];
					z += p[ v + 2 ];

				}
				const c = n || 1;
				out[ i * 3 ] = p[ i * 3 ] + ( n ? k * ( x / c - p[ i * 3 ] ) : 0 );
				out[ i * 3 + 1 ] = p[ i * 3 + 1 ] + ( n ? k * ( y / c - p[ i * 3 + 1 ] ) : 0 );
				out[ i * 3 + 2 ] = p[ i * 3 + 2 ] + ( n ? k * ( z / c - p[ i * 3 + 2 ] ) : 0 );

			}
			this.position = out;

		}
		this.normal = null;
		return this;

	}

	/** Lifts each point off the skin, along the way it faces, by so many metres. */
	lift( by: ( at: number, x: number, y: number, z: number ) => number ): this {

		const p = this.position, n = this.normals, out = new Float32Array( p.length );
		for ( let i = 0; i < p.length; i += 3 ) {

			const h = by( i / 3, p[ i ], p[ i + 1 ], p[ i + 2 ] );
			out[ i ] = p[ i ] + h * n[ i ];
			out[ i + 1 ] = p[ i + 1 ] + h * n[ i + 1 ];
			out[ i + 2 ] = p[ i + 2 ] + h * n[ i + 2 ];

		}
		this.position = out;
		this.normal = null;
		return this;

	}

	/** The same skin with every triangle in four; `carry`: more numbers of the points, to be read between them. */
	refined( ...carry: Float32Array[] ): { hull: Hull; carried: Float32Array[] } {

		const { index, count } = this, middle = new Map<number, number>(), ends: number[] = [], out = new Uint32Array( index.length * 4 );
		const between = ( a: number, b: number ): number => {

			const key = a < b ? a * 67108864 + b : b * 67108864 + a;
			let m = middle.get( key );
			if ( m === undefined ) {

				middle.set( key, m = count + ends.length / 2 );
				ends.push( a, b );

			}
			return m;

		};
		for ( let f = 0, o = 0; f < index.length; f += 3 ) {

			const a = index[ f ], b = index[ f + 1 ], c = index[ f + 2 ], ab = between( a, b ), bc = between( b, c ), ca = between( c, a );
			for ( const v of [ a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca ] ) out[ o ++ ] = v;

		}
		const grow = ( list: Float32Array, size: number ) => {

			const more = new Float32Array( list.length + ends.length / 2 * size );
			more.set( list );
			for ( let m = 0; m < ends.length / 2; m ++ ) for ( let k = 0; k < size; k ++ ) more[ list.length + m * size + k ] = 0.5 * ( list[ ends[ 2 * m ] * size + k ] + list[ ends[ 2 * m + 1 ] * size + k ] );
			return more;

		};
		return { hull: new Hull( grow( this.position, 3 ), out, grow( this.age, 1 ), grow( this.light, 1 ) ), carried: carry.map( ( list ) => grow( list, 1 ) ) };

	}

	/** The same skin with its long edges cut in two, until none is longer than `most` says at its middle, metres: as fine as each place is looked at. `carry` as for `refined`. */
	finer( most: ( x: number, y: number, z: number ) => number, ...carry: Float32Array[] ): { hull: Hull; carried: Float32Array[] } {

		let { position, index, age, light } = this, carried = carry;
		for ( let turn = 0; turn < 6; turn ++ ) {

			const p = position, count = p.length / 3, middle = new Map<number, number>(), ends: number[] = [], out: number[] = [];
			/** the point in the middle of an edge, or -1 for one that stays whole; the triangles on both its sides are told the same */
			const cut = ( a: number, b: number ): number => {

				const x = p[ a * 3 ], y = p[ a * 3 + 1 ], z = p[ a * 3 + 2 ], u = p[ b * 3 ], v = p[ b * 3 + 1 ], w = p[ b * 3 + 2 ];
				if ( ( x - u ) ** 2 + ( y - v ) ** 2 + ( z - w ) ** 2 <= most( ( x + u ) / 2, ( y + v ) / 2, ( z + w ) / 2 ) ** 2 ) return - 1;
				const key = a < b ? a * 67108864 + b : b * 67108864 + a;
				let m = middle.get( key );
				if ( m === undefined ) {

					middle.set( key, m = count + ends.length / 2 );
					ends.push( a, b );

				}
				return m;

			};
			for ( let f = 0; f < index.length; f += 3 ) {

				let a = index[ f ], b = index[ f + 1 ], c = index[ f + 2 ], ab = cut( a, b ), bc = cut( b, c ), ca = cut( c, a );
				const cuts = Number( ab >= 0 ) + Number( bc >= 0 ) + Number( ca >= 0 );
				// (turned so that the cut edges come first)
				for ( let k = 0; k < 2 && ( ab < 0 || ( cuts === 2 && bc < 0 ) ) && cuts > 0; k ++ ) [ a, b, c, ab, bc, ca ] = [ b, c, a, bc, ca, ab ];
				if ( cuts === 0 ) out.push( a, b, c );
				else if ( cuts === 1 ) out.push( a, ab, c, ab, b, c );
				else if ( cuts === 2 ) out.push( ab, b, bc, a, ab, bc, a, bc, c );
				else out.push( a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca );

			}
			if ( ends.length === 0 ) break;
			const grow = ( list: Float32Array, size: number ) => {

				const more = new Float32Array( list.length + ends.length / 2 * size );
				more.set( list );
				for ( let m = 0; m < ends.length / 2; m ++ ) for ( let k = 0; k < size; k ++ ) more[ list.length + m * size + k ] = 0.5 * ( list[ ends[ 2 * m ] * size + k ] + list[ ends[ 2 * m + 1 ] * size + k ] );
				return more;

			};
			position = grow( position, 3 );
			age = grow( age, 1 );
			light = grow( light, 1 );
			carried = carried.map( ( list ) => grow( list, 1 ) );
			index = Uint32Array.from( out );

		}
		return { hull: new Hull( position, index, age, light ), carried };

	}

	/** The part of it whose triangles have a point that is kept. `from`: each of its points' number here. */
	part( keep: ( at: number ) => boolean ): { hull: Hull; from: Uint32Array } {

		const { index, count } = this, kept = new Uint8Array( count ), number = new Int32Array( count ).fill( - 1 ), from: number[] = [], out: number[] = [];
		for ( let i = 0; i < count; i ++ ) kept[ i ] = keep( i ) ? 1 : 0;
		for ( let f = 0; f < index.length; f += 3 ) {

			if ( ! kept[ index[ f ] ] && ! kept[ index[ f + 1 ] ] && ! kept[ index[ f + 2 ] ] ) continue;
			for ( let k = 0; k < 3; k ++ ) {

				const v = index[ f + k ];
				if ( number[ v ] < 0 ) {

					number[ v ] = from.length;
					from.push( v );

				}
				out.push( number[ v ] );

			}

		}
		const pick = ( list: Float32Array, size: number ) => {

			const some = new Float32Array( from.length * size );
			for ( let i = 0; i < from.length; i ++ ) for ( let k = 0; k < size; k ++ ) some[ i * size + k ] = list[ from[ i ] * size + k ];
			return some;

		};
		const hull = new Hull( pick( this.position, 3 ), Uint32Array.from( out ), pick( this.age, 1 ), pick( this.light, 1 ) );
		hull.normal = pick( this.normals, 3 );
		return { hull, from: Uint32Array.from( from ) };

	}

	get area(): number {

		const { position: p, index } = this;
		let sum = 0;
		for ( let f = 0; f < index.length; f += 3 ) {

			const a = index[ f ] * 3, b = index[ f + 1 ] * 3, c = index[ f + 2 ] * 3, ux = p[ b ] - p[ a ], uy = p[ b + 1 ] - p[ a + 1 ], uz = p[ b + 2 ] - p[ a + 2 ], vx = p[ c ] - p[ a ], vy = p[ c + 1 ] - p[ a + 1 ], vz = p[ c + 2 ] - p[ a + 2 ];
			sum += Math.hypot( uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx ) / 2;

		}
		return sum;

	}

	/** Places spread over the skin as evenly as living things that keep off one another: none nearer to the next than
	 * its spacing. `spacing` gives the distance at a point, metres, 0 for none there; `least` is the smallest it gives.
	 * Darts are thrown at random and kept where they are free ( Cook, 1986 ), in rounds over the whole skin: a round takes the
	 * triangles as they lie, so that what is looked at next is near by in memory. */
	strew( rng: Rng, least: number, spacing: ( at: number ) => number = () => least, tries = 5 ): Spot[] {

		const { position: p, index, age, light } = this, n = this.normals, wants = new Float32Array( index.length / 3 ), space = Float32Array.from( age, ( _, i ) => spacing( i ) );
		let sum = 0;
		for ( let f = 0; f < index.length; f += 3 ) {

			const a = index[ f ] * 3, b = index[ f + 1 ] * 3, c = index[ f + 2 ] * 3, ux = p[ b ] - p[ a ], uy = p[ b + 1 ] - p[ a + 1 ], uz = p[ b + 2 ] - p[ a + 2 ], vx = p[ c ] - p[ a ], vy = p[ c + 1 ] - p[ a + 1 ], vz = p[ c + 2 ] - p[ a + 2 ];
			// (where they stand wide apart fewer are tried)
			const s = Math.min( space[ index[ f ] ] || 1e9, space[ index[ f + 1 ] ] || 1e9, space[ index[ f + 2 ] ] || 1e9 ), nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
			sum += wants[ f / 3 ] = s > 1e8 ? 0 : Math.sqrt( nx * nx + ny * ny + nz * nz ) / 2 / ( s * s );

		}
		const rounds = Math.max( 1, Math.ceil( tries ) ), per = tries / rounds, out: Spot[] = [], room: number[] = [];
		let widest = least;
		for ( let i = 0; i < space.length; i ++ ) widest = Math.max( widest, space[ i ] );
		// (what stands already, listed by the cell it stands in; two cells may share a list, which costs a look and changes nothing)
		const cell = widest, mask = ( 1 << Math.max( 8, Math.min( 22, Math.ceil( Math.log2( 1 + sum ) ) ) ) ) - 1, first = new Int32Array( mask + 1 ).fill( - 1 ), next: number[] = [];
		const listOf = ( i: number, j: number, k: number ) => ( Math.imul( i, 73856093 ) ^ Math.imul( j, 19349663 ) ^ Math.imul( k, 83492791 ) ) & mask;
		// (a cell's own list and those it shares a side with are where most darts find their place taken)
		const round = Array.from( { length: 27 }, ( _, i ) => [ i % 3 - 1, Math.floor( i / 3 ) % 3 - 1, Math.floor( i / 9 ) - 1 ] as const ).sort( ( u, v ) => Math.abs( u[ 0 ] ) + Math.abs( u[ 1 ] ) + Math.abs( u[ 2 ] ) - Math.abs( v[ 0 ] ) - Math.abs( v[ 1 ] ) - Math.abs( v[ 2 ] ) );
		const free = ( x: number, y: number, z: number, s: number, i: number, j: number, k: number ): boolean => {

			for ( const [ di, dj, dk ] of round ) for ( let o = first[ listOf( i + di, j + dj, k + dk ) ]; o >= 0; o = next[ o ] ) {

				const e = out[ o ].p, d = Math.min( s, room[ o ] ), ex = e[ 0 ] - x, ey = e[ 1 ] - y, ez = e[ 2 ] - z;
				if ( ex * ex + ey * ey + ez * ez < d * d ) return false;

			}
			return true;

		};
		const dart = ( f: number ): void => {

			const a = index[ f ], b = index[ f + 1 ], c = index[ f + 2 ], r = Math.sqrt( rng() ), q = rng(), wa = 1 - r, wb = r * ( 1 - q ), wc = r * q;
			const at = wa > wb && wa > wc ? a : wb > wc ? b : c, s = space[ at ];
			if ( ! ( s > 0 ) ) return;
			const mix = ( list: Float32Array, k: number ) => wa * list[ a * 3 + k ] + wb * list[ b * 3 + k ] + wc * list[ c * 3 + k ];
			const x = mix( p, 0 ), y = mix( p, 1 ), z = mix( p, 2 ), i = Math.floor( x / cell ), j = Math.floor( y / cell ), k = Math.floor( z / cell );
			if ( ! free( x, y, z, s, i, j, k ) ) return;
			const here = listOf( i, j, k ), nx = mix( n, 0 ), ny = mix( n, 1 ), nz = mix( n, 2 ), l = Math.hypot( nx, ny, nz ) || 1;
			next.push( first[ here ] );
			first[ here ] = out.length;
			room.push( s );
			out.push( { p: [ x, y, z ], n: [ nx / l, ny / l, nz / l ], age: wa * age[ a ] + wb * age[ b ] + wc * age[ c ], light: wa * light[ a ] + wb * light[ b ] + wc * light[ c ], at } );

		};
		for ( let k = 0; k < rounds; k ++ ) {

			let due = rng();
			for ( let f = 0; f < wants.length; f ++ ) {

				due += wants[ f ] * per;
				for ( ; due >= 1; due -- ) dart( f * 3 );

			}

		}
		return out;

	}

	/** Writes it out as part of a colony's surface. */
	write( out: SurfaceMesh, look: Look ): void {

		const { position: p, index, age, light, normals: n } = this, first = out.count, { warmth = 0, own, reach, loose, phase = 0, uv } = look;
		for ( let i = 0; i < this.count; i ++ ) {

			const [ u, v ] = uv ? uv( i ) : [ 0, 0 ];
			out.vertex( [ p[ i * 3 ], p[ i * 3 + 1 ], p[ i * 3 + 2 ] ], [ n[ i * 3 ], n[ i * 3 + 1 ], n[ i * 3 + 2 ] ], u, v, [ Math.max( 0, Math.min( 1, age[ i ] ) ), light[ i ], typeof warmth === 'number' ? warmth : warmth( i ), own ], reach ? reach( i ) : 0, loose ? loose( i ) : 0, phase );

		}
		for ( let i = 0; i < index.length; i ++ ) out.index.push( first + index[ i ] );

	}

}
