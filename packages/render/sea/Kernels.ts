// Runs the sea's shaders, each a .wgsl file of this folder and an entry point, on the renderer's own device.
//
// A file names the files it needs (`//!use read.wgsl`): they go before it, each once. A program is cut down to what its entry
// points reach, so a file may hold several kernels that bind different things. What it binds is given by the names the shader
// has for it: a buffer, a texture, a sampler, or for a uniform block its numbers by the names in its struct, packed as the
// struct declares them. So the shader alone says how its numbers lie, and one that is missing, or that it does not know, is an
// error with its name in it.
import { BUFFER, type Bindings, type ComputePass, type ComputeStep, type Encoder, type GpuBuffer, type GpuTexture, type GpuView, type Kit, type RenderPass, type RenderState, type RenderStep, type Resource } from '../detail/Gpu.ts';
import type { Tiles } from './Lively.ts';

export type Value = number | readonly number[] | Float32Array | readonly ( readonly number[] )[];
/** A uniform block's numbers, by their names in its struct. */
export type Block = Readonly<Record<string, Value>>;
export type Given = Readonly<Record<string, Resource | Block>>;

/** The shaders of this folder, by file name. */
const FILES = import.meta.glob<string>( './*.wgsl', { query: '?raw', import: 'default', eager: true } );

/** A pass whose groups are counted by the GPU itself. */
interface Told extends ComputePass { dispatchWorkgroupsIndirect( groups: GpuBuffer, at: number ): void }
interface Field { at: number; kind: 'f' | 'u' | 'i'; count: number }
/** `words`: every name in it that is not a member of something. */
interface Item { text: string; name: string; what: 'function' | 'binding' | 'other'; words: Set<string> }

const SIZES: Readonly<Record<string, readonly [ size: number, align: number ]>> = {
	f32: [ 4, 4 ], u32: [ 4, 4 ], i32: [ 4, 4 ], vec2f: [ 8, 8 ], vec2u: [ 8, 8 ], vec2i: [ 8, 8 ], vec3f: [ 12, 16 ], vec3u: [ 12, 16 ], vec3i: [ 12, 16 ], vec4f: [ 16, 16 ], vec4u: [ 16, 16 ], mat4x4f: [ 64, 16 ],
};

function textOf( name: string, given: Readonly<Record<string, string>> ): string {

	const text = given[ name ] ?? FILES[ `./${ name }` ];
	if ( text === undefined ) throw new Error( `sea: there is no ${ name }` );
	return text;

}

/** A file with all that it needs before it, without comments. */
function whole( name: string, given: Readonly<Record<string, string>> ): string {

	const seen = new Set<string>(), out: string[] = [];
	const take = ( file: string ) => {

		if ( seen.has( file ) ) return;
		seen.add( file );
		const text = textOf( file, given );
		for ( const [ , needed ] of text.matchAll( /^\/\/!use (\S+)/gm ) ) take( needed );
		out.push( text.replace( /\/\/[^\n]*/g, '' ) );

	};
	take( name );
	return out.join( '\n' );

}

/** The declarations of a shader, one by one. */
function itemsOf( code: string ): Item[] {

	const items: Item[] = [];
	let from = 0, deep = 0;
	for ( let i = 0; i < code.length; i ++ ) {

		const c = code[ i ];
		if ( c === '{' ) deep ++;
		if ( c === '}' ) deep --;
		if ( deep > 0 || c !== ';' && c !== '}' ) continue;
		const text = code.slice( from, i + 1 ).trim();
		from = i + 1;
		if ( text === ';' || text === '' ) continue;
		const fn = text.match( /^(?:@\w+(?:\([^)]*\))?\s*)*fn\s+(\w+)/ ), binding = text.match( /^@group\([^)]*\)\s*@binding\([^)]*\)\s*var(?:<[^>]*>)?\s+(\w+)/ );
		items.push( { text, name: fn?.[ 1 ] ?? binding?.[ 1 ] ?? '', what: fn ? 'function' : binding ? 'binding' : 'other', words: new Set( text.match( /(?<![.\w])[A-Za-z_]\w*/g ) ) } );

	}
	return items;

}

/** Only what the entry points reach: a kernel is not asked for what another one of its file binds. */
function reached( items: readonly Item[], entries: readonly string[] ): string {

	const byName = new Map( items.filter( ( i ) => i.what !== 'other' ).map( ( i ) => [ i.name, i ] ) ), kept = new Set<Item>(), next = [ ...entries ];
	while ( next.length > 0 ) {

		const name = next.pop()!, item = byName.get( name );
		if ( ! item ) throw new Error( `sea: there is no ${ name } to start from` );
		if ( kept.has( item ) ) continue;
		kept.add( item );
		for ( const word of item.words ) if ( byName.has( word ) ) next.push( word );

	}
	return items.filter( ( i ) => i.what === 'other' || kept.has( i ) ).map( ( i ) => i.text ).join( '\n' );

}

/** The shader of one or more entry points of a file, as it goes to the GPU. `more`: shaders of other folders that it may name. */
export const shaderOf = ( file: string, entries: readonly string[], more: Readonly<Record<string, string>> = {} ): string => reached( itemsOf( whole( file, more ) ), entries );

function fieldsOf( code: string, struct: string ): { fields: Map<string, Field>; size: number } {

	const body = code.match( new RegExp( `struct\\s+${ struct }\\s*\\{([^}]*)\\}` ) )?.[ 1 ];
	if ( body === undefined ) throw new Error( `sea: there is no struct ${ struct }` );
	const fields = new Map<string, Field>();
	let at = 0;
	for ( const part of body.split( /,(?![^<]*>)/ ) ) {

		if ( part.trim() === '' ) continue;
		const [ name, type ] = part.split( ':' ).map( ( s ) => s.trim() ), many = type.replace( /\s/g, '' ).match( /^array<(\w+),(\d+)>$/ ), one = many?.[ 1 ] ?? type, [ size, align ] = SIZES[ one ] ?? [];
		if ( size === undefined || align === undefined || many && size !== 16 ) throw new Error( `sea: ${ struct }.${ name } is of a kind that is not packed: ${ type }` );
		at = Math.ceil( at / align ) * align;
		const bytes = size * Number( many?.[ 2 ] ?? 1 );
		fields.set( name, { at, kind: /u(32)?$/.test( one ) ? 'u' : /i(32)?$/.test( one ) ? 'i' : 'f', count: bytes / 4 } );
		at += bytes;

	}
	return { fields, size: Math.ceil( at / 16 ) * 16 };

}

/** How the numbers of one uniform block lie. */
class Packing {

	readonly size: number;
	private readonly fields: Map<string, Field>;

	constructor( code: string, private readonly struct: string ) {

		( { fields: this.fields, size: this.size } = fieldsOf( code, struct ) );

	}

	/** Writes a block's numbers at a place of some bytes. */
	into( bytes: DataView, at: number, block: Block ): void {

		const { fields, struct } = this;
		for ( const name of Object.keys( block ) ) if ( ! fields.has( name ) ) throw new Error( `sea: ${ struct } knows no ${ name }` );
		for ( const [ name, { at: own, kind, count } ] of fields ) {

			const value = block[ name ];
			if ( value === undefined ) {

				if ( name !== 'slack' ) throw new Error( `sea: ${ struct } needs ${ name }` );
				for ( let i = 0; i < count; i ++ ) bytes.setUint32( at + own + 4 * i, 0, true );
				continue;

			}
			const numbers = typeof value === 'number' ? [ value ] : Array.from( value as ArrayLike<number | readonly number[]> ).flat();
			if ( numbers.length !== count ) throw new Error( `sea: ${ struct }.${ name } takes ${ count } numbers, not ${ numbers.length }` );
			numbers.forEach( ( n, i ) => {

				const to = at + own + 4 * i;
				if ( kind === 'f' ) bytes.setFloat32( to, n, true );
				else if ( kind === 'u' ) bytes.setUint32( to, n, true );
				else bytes.setInt32( to, n, true );

			} );

		}

	}

}

/** What a program binds: its uniform blocks, each with its struct. */
class Program {

	private readonly blocks: ReadonlyMap<string, Packing>;

	constructor( readonly code: string ) {

		this.blocks = new Map( [ ...code.matchAll( /var<uniform>\s+(\w+)\s*:\s*(\w+)\s*;/g ) ].map( ( [ , name, struct ] ) => [ name, new Packing( code, struct ) ] ) );

	}

	/** The bindings with every block of numbers put where the shader can read it. */
	bound( given: Given, put: ( packing: Packing, block: Block ) => Resource ): Bindings {

		const out: Record<string, Resource> = {};
		for ( const [ name, thing ] of Object.entries( given ) ) {

			const packing = this.blocks.get( name );
			out[ name ] = packing && ! isBuffer( thing ) ? put( packing, thing as Block ) : thing as Resource;

		}
		return out;

	}

}

const isBuffer = ( thing: Resource | Block ): boolean => 'getMappedRange' in thing || 'buffer' in thing;

export class Kernel {

	constructor( readonly name: string, readonly program: Program, readonly step: ComputeStep ) {}

}

export class Drawer {

	constructor( readonly program: Program, readonly step: RenderStep ) {}

}

/** Many pieces of work in one submit. */
export class Work {

	private readonly encoder: Encoder;
	private readonly send: () => void;
	private pass: ComputePass | null = null;
	/** someone times the passes: then each kernel has one of its own, by its own name */
	private readonly apart: boolean;

	constructor( private readonly kernels: Kernels, private readonly label: string ) {

		this.apart = !! kernels.kit.watch;
		( { encoder: this.encoder, send: this.send } = kernels.kit.encoded( label ) );
		kernels.open ++;

	}

	/** Runs a kernel over so many workgroups. */
	run( kernel: Kernel, given: Given, x: number, y = 1, z = 1 ): this {

		const bindings = kernel.program.bound( given, this.put );
		this.pass ??= this.encoder.beginComputePass( { label: this.apart ? kernel.name : this.label } );
		kernel.step.run( this.pass, bindings, Math.ceil( x ), Math.ceil( y ), Math.ceil( z ) );
		if ( this.apart ) this.shut();
		return this;

	}

	/** Runs a kernel over the tiles of a list ( tiles.wgsl ). */
	over( kernel: Kernel, given: Given, { list, groups }: Tiles ): this {

		const bindings = kernel.program.bound( { ...given, tiles: list }, this.put );
		this.pass ??= this.encoder.beginComputePass( { label: this.apart ? kernel.name : this.label } );
		kernel.step.set( this.pass, bindings );
		( this.pass as Told ).dispatchWorkgroupsIndirect( groups, 0 );
		if ( this.apart ) this.shut();
		return this;

	}

	/** Runs a kernel of 64 to a group once for each of `count` things. */
	each( kernel: Kernel, given: Given, count: number ): this {

		// (no more than 65535 groups stand side by side; the kernels number the things row by row)
		return this.run( kernel, given, Math.min( Math.ceil( count / 64 ), 65535 ), Math.ceil( count / ( 64 * 65535 ) ) );

	}

	/** Draws: the pass is open while `paint` runs. `name`: what its time is kept under. */
	draw( descriptor: object, paint: ( pass: RenderPass, set: ( drawer: Drawer, given: Given ) => void ) => void, name = this.label ): this {

		// (the numbers go first: a full buffer of them would break the pass off)
		this.shut();
		const pass = this.encoder.beginRenderPass( { label: name, ...descriptor } );
		paint( pass, ( drawer, given ) => drawer.step.set( pass, drawer.program.bound( given, this.put ) ) );
		pass.end();
		return this;

	}

	copy( from: GpuBuffer, to: GpuBuffer, { size = from.size, at = 0 } = {} ): this {

		this.shut();
		this.encoder.copyBufferToBuffer( from, 0, to, at, size );
		return this;

	}

	clear( buffer: GpuBuffer ): this {

		this.shut();
		this.encoder.clearBuffer( buffer );
		return this;

	}

	/** Anything else that is encoded between passes. */
	also( encode: ( encoder: Encoder ) => void ): this {

		this.shut();
		encode( this.encoder );
		return this;

	}

	go(): void {

		this.shut();
		this.kernels.open --;
		this.kernels.filled();
		this.send();

	}

	private shut(): void {

		this.pass?.end();
		this.pass = null;

	}

	private readonly put = ( packing: Packing, block: Block ): Resource => this.kernels.put( packing, block );

}

/** Fills a buffer from its start, in pieces: one large write goes through memory that the browser first has to find. */
export function pour( kit: Kit, buffer: GpuBuffer, data: ArrayBufferView, piece = 1 << 20 ): void {

	for ( let at = 0; at < data.byteLength; at += piece ) kit.device.queue.writeBuffer( buffer, at, data.buffer as ArrayBuffer, data.byteOffset + at, Math.min( piece, data.byteLength - at ) );

}

/** A texture with room for its smaller copies. */
export function pyramid( kit: Kit, label: string, format: string, size: readonly number[], usage: number, levels: number ): GpuTexture {

	return kit.device.createTexture( { label, format, size, usage, mipLevelCount: levels } );

}

const views = new WeakMap<GpuTexture, GpuView[]>();

/** One of a texture's smaller copies, all its layers. */
export function level( texture: GpuTexture, at: number, dimension: '2d' | '2d-array' = '2d-array' ): Resource {

	if ( ! views.has( texture ) ) views.set( texture, [] );
	const known = views.get( texture )!;
	return { texture, view: known[ at ] ??= texture.createView( { dimension, baseMipLevel: at, mipLevelCount: 1 } ) };

}

/** The room for uniform blocks: more than one submit ever holds. */
const ROOM = 1 << 22, APART = 256;

export class Kernels {

	private readonly programs = new Map<string, Program>();
	private readonly room: GpuBuffer;
	private readonly bytes = new ArrayBuffer( ROOM );
	private readonly view = new DataView( this.bytes );
	private from = 0;
	private to = 0;
	private held = 0;
	/** so many pieces of work are being encoded */
	open = 0;

	/** `more`: shaders of other folders that these may name. */
	constructor( readonly kit: Kit, private readonly more: Readonly<Record<string, string>> = {} ) {

		this.room = kit.buffer( 'sea numbers', ROOM, BUFFER.UNIFORM | BUFFER.COPY_DST );

	}

	private program( file: string, entries: readonly string[] ): Program {

		const key = `${ file }:${ entries.join() }`;
		if ( ! this.programs.has( key ) ) this.programs.set( key, new Program( shaderOf( file, entries, this.more ) ) );
		return this.programs.get( key )!;

	}

	/** `constants`: what the shader's `override`s are, where they are another than it says. */
	kernel( file: string, entry = 'main', constants: Record<string, number> = {} ): Kernel {

		const program = this.program( file, [ entry ] );
		return new Kernel( `${ file }:${ entry }`, program, this.kit.compute( `${ file }:${ entry }`, program.code, entry, constants ) );

	}

	drawer( file: string, { vertex = 'vs', fragment = 'fs', ...state }: RenderState ): Drawer {

		const program = this.program( file, fragment ? [ vertex, fragment ] : [ vertex ] );
		return new Drawer( program, this.kit.render( `${ file }:${ vertex }`, program.code, { vertex, fragment, ...state } ) );

	}

	work( label: string ): Work {

		return new Work( this, label );

	}

	/** Keeps a block's numbers until the next submit, which sends them ahead of its work. */
	put( packing: Packing, block: Block ): Resource {

		if ( this.to + packing.size > ROOM ) {

			this.flush();
			this.from = this.to = 0;

		}
		// (what earlier submits read is theirs already; only what this one still waits for must not be written over)
		this.held += APART;
		if ( this.held > ROOM ) throw new Error( 'sea: one submit holds more numbers than there is room for' );
		const at = this.to;
		packing.into( this.view, at, block );
		this.to = Math.ceil( ( at + packing.size ) / APART ) * APART;
		return { buffer: this.room, offset: at, size: packing.size };

	}

	private flush(): void {

		if ( this.to > this.from ) this.kit.device.queue.writeBuffer( this.room, this.from, this.bytes, this.from, Math.min( this.to, ROOM ) - this.from );
		this.from = this.to;

	}

	/** Writes the numbers of a submit that is about to go. */
	filled(): void {

		this.flush();
		this.held = 0;
		// ( the next one has the room from its start again: so what a kernel binds is the same in every picture )
		if ( this.open === 0 ) this.from = this.to = 0;

	}

}
