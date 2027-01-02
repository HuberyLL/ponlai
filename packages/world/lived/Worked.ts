// What of a land is way or worked ground, for whoever sows or sets something there: how far it is to the nearest of them.
//
// What was laid is sorted by the squares of ground it reaches into, in two steps, for most of a land has none of it: a wide
// square tells where its narrow ones are, and those which pieces and plots to look at. The card looks the same way ( Ways.ts ).
import { WAY_PIECE, PLOT, PLOTS, WAYS, type Lived } from './format.ts';
import type { PlotKind, WayKind } from './types.ts';

/** the side of a narrow square, metres, and how many of them a side a wide one has */
export const SQUARE = 32, WIDE = 16;
/** no way and no plot is told of from farther than this, metres */
export const REACH = 24;

/** How things lie in squares. `index`: first of each wide square, row by row from `x0`, `z0`, `across` a row, where its narrow ones begin ( 0: none ); then those, each where its list begins ( 0: none ); then the lists, each how many it has and which. */
export interface Sorted { x0: number; z0: number; across: number; down: number; index: Uint32Array }

/** Sorts `count` things, each with so much ground round it ( `box`: from x, z, to x, z ), by the squares it reaches into, in their order. `touches`: whether one reaches into the square round x, z that is `half` as wide. */
export function sortedBy( count: number, box: ( k: number, out: number[] ) => void, touches: ( k: number, x: number, z: number, half: number ) => boolean ): Sorted {

	const side = SQUARE * WIDE, b = [ 0, 0, 0, 0 ], all = [ Infinity, Infinity, - Infinity, - Infinity ];
	for ( let k = 0; k < count; k ++ ) { box( k, b ); all[ 0 ] = Math.min( all[ 0 ], b[ 0 ] ); all[ 1 ] = Math.min( all[ 1 ], b[ 1 ] ); all[ 2 ] = Math.max( all[ 2 ], b[ 2 ] ); all[ 3 ] = Math.max( all[ 3 ], b[ 3 ] ); }
	if ( count === 0 ) return { x0: 0, z0: 0, across: 0, down: 0, index: new Uint32Array( 1 ) };
	const x0 = Math.floor( all[ 0 ] / side ) * side, z0 = Math.floor( all[ 1 ] / side ) * side, across = Math.floor( ( all[ 2 ] - x0 ) / side ) + 1, down = Math.floor( ( all[ 3 ] - z0 ) / side ) + 1, row = across * WIDE;
	const lists = new Map<number, number[]>(), wides = new Map<number, number>();
	for ( let k = 0; k < count; k ++ ) {

		box( k, b );
		const [ i0, j0, i1, j1 ] = [ b[ 0 ] - x0, b[ 1 ] - z0, b[ 2 ] - x0, b[ 3 ] - z0 ].map( ( v ) => Math.floor( v / SQUARE ) );
		for ( let j = j0; j <= j1; j ++ ) for ( let i = i0; i <= i1; i ++ ) {

			if ( ! touches( k, x0 + ( i + 0.5 ) * SQUARE, z0 + ( j + 0.5 ) * SQUARE, SQUARE / 2 ) ) continue;
			const at = j * row + i, list = lists.get( at );
			if ( list ) list.push( k ); else lists.set( at, [ k ] );
			const wide = Math.floor( j / WIDE ) * across + Math.floor( i / WIDE );
			if ( ! wides.has( wide ) ) wides.set( wide, across * down + wides.size * WIDE * WIDE );

		}

	}
	let next = across * down + wides.size * WIDE * WIDE, long = next;
	for ( const list of lists.values() ) long += list.length + 1;
	const index = new Uint32Array( long );
	for ( const [ wide, at ] of wides ) index[ wide ] = at;
	for ( const [ at, list ] of lists ) {

		const i = at % row, j = Math.floor( at / row );
		index[ wides.get( Math.floor( j / WIDE ) * across + Math.floor( i / WIDE ) )! + ( j % WIDE ) * WIDE + i % WIDE ] = next;
		index[ next ++ ] = list.length;
		for ( const k of list ) index[ next ++ ] = k;

	}
	return { x0, z0, across, down, index };

}

/** Where the list of a place begins in `index`; 0: there is none. */
export function listAt( { x0, z0, across, down, index }: Sorted, x: number, z: number ): number {

	const i = Math.floor( ( x - x0 ) / SQUARE ), j = Math.floor( ( z - z0 ) / SQUARE );
	if ( i < 0 || j < 0 || i >= across * WIDE || j >= down * WIDE ) return 0;
	const wide = index[ Math.floor( j / WIDE ) * across + Math.floor( i / WIDE ) ];
	return wide && index[ wide + ( j % WIDE ) * WIDE + i % WIDE ];

}

/** The pieces and then the plots of a land, sorted: number k is a piece below `told.pieces`, and plot k - `told.pieces` from there on. `reach`: how far round each it is still to be found. */
export function sortedLived( { told, pieces, plots }: Lived, reach: number ): Sorted {

	return sortedBy( told.pieces + told.plots, ( k, out ) => {

		if ( k < told.pieces ) {

			const o = k * WAY_PIECE, r = pieces[ o + 4 ] + reach;
			out[ 0 ] = Math.min( pieces[ o ], pieces[ o + 2 ] ) - r; out[ 1 ] = Math.min( pieces[ o + 1 ], pieces[ o + 3 ] ) - r;
			out[ 2 ] = Math.max( pieces[ o ], pieces[ o + 2 ] ) + r; out[ 3 ] = Math.max( pieces[ o + 1 ], pieces[ o + 3 ] ) + r;

		} else {

			const o = ( k - told.pieces ) * PLOT, c = Math.abs( Math.cos( plots[ o + 4 ] ) ), s = Math.abs( Math.sin( plots[ o + 4 ] ) ), u = plots[ o + 2 ] + reach, v = plots[ o + 3 ] + reach, w = u * c + v * s, d = u * s + v * c;
			out[ 0 ] = plots[ o ] - w; out[ 1 ] = plots[ o + 1 ] - d; out[ 2 ] = plots[ o ] + w; out[ 3 ] = plots[ o + 1 ] + d;

		}

	}, ( k, x, z, half ) => ( k < told.pieces ? toPiece( pieces, k * WAY_PIECE, x, z ) : toPlot( plots, ( k - told.pieces ) * PLOT, x, z ) ) <= reach + half * Math.SQRT2 );

}

/** Metres from a place to the edge of a piece, below 0 on it. */
function toPiece( p: Float32Array, o: number, x: number, z: number ): number {

	const ax = p[ o ], az = p[ o + 1 ], dx = p[ o + 2 ] - ax, dz = p[ o + 3 ] - az, px = x - ax, pz = z - az, long = dx * dx + dz * dz, t = long > 0 ? Math.min( 1, Math.max( 0, ( px * dx + pz * dz ) / long ) ) : 0, ex = px - t * dx, ez = pz - t * dz;
	return Math.sqrt( ex * ex + ez * ez ) - p[ o + 4 ];

}

/** Metres from a place to the edge of a plot, below 0 in it. */
function toPlot( p: Float32Array, o: number, x: number, z: number ): number {

	const px = x - p[ o ], pz = z - p[ o + 1 ], c = Math.cos( p[ o + 4 ] ), s = Math.sin( p[ o + 4 ] ), u = Math.abs( px * c - pz * s ) - p[ o + 2 ], v = Math.abs( px * s + pz * c ) - p[ o + 3 ];
	return u > 0 && v > 0 ? Math.sqrt( u * u + v * v ) : Math.max( u, v );

}

/** What lies at a place: metres to the edge of the nearest way and of the nearest plot, below 0 inside, REACH where none is nearer than that; and of which kind they are, null where there is none. In several plots at once it is the one laid last. */
export interface Near { way: number; wayKind: WayKind | null; plot: number; plotKind: PlotKind | null }

export class Worked {

	private readonly lived: Lived;
	private readonly sorted: Sorted;

	constructor( lived: Lived ) {

		this.lived = lived;
		this.sorted = sortedLived( lived, REACH );

	}

	/** Writes into `out` what lies at a place, and gives it back. */
	at( x: number, z: number, out: Near ): Near {

		out.way = out.plot = REACH;
		out.wayKind = out.plotKind = null;
		const first = listAt( this.sorted, x, z );
		if ( first === 0 ) return out;
		const { index } = this.sorted, { told, pieces, plots } = this.lived;
		for ( let n = first + 1, end = n + index[ first ]; n < end; n ++ ) {

			const k = index[ n ];
			if ( k < told.pieces ) {

				const far = toPiece( pieces, k * WAY_PIECE, x, z );
				if ( far < out.way ) { out.way = far; out.wayKind = WAYS[ pieces[ k * WAY_PIECE + 5 ] ]; }

			} else {

				const o = ( k - told.pieces ) * PLOT, far = toPlot( plots, o, x, z );
				if ( far < out.plot || far < 0 ) { out.plot = far; out.plotKind = PLOTS[ plots[ o + 5 ] ]; }

			}

		}
		return out;

	}

}

/** Something for `at` to write into. */
export const near = (): Near => ( { way: REACH, wayKind: null, plot: REACH, plotKind: null } );
