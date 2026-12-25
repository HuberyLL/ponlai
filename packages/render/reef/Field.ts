// A body as distances on a fine grid, and the skin drawn over it.
//
// A coral's branches flow into one another where they meet, and a rock's lumps are one stone: no
// tubes stuck together give that. Each limb lays its distance to every point near it into the grid;
// where several come near the same point they are blended, and the skin is drawn where the distance
// passes through nothing (surface nets). Only the blocks of the grid that something comes near to
// exist, so a thicket a metre across costs what its branches cost.
import type { Vec } from '../vegetation/grown/Axis.ts';
import { Hull } from './Hull.ts';

/** points along the side of a block, and of one with the rows of its neighbours round it */
const B = 16, PAD = B + 2;
/** how many blocks a field may reach either way from its middle */
const SPAN = 1024;
/** past this many times the blend, a limb no longer matters to a point */
const REACH = 5;

interface Block {
	i: number;
	j: number;
	k: number;
	/** the sum of what each limb weighs there, e^( - distance / blend ): 1 on the skin of a lone one */
	weight: Float32Array;
	/** the same with each limb's age, and with its lightness */
	age: Float32Array;
	light: Float32Array;
}

/** A line of growth: round, its radius and its age given at each of its points. */
export interface Limb {
	points: readonly Readonly<Vec>[];
	radii: readonly number[];
	ages: readonly number[];
	lightness?: number;
}

export class Field {

	readonly cell: number;
	readonly blend: number;
	private readonly blocks = new Map<number, Block>();
	private readonly near = new Map<number, { block: Block; least: Float32Array; age: Float32Array }>();

	/** `cell`: the grid's step, metres. `blend`: over how much one limb flows into the next, metres. */
	constructor( cell: number, blend: number ) {

		this.cell = cell;
		this.blend = blend;

	}

	private static key( i: number, j: number, k: number ): number {

		return ( ( i + SPAN ) * 2 * SPAN + ( j + SPAN ) ) * 2 * SPAN + ( k + SPAN );

	}

	private block( i: number, j: number, k: number ): Block {

		const key = Field.key( i, j, k );
		let b = this.blocks.get( key );
		if ( ! b ) this.blocks.set( key, b = { i, j, k, weight: new Float32Array( B ** 3 ), age: new Float32Array( B ** 3 ), light: new Float32Array( B ** 3 ) } );
		return b;

	}

	/** Lays a limb into the field. */
	limb( { points, radii, ages, lightness = 1 }: Limb ): void {

		const { cell, blend, near } = this, reach = REACH * blend;
		// (within one limb the nearest of its pieces counts alone: blended with itself it would swell at every point)
		near.clear();
		for ( let s = 0; s < points.length - 1 || s === 0; s ++ ) {

			const a = points[ s ], b = points[ Math.min( s + 1, points.length - 1 ) ], ra = radii[ s ], rb = radii[ Math.min( s + 1, radii.length - 1 ) ], ta = ages[ s ], tb = ages[ Math.min( s + 1, ages.length - 1 ) ];
			const out = Math.max( ra, rb ) + reach, dx = b[ 0 ] - a[ 0 ], dy = b[ 1 ] - a[ 1 ], dz = b[ 2 ] - a[ 2 ], long = dx * dx + dy * dy + dz * dz || 1e-12;
			const i0 = Math.ceil( ( Math.min( a[ 0 ], b[ 0 ] ) - out ) / cell ), i1 = Math.floor( ( Math.max( a[ 0 ], b[ 0 ] ) + out ) / cell );
			const j0 = Math.ceil( ( Math.min( a[ 1 ], b[ 1 ] ) - out ) / cell ), j1 = Math.floor( ( Math.max( a[ 1 ], b[ 1 ] ) + out ) / cell );
			const k0 = Math.ceil( ( Math.min( a[ 2 ], b[ 2 ] ) - out ) / cell ), k1 = Math.floor( ( Math.max( a[ 2 ], b[ 2 ] ) + out ) / cell );
			for ( let bi = Math.floor( i0 / B ); bi <= Math.floor( i1 / B ); bi ++ ) for ( let bj = Math.floor( j0 / B ); bj <= Math.floor( j1 / B ); bj ++ ) for ( let bk = Math.floor( k0 / B ); bk <= Math.floor( k1 / B ); bk ++ ) {

				// (a block none of whose points the piece comes near to is left out)
				const h = B * cell / 2, cx = bi * B * cell + h, cy = bj * B * cell + h, cz = bk * B * cell + h, ct = Math.max( 0, Math.min( 1, ( ( cx - a[ 0 ] ) * dx + ( cy - a[ 1 ] ) * dy + ( cz - a[ 2 ] ) * dz ) / long ) );
				if ( Math.hypot( cx - a[ 0 ] - ct * dx, cy - a[ 1 ] - ct * dy, cz - a[ 2 ] - ct * dz ) > out + h * 1.7321 ) continue;
				const key = Field.key( bi, bj, bk );
				let q = near.get( key );
				if ( ! q ) near.set( key, q = { block: this.block( bi, bj, bk ), least: new Float32Array( B ** 3 ).fill( 1e9 ), age: new Float32Array( B ** 3 ) } );
				const { least, age } = q;
				for ( let i = Math.max( i0, bi * B ); i <= Math.min( i1, bi * B + B - 1 ); i ++ ) for ( let j = Math.max( j0, bj * B ); j <= Math.min( j1, bj * B + B - 1 ); j ++ ) {

					const x = i * cell - a[ 0 ], y = j * cell - a[ 1 ], xy = x * dx + y * dy;
					let at = ( ( i - bi * B ) * B + ( j - bj * B ) ) * B + Math.max( k0, bk * B ) - bk * B;
					for ( let k = Math.max( k0, bk * B ); k <= Math.min( k1, bk * B + B - 1 ); k ++, at ++ ) {

						const z = k * cell - a[ 2 ], t = Math.max( 0, Math.min( 1, ( xy + z * dz ) / long ) ), ex = x - t * dx, ey = y - t * dy, ez = z - t * dz;
						const d = Math.sqrt( ex * ex + ey * ey + ez * ez ) - ra - t * ( rb - ra );
						if ( d < least[ at ] ) {

							least[ at ] = d;
							age[ at ] = ta + t * ( tb - ta );

						}

					}

				}

			}

		}
		for ( const { block, least, age } of near.values() ) for ( let at = 0; at < least.length; at ++ ) {

			if ( least[ at ] > reach ) continue;
			const w = Math.exp( - least[ at ] / blend );
			block.weight[ at ] += w;
			block.age[ at ] += w * age[ at ];
			block.light[ at ] += w * lightness;

		}

	}

	/** Lays in a body given by its distance at a point, in the box from `low` to `high`. `slack`: how much nearer the
	 * skin may be than the distance says, metres; `tone`: its age and its lightness there. */
	body( low: Readonly<Vec>, high: Readonly<Vec>, distance: ( x: number, y: number, z: number ) => number, slack: number, tone: ( x: number, y: number, z: number ) => readonly [ number, number ] = () => [ 0.5, 1 ] ): void {

		const { cell, blend } = this, side = B * cell, half = side / 2, far = half * 1.7321 + slack + REACH * blend;
		const from = low.map( ( v ) => Math.floor( v / side ) ), to = high.map( ( v ) => Math.floor( v / side ) );
		for ( let bi = from[ 0 ]; bi <= to[ 0 ]; bi ++ ) for ( let bj = from[ 1 ]; bj <= to[ 1 ]; bj ++ ) for ( let bk = from[ 2 ]; bk <= to[ 2 ]; bk ++ ) {

			const middle = distance( bi * side + half, bj * side + half, bk * side + half );
			if ( middle > far ) continue;
			// (deep inside no skin is drawn, but what is laid in there must find itself inside)
			const deep = middle < - far, block = this.block( bi, bj, bk );
			let at = 0;
			for ( let i = 0; i < B; i ++ ) for ( let j = 0; j < B; j ++ ) for ( let k = 0; k < B; k ++, at ++ ) {

				const x = ( bi * B + i ) * cell, y = ( bj * B + j ) * cell, z = ( bk * B + k ) * cell, d = deep ? middle : distance( x, y, z );
				if ( d > REACH * blend ) continue;
				const w = Math.exp( Math.min( 40, - d / blend ) ), near = Math.abs( d ) < REACH * blend + 2 * cell, [ age, light ] = near ? tone( x, y, z ) : [ 0.5, 1 ];
				block.weight[ at ] += w;
				block.age[ at ] += w * age;
				block.light[ at ] += w * light;

			}

		}

	}

	/** Takes away what is nearer to a point than its radius: a hole, a bite. `soft`: over how much its rim is rounded, metres. */
	hole( at: Readonly<Vec>, radius: number, soft = this.blend ): void {

		const { cell, blend } = this, out = radius + REACH * soft;
		for ( const b of this.blocks.values() ) {

			const side = B * cell;
			if ( at[ 0 ] + out < b.i * side || at[ 0 ] - out > ( b.i + 1 ) * side || at[ 1 ] + out < b.j * side || at[ 1 ] - out > ( b.j + 1 ) * side || at[ 2 ] + out < b.k * side || at[ 2 ] - out > ( b.k + 1 ) * side ) continue;
			let q = 0;
			for ( let i = 0; i < B; i ++ ) for ( let j = 0; j < B; j ++ ) for ( let k = 0; k < B; k ++, q ++ ) {

				const d = Math.hypot( ( b.i * B + i ) * cell - at[ 0 ], ( b.j * B + j ) * cell - at[ 1 ], ( b.k * B + k ) * cell - at[ 2 ] ) - radius;
				if ( d > REACH * soft || b.weight[ q ] === 0 ) continue;
				// (the larger of the two distances, the skin's and how far the point lies within the hole)
				const w = b.weight[ q ], skin = - blend * Math.log( w ), most = Math.max( skin, - d ), left = Math.exp( - ( most + soft * Math.log1p( Math.exp( - Math.abs( skin + d ) / soft ) ) ) / blend );
				b.age[ q ] *= left / w;
				b.light[ q ] *= left / w;
				b.weight[ q ] = left;

			}

		}

	}

	/** The skin of all that was laid in. */
	hull(): Hull {

		const { cell, blocks } = this, S = PAD, S2 = PAD * PAD;
		const value = new Float32Array( PAD ** 3 ), old = new Float32Array( PAD ** 3 ), light = new Float32Array( PAD ** 3 );
		const position: number[] = [], ages: number[] = [], lights: number[] = [], index: number[] = [], cells = new Map<Block, Int32Array>();
		const corner = [ 0, 1, S, S + 1, S2, S2 + 1, S2 + S, S2 + S + 1 ], edges = [ [ 0, 1 ], [ 2, 3 ], [ 4, 5 ], [ 6, 7 ], [ 0, 2 ], [ 1, 3 ], [ 4, 6 ], [ 5, 7 ], [ 0, 4 ], [ 1, 5 ], [ 2, 6 ], [ 3, 7 ] ];
		/** a block's points with those of the next blocks beyond them, as distances; `from` 0 starts at its own first */
		const gather = ( b: Block, into: Float32Array, what: 'weight' | 'age' | 'light' ) => {

			for ( let di = 0; di <= 1; di ++ ) for ( let dj = 0; dj <= 1; dj ++ ) for ( let dk = 0; dk <= 1; dk ++ ) {

				const q = di + dj + dk === 0 ? b : blocks.get( Field.key( b.i + di, b.j + dj, b.k + dk ) );
				for ( let i = di ? B : 0; i < ( di ? B + 1 : B ); i ++ ) for ( let j = dj ? B : 0; j < ( dj ? B + 1 : B ); j ++ ) for ( let k = dk ? B : 0; k < ( dk ? B + 1 : B ); k ++ ) {

					const at = ( i * S + j ) * S + k, from = ( ( i - di * B ) * B + ( j - dj * B ) ) * B + k - dk * B;
					into[ at ] = q ? q[ what ][ from ] : 0;

				}

			}

		};
		for ( const b of blocks.values() ) {

			gather( b, value, 'weight' );
			let any = false, all = true;
			for ( let i = 0; i <= B; i ++ ) for ( let j = 0; j <= B; j ++ ) for ( let k = 0; k <= B; k ++ ) {

				if ( value[ ( i * S + j ) * S + k ] >= 1 ) any = true;
				else all = false;

			}
			if ( ! any || all ) continue;
			gather( b, old, 'age' );
			gather( b, light, 'light' );
			const own = new Int32Array( B ** 3 ).fill( - 1 );
			let n = 0;
			const d = new Float64Array( 8 );
			for ( let i = 0; i < B; i ++ ) for ( let j = 0; j < B; j ++ ) for ( let k = 0; k < B; k ++, n ++ ) {

				const base = ( i * S + j ) * S + k;
				let inside = 0;
				for ( let c = 0; c < 8; c ++ ) if ( value[ base + corner[ c ] ] >= 1 ) inside ++;
				if ( inside === 0 || inside === 8 ) continue;
				for ( let c = 0; c < 8; c ++ ) {

					const w = value[ base + corner[ c ] ];
					d[ c ] = w > 1e-8 ? - Math.log( w ) : 18;

				}
				let x = 0, y = 0, z = 0, hits = 0;
				for ( const [ p, q ] of edges ) {

					if ( ( d[ p ] <= 0 ) === ( d[ q ] <= 0 ) ) continue;
					const t = d[ p ] / ( d[ p ] - d[ q ] );
					// (a corner's number holds its three steps: k in the lowest bit, then j, then i)
					x += ( p >> 2 ) + t * ( ( q >> 2 ) - ( p >> 2 ) );
					y += ( p >> 1 & 1 ) + t * ( ( q >> 1 & 1 ) - ( p >> 1 & 1 ) );
					z += ( p & 1 ) + t * ( ( q & 1 ) - ( p & 1 ) );
					hits ++;

				}
				let w = 0, a = 0, l = 0;
				for ( let c = 0; c < 8; c ++ ) {

					w += value[ base + corner[ c ] ];
					a += old[ base + corner[ c ] ];
					l += light[ base + corner[ c ] ];

				}
				own[ n ] = position.length / 3;
				position.push( ( b.i * B + i + x / hits ) * cell, ( b.j * B + j + y / hits ) * cell, ( b.k * B + k + z / hits ) * cell );
				ages.push( a / w );
				lights.push( l / w );

			}
			cells.set( b, own );

		}
		/** the skin's point in a cell, which may lie one step before the block */
		const pointOf = ( b: Block, i: number, j: number, k: number ): number => {

			const di = i < 0 ? - 1 : 0, dj = j < 0 ? - 1 : 0, dk = k < 0 ? - 1 : 0, q = di || dj || dk ? blocks.get( Field.key( b.i + di, b.j + dj, b.k + dk ) ) : b, own = q && cells.get( q );
			return own ? own[ ( ( i - di * B ) * B + ( j - dj * B ) ) * B + k - dk * B ] : - 1;

		};
		const quad = ( a: number, b: number, c: number, d: number, turned: boolean ) => {

			if ( a < 0 || b < 0 || c < 0 || d < 0 ) return;
			if ( turned ) index.push( a, c, b, a, d, c );
			else index.push( a, b, c, a, c, d );

		};
		// (an edge of the grid that the skin cuts is one of its own block's cells': no other block need be looked at)
		for ( const b of cells.keys() ) {

			gather( b, value, 'weight' );
			for ( let i = 0; i < B; i ++ ) for ( let j = 0; j < B; j ++ ) for ( let k = 0; k < B; k ++ ) {

				const at = ( i * S + j ) * S + k, inside = value[ at ] >= 1;
				if ( inside !== ( value[ at + S2 ] >= 1 ) ) quad( pointOf( b, i, j - 1, k - 1 ), pointOf( b, i, j, k - 1 ), pointOf( b, i, j, k ), pointOf( b, i, j - 1, k ), ! inside );
				if ( inside !== ( value[ at + S ] >= 1 ) ) quad( pointOf( b, i - 1, j, k - 1 ), pointOf( b, i - 1, j, k ), pointOf( b, i, j, k ), pointOf( b, i, j, k - 1 ), ! inside );
				if ( inside !== ( value[ at + 1 ] >= 1 ) ) quad( pointOf( b, i - 1, j - 1, k ), pointOf( b, i, j - 1, k ), pointOf( b, i, j, k ), pointOf( b, i - 1, j, k ), ! inside );

			}

		}
		return new Hull( Float32Array.from( position ), Uint32Array.from( index ), Float32Array.from( ages ), Float32Array.from( lights ) );

	}

}
