// The water in the air as a picture shows it: the drops one by one (drops.wgsl) and the mist of all that are too fine for that (mist.wgsl, fog.wgsl),
// with the light that goes about in it (scatter.wgsl).
import { BUFFER, TEXTURE, type GpuBuffer, type GpuTexture, type RenderPass } from '../detail/Gpu.ts';
import { wide, type SkyOverWater } from './Heaven.ts';
import type { Block, Drawer, Given, Kernels, Work } from './Kernels.ts';
import type { Vec } from './View.ts';

export interface MistLook {
	/** the box of air that it is looked for in, and the side of a cell, metres */
	from: Vec;
	to: Vec;
	cell: number;
	/** what the cloud of one entry of the list hides, m²; how fast it drifts apart, m/s; the seconds until it is all there, and until it has thinned out */
	veil: number;
	spreads: number;
	grows: number;
	fades: number;
}
export interface FlyingLook {
	/** no drop is shown smaller than with this radius, metres */
	least: number;
	mist?: MistLook;
}

const WHITE: Vec = [ 0.93, 0.95, 0.96 ];
/** How long a picture is lit, seconds. */
const SHUTTER = 1 / 48;
/** The unit of the mist's sums. */
const ONE = 1 / 4096;
/** A cell of the light in the mist is so many of the mist's own wide; and so many cells far it goes, there and back. */
const WIDE = 4, STEPS = 48;
/** Over a picture whose fourth number is how much of the pass counts at a pixel: what is laid on it counts as much. */
const OVER = { color: { operation: 'add', srcFactor: 'dst-alpha', dstFactor: 'one-minus-src-alpha' }, alpha: { operation: 'add', srcFactor: 'zero', dstFactor: 'one' } } as const;

export class Flying {

	private readonly fog: GpuTexture | null = null;
	private readonly crossed: GpuTexture | null = null;
	/** the light that goes about in the mist, on wider cells: for who reads it, and as it is worked out */
	private readonly aside: GpuTexture | null = null;
	private readonly light: { held: GpuBuffer; last: GpuBuffer; next: GpuBuffer } | null = null;
	private readonly cells: readonly number[] = [ 0, 0, 0 ];
	private readonly wide: readonly number[] = [ 0, 0, 0 ];
	/** the mist's sums, and room for a haze that it has none of */
	private readonly sums: GpuBuffer | null = null;
	private readonly haze: GpuBuffer | null = null;

	/** `list`: spray.wgsl's drops, eight numbers to each. */
	constructor( private readonly kernels: Kernels, private readonly heaven: SkyOverWater, private readonly drops: { list: GpuBuffer; count: number }, private readonly look: FlyingLook ) {

		const { kit } = kernels, { mist } = look;
		if ( ! mist ) return;
		this.wide = mist.from.map( ( q, i ) => Math.ceil( ( mist.to[ i ] - q ) / mist.cell / WIDE ) );
		this.cells = this.wide.map( ( n ) => n * WIDE );
		this.fog = kit.texture( 'mist', 'r32float', this.cells, TEXTURE.SAMPLED | TEXTURE.STORAGE, '3d' );
		this.crossed = kit.texture( 'ways through the mist', 'rgba16float', this.cells.map( ( n ) => n / 2 ), TEXTURE.SAMPLED | TEXTURE.STORAGE, '3d' );
		this.aside = kit.texture( 'light in the mist', 'rgba16float', this.wide, TEXTURE.SAMPLED | TEXTURE.STORAGE, '3d' );
		const n = this.wide[ 0 ] * this.wide[ 1 ] * this.wide[ 2 ];
		this.light = { held: kit.buffer( 'mist by wide cells', n * 8 ), last: kit.buffer( 'light through the mist', n * 24 ), next: kit.buffer( 'light through the mist after', n * 24 ) };
		this.sums = kit.buffer( 'mist sums', this.cells[ 0 ] * this.cells[ 1 ] * this.cells[ 2 ] * 4 );
		this.haze = kit.filled( 'no haze', new Uint32Array( 8 ), BUFFER.STORAGE );

	}

	private numbers( turn = 0 ): Block {

		const { heaven, cells, look: { mist } } = this;
		return { corner: [ ...mist!.from, mist!.cell ], cells: [ ...cells, 0 ], toward: [ ...heaven.toward, ONE ], sunlight: [ ...heaven.sun, turn ] };

	}

	/** The mist of the drops as they are now, and the sun's light in it. `below`: what sunlit.wgsl binds, for the land's shadow on it (WaterDepths.given). */
	lay( work: Work, below: Given ): this {

		const { kernels, drops: { list, count }, look: { mist }, cells, wide, fog, crossed, aside, light, sums, haze } = this;
		if ( ! mist || ! fog || ! crossed || ! aside || ! light || ! sums || ! haze ) return this;
		const { from, cell, veil, spreads, grows, fades } = mist, F = this.numbers();
		work.clear( sums ).each( kernels.kernel( 'mist.wgsl' ), { P: { cells, cell, corner: from, veil, grows, one: ONE, count, spreads, fades, shutter: SHUTTER, wide: 0, thaws: 0 }, drops: list, sums, haze }, count );
		work.run( kernels.kernel( 'fog.wgsl', 'lay' ), { F, sums, into: fog }, cells[ 0 ] / 4, cells[ 1 ] / 4, cells[ 2 ] / 4 );
		work.run( kernels.kernel( 'fog.wgsl', 'cross_it' ), { F, fog, into_lit: crossed }, cells[ 0 ] / 8, cells[ 1 ] / 8, cells[ 2 ] / 8 );
		const run = ( entry: string, given: Given ) => work.run( kernels.kernel( 'scatter.wgsl', entry ), { S: { corner: [ ...from, WIDE * cell ], cells: [ ...wide, WIDE ] }, held: light.held, ...given }, wide[ 0 ] / 4, wide[ 1 ] / 4, wide[ 2 ] / 4 );
		work.clear( light.last );
		run( 'gather_it', { ...below, ...this.shading, fog } );
		for ( let k = 0; k < STEPS; k ++ ) {

			run( 'spread', { last: light.last, next: light.next } );
			[ light.last, light.next ] = [ light.next, light.last ];

		}
		run( 'tell', { last: light.last, into: aside } );
		return this;

	}

	/** What veiled.wgsl binds: the mist as it shades what is in it and under it. */
	get shading(): Given | undefined {

		const { crossed, aside, look: { mist } } = this;
		return mist && crossed && aside ? { M: { corner: [ ...mist.from, 2 * mist.cell ] }, crossed, aside } : undefined;

	}

	/** The drops, among all that stands there. `below`: what sunlit.wgsl and lands.wgsl bind (WaterDepths.given). */
	draw( pass: RenderPass, set: ( drawer: Drawer, given: Given ) => void, { E, A, below, turn }: { E: Block; A: Block; below: Given; turn: number } ): void {

		const { kernels, heaven, drops: { list, count }, look: { least } } = this;
		set( kernels.drawer( 'drops.wgsl', { targets: [ { format: 'rgba16float', blend: OVER } ], depth: { format: 'depth32float', depthWriteEnabled: false, depthCompare: 'greater' } } ), { E, A, D: { white: [ ...wide( WHITE ), least ], shutter: SHUTTER, pass_now: turn }, drops: list, bright: heaven.bright, ...below } );
		pass.draw( 6, count );

	}

	/** The mist, over a picture that is done; `depth`: how far all stands in it. */
	veil( work: Work, light: GpuTexture, depth: GpuTexture, { E, A, below, turn }: { E: Block; A: Block; below: Given; turn: number } ): void {

		const { kernels, heaven: { bright, smooth: smooth_round }, fog } = this;
		if ( ! fog ) return;
		work.draw( { colorAttachments: [ { view: light.createView(), loadOp: 'load', storeOp: 'store' } ] }, ( pass, set ) => {

			set( kernels.drawer( 'fog.wgsl', { vertex: 'all_over', fragment: 'march', targets: [ { format: 'rgba16float', blend: OVER } ] } ), { F: this.numbers( turn ), E, A, fog, behind_it: depth, bright, smooth_round, ...below } );
			pass.draw( 3 );

		} );

	}

	destroy(): void {

		for ( const thing of [ this.fog, this.crossed, this.aside, this.light?.held, this.light?.last, this.light?.next, this.sums, this.haze ] ) thing?.destroy();

	}

}
