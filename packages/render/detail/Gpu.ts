// WebGPU as the detail system uses it: the few types it needs, and pipelines whose bindings are given by name.
//
// It runs on the renderer's own device (three/Backend.ts `gpuDevice`) with shaders in .wgsl
// files. The project builds without @webgpu/types, so the members used are typed here.
//
// A step (one pipeline) reads its bindings from the shader's own declarations: the caller hands over
// a record of resources by the names the shader gives them. A name the shader declares and the caller
// leaves out is an error with that name in it, where WebGPU would report a layout that does not match.

export interface GpuBuffer { readonly size: number; readonly label: string; destroy(): void; mapAsync( mode: number ): Promise<void>; getMappedRange(): ArrayBuffer; unmap(): void }
export interface GpuView { readonly label: string }
export interface GpuSampler { readonly label: string }
export interface QuerySet { readonly type: string; readonly count: number; destroy(): void }
export interface GpuTexture { readonly label: string; readonly format: string; readonly width: number; readonly height: number; readonly depthOrArrayLayers: number; readonly dimension: string; createView( descriptor?: object ): GpuView; destroy(): void }
type BindGroup = object;
type Pipeline = object;
export interface ComputePass { setPipeline( p: Pipeline ): void; setBindGroup( i: number, g: BindGroup, offsets?: number[] ): void; dispatchWorkgroups( x: number, y?: number, z?: number ): void; dispatchWorkgroupsIndirect( buffer: GpuBuffer, offset: number ): void; end(): void }
export interface RenderPass {
	setPipeline( p: Pipeline ): void; setBindGroup( i: number, g: BindGroup, offsets?: number[] ): void;
	setViewport( x: number, y: number, width: number, height: number, minDepth: number, maxDepth: number ): void;
	setVertexBuffer( slot: number, buffer: GpuBuffer, offset?: number, size?: number ): void; setIndexBuffer( buffer: GpuBuffer, format: string, offset?: number, size?: number ): void;
	draw( vertices: number, instances?: number ): void; drawIndirect( buffer: GpuBuffer, offset: number ): void; drawIndexed( indices: number, instances?: number, firstIndex?: number, baseVertex?: number, firstInstance?: number ): void;
	beginOcclusionQuery( k: number ): void; endOcclusionQuery(): void; end(): void;
}
export interface Encoder {
	beginComputePass( descriptor?: object ): ComputePass; beginRenderPass( descriptor: object ): RenderPass; finish(): object;
	copyBufferToBuffer( from: GpuBuffer, fromOffset: number, to: GpuBuffer, toOffset: number, size: number ): void;
	copyTextureToBuffer( from: object, to: object, size: number[] ): void; copyTextureToTexture( from: object, to: object, size: number[] ): void; clearBuffer( buffer: GpuBuffer, offset?: number, size?: number ): void;
	resolveQuerySet( set: QuerySet, first: number, count: number, to: GpuBuffer, offset: number ): void;
}
export interface Device {
	readonly queue: { submit( commands: object[] ): void; writeBuffer( buffer: GpuBuffer, offset: number, data: ArrayBufferView | ArrayBuffer, dataOffset?: number, size?: number ): void; writeTexture( to: object, data: ArrayBufferView, layout: object, size: number[] ): void; onSubmittedWorkDone(): Promise<void> };
	readonly limits: Record<string, number>; readonly features: { has( name: string ): boolean };
	createBuffer( d: object ): GpuBuffer; createQuerySet( d: object ): QuerySet; createTexture( d: object ): GpuTexture; createSampler( d?: object ): GpuSampler; createShaderModule( d: object ): { getCompilationInfo(): Promise<{ messages: { type: string; message: string; lineNum: number }[] }> };
	createBindGroupLayout( d: object ): object; createPipelineLayout( d: object ): object; createBindGroup( d: object ): BindGroup;
	createComputePipeline( d: object ): Pipeline; createRenderPipeline( d: object ): Pipeline; createCommandEncoder( d?: object ): Encoder;
	pushErrorScope( filter: string ): void; popErrorScope(): Promise<{ message: string } | null>;
	addEventListener( name: string, listener: ( event: { error: { message: string } } ) => void ): void;
}

export const BUFFER = { MAP_READ: 1, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, RESOLVE: 512 } as const;
export const TEXTURE = { COPY_SRC: 1, COPY_DST: 2, SAMPLED: 4, STORAGE: 8, TARGET: 16 } as const;
const STAGE = { vertex: 1, fragment: 2, compute: 4 } as const;

/** What a binding may be: a buffer (whole, or a part of it), a texture (all of it, or one view of it), a sampler. */
export type Resource = GpuBuffer | GpuTexture | GpuSampler | { buffer: GpuBuffer; offset?: number; size?: number } | { texture: GpuTexture; view: GpuView };
export type Bindings = Readonly<Record<string, Resource>>;

interface Declared { group: number; binding: number; space: string; name: string; type: string }
const DECLARATION = /@group\(\s*(\d+)\s*\)\s*@binding\(\s*(\d+)\s*\)\s*var(?:<([^>]*)>)?\s+(\w+)\s*:\s*([^;]+);/g;

/** What a shader's entries read and write: its declarations, but for those that nothing on the way from an entry names, so that a file may hold several entries. */
function declared( code: string, entries: readonly string[] ): Declared[] {

	const bare = code.replace( /\/\*[\s\S]*?\*\//g, '' ).replace( /\/\/[^\n]*/g, '' );
	const all = [ ...bare.matchAll( DECLARATION ) ].map( ( [ , group, binding, space, name, type ] ) => ( { group: Number( group ), binding: Number( binding ), space: ( space ?? '' ).replace( /\s/g, '' ), name, type: type.trim() } ) );
	const bodies = new Map( bare.replace( DECLARATION, '' ).split( /(?=\bfn\s+\w+\s*\()/ ).slice( 1 ).map( ( text ) => [ text.match( /^fn\s+(\w+)/ )![ 1 ], text ] ) ), reached = new Set<string>(), used = new Set<string>(), next = [ ...entries ];
	for ( let name = next.pop(); name !== undefined; name = next.pop() ) {

		if ( reached.has( name ) ) continue;
		reached.add( name );
		for ( const [ word ] of bodies.get( name )?.matchAll( /\b[A-Za-z_]\w*\b/g ) ?? [] ) { used.add( word ); if ( bodies.has( word ) ) next.push( word ); }

	}
	return all.filter( ( d ) => used.has( d.name ) );

}

const isTexture = ( r: Resource ): r is GpuTexture => 'createView' in r;
const textureOf = ( r: Resource ): GpuTexture | null => isTexture( r ) ? r : 'texture' in r ? r.texture : null;

// the samplers that blend between texels: a depth map may only be read through one that does not
const smooth = new WeakSet<object>();

function layoutEntry( d: Declared, resource: Resource, stages: number, filterable: boolean ): object {

	const entry = { binding: d.binding, visibility: stages };
	if ( d.space === 'uniform' ) return { ...entry, buffer: { type: 'uniform' } };
	if ( d.space === 'storage' || d.space === 'storage,read' ) return { ...entry, buffer: { type: 'read-only-storage' } };
	if ( d.space === 'storage,read_write' ) return { ...entry, visibility: stages & ~ STAGE.vertex, buffer: { type: 'storage' } };
	if ( d.type === 'sampler' ) return { ...entry, sampler: { type: smooth.has( resource ) ? 'filtering' : 'non-filtering' } };
	if ( d.type === 'sampler_comparison' ) return { ...entry, sampler: { type: 'comparison' } };
	const viewDimension = /3d/.test( d.type ) ? '3d' : /cube/.test( d.type ) ? 'cube' : /2d_array/.test( d.type ) ? '2d-array' : '2d';
	const stored = d.type.match( /^texture_storage_\w+<\s*(\w+)\s*,\s*(\w+)\s*>$/ );
	if ( stored ) return { ...entry, visibility: stages & ~ STAGE.vertex, storageTexture: { format: stored[ 1 ], access: stored[ 2 ] === 'write' ? 'write-only' : stored[ 2 ] === 'read' ? 'read-only' : 'read-write', viewDimension } };
	if ( /depth/.test( d.type ) ) return { ...entry, texture: { sampleType: 'depth', viewDimension } };
	if ( /<\s*u32/.test( d.type ) ) return { ...entry, texture: { sampleType: 'uint', viewDimension } };
	const format = textureOf( resource )?.format ?? '';
	return { ...entry, texture: { sampleType: /32float/.test( format ) && ! filterable || /^depth/.test( format ) ? 'unfilterable-float' : 'float', viewDimension } };

}

class Step {

	private readonly declared: Declared[];
	private layouts: object[] | null = null;
	private pipeline: Pipeline | null = null;
	private readonly device: Device;
	readonly label: string;
	private readonly stages: number;
	private readonly build: ( layout: object ) => Pipeline;

	constructor( device: Device, label: string, code: string, entries: readonly string[], stages: number, build: ( layout: object ) => Pipeline ) {

		this.device = device;
		this.label = label;
		this.stages = stages;
		this.build = build;
		this.declared = declared( code, entries );

	}

	/** Sets the pipeline and the bindings, of which it takes those it names; the pipeline is built on its first use, from what is bound. */
	set( pass: ComputePass | RenderPass, bindings: Bindings ): void {

		const { device, label } = this, groups = Math.max( - 1, ...this.declared.map( ( d ) => d.group ) ) + 1;
		const given = ( d: Declared ) => {

			const r = bindings[ d.name ];
			if ( ! r ) throw new Error( `detail: '${ label }' needs '${ d.name }'` );
			return r;

		};
		if ( ! this.pipeline ) {

			const filterable = device.features.has( 'float32-filterable' );
			this.layouts = Array.from( { length: groups }, ( _, g ) => device.createBindGroupLayout( { label: `${ label } ${ g }`, entries: this.declared.filter( ( d ) => d.group === g ).map( ( d ) => layoutEntry( d, given( d ), this.stages, filterable ) ) } ) );
			this.pipeline = this.build( device.createPipelineLayout( { label, bindGroupLayouts: this.layouts } ) );

		}
		pass.setPipeline( this.pipeline );
		for ( let g = 0; g < groups; g ++ ) pass.setBindGroup( g, device.createBindGroup( { label, layout: this.layouts![ g ], entries: this.declared.filter( ( d ) => d.group === g ).map( ( d ) => ( { binding: d.binding, resource: resourceOf( given( d ), d ) } ) ) } ) );

	}

}

function resourceOf( r: Resource, d: Declared ): object {

	if ( isTexture( r ) ) return r.createView( { dimension: /3d/.test( d.type ) ? '3d' : /2d_array/.test( d.type ) ? '2d-array' : '2d', ...( /^depth/.test( r.format ) ? { aspect: 'depth-only' } : {} ) } );
	if ( 'view' in r ) return r.view;
	if ( 'buffer' in r ) return r;
	return 'size' in r ? { buffer: r } : r;

}

export class ComputeStep extends Step {

	run( pass: ComputePass, bindings: Bindings, x: number, y = 1, z = 1 ): void {

		this.set( pass, bindings );
		pass.dispatchWorkgroups( x, y, z );

	}

	/** As many groups as three numbers in a buffer say. */
	runAsMany( pass: ComputePass, bindings: Bindings, args: GpuBuffer, offset = 0 ): void {

		this.set( pass, bindings );
		pass.dispatchWorkgroupsIndirect( args, offset );

	}

}

export class RenderStep extends Step {}

export interface RenderState { vertex?: string; fragment?: string | null; buffers?: object[]; targets?: object[]; primitive?: object; depth?: object; constants?: Record<string, number> }

/** Makes buffers, textures and steps on one device. A shader asked for again in the same way is the same step: its pipeline is built once. */
export class Kit {

	readonly device: Device;
	/** stands between what is encoded and the encoder, to time the passes; `what` is what was submitted */
	watch: ( ( encoder: Encoder, what: string ) => Encoder ) | null = null;
	private readonly steps = new Map<string, Step>();

	constructor( device: Device ) {

		this.device = device;

	}

	private once<T extends Step>( how: unknown, code: string, make: () => T ): T {

		const key = JSON.stringify( how ) + code;
		if ( ! this.steps.has( key ) ) this.steps.set( key, make() );
		return this.steps.get( key ) as T;

	}

	buffer( label: string, size: number, usage: number = BUFFER.STORAGE | BUFFER.COPY_DST | BUFFER.COPY_SRC ): GpuBuffer {

		return this.device.createBuffer( { label, size: Math.ceil( size / 4 ) * 4, usage } );

	}

	/** A buffer that holds `data` from the start. */
	filled( label: string, data: ArrayBufferView, usage: number = BUFFER.STORAGE | BUFFER.COPY_DST ): GpuBuffer {

		const buffer = this.buffer( label, data.byteLength, usage | BUFFER.COPY_DST );
		this.device.queue.writeBuffer( buffer, 0, data );
		return buffer;

	}

	uniform( label: string, data: ArrayBufferView ): GpuBuffer {

		return this.filled( label, data, BUFFER.UNIFORM );

	}

	/** `levels`: how many times it is there, each half as large as the last. */
	texture( label: string, format: string, size: readonly number[], usage: number = TEXTURE.SAMPLED | TEXTURE.STORAGE, dimension: '2d' | '3d' = '2d', levels = 1 ): GpuTexture {

		return this.device.createTexture( { label, format, size, usage, dimension, mipLevelCount: levels } );

	}

	/** `linear`: blends between texels; `across`, `up`: what lies past the picture's left and right edges, and past all its others; `slant`: how many times longer than wide a place it is asked for may be. */
	sampler( label: string, linear: boolean, across: 'clamp-to-edge' | 'repeat' = 'clamp-to-edge', up: 'clamp-to-edge' | 'repeat' = 'clamp-to-edge', slant = 1 ): GpuSampler {

		const filter = linear ? 'linear' : 'nearest', sampler = this.device.createSampler( { label, addressModeU: across, addressModeV: up, addressModeW: up, magFilter: filter, minFilter: filter, mipmapFilter: filter, maxAnisotropy: slant } );
		if ( linear ) smooth.add( sampler );
		return sampler;

	}

	compute( label: string, code: string, entryPoint = 'main', constants: Record<string, number> = {} ): ComputeStep {

		const { device } = this;
		return this.once( [ entryPoint, constants ], code, () => new ComputeStep( device, label, code, [ entryPoint ], STAGE.compute, ( layout ) => device.createComputePipeline( { label, layout, compute: { module: device.createShaderModule( { label, code } ), entryPoint, constants } } ) ) );

	}

	render( label: string, code: string, state: RenderState ): RenderStep {

		const { device } = this;
		return this.once( state, code, () => new RenderStep( device, label, code, [ state.vertex ?? 'vs', ...( state.fragment === null ? [] : [ state.fragment ?? 'fs' ] ) ], STAGE.vertex | STAGE.fragment, ( layout ) => {

			const module = device.createShaderModule( { label, code } );
			return device.createRenderPipeline( {
				label, layout, vertex: { module, entryPoint: state.vertex ?? 'vs', buffers: state.buffers ?? [], constants: state.constants ?? {} }, primitive: { topology: 'triangle-list', ...state.primitive },
				...( state.fragment === null ? {} : { fragment: { module, entryPoint: state.fragment ?? 'fs', targets: state.targets ?? [], constants: state.constants ?? {} } } ), ...( state.depth ? { depthStencil: state.depth } : {} ),
			} );

		} ) );

	}

	/** Encodes and submits one piece of work. */
	submit( label: string, encode: ( encoder: Encoder ) => void ): void {

		const encoder = this.device.createCommandEncoder( { label } );
		encode( this.watch?.( encoder, label ) ?? encoder );
		this.device.queue.submit( [ encoder.finish() ] );

	}

	computing( label: string, run: ( pass: ComputePass ) => void ): void {

		this.submit( label, ( encoder ) => {

			const pass = encoder.beginComputePass( { label } );
			run( pass );
			pass.end();

		} );

	}

	/** A buffer's content, read back. */
	async read( buffer: GpuBuffer, offset = 0, size = buffer.size - offset ): Promise<ArrayBuffer> {

		const copy = this.buffer( 'read back', size, BUFFER.MAP_READ | BUFFER.COPY_DST );
		this.submit( 'read back', ( encoder ) => encoder.copyBufferToBuffer( buffer, offset, copy, 0, size ) );
		await copy.mapAsync( 1 );
		const data = copy.getMappedRange().slice( 0 );
		copy.unmap();
		copy.destroy();
		return data;

	}

}
