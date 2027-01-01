// The tiles of a foam's field that anything happens in, 8 × 8 cells each: its steps run over those alone (lively.wgsl), and a picture is made anew only of what has been
// run over since the last one. Most of a coast is water without foam or dry ground.
import { BUFFER, TEXTURE, type GpuBuffer, type GpuTexture } from '../detail/Gpu.ts';
import type { Block, Given, Kernels, Work } from './Kernels.ts';

/** A list of tiles, and how many groups of a kernel they are. */
export interface Tiles { readonly list: GpuTexture; readonly groups: GpuBuffer }

/** Tiles to a row of the list. */
const LISTED = 512;

const across = ( cells: readonly [ number, number ] ): [ number, number ] => [ Math.ceil( cells[ 0 ] / 8 ), Math.ceil( cells[ 1 ] / 8 ) ];

export function room( { kit }: Kernels, cells: readonly [ number, number ], label: string ): Tiles {

	const [ w, h ] = across( cells );
	if ( Math.max( w, h ) > 1024 ) throw new Error( `sea: ${ cells } cells are more tiles than a list can name` );
	return { list: kit.texture( label, 'r32uint', [ LISTED, Math.ceil( w * h / LISTED ) + 1 ], TEXTURE.SAMPLED | TEXTURE.STORAGE | TEXTURE.COPY_DST ), groups: kit.buffer( `${ label }: groups`, 16, BUFFER.STORAGE | BUFFER.INDIRECT | BUFFER.COPY_DST ) };

}

/** All tiles of a field, each run over in every step. */
export function everywhere( kernels: Kernels, cells: readonly [ number, number ] ): Tiles {

	const tiles = room( kernels, cells, 'all tiles' ), [ w, h ] = across( cells ), rows = tiles.list.height, texels = new Uint32Array( LISTED * rows ), { queue } = kernels.kit.device;
	for ( let n = 0; n < w * h; n ++ ) texels[ n ] = n % w | Math.floor( n / w ) << 10 | 1 << 20;
	texels[ LISTED * ( rows - 1 ) ] = w * h;
	queue.writeTexture( { texture: tiles.list }, texels, { bytesPerRow: 4 * LISTED }, [ LISTED, rows ] );
	queue.writeBuffer( tiles.groups, 0, new Uint32Array( [ Math.min( w * h, 65535 ), Math.ceil( w * h / 65535 ), 1 ] ) );
	return tiles;

}

export interface LivelyOptions {
	cells: readonly [ number, number ];
	cell: number;
	corner: readonly [ number, number ];
	/** how fast the water runs at the most, m/s, and how long one step is, s */
	fast?: number;
	dt: number;
	/** how long a tile is still run over when nothing is left in it, s */
	rest?: number;
	/** water less deep than this is always run over, metres */
	shallow?: number;
	/** and any other once in so many steps */
	every?: number;
}

/** What makes foam on a shore, for lively.wgsl. */
export interface Stirring { water: GpuBuffer; front: GpuBuffer; landed: GpuBuffer; cells: readonly [ number, number ]; cell: number; corner: readonly [ number, number ]; runs: number }

export class Lively {

	/** the last step in which a tile held foam or air: whoever moves the foam writes that */
	readonly alive: GpuBuffer;
	step = 0;
	private readonly now: Tiles;
	private readonly drawn: Tiles;
	private readonly seen: GpuBuffer;
	private readonly count: GpuBuffer;
	private stirs: GpuBuffer | null = null;
	private aside: GpuBuffer | null = null;
	private numbers: Block;
	private readonly size: readonly [ number, number ];

	constructor( private readonly kernels: Kernels, { cells, cell, corner, fast = 8, dt, rest = 1, shallow = 0.5, every = 31 }: LivelyOptions ) {

		const { kit } = kernels, [ w, h ] = this.size = across( cells );
		this.now = room( kernels, cells, 'lively tiles' );
		this.drawn = room( kernels, cells, 'changed tiles' );
		this.alive = kit.buffer( 'tiles with foam', w * h * 4 );
		this.seen = kit.buffer( 'tiles run over', w * h * 4 );
		this.count = kit.buffer( 'how many tiles', 4 );
		this.numbers = { cells, cell, corner, reach: Math.max( Math.ceil( fast * dt / ( 8 * cell ) ), 1 ), rest: Math.ceil( rest / dt ), shallow, every, since: 0, by: [ 0, 0 ], from_cells: [ 1, 1 ], from_cell: 1, from_corner: [ 0, 0 ], runs: 0 };

	}

	/** The tiles of the next step on a shore whose water has just moved. */
	ashore( work: Work, { water, front, landed, cells, cell, corner, runs }: Stirring ): Tiles {

		const { kernels } = this, blocks = cells.map( ( n ) => Math.ceil( n / 4 ) ), by = { from_cells: cells, from_cell: cell, from_corner: corner, runs };
		return this.next( work, by, blocks[ 0 ] * blocks[ 1 ], ( stirs ) => work.run( kernels.kernel( 'lively.wgsl', 'stir' ), { P: { ...this.numbers, step: this.step, ...by }, water, front, landed, stirs }, blocks[ 0 ] / 8, blocks[ 1 ] / 8 ) );

	}

	/** The tiles of the next step where each tells by itself whether anything stirs it: `tell` writes that, a number to each tile. */
	afloat( work: Work, tell: ( stirs: GpuBuffer, size: readonly [ number, number ] ) => void ): Tiles {

		const { size, numbers: { corner, cell } } = this;
		return this.next( work, { from_cells: [ 4 * size[ 0 ], 4 * size[ 1 ] ], from_cell: 2 * Number( cell ), from_corner: corner, runs: 0 }, size[ 0 ] * size[ 1 ], ( stirs ) => tell( stirs, size ) );

	}

	settle( corner: readonly [ number, number ] ): void { this.numbers = { ...this.numbers, corner }; }

	/** The field has gone on by so many tiles, to another corner: those that are new are run over in the next step. */
	slide( work: Work, by: readonly [ number, number ], corner: readonly [ number, number ] ): void {

		const { kernels, size, alive, seen } = this, aside = this.aside ??= kernels.kit.buffer( 'tiles aside', size[ 0 ] * size[ 1 ] * 4 );
		this.settle( corner );
		for ( const field of [ alive, seen ] ) {

			work.run( kernels.kernel( 'lively.wgsl', 'slide' ), { P: { ...this.numbers, step: this.step, by }, from_: field, into: aside }, size[ 0 ] / 8, size[ 1 ] / 8 );
			work.copy( aside, field );

		}

	}

	private next( work: Work, by: Block, count_: number, stir: ( stirs: GpuBuffer ) => void ): Tiles {

		const { kernels, seen, count, alive, size, now, now: { list, groups } } = this, stirs = this.stirsFor( count_ );
		this.step ++;
		stir( stirs );
		work.run( kernels.kernel( 'lively.wgsl', 'choose' ), { P: { ...this.numbers, step: this.step, ...by }, stirs, alive, seen, count, list }, size[ 0 ] / 8, size[ 1 ] / 8 );
		work.run( kernels.kernel( 'lively.wgsl', 'tell' ), { count, list, groups }, 1 );
		return now;

	}

	/** ( what stirs it may be told on other cells than a moment ago ) */
	private stirsFor( count: number ): GpuBuffer {

		if ( this.stirs && this.stirs.size >= count * 4 ) return this.stirs;
		const { kit } = this.kernels, old = this.stirs;
		if ( old ) void kit.device.queue.onSubmittedWorkDone().then( () => old.destroy() );
		return this.stirs = kit.buffer( 'what stirs the water', count * 4 );

	}

	/** Those that have been run over since a step ( and in it ). */
	changed( work: Work, since: number ): Tiles {

		const { kernels, seen, count, size, drawn, drawn: { list, groups } } = this, given: Given = { P: { ...this.numbers, step: this.step, since }, seen, count, list };
		work.run( kernels.kernel( 'lively.wgsl', 'changed' ), given, size[ 0 ] / 8, size[ 1 ] / 8 ).run( kernels.kernel( 'lively.wgsl', 'tell' ), { count, list, groups }, 1 );
		return drawn;

	}

	destroy(): void {

		for ( const thing of [ this.alive, this.seen, this.count, this.stirs, this.aside, this.now.list, this.now.groups, this.drawn.list, this.drawn.groups ] ) thing?.destroy();

	}

}
