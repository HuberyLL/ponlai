// The three.js WebGPU backend and its device: each use of its internals is a named function.
//
// In three r187 `renderer.backend` is public, but what it carries (the device, the GPU objects
// behind three's textures, the timestamp queries' pools, the features, the methods we wrap) is not
// typed and changes between versions. The rest of the app calls these functions and never names the
// backend. The entries they depend on are in `three-internals.json`; `checkRenderer` (Internals.ts)
// checks the backend's members once the renderer is initialised.
//
// The WebGPU types are the few members used (the project builds without @webgpu/types): a caller
// with its own narrower type of the device names it as the type argument.

import type { BufferGeometry, Camera, Material, Object3D, RenderTarget, Texture } from 'three/webgpu';

type Callable = ( this: unknown, ...args: unknown[] ) => unknown;
type Backend = Record<string, unknown> & {
	isWebGPUBackend?: boolean;
	device: { adapterInfo?: AdapterInfo } | null;
	context: unknown;
	trackTimestamp: boolean;
	timestampQueryPool: Record<string, Pool | null>;
	hasFeature( name: string ): boolean;
	get( object: unknown ): { texture?: object };
};
type AdapterInfo = { vendor?: string; architecture?: string; device?: string; description?: string };
type Pool = {
	querySet: object; resolveBuffer: object; queryOffsets: Map<string, number>;
	currentQueryIndex: number; maxQueries: number; resolveQueriesAsync: () => Promise<number>;
};

function backendOf( renderer: unknown ): Backend {

	return ( renderer as { backend: Backend } ).backend;

}

// the method to call through: an instance's own wrapper installed before ours, else the
// prototype's at call time (so later prototype patches are seen)
function through( host: object, own: Callable | null, method: string ): Callable {

	return own ?? ( Object.getPrototypeOf( host ) as Record<string, Callable> )[ method ];

}

/** Whether the renderer runs on three's WebGPU backend (not its WebGL fallback). */
export function isWebGPU( renderer: unknown ): boolean {

	return backendOf( renderer ).isWebGPUBackend === true;

}

export function gpuDevice<Device = unknown>( renderer: unknown ): Device {

	return backendOf( renderer ).device as Device;

}

/** The adapter's description (vendor, architecture, device), where the device reports one. */
export function gpuAdapterInfo( renderer: unknown ): AdapterInfo | undefined {

	return backendOf( renderer ).device?.adapterInfo;

}

export function hasGpuFeature( renderer: unknown, name: string ): boolean {

	return backendOf( renderer ).hasFeature( name ) === true;

}

/** Configured on first use. */
export function canvasContext<Context = unknown>( renderer: unknown ): Context {

	return backendOf( renderer ).context as Context;

}

/** Whether the canvas shows values over 1: its tone mapping configured `extended` and kept by the
 * browser (one that does not know the mode drops it, and shows values over 1 as 1). Reading the
 * context configures the canvas, so call it once the renderer is initialised. */
export function canvasExtended( renderer: unknown ): boolean {

	type Context = { getConfiguration?(): { toneMapping?: { mode?: string } } | null } | null;
	return canvasContext<Context>( renderer )?.getConfiguration?.()?.toneMapping?.mode === 'extended';

}

/** The GPUTexture three made for `texture` (undefined while three has made none). */
export function gpuTexture<Texture = object>( renderer: unknown, texture: object ): Texture | undefined {

	return backendOf( renderer ).get( texture ).texture as Texture | undefined;

}

/** Wraps the backend's `beginRender` (an instance property): `wrapper` runs at the start of each
 * render pass three begins, with the render context and the call to the method it wraps (an
 * instance's own wrapper installed before, else the prototype's at call time). Returns what puts
 * back what was there, where this wrapper is still the property. */
export function wrapBeginRender<Context>( renderer: unknown, wrapper: ( renderContext: Context, begin: () => unknown ) => unknown ): () => void {

	const backend = backendOf( renderer );
	const own = Object.prototype.hasOwnProperty.call( backend, 'beginRender' ) ? backend.beginRender as Callable : null;
	const wrapped = function ( this: unknown, renderContext: Context ) {

		return wrapper( renderContext, () => through( backend, own, 'beginRender' ).call( backend, renderContext ) );

	};
	backend.beginRender = wrapped;
	return () => {

		if ( backend.beginRender !== wrapped ) return;
		if ( own ) backend.beginRender = own;
		else delete backend.beginRender;

	};

}

/** One draw as three hands it to the backend. A draw with `indirect` takes its counts from that buffer. */
export interface DrawCall {
	object: Object3D;
	material: Material;
	geometry: BufferGeometry;
	camera: Camera;
	/** what it is drawn into */
	context: { renderTarget: RenderTarget | null; textures: Texture[] | null; depthTexture: Texture | null; activeCubeFace: number };
	vertexCount: number;
	instanceCount: number;
}
type RenderObject = Pick<DrawCall, 'object' | 'material' | 'geometry' | 'camera' | 'context'> & { getDrawParameters(): { vertexCount: number; instanceCount: number } | null };

/** Calls `seen` for each draw three submits, before it (a draw of nothing is left out). For debug
 * pages: it wraps the backend's `draw` for the life of the page. */
export function watchDraws( renderer: unknown, seen: ( draw: DrawCall ) => void ): void {

	const backend = backendOf( renderer );
	const own = Object.prototype.hasOwnProperty.call( backend, 'draw' ) ? backend.draw as Callable : null;
	backend.draw = ( renderObject: RenderObject, info: unknown ) => {

		const counts = renderObject.getDrawParameters();
		if ( counts !== null ) {

			const { object, material, geometry, camera, context } = renderObject;
			seen( { object, material, geometry, camera, context, vertexCount: counts.vertexCount, instanceCount: counts.instanceCount } );

		}
		return through( backend, own, 'draw' ).call( backend, renderObject, info );

	};

}

/** Wraps the backend's render and compute pipeline creation once per `owner` (a pipeline counter, a
 * profiler), each wrapper calling through to what the method was when it was installed:
 * `around( create, kind )` returns what runs in its place. Every pipeline three makes, synchronous
 * or asynchronous, goes through one of the two. Returns false where `owner` had already wrapped
 * them. */
export function wrapPipelineCreation( renderer: unknown, owner: symbol, around: ( create: ( ...args: unknown[] ) => unknown, kind: 'render' | 'compute' ) => ( ...args: unknown[] ) => unknown ): boolean {

	const backend = backendOf( renderer ) as Backend & Record<symbol, unknown>;
	if ( backend[ owner ] ) return false;
	backend[ owner ] = true;
	for ( const [ method, kind ] of [ [ 'createRenderPipeline', 'render' ], [ 'createComputePipeline', 'compute' ] ] as const ) {

		const original = backend[ method ] as Callable;
		backend[ method ] = around( ( ...args: unknown[] ) => original.apply( backend, args ), kind );

	}
	return true;

}

/** False too where the device has none. */
export function tracksTimestamps( renderer: unknown ): boolean {

	return backendOf( renderer ).trackTimestamp === true;

}

/** One of three's timestamp query pools (render, compute). */
export type TimestampPool = { readonly kind: 'TimestampPool' };

/** three's timestamp query pools that exist, each one's own read-back (which three makes only when
 * a pool overflows) routed to `overflow` once per `owner`. */
export function timestampPools( renderer: unknown, owner: string, overflow: ( pool: TimestampPool ) => void ): TimestampPool[] {

	const pools: TimestampPool[] = [];
	for ( const pool of Object.values( backendOf( renderer ).timestampQueryPool ) ) {

		if ( ! pool ) continue;
		const hooked = pool as Pool & Record<string, unknown>;
		if ( ! hooked[ owner ] ) {

			hooked[ owner ] = true;
			pool.resolveQueriesAsync = () => { overflow( pool as unknown as TimestampPool ); return Promise.resolve( 0 ); };

		}
		pools.push( pool as unknown as TimestampPool );

	}
	return pools;

}

/** Since `pool` was last taken. */
export function pendingTimestamps( pool: TimestampPool ): number {

	return ( pool as unknown as Pool ).currentQueryIndex;

}

/** In queries, each 8 bytes once resolved. */
export function timestampCapacity( pool: TimestampPool ): number {

	return ( pool as unknown as Pool ).maxQueries;

}

/** Takes `pool`'s queries: their count, and each pass's uid with the index of its first query (the
 * second follows it); three's pool starts over. */
export function takeTimestamps( pool: TimestampPool ): { count: number; offsets: Map<string, number> } {

	const p = pool as unknown as Pool;
	const count = p.currentQueryIndex, offsets = new Map( p.queryOffsets );
	p.currentQueryIndex = 0;
	p.queryOffsets.clear();
	return { count, offsets };

}

/** Records on `encoder` the resolve of `pool`'s first `count` queries into its own buffer and their
 * copy into `destination` (`count` × 8 bytes from 0). */
export function resolveTimestamps( encoder: unknown, pool: TimestampPool, count: number, destination: object ): void {

	const p = pool as unknown as Pool;
	const e = encoder as { resolveQuerySet( set: object, first: number, count: number, destination: object, offset: number ): void; copyBufferToBuffer( source: object, sourceOffset: number, destination: object, destinationOffset: number, size: number ): void };
	e.resolveQuerySet( p.querySet, 0, count, p.resolveBuffer, 0 );
	e.copyBufferToBuffer( p.resolveBuffer, 0, destination, 0, count * 8 );

}
