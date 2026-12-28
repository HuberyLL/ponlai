// How long the graphics card works on each kind of pass of a frame, by its own clock (WebGPU timestamp queries).
//
// A pass counts under what was submitted and its own label. On a card that draws in tiles a pass's begin and end
// may lie over another's, so the sums are shares of a frame and not its length: that is `whole`, from the first
// begin to the last end. What other pages draw meanwhile is in both, so the least of many frames is the one to read.
// What a pass really adds to a frame tells a frame without it (`without`) beside one with it.
import type { Encoder, Kit } from '../../packages/render/detail/index.ts';

const MOST = 1024, RESOLVE = 0x200, COPY_SRC = 4;
interface Queries { resolveQuerySet( set: object, first: number, count: number, to: object, offset: number ): void }

/** The same pass, in which nothing is done. */
const idle = <T extends object>( pass: T ): T => new Proxy( pass, { get: ( of, name ) => {

	const member = Reflect.get( of, name ) as unknown;
	return typeof member !== 'function' ? member : /^(dispatch|draw|execute)/.test( String( name ) ) ? () => {} : member.bind( of ) as unknown;

} } );

export class Clock {

	private readonly kit: Kit;
	private readonly set: { destroy(): void };
	private readonly labels: string[] = [];

	constructor( kit: Kit ) {

		this.kit = kit;
		this.set = ( kit.device as unknown as { createQuerySet( d: object ): { destroy(): void } } ).createQuerySet( { type: 'timestamp', count: MOST } );

	}

	/** A watch under which the passes whose label begins so do nothing: what they left before stays. It times nothing. */
	leaves( without: readonly string[] ): NonNullable<Kit[ 'watch' ]> {

		return ( encoder, what ) => new Proxy( encoder, { get: ( of, name ) => {

			const member = Reflect.get( of, name ) as unknown;
			if ( name === 'beginComputePass' || name === 'beginRenderPass' ) return ( d?: { label?: string } ) => { const pass = ( member as ( d?: object ) => object ).call( of, d ), label = `${ what }: ${ d?.label ?? 'draw' }`; return without.some( ( w ) => label.startsWith( w ) ) ? idle( pass ) : pass; };
			return typeof member === 'function' ? member.bind( of ) as unknown : member;

		} } );

	}

	/** Runs one frame; how long each kind of pass took, milliseconds. `without`: passes whose label begins so do nothing in it: what they left before stays. */
	async time( frame: () => void | Promise<void>, without: readonly string[] = [] ): Promise<Record<string, number>> {

		const { kit, labels, set } = this;
		labels.length = 0;
		const idles = new Set<number>(), left = ( label: string ) => without.some( ( w ) => label.startsWith( w ) );
		kit.watch = ( encoder, what ) => {

			const timed = ( descriptor?: { label?: string } ) => {

				const at = labels.length * 2;
				if ( at + 2 > MOST ) throw new RangeError( `more than ${ MOST / 2 } passes to time` );
				if ( left( `${ what }: ${ descriptor?.label ?? 'draw' }` ) ) idles.add( labels.length );
				labels.push( `${ what }: ${ descriptor?.label ?? 'draw' }` );
				return { ...descriptor, timestampWrites: { querySet: set, beginningOfPassWriteIndex: at, endOfPassWriteIndex: at + 1 } };

			}, still = <T extends object>( pass: T, d?: { label?: string } ): T => left( `${ what }: ${ d?.label ?? 'draw' }` ) ? idle( pass ) : pass;
			return new Proxy( encoder, { get: ( of, name ) => {

				if ( name === 'beginComputePass' ) return ( d?: { label?: string } ) => still( of.beginComputePass( timed( d ) ), d );
				if ( name === 'beginRenderPass' ) return ( d: { label?: string } ) => still( of.beginRenderPass( timed( d ) ), d );
				const member = Reflect.get( of, name ) as unknown;
				return typeof member === 'function' ? member.bind( of ) as unknown : member;

			} } );

		};
		await frame();
		kit.watch = null;
		const count = labels.length * 2, times = kit.buffer( 'times', count * 8, RESOLVE | COPY_SRC );
		kit.submit( 'times', ( encoder: Encoder ) => ( encoder as unknown as Queries ).resolveQuerySet( set, 0, count, times, 0 ) );
		const t = new BigUint64Array( await kit.read( times ) ), out: Record<string, number> = {};
		times.destroy();
		let first = 0n, last = 0n;
		labels.forEach( ( label, k ) => {

			// ( a pass that does nothing is told no time: what stands there is an earlier frame's )
			if ( idles.has( k ) ) return;
			out[ label ] = ( out[ label ] ?? 0 ) + Number( t[ k * 2 + 1 ] - t[ k * 2 ] ) / 1e6;
			if ( t[ k * 2 ] > 0n && ( first === 0n || t[ k * 2 ] < first ) ) first = t[ k * 2 ];
			if ( t[ k * 2 + 1 ] > last ) last = t[ k * 2 + 1 ];

		} );
		return { whole: Number( last - first ) / 1e6, ...out };

	}

	destroy(): void {

		this.set.destroy();

	}

}

/**
 * What many frames took, each kind of pass by its share of a frame, milliseconds. `mean`: as it was; `free`: what a quarter of the frames
 * stayed under, which is about what they take where nothing else is at work on the card.
 */
export function timesOf( frames: readonly Record<string, number>[] ): { mean: Record<string, number>; free: Record<string, number> } {

	const labels = [ ...new Set( frames.flatMap( ( frame ) => Object.keys( frame ) ) ) ], told = ( of: ( all: number[] ) => number ) => Object.fromEntries( labels.map( ( label ) => {

		const all = frames.flatMap( ( frame ) => frame[ label ] ?? [] );
		return [ label, Math.round( of( all ) * all.length / frames.length * 100 ) / 100 ];

	} ) );
	return { mean: told( ( all ) => all.reduce( ( p, q ) => p + q, 0 ) / all.length ), free: told( ( all ) => all.sort( ( p, q ) => p - q )[ Math.floor( all.length / 4 ) ] ) };

}
