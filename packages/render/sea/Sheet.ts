// The water's surface for one picture: a grid's points (View.ts), moved by the waves, ready to be drawn.
import { BUFFER, type GpuBuffer, type RenderPass } from '../light/Gpu.ts';
import { pour, type Drawer, type Given, type Kernels, type Work } from './Kernels.ts';
import { EARTH, type Grid } from './View.ts';
import { ALL, type Shares, type Waves } from './Waves.ts';

export class Sheet {

	readonly points: number;
	/** the still sea's points; what surface.wgsl or skin.wgsl leaves, two for each; the ways they look and how shallow the water is (facing.wgsl) */
	readonly rest: GpuBuffer;
	readonly water: GpuBuffer;
	readonly facing: GpuBuffer;
	private readonly faces: GpuBuffer;
	private readonly between: GpuBuffer;
	private readonly leans: GpuBuffer;
	private readonly corners: number;
	private readonly betweens: number;

	constructor( private readonly kernels: Kernels, grid: Grid ) {

		const { kit } = kernels, keep = ( label: string, data: ArrayBufferView, usage = 0 ) => {

			const buffer = kit.buffer( label, Math.max( data.byteLength, 16 ), BUFFER.STORAGE | BUFFER.COPY_DST | usage );
			pour( kit, buffer, data );
			return buffer;

		};
		this.points = grid.rest.length / 4;
		this.corners = grid.faces.length;
		this.betweens = grid.between.length / 4;
		this.rest = keep( 'still sea', grid.rest );
		this.faces = keep( 'water faces', grid.faces, BUFFER.INDEX );
		this.between = keep( 'water betweens', grid.between );
		this.water = kit.buffer( 'water', this.points * 32 );
		this.facing = kit.buffer( 'water facing', this.points * 16 );
		this.leans = kit.buffer( 'water leans', this.points * 12 );

	}

	/** The open sea at its moment, at every point. */
	open( work: Work, waves: Waves, shares: Shares = ALL ): this {

		work.each( this.kernels.kernel( 'surface.wgsl' ), { S: waves.sea( shares ), Q: { count: this.points, first: 0, a: 0, b: 0 }, shape: waves.shape, slope: waves.slope, rest: this.rest, lost: waves.lost, out: this.water }, this.points );
		return this;

	}

	/** Once the points stand: the earth's curve, the rows' gaps, the way each point looks. `shore`: the points know the water's depth. */
	settle( work: Work, eye: readonly [ number, number ], { curved = false, shore = false } = {} ): this {

		const { kernels, points, water, between, leans, facing, rest, faces } = this, squares = this.corners / 6;
		const P = { eye, bend: curved ? 0.5 / EARTH : 0, points, faces: squares, betweens: this.betweens, shore: shore ? 1 : 0 }, run = ( entry: string, given: Given, count: number ) => work.each( kernels.kernel( 'facing.wgsl', entry ), { P, ...given }, count );
		if ( curved ) run( 'sink', { water, rest }, points );
		if ( this.betweens > 0 ) run( 'straighten', { water, between }, this.betweens );
		work.clear( leans );
		run( 'gather', { water, corners: faces, leans }, squares );
		run( 'settle', { water, leans, facing }, points );
		return this;

	}

	draw( pass: RenderPass, set: ( drawer: Drawer, given: Given ) => void, drawer: Drawer, given: Given ): void {

		set( drawer, { water: this.water, facing: this.facing, rest: this.rest, ...given } );
		pass.setIndexBuffer( this.faces, 'uint32' );
		pass.drawIndexed( this.corners );

	}

	destroy(): void {

		for ( const buffer of [ this.rest, this.water, this.facing, this.faces, this.between, this.leans ] ) buffer.destroy();

	}

}
