// A picture drawn small and brought to its full size, with what the pictures before it have shown: by the game's own
// upscaler (packages/render/post/fsr3/), since the light's cost is counted by the pixel.
import type { WebGPURenderer } from 'three/webgpu';
import { BUFFER, type Encoder, type GpuBuffer, type GpuTexture, type Kit } from '../../../packages/render/detail/index.ts';
import type { Alone } from '../../../packages/render/post/fsr3/Alone.ts';
import common from '../../../packages/render/light/common.wgsl?raw';
import type { Place, PlaceView } from './Place.ts';
import type { Things } from './Things.ts';
import before from './before.wgsl?raw';
import full from './full.wgsl?raw';

/** How bright the middle of a picture is handed over. The upscaler takes the mean of what a pixel shows with what is bright pressed down, by its own number over one more than that: so all that shines, but for a flame itself, stays well under 1, or a leaf before the sky would hide more of it than it does. */
const MIDDLE = 0.01;

export class Larger {

	/** the picture at its full size: four numbers a pixel */
	readonly sum: GpuBuffer;
	private readonly last: GpuBuffer;
	private readonly bright: GpuBuffer;
	/** where the last picture showed a place */
	private was: Float32Array | null = null;
	private step = 0;
	private light = 0;

	private constructor( private readonly kit: Kit, private readonly place: Place, private readonly things: Things, private readonly fsr: Alone, private readonly width: number, private readonly height: number ) {

		this.sum = kit.buffer( 'the picture at its full size', width * height * 16, BUFFER.STORAGE | BUFFER.COPY_SRC );
		this.last = kit.uniform( 'the last picture', new Float32Array( 20 ) );
		this.bright = kit.uniform( 'how bright it is', new Float32Array( 4 ) );
		things.fineness = things.width / width;

	}

	static async of( renderer: WebGPURenderer, kit: Kit, place: Place, things: Things, width: number, height: number ): Promise<Larger> {

		const { Alone } = await import( '../../../packages/render/post/fsr3/Alone.ts' );
		return new Larger( kit, place, things, new Alone( renderer, things, { width, height } ), width, height );

	}

	/** Before a picture is drawn: how far to shift it. `time`: its second; `step`: how long after the last one. */
	begin( view: PlaceView, time: number, step: number ): [ x: number, y: number ] {

		this.step = step;
		return this.fsr.begin( { ...view, near: 0.05 }, time, step );

	}

	/** Brings what was just drawn and lit to its full size. */
	async bring( frame: GpuBuffer ): Promise<void> {

		const { kit, place, things, fsr, width, height, bright } = this, { width: w, height: h, eye, depth, facing, kind } = things, { inputs, output } = fsr as unknown as { inputs: Record<'colour' | 'depth' | 'moved', GpuTexture>; output: GpuTexture };
		// (one number for all of a clip, from its first picture: the middle of its brightnesses)
		if ( this.light === 0 ) {

			const all = new Float32Array( await kit.read( frame ) );
			let sum = 0, n = 0;
			for ( let i = 0; i < all.length; i += 4 * 97 ) {

				sum += Math.log2( Math.max( 0.2126 * all[ i ] + 0.7152 * all[ i + 1 ] + 0.0722 * all[ i + 2 ], 1e-9 ) );
				n ++;

			}
			this.light = MIDDLE / 2 ** ( sum / n );
			kit.device.queue.writeBuffer( bright, 0, Float32Array.of( this.light, 0, 0, 0 ) );

		}
		const now = things.toClip;
		kit.device.queue.writeBuffer( this.last, 0, Float32Array.of( ...this.was ?? now, this.step, this.light, 0, 0 ) );
		this.was = now;
		kit.computing( 'before', ( pass ) => kit.compute( 'before', [ common, place.sway.code, before ] ).run( pass, { eye, before: this.last, depth, facing, kind, frame, lit: inputs.colour, ahead: inputs.depth, went: inputs.moved, ...place.sway.bindings }, Math.ceil( w / 8 ), Math.ceil( h / 8 ) ) );
		this.watched( () => fsr.run() );
		kit.computing( 'full', ( pass ) => kit.compute( 'full', full ).run( pass, { bright, larger: output, sum: this.sum }, Math.ceil( width / 8 ), Math.ceil( height / 8 ) ) );

	}

	/** The upscaler makes its passes itself: they are timed under one name, where passes are. */
	private watched( run: () => void ): void {

		const { kit: { device, watch } } = this, make = device.createCommandEncoder;
		if ( ! watch ) return run();
		device.createCommandEncoder = ( ...how ) => {

			const encoder: Encoder = watch( make.apply( device, how ), 'larger' ), begins = encoder.beginComputePass;
			encoder.beginComputePass = ( pass = {} ) => begins( { ...pass, label: 'larger' } );
			return encoder;

		};
		run();
		device.createCommandEncoder = make;

	}

	destroy(): void {

		this.fsr.destroy();
		for ( const one of [ this.sum, this.last, this.bright ] ) one.destroy();

	}

}
