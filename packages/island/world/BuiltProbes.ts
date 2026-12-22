import { COLUMNS, PROBE_WINDOW, SPACING, chunkColumns, columnRanges, lampReaches, nameLampRecords, refillColumns, refillProbes, writeChunkProbes } from './AmbientProbes.ts';
import { pieceBounds, type BuiltLamp, type BuiltPiece } from './BuiltSolids.ts';
import type { ChunkJob, ChunkReply } from './chunkWorker.ts';
import { startChunkWorker, type LoadedWorld } from './WorldChunks.ts';
import type { AmbientLattice } from '../../render/data.ts';

// The ambient light's probes round what people built, baked again after the load.
//
// The ambient light's probes (AmbientProbes.ts) are baked with the world, from the land alone, and
// cached with its chunks. What people build later (the test hamlet's houses, HamletPlan.ts; the
// game's buildings) is a solid the probes must see too, or the light under an eave, between two
// houses and inside a door is the open meadow's. `set` takes every piece standing now and every
// lamp among them (a fire: BuiltSolids.ts) and bakes again, on workers of its own, the probes of
// every chunk whose bake reads a piece or a lamp that came, went or stays (its square within
// PROBE_WINDOW of the piece, within the lamp's range); each chunk sees the pieces and the lamps that
// reach it, in a canonical order (by their numbers, whatever order `set` gave them in). Their
// probes replace the chunk's in the merged lattice and the invalid probes are filled afresh
// (`writeChunkProbes`, `refillProbes`), so the lattice is what a load would merge from chunks baked
// with those pieces, whatever was built before and in what order: a function of the land, the
// pieces and the lamps, as the world is of the land (tools/island/verify-built-probes.mjs checks
// this, and that the lattice comes back when they go). The lamps' light the chunks bounce is gathered
// into records, every lamp-lit chunk's (`nameLampRecords`, those of the chunks not baked again kept
// from before). Only the columns that can change are refilled (`refillProbes`' box: the chunks
// baked again, the lamp-lit ones and the fill's reach round them), and `changed` hands over those
// columns' floats, with their values before, and the records (the render pipeline uploads those
// ranges alone and fades from the values before: lighting/AmbientVolume.ts). A worker's failure
// rejects the bake: the page shows the error and never settles.
//
// - A chunk without pieces near bakes the probes the load's chunk holds, bit for bit (Chunks.ts
//   `bakeChunkProbes`), so a piece taken away leaves the lattice as it was.
// - The workers, as many as the load ran (WorldChunks.ts `threads`) but at most MOST_WORKERS, since
//   they run beside the game and not behind the loading screen, each build the land field when a
//   bake starts (a few tenths of a second) and end with it; the chunks are dealt to them in turn, and
//   each takes about what its probes took at the load. While a bake runs `pending` is
//   true, so the page's `settled` waits for it; a `set` during a bake bakes again from the newest
//   pieces once it ends, and only the last one's probes are written.
// - Nothing runs until the first `set`: a page without buildings starts no worker.

const CHUNK = COLUMNS * SPACING;
const MOST_WORKERS = 6;

export class BuiltProbes {

	/** a bake is running or due: the probes do not yet hold the pieces last set */
	pending = false;

	private readonly world: LoadedWorld;
	private readonly lattice: AmbientLattice;
	private readonly changed: ( change: ProbeChange ) => void;
	private pieces: BuiltPiece[] = [];
	private lamps: BuiltLamp[] = [];
	private baked: { pieces: BuiltPiece[]; lamps: BuiltLamp[] } = { pieces: [], lamps: [] };
	// every chunk's lamp light, of the chunks a lamp lights, by `ci,cj`
	private readonly lampLight = new Map<string, { ci: number; cj: number; lamps: Float32Array }>();
	private running = false;
	private readonly workers: { worker: ReturnType<typeof startChunkWorker>; waiting: Waiting[] }[] = [];

	constructor( world: LoadedWorld, lattice: AmbientLattice, changed: ( change: ProbeChange ) => void ) {

		this.world = world;
		this.lattice = lattice;
		this.changed = changed;

	}

	/** Bakes the probes round every piece standing now and every lamp among them (see the header). */
	set( pieces: readonly BuiltPiece[], lamps: readonly BuiltLamp[] = [] ): void {

		// (in a canonical order: where pieces overlap the first one's albedo counts, and the lamps'
		// light is summed in their order, so the order given must not matter)
		this.pieces = canonical( pieces, ( p ) => [ p.kind === 'box' ? 0 : 1, ...p.centre, ...p.axes.flat(), ...p.half, ...p.albedo ] );
		this.lamps = canonical( lamps, ( l ) => [ ...l.position, ...l.intensity, l.range ] );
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
		// (a worker's failure rejects: the page then shows the error and never settles)
		try { while ( this.pending ) {

			const now = { pieces: this.pieces, lamps: this.lamps };
			const chunks = this.chunksOf( [ ...this.baked.pieces, ...now.pieces ], [ ...this.baked.lamps, ...now.lamps ] );
			if ( this.workers.length === 0 ) this.start();
			const results = await Promise.all( chunks.map( ( [ ci, cj ], n ) => this.bake( n % this.workers.length, ci, cj, near( now.pieces, ci, cj ), lit( now.lamps, ci, cj ) ) ) );
			// a newer set: bake again from it, round what it and the last one written touch (what this
			// bake touched is not written, so needs nothing)
			if ( now.pieces !== this.pieces || now.lamps !== this.lamps ) continue;
			// the columns that change: the chunks baked again and every lamp-lit chunk (their records
			// are named afresh), and the fill's reach round them; their floats as they were first
			const box = chunkColumns( this.lattice, [ ...chunks.map( ( [ ci, cj ] ) => ( { ci, cj } ) ), ...this.lampLight.values() ] );
			this.baked = now;
			this.pending = false;
			if ( box === null ) continue;
			const ranges = columnRanges( this.lattice, refillColumns( this.lattice, box ) );
			const before = new Float32Array( ranges.reduce( ( n, r ) => n + r[ 1 ], 0 ) );
			let o = 0;
			for ( const [ start, count ] of ranges ) { before.set( this.lattice.probes.subarray( start, start + count ), o ); o += count; }
			chunks.forEach( ( [ ci, cj ], n ) => {

				writeChunkProbes( this.lattice, ci, cj, results[ n ].ambient );
				const key = `${ ci },${ cj }`;
				if ( results[ n ].lamps.length > 0 ) this.lampLight.set( key, { ci, cj, lamps: results[ n ].lamps } );
				else this.lampLight.delete( key );

			} );
			refillProbes( this.lattice, box );
			const records = nameLampRecords( this.lattice, [ ...this.lampLight.values() ] );
			this.changed( { lampRecords: records, ranges, before } );

		} } finally {

			// (the workers end with the bake: a later one starts them again, at the cost of their land
			// field, a few tenths of a second, and none stays when nothing is being built)
			this.running = false;
			this.dispose();

		}

	}

	// The chunks of the lattice's box whose bake reads any of `pieces` or `lamps`, in rows ( cj, then
	// ci ).
	private chunksOf( pieces: readonly BuiltPiece[], lamps: readonly BuiltLamp[] ): [ number, number ][] {

		const { x0, z0, nx, nz } = this.lattice;
		const ci0 = Math.round( ( x0 - SPACING / 2 ) / CHUNK ), cj0 = Math.round( ( z0 - SPACING / 2 ) / CHUNK );
		const out: [ number, number ][] = [];
		for ( let cj = cj0; cj < cj0 + nz / COLUMNS; cj ++ ) for ( let ci = ci0; ci < ci0 + nx / COLUMNS; ci ++ ) {

			if ( pieces.some( ( p ) => reads( p, ci, cj ) ) || lit( lamps, ci, cj ).length > 0 ) out.push( [ ci, cj ] );

		}
		return out;

	}

	// One chunk's probes from worker `w` (its replies come in the order it was asked).
	private bake( w: number, ci: number, cj: number, built: BuiltPiece[], lamps: BuiltLamp[] ): Promise<{ ambient: Float32Array; lamps: Float32Array }> {

		const { worker, waiting } = this.workers[ w ];
		return new Promise( ( resolve, reject ) => {

			waiting.push( { reply: ( reply ) => {

				if ( reply.kind === 'probes' ) resolve( reply );
				else reject( new Error( `BuiltProbes: the worker answered ${ reply.kind } for the chunk ${ ci }, ${ cj }` ) );

			}, fail: reject } );
			worker.postMessage( { kind: 'probes', ci, cj, options: this.world.options, built, lamps } satisfies ChunkJob );

		} );

	}

	// The workers, and the land field each bakes from (its reply is awaited like a chunk's).
	private start(): void {

		const { land, grids } = this.world.land;
		for ( let n = 0; n < Math.min( MOST_WORKERS, this.world.threads ); n ++ ) {

			const worker = startChunkWorker(), waiting: Waiting[] = [ { reply: () => undefined, fail: () => undefined } ];
			worker.onmessage = ( e: MessageEvent<ChunkReply> ) => waiting.shift()?.reply( e.data );
			worker.onerror = ( e: ErrorEvent ) => waiting.splice( 0 ).forEach( ( w ) => w.fail( new Error( `BuiltProbes: a worker failed: ${ e.message }` ) ) );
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

// The lamps whose light reaches a chunk's probes (AmbientProbes.ts `lampReaches`), in their order.
const lit = ( lamps: readonly BuiltLamp[], ci: number, cj: number ) => lamps.filter( ( l ) => lampReaches( l, ci * CHUNK, cj * CHUNK, ( ci + 1 ) * CHUNK, ( cj + 1 ) * CHUNK ) );

/** What a bake changed, for the render pipeline (lighting/AmbientVolume.ts `probesChanged`): the
 * lamps' records the lattice names now, and the lattice's floats that changed, as ranges
 * [ start, count ) of its probes' array with their values before, in the same order. */
export interface ProbeChange { lampRecords: Float32Array; ranges: [ number, number ][]; before: Float32Array }

// What a worker's pending job is answered with: its reply, or the worker's failure.
interface Waiting { reply: ( reply: ChunkReply ) => void; fail: ( error: Error ) => void }

// A list sorted by its items' numbers, compared in turn (equal items keep no order: they are alike).
function canonical<T>( list: readonly T[], numbers: ( item: T ) => number[] ): T[] {

	const keyed = list.map( ( item ) => ( { item, key: numbers( item ) } ) );
	keyed.sort( ( a, b ) => {

		for ( let i = 0; i < a.key.length; i ++ ) if ( a.key[ i ] !== b.key[ i ] ) return a.key[ i ] - b.key[ i ];
		return 0;

	} );
	return keyed.map( ( k ) => k.item );

}
