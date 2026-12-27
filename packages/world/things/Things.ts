// What stands in the world: which plants and stones a view needs, drawn by the detail system as finely as it asks, and
// written down for the light as the ground is.
//
// The large ones are known from the start; those of the cells round the eye are fetched. A thing is drawn for as long as it is
// some pixels wide, and near the end of that it shrinks into the ground instead of vanishing. The large ones go on without
// end: from some way off pictures of them stand there ( Far.ts ), and on the way out a tree loses one leaf after the other
// while its picture gains one pixel after the other, so that no tree is ever seen to change.
import { BUFFER, Depths, Detail, Picks, PLACE, RASTER, SKIN, skinOf, SKINS, Sorted, STRAYS, TEXTURE, WGSL, idTarget, type Crowd, type Encoder, type GpuBuffer, type GpuSampler, type GpuTexture, type Hiding, type Kit, type Motion, type SkinNumbers } from '../../render/detail/index.ts';
import type { Packed } from '../../render/detail/data.ts';
import { type Matrix, planesOf, type Vec, type View } from '../maths.ts';
import { Sizes } from '../Sizes.ts';
import type { Read } from '../land/Tiles.ts';
import frame from '../picture/frame.wgsl?raw';
import { CELL, ENTRY, LEAST, MOST, ONE, TOPS } from './format.ts';
import settle from './settle.wgsl?raw';

/** What the tool that built them tells ( tools/world/things.mjs ). */
export interface Built { side: number; sheets: number; things: { name: string; kind: string; height: number; node: number; ball: [ number, number, number, number ]; finest: number; /** a stone's top ( format.ts `TOPS` ) */ tops?: (number | null)[] }[]; materials: { thing: string; name: string; sheet: boolean; surface: SkinNumbers }[] }

/** how far a large thing is drawn whole: until it is so many pixels wide, as many as the picture has that then stands for it ( Far.ts ); the least and the most of that, metres; and from which part of it on the picture comes in */
export const PICTURED = 104, NEAREST = 34, FARTHEST = 300, BEGINS = 0.78;
/** any other is drawn until it is so many pixels wide, and no farther than its crowd is fetched, metres */
const SMALLEST = 7, FETCHED = [ 0, 280, 130 ];
/** how many times as coarse as for the eye a thing may be that throws a shadow */
const SHADED = 1;
/** no stone and no trunk reaches farther from its middle than this, metres */
const WIDE = 5;
/** nearer to the eye than this leaves thin out, metres: one walks through a bush as through a gap in it */
const THINS = 1.3;
/** how many triangles of a picture may be left for the card once they are looked at ( raster.wgsl ) */
const LEFT = 6e6;
/** how many of a crowd are made ready in one picture, or one cell of it if that has more */
const AT_ONCE = 1200;
/** the sides of the sun's squares, texels ( light/Squares.ts ), and how much deeper than it lies a surface that slants is drawn there, that it does not shade itself */
export const SUNS = 2048;
const SLOPE = 1.5;
/** how much room there is for what is picked for the eye, and for the sun's squares */
const EYE = { queue: 6e6, picks: 1.6e6, places: 2.4e6, late: 1.2e6 }, SUN = { queue: 6e6, picks: 6e6, places: 2.4e6 };
/** in how many pictures what is fetched on the way grows to its size */
const GROWS = 90;

/** One of the large ones, for whoever draws it from afar. */
export interface Stands { thing: number; at: Vec; size: number; turn: number; /** metres */ wide: number }
/** What a picture is drawn into; `own` is null where the card cannot keep what is drawn on the way. */
interface Target { ids: GpuTexture; depths: Depths; own: Sorted | null }
/** What stands in one cell, as the detail system takes it, each at its full size. */
export interface Lot { /** which of them are stones, and what each is */ stones: { at: number; thing: number }[]; count: number; places: Float32Array<ArrayBuffer>; words: Uint32Array; /** what each is */ which: Uint8Array; /** no part of one lies farther than this from where it stands, metres */ wides: Float32Array; widest: number; /** how high the lowest and the highest of them stand */ low: number; high: number }
interface Cell { i: number; j: number; first: number; count: number; held: Lot | null; asked: boolean; /** how much of its size it has grown to */ grown: number }

/** What lies in which cell, for whoever asks what may reach to a place. */
class Lying<T> {

	private readonly half: number;
	private readonly all = new Map<number, T[]>();

	constructor( size: number ) {

		this.half = size / 2;

	}

	put( i: number, j: number, one: T ): void {

		const k = i * 65536 + j, here = this.all.get( k );
		if ( here ) here.push( one ); else this.all.set( k, [ one ] );

	}

	at( i: number, j: number ): readonly T[] { return this.all.get( i * 65536 + j ) ?? []; }

	near( x: number, z: number ): T[] {

		const cell = ( v: number ): number => Math.floor( ( v + this.half ) / CELL ), found: T[] = [];
		for ( let i = cell( x - WIDE ); i <= cell( x + WIDE ); i ++ ) for ( let j = cell( z - WIDE ); j <= cell( z + WIDE ); j ++ ) found.push( ...this.all.get( i * 65536 + j ) ?? [] );
		return found;

	}

}

const turnOf = ( word: number ): number => ( word >>> 8 & 255 ) / 256 * 2 * Math.PI;
const sizeOf = ( word: number ): number => LEAST + ( word >>> 16 & 255 ) / 255 * ( MOST - LEAST );

export class Things {

	/** how many times as coarse as for the eye a thing may be that throws a shadow */
	shaded = SHADED;
	readonly detail: Detail;
	readonly built: Built;
	readonly sheets: GpuTexture;
	readonly skins: GpuBuffer;
	readonly wind: GpuBuffer;
	/** all of the large ones, from the start */
	readonly large: Stands[] = [];
	/** the same by where they stand, and the cells of the others */
	readonly trunks: Lying<Stands>;
	private readonly byCell: Lying<Cell>;
	private readonly kit: Kit;
	private readonly read: Read;
	private readonly half: number;
	private readonly motion: Motion;
	private readonly cells: Cell[][] = [ [], [], [] ];
	private readonly byPlace: { i: number; j: number; lot: Lot }[] = [];
	/** the same lots by their cell */
	private readonly standing = new Map<number, Lot[]>();
	private readonly eyes: Picks;
	private readonly suns: Picks;
	readonly weave: GpuSampler;
	private readonly looks = new Map<string, GpuBuffer>();
	private target: Target | null = null;
	/** one for each size a picture is drawn in */
	private readonly targets = new Sizes<Target>( ( { ids, depths, own } ) => { ids.destroy(); depths.texture.destroy(); own?.destroy(); } );
	private square: Sorted | null = null;
	/** whether triangles are looked at before the card has them */
	sorts = true;
	/** the last picture, for whoever asks what it hides */
	hiding: Hiding | null = null;
	/** what is near enough to be drawn whole, and where the eye was when that was found */
	private near: Crowd = { count: 0, places: new Float32Array( PLACE * 4096 ) };
	private words = new Uint32Array( this.near.places.buffer );
	private from: { eye: Vec; focal: number } | null = null;
	private busy = 0;

	constructor( kit: Kit, size: number, built: Built, packed: Omit<Packed, 'roots' | 'materials'>, pictures: ArrayBuffer, list: Uint32Array, large: ArrayBuffer, read: Read ) {

		this.kit = kit;
		this.built = built;
		this.read = read;
		this.half = size / 2;
		this.trunks = new Lying( size );
		this.byCell = new Lying( size );
		this.wind = kit.buffer( 'wind', 32, BUFFER.UNIFORM | BUFFER.COPY_DST );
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
		for ( let k = 0; k < list.length; k += ENTRY ) {

			const cell: Cell = { i: list[ k ], j: list[ k + 1 ], first: list[ k + 3 ], count: list[ k + 4 ], held: null, asked: false, grown: 0 };
			this.cells[ list[ k + 2 ] ].push( cell );
			this.byCell.put( cell.i, cell.j, cell );

		}
		const u = new Uint32Array( large ), f = new Float32Array( large ), by = new Map<string, number[]>();
		for ( let o = 0; o < u.length; o += ONE ) {

			const i = Math.floor( ( f[ o ] + this.half ) / CELL ), j = Math.floor( ( f[ o + 2 ] + this.half ) / CELL ), key = `${ i } ${ j }`, thing = u[ o + 3 ] & 255, large_ = sizeOf( u[ o + 3 ] );
			const stands: Stands = { thing, at: [ f[ o ], f[ o + 1 ], f[ o + 2 ] ], size: large_, turn: turnOf( u[ o + 3 ] ), wide: built.things[ thing ].ball[ 3 ] * large_ * 2 };
			this.large.push( stands );
			this.trunks.put( i, j, stands );
			if ( ! by.has( key ) ) by.set( key, [] );
			by.get( key )!.push( o );

		}
		for ( const [ key, at ] of by ) { const [ i, j ] = key.split( ' ' ).map( Number ); const lot = this.lotOf( f, u, at ); this.byPlace.push( { i, j, lot } ); this.standing.set( i * 65536 + j, [ lot ] ); }

	}

	/** Those of a crowd that lie at these places of it, made ready to stand. */
	private lotOf( f: Float32Array, u: Uint32Array, at: readonly number[] ): Lot {

		const places = new Float32Array( at.length * PLACE ), words = new Uint32Array( places.buffer ), wides = new Float32Array( at.length );
		const stones: Lot[ 'stones' ] = [], which = new Uint8Array( at.length );
		let widest = 0, low = Infinity, high = - Infinity;
		at.forEach( ( o, k ) => {

			const thing = u[ o + 3 ] & 255, turn = turnOf( u[ o + 3 ] ), size = sizeOf( u[ o + 3 ] ), c = Math.cos( turn ), s = Math.sin( turn ), p = k * PLACE;
			// ( turned about its height, then stood as the ground faces )
			const nx = ( u[ o + 4 ] & 255 ) / 127.5 - 1, nz = ( u[ o + 4 ] >>> 8 & 255 ) / 127.5 - 1, level = Math.hypot( nx, nz ) < 0.02, ny = Math.sqrt( Math.max( 0.05, 1 - nx * nx - nz * nz ) ), t = 1 / ( 1 + ny );
			const lean = level ? [ 1, 0, 0, 0, 1, 0, 0, 0, 1 ] : [ 1 - nx * nx * t, nx, - nx * nz * t, - nx, ny, - nz, - nx * nz * t, nz, 1 - nz * nz * t ];
			for ( let r = 0; r < 3; r ++ ) {

				places[ p + r * 4 ] = ( lean[ r * 3 ] * c - lean[ r * 3 + 2 ] * s ) * size;
				places[ p + r * 4 + 1 ] = lean[ r * 3 + 1 ] * size;
				places[ p + r * 4 + 2 ] = ( lean[ r * 3 ] * s + lean[ r * 3 + 2 ] * c ) * size;
				places[ p + r * 4 + 3 ] = f[ o + r ];

			}
			words[ p + 12 ] = this.detail.nodeOf( thing );
			places[ p + 14 ] = 1;
			wides[ k ] = this.built.things[ thing ].ball[ 3 ] * size * 2;
			widest = Math.max( widest, wides[ k ] );
			which[ k ] = thing;
			low = Math.min( low, f[ o + 1 ] );
			high = Math.max( high, f[ o + 1 ] );
			if ( this.built.things[ thing ].tops ) stones.push( { at: p, thing } );

		} );
		return { stones, count: at.length, places, words, which, wides, widest, low, high };

	}

	/** All that is known of what stands in the cells between two corners, lot by lot: the large ones of all the world, and the others that have been fetched. */
	*lots( x0: number, z0: number, x1: number, z1: number ): Generator<{ lot: Lot; x: number; z: number }> {

		const cell = ( v: number ): number => Math.min( Math.max( Math.floor( ( v + this.half ) / CELL ), 0 ), 2 * this.half / CELL - 1 );
		for ( let i = cell( x0 ), last = cell( x1 ); i <= last; i ++ ) for ( let j = cell( z0 ), end = cell( z1 ); j <= end; j ++ ) {

			const at = { x: i * CELL - this.half, z: j * CELL - this.half };
			for ( const lot of this.standing.get( i * 65536 + j ) ?? [] ) yield { lot, ...at };
			for ( const { held } of this.byCell.at( i, j ) ) if ( held ) yield { lot: held, ...at };

		}

	}

	/** How high the top of the highest stone is that lies here, metres, but for those that lie higher than `under`; null where none does. */
	stoneAt( x: number, z: number, under = Infinity ): number | null {

		let top: number | null = null;
		for ( const { held } of this.byCell.near( x, z ) ) if ( held ) for ( const { at, thing } of held.stones ) {

			const p = held.places, dx = x - p[ at + 3 ], dz = z - p[ at + 11 ];
			if ( Math.abs( dx ) > WIDE || Math.abs( dz ) > WIDE || p[ at + 7 ] > under ) continue;
			// ( straight up from here to the plane the stone lies on, and from there to its top )
			const size = Math.hypot( p[ at + 1 ], p[ at + 5 ], p[ at + 9 ] ), up = p[ at + 5 ] / size, dy = - ( p[ at + 1 ] * dx + p[ at + 9 ] * dz ) / p[ at + 5 ], own = ( k: number ): number => ( p[ at + k ] * dx + p[ at + 4 + k ] * dy + p[ at + 8 + k ] * dz ) / size ** 2;
			const { ball, tops } = this.built.things[ thing ], on = ( v: number ): number => Math.floor( ( v / ball[ 3 ] + 1 ) / 2 * TOPS ), u = on( own( 0 ) - ball[ 0 ] ), v = on( own( 2 ) - ball[ 2 ] ), high = u < 0 || v < 0 || u >= TOPS || v >= TOPS ? null : tops![ v * TOPS + u ];
			if ( high !== null ) top = Math.max( top ?? - Infinity, p[ at + 7 ] + dy + high * size / up );

		}
		return top;

	}

	/** how many cells are still on their way */
	get missing(): number {

		return this.busy + this.waits + this.arrived.length;

	}

	private waits = 0;
	/** the eye has leapt, and what is there is still being fetched */
	private fresh = true;
	private readonly growing = new Set<Cell>();
	private readonly arrived: { cell: Cell; bytes: ArrayBuffer }[] = [];

	/** Finds what stands near enough to be drawn whole, and fetches what it does not know yet. */
	gather( eye: Vec, focal: number ): void {

		const { half, from } = this;
		let fresh = ! from || from.focal !== focal || Math.hypot( from.eye[ 0 ] - eye[ 0 ], from.eye[ 1 ] - eye[ 1 ], from.eye[ 2 ] - eye[ 2 ] ) > 0.002;
		// ( so many of them in one picture and no more, that none takes longer than the others )
		for ( let many = 0; this.arrived.length && many < AT_ONCE; ) {

			const { cell, bytes } = this.arrived.shift()!;
			cell.held = this.lotOf( new Float32Array( bytes ), new Uint32Array( bytes ), Array.from( { length: cell.count }, ( _, k ) => k * ONE ) );
			// ( where the eye has only just come to nobody has seen it bare )
			cell.grown = this.fresh ? 1 : 0;
			if ( ! this.fresh ) this.growing.add( cell );
			many += cell.count;
			fresh = true;

		}
		for ( const cell of this.growing ) { cell.grown = Math.min( 1, cell.grown + 1 / GROWS ); fresh = true; if ( cell.grown === 1 ) this.growing.delete( cell ); }
		const off = ( { i, j }: { i: number; j: number } ): number => { const x = i * CELL - half, z = j * CELL - half; return Math.hypot( Math.max( x - eye[ 0 ], 0, eye[ 0 ] - x - CELL ), Math.max( z - eye[ 2 ], 0, eye[ 2 ] - z - CELL ) ); };
		if ( fresh ) {

			this.near.count = 0;
			this.from = { eye: [ ...eye ], focal };
			for ( const place of this.byPlace ) { const d = off( place ); if ( d < FARTHEST ) this.take( place.lot, d, eye, focal / PICTURED, NEAREST, FARTHEST, true ); }

		}
		this.waits = 0;
		for ( const crowd of [ 1, 2 ] ) for ( const cell of this.cells[ crowd ] ) {

			const d = off( cell ), far = FETCHED[ crowd ];
			if ( d > far + 40 ) { if ( cell.held && d > far + 120 ) { cell.held = null; cell.asked = false; } continue; }
			if ( cell.held ) { if ( fresh && d < far ) this.take( cell.held, d, eye, focal / SMALLEST, 0, far, false, cell.grown ); continue; }
			if ( cell.asked ) continue;
			if ( this.busy >= 12 ) { this.waits ++; continue; }
			cell.asked = true;
			this.busy ++;
			void this.read( cell.first * ONE * 4, cell.count * ONE * 4 ).then( ( bytes ) => { this.arrived.push( { cell, bytes } ); }, () => { cell.asked = false; } ).finally( () => this.busy -- );

		}
		if ( ! this.missing ) this.fresh = false;

	}

	/** Adds to `near` those of a lot that are within their reach: `per` metres for each metre they are wide, at least and at most so much. `d`: how far off the lot begins; `grown`: to how much of their size they have grown. */
	private take( lot: Lot, d: number, eye: Vec, per: number, least: number, most: number, pictured: boolean, grown = 1 ): void {

		if ( d >= Math.min( most, Math.max( least, lot.widest * per ) ) ) return;
		const { near } = this, need = ( near.count + lot.count ) * PLACE;
		if ( need > near.places.length ) {

			const places = new Float32Array( 2 ** Math.ceil( Math.log2( need ) ) );
			places.set( near.places.subarray( 0, near.count * PLACE ) );
			near.places = places;
			this.words = new Uint32Array( places.buffer );

		}
		const { places: from, words: read, wides } = lot, { places: to } = near, { words } = this;
		for ( let k = 0; k < lot.count; k ++ ) {

			const p = k * PLACE, reach = Math.min( most, Math.max( least, wides[ k ] * per ) ), x = from[ p + 3 ] - eye[ 0 ], y = from[ p + 7 ] - eye[ 1 ], z = from[ p + 11 ] - eye[ 2 ], far = Math.sqrt( x * x + y * y + z * z );
			if ( far >= reach ) continue;
			const o = near.count * PLACE, gone = Math.max( 0, ( far / reach - BEGINS ) / ( 1 - BEGINS ) ), size = pictured ? 1 : ( 1 - gone ) * grown;
			for ( let i = 0; i < 12; i ++ ) to[ o + i ] = i % 4 === 3 ? from[ p + i ] : from[ p + i ] * size;
			words[ o + 12 ] = read[ p + 12 ];
			to[ o + 13 ] = from[ p + 13 ];
			to[ o + 14 ] = from[ p + 14 ];
			words[ o + 15 ] = near.count | ( pictured ? Math.min( 255, Math.floor( gone * 256 ) ) << 24 : 0 );
			near.count ++;

		}

	}

	/** how many are drawn whole */
	get count(): number {

		return this.near.count;

	}

	/** The wind of a moment, seen from a place ( wind.wgsl ). */
	blow( toward: readonly [ number, number ], strength: number, time: number, eye: Readonly<Vec> = [ 0, 0, 0 ], focal = 0 ): void {

		this.motion.strays = STRAYS * strength;
		this.kit.device.queue.writeBuffer( this.wind, 0, Float32Array.of( ...toward, strength, time, ...eye, focal ) );

	}

	private look( name: string, matrix: Matrix, eye: readonly number[], begins: readonly number[], width: number, height: number, thins = 0 ): GpuBuffer {

		const { device } = this.kit, buffer = this.looks.get( name ) ?? this.kit.buffer( name, 96, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.looks.set( name, buffer );
		device.queue.writeBuffer( buffer, 0, Float32Array.of( ...matrix, ...eye ) );
		device.queue.writeBuffer( buffer, 80, Uint32Array.of( ...begins ) );
		device.queue.writeBuffer( buffer, 88, Float32Array.of( thins ) );
		device.queue.writeBuffer( buffer, 92, Uint32Array.of( width + height * 65536 ) );
		return buffer;

	}

	/** Draws what is near into the sun's squares, over the ground that is there already. */
	shade( encoder: Encoder, squares: readonly { matrix: Matrix; /** of what is to be drawn of it */ planes: Float32Array; texel: number; view: object }[], sun: Vec, view: View, limit: number ): void {

		if ( ! this.near.count || ! squares.length ) return;
		const { kit, detail, suns, sorts } = this, side = SUNS;
		detail.pick( encoder, suns, this.near, squares.map( ( { planes, texel } ) => ( { planes, eye: view.eye, focal: view.focal, limit: limit * this.shaded, flat: texel, near: view.near, sorts } ) ) );
		const own = this.square ??= new Sorted( kit, 'square', side, side, false, LEFT );
		squares.forEach( ( { matrix, view: target }, k ) => {

			const look = this.look( `sun look ${ k }`, matrix, [ ...sun, 0 ], suns.begins( 1, k, squares.length ), side, side );
			if ( sorts ) {

				own.clear( encoder, true );
				const by = encoder.beginComputePass( { label: 'sort' } );
				detail.sort( by, suns, look, own, 1, k, SLOPE );
				by.end();

			}
			const pass = encoder.beginRenderPass( { label: 'things', colorAttachments: [], depthStencilAttachment: { view: target, depthLoadOp: 'load', depthStoreOp: 'store' } } );
			detail.draw( pass, suns, look, false, 1, k, { depth: { depthBias: - 1, depthBiasSlopeScale: - SLOPE }, close: sorts } );
			if ( sorts ) detail.drawSorted( pass, suns, look, own, { depthBias: - 1, depthBiasSlopeScale: - SLOPE } );
			pass.end();

		} );

	}

	/** Draws what is near over the ground: which triangle each pixel sees. */
	draw( encoder: Encoder, view: View, depth: GpuTexture, limit: number ): void {

		const { kit, detail } = this, { width, height } = depth;
		this.target = this.targets.take( width, height, () => {

			const { ids, depth: own } = idTarget( kit, width, height );
			own.destroy();
			return { ids, depths: new Depths( kit, width, height ), own: kit.device.features.has( RASTER ) ? new Sorted( kit, 'eye', width, height, true, LEFT ) : null };

		} );
		// ( what the last picture hides holds in any size )
		const { ids, depths } = this.target, own = this.sorts ? this.target.own : null, things = this.near, seen = { planes: planesOf( view.clip ), eye: view.eye, focal: view.focal, limit, near: view.near, sorts: own !== null }, wide = [ 1 / view.wide, 1 / view.half ] as const;
		const drawing = ( go: 1 | 2 ): void => {

			const look = this.look( `eye look ${ go }`, view.clip, [ ...view.eye, 1 ], this.eyes.begins( go ), width, height, THINS );
			if ( own && things.count ) {

				own.clear( encoder, go === 1 );
				const by = encoder.beginComputePass( { label: 'sort' } );
				detail.sort( by, this.eyes, look, own, go );
				by.end();

			}
			const pass = encoder.beginRenderPass( { label: 'things', colorAttachments: [ { view: ids.createView(), clearValue: [ 0xffffffff, 0, 0, 0 ], loadOp: go === 1 ? 'clear' : 'load', storeOp: 'store' } ], depthStencilAttachment: { view: depth.createView(), depthLoadOp: 'load', depthStoreOp: 'store' } } );
			if ( things.count ) detail.draw( pass, this.eyes, look, true, go, 0, { close: own !== null } );
			if ( own && things.count ) detail.drawSorted( pass, this.eyes, look, own );
			pass.end();

		};
		const now: Hiding = { by: depths, matrix: view.clip, wide };
		if ( things.count ) detail.pick( encoder, this.eyes, things, [ this.hiding ? { ...seen, behind: this.hiding } : seen ], this.hiding ? 1 : 0 );
		drawing( 1 );
		if ( things.count && this.hiding ) {

			depths.take( encoder, depth );
			detail.pick( encoder, this.eyes, things, [ { ...seen, behind: now } ], 2 );
			drawing( 2 );

		}
		// ( the last picture says what to draw first in the next )
		depths.take( encoder, depth );
		this.hiding = things.count ? now : null;

	}

	/** Forgets the last picture: the eye has jumped. */
	jump(): void {

		this.hiding = null;
		this.from = null;
		this.fresh = true;

	}

	/** Writes down what is seen of them for the light. */
	settle( encoder: Encoder, uniform: GpuBuffer, colours: GpuTexture, facing: GpuTexture, moves: GpuTexture, rests: GpuTexture ): void {

		if ( ! this.near.count || ! this.target ) return;
		const { kit, detail, eyes } = this, pass = encoder.beginComputePass( { label: 'settle' } );
		kit.compute( 'settle', frame + WGSL.format + WGSL.wind + WGSL.ask + WGSL.spread + WGSL.paint + settle ).run( pass, { frame: uniform, blocks: detail.blocks, places: eyes.places, picks: eyes.picks, corners: detail.corners, triangles: detail.triangles, ids: this.target.ids, sheets: this.sheets, weave: this.weave, skins: this.skins, wind: this.wind, colours, facing, moves, rests }, Math.ceil( colours.width / 8 ), Math.ceil( colours.height / 8 ) );
		pass.end();

	}

	/** the lists of what is drawn, of the eye and of the sun */
	get lists(): readonly Picks[] {

		return [ this.eyes, this.suns ];

	}

	/** What was picked last; an error where there was no room for all of it. */
	async tell(): Promise<{ things: number; places: number; blocks: number; triangles: number; sun: number }> {

		const eye = await this.eyes.count(), sun = await this.suns.count();
		return { things: this.near.count, places: eye.places, blocks: eye.blocks, triangles: eye.triangles, sun: sun.triangles };

	}

}
