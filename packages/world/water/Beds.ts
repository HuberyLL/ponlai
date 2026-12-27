// How high the ground lies under a square of the water that moves: the land as it is known near the eye with the stones on it, drawn from
// straight above ( bed.wgsl ), a texel to each of the square's cells.
import { TEXTURE, type GpuBuffer, type GpuTexture, type Kit } from '../../render/detail/index.ts';
import type { Given, Kernels, Work } from '../../render/sea/index.ts';
import type { Things } from '../things/Things.ts';
import { TOPS } from '../things/format.ts';

/** Of a stone's place: three rows of four, the ball it lies in, which it is. */
const STONE = 20;

/** `corner`: x and the world's -z; `cell`: metres; `least`: stones less broad than this do not count, metres */
export interface Plot { corner: readonly [ number, number ]; cell: number; least: number }

export class Beds {

	/** of the square that was drawn last, metres over the still sea */
	readonly heights: GpuTexture;
	private readonly depths: GpuTexture;
	private readonly tops: GpuTexture;
	private stones: GpuBuffer;
	private numbers: Float32Array<ArrayBuffer>;

	/** `side`: cells along a side of every square; `level`: how high the still sea stands. */
	constructor( private readonly kit: Kit, private readonly kernels: Kernels, private readonly things: Things, private readonly side: number, private readonly level: number, tops?: GpuTexture ) {

		this.heights = kit.texture( `ground under ${ side }`, 'r32float', [ side, side ], TEXTURE.SAMPLED | TEXTURE.TARGET );
		this.depths = kit.texture( `ground depths ${ side }`, 'depth32float', [ side, side ], TEXTURE.TARGET );
		this.tops = tops ?? topsOf( kit, things );
		this.stones = this.roomFor( 256 );
		this.numbers = new Float32Array( 256 * STONE );

	}

	private roomFor( count: number ): GpuBuffer { return this.kit.buffer( 'stones in the water', count * STONE * 4 ); }

	/** Draws a square; `coast`: what sea.wgsl reads. One to a submit: the stones of the next would be there before it. */
	draw( work: Work, plot: Plot, coast: Given ): void {

		const { kit, kernels, side, level, heights, depths, tops } = this, count = this.gathered( plot ), { corner, cell } = plot, depth = { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' };
		const given: Given = { ...coast, P: { cells: [ side, side ], cell, level, corner, rough: 0, stony: 0, stones: 0, deepest: 0, from_: 0, into: 0, step: 0 }, tops, stones: this.stones };
		kit.device.queue.writeBuffer( this.stones, 0, this.numbers, 0, count * STONE );
		work.draw( { colorAttachments: [ { view: heights.createView(), clearValue: [ 0, 0, 0, 0 ], loadOp: 'clear', storeOp: 'store' } ], depthStencilAttachment: { view: depths.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'discard' } }, ( pass, set ) => {

			set( kernels.drawer( 'bed.wgsl', { vertex: 'everywhere', fragment: 'land', targets: [ { format: 'r32float' } ], depth } ), given );
			pass.draw( 3 );
			if ( ! count ) return;
			set( kernels.drawer( 'bed.wgsl', { vertex: 'stone_vs', fragment: 'stone_fs', targets: [ { format: 'r32float' } ], depth } ), given );
			pass.draw( 6, count );

		}, 'ground under water' );

	}

	/** The stones that lie in a square and are not too small; gives how many. */
	private gathered( { corner: [ x0, y0 ], cell, least }: Plot ): number {

		const { things, kit } = this, side = this.side * cell;
		let count = 0;
		for ( const { lot } of things.lots( x0, - y0 - side, x0 + side, - y0 ) ) for ( const { at, thing } of lot.stones ) {

			const p = lot.places, { ball } = things.built.things[ thing ], reach = ball[ 3 ] * Math.hypot( p[ at + 1 ], p[ at + 5 ], p[ at + 9 ] ), x = p[ at + 3 ] - x0, z = p[ at + 11 ] + y0 + side;
			if ( reach < least || x < - 2 * reach || z < - 2 * reach || x > side + 2 * reach || z > side + 2 * reach ) continue;
			if ( ( count + 1 ) * STONE > this.numbers.length ) {

				const { numbers, stones } = this;
				this.stones = this.roomFor( 2 * count );
				this.numbers = new Float32Array( 2 * count * STONE );
				this.numbers.set( numbers );
				// ( work that has been sent may still read it )
				void kit.device.queue.onSubmittedWorkDone().then( () => stones.destroy() );

			}
			this.numbers.set( [ ...p.subarray( at, at + 12 ), ...ball, thing, 0, 0, 0 ], count * STONE );
			count ++;

		}
		return count;

	}

}

/** How high every kind of stone stands over the plane it lies on, a picture each. */
export function topsOf( kit: Kit, things: Things ): GpuTexture {

	const known = things.built.things, tops = kit.texture( 'tops', 'r32float', [ TOPS, TOPS, Math.max( 2, known.length ) ], TEXTURE.SAMPLED | TEXTURE.COPY_DST );
	known.forEach( ( { tops: own }, k ) => { if ( own ) kit.device.queue.writeTexture( { texture: tops, origin: [ 0, 0, k ] }, Float32Array.from( own, ( v ) => v ?? - 1e4 ), { bytesPerRow: TOPS * 4 }, [ TOPS, TOPS, 1 ] ); } );
	return tops;

}
