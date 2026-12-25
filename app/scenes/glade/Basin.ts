// The bed that the glade's waters run over, and those waters as they are begun: what stands in the pool, where the brook wells up, where the stream leaves.
import { BUFFER, type GpuBuffer } from '../../../packages/render/light/index.ts';
import { Breakers, pour, Waves, type BreakersOptions, type Heights, type Kernels, type Vec, type WavesOptions } from '../../../packages/render/sea/index.ts';

/** What the lab tells of it (its glade.py): how high ground, rocks and stones stand over each cell, row by row from the south-west corner. */
interface BedFile { corner: [ number, number ]; cell: number; cells: [ number, number ]; low: number; tall: number }

export class Basin implements Heights {

	readonly corner: readonly [ number, number ];
	readonly cell: number;
	readonly cells: readonly [ number, number ];
	readonly low: number;
	readonly tall: number;
	readonly heights: GpuBuffer;

	private constructor( { kit }: Kernels, { corner, cell, cells, low, tall }: BedFile, readonly data: Float32Array ) {

		this.corner = corner;
		this.cell = cell;
		this.cells = cells;
		this.low = low;
		this.tall = tall;
		this.heights = kit.buffer( 'the bed', data.byteLength, BUFFER.STORAGE | BUFFER.COPY_DST );
		pour( kit, this.heights, data );

	}

	static async load( kernels: Kernels, address: string ): Promise<Basin> {

		const file = await fetch( `${ address }place/bed.json` ).then( ( r ) => r.json() as Promise<BedFile> ), data: ArrayBuffer = await fetch( `${ address }place/bed.bin` ).then( ( r ) => r.arrayBuffer() );
		return new Basin( kernels, file, new Float32Array( data ) );

	}

	/** The same with cells `times` as large, each as high as its own are on the whole. */
	coarser( times: number ): { corner: readonly [ number, number ]; cell: number; cells: [ number, number ]; bed: Float32Array } {

		const [ w, h ] = this.cells, cells: [ number, number ] = [ Math.floor( w / times ), Math.floor( h / times ) ], bed = new Float32Array( cells[ 0 ] * cells[ 1 ] );
		for ( let y = 0; y < cells[ 1 ] * times; y ++ ) for ( let x = 0; x < cells[ 0 ] * times; x ++ ) bed[ Math.floor( y / times ) * cells[ 0 ] + Math.floor( x / times ) ] += this.data[ y * w + x ] / times ** 2;
		return { corner: this.corner, cell: this.cell * times, cells, bed };

	}

	destroy(): void { this.heights.destroy(); }

}

/** Water that wells up over so wide a round place, m³/s; or, below nothing, sinks away there as fast as it comes. */
export interface Spring { at: readonly [ east: number, north: number ]; wide: number; flow: number }

export interface BrookKind {
	/** a place in the pool: it is full, up to where it runs over, at the start */
	pool: readonly [ east: number, north: number ];
	springs: readonly Spring[];
	waves: WavesOptions;
	/** the sides of the water's cells and of the small waves' on it, metres; the foam has the bed's own */
	cell: number;
	small: number;
	shore: Partial<BreakersOptions[ 'shore' ]>;
	foam: Partial<BreakersOptions[ 'foam' ]>;
	carry?: BreakersOptions[ 'carry' ];
	ripples?: BreakersOptions[ 'ripples' ];
	breath?: BreakersOptions[ 'breath' ];
}

/** Which cells a pool covers from a place on when it stands so high; and whether it runs out, past the edge of all there is or into a place where water sinks away. */
function flooded( bed: Float32Array, [ w, h ]: readonly [ number, number ], from: number, level: number, sinks: ( i: number ) => boolean ): { wet: Uint8Array; out: boolean } {

	const wet = new Uint8Array( w * h ), next = [ from ];
	wet[ from ] = 1;
	while ( next.length > 0 ) {

		const i = next.pop()!, x = i % w, y = ( i - x ) / w;
		if ( x === 0 || y === 0 || x === w - 1 || y === h - 1 || sinks( i ) ) return { wet, out: true };
		for ( const j of [ i - 1, i + 1, i - w, i + w ] ) if ( ! wet[ j ] && bed[ j ] < level ) {

			wet[ j ] = 1;
			next.push( j );

		}

	}
	return { wet, out: false };

}

/** The waters at their start. `level`: how high the pool stands where it just does not run over. */
export async function begin( kernels: Kernels, basin: Basin, { pool, springs, waves: how, cell: side, small, shore, foam, carry, ripples, breath }: BrookKind, running: boolean ): Promise<{ brook: Breakers; level: number }> {

	const { corner, cell, cells, bed } = basin.coarser( Math.round( side / basin.cell ) ), n = bed.length, wells = new Float32Array( n ), place = ( [ x, y ]: readonly [ number, number ] ) => Math.floor( ( y - corner[ 1 ] ) / cell ) * cells[ 0 ] + Math.floor( ( x - corner[ 0 ] ) / cell );
	for ( const { at, wide, flow } of springs ) {

		const round: number[] = [];
		for ( let i = 0; i < n; i ++ ) if ( Math.hypot( corner[ 0 ] + ( i % cells[ 0 ] + 0.5 ) * cell - at[ 0 ], corner[ 1 ] + ( Math.floor( i / cells[ 0 ] ) + 0.5 ) * cell - at[ 1 ] ) < wide ) round.push( i );
		for ( const i of round ) wells[ i ] = flow > 0 ? flow / ( round.length * cell ** 2 ) : flow;

	}
	// The pool is as full as it can be without running over.
	const from = place( pool ), sinks = ( i: number ) => wells[ i ] < 0;
	let lo = bed[ from ], hi = lo + 6;
	for ( let k = 0; k < 14; k ++ ) {

		const m = ( lo + hi ) / 2;
		if ( flooded( bed, cells, from, m, sinks ).out ) hi = m; else lo = m;

	}
	const { wet } = flooded( bed, cells, from, lo, sinks ), still = new Float32Array( n );
	for ( let i = 0; i < n; i ++ ) if ( wet[ i ] ) still[ i ] = lo - bed[ i ];
	const waves = await Waves.draw( kernels, how ), brook = new Breakers( kernels, waves, {
		shore: { corner, cells, cell, bed, feels: 0, soak: 0, still, ...( running ? { springs: wells } : {} ), ...shore }, foam: { corner: basin.corner, cells: basin.cells, cell: basin.cell, ...foam }, ground: basin.data, damp: lo, ride: [ 0, 0 ], carry, ripples: { ...ripples, fine: Math.max( Math.round( small / basin.cell ), 1 ) }, breath,
	} );
	return { brook, level: lo };

}

export type { Vec };
