// The bed that the glade's waters run over, and those waters as they are begun: what stands in the pool, where the brook wells up, where the stream leaves.
import { BUFFER, type GpuBuffer } from '../../../packages/render/detail/index.ts';
import type { Vec } from '../../../packages/render/light/index.ts';
import { Breakers, pour, Waves, type BreakersOptions, type Heights, type Kernels, type WavesOptions } from '../../../packages/render/sea/index.ts';
import { dusty } from './waters.ts';

/**
 * What the lab tells of it (its glade.py): how high ground, rocks and stones stand over each cell, row by row from the south-west corner; and where a place has other waters than waters.ts says, where its pools
 * lie and its water comes from. `size`: the place is a model, so many times smaller than what it shows. Water that moves by its weight alone runs in a model as it does in the large, only √size times sooner,
 * so one set of numbers serves a brook and a river: all that differs is what one metre of water takes of the light, and that is told by the page. `level`: water stands in the ground up to so high, and fills every hollow that is lower. `dust`: what runs in comes through chalk (waters.ts `dusty`).
 */
interface BedFile { corner: [ number, number ]; cell: number; cells: [ number, number ]; low: number; tall: number; size?: number; level?: number; dust?: boolean; pools?: BrookKind[ 'pools' ]; springs?: BrookKind[ 'springs' ] }

export class Basin implements Heights {

	readonly corner: readonly [ number, number ];
	readonly cell: number;
	readonly cells: readonly [ number, number ];
	readonly low: number;
	readonly tall: number;
	readonly heights: GpuBuffer;
	readonly size: number;
	readonly level: number | undefined;
	/** what its waters do otherwise than waters.ts says */
	readonly waters: Partial<BrookKind>;

	private constructor( { kit }: Kernels, { corner, cell, cells, low, tall, size = 1, level, dust, pools, springs }: BedFile, readonly data: Float32Array ) {

		this.corner = corner;
		this.cell = cell;
		this.cells = cells;
		this.low = low;
		this.tall = tall;
		this.size = size;
		this.level = level;
		this.waters = { ...( pools ? { pools } : {} ), ...( springs ? { springs } : {} ), ...( dust ? { silt: dusty( size ) } : {} ) };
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
	/** a place in each of its pools: they are full, up to where they run over, at the start; the picture is mirrored in the first */
	pools: readonly ( readonly [ east: number, north: number ] )[];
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
	silt?: BreakersOptions[ 'silt' ];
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

/** The waters at their start. `level`: how high the ground's water stands, or else the first pool where it just does not run over. */
export async function begin( kernels: Kernels, basin: Basin, { pools, springs, waves: how, cell: side, small, shore, foam, carry, ripples, breath, silt }: BrookKind, running: boolean ): Promise<{ brook: Breakers; level: number }> {

	const { corner, cell, cells, bed } = basin.coarser( Math.round( side / basin.cell ) ), n = bed.length, wells = new Float32Array( n ), place = ( [ x, y ]: readonly [ number, number ] ) => Math.floor( ( y - corner[ 1 ] ) / cell ) * cells[ 0 ] + Math.floor( ( x - corner[ 0 ] ) / cell );
	for ( const { at, wide, flow } of springs ) {

		const round: number[] = [];
		for ( let i = 0; i < n; i ++ ) if ( Math.hypot( corner[ 0 ] + ( i % cells[ 0 ] + 0.5 ) * cell - at[ 0 ], corner[ 1 ] + ( Math.floor( i / cells[ 0 ] ) + 0.5 ) * cell - at[ 1 ] ) < wide ) round.push( i );
		for ( const i of round ) wells[ i ] = flow > 0 ? flow / ( round.length * cell ** 2 ) : flow;

	}
	// Each pool is as full as it can be without running over.
	const sinks = ( i: number ) => wells[ i ] < 0, still = new Float32Array( n ), levels = pools.map( ( pool ) => {

		const from = place( pool );
		let lo = bed[ from ], hi = lo + 6;
		for ( let k = 0; k < 14; k ++ ) {

			const m = ( lo + hi ) / 2;
			if ( flooded( bed, cells, from, m, sinks ).out ) hi = m; else lo = m;

		}
		const { wet } = flooded( bed, cells, from, lo, sinks );
		for ( let i = 0; i < n; i ++ ) if ( wet[ i ] ) still[ i ] = lo - bed[ i ];
		return lo;

	} ), level = basin.level ?? levels[ 0 ];
	if ( basin.level !== undefined ) for ( let i = 0; i < n; i ++ ) still[ i ] = Math.max( still[ i ], level - bed[ i ] );
	const waves = await Waves.draw( kernels, how ), brook = new Breakers( kernels, waves, {
		shore: { corner, cells, cell, bed, feels: 0, soak: 0, still, ...( running ? { springs: wells } : {} ), ...shore }, foam: { corner: basin.corner, cells: basin.cells, cell: basin.cell, ...foam }, ground: basin.data, damp: level, ride: [ 0, 0 ], carry, ripples: { ...ripples, fine: Math.max( Math.round( small / basin.cell ), 1 ) }, breath, silt,
	} );
	return { brook, level };

}

export type { Vec };
