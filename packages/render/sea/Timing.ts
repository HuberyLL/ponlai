// How long each step of the sea's work keeps the GPU, to find what is dear: every kernel then runs in a pass of its own, so all of it
// together takes a little longer than without this.
import { BUFFER, type Device, type Encoder, type GpuBuffer } from '../detail/Gpu.ts';

interface Timed extends Device { createQuerySet( d: { type: 'timestamp'; count: number } ): { destroy(): void } }
interface Resolving extends Encoder { resolveQuerySet( set: object, first: number, count: number, into: GpuBuffer, offset: number ): void }

/** Of so many passes the times are kept. */
const MOST = 2048;

export class Timing {

	private readonly set: { destroy(): void };
	private readonly names: string[] = [];

	constructor( private readonly device: Device ) {

		if ( ! device.features.has( 'timestamp-query' ) ) throw new Error( 'sea: this GPU does not tell times' );
		this.set = ( device as Timed ).createQuerySet( { type: 'timestamp', count: 2 * MOST } );

	}

	/** What a pass is begun with, so that its time is kept under a name. */
	of( name: string ): object {

		const i = this.names.length;
		if ( i >= MOST ) return {};
		this.names.push( name );
		return { timestampWrites: { querySet: this.set, beginningOfPassWriteIndex: 2 * i, endOfPassWriteIndex: 2 * i + 1 } };

	}

	/** All times since the last asking, in milliseconds, the longest first. */
	async told(): Promise<{ name: string; times: number; ms: number }[]> {

		const { device, names, set } = this, count = names.length, size = Math.max( count, 1 ) * 16, sums = new Map<string, { times: number; ms: number }>();
		const all = device.createBuffer( { size, usage: 0x200 | BUFFER.COPY_SRC } ), read = device.createBuffer( { size, usage: BUFFER.MAP_READ | BUFFER.COPY_DST } ), encoder = device.createCommandEncoder();
		if ( count > 0 ) ( encoder as Resolving ).resolveQuerySet( set, 0, 2 * count, all, 0 );
		encoder.copyBufferToBuffer( all, 0, read, 0, size );
		device.queue.submit( [ encoder.finish() ] );
		await read.mapAsync( 1 );
		const t = new BigUint64Array( read.getMappedRange() );
		names.forEach( ( name, i ) => {

			const sum = sums.get( name ) ?? { times: 0, ms: 0 };
			sum.times ++;
			sum.ms += Math.max( Number( t[ 2 * i + 1 ] - t[ 2 * i ] ), 0 ) / 1e6;
			sums.set( name, sum );

		} );
		for ( const b of [ all, read ] ) b.destroy();
		names.length = 0;
		return [ ...sums ].map( ( [ name, sum ] ) => ( { name, ...sum } ) ).sort( ( a, b ) => b.ms - a.ms );

	}

	destroy(): void {

		this.set.destroy();

	}

}
