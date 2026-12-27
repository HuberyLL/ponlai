// The interface on the graphics card: the picture under it, and the pen's marks in one draw.
//
// It runs on any WebGPU device and draws over any picture: a game hands over its finished frame. The
// project builds without @webgpu/types, so the members used are typed here.
import { SHEET, type Letters } from './Letters.ts';
import { MARK, VERTEX, type Pen } from './Pen.ts';
import type { Land } from './Say.ts';
import { survey } from './Survey.ts';
import drawing from './ui.wgsl?raw';
import grounding from './ground.wgsl?raw';

interface Buffer { size: number; destroy(): void }
interface Texture { width: number; height: number; createView(): object; destroy(): void }
interface Pass { setPipeline( p: object ): void; setBindGroup( i: number, g: object ): void; setVertexBuffer( i: number, b: Buffer ): void; draw( n: number ): void; end(): void }
interface Encoder { beginRenderPass( d: object ): Pass; finish(): object }
export interface Device {
	queue: { writeBuffer( b: Buffer, at: number, data: ArrayBufferView, from?: number, size?: number ): void; writeTexture( to: object, data: ArrayBufferView, layout: object, size: number[] ): void; copyExternalImageToTexture( from: object, to: object, size: number[] ): void; submit( c: object[] ): void };
	createBuffer( d: object ): Buffer; createTexture( d: object ): Texture; createSampler( d: object ): object; createShaderModule( d: object ): object; createRenderPipeline( d: object ): { getBindGroupLayout( i: number ): object }; createBindGroup( d: object ): object; createCommandEncoder(): Encoder;
}
const USE = { copy: 2, sampled: 4, target: 16, uniform: 64, storage: 128, vertex: 32, into: 8 };
/** premultiplied, over what is there */
const OVER = { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } };
// (two shades that meet melt into one another: the greater of them would leave a crease)
const MELT = { color: { srcFactor: 'one-minus-dst', dstFactor: 'one', operation: 'add' }, alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'max' } };

export class Sheet {

	private readonly device: Device;
	private readonly steps: Record<string, { getBindGroupLayout( i: number ): object }> = {};
	private readonly frame: Buffer;
	private readonly even: object;
	private readonly letters: Texture;
	private corners: Buffer | null = null;
	private broad: Buffer | null = null;
	private marks: Buffer | null = null;
	private picture: Texture | null = null;
	/** it was made here */
	private own = false;
	private small: Texture[] = [];
	private shades: Texture | null = null;
	private size = [ 0, 0 ];
	/** the land that lies on the card now, and it: its ground, and its woods */
	private land: Land | null = null;
	private ground: Texture[] = [];

	constructor( device: Device, format: string ) {

		this.device = device;
		this.frame = device.createBuffer( { size: 80, usage: USE.uniform | USE.into } );
		this.even = device.createSampler( { magFilter: 'linear', minFilter: 'linear' } );
		this.letters = device.createTexture( { size: [ SHEET, SHEET ], format: 'rg8unorm', usage: USE.sampled | USE.copy } );
		const marks = device.createShaderModule( { code: drawing } ), ground = device.createShaderModule( { code: grounding } );
		const corner = [ { arrayStride: VERTEX * 4, attributes: [ { shaderLocation: 0, offset: 0, format: 'float32x2' }, { shaderLocation: 1, offset: 8, format: 'float32x3' }, { shaderLocation: 2, offset: 20, format: 'uint32' } ] } ];
		const step = ( name: string, module: object, vertex: string, entryPoint: string, target: object, buffers: object[] = [] ) => this.steps[ name ] = device.createRenderPipeline( { label: `ui ${ name }`, layout: 'auto', vertex: { module, entryPoint: vertex, buffers }, fragment: { module, entryPoint, targets: [ target ] } } );
		this.survey( null );
		for ( const name of [ 'small', 'across', 'down' ] ) step( name, ground, 'whole', name, { format: 'rgba16float' } );
		step( 'under', ground, 'whole', 'under', { format } );
		step( 'draw', marks, 'stand', 'draw', { format, blend: OVER }, corner );
		step( 'shade', marks, 'stand', 'shade', { format: 'r8unorm', blend: MELT }, corner );

	}

	/** A picture on the same card for everything to lie on: a game's finished frame, which stays the game's. */
	over( picture: Texture ): void {

		if ( this.own ) this.picture?.destroy();
		this.own = false;
		this.picture = picture;

	}

	/** The same of a picture that is elsewhere: it is brought onto the card. */
	lay( image: { width: number; height: number } ): void {

		if ( ! this.own || this.picture?.width !== image.width || this.picture.height !== image.height ) {

			if ( this.own ) this.picture?.destroy();
			this.own = true;
			this.picture = this.device.createTexture( { size: [ image.width, image.height ], format: 'rgba8unorm', usage: USE.sampled | USE.copy | USE.target } );

		}
		this.device.queue.copyExternalImageToTexture( { source: image }, { texture: this.picture! }, [ image.width, image.height ] );

	}

	/** Brings a land onto the card; without one, a single place of nothing. */
	private survey( land: Land | null ): void {

		for ( const t of this.ground ) t.destroy();
		const { wide, high, ground, wood } = land ? survey( land ) : { wide: 1, high: 1, ground: new Uint16Array( 4 ), wood: new Uint8Array( 1 ) };
		this.land = land;
		this.ground = ( [ [ 'rgba16float', ground, 8 ], [ 'r8unorm', wood, 1 ] ] as const ).map( ( [ format, data, bytes ] ) => {

			const t = this.device.createTexture( { size: [ wide, high ], format, usage: USE.sampled | USE.copy } );
			this.device.queue.writeTexture( { texture: t }, data, { bytesPerRow: wide * bytes }, [ wide, high ] );
			return t;

		} );

	}

	private grown( buffer: Buffer | null, bytes: number, usage: number ): Buffer {

		if ( buffer && buffer.size >= bytes ) return buffer;
		buffer?.destroy();
		return this.device.createBuffer( { size: Math.max( 65536, Math.ceil( bytes * 1.5 / 4 ) * 4 ), usage: usage | USE.into } );

	}

	/** Draws the pen's marks over the part `crop` of the picture (its corner and its size, 0..1). */
	draw( to: Texture, pen: Pen, letters: Letters, time: number, crop: readonly number[] = [ 0, 0, 1, 1 ] ): void {

		const { device, steps, even } = this, { queue } = device, w = to.width, h = to.height;
		if ( ! this.picture ) return;
		if ( this.size[ 0 ] !== w || this.size[ 1 ] !== h ) {

			for ( const t of [ ...this.small, this.shades ] ) t?.destroy();
			const make = ( n: number, format: string ) => device.createTexture( { size: [ Math.ceil( w / n ), Math.ceil( h / n ) ], format, usage: USE.sampled | USE.target } );
			// (always about as many rows: what is out of focus is as soft on a large screen as on a small one)
			const few = h / 67.5;
			this.small = [ make( few, 'rgba16float' ), make( few, 'rgba16float' ) ];
			this.shades = make( 8, 'r8unorm' );
			this.size = [ w, h ];

		}
		if ( pen.land && pen.land !== this.land ) this.survey( pen.land );
		for ( const f of letters.fresh.splice( 0 ) ) queue.writeTexture( { texture: this.letters, origin: [ f.x, f.y ] }, f.data, { bytesPerRow: f.w * 2 }, [ f.w, f.h ] );
		queue.writeBuffer( this.frame, 0, new Float32Array( [ w, h, pen.k, time, ...crop, ...pen.still, ...pen.edges, pen.beside, 0, 0, 0 ] ) );
		const n = pen.corner * VERTEX * 4, m = pen.mark * MARK * 4, s = pen.shades.count * 6 * VERTEX * 4;
		this.corners = this.grown( this.corners, n, USE.vertex );
		this.marks = this.grown( this.marks, m, USE.storage );
		this.broad = this.grown( this.broad, s, USE.vertex );
		if ( n ) queue.writeBuffer( this.corners, 0, pen.corners, 0, n / 4 );
		if ( m ) queue.writeBuffer( this.marks, 0, pen.marks, 0, m / 4 );
		if ( s ) queue.writeBuffer( this.broad, 0, pen.shades.corners, 0, s / 4 );
		const encoder = device.createCommandEncoder(), view = to.createView(), [ first, second ] = this.small.map( ( t ) => t.createView() ), shades = this.shades!.createView(), picture = this.picture.createView();
		const run = ( name: string, into: object, bound: Record<number, object>, corners: Buffer | null, count: number, load = false ) => {

			const pass = encoder.beginRenderPass( { colorAttachments: [ { view: into, loadOp: load ? 'load' : 'clear', storeOp: 'store', clearValue: [ 0, 0, 0, 0 ] } ] } );
			if ( count ) {

				pass.setPipeline( steps[ name ] );
				pass.setBindGroup( 0, device.createBindGroup( { layout: steps[ name ].getBindGroupLayout( 0 ), entries: Object.entries( bound ).map( ( [ binding, resource ] ) => ( { binding: Number( binding ), resource } ) ) } ) );
				if ( corners ) pass.setVertexBuffer( 0, corners );
				pass.draw( count );

			}
			pass.end();

		};
		const frame = { buffer: this.frame };
		run( 'small', first, { 0: frame, 1: even, 2: picture }, null, 3 );
		run( 'across', second, { 1: even, 3: first }, null, 3 );
		run( 'down', first, { 1: even, 3: second }, null, 3 );
		run( 'shade', shades, { 0: frame, 1: { buffer: this.marks } }, this.broad, pen.shades.count * 6 );
		run( 'under', view, { 0: frame, 1: even, 2: picture, 3: first, 4: shades }, null, 3 );
		run( 'draw', view, { 0: frame, 1: { buffer: this.marks }, 2: even, 3: this.letters.createView(), 4: first, 5: picture, 6: this.ground[ 0 ].createView(), 7: this.ground[ 1 ].createView() }, this.corners, pen.corner, true );
		queue.submit( [ encoder.finish() ] );

	}

}
