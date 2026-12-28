// Small things in the air, drawn over a frame (specks.wgsl): whoever fills their buffer says where each is
// and what it is like (speck.wgsl), and the light then lights them (Light.ts `air`).
import { BUFFER, TEXTURE, type Bindings, type GpuBuffer, type GpuTexture, type Kit } from '../detail/Gpu.ts';
import type { Seen } from './Light.ts';
import common from './common.wgsl?raw';
import mistCode from './mist.wgsl?raw';
import speck from './speck.wgsl?raw';
import specks from './specks.wgsl?raw';
import own from './specks-own.wgsl?raw';
import latest from './specks-late.wgsl?raw';
import overlay from './overlay.wgsl?raw';

/** Numbers in a speck. */
const WORDS = 16;
/** one lies over the other, and only shines where it hides nothing */
const OVER = { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, LAID = { primitive: { topology: 'triangle-strip' }, targets: [ { format: 'rgba16float', blend: { color: OVER, alpha: OVER } } ] };

export class Specks {

	all: GpuBuffer;
	private picture: GpuTexture | null = null;
	private size: GpuBuffer | null = null;

	constructor( private readonly kit: Kit, public count = 0 ) {

		this.all = kit.buffer( 'specks', Math.max( count, 1 ) * WORDS * 4, BUFFER.STORAGE | BUFFER.COPY_DST );

	}

	/** From now on there are so many. Where there was no room for them, nothing is left of those there were. */
	hold( count: number ): void {

		this.count = count;
		this.all = this.kit.roomy( this.all, count * WORDS * 4 );

	}

	/** Lays them over a frame's lit things, all but those that stand behind one; `mist`: what is between them and the eye (mist.wgsl). */
	lay( seen: Seen, frame: GpuBuffer, mist: Bindings ): void {

		const { kit } = this, { width, height } = seen;
		if ( this.picture?.width !== width || this.picture.height !== height ) {

			this.picture?.destroy();
			this.picture = kit.texture( 'specks', 'rgba16float', [ width, height ], TEXTURE.TARGET | TEXTURE.SAMPLED );

		}
		const picture = this.picture, step = kit.render( 'specks', [ common, mistCode, speck, own, specks ], { ...LAID, depth: { format: 'depth32float', depthWriteEnabled: false, depthCompare: 'greater' } } );
		kit.submit( 'specks', ( encoder ) => {

			const pass = encoder.beginRenderPass( { label: 'specks', colorAttachments: [ { view: picture.createView(), loadOp: 'clear', storeOp: 'store' } ], depthStencilAttachment: { view: seen.depth.createView(), depthReadOnly: true } } );
			step.set( pass, { eye: seen.eye, specks: this.all, ...mist } );
			pass.draw( 4, this.count );
			pass.end();

		} );
		kit.computing( 'overlay', ( pass ) => kit.compute( 'overlay', overlay ).run( pass, { over: picture, frame }, Math.ceil( width / 8 ), Math.ceil( height / 8 ) ) );

	}

	/** Lays them right over a picture of any size, for what is so fine and so fast that no picture tells anything of the next: gathering would leave a haze of it. `seen`: the picture that they stand in. */
	late( seen: Seen, onto: GpuTexture, mist: Bindings ): void {

		const { kit } = this, step = kit.render( 'specks, late', [ common, mistCode, speck, specks, latest ], { ...LAID, fragment: 'late' } ), size = this.size ??= kit.buffer( 'specks, onto', 16, BUFFER.UNIFORM | BUFFER.COPY_DST );
		kit.device.queue.writeBuffer( size, 0, Float32Array.of( onto.width, onto.height, 0, 0 ) );
		kit.submit( 'specks, late', ( encoder ) => {

			const pass = encoder.beginRenderPass( { label: 'specks, late', colorAttachments: [ { view: onto.createView(), loadOp: 'load', storeOp: 'store' } ] } );
			step.set( pass, { eye: seen.eye, specks: this.all, onto: size, stands: seen.depth, ...mist } );
			pass.draw( 4, this.count );
			pass.end();

		} );

	}

	destroy(): void {

		this.all.destroy();
		this.picture?.destroy();
		this.size?.destroy();

	}

}
