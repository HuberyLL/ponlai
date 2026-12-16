import { meadowToneTexels, soilTexels } from './GroundFields.ts';

// Bakes the ground's maps that are functions of position alone off the main thread.
//
// The soil map's texels and the meadow map's (GroundFields.ts) are the same on every island and
// every load. Baked on the main thread, their noise was most of the ground's stage and a fifth of
// the plants' on a load from the cache, between the terrain's arrival and the first frame. A worker
// of their own (groundBakeWorker.ts) bakes them instead, started as the world is (WorldStart.ts
// `startWorld`), so they are done while the chunks are read: the ground's stage takes them
// (GroundTextures.ts). The worker runs the same functions on the same engine, so
// the texels are the main thread's bit for bit. Where there is no worker (node), they are baked on
// the thread that asks.

/** The ground's position-only texels: the soil map's (`soilTexels`) and the meadow map's
 * (`meadowToneTexels`). */
export interface GroundBase { soil: Uint8Array; meadow: Uint8Array }

let job: Promise<GroundBase> | null = null;

/** The ground's position-only texels, baked once per page: the first call starts the bake. */
export function groundBase(): Promise<GroundBase> {

	return job ??= typeof Worker === 'undefined' ? Promise.resolve().then( () => ( { soil: soilTexels(), meadow: meadowToneTexels() } ) ) : new Promise( ( resolve, reject ) => {

		const worker = new Worker( new URL( './groundBakeWorker.ts', import.meta.url ), { type: 'module' } );
		worker.onmessage = ( e: MessageEvent<GroundBase> ) => {

			worker.terminate();
			resolve( e.data );

		};
		worker.onerror = ( e ) => {

			worker.terminate();
			reject( new Error( `the ground's bake worker failed: ${ e.message }` ) );

		};

	} );

}
