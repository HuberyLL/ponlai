// WebGPU as all that is drawn here uses it: the few types they need, and pipelines whose bindings are given by name.
//
// Shaders are .wgsl files. The project builds without @webgpu/types, so the members used are typed here.
//
// A step (one pipeline) reads its bindings from the shader's own declarations: the caller hands over
// a record of resources by the names the shader gives them. A name the shader declares and the caller
// leaves out is an error with that name in it, where WebGPU would report a layout that does not match.
// A file may hold several entry points: each asks only for what it reaches.
// A pipeline is built when a submit first asks for it, together with all others in that submit, which waits for them ( Order.ts ).
import { Order, Taken, timed, type Coming } from './Order.ts';

export interface GpuBuffer { readonly size: number; readonly usage: number; readonly label: string; destroy(): void; mapAsync( mode: number ): Promise<void>; getMappedRange(): ArrayBuffer; unmap(): void }
export interface GpuView { readonly label: string }
export interface GpuSampler { readonly label: string }
export interface QuerySet { readonly type: string; readonly count: number; destroy(): void }
export interface GpuTexture { readonly label: string; readonly format: string; readonly width: number; readonly height: number; readonly depthOrArrayLayers: number; readonly dimension: string; readonly mipLevelCount: number; createView( descriptor?: object ): GpuView; destroy(): void }
type BindGroup = object;
type Pipeline = object;
export interface ComputePass { setPipeline( p: Pipeline ): void; setBindGroup( i: number, g: BindGroup, offsets?: number[] ): void; dispatchWorkgroups( x: number, y?: number, z?: number ): void; dispatchWorkgroupsIndirect( buffer: GpuBuffer, offset: number ): void; end(): void }
export interface RenderPass {
	setPipeline( p: Pipeline ): void; setBindGroup( i: number, g: BindGroup, offsets?: number[] ): void;
	setViewport( x: number, y: number, width: number, height: number, minDepth: number, maxDepth: number ): void; setScissorRect( x: number, y: number, width: number, height: number ): void;
	setVertexBuffer( slot: number, buffer: GpuBuffer, offset?: number, size?: number ): void; setIndexBuffer( buffer: GpuBuffer, format: string, offset?: number, size?: number ): void;
	draw( vertices: number, instances?: number, first?: number, firstInstance?: number ): void; drawIndirect( buffer: GpuBuffer, offset: number ): void; drawIndexedIndirect( buffer: GpuBuffer, offset: number ): void; drawIndexed( indices: number, instances?: number, firstIndex?: number, baseVertex?: number, firstInstance?: number ): void;
	beginOcclusionQuery( k: number ): void; endOcclusionQuery(): void; end(): void;
}
export interface Encoder {
	beginComputePass( descriptor?: object ): ComputePass; beginRenderPass( descriptor: object ): RenderPass; finish(): object;
	copyBufferToBuffer( from: GpuBuffer, fromOffset: number, to: GpuBuffer, toOffset: number, size: number ): void;
	copyTextureToBuffer( from: object, to: object, size: number[] ): void; copyBufferToTexture( from: object, to: object, size: number[] ): void; copyTextureToTexture( from: object, to: object, size: number[] ): void;
	clearBuffer( buffer: GpuBuffer, offset?: number, size?: number ): void; resolveQuerySet( set: QuerySet, first: number, count: number, to: GpuBuffer, offset: number ): void;
}
export interface Device {
	readonly queue: { submit( commands: object[] ): void; writeBuffer( buffer: GpuBuffer, offset: number, data: ArrayBufferView | ArrayBuffer, dataOffset?: number, size?: number ): void; writeTexture( to: object, data: ArrayBufferView, layout: object, size: number[] ): void; onSubmittedWorkDone(): Promise<void> };
	readonly limits: Record<string, number>; readonly features: { has( name: string ): boolean };
	createBuffer( d: object ): GpuBuffer; createQuerySet( d: object ): QuerySet; createTexture( d: object ): GpuTexture; createSampler( d?: object ): GpuSampler; createShaderModule( d: object ): { getCompilationInfo(): Promise<{ messages: { type: string; message: string; lineNum: number }[] }> };
	createBindGroupLayout( d: object ): object; createPipelineLayout( d: object ): object; createBindGroup( d: object ): BindGroup;
	createComputePipeline( d: object ): Pipeline; createRenderPipeline( d: object ): Pipeline; createCommandEncoder( d?: object ): Encoder;
	createComputePipelineAsync( d: object ): Promise<Pipeline>; createRenderPipelineAsync( d: object ): Promise<Pipeline>;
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

function declared( code: string ): Declared[] {

	const bare = code.replace( /\/\/[^\n]*/g, '' );
	return [ ...bare.matchAll( DECLARATION ) ].map( ( [ , group, binding, space, name, type ] ) => ( { group: Number( group ), binding: Number( binding ), space: ( space ?? '' ).replace( /\s/g, '' ), name, type: type.trim() } ) );

}

/** The bindings that entry points reach, themselves or through what they call. */
function reached( code: string, entries: readonly string[] ): Declared[] {

	const bare = code.replace( /\/\/[^\n]*/g, '' ), bodies = new Map<string, string>(), words = new Set<string>( entries ), left = [ ...entries ];
	for ( const { 1: name, index } of bare.matchAll( /\bfn\s+(\w+)/g ) ) {

		let at = bare.indexOf( '{', index ), deep = 0;
		do {

			if ( bare[ at ] === '{' ) deep ++;
			else if ( bare[ at ] === '}' ) deep --;
			at ++;

		} while ( deep > 0 && at < bare.length );
		bodies.set( name, bare.slice( index, at ) );

	}
	while ( left.length > 0 ) {

		// a function's own variables and parameters may be called like a binding, or a member of something, and are not it
		const body = bodies.get( left.pop()! ) ?? '', own = new Set( [ ...body.matchAll( /\b(?:let|var|const)(?:<\w+>)?\s+(\w+)/g ), ...body.slice( 0, body.indexOf( '{' ) ).matchAll( /(\w+)\s*:/g ) ].map( ( [ , name ] ) => name ) );
		for ( const [ word ] of body.matchAll( /(?<![.\w])[A-Za-z_]\w*/g ) ) if ( ! words.has( word ) && ! own.has( word ) ) {

			words.add( word );
			if ( bodies.has( word ) ) left.push( word );

		}

	}
	return declared( code ).filter( ( d ) => words.has( d.name ) );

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

/** so many ways to bind a group are kept, and so many of the last are looked through one thing after the other, which takes less than to name all */
const BOUND = 64, LATELY = 4;
const names = new WeakMap<object, number>();
let named = 0;

/** What tells a resource from all others. */
function nameOf( r: Resource ): string {

	const own = 'view' in r ? r.view : 'buffer' in r ? r.buffer : r;
	let name = names.get( own );
	if ( ! name ) names.set( own, name = ++ named );
	return 'buffer' in r ? `${ name }:${ r.offset ?? 0 }:${ r.size ?? '' } ` : `${ name } `;

}

/** Whether two are the same part of the same thing. */
function same( a: Resource, b: Resource ): boolean {

	if ( a === b ) return true;
	if ( 'buffer' in a ) return 'buffer' in b && a.buffer === b.buffer && a.offset === b.offset && a.size === b.size;
	return 'view' in a && 'view' in b && a.view === b.view;

}

class Step implements Coming {

	/** what it binds, group by group */
	private readonly groups: Declared[][];
	private layouts: object[] | null = null;
	/** its pipeline, once it is there; and when that is, where a submit waits for it */
	built: Pipeline | null = null;
	comes: Promise<void> | null = null;
	/** what was bound to each group, by what it was: it is the same from one picture to the next, or to the one after that where two are used in turn */
	private readonly bound: Map<string, BindGroup>[];
	/** the last of them, each with what it binds, in the order of the group's */
	private readonly lately: { of: Resource[]; group: BindGroup }[][];
	private readonly device: Device;
	readonly label: string;
	private readonly stages: number;
	private readonly kind: 'Compute' | 'Render';
	private readonly how: ( layout: object ) => object;

	constructor( device: Device, label: string, code: string, entries: readonly string[], kind: 'Compute' | 'Render', how: ( layout: object ) => object ) {

		this.device = device;
		this.label = label;
		this.stages = kind === 'Compute' ? STAGE.compute : STAGE.vertex | STAGE.fragment;
		this.kind = kind;
		this.how = how;
		const all = reached( code, entries );
		this.groups = Array.from( { length: Math.max( - 1, ...all.map( ( d ) => d.group ) ) + 1 }, ( _, g ) => all.filter( ( d ) => d.group === g ) );
		this.bound = this.groups.map( () => new Map() );
		this.lately = this.groups.map( () => [] );

	}

	/** Sets the pipeline and the bindings, of which it takes those it names; the pipeline is begun on its first use, from what is bound. */
	set( pass: ComputePass | RenderPass, bindings: Bindings ): void {

		const { device, label, groups, bound, lately } = this;
		const given = ( d: Declared ) => {

			const r = bindings[ d.name ];
			if ( ! r ) throw new Error( `gpu: '${ label }' needs '${ d.name }'` );
			return r;

		};
		const later = pass instanceof Taken;
		if ( ! this.built && ! ( later && this.comes ) ) {

			const filterable = device.features.has( 'float32-filterable' );
			this.layouts ??= groups.map( ( own, g ) => device.createBindGroupLayout( { label: `${ label } ${ g }`, entries: own.map( ( d ) => layoutEntry( d, given( d ), this.stages, filterable ) ) } ) );
			this.begin( later );

		}
		pass.setPipeline( later ? this : this.built! );
		groups.forEach( ( own, g ) => {

			const last = lately[ g ], known = last.find( ( { of } ) => own.every( ( d, k ) => same( of[ k ], given( d ) ) ) );
			if ( known ) return pass.setBindGroup( g, known.group );
			let name = '';
			for ( const d of own ) name += nameOf( given( d ) );
			let group = bound[ g ].get( name );
			if ( ! group ) {

				group = device.createBindGroup( { label, layout: this.layouts![ g ], entries: own.map( ( d ) => ( { binding: d.binding, resource: resourceOf( given( d ), d ) } ) ) } );
				if ( bound[ g ].size >= BOUND ) bound[ g ].delete( bound[ g ].keys().next().value! );
				bound[ g ].set( name, group );

			}
			last.unshift( { of: own.map( given ), group } );
			last.length = Math.min( last.length, LATELY );
			pass.setBindGroup( g, group );

		} );

	}

	/** `later`: whoever asks can wait for it, and others are begun meanwhile. */
	private begin( later: boolean ): void {

		const { device, label, kind } = this, how = this.how( device.createPipelineLayout( { label, bindGroupLayouts: this.layouts! } ) ), now = (): void => { this.built ??= device[ `create${ kind }Pipeline` ]( how ); };
		if ( ! later ) return now();
		// ( what is wrong with a shader is told as all errors of the card are when it is asked for at once )
		this.comes = device[ `create${ kind }PipelineAsync` ]( how ).then( ( built ) => { this.built ??= built; }, now );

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

/** Formats that not every card can write to from a shader (those of `texture-formats-tier1`), and the wider ones that stand in for them there. */
const WIDER: Readonly<Record<string, string>> = { r8unorm: 'rgba8unorm', rg8unorm: 'rgba8unorm', r16float: 'r32float', rg16float: 'rgba16float' };

/** A shader, or its parts one after another. */
export type Code = string | readonly string[];
const STEP = Symbol( 'step' );
interface Shelf extends Map<string | typeof STEP, Shelf | Step> {}

/** so many asks later nobody has wanted it back */
const FORGOTTEN = 8192;

/**
 * Things that a picture needs for itself alone: let go, each waits here for the next who asks for the like, and only one that nobody asks for any more is thrown away.
 * A new texture is dear beyond its size: before its first use the browser empties it, texel by texel, in its own process and not on the card, and a few as large as the screen take longer than all the rest of a picture.
 */
class Idle {

	private readonly all = new Map<string, { one: { destroy(): void }; since: number; end: () => void }[]>();
	private asks = 0;

	/** What waits under this name, or else a new one. What is in it is left over. */
	take<T extends { destroy(): void }>( name: string, make: () => T ): T {

		const { all } = this;
		if ( ++ this.asks % FORGOTTEN === 0 ) for ( const [ key, waiting ] of all ) {

			while ( waiting[ 0 ] && waiting[ 0 ].since < this.asks - FORGOTTEN ) waiting.shift()!.end();
			if ( ! waiting.length ) all.delete( key );

		}
		const waiting = all.get( name )?.pop(), one = waiting ? waiting.one as T : make(), end = waiting?.end ?? one.destroy.bind( one );
		// ( what the card was asked for before it was let go is done before what is asked for with it now )
		one.destroy = () => {

			one.destroy = () => {};
			if ( ! all.has( name ) ) all.set( name, [] );
			all.get( name )!.push( { one, since: this.asks, end } );

		};
		return one;

	}

}

/** how much is on its way to the card at once, where it is a great deal, bytes */
const POURS = 2 ** 26;
/** Makes buffers, textures and steps on one device. A shader asked for again in the same way is the same step: its pipeline is built once. */
export class Kit {

	readonly device: Device;
	private readonly order: Order;
	/** stands between what is encoded and the encoder, to time the passes; `what` is what was submitted */
	watch: ( ( encoder: Encoder, what: string ) => Encoder ) | null = null;
	/** by how they are made, then by each part of their code in turn: a part is found at once, being the same string each time */
	private readonly steps: Shelf = new Map();

	private readonly idle = new Idle();

	constructor( device: Device ) {

		this.device = device;
		this.order = Order.of( device );

	}

	private once<T extends Step>( how: string, code: Code, make: ( code: string ) => T ): T {

		const parts = typeof code === 'string' ? [ code ] : code;
		let shelf = this.steps;
		for ( const key of [ how, ...parts ] ) {

			if ( ! shelf.has( key ) ) shelf.set( key, new Map() );
			shelf = shelf.get( key ) as Shelf;

		}
		if ( ! shelf.has( STEP ) ) shelf.set( STEP, make( this.written( parts.join( '\n' ) ) ) );
		return shelf.get( STEP ) as T;

	}

	buffer( label: string, size: number, usage: number = BUFFER.STORAGE | BUFFER.COPY_DST | BUFFER.COPY_SRC ): GpuBuffer {

		return this.device.createBuffer( { label, size: Math.ceil( size / 4 ) * 4, usage } );

	}

	/** The buffer there is, where it is at least so large; else a larger one in its place, with something to spare, and what was in it is gone. For lists that are as long as what is told in them. */
	roomy( had: GpuBuffer, size: number ): GpuBuffer {

		if ( size <= had.size ) return had;
		had.destroy();
		// (what is to spare never makes it larger than a shader may be handed)
		return this.buffer( had.label, Math.min( 1.25 * size, Math.max( size, this.device.limits.maxStorageBufferBindingSize ) ), had.usage );

	}

	/** A buffer that holds `data` from the start. */
	filled( label: string, data: ArrayBufferView, usage: number = BUFFER.STORAGE | BUFFER.COPY_DST ): GpuBuffer {

		const buffer = this.buffer( label, data.byteLength, usage | BUFFER.COPY_DST );
		this.device.queue.writeBuffer( buffer, 0, data );
		return buffer;

	}

	/** The same for hundreds of megabytes, a little at a time: a browser keeps as much memory to hand things over in as was ever on its way at once. */
	async poured( label: string, pieces: readonly ArrayBufferView[], usage: number = BUFFER.STORAGE | BUFFER.COPY_DST ): Promise<GpuBuffer> {

		const buffer = this.buffer( label, pieces.reduce( ( n, p ) => n + p.byteLength, 0 ), usage | BUFFER.COPY_DST );
		let to = 0;
		for ( const p of pieces ) for ( let at = 0; at < p.byteLength; at += POURS ) {

			const many = Math.min( POURS, p.byteLength - at );
			this.device.queue.writeBuffer( buffer, to, new Uint8Array( p.buffer, p.byteOffset + at, many ) );
			to += many;
			await this.device.queue.onSubmittedWorkDone();

		}
		return buffer;

	}

	uniform( label: string, data: ArrayBufferView ): GpuBuffer {

		const buffer = this.idle.take( `uniform ${ data.byteLength }`, () => this.buffer( label, data.byteLength, BUFFER.UNIFORM | BUFFER.COPY_DST ) );
		this.device.queue.writeBuffer( buffer, 0, data );
		return buffer;

	}

	/** `levels`: how many times it is there, each half as large as the last. */
	texture( label: string, format: string, size: readonly number[], usage: number = TEXTURE.SAMPLED | TEXTURE.STORAGE, dimension: '2d' | '3d' = '2d', levels = 1 ): GpuTexture {

		return this.device.createTexture( { label, format: this.wider && usage & TEXTURE.STORAGE ? WIDER[ format ] ?? format : format, size, usage, dimension, mipLevelCount: levels } );

	}

	/** A texture for one picture alone, let go like any other. It may come with what is left of an earlier one: whoever asks for it writes every texel. */
	passing( label: string, format: string, size: readonly number[], usage: number = TEXTURE.SAMPLED | TEXTURE.STORAGE ): GpuTexture {

		return this.idle.take( `${ label } ${ format } ${ size.join() } ${ usage }`, () => this.texture( label, format, size, usage ) );

	}

	/** Whether the wider formats stand in for those that a shader cannot write to here. */
	private get wider(): boolean {

		return ! this.device.features.has( 'texture-formats-tier1' );

	}

	private written( code: string ): string {

		return this.wider ? code.replace( /(texture_storage_\w+<\s*)(\w+)/g, ( whole, before: string, format: string ) => WIDER[ format ] ? before + WIDER[ format ] : whole ) : code;

	}

	/** `linear`: blends between texels; `across`, `up`: what lies past the picture's left and right edges, and past all its others; `slant`: how many times longer than wide a place it is asked for may be. */
	sampler( label: string, linear: boolean, across: 'clamp-to-edge' | 'repeat' = 'clamp-to-edge', up: 'clamp-to-edge' | 'repeat' = 'clamp-to-edge', slant = 1 ): GpuSampler {

		const filter = linear ? 'linear' : 'nearest', sampler = this.device.createSampler( { label, addressModeU: across, addressModeV: up, addressModeW: up, magFilter: filter, minFilter: filter, mipmapFilter: filter, maxAnisotropy: slant } );
		if ( linear ) smooth.add( sampler );
		return sampler;

	}

	compute( label: string, code: Code, entryPoint = 'main', constants: Record<string, number> = {} ): ComputeStep {

		const { device } = this;
		return this.once( `${ label } ${ entryPoint } ${ JSON.stringify( constants ) }`, code, ( code ) => new ComputeStep( device, label, code, [ entryPoint ], 'Compute', ( layout ) => ( { label, layout, compute: { module: device.createShaderModule( { label, code } ), entryPoint, constants } } ) ) );

	}

	render( label: string, code: Code, state: RenderState ): RenderStep {

		const { device } = this;
		return this.once( `${ label } ${ JSON.stringify( state ) }`, code, ( code ) => new RenderStep( device, label, code, [ state.vertex ?? 'vs', ...( state.fragment === null ? [] : [ state.fragment ?? 'fs' ] ) ], 'Render', ( layout ) => {

			const module = device.createShaderModule( { label, code } );
			return {
				label, layout, vertex: { module, entryPoint: state.vertex ?? 'vs', buffers: state.buffers ?? [], constants: state.constants ?? {} }, primitive: { topology: 'triangle-list', ...state.primitive },
				...( state.fragment === null ? {} : { fragment: { module, entryPoint: state.fragment ?? 'fs', targets: state.targets ?? [], constants: state.constants ?? {} } } ), ...( state.depth ? { depthStencil: state.depth } : {} ),
			};

		} ) );

	}

	/** Whether what was submitted waits for its shaders, and all behind it. */
	get waits(): boolean { return this.order.lacks; }

	/** From now on what is submitted goes only as long as `may` says so of the next, by its label; the rest is held back until `lets` lets it go ( Order.ts ). null: all goes. */
	holds( may: ( ( label: string ) => boolean ) | null ): void { this.order.holds = may; }

	lets( may: ( label: string ) => boolean = () => true ): void { this.order.lets( may ); }

	/** What this asks of the card goes before all that waits or is held back, of which it may need nothing: the canvas's texture is another one by the next task. */
	ahead( run: () => void ): void { this.order.ahead( run ); }

	/** Encodes and submits one piece of work. */
	submit( label: string, encode: ( encoder: Encoder ) => void ): void {

		const { encoder, send } = this.encoded( label );
		encode( encoder );
		send();

	}

	/** One piece of work that is encoded bit by bit, and submitted by `send`. */
	encoded( label: string ): { encoder: Encoder; send: () => void } {

		const taken = new Taken(), { watch } = this;
		return { encoder: taken as unknown as Encoder, send: () => this.order.put( () => this.sent( label, watch, ( encoder ) => taken.ask( encoder ), taken.told ), taken.needs, label ) };

	}

	/** The same for what is drawn on the canvas: it waits for nothing. */
	show( label: string, encode: ( encoder: Encoder ) => void ): void { this.ahead( () => { this.sent( label, this.watch, encode ); this.order.send(); } ); }

	/** How often something was submitted to the card itself, which gets several submits together. */
	get sends(): number { return this.order.sends; }

	/** `told`: what is asked for is among it. */
	private sent( label: string, watch: Kit[ 'watch' ], encode: ( encoder: Encoder ) => void, told: ReadonlySet<unknown> | null = null ): void {

		const encoder = this.device.createCommandEncoder( { label } );
		encode( watch?.( encoder, label ) ?? encoder );
		// ( who watches times all passes )
		this.order.knows( told, !! watch || ! told || timed( told ), () => this.device.queue.submit( [ encoder.finish() ] ) );

	}

	/** What makes its passes itself on the same device (three.js): they are timed under one name, where passes are. */
	others( label: string, run: () => void ): void {

		const { device, watch } = this, own = Object.getOwnPropertyDescriptor( device, 'createCommandEncoder' ), make = device.createCommandEncoder;
		this.order.named = label;
		if ( ! watch ) try { return this.order.knows( null, false, run ); } finally { this.order.named = 'other'; }
		device.createCommandEncoder = ( ...how ) => {

			const encoder = watch( make.apply( device, how ), label ), begins = encoder.beginComputePass;
			return new Proxy( encoder, { get: ( of, name ) => {

				if ( name === 'beginComputePass' ) return ( pass: object = {} ) => begins.call( of, { ...pass, label } );
				const member = Reflect.get( of, name ) as unknown;
				return typeof member === 'function' ? member.bind( of ) as unknown : member;

			} } );

		};
		try { run(); } finally { this.order.named = 'other'; if ( own ) device.createCommandEncoder = make; else delete ( device as Partial<Device> ).createCommandEncoder; }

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

		const copy = this.idle.take( `read back ${ size }`, () => this.buffer( 'read back', size, BUFFER.MAP_READ | BUFFER.COPY_DST ) );
		this.submit( 'read back', ( encoder ) => encoder.copyBufferToBuffer( buffer, offset, copy, 0, size ) );
		await copy.mapAsync( 1 );
		const data = copy.getMappedRange().slice( 0 );
		copy.unmap();
		copy.destroy();
		return data;

	}

}
