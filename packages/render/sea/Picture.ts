// A picture as the mean of many passes, each moved by a part of a pixel. A pass counts at a pixel as much as its fourth number says.
import { TEXTURE, type GpuBuffer, type GpuTexture } from '../detail/Gpu.ts';
import type { Kernels, Work } from './Kernels.ts';

export class Picture {

	/** one pass: its light, and the inverse of how far everything is (eye.wgsl) */
	readonly light: GpuTexture;
	readonly depth: GpuTexture;
	private readonly sum: GpuBuffer;
	private started = false;

	constructor( private readonly kernels: Kernels, readonly width: number, readonly height: number ) {

		const { kit } = kernels;
		this.light = kit.texture( 'light', 'rgba16float', [ width, height ], TEXTURE.TARGET | TEXTURE.SAMPLED );
		this.depth = kit.texture( 'depth', 'depth32float', [ width, height ], TEXTURE.TARGET | TEXTURE.SAMPLED );
		this.sum = kit.buffer( 'picture', width * height * 16 );

	}

	/** What a pass is drawn into. */
	get target(): object {

		return into( [ this.light ], this.depth );

	}

	/** The same, to draw more over what is there. */
	get more(): object {

		return { colorAttachments: [ { view: this.light.createView(), loadOp: 'load', storeOp: 'store' } ], depthStencilAttachment: { view: this.depth.createView(), depthLoadOp: 'load', depthStoreOp: 'store' } };

	}

	/** Takes the pass that was drawn last. */
	add( work: Work ): void {

		if ( ! this.started ) work.clear( this.sum );
		this.started = true;
		work.run( this.kernels.kernel( 'add.wgsl' ), { pass_seen: this.light, sum: this.sum }, this.width / 8, this.height / 8 );

	}

	/** The mean, row by row from the top, four numbers to a pixel; the fourth is 1. */
	async read(): Promise<Float32Array<ArrayBuffer>> {

		const data = new Float32Array( await this.kernels.kit.read( this.sum ) );
		for ( let i = 0; i < data.length; i += 4 ) {

			const share = 1 / Math.max( data[ i + 3 ], 1e-9 );
			for ( let c = 0; c < 4; c ++ ) data[ i + c ] *= share;

		}
		return data;

	}

	destroy(): void {

		for ( const thing of [ this.light, this.depth, this.sum ] ) thing.destroy();

	}

}

/** A render pass's descriptor: what it draws into, cleared, and how far everything is. The nearer the larger, nothing at 0. */
export function into( colours: readonly GpuTexture[], depth: GpuTexture ): object {

	return {
		colorAttachments: colours.map( ( c ) => ( { view: c.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [ 0, 0, 0, 0 ] } ) ),
		depthStencilAttachment: { view: depth.createView(), depthLoadOp: 'clear', depthStoreOp: 'store', depthClearValue: 0 },
	};

}

export const NEARER = { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' } as const;

/** The places of a pixel that its light is taken from: spread as the window of Blackman and Harris, three pixels wide, which keeps an edge sharp without steps. */
export function* places( count: number ): Generator<readonly [ number, number ]> {

	const window = ( x: number ) => {

		const v = 2 * Math.PI * ( x / 3 + 0.5 );
		return 0.35875 - 0.48829 * Math.cos( v ) + 0.14128 * Math.cos( 2 * v ) - 0.01168 * Math.cos( 3 * v );

	}, steps = 3000, sums = new Float64Array( steps + 1 );
	for ( let i = 0; i < steps; i ++ ) sums[ i + 1 ] = sums[ i ] + window( ( i + 0.5 ) / steps * 3 - 1.5 );
	const place = ( share: number ) => {

		const want = share * sums[ steps ];
		let a = 0, b = steps;
		while ( b - a > 1 ) {

			const m = a + b >> 1;
			if ( sums[ m ] <= want ) a = m; else b = m;

		}
		return ( a + ( want - sums[ a ] ) / Math.max( sums[ b ] - sums[ a ], 1e-12 ) ) / steps * 3 - 1.5;

	};
	// (Roberts' sequence: however many are taken, they lie evenly)
	for ( let i = 0; i < count; i ++ ) yield [ place( ( 0.5 + ( i + 1 ) * 0.7548776662466927 ) % 1 ), place( ( 0.5 + ( i + 1 ) * 0.5698402909980532 ) % 1 ) ];

}
