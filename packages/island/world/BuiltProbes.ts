import { COLUMNS, PROBE_WINDOW, SPACING, refillProbes, writeChunkProbes } from './AmbientProbes.ts';
import { pieceBounds, type BuiltPiece } from './BuiltSolids.ts';
import type { ChunkJob, ChunkReply } from './chunkWorker.ts';
import { startChunkWorker, type LoadedWorld } from './WorldChunks.ts';
import type { AmbientLattice } from '../../render/data.ts';

// The ambient light's probes round what people built, baked again after the load.
//
// The ambient light's probes (AmbientProbes.ts) are baked with the world, from the land alone, and
// cached with its chunks. What people build later (the test hamlet's houses, HamletPlan.ts; the
// game's buildings) is a solid the probes must see too, or the light under an eave, between two
// houses and inside a door is the open meadow's. `set` takes every piece standing now
// (BuiltSolids.ts) and bakes again, on workers of its own, the probes of every chunk whose bake
// reads a piece that came, went or stays (its square within PROBE_WINDOW of the piece); each chunk
// sees the pieces within that window, in the order `set` gave them. Their probes replace the chunk's
// in the merged lattice and the invalid probes are filled afresh (`writeChunkProbes`,
// `refillProbes`), so the lattice is what a load would merge from chunks baked with those pieces,
// whatever was built before and in what order: a function of the land and the pieces, as the
// world is of the land. Then `changed` uploads it (the relight reads it the next frame).
//
// - A chunk without pieces near bakes the probes the load's chunk holds, bit for bit (Chunks.ts
//   `bakeChunkProbes`), so a piece taken away leaves the lattice as it was.
// - The workers, as many as the load ran (WorldChunks.ts `threads`), each build the land field once,
//   when the first bake starts (a few tenths of a second); the chunks are dealt to them in turn, and
//   each takes about what its probes took at the load. While a bake runs `pending` is
//   true, so the page's `settled` waits for it; a `set` during a bake bakes again from the newest
//   pieces once it ends, and only the last one's probes are written.
// - Nothing runs until the first `set`: a page without buildings starts no worker.

const CHUNK = COLUMNS * SPACING;

export class BuiltProbes {

	/** a bake is running or due: the probes do not yet hold the pieces last set */
	pending = false;

	private readonly world: LoadedWorld;
	private readonly lattice: AmbientLattice;
	private readonly changed: () => void;
	private pieces: BuiltPiece[] = [];
	private baked: BuiltPiece[] = [];
	private running = false;
	private readonly workers: { worker: ReturnType<typeof startChunkWorker>; waiting: ( ( reply: ChunkReply ) => void )[] }[] = [];

	constructor( world: LoadedWorld, lattice: AmbientLattice, changed: () => void ) {

		this.world = world;
		this.lattice = lattice;
		this.changed = changed;

	}

	/** Bakes the probes round every piece standing now (see the header). */
	set( pieces: readonly BuiltPiece[] ): void {

		this.pieces = pieces.slice();
		this.pending = true;
		if ( ! this.running ) void this.run();

	}

	/** Ends the workers. */
	dispose(): void {

		this.workers.forEach( ( { worker } ) => worker.terminate() );
		this.workers.length = 0;

	}

	private async run(): Promise<void> {

		this.running = true;
		while ( this.pending ) {

			const now = this.pieces;
			const chunks = this.chunksOf( [ ...this.baked, ...now ] );
			if ( this.workers.length === 0 ) this.start();
			const baked = await Promise.all( chunks.map( ( [ ci, cj ], n ) => this.bake( n % this.workers.length, ci, cj, near( now, ci, cj ) ) ) );
			// a newer set: bake again from it, round what this bake and the last one touched
			if ( now !== this.pieces ) continue;
			chunks.forEach( ( [ ci, cj ], n ) => writeChunkProbes( this.lattice, ci, cj, baked[ n ] ) );
			refillProbes( this.lattice );
			this.baked = now;
			this.pending = false;
			this.changed();

		}
		this.running = false;

	}

	// The chunks of the lattice's box whose bake reads any of `pieces`, in rows ( cj, then ci ).
	private chunksOf( pieces: readonly BuiltPiece[] ): [ number, number ][] {

		const { x0, z0, nx, nz } = this.lattice;
		const ci0 = Math.round( ( x0 - SPACING / 2 ) / CHUNK ), cj0 = Math.round( ( z0 - SPACING / 2 ) / CHUNK );
		const out: [ number, number ][] = [];
		for ( let cj = cj0; cj < cj0 + nz / COLUMNS; cj ++ ) for ( let ci = ci0; ci < ci0 + nx / COLUMNS; ci ++ ) {

			if ( pieces.some( ( p ) => reads( p, ci, cj ) ) ) out.push( [ ci, cj ] );

		}
		return out;

	}

	// One chunk's probes from worker `w` (its replies come in the order it was asked).
	private bake( w: number, ci: number, cj: number, built: BuiltPiece[] ): Promise<Float32Array> {

		const { worker, waiting } = this.workers[ w ];
		return new Promise( ( resolve, reject ) => {

			waiting.push( ( reply ) => {

				if ( reply.kind === 'probes' ) resolve( reply.ambient );
				else reject( new Error( `BuiltProbes: the worker answered ${ reply.kind } for the chunk ${ ci }, ${ cj }` ) );

			} );
			worker.postMessage( { kind: 'probes', ci, cj, options: this.world.options, built } satisfies ChunkJob );

		} );

	}

	// The workers, and the land field each bakes from (its reply is awaited like a chunk's).
	private start(): void {

		const { land, grids } = this.world.land;
		for ( let n = 0; n < this.world.threads; n ++ ) {

			const worker = startChunkWorker(), waiting: ( ( reply: ChunkReply ) => void )[] = [ () => undefined ];
			worker.onmessage = ( e: MessageEvent<ChunkReply> ) => waiting.shift()?.( e.data );
			worker.postMessage( { kind: 'field', land: land.slice(), grids, copies: 0 } satisfies ChunkJob );
			this.workers.push( { worker, waiting } );

		}

	}

}

// Whether a chunk's bake reads a piece: the piece's bounds within PROBE_WINDOW of its square.
function reads( p: BuiltPiece, ci: number, cj: number ): boolean {

	const { min, max } = pieceBounds( p );
	return max[ 0 ] > ci * CHUNK - PROBE_WINDOW && min[ 0 ] < ( ci + 1 ) * CHUNK + PROBE_WINDOW &&
		max[ 2 ] > cj * CHUNK - PROBE_WINDOW && min[ 2 ] < ( cj + 1 ) * CHUNK + PROBE_WINDOW;

}

// The pieces a chunk's bake reads, in their order.
const near = ( pieces: readonly BuiltPiece[], ci: number, cj: number ) => pieces.filter( ( p ) => reads( p, ci, cj ) );
