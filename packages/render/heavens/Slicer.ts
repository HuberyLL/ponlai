// Who is up over the next slices of time (clouds/Slices.ts), worked out by a worker a little ahead of the frames that need them.
import type { BookFile } from '../clouds/BookIndex.ts';
import type { Slice } from '../clouds/Slices.ts';
import type { Told } from './Told.ts';

/** What the worker is told first, and then for every slice, one after the other: which one, where the eye will be then, and how coarse the pages of the one before were. */
export interface Begin { told: Told; file: BookFile; long: number; finest: number }
export interface Ask { k: number; eye: readonly [ number, number ]; seen?: number }

export class Slicer {

	private readonly worker: Worker;
	private readonly slices = new Map<number, Slice | null>();
	private failed: Error | null = null;

	/** `long`: the clouds' own seconds of a slice; `finest`: m, the finest cells of the nets. */
	constructor( told: Told, file: BookFile, readonly long: number, finest = 25 ) {

		this.worker = new Worker( new URL( './slicerWorker.ts', import.meta.url ), { type: 'module' } );
		this.worker.onmessage = ( { data: { k, slice } }: MessageEvent<{ k: number; slice: Slice }> ) => void this.slices.set( k, slice );
		this.worker.onerror = ( event ) => { this.failed = new Error( `slices: ${ event.message }` ); };
		this.worker.postMessage( { told, file, long, finest } satisfies Begin );

	}

	/** The slice with a number, or null while it is being worked out; those before it are let go. `eye`: m east and north, where the eye will be then, if it is asked for the first time. */
	at( k: number, eye: readonly [ number, number ] ): Slice | null {

		if ( this.failed ) throw this.failed;
		for ( const n of this.slices.keys() ) if ( n < k - 1 ) this.slices.delete( n );
		if ( ! this.slices.has( k ) ) {

			this.slices.set( k, null );
			this.worker.postMessage( { k, eye, seen: this.slices.get( k - 1 )?.seen } satisfies Ask );

		}
		return this.slices.get( k ) ?? null;

	}

	/** The slices that are here and were not let go. */
	get held(): Slice[] {

		return [ ...this.slices.values() ].filter( ( slice ) => slice !== null );

	}

	destroy(): void {

		this.worker.terminate();

	}

}
