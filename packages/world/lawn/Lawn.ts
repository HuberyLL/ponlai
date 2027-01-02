// Grass: every blade round the eye, sown anew for each picture on the graphics card ( Wohllaib, Procedural Grass in Ghost of
// Tsushima, 2021 ).
//
// The ground is first drawn from right above, near the eye finely and farther off more coarsely, so that a blade can ask how
// high it stands and how much of the ground there is turf; on a field it stands in the rows of what was sown there ( land/ways.wgsl ). With the distance there are fewer and wider blades ( sow.wgsl ):
// each ring round the eye has a grid twice as wide as the last, and of its blades those that are in the last one's, too.
import { BUFFER, TEXTURE, type Bindings, type Encoder, type GpuBuffer, type GpuSampler, type GpuTexture, type Kit, type RenderPass } from '../../render/detail/index.ts';
import corner from '../land/corner.wgsl?raw';
import shares from '../land/shares.wgsl?raw';
import ways from '../land/ways.wgsl?raw';
import type { Tiles } from '../land/Tiles.ts';
import { planesOf, type Vec, type View } from '../maths.ts';
import frame from '../picture/frame.wgsl?raw';
import rained from '../rain/rained.wgsl?raw';
import behind from '../things/behind.wgsl?raw';
import blade from './blade.wgsl?raw';
import lay from './lay.wgsl?raw';
import sow from './sow.wgsl?raw';

/** half the sides of the pictures of the ground, metres ( grass asks the first two, the water all: sea.wgsl ), how many places they have on a side, and how high they reach up and down together */
const HALVES = [ 40, 200, 1200 ], SIDE = 1024, HIGH = 4000;
/** when the eye has gone so far, of that half, one is drawn anew; and after so many times as far at once, whatever else is */
const STEP = 1 / 64, LEAP = 4;
/** how far the finest places lie from each other ( sow.wgsl ) */
const PLACE = 0.04;
/** each ring: how far it goes, in how many pieces its blades bend, and how many there may be */
const RINGS = [ { to: 14, rows: 5, most: 400000 }, { to: 30, rows: 5, most: 400000 }, { to: 62, rows: 3, most: 500000 }, { to: 125, rows: 2, most: 500000 }, { to: 190, rows: 2, most: 300000 } ];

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
	private readonly middles: ( [ number, number ] | null )[] = HALVES.map( () => null );
	/** which ground each of them shows ( Tiles.turn ) */
	private readonly turns = HALVES.map( () => - 1 );
	private readonly bare: Record<string, GpuBuffer | GpuTexture | GpuSampler>;
	private readonly laid: { WORKED: number };

	/** `bare`: what sharesAt and grassOn read; `laid`: whether there are ways and fields ( lived/Ways.ts ); `green`: the turf's own colour. */
	constructor( kit: Kit, green: readonly number[], bare: Record<string, GpuBuffer | GpuTexture | GpuSampler>, laid: { WORKED: number } ) {

		this.kit = kit;
		this.bare = bare;
		this.laid = laid;
		const usage = TEXTURE.SAMPLED | TEXTURE.TARGET;
		this.highs = kit.texture( 'highs', 'r32float', [ SIDE, SIDE, HALVES.length ], usage );
		this.lies = kit.texture( 'lies', 'rgba8unorm', [ SIDE, SIDE, HALVES.length ], usage );
		this.depth = kit.texture( 'lay depth', 'depth32float', [ SIDE, SIDE ], TEXTURE.TARGET );
		this.lays = HALVES.map( ( _, k ) => kit.buffer( `lay ${ k }`, 16, BUFFER.UNIFORM | BUFFER.COPY_DST ) );
		this.sown = kit.buffer( 'sown', 128, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.green = kit.uniform( 'green', Float32Array.of( ...green, 0 ) );
		this.rings = RINGS.map( ( r, k ) => ( { uniform: kit.buffer( `ring ${ k }`, 32, BUFFER.UNIFORM | BUFFER.COPY_DST ), blades: kit.buffer( `blades ${ k }`, r.most * 32 ), args: kit.buffer( `ring args ${ k }`, 16, BUFFER.STORAGE | BUFFER.INDIRECT | BUFFER.COPY_DST | BUFFER.COPY_SRC ) } ) );

	}

	/** Draws the ground from above, where the eye has gone on or the ground is another than it was: one picture of it in a frame, the one that is farthest behind. */
	lay( encoder: Encoder, eye: Vec, tiles: Tiles, ground: Record<string, GpuBuffer | GpuTexture | GpuSampler> ): void {

		const behind = HALVES.map( ( half, k ) => {

			const middle = this.middles[ k ];
			return middle ? Math.hypot( eye[ 0 ] - middle[ 0 ], eye[ 2 ] - middle[ 1 ] ) / ( half * STEP ) + ( this.turns[ k ] === tiles.turn ? 0 : 1 ) : Infinity;

		} ), next = behind.indexOf( Math.max( 1, ...behind ) );
		HALVES.forEach( ( half, k ) => {

			if ( k !== next && behind[ k ] < LEAP ) return;
			this.turns[ k ] = tiles.turn;
			// ( by whole places, so that each shows the same spot from one picture to the next )
			const texel = 2 * half / SIDE, middle: [ number, number ] = [ Math.round( eye[ 0 ] / texel ) * texel, Math.round( eye[ 2 ] / texel ) * texel ];
			this.middles[ k ] = middle;
			this.kit.device.queue.writeBuffer( this.lays[ k ], 0, Float32Array.of( ...middle, half, HIGH ) );
			const view = ( t: GpuTexture ): object => t.createView( { dimension: '2d', baseArrayLayer: k, arrayLayerCount: 1 } );
			const pass = encoder.beginRenderPass( { label: 'lay', colorAttachments: [ { view: view( this.highs ), clearValue: [ - 1e4, 0, 0, 0 ], loadOp: 'clear', storeOp: 'store' }, { view: view( this.lies ), clearValue: [ 0, 1, 0, 0 ], loadOp: 'clear', storeOp: 'store' } ], depthStencilAttachment: { view: this.depth.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'discard' } } );
			this.kit.render( 'lay', [ frame, corner, shares, ways, lay ], { constants: this.laid, targets: [ { format: 'r32float' }, { format: 'rgba8unorm' } ], depth: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' } } ).set( pass, { ...ground, ...this.bare, lay: this.lays[ k ] } );
			tiles.draw( pass, Float32Array.of( 1, 0, 0, half - middle[ 0 ], - 1, 0, 0, half + middle[ 0 ], 0, 0, 1, half - middle[ 1 ], 0, 0, - 1, half + middle[ 1 ] ) );
			pass.end();

		} );

	}

	/** Where the pictures of the ground lie: x, z and half as wide as they are. */
	get nears(): number[] {

		return HALVES.flatMap( ( half, k ) => [ ...( this.middles[ k ] ?? [ 1e6, 1e6 ] ), half, 0 ] );

	}

	/** Finds the blades that are in sight, and not hidden by what is in the picture `before` them. */
	sow( encoder: Encoder, uniform: GpuBuffer, view: View, before: Bindings ): void {

		const { kit, middles } = this, { queue } = kit.device, { eye } = view;
		queue.writeBuffer( this.sown, 0, Float32Array.of( ...planesOf( view.clip ), ...middles[ 0 ]!, ...middles[ 1 ]!, ...HALVES.slice( 0, 2 ), 0, 0 ) );
		const pass = encoder.beginComputePass( { label: 'sow' } );
		RINGS.forEach( ( r, k ) => {

			const { uniform: ring, blades, args } = this.rings[ k ], step = PLACE * 2 ** k, count = Math.ceil( 2 * r.to / step ) + 2, corner = [ eye[ 0 ], eye[ 2 ] ].map( ( v ) => Math.floor( ( v - r.to ) / step ) * step ), numbers = Float32Array.of( ...corner, step, count, RINGS[ k - 1 ]?.to ?? 0, r.to, 0, k === RINGS.length - 1 ? - r.most : r.most );
			// ( of the last ring none stays )
			new Int32Array( numbers.buffer )[ 6 ] = k;
			queue.writeBuffer( ring, 0, numbers );
			queue.writeBuffer( args, 0, Uint32Array.of( ( r.rows + 1 ) * 2 - 1, 0, 0, 0 ) );
			kit.compute( 'sow', [ frame, shares, ways, behind, sow ], 'main', this.laid ).run( pass, { frame: uniform, ring, sown: this.sown, highs: this.highs, lies: this.lies, blades, args, ...this.bare, ...before }, Math.ceil( count / 8 ), Math.ceil( count / 8 ) );

		} );
		pass.end();

	}

	/** `roofs`: what keeps the rain off ( rain/Roofs.ts ). */
	draw( pass: RenderPass, uniform: GpuBuffer, roofs: GpuTexture ): void {

		RINGS.forEach( ( r, k ) => {

			this.kit.render( 'blades', [ frame, shares, ways, rained, blade ], { constants: { ROWS: r.rows }, targets: [ { format: 'rgba8unorm' }, { format: 'rgba16float' }, { format: 'rgba16float' }, { format: 'r32uint' } ], primitive: { topology: 'triangle-strip' }, depth: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' } } ).set( pass, { frame: uniform, roofs, blades: this.rings[ k ].blades, green: this.green, ...this.bare } );
			pass.drawIndirect( this.rings[ k ].args, 0 );

		} );

	}

	/** How many blades each ring had last. */
	async tell(): Promise<number[]> {

		return Promise.all( this.rings.map( async ( r ) => new Uint32Array( await this.kit.read( r.args ) )[ 1 ] ) );

	}

}
