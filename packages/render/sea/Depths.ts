// The light in the water: the net that the waves throw on the ground (net.wgsl), and what of the sky gets down there (depths.wgsl).
import { BUFFER, TEXTURE, type GpuBuffer, type GpuTexture } from '../detail/Gpu.ts';
import type { SkyOverWater } from './Heaven.ts';
import { level, pyramid, type Block, type Given, type Kernels, type Work } from './Kernels.ts';
import type { Vec } from './View.ts';

/** The ground's heights, cell by cell from its south-west corner. */
export interface Heights {
	corner: readonly [ number, number ];
	cell: number;
	cells: readonly [ number, number ];
	heights: GpuBuffer;
	/** the lowest and the highest */
	low: number;
	tall: number;
}

/** What the water does to the light on its way down: told as WaterKind has it. */
export interface Dimming { absorb: Vec; fill: Vec }
export interface NetKind {
	/** the ground that the net falls on; without one the water is so deep that nobody sees it */
	ground?: Heights;
	/** the net's cells, in cells of the ground */
	size?: number;
	/** water bends blue more than red, which edges the lines with colour where they are sharp */
	split?: boolean;
	/** how the lines blur with depth (sunlit.wgsl) */
	blur?: number;
	clouds?: number;
}

/** Water's index for red, green and blue. */
const BENDS = [ 1.331, 1.334, 1.340 ] as const, ONE = 1 / 65536, DEEPEST = 60;

/** What stands over the water and shades it, seen along the sun's way on the still level. */
export interface Shade {
	/** the share of the sun and of the sky's light that is left; of a land also how high its shadow reaches, and how soft its end is, metres */
	map: GpuTexture;
	corner: readonly [ number, number ];
	side: readonly [ number, number ];
	/** the light that a land and the foam before it send (lands.wgsl) */
	land?: { around: GpuTexture; upward: GpuTexture };
}

export class WaterDepths {

	/** the net's three colours, and how high the water stands there */
	readonly net: GpuTexture;
	/** by depth: the sky's light, what the surface sends back down, the water's own (depths.wgsl) */
	readonly depths: GpuTexture;
	private readonly levels: number;
	private readonly cells: readonly [ number, number ];
	private readonly counts: GpuBuffer;
	private readonly heights: GpuBuffer;
	private readonly clear: GpuBuffer;
	private readonly none: GpuTexture;
	private readonly clean: GpuTexture;
	private bent = 0;

	constructor( private readonly kernels: Kernels, private readonly heaven: SkyOverWater, private readonly dims: Dimming, private readonly deep: Vec, private readonly kind: NetKind = {} ) {

		const { kit } = kernels, { size = 1, ground } = kind, cells = ground ? ground.cells.map( ( n ) => Math.floor( n / size ) ) as [ number, number ] : [ 1, 1 ] as const;
		this.cells = cells;
		this.levels = Math.max( Math.floor( Math.log2( Math.min( ...cells ) ) ) - 2, 1 );
		this.net = pyramid( kit, 'net of light', 'rgba16float', cells, TEXTURE.SAMPLED | TEXTURE.STORAGE, this.levels );
		this.depths = kit.texture( 'light by depth', 'rgba16float', [ 128, 3 ] );
		this.counts = kit.buffer( 'net counts', cells[ 0 ] * cells[ 1 ] * 12 );
		this.heights = kit.buffer( 'water over the ground', cells[ 0 ] * cells[ 1 ] * 12 );
		this.clear = kit.filled( 'no foam', new Float32Array( 4 ), BUFFER.STORAGE );
		this.none = kit.texture( 'no shade', 'rgba16float', [ 1, 1 ], TEXTURE.SAMPLED );
		this.clean = kit.texture( 'no mist', 'rgba16float', [ 1, 1, 1 ], TEXTURE.SAMPLED, '3d' );

	}

	/** Works out what the sky's light is at each depth. */
	bake( work: Work ): this {

		const { kernels, heaven, dims: { absorb, fill }, deep } = this;
		work.run( kernels.kernel( 'depths.wgsl' ), { D: { absorb: [ ...absorb, DEEPEST ], fill: [ ...fill, 0 ], deep: [ ...deep, 0 ] }, sky: heaven.map, smooth_round: heaven.smooth, into: this.depths }, 128 / 8 );
		return this;

	}

	/** Casts the net of a surface at rows and columns of points that lie evenly over the still water. `foam`: what lies on it there; `left`: the variance of the slopes that its points do not carry. */
	cast( work: Work, { surface, foam = this.clear, rows, columns, left = 0 }: { surface: GpuBuffer; foam?: GpuBuffer; rows: number; columns: number; left?: number } ): this {

		const { kernels, heaven, counts, heights, cells, net, dims: { absorb }, kind: { ground, size = 1, split = true } } = this;
		if ( ! ground ) throw new Error( 'sea: a net of light needs a ground to fall on' );
		const numbers = ( layer: number ) => ( { cells, cell: ground.cell * size, one: ONE, corner: ground.corner, rows, cols: columns, sun: heaven.toward, bends: BENDS[ split ? layer : 1 ], ground_cells: ground.cells, ground_cell: ground.cell, dim: absorb[ layer ], ground_corner: ground.corner, layer, tall: ground.tall } );
		work.clear( counts ).clear( heights );
		for ( let k = 0; k < 3; k ++ ) work.run( kernels.kernel( 'net.wgsl' ), { P: numbers( k ), surface, foam, ground: ground.heights, net: counts }, columns / 8, rows / 8 );
		work.run( kernels.kernel( 'net.wgsl', 'tell' ), { P: numbers( 0 ), surface, ground: ground.heights, levels: heights }, columns / 8, rows / 8 );
		work.run( kernels.kernel( 'net.wgsl', 'lay' ), { P: numbers( 0 ), surface, counts, told: heights, into: level( net, 0, '2d' ) }, cells[ 0 ] / 8, cells[ 1 ] / 8 );
		for ( let l = 1; l < this.levels; l ++ ) work.run( kernels.kernel( 'sky.wgsl', 'halve' ), { large: level( net, l - 1, '2d' ), into: level( net, l, '2d' ) }, ( cells[ 0 ] >> l ) / 8 + 1, ( cells[ 1 ] >> l ) / 8 + 1 );
		// (a fine wave turns a ray by a quarter of its slope)
		this.bent = 0.25 * Math.sqrt( left / 2 );
		return this;

	}

	/** What sunlit.wgsl and lands.wgsl bind. `mist`: what is in the air (Flying.shading). */
	given( still: number, shade?: Shade, mist: Given = { M: { corner: [ 0, 0, 0, 0 ] }, crossed: this.clean, aside: this.clean } ): Given {

		const { heaven, net, depths, cells, levels, none, bent, dims: { absorb }, kind: { ground, size = 1, blur = 0, clouds = 0.04 } } = this;
		const W: Block = { toward: [ ...heaven.toward, still ], sunlight: [ ...heaven.sun, DEEPEST ], absorb: [ ...absorb, ground ? 1 : 0 ], corner: ground?.corner ?? [ 0, 0 ], cell: ( ground?.cell ?? 1 ) * size, levels, cells, blur, bent, clouds, lands: shade?.land ? 1 : 0, shaded: shade?.corner ?? [ 0, 0 ], shaded_side: shade?.side ?? [ 0, 0 ] };
		return { W, net, depths, shade: shade?.map ?? none, around: shade?.land?.around ?? none, upward: shade?.land?.upward ?? none, smooth_round: heaven.smooth, ...mist };

	}

	destroy(): void {

		for ( const thing of [ this.net, this.depths, this.counts, this.heights, this.clear, this.none, this.clean ] ) thing.destroy();

	}

}
