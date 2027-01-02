// What stands in the world: which plants and stones a view needs, drawn by the detail system as finely as it asks, and
// written down for the light as the ground is.
//
// Where all of the large and the middling ones stand is known from the start: from some way off pictures of them stand there
// without end ( Far.ts ), and on the way out a plant loses one leaf after the other while its picture gains one speck after the
// other, so that none is ever seen to come, to go or to change. The small ones are fetched for the cells round the eye and drawn as
// long as they are some pixels wide; near the end of that they shrink into the ground, which from there on has their colour
// ( land/coat.wgsl ).
import { BUFFER, Depths, Detail, Heeds, Picks, PLACE, RASTER, Sizes, SKIN, skinOf, Sorted, STRAYS, TEXTURE, WGSL, idTarget, type ComputePass, type Crowd, type Encoder, type GpuBuffer, type GpuSampler, type GpuTexture, type Hiding, type Kit, type Motion, type SkinNumbers, type Bindings } from '../../render/detail/index.ts';
import type { Packed } from '../../render/detail/data.ts';
import { type Matrix, planesOf, type Vec, type View } from '../maths.ts';
import frame from '../picture/frame.wgsl?raw';
import { CELL, ENTRY, LEAST, MOST, ONE, TOPS } from './format.ts';
import rained from '../rain/rained.wgsl?raw';
import own from './own.wgsl?raw';
import settle from './settle.wgsl?raw';
import { DAMP } from '../water/damp.ts';

/** What the tool that built them tells ( tools/world/things.mjs ). */
export interface Built { /** of what is written down of them ( render/detail/Pack.ts `FORM` ) */ form: number; side: number; sheets: number; things: { name: string; kind: string; height: number; node: number; ball: [ number, number, number, number ]; finest: number; /** of what people have made: which it is, and how far it reaches to either side and to the front */ made?: string; half?: [ number, number ]; /** a stone's top ( format.ts `TOPS` ) */ tops?: (number | null)[]; /** only the light knows of it: what the eye sees there is a guest's ( plain/Solids.ts ) */ unseen?: boolean }[]; materials: { thing: string; name: string; sheet: boolean; surface: SkinNumbers }[] }

/** What has its pictures ( Far.ts ): a crowd as it lies on the disk; how many pixels a picture's side has; and how far one is drawn whole: until it is `until` pixels wide, but at least and at most so far, metres. */
export interface Pictured { name: string; crowd: ArrayBuffer; side: number; until: number; nearest: number; farthest: number }
/** of the first crowd and of the second; from `BEGINS` of that distance on the picture comes in */
const PICTURES = [ { name: 'trees', side: 80, until: 48, nearest: 34, farthest: 800 }, { name: 'bushes', side: 48, until: 30, nearest: 20, farthest: 260 } ];
export const BEGINS = 0.78;
/** What is large and made by people, a house or a ship ( tools/world/plant.mjs puts it with the trees by its size ), is all of straight edges, which no picture taken beforehand has where they are; and there are few of them, which cost little from afar. So each is drawn itself until it is this small. */
const BUILT = { until: 22, farthest: 6000 };
/** How far one with a picture is drawn whole: until it is `until` pixels wide, and never farther than `farthest`. */
export const wholeTill = ( { made }: { made?: string }, how: Pictured ): { until: number; farthest: number } => made && how.name === 'trees' ? BUILT : how;
/** a small one is drawn until it is so many pixels wide; and how far each crowd is fetched, metres: the light asks for the middling ones farther out than the eye does */
export const FETCHED = [ 0, 280, 130 ];
const SMALLEST = 7;
/** no stone and no trunk reaches farther from its middle than this, metres */
const WIDE = 5;
/** the cells that trunks and stones are found by, metres: whoever goes about asks for those round a place many times a picture, and a wood has hundreds in a cell of the crowds' */
const FINE = 8;
/** nearer to the eye than this leaves thin out, metres: one walks through a bush as through a gap in it */
const THINS = 1.3;
/** how many triangles of a picture may be left for the card once they are looked at ( raster.wgsl ) */
const LEFT = 6e6;
/** how many of a crowd are made ready in one picture, or one cell of it if that has more */
const AT_ONCE = 1200;
/** how much room there is for what is picked for the eye: four times what the thickest wood asks for */
const EYE = { queue: 2e6, picks: 1.6e6, places: 1.2e6, late: 1.2e6 };
/** in how many pictures a small one that is fetched on the way grows to its size */
const GROWS = 90;

/** What flies or drives, a ship or a carriage: which thing it is, the three rows of its matrix, which sizes all sides alike, and those of the last picture. It stands in no cell and in none of what the light keeps ( guests/Movers.ts ). */
export interface Rider { thing: number; rows: ArrayLike<number>; was: ArrayLike<number> }
/** how many of them there may be ( settle.wgsl ) */
const RIDERS = 32;
/** One of the large ones, for whoever draws it from afar. */
export interface Stands { thing: number; at: Vec; size: number; turn: number; /** metres */ wide: number }
/** What a picture is drawn into; `own` is null where the card cannot keep what is drawn on the way. */
interface Target { ids: GpuTexture; depths: Depths; own: Sorted | null }
interface Stone { at: number; thing: number }
/** What stands in one cell, as the detail system takes it, each at its full size. */
export interface Lot { /** which of them are stones, and what each is */ stones: Stone[]; /** the same by where they lie */ strewn: Lying<Stone>; count: number; places: Float32Array<ArrayBuffer>; words: Uint32Array; /** what each is */ which: Uint8Array; /** no part of one lies farther than this from where it stands, metres */ wides: Float32Array; widest: number; /** the largest of what a pixel's share of their widths lets each be seen from, for the crowd it is in, metres for a focal length of one, and what that may be at the most */ till: number; farthest: number; /** how high the lowest and the highest of them stand */ low: number; high: number }
interface Cell { i: number; j: number; first: number; count: number; held: Lot | null; asked: boolean; /** how much of its size it has grown to */ grown: number }

/** What lies in which cell, for whoever asks what may reach to a place. */
class Lying<T> {

	private readonly half: number;
	private readonly all = new Map<number, T[]>();
	/** the cells of each row of which something is there, in their order, and how much */
	private readonly filled: ( { at: number[]; many: number[] } | undefined )[] = [];

	constructor( size: number, private readonly cell: number ) {

		this.half = size / 2;

	}

	/** Puts one where it stands. */
	stand( x: number, z: number, one: T ): void { this.put( Math.floor( ( x + this.half ) / this.cell ), Math.floor( ( z + this.half ) / this.cell ), one ); }

	put( i: number, j: number, one: T ): void {

		const k = i * 65536 + j, here = this.all.get( k );
		if ( here ) here.push( one ); else this.all.set( k, [ one ] );

	}

	at( i: number, j: number ): readonly T[] { return this.all.get( i * 65536 + j ) ?? []; }

	/** Tells that something of a cell is there now, or no more. */
	fill( i: number, j: number, more: 1 | - 1 ): void {

		const row = this.filled[ i ] ??= { at: [], many: [] };
		let k = row.at.findIndex( ( v ) => v >= j );
		if ( k < 0 ) k = row.at.length;
		if ( row.at[ k ] !== j ) { row.at.splice( k, 0, j ); row.many.splice( k, 0, 0 ); }
		row.many[ k ] += more;
		if ( row.many[ k ] === 0 ) { row.at.splice( k, 1 ); row.many.splice( k, 1 ); }

	}

	/** The cells between two corners, both with them, of which something is there: row by row, and those of a row one after another. */
	*filledIn( i0: number, j0: number, i1: number, j1: number ): Generator<[ number, number ]> {

		for ( let i = i0; i <= i1; i ++ ) for ( const j of this.filled[ i ]?.at ?? [] ) if ( j > j1 ) break; else if ( j >= j0 ) yield [ i, j ];

	}

	near( x: number, z: number, reach = WIDE ): T[] {

		const cell = ( v: number ): number => Math.floor( ( v + this.half ) / this.cell ), found: T[] = [], lastI = cell( x + reach ), lastJ = cell( z + reach );
		for ( let i = cell( x - reach ); i <= lastI; i ++ ) for ( let j = cell( z - reach ); j <= lastJ; j ++ ) { const here = this.all.get( i * 65536 + j ); if ( here ) for ( const one of here ) found.push( one ); }
		return found;

	}

}

export const turnOf = ( word: number ): number => ( word >>> 8 & 255 ) / 256 * 2 * Math.PI;
export const sizeOf = ( word: number ): number => LEAST + ( word >>> 16 & 255 ) / 255 * ( MOST - LEAST );

/** Where the list of what stands in the world is read from: so many bytes from a place on. */
type Fetch = ( at: number, bytes: number ) => Promise<ArrayBuffer>;

export class Things {

	readonly detail: Detail;
	readonly built: Built;
	readonly sheets: GpuTexture;
	readonly skins: GpuBuffer;
	readonly wind: GpuBuffer;
	/** all of the large ones, from the start */
	readonly large: Stands[] = [];
	/** the first crowd and the second, which have their pictures */
	readonly pictured: readonly [ Pictured, Pictured ];
	/** the same by where they stand, and the cells of the others */
	readonly trunks: Lying<Stands>;
	private readonly byCell: Lying<Cell>;
	private readonly kit: Kit;
	private readonly read: Fetch;
	private readonly half: number;
	private readonly motion: Motion;
	private readonly cells: Cell[][] = [ [], [], [] ];
	private readonly byPlace: { i: number; j: number; lot: Lot }[] = [];
	/** the same lots by their cell */
	private readonly standing = new Map<number, Lot[]>();
	private readonly eyes: Picks;
	readonly weave: GpuSampler;
	private readonly looks = new Map<string, GpuBuffer>();
	private readonly before: GpuBuffer;
	private target: Target | null = null;
	/** one for each size a picture is drawn in */
	private readonly targets = new Sizes<Target>( ( { ids, depths, own } ) => { ids.destroy(); depths.texture.destroy(); own?.destroy(); } );
	/** how finely each is drawn for what is seen of it; and whether that is asked */
	private readonly heeds: Heeds;
	heeding = true;
	/** whether triangles are looked at before the card has them */
	sorts = true;
	/** the last picture, for whoever asks what it hides */
	hiding: Hiding | null = null;
	/** what is near enough to be drawn whole, and where the eye was when that was found */
	private near: Crowd = { count: 0, places: new Float32Array( PLACE * 4096 ) };
	private words = new Uint32Array( this.near.places.buffer );
	private from: { eye: Vec; focal: number } | null = null;
	/** what moves by itself; it lies behind what stands in `near` */
	private riders: readonly Rider[] = [];
	private readonly rides: GpuBuffer;
	private busy = 0;

	constructor( kit: Kit, size: number, built: Built, packed: Omit<Packed, 'form' | 'roots' | 'materials'>, pictures: ArrayBuffer, list: Uint32Array, crowds: readonly [ ArrayBuffer, ArrayBuffer ], read: Fetch ) {

		this.kit = kit;
		this.built = built;
		this.read = read;
		this.half = size / 2;
		this.pictured = [ { ...PICTURES[ 0 ], crowd: crowds[ 0 ] }, { ...PICTURES[ 1 ], crowd: crowds[ 1 ] } ];
		this.trunks = new Lying( size, FINE );
		this.byCell = new Lying( size, CELL );
		this.wind = kit.buffer( 'wind', 32, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.rides = kit.buffer( 'riders', 16 + RIDERS * 96, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.before = kit.buffer( 'before', 112, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.bare = { before: kit.uniform( 'nothing before', new Float32Array( 28 ) ), farthest: kit.texture( 'no farthest', 'r32float', [ 2, 2, 2 ], TEXTURE.SAMPLED ) };
		this.motion = { code: WGSL.wind, carries: WGSL.carried, bindings: { wind: this.wind }, strays: 0 };
		this.detail = new Detail( kit, { ...packed, form: built.form, roots: built.things.map( ( t ) => ( { ...t } ) ), materials: built.materials.map( ( m ) => ( { ...m } ) ) }, this.motion );
		this.weave = kit.sampler( 'weave', true, 'repeat', 'repeat', 8 );
		const levels = Math.log2( built.side ) + 1;
		this.sheets = kit.texture( 'pictures', 'rgba8unorm', [ built.side, built.side, Math.max( 2, built.sheets ) ], TEXTURE.SAMPLED | TEXTURE.COPY_DST, '2d', levels );
		for ( let layer = 0, at = 0; layer < built.sheets; layer ++ ) for ( let level = 0; level < levels; level ++ ) {

			const side = built.side >> level;
			kit.device.queue.writeTexture( { texture: this.sheets, mipLevel: level, origin: [ 0, 0, layer ] }, new Uint8Array( pictures, at, side * side * 4 ), { bytesPerRow: side * 4, rowsPerImage: side }, [ side, side, 1 ] );
			at += side * side * 4;

		}
		const skins = new Float32Array( built.materials.length * SKIN );
		built.materials.forEach( ( m, k ) => skins.set( skinOf( m.surface, k ), k * SKIN ) );
		this.skins = kit.filled( 'skins', skins );
		this.eyes = new Picks( kit, 'eye', EYE );
		this.heeds = new Heeds( kit );
		for ( let k = 0; k < list.length; k += ENTRY ) {

			const cell: Cell = { i: list[ k ], j: list[ k + 1 ], first: list[ k + 3 ], count: list[ k + 4 ], held: null, asked: false, grown: 0 };
			this.cells[ list[ k + 2 ] ].push( cell );
			this.byCell.put( cell.i, cell.j, cell );

		}
		const u = new Uint32Array( crowds[ 0 ] ), f = new Float32Array( crowds[ 0 ] ), by = new Map<string, number[]>();
		for ( let o = 0; o < u.length; o += ONE ) {

			const i = Math.floor( ( f[ o ] + this.half ) / CELL ), j = Math.floor( ( f[ o + 2 ] + this.half ) / CELL ), key = `${ i } ${ j }`, thing = u[ o + 3 ] & 255, large_ = sizeOf( u[ o + 3 ] );
			const stands: Stands = { thing, at: [ f[ o ], f[ o + 1 ], f[ o + 2 ] ], size: large_, turn: turnOf( u[ o + 3 ] ), wide: built.things[ thing ].ball[ 3 ] * large_ * 2 };
			this.large.push( stands );
			this.trunks.stand( f[ o ], f[ o + 2 ], stands );
			if ( ! by.has( key ) ) by.set( key, [] );
			by.get( key )!.push( o );

		}
		for ( const [ key, at ] of by ) { const [ i, j ] = key.split( ' ' ).map( Number ); const lot = this.lotOf( f, u, at, 0 ); this.byPlace.push( { i, j, lot } ); this.standing.set( i * 65536 + j, [ lot ] ); this.byCell.fill( i, j, 1 ); }

	}

	/** Those of a crowd that lie at these places of it, made ready to stand. */
	private lotOf( f: Float32Array, u: Uint32Array, at: readonly number[], crowd: 0 | 1 ): Lot {

		const places = new Float32Array( at.length * PLACE ), words = new Uint32Array( places.buffer ), wides = new Float32Array( at.length ), how = this.pictured[ crowd ];
		let till = 0, farthest = 0;
		const stones: Stone[] = [], strewn = new Lying<Stone>( 2 * this.half, FINE ), which = new Uint8Array( at.length );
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
			const whole = wholeTill( this.built.things[ thing ], how );
			till = Math.max( till, wides[ k ] / whole.until );
			farthest = Math.max( farthest, whole.farthest );
			which[ k ] = thing;
			low = Math.min( low, f[ o + 1 ] );
			high = Math.max( high, f[ o + 1 ] );
			if ( this.built.things[ thing ].tops ) { const stone = { at: p, thing }; stones.push( stone ); strewn.stand( f[ o ], f[ o + 2 ], stone ); }

		} );
		return { stones, strewn, count: at.length, places, words, which, wides, widest, till, farthest, low, high };

	}

	/** All that is known of what stands in the cells between two corners, lot by lot: the large ones of all the world, and the others that have been fetched. */
	*lots( x0: number, z0: number, x1: number, z1: number ): Generator<{ lot: Lot; x: number; z: number }> {

		const cell = ( v: number ): number => Math.min( Math.max( Math.floor( ( v + this.half ) / CELL ), 0 ), 2 * this.half / CELL - 1 );
		// ( a low sun looks far over a world: most of the cells that it looks over are bare, or not known )
		for ( const [ i, j ] of this.byCell.filledIn( cell( x0 ), cell( z0 ), cell( x1 ), cell( z1 ) ) ) {

			const at = { x: i * CELL - this.half, z: j * CELL - this.half };
			for ( const lot of this.standing.get( i * 65536 + j ) ?? [] ) yield { lot, ...at };
			for ( const { held } of this.byCell.at( i, j ) ) if ( held ) yield { lot: held, ...at };

		}

	}

	/** How tall one of the large ones is, metres. */
	tallOf( { thing, size }: Stands ): number { return this.built.things[ thing ].height * size; }

	/** How high the top of the highest stone is that lies here, metres, but for those that lie higher than `under`; null where none does. */
	stoneAt( x: number, z: number, under = Infinity ): number | null {

		let top: number | null = null;
		for ( const { held } of this.byCell.near( x, z ) ) if ( held ) for ( const { at, thing } of held.strewn.near( x, z ) ) {

			const p = held.places, dx = x - p[ at + 3 ], dz = z - p[ at + 11 ];
			if ( Math.abs( dx ) > WIDE || Math.abs( dz ) > WIDE || p[ at + 7 ] > under ) continue;
			// ( straight up from here to the plane the stone lies on, and from there to its top )
			const size = Math.hypot( p[ at + 1 ], p[ at + 5 ], p[ at + 9 ] ), up = p[ at + 5 ] / size, dy = - ( p[ at + 1 ] * dx + p[ at + 9 ] * dz ) / p[ at + 5 ], own = ( k: number ): number => ( p[ at + k ] * dx + p[ at + 4 + k ] * dy + p[ at + 8 + k ] * dz ) / size ** 2;
			const { ball, tops } = this.built.things[ thing ], on = ( v: number ): number => Math.floor( ( v / ball[ 3 ] + 1 ) / 2 * TOPS ), u = on( own( 0 ) - ball[ 0 ] ), v = on( own( 2 ) - ball[ 2 ] ), high = u < 0 || v < 0 || u >= TOPS || v >= TOPS ? null : tops![ v * TOPS + u ];
			if ( high !== null ) top = Math.max( top ?? - Infinity, p[ at + 7 ] + dy + high * size / up );

		}
		return top;

	}

	/** whether nothing at all stands in this world */
	get none(): boolean { return this.large.length === 0 && this.cells.every( ( all ) => all.length === 0 ); }

	/** how many cells are still on their way */
	get missing(): number {

		return this.busy + this.waits + this.arrived.length;

	}

	private waits = 0;
	/** Whether all is known of what stands near enough to be drawn, as `gather` found it last. */
	whole = false;
	/** the eye has leapt, and what is there is still being fetched */
	private fresh = true;
	private readonly growing = new Set<Cell>();
	private readonly arrived: { cell: Cell; bytes: ArrayBuffer; /** nobody has seen it from afar */ grows: boolean }[] = [];

	/** Finds what stands near enough to be drawn whole, and fetches what it does not know yet. */
	gather( eye: Vec, focal: number ): void {

		const { half, from } = this;
		let fresh = ! from || from.focal !== focal || Math.hypot( from.eye[ 0 ] - eye[ 0 ], from.eye[ 1 ] - eye[ 1 ], from.eye[ 2 ] - eye[ 2 ] ) > 0.002;
		// ( so many of them in one picture and no more, that none takes longer than the others )
		for ( let many = 0; this.arrived.length && many < AT_ONCE; ) {

			const { cell, bytes, grows } = this.arrived.shift()!, all = this.fresh || ! grows;
			cell.held = this.lotOf( new Float32Array( bytes ), new Uint32Array( bytes ), Array.from( { length: cell.count }, ( _, k ) => k * ONE ), 1 );
			this.byCell.fill( cell.i, cell.j, 1 );
			// ( where the eye has only just come to nobody has seen it bare )
			cell.grown = all ? 1 : 0;
			if ( ! all ) this.growing.add( cell );
			many += cell.count;
			fresh = true;

		}
		for ( const cell of this.growing ) { cell.grown = Math.min( 1, cell.grown + 1 / GROWS ); fresh = true; if ( cell.grown === 1 ) this.growing.delete( cell ); }
		const off = ( { i, j }: { i: number; j: number } ): number => { const x = i * CELL - half, z = j * CELL - half; return Math.hypot( Math.max( x - eye[ 0 ], 0, eye[ 0 ] - x - CELL ), Math.max( z - eye[ 2 ], 0, eye[ 2 ] - z - CELL ) ); };
		if ( fresh ) {

			this.near.count = 0;
			this.from = { eye: [ ...eye ], focal };
			for ( const place of this.byPlace ) { const d = off( place ); if ( d < place.lot.farthest ) this.take( place.lot, d, eye, focal, this.pictured[ 0 ] ); }

		}
		// ( a world of solids alone hands over no second crowd: those have no pictures and are fetched )
		const known = this.pictured[ 1 ].crowd.byteLength ? 1 : 0;
		this.waits = 0;
		this.whole = true;
		for ( const crowd of [ 1, 2 ] ) for ( const cell of this.cells[ crowd ] ) {

			const d = off( cell ), far = FETCHED[ crowd ];
			if ( d > far + 40 ) { if ( cell.held && d > far + 120 ) { cell.held = null; cell.asked = false; this.byCell.fill( cell.i, cell.j, - 1 ); } continue; }
			if ( cell.held ) {

				if ( fresh && d < far ) this.take( cell.held, d, eye, focal, crowd === known ? this.pictured[ 1 ] : null, far, cell.grown );
				continue;

			}
			if ( d < far ) this.whole = false;
			if ( cell.asked ) continue;
			if ( crowd === known ) {

				// ( these are all known: their pictures give way to them, whether they are there or not )
				const from = cell.first * ONE * 4 - this.pictured[ 0 ].crowd.byteLength;
				cell.asked = true;
				this.arrived.push( { cell, bytes: this.pictured[ 1 ].crowd.slice( from, from + cell.count * ONE * 4 ), grows: false } );
				continue;

			}
			if ( this.busy >= 12 ) { this.waits ++; continue; }
			cell.asked = true;
			this.busy ++;
			void this.read( cell.first * ONE * 4, cell.count * ONE * 4 ).then( ( bytes ) => { this.arrived.push( { cell, bytes, grows: true } ); }, () => { cell.asked = false; } ).finally( () => this.busy -- );

		}
		if ( ! this.missing ) this.fresh = false;

	}

	/** Sees to it that so many fit into `near`. */
	private holds( count: number ): void {

		const { near } = this;
		if ( count * PLACE <= near.places.length ) return;
		const places = new Float32Array( 2 ** Math.ceil( Math.log2( count * PLACE ) ) );
		places.set( near.places.subarray( 0, near.count * PLACE ) );
		near.places = places;
		this.words = new Uint32Array( places.buffer );

	}

	/** What moves by itself, for the pictures from the next `draw` on: all that there is of it. */
	ride( riders: readonly Rider[] ): void {

		if ( riders.length > RIDERS ) throw new RangeError( `things: ${ riders.length } that move, ${ RIDERS } at most` );
		this.riders = riders;

	}

	/** All that is drawn: what is near, and what moves. */
	private drawnNow(): Crowd {

		const { near, riders, detail } = this, count = near.count + riders.length;
		this.holds( count );
		const { places } = near, { words } = this, told = new Float32Array( 4 + riders.length * 24 );
		new Uint32Array( told.buffer )[ 0 ] = near.count;
		riders.forEach( ( { thing, rows, was }, k ) => {

			const o = ( near.count + k ) * PLACE;
			places.set( rows, o );
			words[ o + 12 ] = detail.nodeOf( thing );
			places[ o + 13 ] = 0;
			places[ o + 14 ] = 1;
			words[ o + 15 ] = near.count + k;
			told.set( rows, 4 + k * 24 );
			told.set( was, 16 + k * 24 );

		} );
		this.kit.device.queue.writeBuffer( this.rides, 0, told );
		return { count, places };

	}

	/** Adds to `near` those of a lot that are within their reach. `d`: how far off the lot begins; `how`: how those give way to their pictures; where they have none they are drawn as far as `far`, and `grown`: to how much of their size they have grown. */
	private take( lot: Lot, d: number, eye: Vec, focal: number, how: Pictured | null, far = 0, grown = 1 ): void {

		if ( d >= ( how ? Math.min( lot.farthest, Math.max( how.nearest, lot.till * focal ) ) : Math.min( far, lot.widest * focal / SMALLEST ) ) ) return;
		const { near, built: { things } } = this;
		this.holds( near.count + lot.count );
		const { places: from, words: read, wides } = lot, { places: to } = near, { words } = this;
		for ( let k = 0; k < lot.count; k ++ ) {

			const p = k * PLACE, whole = how && wholeTill( things[ lot.which[ k ] ], how ), reach = whole ? Math.min( whole.farthest, Math.max( how.nearest, wides[ k ] * focal / whole.until ) ) : Math.min( far, wides[ k ] * focal / SMALLEST ), x = from[ p + 3 ] - eye[ 0 ], y = from[ p + 7 ] - eye[ 1 ], z = from[ p + 11 ] - eye[ 2 ], away = Math.sqrt( x * x + y * y + z * z );
			if ( away >= reach || things[ lot.which[ k ] ].unseen ) continue;
			const o = near.count * PLACE, gone = Math.max( 0, ( away / reach - BEGINS ) / ( 1 - BEGINS ) ), size = how ? 1 : ( 1 - gone ) * grown;
			for ( let i = 0; i < 12; i ++ ) to[ o + i ] = i % 4 === 3 ? from[ p + i ] : from[ p + i ] * size;
			words[ o + 12 ] = read[ p + 12 ];
			to[ o + 13 ] = from[ p + 13 ];
			to[ o + 14 ] = from[ p + 14 ];
			words[ o + 15 ] = near.count | ( how ? Math.min( 255, Math.floor( gone * 256 ) ) << 24 : 0 );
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

	/** Draws what is near over the ground: which triangle each pixel sees. */
	draw( encoder: Encoder, view: View, depth: GpuTexture, limit: number ): void {

		const { kit, detail } = this, { width, height } = depth;
		this.target = this.targets.take( width, height, () => {

			const { ids, depth: own } = idTarget( kit, width, height );
			own.destroy();
			return { ids, depths: new Depths( kit, width, height ), own: kit.device.features.has( RASTER ) ? new Sorted( kit, 'eye', width, height, true, LEFT ) : null };

		} );
		// ( what the last picture hides holds in any size )
		const { ids, depths } = this.target, own = this.sorts ? this.target.own : null, things = this.drawnNow(), seen = { planes: planesOf( view.clip ), eye: view.eye, focal: view.focal, limit, near: view.near, sorts: own !== null }, wide = [ 1 / view.wide, 1 / view.half ] as const;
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
		if ( things.count && this.heeding ) this.heeds.judge( encoder, detail.nodes, this.eyes, things.count, seen, this.motion.strays );
		if ( things.count ) detail.pick( encoder, this.eyes, things, [ this.hiding ? { ...seen, behind: this.hiding } : seen ], this.hiding ? 1 : 0 );
		drawing( 1 );
		if ( things.count && this.hiding ) {

			depths.take( encoder, depth );
			detail.pick( encoder, this.eyes, things, [ { ...seen, behind: now } ], 2 );
			drawing( 2 );

		}
		if ( things.count && this.heeding ) this.heeds.mark( encoder, this.eyes, ids );
		// ( the last picture says what to draw first in the next )
		depths.take( encoder, depth );
		kit.device.queue.writeBuffer( this.before, 0, Float32Array.of( ...view.clip, ...wide, width, height, view.near, 0, 0, 0 ) );
		this.hiding = things.count ? now : null;

	}

	/** What `draw` has put in the picture with the ground, for those drawn after it: which triangle each pixel sees, 0xffffffff where it is none, and from 0xffff0000 on where one of those has been drawn since: 0xfffffffe grass and far plants, the others the guests ( guests/guest.wgsl ); and what behind.wgsl reads. */
	get drawn(): { ids: GpuTexture; before: Bindings } {

		if ( ! this.target ) throw new Error( 'things: nothing has been drawn' );
		return { ids: this.target.ids, before: { before: this.before, farthest: this.target.depths.texture } };

	}

	/** The same where nothing is in the picture yet. */
	readonly bare: Bindings;

	/** Forgets the last picture: the eye has jumped. */
	jump(): void {

		this.hiding = null;
		this.from = null;
		this.fresh = true;

	}

	/** Writes down what is seen of them for the light, when all else has been drawn; `fronts`: how deep the picture is with the water before it. */
	settle( pass: ComputePass, uniform: GpuBuffer, { colours, facing, moves, rests, depth: depths, front: fronts }: Record<'colours' | 'facing' | 'moves' | 'rests' | 'depth' | 'front', GpuTexture>, water: Bindings ): void {

		if ( ! this.near.count && ! this.riders.length || ! this.target ) return;
		const { kit, detail, eyes } = this;
		kit.compute( 'settle', [ frame, WGSL.format, WGSL.wind, WGSL.ask, WGSL.spread, WGSL.paint, DAMP, rained, own, settle ] ).run( pass, { ...water, frame: uniform, blocks: detail.blocks, places: eyes.places, picks: eyes.picks, corners: detail.corners, triangles: detail.triangles, ids: this.target.ids, sheets: this.sheets, weave: this.weave, skins: this.skins, wind: this.wind, rides: this.rides, colours, facing, moves, rests, depths, fronts }, Math.ceil( colours.width / 8 ), Math.ceil( colours.height / 8 ) );

	}

	/** the lists of what is drawn */
	get lists(): readonly Picks[] {

		return [ this.eyes ];

	}

	/** What was picked last; an error where there was no room for all of it. */
	async tell(): Promise<{ things: number; places: number; blocks: number; triangles: number }> {

		const eye = await this.eyes.count();
		return { things: this.near.count, places: eye.places, blocks: eye.blocks, triangles: eye.triangles };

	}

}
