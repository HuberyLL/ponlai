// How long the graphics card works on each kind of pass of a frame, by its own clock (WebGPU timestamp queries).
//
// A pass counts under what was submitted and its own label. On a card that draws in tiles a pass's begin and end
// may lie over another's, so the sums are shares of a frame and not its length: that is `whole`, from the first
// begin to the last end. What other pages draw meanwhile is in both, so the least of many frames is the one to read.
import type { Encoder, Kit } from '../../../packages/render/detail/index.ts';

const MOST = 1024, RESOLVE = 0x200, COPY_SRC = 4;
interface Queries { resolveQuerySet( set: object, first: number, count: number, to: object, offset: number ): void }

export class Clock {

	private readonly kit: Kit;
	private readonly set: object;
	private readonly labels: string[] = [];

	constructor( kit: Kit ) {

		this.kit = kit;
		this.set = ( kit.device as unknown as { createQuerySet( d: object ): object } ).createQuerySet( { type: 'timestamp', count: MOST } );

	}

	/** Runs one frame; how long each kind of pass took, milliseconds. */
	async time( frame: () => void ): Promise<Record<string, number>> {

		const { kit, labels, set } = this;
		labels.length = 0;
		kit.watch = ( encoder, what ) => {

			const timed = ( descriptor?: { label?: string } ) => {

				const at = labels.length * 2;
				if ( at + 2 > MOST ) throw new RangeError( `detail: more than ${ MOST / 2 } passes to time` );
				labels.push( `${ what }: ${ descriptor?.label ?? 'draw' }` );
				return { ...descriptor, timestampWrites: { querySet: set, beginningOfPassWriteIndex: at, endOfPassWriteIndex: at + 1 } };

			};
			return new Proxy( encoder, { get: ( of, name ) => {

				if ( name === 'beginComputePass' ) return ( d?: object ) => of.beginComputePass( timed( d ) );
				if ( name === 'beginRenderPass' ) return ( d: object ) => of.beginRenderPass( timed( d ) );
				const member = Reflect.get( of, name ) as unknown;
				return typeof member === 'function' ? member.bind( of ) as unknown : member;

			} } );

		};
		frame();
		kit.watch = null;
		const count = labels.length * 2, times = kit.buffer( 'times', count * 8, RESOLVE | COPY_SRC );
		kit.submit( 'times', ( encoder: Encoder ) => ( encoder as unknown as Queries ).resolveQuerySet( set, 0, count, times, 0 ) );
		const t = new BigUint64Array( await kit.read( times ) ), out: Record<string, number> = {}, first = t[ 0 ];
		times.destroy();
		let last = first;
		labels.forEach( ( label, k ) => {

			out[ label ] = ( out[ label ] ?? 0 ) + Number( t[ k * 2 + 1 ] - t[ k * 2 ] ) / 1e6;
			if ( t[ k * 2 + 1 ] > last ) last = t[ k * 2 + 1 ];

		} );
		return { whole: Number( last - first ) / 1e6, ...out };

	}

}
