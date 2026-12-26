// Grass: every blade round the eye, sown anew for each picture on the graphics card ( Wohllaib, Procedural Grass in Ghost of
// Tsushima, 2021 ).
//
// The ground is first drawn from right above, near the eye finely and farther off more coarsely, so that a blade can ask how
// high it stands and how much of the ground there is turf. That is done again only when the eye has gone some way or finer
// ground has come. Rings round the eye have ever wider grids of ever wider blades.
import { BUFFER, TEXTURE, type Encoder, type GpuBuffer, type GpuSampler, type GpuTexture, type Kit, type RenderPass } from '../../render/detail/index.ts';
import corner from '../land/corner.wgsl?raw';
import shares from '../land/shares.wgsl?raw';
import type { Tiles } from '../land/Tiles.ts';
import { planesOf, type Vec, type View } from '../maths.ts';
import frame from '../picture/frame.wgsl?raw';
import blade from './blade.wgsl?raw';
import lay from './lay.wgsl?raw';
import sow from './sow.wgsl?raw';

/** half the sides of the two pictures of the ground, metres, how many places they have on a side, and how high they reach up and down together */
const HALVES = [ 40, 190 ], SIDE = 1024, HIGH = 4000;
/** each ring: how far apart its blades stand, from where to where it goes, how wide they are, in how many pieces they bend, and how many there may be */
const RINGS = [
	{ step: 0.04, from: 0, to: 11, wide: 0.0085, rows: 5, most: 400000 },
	{ step: 0.066, from: 11, to: 30, wide: 0.0135, rows: 3, most: 500000 },
	{ step: 0.13, from: 30, to: 78, wide: 0.028, rows: 2, most: 600000 },
	{ step: 0.27, from: 78, to: 178, wide: 0.06, rows: 1, most: 500000 },
];

interface Ring { uniform: GpuBuffer; blades: GpuBuffer; args: GpuBuffer }

export class Lawn {

	private readonly kit: Kit;
	/** how high the ground is near the eye, finely and more coarsely */
	readonly highs: GpuTexture;
	private readonly lies: GpuTexture;
	private readonly depth: GpuTexture;
	private readonly lays: GpuBuffer[];
	private readonly sown: GpuBuffer;
	private readonly green: GpuBuffer;
	private readonly rings: Ring[];
	private readonly middles: ( [ number, number ] | null )[] = [ null, null ];
	private readonly known = [ '', '' ];
	private readonly bare: Record<string, GpuBuffer | GpuTexture | GpuSampler>;

	/** `bare`: what sharesAt reads: `maps` and `smoothly`; `green`: the turf's own colour. */
	constructor( kit: Kit, green: readonly number[], bare: { maps: GpuTexture; smoothly: GpuSampler } ) {

		this.kit = kit;
		this.bare = bare;
		const usage = TEXTURE.SAMPLED | TEXTURE.TARGET;
		this.highs = kit.texture( 'highs', 'r32float', [ SIDE, SIDE, 2 ], usage );
		this.lies = kit.texture( 'lies', 'rgba8unorm', [ SIDE, SIDE, 2 ], usage );
		this.depth = kit.texture( 'lay depth', 'depth32float', [ SIDE, SIDE ], TEXTURE.TARGET );
		this.lays = HALVES.map( ( _, k ) => kit.buffer( `lay ${ k }`, 16, BUFFER.UNIFORM | BUFFER.COPY_DST ) );
		this.sown = kit.buffer( 'sown', 128, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.green = kit.uniform( 'green', Float32Array.of( ...green, 0 ) );
		this.rings = RINGS.map( ( r, k ) => ( { uniform: kit.buffer( `ring ${ k }`, 32, BUFFER.UNIFORM | BUFFER.COPY_DST ), blades: kit.buffer( `blades ${ k }`, r.most * 32 ), args: kit.buffer( `ring args ${ k }`, 16, BUFFER.STORAGE | BUFFER.INDIRECT | BUFFER.COPY_DST | BUFFER.COPY_SRC ) } ) );

	}

	/** Draws the ground from above where the eye has moved on or other ground has come. */
	lay( encoder: Encoder, eye: Vec, tiles: Tiles, ground: Record<string, GpuBuffer | GpuTexture | GpuSampler> ): void {

		HALVES.forEach( ( half, k ) => {

			const texel = 2 * half / SIDE, last = this.middles[ k ], there = tiles.within( eye[ 0 ], eye[ 2 ], half );
			if ( last && this.known[ k ] === there && Math.hypot( last[ 0 ] - eye[ 0 ], last[ 1 ] - eye[ 2 ] ) < half * 0.06 ) return;
			const middle: [ number, number ] = [ Math.round( eye[ 0 ] / texel ) * texel, Math.round( eye[ 2 ] / texel ) * texel ];
			this.middles[ k ] = middle;
			this.known[ k ] = there;
			this.kit.device.queue.writeBuffer( this.lays[ k ], 0, Float32Array.of( ...middle, half, HIGH ) );
			const view = ( t: GpuTexture ): object => t.createView( { dimension: '2d', baseArrayLayer: k, arrayLayerCount: 1 } );
			const pass = encoder.beginRenderPass( { colorAttachments: [ { view: view( this.highs ), clearValue: [ - 1e4, 0, 0, 0 ], loadOp: 'clear', storeOp: 'store' }, { view: view( this.lies ), clearValue: [ 0, 0.5, 0.5, 0 ], loadOp: 'clear', storeOp: 'store' } ], depthStencilAttachment: { view: this.depth.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'discard' } } );
			this.kit.render( 'lay', frame + corner + shares + lay, { targets: [ { format: 'r32float' }, { format: 'rgba8unorm' } ], depth: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' } } ).set( pass, { ...ground, ...this.bare, lay: this.lays[ k ] } );
			tiles.draw( pass, Float32Array.of( 1, 0, 0, half - middle[ 0 ], - 1, 0, 0, half + middle[ 0 ], 0, 0, 1, half - middle[ 1 ], 0, 0, - 1, half + middle[ 1 ] ) );
			pass.end();

		} );
	}

	/** Where the two pictures of the ground lie: x, z and half as wide as they are. */
	get nears(): number[] {

		return HALVES.flatMap( ( half, k ) => [ ...( this.middles[ k ] ?? [ 1e6, 1e6 ] ), half, 0 ] );

	}

	/** Finds the blades that are in sight. */
	sow( encoder: Encoder, uniform: GpuBuffer, view: View ): void {

		const { kit, middles } = this, { queue } = kit.device, { eye } = view;
		queue.writeBuffer( this.sown, 0, Float32Array.of( ...planesOf( view.clip ), ...middles[ 0 ]!, ...middles[ 1 ]!, ...HALVES, 0, 0 ) );
		const pass = encoder.beginComputePass( { label: 'sow' } );
		RINGS.forEach( ( r, k ) => {

			const { uniform: ring, blades, args } = this.rings[ k ], count = Math.ceil( 2 * r.to / r.step ) + 1, corner = [ eye[ 0 ], eye[ 2 ] ].map( ( v ) => Math.floor( ( v - r.to ) / r.step ) * r.step );
			queue.writeBuffer( ring, 0, Float32Array.of( ...corner, r.step, count, r.from, r.to, r.wide, r.most ) );
			queue.writeBuffer( args, 0, Uint32Array.of( ( r.rows + 1 ) * 2 - 1, 0, 0, 0 ) );
			kit.compute( 'sow', frame + shares + sow ).run( pass, { frame: uniform, ring, sown: this.sown, highs: this.highs, lies: this.lies, blades, args, ...this.bare }, Math.ceil( count / 8 ), Math.ceil( count / 8 ) );

		} );
		pass.end();

	}

	draw( pass: RenderPass, uniform: GpuBuffer ): void {

		RINGS.forEach( ( r, k ) => {

			this.kit.render( 'blades', frame + shares + blade, { constants: { ROWS: r.rows }, targets: [ { format: 'rgba8unorm' }, { format: 'rgba16float' }, { format: 'rgba16float' } ], primitive: { topology: 'triangle-strip' }, depth: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' } } ).set( pass, { frame: uniform, blades: this.rings[ k ].blades, green: this.green, ...this.bare } );
			pass.drawIndirect( this.rings[ k ].args, 0 );

		} );

	}

	/** How many blades each ring had last. */
	async tell(): Promise<number[]> {

		return Promise.all( this.rings.map( async ( r ) => new Uint32Array( await this.kit.read( r.args ) )[ 1 ] ) );

	}

}
