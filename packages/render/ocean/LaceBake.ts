import { LACE_SIZE, laceData } from './LaceField.ts';

// Bakes the surf foam's lace texels (LaceField.ts) off the main thread.
//
// The lace is the same on every island and every load. Generated where the water's material first
// builds, it was about a tenth of the main thread's time in the island's first frame. A worker of
// its own (laceBakeWorker.ts) bakes it instead, started as the water is made (Water.ts), seconds
// before that frame; the texture takes its texels (SurfFoam.ts `laceTexture`). The worker runs the
// same function on the same engine, so the texels are the main thread's bit for bit. Where there is
// no worker (node), or its texels have not come when the texture is made, they are generated on the
// thread that asks.

let worker: Worker | null = null;
let baked: Uint8Array | null = null;

/** Starts the lace's bake once per page (the water's constructor). */
export function startLaceBake(): void {

	if ( worker !== null || baked !== null || typeof Worker === 'undefined' ) return;
	const started = new Worker( new URL( './laceBakeWorker.ts', import.meta.url ), { type: 'module' } );
	started.onmessage = ( e: MessageEvent<Uint8Array> ) => {

		started.terminate();
		baked = e.data;

	};
	started.onerror = ( e ) => {

		started.terminate();
		throw new Error( `the surf foam's lace worker failed: ${ e.message }` );

	};
	worker = started;

}

/** The lace's texels: the bake's, or generated here if they have not come. */
export function laceTexels(): Uint8Array {

	if ( baked === null ) {

		worker?.terminate();
		baked = laceData( LACE_SIZE );

	}
	return baked;

}
