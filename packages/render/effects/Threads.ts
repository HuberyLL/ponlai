// Draws the energies that shapes hold (Held.ts): the shaders find each bit of every thread anew for each frame
// (threads.wgsl) and draw them as ribbons (ribbons.wgsl) into a picture that is laid over the frame.
import { BUFFER, TEXTURE, type Bindings, type GpuBuffer, type GpuTexture, type Kit } from '../light/Gpu.ts';
import type { Vec } from '../light/Directions.ts';
import type { Seen } from '../light/Light.ts';
import { overBy } from './Course.ts';
import { BITS, SKEIN, THREADS, muchOf, skeinsAt, told, type Holding } from './Held.ts';
import common from '../light/common.wgsl?raw';
import mistCode from '../light/mist.wgsl?raw';
import volume from '../light/volume.wgsl?raw';
import overlay from '../light/overlay.wgsl?raw';
import shape from './shape.wgsl?raw';
import curled from './curled.wgsl?raw';
import power from './power.wgsl?raw';
import threads from './threads.wgsl?raw';
import ribbons from './ribbons.wgsl?raw';
import window_ from './window.wgsl?raw';

/** The most skeins at a time, and the most rings that are seen through. */
const MOST = 4096, OPEN = 4;

/** Another place as one sees it through a ring: its picture, taken with the same camera, how bright it is over what the picture says, and how bright it is so on the average. */
export interface View { picture: GpuTexture; bright: number; light: Vec }

export class Threads {

	/** all shapes there are, for whoever asks where a place on one is (shape.wgsl) */
	forms: GpuBuffer;
	private powers: GpuBuffer;
	private bits: GpuBuffer | null = null;
	private readonly skeins: GpuBuffer;
	private readonly now: GpuBuffer;
	private picture: GpuTexture | null = null;
	private all: readonly Holding[] = [];
	private count = 0;
	private readonly through: readonly GpuBuffer[];
	private open: { at: GpuBuffer; view: View; long: number }[] = [];

	constructor( private readonly kit: Kit, private readonly views: Readonly<Record<string, View>> = {} ) {

		this.skeins = kit.buffer( 'skeins', MOST * SKEIN * 4, BUFFER.STORAGE | BUFFER.COPY_DST );
		this.now = kit.uniform( 'now, for threads', new Float32Array( 4 ) );
		this.through = Array.from( { length: OPEN }, () => kit.uniform( 'an open ring', new Float32Array( 4 ) ) );
		this.forms = this.filled( 'shapes', told( [] ).forms );
		this.powers = this.filled( 'energies', told( [] ).powers );

	}

	private filled( label: string, data: Float32Array ): GpuBuffer {

		const buffer = this.kit.buffer( label, data.byteLength, BUFFER.STORAGE | BUFFER.COPY_DST );
		this.kit.device.queue.writeBuffer( buffer, 0, data );
		return buffer;

	}

	/** All energies there ever are. */
	hold( all: readonly Holding[] ): void {

		const { forms, powers } = told( all );
		this.forms.destroy();
		this.powers.destroy();
		this.forms = this.filled( 'shapes', forms );
		this.powers = this.filled( 'energies', powers );
		this.all = all;

	}

	/** Finds every thread as it is at a second; `drift`: how the wind goes there, metres a second. */
	find( time: number, drift: Vec ): void {

		const { kit } = this, { queue } = kit.device, skeins = skeinsAt( this.all, time, MOST );
		this.open = this.all.flatMap( ( one, form ) => {

			const view = one.held.opens === undefined ? undefined : this.views[ one.held.opens ], since = time - one.begins;
			return view && since > 0 && since < overBy( one.course ) ? [ { form, view, long: one.shape.long, much: Math.min( 2 * muchOf( one, time ), 1 ) } ] : [];

		} ).slice( 0, OPEN ).map( ( { form, view, long, much }, i ) => {

			const numbers = Float32Array.of( time, 0, much, view.bright ), at = this.through[ i ];
			new Uint32Array( numbers.buffer )[ 1 ] = form;
			queue.writeBuffer( at, 0, numbers );
			return { at, view, long };

		} );
		this.count = skeins.length / SKEIN;
		if ( this.count === 0 ) return;
		const bytes = this.count * THREADS * BITS * 16;
		if ( ! this.bits || this.bits.size < bytes ) {

			this.bits?.destroy();
			this.bits = kit.buffer( 'threads', Math.ceil( bytes * 1.25 / 65536 ) * 65536, BUFFER.STORAGE );

		}
		queue.writeBuffer( this.skeins, 0, skeins );
		queue.writeBuffer( this.now, 0, Float32Array.of( time, ...drift ) );
		const groups = this.count * THREADS * BITS / 64;
		kit.computing( 'threads', ( pass ) => kit.compute( 'threads', [ common, shape, curled, volume, power, threads ].join( '\n' ) ).run( pass, { bits: this.bits!, powers: this.powers, skeins: this.skeins, now: this.now, forms: this.forms }, groups ) );

	}

	/** Lays them over a frame's lit things, all but those that stand behind one; `mist`: what is between them and the eye. */
	lay( seen: Seen, frame: GpuBuffer, mist: Bindings ): void {

		const { kit } = this, { width, height } = seen;
		if ( this.count === 0 && this.open.length === 0 ) return;
		if ( this.picture?.width !== width || this.picture.height !== height ) {

			this.picture?.destroy();
			this.picture = kit.texture( 'threads', 'rgba16float', [ width, height ], TEXTURE.TARGET | TEXTURE.SAMPLED );

		}
		const picture = this.picture, more = { srcFactor: 'one', dstFactor: 'one' };
		const step = kit.render( 'threads', [ common, mistCode, volume, power, ribbons ].join( '\n' ), { primitive: { topology: 'triangle-strip' }, targets: [ { format: 'rgba16float', blend: { color: more, alpha: more } } ], depth: { format: 'depth32float', depthWriteEnabled: false, depthCompare: 'greater' } } );
		const code = [ common, mistCode, volume, shape, window_ ].join( '\n' ), behind = this.open.length === 0 ? null : kit.render( 'an open ring', code, { primitive: { cullMode: 'none' }, targets: [ { format: 'rgba16float', blend: { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } } } ], depth: { format: 'depth32float', depthWriteEnabled: false, depthCompare: 'greater' } } );
		kit.submit( 'threads', ( encoder ) => {

			const pass = encoder.beginRenderPass( { label: 'threads', colorAttachments: [ { view: picture.createView(), loadOp: 'clear', storeOp: 'store' } ], depthStencilAttachment: { view: seen.depth.createView(), depthReadOnly: true } } );
			for ( const { at, view, long } of this.open ) {

				behind!.set( pass, { eye: seen.eye, through: at, picture: view.picture, softly: kit.sampler( 'softly', true ), forms: this.forms, ...mist } );
				pass.draw( 3 * ( long - 1 ) );

			}
			if ( this.count > 0 ) {

				step.set( pass, { eye: seen.eye, bits: this.bits!, powers: this.powers, skeins: this.skeins, ...mist } );
				pass.draw( 4, this.count * THREADS * ( BITS - 1 ) );

			}
			pass.end();

		} );
		kit.computing( 'overlay', ( pass ) => kit.compute( 'overlay', overlay ).run( pass, { over: picture, frame }, Math.ceil( width / 8 ), Math.ceil( height / 8 ) ) );

	}

	destroy(): void { for ( const one of [ this.forms, this.powers, this.bits, this.skeins, this.now, this.picture, ...this.through ] ) one?.destroy(); }

}
