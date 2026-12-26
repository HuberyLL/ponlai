// What stands in the world: which plants and stones a view needs, drawn by the detail system as finely as it asks, and
// written down for the light as the ground is.
//
// The large ones are known from the start; those of the cells round the eye are fetched. Near the end of its reach a thing
// shrinks into the ground instead of vanishing; the large ones do not, for beyond it pictures of them stand there ( Far.ts ).
import { BUFFER, Depths, Detail, Picks, SKIN, skinOf, SKINS, STRAYS, TEXTURE, WGSL, idTarget, type Encoder, type GpuBuffer, type GpuSampler, type GpuTexture, type Hiding, type Kit, type Motion, type SkinNumbers, type Standing } from '../../render/detail/index.ts';
import type { Packed } from '../../render/detail/data.ts';
import { type Matrix, planesOf, type Vec, type View } from '../maths.ts';
import type { Read } from '../land/Tiles.ts';
import frame from '../picture/frame.wgsl?raw';
import { CELL, ENTRY, LEAST, MOST, ONE } from './format.ts';
import settle from './settle.wgsl?raw';

/** What the tool that built them tells ( tools/world/things.mjs ). */
export interface Built { side: number; sheets: number; things: { name: string; kind: string; height: number; node: number; ball: [ number, number, number, number ]; finest: number }[]; materials: { thing: string; name: string; sheet: boolean; surface: SkinNumbers }[] }

/** how far a thing is drawn whole: until it is so many pixels wide, as many as the picture has that then stands for a large one ( Far.ts ); and the least and the most of that, metres */
export const PICTURED = 104, NEAREST = 34, FARTHEST = 300;
/** how many times as coarse as for the eye a thing may be that throws a shadow */
const SHADED = 2.5;
/** how much room there is for what is picked for the eye, and for the sun's squares */
const EYE = { queue: 3e6, picks: 6e5, places: 1.6e6, late: 6e5 }, SUN = { queue: 3e6, picks: 6e5, places: 1.6e6 };

export interface Stands { thing: number; at: Vec; size: number; turn: number; /** metres */ wide: number; standing: Standing & { rows: Float32Array }; base: Float32Array }
const reachOf = ( wide: number, focal: number ): number => Math.min( FARTHEST, Math.max( NEAREST, wide * focal / PICTURED ) );
interface Cell { i: number; j: number; first: number; count: number; held: Stands[] | null; asked: boolean }

/** One of them as it lies on the disk, made ready to stand. */
function standsOf( built: Built, f: Float32Array, u: Uint32Array, o: number ): Stands {

	const thing = u[ o + 3 ] & 255, turn = ( u[ o + 3 ] >>> 8 & 255 ) / 256 * 2 * Math.PI, size = LEAST + ( u[ o + 3 ] >>> 16 & 255 ) / 255 * ( MOST - LEAST ), c = Math.cos( turn ), s = Math.sin( turn );
	// ( turned about its height, then stood as the ground faces )
	const nx = ( u[ o + 4 ] & 255 ) / 127.5 - 1, nz = ( u[ o + 4 ] >>> 8 & 255 ) / 127.5 - 1, level = Math.hypot( nx, nz ) < 0.02, ny = Math.sqrt( Math.max( 0.05, 1 - nx * nx - nz * nz ) ), k = 1 / ( 1 + ny );
	const lean = level ? [ [ 1, 0, 0 ], [ 0, 1, 0 ], [ 0, 0, 1 ] ] : [ [ 1 - nx * nx * k, nx, - nx * nz * k ], [ - nx, ny, - nz ], [ - nx * nz * k, nz, 1 - nz * nz * k ] ], base = new Float32Array( 12 );
	lean.forEach( ( r, row ) => base.set( [ ( r[ 0 ] * c - r[ 2 ] * s ) * size, r[ 1 ] * size, ( r[ 0 ] * s + r[ 2 ] * c ) * size, f[ o + row ] ], row * 4 ) );
	return { thing, at: [ f[ o ], f[ o + 1 ], f[ o + 2 ] ], size, turn, wide: built.things[ thing ].ball[ 3 ] * size * 2, base, standing: { root: thing, rows: base.slice() } };

}

export class Things {

	readonly detail: Detail;
	readonly built: Built;
	readonly sheets: GpuTexture;
	readonly skins: GpuBuffer;
	readonly wind: GpuBuffer;
	/** all of the large ones, from the start */
	readonly large: Stands[] = [];
	private readonly kit: Kit;
	private readonly read: Read;
	private readonly half: number;
	private readonly motion: Motion;
	private readonly cells: Cell[][] = [ [], [], [] ];
	private readonly byPlace = new Map<string, Stands[]>();
	private readonly eyes: Picks;
	private readonly suns: Picks;
	readonly weave: GpuSampler;
	private readonly looks = new Map<string, GpuBuffer>();
	private target: { ids: GpuTexture; depths: Depths; width: number; height: number } | null = null;
	private hiding: Hiding | null = null;
	private near: Stands[] = [];
	private busy = 0;

	constructor( kit: Kit, size: number, built: Built, packed: Omit<Packed, 'roots' | 'materials'>, pictures: ArrayBuffer, list: Uint32Array, large: ArrayBuffer, read: Read ) {

		this.kit = kit;
		this.built = built;
		this.read = read;
		this.half = size / 2;
		this.wind = kit.buffer( 'wind', 16, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.motion = { code: WGSL.wind, bindings: { wind: this.wind }, strays: 0 };
		this.detail = new Detail( kit, { ...packed, roots: built.things.map( ( t ) => ( { ...t } ) ), materials: built.materials.map( ( m ) => ( { ...m } ) ) }, this.motion );
		this.weave = kit.sampler( 'weave', true, 'repeat', 'repeat', 8 );
		const levels = Math.log2( built.side ) + 1;
		this.sheets = kit.texture( 'pictures', 'rgba8unorm', [ built.side, built.side, Math.max( 2, built.sheets ) ], TEXTURE.SAMPLED | TEXTURE.COPY_DST, '2d', levels );
		for ( let layer = 0, at = 0; layer < built.sheets; layer ++ ) for ( let level = 0; level < levels; level ++ ) {

			const side = built.side >> level;
			kit.device.queue.writeTexture( { texture: this.sheets, mipLevel: level, origin: [ 0, 0, layer ] }, new Uint8Array( pictures, at, side * side * 4 ), { bytesPerRow: side * 4, rowsPerImage: side }, [ side, side, 1 ] );
			at += side * side * 4;

		}
		if ( built.materials.length > SKINS ) throw new RangeError( `world: ${ built.materials.length } surfaces, ${ SKINS } at most` );
		const skins = new Float32Array( SKINS * SKIN );
		built.materials.forEach( ( m, k ) => skins.set( skinOf( m.surface, k ), k * SKIN ) );
		this.skins = kit.uniform( 'skins', skins );
		this.eyes = new Picks( kit, 'eye', EYE );
		this.suns = new Picks( kit, 'suns', SUN );
		for ( let k = 0; k < list.length; k += ENTRY ) this.cells[ list[ k + 2 ] ].push( { i: list[ k ], j: list[ k + 1 ], first: list[ k + 3 ], count: list[ k + 4 ], held: null, asked: false } );
		const f = new Float32Array( large ), u = new Uint32Array( large );
		for ( let o = 0; o < u.length; o += ONE ) {

			const s = standsOf( built, f, u, o ), key = `${ Math.floor( ( s.at[ 0 ] + this.half ) / CELL ) } ${ Math.floor( ( s.at[ 2 ] + this.half ) / CELL ) }`;
			this.large.push( s );
			if ( ! this.byPlace.has( key ) ) this.byPlace.set( key, [] );
			this.byPlace.get( key )!.push( s );

		}

	}

	/** how many cells are still on their way */
	get missing(): number {

		return this.busy + this.waits + this.arrived.length;

	}

	private waits = 0;
	private readonly arrived: { cell: Cell; bytes: ArrayBuffer }[] = [];

	/** Finds what stands near enough to be drawn whole, and fetches what it does not know yet. */
	gather( eye: Vec, focal: number ): void {

		const near: Stands[] = [], { half } = this;
		const take = ( some: readonly Stands[], shrinks: boolean ): void => {

			for ( const s of some ) {

				const d = Math.hypot( s.at[ 0 ] - eye[ 0 ], s.at[ 1 ] - eye[ 1 ], s.at[ 2 ] - eye[ 2 ] );
				const reach = reachOf( s.wide, focal );
				if ( d >= reach ) continue;
				const k = shrinks ? Math.min( 1, ( reach - d ) / ( 0.22 * reach ) ) : 1, { rows } = s.standing;
				for ( let i = 0; i < 12; i ++ ) rows[ i ] = i % 4 === 3 ? s.base[ i ] : s.base[ i ] * k;
				near.push( s );

			}

		};
		const N = Math.ceil( FARTHEST / CELL ), ci = Math.floor( ( eye[ 0 ] + half ) / CELL ), cj = Math.floor( ( eye[ 2 ] + half ) / CELL );
		for ( let j = cj - N; j <= cj + N; j ++ ) for ( let i = ci - N; i <= ci + N; i ++ ) { const some = this.byPlace.get( `${ i } ${ j }` ); if ( some ) take( some, false ); }
		this.waits = 0;
		// ( two cells in one picture and no more, that none takes longer than the others )
		for ( const { cell, bytes } of this.arrived.splice( 0, 2 ) ) {

			const f = new Float32Array( bytes ), u = new Uint32Array( bytes );
			cell.held = Array.from( { length: cell.count }, ( _, k ) => standsOf( this.built, f, u, k * ONE ) );

		}
		for ( const [ crowd, far ] of [ [ 1, 180 ], [ 2, 80 ] ] as const ) for ( const cell of this.cells[ crowd ] ) {

			const x = cell.i * CELL - half, z = cell.j * CELL - half, d = Math.hypot( Math.max( x - eye[ 0 ], 0, eye[ 0 ] - x - CELL ), Math.max( z - eye[ 2 ], 0, eye[ 2 ] - z - CELL ) );
			if ( d > far + 40 ) { if ( cell.held && d > far + 120 ) { cell.held = null; cell.asked = false; } continue; }
			if ( cell.held ) { if ( d < far ) take( cell.held, true ); continue; }
			if ( cell.asked ) continue;
			if ( this.busy >= 12 ) { this.waits ++; continue; }
			cell.asked = true;
			this.busy ++;
			void this.read( cell.first * ONE * 4, cell.count * ONE * 4 ).then( ( bytes ) => { this.arrived.push( { cell, bytes } ); }, () => { cell.asked = false; } ).finally( () => this.busy -- );

		}
		this.near = near;

	}

	/** how many are drawn whole */
	get count(): number {

		return this.near.length;

	}

	blow( toward: readonly [ number, number ], strength: number, time: number ): void {

		this.motion.strays = STRAYS * strength;
		this.kit.device.queue.writeBuffer( this.wind, 0, Float32Array.of( ...toward, strength, time ) );

	}

	private look( name: string, matrix: Matrix, eye: readonly number[], begins: readonly number[] ): GpuBuffer {

		const { device } = this.kit, buffer = this.looks.get( name ) ?? this.kit.buffer( name, 96, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.looks.set( name, buffer );
		device.queue.writeBuffer( buffer, 0, Float32Array.of( ...matrix, ...eye ) );
		device.queue.writeBuffer( buffer, 80, Uint32Array.of( ...begins, 0, 0 ) );
		return buffer;

	}

	/** Draws what is near into the sun's squares, over the ground that is there already. */
	shade( encoder: Encoder, squares: readonly { matrix: Matrix; texel: number; view: object; half: number }[], sun: Vec, view: View, limit: number ): void {

		if ( ! this.near.length || ! squares.length ) return;
		const reach = Math.max( ...squares.map( ( s ) => s.half ) ) * 2.2, some = this.near.filter( ( s ) => Math.hypot( s.at[ 0 ] - view.eye[ 0 ], s.at[ 2 ] - view.eye[ 2 ] ) < reach + 60 ).map( ( s ) => s.standing );
		if ( ! some.length ) return;
		this.detail.pick( encoder, this.suns, some, squares.map( ( { matrix, texel } ) => ( { planes: planesOf( matrix ), eye: view.eye, focal: view.focal, limit: limit * SHADED, flat: texel, near: view.near } ) ) );
		squares.forEach( ( { matrix, view: target }, k ) => {

			const pass = encoder.beginRenderPass( { colorAttachments: [], depthStencilAttachment: { view: target, depthLoadOp: 'load', depthStoreOp: 'store' } } );
			this.detail.draw( pass, this.suns, this.look( `sun look ${ k }`, matrix, [ ...sun, 0 ], this.suns.begins( 1, k, squares.length ) ), false, 1, k, { depthBias: - 1, depthBiasSlopeScale: - 1.5 } );
			pass.end();

		} );

	}

	/** Draws what is near over the ground: which triangle each pixel sees. */
	draw( encoder: Encoder, view: View, depth: GpuTexture, limit: number ): void {

		const { kit, detail } = this, { width, height } = depth;
		if ( this.target?.width !== width || this.target.height !== height ) {

			this.target?.ids.destroy();
			this.target?.depths.texture.destroy();
			const { ids, depth: own } = idTarget( kit, width, height );
			own.destroy();
			this.target = { ids, depths: new Depths( kit, width, height ), width, height };
			this.hiding = null;

		}
		const { ids, depths } = this.target, things = this.near.map( ( s ) => s.standing ), seen = { planes: planesOf( view.clip ), eye: view.eye, focal: view.focal, limit, near: view.near }, wide = [ 1 / view.wide, 1 / view.half ] as const;
		const drawing = ( go: 1 | 2 ): void => {

			const pass = encoder.beginRenderPass( { colorAttachments: [ { view: ids.createView(), clearValue: [ 0xffffffff, 0, 0, 0 ], loadOp: go === 1 ? 'clear' : 'load', storeOp: 'store' } ], depthStencilAttachment: { view: depth.createView(), depthLoadOp: 'load', depthStoreOp: 'store' } } );
			if ( things.length ) detail.draw( pass, this.eyes, this.look( `eye look ${ go }`, view.clip, [ ...view.eye, 1 ], this.eyes.begins( go ) ), true, go );
			pass.end();

		};
		const now: Hiding = { by: depths, matrix: view.clip, wide };
		if ( things.length ) detail.pick( encoder, this.eyes, things, [ this.hiding ? { ...seen, behind: this.hiding } : seen ], this.hiding ? 1 : 0 );
		drawing( 1 );
		if ( things.length && this.hiding ) {

			depths.take( encoder, depth );
			detail.pick( encoder, this.eyes, things, [ { ...seen, behind: now } ], 2 );
			drawing( 2 );

		}
		// ( the last picture says what to draw first in the next )
		depths.take( encoder, depth );
		this.hiding = things.length ? now : null;

	}

	/** Forgets the last picture: the eye has jumped. */
	jump(): void {

		this.hiding = null;

	}

	/** Writes down what is seen of them for the light. */
	settle( encoder: Encoder, uniform: GpuBuffer, colours: GpuTexture, facing: GpuTexture ): void {

		if ( ! this.near.length || ! this.target ) return;
		const { kit, detail, eyes } = this, pass = encoder.beginComputePass( { label: 'settle' } );
		kit.compute( 'settle', frame + WGSL.format + WGSL.wind + WGSL.ask + WGSL.spread + WGSL.paint + settle ).run( pass, { frame: uniform, blocks: detail.blocks, places: eyes.places, picks: eyes.picks, corners: detail.corners, triangles: detail.triangles, ids: this.target.ids, sheets: this.sheets, weave: this.weave, skins: this.skins, wind: this.wind, colours, facing }, Math.ceil( colours.width / 8 ), Math.ceil( colours.height / 8 ) );
		pass.end();

	}

	/** What was picked last; an error where there was no room for all of it. */
	async tell(): Promise<{ things: number; blocks: number; triangles: number; sun: number }> {

		const eye = await this.eyes.count(), sun = await this.suns.count();
		return { things: this.near.length, blocks: eye.blocks, triangles: eye.triangles, sun: sun.triangles };

	}

}
