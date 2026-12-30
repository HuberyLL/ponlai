// Opens what comes of a world that is kept small ( tools/world/squeeze.mjs ), a few parcels at once, beside what draws the pictures.
import type { Tile, Whole } from '../../packages/world/data.ts';

/** What a worker is given, a tile of the ground or one of the files that are read whole, and what it gives back under the same number. */
export interface Ask { k: number; what: Tile | Whole; packed: ArrayBuffer }
export interface Answer { k: number; bytes?: ArrayBuffer; error?: string }

const HANDS = 3;

export class Unsqueezer {

	private readonly hands: Worker[];
	private readonly waiting = new Map<number, { done: ( bytes: ArrayBuffer ) => void; fail: ( e: Error ) => void }>();
	private asked = 0;

	constructor() {

		this.hands = Array.from( { length: HANDS }, () => {

			const hand = new Worker( new URL( './unsqueezeWorker.ts', import.meta.url ), { type: 'module' } );
			hand.onmessage = ( { data: { k, bytes, error } }: MessageEvent<Answer> ) => {

				const own = this.waiting.get( k )!;
				this.waiting.delete( k );
				if ( bytes ) own.done( bytes ); else own.fail( new Error( error ) );

			};
			hand.onerror = ( event ) => { for ( const { fail } of this.waiting.values() ) fail( new Error( `world: ${ event.message }` ) ); this.waiting.clear(); };
			return hand;

		} );

	}

	open( what: Tile | Whole, packed: ArrayBuffer ): Promise<ArrayBuffer> {

		return new Promise( ( done, fail ) => {

			const k = this.asked ++;
			this.waiting.set( k, { done, fail } );
			this.hands[ k % HANDS ].postMessage( { k, what, packed } satisfies Ask, [ packed ] );

		} );

	}

}
