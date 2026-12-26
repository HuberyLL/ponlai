// A window of a rock as a mesh: the blocks that stand (Mass.ts), worn, weathered and given their skin.
//
// The window is a box of cells of a lattice anchored to the world, each filled with rock by the share
// of it the blocks fill, so that a flat face stays flat. Wear is a blur of that: its middle level lies
// back from corners and edges, where most air reaches the rock, the more the sharper they are. It would
// also fill the inner corners, which no weather does, so there the unworn face stands. Relief moves the
// face by millimetres to centimetres (Relief.ts). The mesh is a surface net: one point in each cell the
// face runs through.
//
// The lattice carries the blocks and their wear; what is finer than it (small chips, holes, rills, grain)
// and the skin are read on the net's cells divided further, which costs a small part of a finer lattice.
//
// Two windows side by side read the same points and the same blocks and meet without a crack, so a
// large rock is grown in pieces, several at once.
import { noise3, smoothstep } from '../util/noise.ts';
import { type Body, Mass, type MassNumbers, chance } from './Mass.ts';
import { type ReliefNumbers, type Sheet, relief, reliefReach, sheetReach, slabs } from './Relief.ts';

export interface WearNumbers {
	/** the radius a fresh edge is rounded to and the radius a worn one is, metres */
	fresh: number;
	worn: number;
	/** how much of the rock is worn, 0 to 1, and the length over which that changes, metres */
	share: number;
	length: number;
}

export interface RockNumbers {
	mass: MassNumbers;
	/** a cliff's slabs, up to metres thick: they move the rock before it wears, while relief moves its worn face, and must
	 * therefore be thinner than an edge is round */
	slabs?: readonly Sheet[];
	wear: WearNumbers;
	relief: ReliefNumbers;
}

/** What a point of the face knows of its place, for the skin (Skin.ts). */
export interface Spot {
	x: number;
	y: number;
	z: number;
	nx: number;
	ny: number;
	nz: number;
	/** how hollow the rock is round it, at about 1.5 cm, 5 cm and 20 cm: above 0 in a hollow, below on a ridge */
	hollow: [ number, number, number ];
	/** its height across the beds, metres, and the keys of its largest block and its smallest */
	across: number;
	block: number;
	piece: number;
	/** how worn it is, 0 to 1 */
	worn: number;
	/** how much of the point is a crack's dark line, 0 to 1 */
	crack: number;
	/** how wet its place is by itself, 0 to 1 (loose ground; rock goes by its own numbers) */
	wet: number;
	/** how far apart the mesh's points are, metres: they can show no finer pattern */
	cell: number;
}

/** Writes a spot's colour (linear), its roughness, how wet it is and how much moss it holds to `out`. */
export type Skin = ( spot: Spot, out: Float64Array ) => void;
export const SKIN_VALUES = 6;

/** Cracks stand open only this near the body's face: deeper in they are shut by the weight on them. The least, metres,
 * and how many times the widest crack's opening. */
const DEEP = 0.45, DEEP_WIDE = 5;

export interface RockMesh {
	position: Float32Array;
	normal: Float32Array;
	/** SKIN_VALUES a point */
	skin: Float32Array;
	index: Uint32Array;
}

/** Low cell and number of cells along x, y and z. */
export type Window = readonly [ number, number, number, number, number, number ];

/** A coarse lattice over a window, read between its points. */
class Coarse {

	readonly data: Float32Array;
	private readonly step: number;
	private readonly low: readonly [ number, number, number ];
	private readonly size: readonly [ number, number, number ];
	private readonly nx: number;
	private readonly ny: number;

	constructor( step: number, low: readonly [ number, number, number ], size: readonly [ number, number, number ] ) {

		this.step = step;
		this.low = low;
		this.size = size;
		this.nx = size[ 0 ];
		this.ny = size[ 1 ];
		this.data = new Float32Array( size[ 0 ] * size[ 1 ] * size[ 2 ] );

	}

	fill( f: ( x: number, y: number, z: number ) => number ): this {

		const { step, low, size, data } = this;
		for ( let k = 0, n = 0; k < size[ 2 ]; k ++ ) for ( let j = 0; j < size[ 1 ]; j ++ ) for ( let i = 0; i < size[ 0 ]; i ++, n ++ ) data[ n ] = f( ( low[ 0 ] + i ) * step, ( low[ 1 ] + j ) * step, ( low[ 2 ] + k ) * step );
		return this;

	}

	at( x: number, y: number, z: number ): number {

		const { data, nx, ny } = this, nxy = nx * ny, s = 1 / this.step;
		const u = Math.min( Math.max( x * s - this.low[ 0 ], 0 ), nx - 1.001 ), v = Math.min( Math.max( y * s - this.low[ 1 ], 0 ), ny - 1.001 ), w = Math.min( Math.max( z * s - this.low[ 2 ], 0 ), this.size[ 2 ] - 1.001 );
		const i = u | 0, j = v | 0, k = w | 0, a = u - i, b = v - j, c = w - k, n = i + j * nx + k * nxy;
		const p = data[ n ] + ( data[ n + 1 ] - data[ n ] ) * a, q = data[ n + nx ] + ( data[ n + nx + 1 ] - data[ n + nx ] ) * a;
		const r = data[ n + nxy ] + ( data[ n + nxy + 1 ] - data[ n + nxy ] ) * a, t = data[ n + nxy + nx ] + ( data[ n + nxy + nx + 1 ] - data[ n + nxy + nx ] ) * a;
		const e = p + ( q - p ) * b;
		return e + ( r + ( t - r ) * b - e ) * c;

	}

}

function kernel( s: number ): Float64Array {

	const r = Math.max( 1, Math.ceil( s * 2.6 ) ), k = new Float64Array( 2 * r + 1 );
	let t = 0;
	for ( let i = - r; i <= r; i ++ ) t += k[ i + r ] = Math.exp( - i * i / ( 2 * s * s ) );
	return k.map( ( v ) => v / t );

}

/** Blurs a box of values by `s` cells, along one axis after the other. */
function blur( a: Float32Array, nx: number, ny: number, nz: number, s: number ): Float32Array {

	const K = kernel( s ), r = ( K.length - 1 ) / 2, nxy = nx * ny;
	const spare = new Float32Array( a.length );
	let from: Float32Array = a, to: Float32Array = new Float32Array( a.length );
	for ( const [ stride, n ] of [ [ 1, nx ], [ nx, ny ], [ nxy, nz ] ] ) {

		// (whole rows of x at a time, so the passes across y and z run along memory too)
		const lines = a.length / n;
		if ( stride === 1 ) {

			for ( let l = 0; l < lines; l ++ ) for ( let i = 0, o = l * nx; i < nx; i ++ ) {

				let v = 0;
				for ( let q = - r; q <= r; q ++ ) {

					const p = i + q;
					v += K[ q + r ] * from[ o + ( p < 0 ? 0 : p >= nx ? nx - 1 : p ) ];

				}
				to[ o + i ] = v;

			}

		} else {

			to.fill( 0 );
			const outer = stride === nx ? nz : ny, step = stride === nx ? nxy : nx;
			for ( let o = 0; o < outer; o ++ ) for ( let i = 0; i < n; i ++ ) {

				const t = o * step + i * stride;
				for ( let q = - r; q <= r; q ++ ) {

					const p = i + q, f = o * step + ( p < 0 ? 0 : p >= n ? n - 1 : p ) * stride, w = K[ q + r ];
					for ( let x = 0; x < nx; x ++ ) to[ t + x ] += w * from[ f + x ];

				}

			}

		}
		const next = from === a ? spare : from;
		from = to;
		to = next;

	}
	return from;

}

/** How far outside an even face a point lies whose blurred rock is `v`, in units of the blur. */
function outside( v: number ): number {

	const t = 1 - 2 * v;
	if ( t > 0.999 ) return 3.3;
	if ( t < - 0.999 ) return - 3.3;
	const l = Math.log( 1 - t * t ), k = 4.3307 + l / 2, e = Math.sqrt( Math.sqrt( k * k - l / 0.147 ) - k );
	return ( t < 0 ? - e : e ) * 1.41421356;

}

/** A rock to grow: its numbers, its body and its skin, and its blocks if somebody has them already. */
export interface Rock { numbers: RockNumbers; body: Body; skin: Skin; mass?: Mass }

/** The lattice of a window with room round it for what is blurred: its first cell and how many there are along x, y and z. */
type Lattice = readonly [ number, number, number, number, number, number ];

/** How wide a rock's wear is at an edge of either kind, in cells, and how far from its face its relief is reckoned, metres. */
function widths( { wear, relief: rough }: RockNumbers, h: number ): { s1: number; s2: number; band: number } {

	const s1 = Math.max( wear.fresh / h, 1.05 );
	return { s1, s2: Math.max( wear.worn / h, s1 ), band: reliefReach( rough ) + 2.5 * h };

}

/** A rock on a window's lattice, worn and moved by its relief, with what its face's points need to know of it. */
interface Worn {
	numbers: RockNumbers;
	mass: Mass;
	skin: Skin;
	/** how far outside its face each cell lies, metres; how much of it is rock, and how much of it a crack; its smallest block and its largest */
	field: Float32Array;
	rock: Float32Array;
	gap: Float32Array | null;
	block: Int32Array;
	first: Int32Array;
	fill: Filling;
	/** how worn a place is, 0 to 1 */
	wornAt( x: number, y: number, z: number ): number;
	/** how far out of the body lies what stands at a place, which its slab may have moved there; where that is in the bent space is `q` */
	from( x: number, y: number, z: number ): number;
	q: Float64Array;
	/** whether a place is in one of its larger blocks */
	holds( x: number, y: number, z: number ): boolean;
}

/** Wears a rock on a lattice. Where it has no face there it is `air` or `rock` throughout. */
function wearRock( { numbers, body, skin, mass: known }: Rock, seed: number, h: number, [ i0, j0, k0, nx, ny, nz ]: Lattice ): Worn | 'air' | 'rock' {

	const { wear, relief: rough } = numbers, mass = known ?? new Mass( numbers.mass, body, seed ), cuts = numbers.mass.cuts, { s1, s2, band } = widths( numbers, h ), nxy = nx * ny, total = nxy * nz;

	// the slow fields on a coarser lattice of the world
	const step = 4 * h, box = ( [ i0, j0, k0 ] as const ).map( ( v ) => Math.floor( v / 4 ) - 1 ) as [ number, number, number ];
	const count = ( [ nx, ny, nz ] as const ).map( ( n ) => Math.ceil( n / 4 ) + 4 ) as [ number, number, number ];
	const shell = new Coarse( step, box, count ).fill( body );
	let least = Infinity;
	for ( const v of shell.data ) if ( v < least ) least = v;
	const thick = numbers.slabs ?? [], far = sheetReach( thick );
	if ( least > numbers.mass.trim + h + far ) return 'air';
	const q = new Float64Array( 3 ), bent = [ 0, 1, 2 ].map( () => new Coarse( step, box, count ) );
	for ( let k = 0, n = 0; k < count[ 2 ]; k ++ ) for ( let j = 0; j < count[ 1 ]; j ++ ) for ( let i = 0; i < count[ 0 ]; i ++, n ++ ) {

		mass.bend( ( box[ 0 ] + i ) * step, ( box[ 1 ] + j ) * step, ( box[ 2 ] + k ) * step, q );
		for ( let a = 0; a < 3; a ++ ) bent[ a ].data[ n ] = q[ a ];

	}

	// The slabs move the rock along the way the body faces: a point holds now what stood as far outside it as its slab stands
	// back. `was` finds that point, in the space before the cracks are bent, and says how far out of the body it lies.
	const way = thick.length === 0 ? [] : [ 0, 1, 2 ].map( () => new Coarse( step, box, count ) ), slab = new Float64Array( 3 ), p = new Float64Array( 3 );
	if ( thick.length > 0 ) for ( let k = 0, n = 0; k < count[ 2 ]; k ++ ) for ( let j = 0; j < count[ 1 ]; j ++ ) for ( let i = 0; i < count[ 0 ]; i ++, n ++ ) {

		const x = ( box[ 0 ] + i ) * step, y = ( box[ 1 ] + j ) * step, z = ( box[ 2 ] + k ) * step;
		const a = body( x + step, y, z ) - body( x - step, y, z ), b = body( x, y + step, z ) - body( x, y - step, z ), c = body( x, y, z + step ) - body( x, y, z - step ), l = Math.hypot( a, b, c ) || 1;
		way[ 0 ].data[ n ] = a / l;
		way[ 1 ].data[ n ] = b / l;
		way[ 2 ].data[ n ] = c / l;

	}
	const moved = ( x: number, y: number, z: number, back: number ): void => {

		p[ 0 ] = x;
		p[ 1 ] = y;
		p[ 2 ] = z;
		if ( back !== 0 ) for ( let a = 0; a < 3; a ++ ) p[ a ] += way[ a ].at( x, y, z ) * back;

	};
	const was = ( x: number, y: number, z: number, back: number ): number => {

		moved( x, y, z, back );
		for ( let a = 0; a < 3; a ++ ) q[ a ] = bent[ a ].at( p[ 0 ], p[ 1 ], p[ 2 ] );
		return shell.at( p[ 0 ], p[ 1 ], p[ 2 ] );

	};
	const back = ( x: number, y: number, z: number ): number => {

		if ( thick.length === 0 ) return 0;
		slabs( thick, seed, x, y, z, h, slab );
		return slab[ 0 ];

	};

	// how much of each cell is rock, and the block it is in
	const rock = new Float32Array( total ), gap = new Float32Array( total ), block = new Int32Array( total ), first = new Int32Array( total ), fill = new Filling( mass, h );
	const { trim } = numbers.mass, inside = - mass.sure( 0 ) - far;
	let gaps = false;
	for ( let k = 0, n = 0; k < nz; k ++ ) for ( let j = 0; j < ny; j ++ ) {

		const y = ( j0 + j ) * h, z = ( k0 + k ) * h;
		fill.row();
		for ( let i = 0; i < nx; i ++, n ++ ) {

			const x = ( i0 + i ) * h, here = shell.at( x, y, z );
			if ( here > trim + h + far ) continue;
			const cliff = thick.length > 0 && here > inside, out = was( x, y, z, cliff ? back( x, y, z ) : 0 );
			if ( out <= trim + h ) {

				rock[ n ] = fill.at( p[ 0 ], p[ 1 ], p[ 2 ], q, out );
				if ( fill.gap > 0 ) {

					gap[ n ] = fill.gap;
					gaps = true;

				}
				block[ n ] = fill.block;
				first[ n ] = fill.first;

			}
			// (a cell that a slab's border runs through is part this slab, part the next)
			if ( ! cliff || slab[ 2 ] >= 1 ) continue;
			const other = was( x, y, z, slab[ 1 ] ), next = other > trim + h ? 0 : fill.at( p[ 0 ], p[ 1 ], p[ 2 ], q, other );
			if ( rock[ n ] === 0 && next > 0 ) {

				block[ n ] = fill.block;
				first[ n ] = fill.first;

			}
			rock[ n ] = rock[ n ] * slab[ 2 ] + next * ( 1 - slab[ 2 ] );

		}

	}

	// worn
	const fresh = blur( rock, nx, ny, nz, s1 ), worn = s2 > s1 * 1.05 ? blur( rock, nx, ny, nz, s2 ) : fresh, gaping = gaps ? blur( gap, nx, ny, nz, s1 ) : null;
	const field = new Float32Array( total ), offset = chance( seed, 71 ) * 200;
	const wornAt = ( x: number, y: number, z: number ): number => smoothstep( - 0.45, 0.45, noise3( x / wear.length + offset, y / wear.length, z / wear.length - offset ) + ( wear.share * 2 - 1 ) * 0.9 );
	const even = new Float32Array( total );
	for ( let k = 0, n = 0; k < nz; k ++ ) for ( let j = 0; j < ny; j ++ ) for ( let i = 0; i < nx; i ++, n ++ ) {

		const a = fresh[ n ], b = worn[ n ];
		if ( ( a > 0.9995 && b > 0.9995 ) || ( a < 0.0005 && b < 0.0005 ) ) {

			even[ n ] = a > 0.5 ? - band - h : band + h;
			continue;

		}
		// (the narrow blur knows no depth beyond three of its radii: from there on the wide one's holds)
		const t = wornAt( ( i0 + i ) * h, ( j0 + j ) * h, ( k0 + k ) * h ), o = outside( a ), wide = outside( b ) * s2 * h, f = o * s1 * h + ( wide - o * s1 * h ) * smoothstep( 1.7, 2.7, Math.abs( o ) );
		even[ n ] = Math.max( f, f + ( wide - f ) * t );

	}
	// Relief moves the face along the way it looks, so it is read on the face, at the point nearest to each cell near it. Read
	// at the cell itself, deep relief would eat holes into the rock behind the face; and a blur tells depth for a few cells only.
	const face = new Face( even, nx, ny, nz, h, band ), w = new Float64Array( 3 ), relieved = new Float32Array( total ).fill( NaN );
	for ( let n = 0; n < total; n ++ ) field[ n ] = even[ n ] < 0 ? - band - h : band + h;
	for ( let c = 0; c < face.cells.length; c ++ ) {

		const n = face.cells[ c ], d = face.nearest( n, w ), x = i0 * h + w[ 0 ], y = j0 * h + w[ 1 ], z = k0 * h + w[ 2 ];
		relieved[ n ] = relief( rough, seed, x, y, z, mass.layer( x, y, z ), h, wornAt( x, y, z ) );
		field[ n ] = d - relieved[ n ];

	}
	ease( field, relieved, face.cells, nx, nxy, 1.3 * h );
	// An open crack is cut out last: relief is the face's, and would widen a crack into a hole. It opens only where it meets
	// the face: a parting that runs just below one leaves it whole.
	if ( gaping ) for ( let c = 0; c < face.cells.length; c ++ ) {

		const n = face.cells[ c ];
		if ( gaping[ n ] <= 0.0005 ) continue;
		face.nearest( n, w );
		const m = Math.min( nx - 1, Math.max( 0, Math.round( w[ 0 ] / h ) ) ) + Math.min( ny - 1, Math.max( 0, Math.round( w[ 1 ] / h ) ) ) * nx + Math.min( nz - 1, Math.max( 0, Math.round( w[ 2 ] / h ) ) ) * nxy;
		// (a leaning crack meets the face a little to the side of the nearest point)
		let mouth = gaping[ m ];
		for ( const o of [ 1, nx, nxy ] ) mouth = Math.max( mouth, gaping[ m - o ] ?? 0, gaping[ m + o ] ?? 0, gaping[ m - 2 * o ] ?? 0, gaping[ m + 2 * o ] ?? 0 );
		const open = - outside( Math.min( gaping[ n ], mouth ) ) * s1 * h;
		if ( open > field[ n ] ) field[ n ] = open;

	}
	if ( gaping ) for ( let n = 0; n < total; n ++ ) if ( field[ n ] === - band - h && gaping[ n ] > 0.0005 ) field[ n ] = Math.max( field[ n ], - outside( gaping[ n ] ) * s1 * h );
	if ( face.cells.length === 0 ) return even[ total >> 1 ] > 0 ? 'air' : 'rock';
	return {
		numbers, mass, skin, field, rock, gap: gaps ? gap : null, block, first, fill, wornAt, q,
		from: ( x, y, z ) => was( x, y, z, back( x, y, z ) ),
		holds( x, y, z ) {

			moved( x, y, z, back( x, y, z ) );
			return mass.solid( p[ 0 ], p[ 1 ], p[ 2 ], Math.min( 2, cuts.length ) );

		},
	};

}

/** Grows the rock in one window, each side of a cell of its net divided into `fine`. Null where it has no
 * face there. With `other` it is what stands in both of two rocks, in one net: each has its own face where it is the
 * one that ends, as where water has worn a hollow into what frost breaks up from outside. */
export function growRock( numbers: RockNumbers, body: Body, skin: Skin, seed: number, voxel: number, window: Window, fine = 1, known?: Mass, other?: Rock ): RockMesh | null {

	const kinds: Rock[] = [ { numbers, body, skin, mass: known } ], h = voxel;
	if ( other ) kinds.push( other );
	const pad = Math.max( ...kinds.map( ( r ) => { const { s2, band } = widths( r.numbers, h ); return Math.ceil( Math.max( s2 * 2.6 + band / h, Math.min( 24, 0.045 / h ) ) ) + 2; } ) );
	const [ ci, cj, ck, mi, mj, mk ] = window, i0 = ci - pad, j0 = cj - pad, k0 = ck - pad;
	const nx = mi + 1 + 2 * pad, ny = mj + 1 + 2 * pad, nz = mk + 1 + 2 * pad, nxy = nx * ny, total = nxy * nz, rocks: Worn[] = [];
	for ( const r of kinds ) {

		const w = wearRock( r, seed, h, [ i0, j0, k0, nx, ny, nz ] );
		if ( w === 'air' ) return null;
		if ( w !== 'rock' ) rocks.push( w );

	}
	if ( rocks.length === 0 ) return null;
	const field = rocks[ 0 ].field.slice();
	for ( const r of rocks.slice( 1 ) ) for ( let n = 0; n < total; n ++ ) if ( r.field[ n ] > field[ n ] ) field[ n ] = r.field[ n ];

	// the net: a point in each cell the face runs through, from two cells before the window's first to one
	// after its last; the outermost faces are there for the normals alone
	const wx = mi + 3, wy = mj + 3, wz = mk + 3, point = new Int32Array( wx * wy * wz ).fill( - 1 ), P: number[] = [], C: number[] = [];
	const at = ( i: number, j: number, k: number ): number => i + pad - 2 + ( j + pad - 2 ) * nx + ( k + pad - 2 ) * nxy;
	for ( let k = 0; k < wz; k ++ ) for ( let j = 0; j < wy; j ++ ) for ( let i = 0; i < wx; i ++ ) {

		const n = at( i, j, k );
		let signs = 0;
		for ( let c = 0; c < 8; c ++ ) if ( field[ n + ( c & 1 ) + ( c >> 1 & 1 ) * nx + ( c >> 2 ) * nxy ] < 0 ) signs |= 1 << c;
		if ( signs === 0 || signs === 255 ) continue;
		let x = 0, y = 0, z = 0, e = 0;
		for ( let c = 0; c < 8; c ++ ) for ( let a = 1; a < 8; a <<= 1 ) {

			if ( c & a || ( signs >> c & 1 ) === ( signs >> ( c | a ) & 1 ) ) continue;
			const p = field[ n + ( c & 1 ) + ( c >> 1 & 1 ) * nx + ( c >> 2 ) * nxy ], o = c | a, r = field[ n + ( o & 1 ) + ( o >> 1 & 1 ) * nx + ( o >> 2 ) * nxy ], t = p / ( p - r );
			x += ( c & 1 ) + ( a === 1 ? t : 0 );
			y += ( c >> 1 & 1 ) + ( a === 2 ? t : 0 );
			z += ( c >> 2 ) + ( a === 4 ? t : 0 );
			e ++;

		}
		point[ i + j * wx + k * wx * wy ] = P.length / 3;
		P.push( x / e, y / e, z / e );
		C.push( n );

	}
	const corners = C.length;
	if ( corners === 0 ) return null;

	// its faces: those of the window first, then the outermost ones
	const inner: number[] = [], outer: number[] = [];
	for ( let k = 1; k < wz; k ++ ) for ( let j = 1; j < wy; j ++ ) for ( let i = 1; i < wx; i ++ ) {

		const n = at( i, j, k ), f = field[ n ] < 0, c = i + j * wx + k * wx * wy, Y = wx, Z = wx * wy, to = i > 1 && j > 1 && k > 1 && i < wx - 1 && j < wy - 1 && k < wz - 1 ? inner : outer;
		const quad = ( a: number, b: number, c: number, d: number ): void => {

			if ( a < 0 || b < 0 || c < 0 || d < 0 ) return;
			if ( f ) to.push( a, b, c, d );
			else to.push( a, d, c, b );

		};
		if ( f !== field[ n + 1 ] < 0 ) quad( point[ c - Y - Z ], point[ c - Z ], point[ c ], point[ c - Y ] );
		if ( f !== field[ n + nx ] < 0 ) quad( point[ c - Z - 1 ], point[ c - 1 ], point[ c ], point[ c - Z ] );
		if ( f !== field[ n + nxy ] < 0 ) quad( point[ c - 1 - Y ], point[ c - Y ], point[ c ], point[ c - 1 ] );

	}
	if ( inner.length === 0 ) return null;

	// how hollow the rock is round a point, at three sizes
	for ( const { rock, gap } of rocks ) if ( gap ) for ( let n = 0; n < total; n ++ ) rock[ n ] *= 1 - gap[ n ];
	const rock = rocks.length > 1 ? rocks[ 0 ].rock.map( ( v, n ) => Math.min( v, rocks[ 1 ].rock[ n ] ) ) : rocks[ 0 ].rock;
	const near = blur( rock, nx, ny, nz, Math.min( Math.max( ...rocks.map( ( r ) => widths( r.numbers, h ).s1 ), 0.015 / h ), pad / 2.6 ) );
	const wideStep = Math.max( 0.05, h ), wideLow = ( [ ci, cj, ck ] as const ).map( ( v ) => Math.floor( v * h / wideStep ) - 14 ) as [ number, number, number ];
	const wideSize = ( [ mi, mj, mk ] as const ).map( ( n ) => Math.ceil( n * h / wideStep ) + 29 ) as [ number, number, number ];
	const filled = new Coarse( wideStep, wideLow, wideSize ).fill( ( x, y, z ) => rocks.every( ( r ) => r.holds( x, y, z ) ) ? 1 : 0 );
	const mid = new Coarse( wideStep, wideLow, wideSize ), wide = new Coarse( wideStep, wideLow, wideSize );
	mid.data.set( blur( filled.data, wideSize[ 0 ], wideSize[ 1 ], wideSize[ 2 ], 1.1 ) );
	wide.data.set( blur( filled.data, wideSize[ 0 ], wideSize[ 1 ], wideSize[ 2 ], 4 ) );

	// what each corner knows: its place and normal, how hollow it is close by, its relief; its rock, and its blocks
	const K = 8, corner = new Float32Array( corners * K ), piece = new Int32Array( corners ), large = new Int32Array( corners ), whose = new Uint8Array( corners );
	for ( let v = 0; v < corners; v ++ ) {

		const n = C[ v ], a = P[ v * 3 ], b = P[ v * 3 + 1 ], c = P[ v * 3 + 2 ], i = n % nx, j = Math.floor( n / nx ) % ny, k = Math.floor( n / nxy );
		let gx = 0, gy = 0, gz = 0, hollow = 0, most = - 1, more = 0;
		for ( let o = 0; o < 8; o ++ ) {

			const m = n + ( o & 1 ) + ( o >> 1 & 1 ) * nx + ( o >> 2 ) * nxy, w = ( o & 1 ? a : 1 - a ) * ( o & 2 ? b : 1 - b ) * ( o & 4 ? c : 1 - c );
			gx += w * ( field[ m + 1 ] - field[ m - 1 ] );
			gy += w * ( field[ m + nx ] - field[ m - nx ] );
			gz += w * ( field[ m + nxy ] - field[ m - nxy ] );
			hollow += w * near[ m ];
			if ( rocks.length > 1 ) more += w * ( rocks[ 1 ].field[ m ] - rocks[ 0 ].field[ m ] );

		}
		whose[ v ] = more > 0 ? 1 : 0;
		const { mass, numbers: { relief: rough }, wornAt, rock: own, block, first } = rocks[ whose[ v ] ];
		for ( let o = 0; o < 8; o ++ ) {

			const m = n + ( o & 1 ) + ( o >> 1 & 1 ) * nx + ( o >> 2 ) * nxy, w = ( o & 1 ? a : 1 - a ) * ( o & 2 ? b : 1 - b ) * ( o & 4 ? c : 1 - c );
			if ( own[ m ] <= 0 || w <= most ) continue;
			most = w;
			piece[ v ] = mass.key( block[ m ] );
			large[ v ] = mass.key( first[ m ] );

		}
		const l = Math.hypot( gx, gy, gz ) || 1, x = ( i0 + i + a ) * h, y = ( j0 + j + b ) * h, z = ( k0 + k + c ) * h;
		corner.set( [ x, y, z, gx / l, gy / l, gz / l, hollow * 2 - 1, relief( rough, seed, x, y, z, mass.layer( x, y, z ), h, wornAt( x, y, z ) ) ], v * K );

	}

	const { data, from, faces, shown } = divided( corner, K, inner, outer, fine ), points = data.length / K;
	// the relief the lattice was too coarse for, along the normal; and how that turns the normals
	const position = new Float32Array( points * 3 ), plain = new Float32Array( points * 3 ), line = new Float32Array( points ), cell = h / fine;
	for ( let v = 0; v < points; v ++ ) {

		const o = v * K, x = data[ o ], y = data[ o + 1 ], z = data[ o + 2 ], l = 1 / ( Math.hypot( data[ o + 3 ], data[ o + 4 ], data[ o + 5 ] ) || 1 );
		const { numbers: { relief: rough, mass: { cuts } }, mass, wornAt, fill, q, from: out } = rocks[ whose[ from[ v ] ] ];
		for ( let a = 0; a < 3; a ++ ) data[ o + 3 + a ] *= l;
		let more = relief( rough, seed, x, y, z, mass.layer( x, y, z ), cell, wornAt( x, y, z ), h ) - data[ o + 7 ];
		if ( cuts.length > 0 ) {

			fill.seam( q, out( x, y, z ), mass.upright( data[ o + 3 ], data[ o + 4 ], data[ o + 5 ] ) );
			const { away, open } = fill, wide = open + 0.7 * cell;
			if ( away < 3 * wide ) {

				// (a groove where the crack is too narrow to be cut out; its line is as dark as it is wide against the cell)
				more -= Math.min( 4 * open, 0.03 ) * ( 1 - smoothstep( 0.35 * h, 0.7 * h, open ) ) * ( 1 - smoothstep( 0, wide, away ) );
				line[ v ] = Math.min( 1, ( 2 * open + 0.0012 ) / cell ) * ( 1 - smoothstep( 0.4 * wide, 1.6 * wide, away ) );

			}

		}
		for ( let a = 0; a < 3; a ++ ) {

			plain[ v * 3 + a ] = data[ o + a ];
			position[ v * 3 + a ] = data[ o + a ] + more * data[ o + 3 + a ];

		}

	}
	const before = facing( plain, faces ), after = facing( position, faces );

	const normal = new Float32Array( points * 3 ), values = new Float32Array( points * SKIN_VALUES ), out = new Float64Array( SKIN_VALUES ), u = new Float64Array( 3 );
	const spot: Spot = { x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, hollow: [ 0, 0, 0 ], across: 0, block: 0, piece: 0, worn: 0, crack: 0, wet: 0, cell };
	for ( let v = 0; v < points; v ++ ) {

		const o = v * K, x = position[ v * 3 ], y = position[ v * 3 + 1 ], z = position[ v * 3 + 2 ], { mass, skin, wornAt, q, from: lay } = rocks[ whose[ from[ v ] ] ];
		const a = data[ o + 3 ] + after[ v * 3 ] - before[ v * 3 ], b = data[ o + 4 ] + after[ v * 3 + 1 ] - before[ v * 3 + 1 ], c = data[ o + 5 ] + after[ v * 3 + 2 ] - before[ v * 3 + 2 ], l = Math.hypot( a, b, c ) || 1;
		normal[ v * 3 ] = a / l;
		normal[ v * 3 + 1 ] = b / l;
		normal[ v * 3 + 2 ] = c / l;
		// (the skin goes by the way the face looks, not by the grain on it)
		spot.nx = data[ o + 3 ];
		spot.ny = data[ o + 4 ];
		spot.nz = data[ o + 5 ];
		spot.x = x;
		spot.y = y;
		spot.z = z;
		spot.hollow[ 0 ] = data[ o + 6 ];
		spot.hollow[ 1 ] = mid.at( x, y, z ) * 2 - 1;
		spot.hollow[ 2 ] = wide.at( x, y, z ) * 2 - 1;
		lay( x, y, z );
		mass.along( 0, q, u );
		spot.across = u[ 2 ];
		spot.piece = piece[ from[ v ] ];
		spot.block = large[ from[ v ] ];
		spot.worn = wornAt( x, y, z );
		spot.crack = line[ v ];
		skin( spot, out );
		values.set( out, v * SKIN_VALUES );

	}
	const index = new Uint32Array( shown * 6 );
	for ( let f = 0; f < shown; f ++ ) {

		const a = faces[ f * 4 ], b = faces[ f * 4 + 1 ], c = faces[ f * 4 + 2 ], d = faces[ f * 4 + 3 ];
		index.set( [ a, b, c, a, c, d ], f * 6 );

	}
	return kept( { position, normal, skin: values, index } );

}

/** Smooths the field where the relief it has been moved by changes by more than `step` from one cell to the next: that is a
 * wall, and the points of the face nearest to the cells along it lie by turns on this side of it and on that, which would
 * make a comb of it. */
function ease( field: Float32Array, moved: Float32Array, cells: readonly number[], nx: number, nxy: number, step: number ): void {

	const round: number[] = [], weight: number[] = [], walls: number[] = [];
	for ( let c = - 1; c <= 1; c ++ ) for ( let b = - 1; b <= 1; b ++ ) for ( let a = - 1; a <= 1; a ++ ) {

		round.push( a + b * nx + c * nxy );
		weight.push( ( a ? 0.25 : 0.5 ) * ( b ? 0.25 : 0.5 ) * ( c ? 0.25 : 0.5 ) );

	}
	for ( const n of cells ) if ( round.some( ( o ) => Math.abs( moved[ n + o ] - moved[ n ] ) > step ) ) walls.push( n );
	const eased = new Float32Array( walls.length );
	for ( let pass = 0; pass < 2; pass ++ ) {

		for ( let i = 0; i < walls.length; i ++ ) {

			let v = 0;
			for ( let k = 0; k < 27; k ++ ) v += weight[ k ] * field[ walls[ i ] + round[ k ] ];
			eased[ i ] = v;

		}
		for ( let i = 0; i < walls.length; i ++ ) field[ walls[ i ] ] = eased[ i ];

	}

}

/** The net's faces, each side divided into `n`: every new point's values between its face's corners', the place drawn out
 * onto the curve the corners' normals give it. `from` is the corner nearest to each point; the first `shown` faces are `inner`'s. */
function divided( corner: Float32Array, K: number, inner: readonly number[], outer: readonly number[], n: number ): { data: Float32Array; from: Int32Array; faces: Uint32Array; shown: number } {

	const quads = ( inner.length + outer.length ) / 4, faces = new Uint32Array( quads * n * n * 4 ), shown = inner.length / 4 * n * n;
	const corners = corner.length / K;
	// (a net has twice as many edges as faces: room for every point, cut to size below)
	let data = new Float32Array( ( corners + quads * ( 4 * ( n - 1 ) + ( n - 1 ) ** 2 ) ) * K ), count = corners;
	const from = new Int32Array( data.length / K ), edges = new Map<number, number>(), grid = new Int32Array( ( n + 1 ) ** 2 );
	data.set( corner );
	for ( let v = 0; v < corners; v ++ ) from[ v ] = v;
	const add = ( a: number, b: number, c: number, d: number, s: number, t: number ): number => {

		const o = count * K, w = [ ( 1 - s ) * ( 1 - t ), s * ( 1 - t ), s * t, ( 1 - s ) * t ], at = [ a, b, c, d ];
		for ( let i = 0; i < 4; i ++ ) for ( let k = 0; k < K; k ++ ) data[ o + k ] += w[ i ] * data[ at[ i ] * K + k ];
		// (Phong tessellation: towards the point's shadows on the corners' tangent planes)
		const x = data[ o ], y = data[ o + 1 ], z = data[ o + 2 ];
		for ( let i = 0; i < 4; i ++ ) {

			const p = at[ i ] * K, off = 0.6 * w[ i ] * ( ( x - data[ p ] ) * data[ p + 3 ] + ( y - data[ p + 1 ] ) * data[ p + 4 ] + ( z - data[ p + 2 ] ) * data[ p + 5 ] );
			for ( let k = 0; k < 3; k ++ ) data[ o + k ] -= off * data[ p + 3 + k ];

		}
		from[ count ] = s < 0.5 ? ( t < 0.5 ? a : d ) : ( t < 0.5 ? b : c );
		return count ++;

	};
	const edge = ( a: number, b: number, i: number ): number => {

		if ( i === 0 ) return a;
		if ( i === n ) return b;
		const turn = a > b, lo = turn ? b : a, hi = turn ? a : b, key = lo * corners + hi;
		let first = edges.get( key );
		if ( first === undefined ) {

			first = count;
			edges.set( key, first );
			for ( let k = 1; k < n; k ++ ) add( lo, hi, hi, lo, k / n, 0 );

		}
		return first + ( turn ? n - i : i ) - 1;

	};
	let f = 0;
	for ( const list of [ inner, outer ] ) for ( let q = 0; q < list.length; q += 4 ) {

		const a = list[ q ], b = list[ q + 1 ], c = list[ q + 2 ], d = list[ q + 3 ];
		for ( let j = 0; j <= n; j ++ ) for ( let i = 0; i <= n; i ++ ) grid[ i + j * ( n + 1 ) ] = j === 0 ? edge( a, b, i ) : j === n ? edge( d, c, i ) : i === 0 ? edge( a, d, j ) : i === n ? edge( b, c, j ) : add( a, b, c, d, i / n, j / n );
		for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++, f += 4 ) {

			const o = i + j * ( n + 1 );
			faces[ f ] = grid[ o ];
			faces[ f + 1 ] = grid[ o + 1 ];
			faces[ f + 2 ] = grid[ o + n + 2 ];
			faces[ f + 3 ] = grid[ o + n + 1 ];

		}

	}
	data = data.subarray( 0, count * K );
	return { data, from, faces, shown };

}

/** The normals of a mesh of four-sided faces, at its points. */
function facing( p: Float32Array, faces: Uint32Array ): Float32Array {

	const out = new Float32Array( p.length );
	for ( let f = 0; f < faces.length; f += 4 ) {

		const a = faces[ f ] * 3, b = faces[ f + 1 ] * 3, c = faces[ f + 2 ] * 3, d = faces[ f + 3 ] * 3;
		const ux = p[ c ] - p[ a ], uy = p[ c + 1 ] - p[ a + 1 ], uz = p[ c + 2 ] - p[ a + 2 ], vx = p[ d ] - p[ b ], vy = p[ d + 1 ] - p[ b + 1 ], vz = p[ d + 2 ] - p[ b + 2 ];
		const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
		for ( const o of [ a, b, c, d ] ) {

			out[ o ] += x;
			out[ o + 1 ] += y;
			out[ o + 2 ] += z;

		}

	}
	for ( let o = 0; o < out.length; o += 3 ) {

		const l = 1 / ( Math.hypot( out[ o ], out[ o + 1 ], out[ o + 2 ] ) || 1 );
		out[ o ] *= l;
		out[ o + 1 ] *= l;
		out[ o + 2 ] *= l;

	}
	return out;

}

/** The mesh without the points no face uses. */
export function kept( m: RockMesh ): RockMesh {

	const to = new Int32Array( m.position.length / 3 ).fill( - 1 );
	let n = 0;
	for ( let i = 0; i < m.index.length; i ++ ) {

		const v = m.index[ i ];
		if ( to[ v ] < 0 ) to[ v ] = n ++;
		m.index[ i ] = to[ v ];

	}
	const pick = ( a: Float32Array, k: number ): Float32Array => {

		const out = new Float32Array( n * k );
		for ( let v = 0; v < to.length; v ++ ) if ( to[ v ] >= 0 ) for ( let i = 0; i < k; i ++ ) out[ to[ v ] * k + i ] = a[ v * k + i ];
		return out;

	};
	return { position: pick( m.position, 3 ), normal: pick( m.normal, 3 ), skin: pick( m.skin, SKIN_VALUES ), index: m.index };

}

/** The lattice's cells near a face, and the point of the face nearest to each. The face is where the field `even` passes
 * through 0; the field need be true for the cells next to it only. */
class Face {

	/** the cells within `band` of the face */
	readonly cells: number[] = [];

	private readonly even: Float32Array;
	private readonly nx: number;
	private readonly nxy: number;
	private readonly h: number;
	/** of each cell, the patch of the face nearest to it: from 1, 0 for a cell further off */
	private readonly patch: Int32Array;
	/** each patch's middle and the way it looks */
	private readonly patches: number[] = [];

	constructor( even: Float32Array, nx: number, ny: number, nz: number, h: number, band: number ) {

		this.even = even;
		this.nx = nx;
		this.nxy = nx * ny;
		this.h = h;
		const { cells, patches } = this, nxy = nx * ny, patch = this.patch = new Int32Array( nxy * nz );
		for ( let k = 1; k < nz - 1; k ++ ) for ( let j = 1; j < ny - 1; j ++ ) for ( let i = 1, n = 1 + j * nx + k * nxy; i < nx - 1; i ++, n ++ ) {

			const d = even[ n ], s = d < 0;
			if ( Math.abs( d ) > 2 * h || ( s === even[ n + 1 ] < 0 && s === even[ n - 1 ] < 0 && s === even[ n + nx ] < 0 && s === even[ n - nx ] < 0 && s === even[ n + nxy ] < 0 && s === even[ n - nxy ] < 0 ) ) continue;
			const gx = even[ n + 1 ] - even[ n - 1 ], gy = even[ n + nx ] - even[ n - nx ], gz = even[ n + nxy ] - even[ n - nxy ], l = Math.hypot( gx, gy, gz ) || 1, t = Math.max( - h, Math.min( h, d * 2 * h / l ) );
			patches.push( i * h - gx / l * t, j * h - gy / l * t, k * h - gz / l * t, gx / l, gy / l, gz / l );
			patch[ n ] = patches.length / 6;
			cells.push( n );

		}
		// outward and inward from there, a cell at a time: each takes the best of its neighbours' patches
		const w = new Float64Array( 3 ), steps = [ 1, - 1, nx, - nx, nxy, - nxy ], round: number[] = [];
		for ( let c = - 1; c <= 1; c ++ ) for ( let b = - 1; b <= 1; b ++ ) for ( let a = - 1; a <= 1; a ++ ) if ( a || b || c ) round.push( a + b * nx + c * nxy );
		for ( let from = 0, to = cells.length; from < to; from = to, to = cells.length ) {

			const next: number[] = [];
			for ( let c = from; c < to; c ++ ) for ( const o of steps ) {

				const n = cells[ c ] + o;
				if ( patch[ n ] !== 0 ) continue;
				const i = n % nx, k = Math.floor( n / nxy ), j = Math.floor( n / nx ) - k * ny;
				if ( i < 1 || j < 1 || k < 1 || i > nx - 2 || j > ny - 2 || k > nz - 2 ) continue;
				patch[ n ] = - 1;
				next.push( n );

			}
			const found = next.map( ( n ) => {

				let best = Infinity, which = 0;
				for ( const o of round ) {

					const p = patch[ n + o ];
					if ( p <= 0 ) continue;
					const d = this.far( n, p, w );
					if ( d < best ) {

						best = d;
						which = p;

					}

				}
				return best <= band ? which : 0;

			} );
			for ( let c = 0; c < next.length; c ++ ) if ( found[ c ] > 0 ) {

				patch[ next[ c ] ] = found[ c ];
				cells.push( next[ c ] );

			}

		}

	}

	/** How far a cell's middle lies outside the face; the point of the face nearest to it, from the lattice's first cell. */
	nearest( n: number, out: Float64Array ): number {

		const d = this.far( n, this.patch[ n ], out );
		return this.even[ n ] < 0 ? - d : d;

	}

	// (a patch is a small round of the face, not a point: else the depth under an even face would wave from cell to cell)
	private far( n: number, p: number, out: Float64Array ): number {

		const { nx, nxy, h, patches } = this, o = p * 6 - 6, k = Math.floor( n / nxy ), j = Math.floor( ( n - k * nxy ) / nx ), i = n - k * nxy - j * nx;
		const x = i * h - patches[ o ], y = j * h - patches[ o + 1 ], z = k * h - patches[ o + 2 ], a = x * patches[ o + 3 ] + y * patches[ o + 4 ] + z * patches[ o + 5 ];
		const u = x - a * patches[ o + 3 ], v = y - a * patches[ o + 4 ], w = z - a * patches[ o + 5 ], side = Math.sqrt( u * u + v * v + w * w ), t = side > h ? h / side : 1;
		out[ 0 ] = patches[ o ] + u * t;
		out[ 1 ] = patches[ o + 1 ] + v * t;
		out[ 2 ] = patches[ o + 2 ] + w * t;
		return side > h ? Math.hypot( a, side - h ) : Math.abs( a );

	}

}

/** How much of a lattice's cells is rock. */
class Filling {

	/** the smallest block at the last point, and its largest */
	block = 0;
	first = 0;
	/** how much of the cell is an open crack, narrow or wide */
	gap = 0;
	private parted = 0;
	/** after `seam`: how far the nearest crack is, metres, and how far it stands open to each side */
	away = 0;
	open = 0;

	private readonly mass: Mass;
	private readonly h: number;
	private readonly sure: number[];
	private readonly deep: number;
	/** no crack reaches further than this from its middle, metres */
	private readonly most: number;
	private readonly last: Int32Array;
	private readonly u = new Float64Array( 3 );
	private readonly q = new Float64Array( 3 );
	/** the cracks that run through the cell: the block whose rows they lie in, how far off, and the way across */
	private readonly near = new Float64Array( 5 * 24 );

	constructor( mass: Mass, h: number ) {

		this.mass = mass;
		this.h = h;
		this.sure = mass.numbers.cuts.map( ( _, l ) => mass.sure( l ) );
		const widest = Math.max( 0, ...mass.numbers.cuts.map( ( c ) => Math.max( ...c.open ) ) );
		this.deep = Math.max( DEEP, DEEP_WIDE * widest );
		this.most = Math.max( 0.05, 1.2 * widest );
		this.last = new Int32Array( mass.numbers.cuts.length );

	}

	/** Before a new row of points. */
	row(): void {

		this.last.fill( - 1 );

	}

	/** The crack nearest to a point of the face, given where it lies in the bent space, how far out of the body, and how square
	 * to the beds the face looks: one that is shut counts too, but no parting that is the face itself. */
	seam( q: Float64Array, out: number, upright: number ): void {

		const { mass, u, most } = this, cuts = mass.numbers.cuts, share = Math.max( 0, 1 + Math.min( 0, out ) / this.deep );
		let at = 0, best = Infinity;
		this.away = Infinity;
		this.open = 0;
		const met = ( away: number, open: number, key: number, k: number ): void => {

			if ( away > most || open <= 0 ) return;
			const g = Math.max( 0, share * open * gape( key, k ) );
			if ( away - g >= best ) return;
			best = away - g;
			this.away = away;
			this.open = g;

		};
		for ( let l = 0; l < cuts.length; l ++ ) {

			const cut = cuts[ l ];
			mass.along( at, q, u );
			const next = mass.child( l, at, u ), b = next * 6, key = mass.key( at );
			for ( let k = cut.ragged ? 4 : 0; k < ( upright > 0.8 ? 4 : 6 ); k ++ ) {

				const bound = mass.bounds[ b + k ];
				met( ( k & 1 ? 1 : - 1 ) * ( bound - u[ k >> 1 ] ), cut.open[ k > 3 ? 0 : 1 ], key, Math.round( bound * 4096 ) );

			}
			if ( cut.ragged ) met( mass.border.away, cut.open[ 1 ], mass.border.key, 70 );
			at = next;

		}

	}

	/** At a point, given where it lies in the bent space and how far out of the body. */
	at( x: number, y: number, z: number, q: Float64Array, out: number ): number {

		const { mass, u, last, near, most } = this, cuts = mass.numbers.cuts, w = 1.2 * this.h, share = 1 + Math.min( 0, out ) / this.deep;
		let at = 0, count = 0, rock = 1;
		this.first = 0;
		this.gap = 0;
		this.parted = 0;
		for ( let l = 0; l < cuts.length; l ++ ) {

			if ( share <= 0 && - out > this.sure[ l ] ) break;
			const cut = cuts[ l ], before = last[ l ];
			mass.along( at, q, u );
			const next: number = before >= 0 && ! cut.ragged && mass.parent( before ) === at && mass.holds( before, u ) ? before : mass.child( l, at, u ), b = next * 6;
			last[ l ] = next;
			for ( let k = cut.ragged ? 4 : 0; k < 6; k ++ ) {

				const side = k & 1 ? 1 : - 1, bound = mass.bounds[ b + k ], away = side * ( bound - u[ k >> 1 ] );
				if ( away > most && away > w ) continue;
				if ( away < 0.6 * w ) {

					near.fill( 0, count * 5, count * 5 + 5 );
					near[ count * 5 ] = at;
					near[ count * 5 + 1 ] = away;
					near[ count * 5 + 2 + ( k >> 1 ) ] = side;
					count ++;

				}
				if ( share > 0 ) this.part( away, share * cut.open[ k > 3 ? 0 : 1 ] * gape( mass.key( at ), Math.round( bound * 4096 ) ) );

			}
			if ( cut.ragged ) {

				const { away, key } = mass.border;
				if ( away < 0.6 * w ) {

					near.set( [ at, away, mass.border.u, mass.border.v, 0 ], count * 5 );
					count ++;

				}
				if ( share > 0 && away < most ) this.part( away, share * cut.open[ 1 ] * gape( key, 70 ) );

			}
			if ( l === 0 && mass.beds ) {

				rock = Math.min( 1, Math.max( 0, 0.5 - mass.ended( next, u[ 2 ], x, y, z ) / w ) );
				if ( rock === 0 ) break;

			} else if ( mass.lost( next ) ) {

				rock = 0;
				break;

			}
			at = next;
			if ( l === 0 ) this.first = at;

		}
		this.block = at;
		// (a crack through the cell with rock on one side only: the cell is part rock)
		const stands = rock > 0;
		for ( let c = 0; c < count; c ++ ) {

			const o = c * 5, away = near[ o + 1 ], far = 2 * away + 0.02 * this.h;
			if ( mass.held( mass.moved( near[ o ], q, near[ o + 2 ] * far, near[ o + 3 ] * far, near[ o + 4 ] * far, this.q ), cuts.length ) === stands ) continue;
			rock = stands ? Math.min( rock, 0.5 + away / w ) : Math.max( rock, 0.5 - away / w );

		}
		return Math.min( rock, 1 - this.parted, Math.max( 0, 0.5 - ( out - mass.numbers.trim ) / w ) );

	}

	/** Opens a crack by `g` to each side. A wide one is rock gone, whose lips wear round like any edge; one of a cell or so
	 * would be lost in the wear, and is cut out after it. */
	private part( away: number, g: number ): void {

		const here = 1 - shut( away, g, 1.2 * this.h );
		if ( g > 1.5 * this.h ) this.parted = Math.max( this.parted, here );
		else this.gap = Math.max( this.gap, here );

	}

}

/** How much of a cell `w` wide is left beside a crack open by `g` to each side, whose middle lies `away` from the cell's. */
function shut( away: number, g: number, w: number ): number {

	if ( g <= 0 ) return 1;
	return 1 - Math.max( 0, Math.min( away + w / 2, g ) - Math.max( away - w / 2, - g ) ) / w;

}

/** How open one crack is, against the widest: nearly half of them are shut. */
function gape( key: number, k: number ): number {

	const r = chance( key, k );
	return r * r * 1.4 - 0.3;

}
