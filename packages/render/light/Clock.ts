// How long each kind of pass takes on the GPU, as the GPU tells it. A tool switches it on (`Kit.watch`);
// else nothing is measured. Passes of one label are counted together. A pass is charged what it adds: the GPU begins one
// while others still run (the corners of what is drawn long before its pixels), and that time is theirs.
import type { Device, Encoder, GpuBuffer } from '../detail/Gpu.ts';

/** How many passes are timed from one reading to the next: a set holds 4096 stamps, two to a pass. */
const MOST = 2048;
const QUERY_RESOLVE = 512, COPY_SRC = 4, COPY_DST = 8, MAP_READ = 1;

interface Timer extends Device { createQuerySet( d: object ): object }
interface Resolver extends Encoder { resolveQuerySet( set: object, first: number, count: number, to: GpuBuffer, at: number ): void }

export class Clock {

	private readonly stamps: object;
	private readonly told: GpuBuffer;
	private labels: string[] = [];
	/** passes that went by untimed since the last reading: there were too many */
	private missed = 0;

	constructor( private readonly device: Device ) {

		if ( ! device.features.has( 'timestamp-query' ) ) throw new Error( 'light: this device does not tell the time' );
		this.stamps = ( device as Timer ).createQuerySet( { label: 'clock', type: 'timestamp', count: MOST * 2 } );
		this.told = device.createBuffer( { label: 'clock', size: MOST * 16, usage: QUERY_RESOLVE | COPY_SRC } );

	}

	/** Has every pass of an encoder timed; `of`: goes before its label, to tell the same pass of several pictures apart. */
	watch( encoder: Encoder, of = '' ): Encoder {

		const compute = encoder.beginComputePass.bind( encoder ), render = encoder.beginRenderPass.bind( encoder );
		const timed = ( d: { label?: string } ) => {

			if ( this.labels.length === MOST ) {

				this.missed ++;
				return d;

			}
			const at = this.labels.push( of + ( d.label ?? '' ) ) * 2 - 2;
			return { ...d, timestampWrites: { querySet: this.stamps, beginningOfPassWriteIndex: at, endOfPassWriteIndex: at + 1 } };

		};
		encoder.beginComputePass = ( d = {} ) => compute( timed( d ) );
		encoder.beginRenderPass = ( d ) => render( timed( d ) );
		return encoder;

	}

	/** Milliseconds by label since the last reading, and how often; it waits for the GPU. */
	async read(): Promise<{ ms: Record<string, number>; passes: Record<string, number>; missed: number }> {

		const { device, labels, missed } = this, ms: Record<string, number> = {}, passes: Record<string, number> = {};
		this.labels = [];
		this.missed = 0;
		if ( labels.length === 0 ) return { ms, passes, missed };
		const size = labels.length * 16, copy = device.createBuffer( { label: 'clock, read back', size, usage: MAP_READ | COPY_DST } ), encoder = device.createCommandEncoder( { label: 'clock' } ) as Resolver;
		encoder.resolveQuerySet( this.stamps, 0, labels.length * 2, this.told, 0 );
		encoder.copyBufferToBuffer( this.told, 0, copy, 0, size );
		device.queue.submit( [ encoder.finish() ] );
		await copy.mapAsync( 1 );
		const at = new BigUint64Array( copy.getMappedRange() );
		let last = at[ 0 ];
		labels.forEach( ( label, i ) => {

			const from = at[ i * 2 ] > last ? at[ i * 2 ] : last, to = at[ i * 2 + 1 ];
			ms[ label ] = ( ms[ label ] ?? 0 ) + ( to > from ? Number( to - from ) / 1e6 : 0 );
			if ( to > last ) last = to;
			passes[ label ] = ( passes[ label ] ?? 0 ) + 1;

		} );
		copy.unmap();
		copy.destroy();
		return { ms, passes, missed };

	}

}
