// A piece of shore at a moment, and the pictures that its water and its ground are shaded by: the foam's cover, the crumbs and rings
// in it, how wet the ground is, the sand that hangs in the water. What moves the shore on is no matter here.
import { TEXTURE, type GpuBuffer, type GpuTexture } from '../detail/Gpu.ts';
import type { Heights } from './Depths.ts';
import { Cover, type CoverLook, type FoamField } from './Foam.ts';
import { wide, type SkyOverWater } from './Heaven.ts';
import { level, pyramid, type Block, type Given, type Kernels, type Work } from './Kernels.ts';
import type { Square } from './Ripples.ts';
import type { WaterKind } from './Sea.ts';
import type { WaterSheet } from './Sheet.ts';
import { ALL, type Shares, type Waves } from './Waves.ts';

export interface Coast {
	/** the waves of the open sea before it, whose short ones ride on its own water too */
	readonly waves: Waves;
	readonly time: number;
	readonly corner: readonly [ number, number ];
	readonly cells: readonly [ number, number ];
	readonly cell: number;
	/** which of its edges are open sea: west, east, south, north */
	readonly sides: readonly number[];
	/** its water in each cell: height, depth, velocity (level.wgsl) */
	readonly water: GpuBuffer;
	/** how its fronts run, m/s */
	readonly ride: readonly [ number, number ];
	readonly foam: FoamField;
	/** the film that shines and the damp in each of the foam's cells (carry.wgsl) */
	readonly wet: GpuBuffer;
	/** the crumbs of the foam, one by one (bubbles.wgsl) */
	readonly bubbles?: { readonly list: GpuBuffer; readonly count: number; readonly seed: number };
	/** the sand that hangs in the water, in each of the water's cells (silt.wgsl) */
	readonly silt?: GpuBuffer;
	/** small waves of its own on its water (ripples.wgsl) */
	readonly ripples?: Square & { readonly state: GpuBuffer };
	/** two cells of its water whose surfaces lie further apart than this are not one water: some of it falls; 0: none does */
	readonly apart?: number;
}

export interface SurfLook {
	/** how the foam hides the water */
	cover: Partial<CoverLook>;
	/** how far a full layer of foam stands above the water, and no more than so many of them; how high a tumbling front heaps up, and how large the largest of its lumps are, metres */
	thick: number;
	most?: number;
	lumps: number;
	heads: number;
	/** over how many metres from an open edge the shore's water and the open sea pass into each other */
	rim: number;
	/** the crumbs' picture: its cells, metres, and how many of a hundred bubbles are crumbs, not rings, as a share */
	crumbs?: { cell: number; share: number };
	/** the depth at which the water carries its foam and leaves none on the ground */
	carries: number;
	/** how far the damp creeps on through the ground, metres */
	creeps?: number;
	/** how damp all the ground is anyway: after rain, or where the tide has just gone out */
	damp?: number;
}

export class Surf {

	readonly cover: Cover;
	/** how wet the ground is, as cells of the foam's */
	readonly wet: GpuTexture;
	private readonly rings: GpuTexture | null = null;
	private readonly silt: GpuTexture | null = null;
	private readonly strewn: GpuBuffer | null = null;
	private readonly none: GpuTexture;
	private readonly still: GpuBuffer;
	private readonly ringed: readonly [ number, number ] = [ 1, 1 ];
	private readonly levels: number = 1;

	constructor( private readonly kernels: Kernels, readonly coast: Coast, private readonly look: SurfLook ) {

		const { kit } = kernels, { foam, bubbles, silt, cells } = coast, usage = TEXTURE.SAMPLED | TEXTURE.STORAGE;
		this.cover = new Cover( kernels, [ foam ], look.cover );
		this.wet = pyramid( kit, 'wet ground', 'rgba16float', foam.cells, usage, this.cover.levels );
		this.still = kit.buffer( 'no ripples', 16 );
		this.none = kit.texture( 'nothing', 'rgba16float', [ 1, 1 ], TEXTURE.SAMPLED );
		if ( bubbles && look.crumbs ) {

			const { cell } = look.crumbs;
			this.ringed = [ Math.ceil( foam.cells[ 0 ] * foam.cell / cell ), Math.ceil( foam.cells[ 1 ] * foam.cell / cell ) ];
			this.levels = Math.floor( Math.log2( Math.min( ...this.ringed ) ) ) - 1;
			this.rings = pyramid( kit, 'crumbs of foam', 'rgba16float', this.ringed, usage, this.levels );
			this.strewn = kit.buffer( 'crumbs strewn', this.ringed[ 0 ] * this.ringed[ 1 ] * 8 );

		}
		if ( silt ) this.silt = kit.texture( 'stirred sand', 'rgba16float', cells, usage );

	}

	/** The shore as it is now. */
	lay( work: Work ): this {

		const { kernels, coast: { foam, wet, bubbles, silt, cells }, look, rings, strewn, ringed } = this;
		const [ changed ] = this.cover.lay( work );
		work.over( kernels.kernel( 'wet.wgsl' ), { P: { cells: foam.cells }, wet, into: level( this.wet, 0, '2d' ) }, changed );
		this.halve( work, this.wet, this.cover.levels );
		if ( rings && strewn && bubbles && look.crumbs ) {

			const { cell, share } = look.crumbs;
			work.clear( strewn ).each( kernels.kernel( 'rings.wgsl' ), { P: { cells: ringed, cell, count: bubbles.count, corner: foam.corner, seed: bubbles.seed, crumbs: share }, bubbles: bubbles.list, rings: strewn }, bubbles.count );
			work.run( kernels.kernel( 'rings.wgsl', 'lay' ), { Q: { cells: ringed, cell, full: foam.look.full, corner: foam.corner, foam_cell: foam.cell, foam_corner: foam.corner, foam_cells: foam.cells }, strewn, foam: foam.state, into: level( rings, 0, '2d' ) }, ringed[ 0 ] / 8, ringed[ 1 ] / 8 );
			this.halve( work, rings, this.levels );

		}
		if ( silt && this.silt ) work.run( kernels.kernel( 'silt.wgsl', 'lay' ), { Q: { cells }, last: silt, into: this.silt }, cells[ 0 ] / 8, cells[ 1 ] / 8 );
		return this;

	}

	private halve( work: Work, map: GpuTexture, levels: number ): void {

		for ( let l = 1; l < levels; l ++ ) work.run( this.kernels.kernel( 'sky.wgsl', 'halve' ), { large: level( map, l - 1, '2d' ), into: level( map, l, '2d' ) }, ( map.width >> l ) / 8 + 1, ( map.height >> l ) / 8 + 1 );

	}

	/** Its water at a grid's points: the shore's own waves, the sea's short ones on them, the foam's thickness. `ground`: what lies under it, which thin water follows. */
	raise( work: Work, sheet: WaterSheet, ground: Heights, shares: Shares = ALL ): this {

		const { waves, water, cells, cell, corner, sides, time, ride, ripples, apart = 0 } = this.coast, { thick, most = 3, lumps, heads, rim } = this.look;
		sheet.shore( work, ground, this.cover, { S: waves.sea( shares ), shape: waves.shape, slope: waves.slope, lost: waves.lost, water, P: { cells, cell, count: sheet.points, corner, short: 1, fade: 0.1, sides, rim, thick, lumps, time, ride, heads, small: ripples?.cell ?? 0, small_corner: ripples?.corner ?? [ 0, 0 ], small_cells: ripples?.cells ?? [ 0, 0 ], apart, most }, ripples: ripples?.state ?? this.still } );
		return this;

	}

	/** What water.wgsl shades by. */
	given( water: WaterKind, { white }: SkyOverWater ): Given {

		const { cover, rings, silt, none, ringed, look: { crumbs }, coast: { foam, corner, cells, cell } } = this, light = water.silt ?? [ 0, 0, 0 ];
		return { ...cover.given, R: { rings: rings && crumbs ? [ ...foam.corner, ringed[ 0 ] * crumbs.cell, ringed[ 1 ] * crumbs.cell ] : [ 0, 0, 0, 0 ], hung: silt ? [ ...corner, cells[ 0 ] * cell, cells[ 1 ] * cell ] : [ 0, 0, 0, 0 ], sand: [ ...light.map( ( c, i ) => c * white[ i ] ), 1.6 ] }, rings: rings ?? none, silt: silt ? this.silt! : none };

	}

	/** What washed.wgsl shades the ground by. */
	left( { over = [ 0.46, 0.49, 0.59 ], white = [ 0.86, 0.88, 0.89 ] }: WaterKind, { foam = 1 } = {} ): Given {

		const V: Block = { over: [ ...wide( over ), this.look.carries ], white: [ ...wide( white ), this.look.creeps ?? 0 ], uneven: 0.13, shown: foam, sun: 0.265 * Math.PI / 180, damp: this.look.damp ?? 0 };
		return { ...this.cover.given, wet: this.wet, V };

	}

	destroy(): void {

		for ( const thing of [ this.cover, this.wet, this.rings, this.silt, this.strewn, this.none, this.still ] ) thing?.destroy();

	}

}
