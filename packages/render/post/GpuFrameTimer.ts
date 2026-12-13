import type * as THREE from 'three/webgpu';
import type { PassScaling } from './DynamicResolution.ts';
import { gpuDevice, pendingTimestamps, resolveTimestamps, takeTimestamps, timestampCapacity, timestampPools, tracksTimestamps, type TimestampPool } from '../three/Backend.ts';

// The GPU's busy time per frame, for the dynamic resolution (DynamicResolution.ts).
//
// It reads three's timestamp queries (`trackTimestamp`) through a ring of its own buffers: three's
// pool maps a single buffer and drops the frames it resolves while that one is mapped. It owns the
// queries while it runs (it takes over the pools' `resolveQueriesAsync`), so it is made only when
// the frame profiler does not time passes (assemble/SceneFrame.ts; docs/reference/three-behaviour.md,
// Timestamp queries). It splits each frame's time into the passes that follow the render's pixel
// count and the rest (`PassScaling`). Per frame it allocates nothing that outlives the frame: the
// read-back slots keep their arrays, the timestamps are read as two 32-bit halves without BigInt,
// and the frames' pass lists come from a pool, so the garbage collector's old generation does not
// fill (a full collection is a stutter).

// The few WebGPU types used here (the project builds without @webgpu/types).
type GPUBuffer = { size: number; mapAsync( mode: number, offset: number, size: number ): Promise<void>; getMappedRange( offset: number, size: number ): ArrayBuffer; unmap(): void };
type GPUDevice = {
	createBuffer( descriptor: { label: string; size: number; usage: number } ): GPUBuffer;
	createCommandEncoder( descriptor: { label: string } ): { finish(): object };
	queue: { submit( buffers: object[] ): void };
};

type ReadBack = { buffer: GPUBuffer; busy: boolean; uids: string[]; bases: number[]; pixels: boolean[]; count: number };
type FramePasses = { at: number[]; count: number };

// Sorts a frame's (start, end, follows) triples by their start: an insertion sort, as the passes
// arrive nearly in order (stable, as the sort it replaced).
function sortByStart( passes: FramePasses ): void {

	const at = passes.at;
	for ( let i = 1; i < passes.count; i ++ ) {

		const s = at[ i * 3 ], e = at[ i * 3 + 1 ], f = at[ i * 3 + 2 ];
		let j = i - 1;
		for ( ; j >= 0 && at[ j * 3 ] > s; j -- ) {

			at[ j * 3 + 3 ] = at[ j * 3 ];
			at[ j * 3 + 4 ] = at[ j * 3 + 1 ];
			at[ j * 3 + 5 ] = at[ j * 3 + 2 ];

		}
		at[ j * 3 + 3 ] = s;
		at[ j * 3 + 4 ] = e;
		at[ j * 3 + 5 ] = f;

	}

}

// The frame (three's `info.frame`) a timestamp uid belongs to (`<prefix>:<id>:f<frame>`).
function frameOf( uid: string ): number {

	return Number( uid.slice( uid.lastIndexOf( ':f' ) + 2 ) );

}

// GPUBufferUsage.MAP_READ | COPY_DST, GPUMapMode.READ
const READBACK_USAGE = 0x0001 | 0x0008, MAP_READ = 0x0001;
const RING = 8;

/** The GPU's busy time per frame from three's timestamp queries (`trackTimestamp`), read back
 * through a small ring of buffers (three's pool maps a single one and drops the frames it
 * resolves while that one is mapped), and the part of it in passes that follow the render's pixel
 * count (`PassScaling`). Call `resolve()` once per frame, after its passes. */
export class GpuFrameTimer {

	/** Called with each frame's id (three's `info.frame`), its GPU busy time in ms and the part of it
	 * in passes that follow the pixel count. */
	onFrame: ( ( frame: number, ms: number, pixel: number ) => void ) | null = null;
	private readonly renderer: THREE.WebGPURenderer;
	private readonly passes: PassScaling;
	// Each read-back buffer with the passes it reads (their uids, first queries and whether they follow
	// the pixel count, up to `count`), and each frame's passes as (start, end, follows 1 or 0) triples
	// up to `count`, from a pool. Kept for reuse, never made per frame: lists that lived from a frame's
	// read-back to its report outlived young collections and brought on the old generation's.
	private readonly buffers: ReadBack[] = [];
	private readonly frames = new Map<number, FramePasses>();
	private readonly spare: FramePasses[] = [];
	private origin: number | null = null;
	private lastEnd = - Infinity;
	private newest = - 1;
	// the newest frame reported, and frames some of whose passes went unread
	private reported = - 1;
	private readonly lost = new Set<number>();

	private constructor( renderer: THREE.WebGPURenderer, passes: PassScaling ) {

		this.renderer = renderer;
		this.passes = passes;

	}

	/** A timer, or null where the device has no timestamp queries (or the renderer does not track them). */
	static create( renderer: THREE.WebGPURenderer, passes: PassScaling ): GpuFrameTimer | null {

		return tracksTimestamps( renderer ) ? new GpuFrameTimer( renderer, passes ) : null;

	}

	resolve(): void {

		// three resolves a pool on its own only when it overflows: route that through here too
		const pools = timestampPools( this.renderer, 'frameTimer', ( pool ) => this.resolvePool( pool ) ).filter( ( pool ) => pendingTimestamps( pool ) > 0 );
		// The render and compute pools are read together or not at all: a frame read from one of them
		// alone (its compute passes, the cloud view among them, left out) would pass for a light one.
		const free = this.buffers.filter( ( b ) => ! b.busy ).length + RING - this.buffers.length;
		for ( const pool of pools ) this.resolvePool( pool, free < pools.length );

	}

	private resolvePool( pool: TimestampPool, drop = false ): void {

		if ( pendingTimestamps( pool ) === 0 ) return;
		const taken = takeTimestamps( pool ), count = taken.count, capacity = timestampCapacity( pool );
		const device = gpuDevice<GPUDevice>( this.renderer );
		let slot = drop ? undefined : this.buffers.find( ( b ) => ! b.busy && b.buffer.size >= capacity * 8 );
		if ( ! slot && ! drop && this.buffers.length < RING ) {

			slot = { buffer: device.createBuffer( { label: 'frameTimer.timestamps', size: capacity * 8, usage: READBACK_USAGE } ), busy: false, uids: [], bases: [], pixels: [], count: 0 };
			this.buffers.push( slot );

		}
		if ( ! slot ) {

			// every read-back buffer is in flight: these frames go unmeasured, with any of their passes
			// read in another batch
			for ( const uid of taken.offsets.keys() ) {

				this.passes.take( uid );
				this.lost.add( frameOf( uid ) );

			}
			return;

		}
		const target = slot;
		target.count = 0;
		for ( const [ uid, base ] of taken.offsets ) {

			target.uids[ target.count ] = uid;
			target.bases[ target.count ] = base;
			target.pixels[ target.count ++ ] = this.passes.take( uid );

		}
		target.busy = true;
		const bytes = count * 8;
		const encoder = device.createCommandEncoder( { label: 'frameTimer.resolve' } );
		resolveTimestamps( encoder, pool, count, target.buffer );
		device.queue.submit( [ encoder.finish() ] );
		target.buffer.mapAsync( MAP_READ, 0, bytes ).then( () => {

			// nanoseconds as two 32-bit halves, read as numbers (exact below 2^53 ns, a hundred days),
			// straight from the mapped range: no copy, no BigInt per pass
			const words = new Uint32Array( target.buffer.getMappedRange( 0, bytes ) );
			for ( let i = 0; i < target.count; i ++ ) {

				const base = target.bases[ i ];
				const start = words[ base * 2 + 1 ] * 4294967296 + words[ base * 2 ];
				const end = words[ base * 2 + 3 ] * 4294967296 + words[ base * 2 + 2 ];
				if ( start === 0 || end < start ) continue;
				const frame = frameOf( target.uids[ i ] );
				// (a pass of a frame already reported arrived late: that frame is gone)
				if ( ! Number.isFinite( frame ) || frame <= this.reported ) continue;
				if ( this.origin === null ) this.origin = start;
				let list = this.frames.get( frame );
				if ( ! list ) {

					list = this.spare.pop() ?? { at: [], count: 0 };
					list.count = 0;
					this.frames.set( frame, list );

				}
				const k = list.count * 3;
				list.at[ k ] = ( start - this.origin ) / 1e6;
				list.at[ k + 1 ] = ( end - this.origin ) / 1e6;
				list.at[ k + 2 ] = target.pixels[ i ] ? 1 : 0;
				list.count ++;
				this.newest = Math.max( this.newest, frame );

			}
			target.buffer.unmap();
			target.busy = false;
			this.settle();

		}, () => { target.busy = false; } );

	}

	// A frame is complete once passes of two later frames arrived (work issued after a tick, such as
	// a sky bake resuming after a read-back, carries the frame id of the tick before it).
	private settle(): void {

		const ready = [ ...this.frames.keys() ].filter( ( f ) => f < this.newest - 1 ).sort( ( a, b ) => a - b );
		for ( const frame of ready ) {

			const passes = this.frames.get( frame )!;
			sortByStart( passes );
			this.frames.delete( frame );
			this.spare.push( passes );
			this.reported = Math.max( this.reported, frame );
			let cursor = this.lastEnd, busy = 0, pixel = 0;
			const at = passes.at;
			for ( let k = 0; k < passes.count * 3; k += 3 ) {

				const start = at[ k ], end = at[ k + 1 ];
				const ms = Math.max( end - Math.max( start, cursor ), 0 );
				busy += ms;
				if ( at[ k + 2 ] === 1 ) pixel += ms;
				cursor = Math.max( cursor, end );

			}
			this.lastEnd = cursor;
			if ( ! this.lost.delete( frame ) ) this.onFrame?.( frame, busy, pixel );

		}
		// frames lost whole never come up here
		for ( const frame of this.lost ) if ( frame < this.newest - 64 ) this.lost.delete( frame );

	}

}
