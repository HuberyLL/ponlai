// What stands in the world: which plants and stones a view needs, drawn by the detail system as finely as it asks, and
// written down for the light as the ground is.
//
// Where all of the large and the middling ones stand is known from the start: from some way off pictures of them stand there
// without end ( Far.ts ), and on the way out a plant loses one leaf after the other while its picture gains one speck after the
// other, so that none is ever seen to come, to go or to change. The small ones are fetched for the cells round the eye and drawn as
// long as they are some pixels wide; near the end of that they shrink into the ground, which from there on has their colour
// ( land/coat.wgsl ).
//
// A world that is too wide for that is sown while one goes through it ( `Sows`, Sowing.ts ): what is built there is known from the start, the plants only some
// kilometres round the eye, a patch of ground at a time, the nearest first. Past that the ground is painted as the crowns of its woods ( sown.wgsl says where ).
import { BUFFER, Depths, Detail, Heeds, Picks, PLACE, RASTER, Sizes, SKIN, skinOf, Sorted, STRAYS, TEXTURE, WGSL, idTarget, type ComputePass, type Crowd, type Encoder, type GpuBuffer, type GpuSampler, type GpuTexture, type Hiding, type Kit, type Motion, type SkinNumbers, type Bindings } from '../../render/detail/index.ts';
import type { Packed } from '../../render/detail/data.ts';
import { type Matrix, planesOf, type Vec, type View } from '../maths.ts';
import frame from '../picture/frame.wgsl?raw';
import { CELL, ENTRY, type One, one, type Ones, onesOf, ONE, TOPS } from './format.ts';
import { PATCH, type Patch, type Sown } from './Sowing.ts';
import { SownMap } from './Sown.ts';
import rained from '../rain/rained.wgsl?raw';
import own from './own.wgsl?raw';
import settle from './settle.wgsl?raw';
import { DAMP } from '../water/damp.ts';

/** What the tool that built them tells ( tools/world/things.mjs ). */
export interface Built { /** of what is written down of them ( render/detail/Pack.ts `FORM` ) */ form: number; /** how many words their corners take, where they lie in a file */ corners?: number; side: number; sheets: number; things: { name: string; kind: string; height: number; node: number; ball: [ number, number, number, number ]; finest: number; /** of what people have made: which it is, and how far it reaches to either side and to the front */ made?: string; half?: [ number, number ]; /** a stone's top ( format.ts `TOPS` ) */ tops?: (number | null)[]; /** only the light knows of it: what the eye sees there is a guest's ( plain/Solids.ts ) */ unseen?: boolean }[]; materials: { thing: string; name: string; sheet: boolean; surface: SkinNumbers }[] }

/** What has its pictures ( Far.ts ): of which kinds it is; those that are there for ever; how many more there is room for, where the others are sown, how far those have come in, and who takes them; how many pixels a picture's side has; and how far one is drawn whole: until it is `until` pixels wide, but at least and at most so far, metres. */
export interface Pictured { name: string; kinds: readonly number[]; ones: Ones; room: number; sown: SownMap; pool: { give( told: Float32Array<ArrayBuffer> ): number[] | null; take( handfuls: readonly number[] ): void } | null; side: number; until: number; nearest: number; farthest: number }
/** Who sows a world while one goes through it ( demos/open/Sower.ts ). `kinds`: which things there can be in the first crowd and in the second; `built`: what is there for ever; `hands`: how many patches may be asked for at once; `span`: how low and how high the land lies in a square, about, and the rocks that hang over it. */
export interface Sows { kinds: readonly [ readonly number[], readonly number[] ]; built: Ones; hands: number; span( x: number, z: number, side: number ): readonly [ number, number ]; sow( patch: Patch ): Promise<Sown> }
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
/** what is ready is found by blocks of so many cells each way */
const BLOCK = 16, blockOf = ( i: number, j: number ): number => Math.floor( i / BLOCK ) * 65536 + Math.floor( j / BLOCK ), NOTHING: ReadonlyMap<number, Lot[]> = new Map();
/** nearer to the eye than this leaves thin out, metres: one walks through a bush as through a gap in it */
const THINS = 1.3;
/** Where a world is sown as one goes: how far that is for trees and for bushes, metres, and how many of them there is room for. */
const SOWN = [ 4600, 1000 ] as const, ROOM = [ 2 ** 20, 2 ** 19 ] as const;
/** how near the cells are of which all is made ready of what is sown, and how far off a patch is forgotten again, past how far it is sown, metres */
const READY = [ 900, FETCHED[ 1 ] + 40, FETCHED[ 2 ] + 40 ], FORGET = [ 400, 130, 90 ];
/** how soon a patch's turn comes: a tree three times as far off as a bush is as large */
const URGENT = [ 0.35, 1, 1 ];
/** An eye that goes so far in one picture that it is through with a crowd in so many of them has no use for it. Whoever sows thinks as many pictures ahead as the second says. */
const PASSES = 40, AHEAD = 20;
/** once the eye has gone so far, metres, it is looked at anew what is wanted; and so many patches are taken in with one picture */
const ASKS = 16, TAKES = 4;
/** so much lower and higher than its coarsest map tells may be what stands on the land, metres; and of how many patches that is kept */
const LOWER = 40, HIGHER = 120, SPANS = 8192;
/** a thing that reaches farther from where it stands than this, metres, is found by whoever asks for a place it reaches to, and not by its cell alone; and the side of the squares such things are found by */
const GREAT = 45, SQUARES = 1024;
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
export interface Lot { /** which of them are stones, and what each is */ stones: Stone[]; /** the same by where they lie */ strewn: Lying<Stone>; count: number; places: Float32Array<ArrayBuffer>; words: Uint32Array; /** what each is */ which: Uint16Array; /** no part of one lies farther than this from where it stands, metres */ wides: Float32Array; widest: number; /** the largest of what a pixel's share of their widths lets each be seen from, for the crowd it is in, metres for a focal length of one, and what that may be at the most */ till: number; farthest: number; /** how high the lowest and the highest of them stand */ low: number; high: number }
interface Cell { i: number; j: number; first: number; count: number; /** how low and how high they stand, where that is known, metres */ low: number; high: number; held: Lot | null; asked: boolean; /** how much of its size it has grown to */ grown: number; /** the trunks that stand in it, as others ask for them */ trunks?: Stands[] }
/** A patch that is sown. `handfuls`: where the pictures of what stands there are ( Far.ts ). */
interface Bed extends Patch { cells: Cell[]; words: ArrayBuffer; handfuls: number[]; grown: number; gone: boolean; /** how low and how high what stands there does, metres */ low: number; high: number }
/** A lot with something in it that reaches far over its cell. */
interface Great { i: number; j: number; lot: Lot }

/** What lies in which cell, for whoever asks what may reach to a place. */
class Lying<T> {

	private readonly half: number;
	private readonly all = new Map<number, T[]>();

	constructor( size: number, private readonly cell: number ) {

		this.half = size / 2;

	}

	/** Puts one where it stands. */
	stand( x: number, z: number, one: T ): void { this.put( Math.floor( ( x + this.half ) / this.cell ), Math.floor( ( z + this.half ) / this.cell ), one ); }

	put( i: number, j: number, one: T ): void {

		const k = i * 65536 + j, here = this.all.get( k );
		if ( here ) here.push( one ); else this.all.set( k, [ one ] );

	}

	/** Takes one away from where it stands. */
	lift( x: number, z: number, one: T ): void {

		const k = Math.floor( ( x + this.half ) / this.cell ) * 65536 + Math.floor( ( z + this.half ) / this.cell ), here = this.all.get( k )!;
		if ( here.length > 1 ) here.splice( here.indexOf( one ), 1 ); else this.all.delete( k );

	}

	near( x: number, z: number, reach = WIDE ): T[] {

		const cell = ( v: number ): number => Math.floor( ( v + this.half ) / this.cell ), found: T[] = [], lastI = cell( x + reach ), lastJ = cell( z + reach );
		for ( let i = cell( x - reach ); i <= lastI; i ++ ) for ( let j = cell( z - reach ); j <= lastJ; j ++ ) { const here = this.all.get( i * 65536 + j ); if ( here ) for ( const one of here ) found.push( one ); }
		return found;

	}

}

/** One number for a patch, and the patch of a number. */
const keyOf = ( { crowd, i, j }: Patch ): number => ( crowd * 8192 + i ) * 8192 + j, patchOf = ( key: number ): Patch => ( { crowd: Math.floor( key / 8192 ** 2 ) as 0 | 1 | 2, i: Math.floor( key / 8192 ) % 8192, j: key % 8192 } );

/** Where the list of what stands in the world is read from: so many bytes from a place on. */
type Fetch = ( at: number, bytes: number ) => Promise<ArrayBuffer>;

export class Things {

	readonly detail: Detail;
	readonly built: Built;
	readonly sheets: GpuTexture;
	readonly skins: GpuBuffer;
	readonly wind: GpuBuffer;
	/** the first crowd and the second, which have their pictures */
	readonly pictured: readonly [ Pictured, Pictured ];
	/** the large ones by where they stand: all of them, or, where a world is sown, those near the eye and what is built */
	readonly trunks: Lying<Stands>;
	/** the second crowd as it lies on the disk */
	private readonly second: ArrayBuffer;
	private readonly kit: Kit;
	private readonly read: Fetch;
	private readonly half: number;
	private readonly motion: Motion;
	private readonly cells: Cell[][] = [ [], [], [] ];
	private readonly byPlace: { i: number; j: number; lot: Lot }[] = [];
	/** all lots that are ready, by their cell, and those by blocks of `BLOCK` cells each way */
	private readonly standing = new Map<number, Map<number, Lot[]>>();
	/** the lots with something in them that reaches far over the cell it stands in, and how far the farthest does */
	private readonly greats: Lying<Great>;
	private reaches = 0;
	/** how often trees have come to stand in a cell, and in all of them: for whoever keeps how high they are */
	private readonly turns = new Map<number, number>();
	planted = 0;
	/** how often what has pictures has come or gone: for whoever draws its shadow from them */
	woods = 0;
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
	private readonly sows: Sows | null;
	/** what is sown, by crowd and patch; which patches are on their way, which have come, and which are wanted, the nearest last */
	private readonly beds: Map<number, Bed>[] = [ new Map(), new Map(), new Map() ];
	private readonly asking = new Set<number>();
	private readonly come: { patch: Patch; sown: Sown }[] = [];
	private wanted: Patch[] = [];
	private readonly rising = new Set<Bed>();
	/** where the eye was with the last picture, and where when it was last looked at what is wanted */
	private was: Vec | null = null;
	private asked: Vec | null = null;
	private readonly spans = new Map<number, readonly [ number, number ]>();

	constructor( kit: Kit, size: number, built: Built, packed: Omit<Packed, 'form' | 'roots' | 'materials'>, pictures: ArrayBuffer, list: Uint32Array, crowds: readonly [ ArrayBuffer, ArrayBuffer ], read: Fetch, sows: Sows | null = null ) {

		this.kit = kit;
		this.built = built;
		this.read = read;
		this.half = size / 2;
		this.sows = sows;
		this.second = crowds[ 1 ];
		if ( sows && this.half % PATCH[ 0 ] ) throw new RangeError( `things: patches of ${ PATCH[ 0 ] } m do not meet in the middle of a world ${ size } m wide` );
		const pictured = ( k: 0 | 1 ): Pictured => {

			const ones = sows && k === 0 ? sows.built : onesOf( crowds[ k ] ), kinds = new Set<number>( sows?.kinds[ k ] );
			if ( ! sows ) for ( let n = 0; n < ones.count; n ++ ) { ones.read( n, this.own ); kinds.add( this.own.thing ); }
			return { ...PICTURES[ k ], kinds: [ ...kinds ], ones, room: sows ? ROOM[ k ] : 0, sown: new SownMap( kit, PICTURES[ k ].name, sows && kinds.size ? SOWN[ k ] : 0, PATCH[ k ], k === 1 ), pool: null };

		};
		this.pictured = [ pictured( 0 ), pictured( 1 ) ];
		this.trunks = new Lying( size, FINE );
		this.greats = new Lying( size, SQUARES );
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
		// ( where a world is sown nothing that is written down stands )
		if ( ! sows ) for ( let k = 0; k < list.length; k += ENTRY ) {

			if ( list[ k + 2 ] > 0 ) this.cells[ list[ k + 2 ] ].push( { i: list[ k ], j: list[ k + 1 ], first: list[ k + 3 ], count: list[ k + 4 ], low: - Infinity, high: Infinity, held: null, asked: false, grown: 0 } );

		}
		const { ones } = this.pictured[ 0 ], by = new Map<number, number[]>();
		for ( let k = 0; k < ones.count; k ++ ) {

			ones.read( k, this.own );
			const key = Math.floor( ( this.own.x + this.half ) / CELL ) * 65536 + Math.floor( ( this.own.z + this.half ) / CELL ), here = by.get( key );
			this.trunk( this.own );
			if ( here ) here.push( k ); else by.set( key, [ k ] );

		}
		for ( const [ key, which ] of by ) { const place = { i: Math.floor( key / 65536 ), j: key % 65536, lot: this.lotOf( { count: which.length, read: ( k, out ) => ones.read( which[ k ], out ) }, 0 ) }; this.byPlace.push( place ); this.stand( place.i, place.j, place.lot ); }

	}

	/** One of the large ones, for whoever asks where they are. */
	private trunk( { thing, x, y, z, size, turn }: One ): Stands {

		const stands: Stands = { thing, at: [ x, y, z ], size, turn, wide: this.built.things[ thing ].ball[ 3 ] * size * 2 };
		this.trunks.stand( x, z, stands );
		return stands;

	}

	private stand( i: number, j: number, lot: Lot ): void {

		const block = blockOf( i, j ), key = i * 65536 + j;
		let cells = this.standing.get( block );
		if ( ! cells ) this.standing.set( block, cells = new Map() );
		const here = cells.get( key );
		if ( here ) here.push( lot ); else cells.set( key, [ lot ] );
		if ( lot.widest <= GREAT ) return;
		this.reaches = Math.max( this.reaches, lot.widest + CELL );
		this.greats.stand( i * CELL - this.half, j * CELL - this.half, { i, j, lot } );

	}

	private fall( cell: Cell ): void {

		const block = blockOf( cell.i, cell.j ), cells = this.standing.get( block )!, key = cell.i * 65536 + cell.j, here = cells.get( key )!;
		if ( here.length > 1 ) here.splice( here.indexOf( cell.held! ), 1 ); else cells.delete( key );
		if ( ! cells.size ) this.standing.delete( block );
		if ( cell.held!.widest > GREAT ) { const x = cell.i * CELL - this.half, z = cell.j * CELL - this.half; this.greats.lift( x, z, this.greats.near( x, z, 0 ).find( ( { lot } ) => lot === cell.held )! ); }
		for ( const trunk of cell.trunks ?? [] ) this.trunks.lift( trunk.at[ 0 ], trunk.at[ 2 ], trunk );
		cell.held = null;
		cell.trunks = undefined;
		cell.asked = false;

	}

	/** Some of a crowd, made ready to stand. */
	private lotOf( { count, read }: Ones, crowd: 0 | 1 ): Lot {

		const places = new Float32Array( count * PLACE ), words = new Uint32Array( places.buffer ), wides = new Float32Array( count ), how = this.pictured[ crowd ], { own } = this;
		let till = 0, farthest = 0;
		const stones: Stone[] = [], strewn = new Lying<Stone>( 2 * this.half, FINE ), which = new Uint16Array( count );
		let widest = 0, low = Infinity, high = - Infinity;
		for ( let k = 0; k < count; k ++ ) {

			read( k, own );
			const { thing, size, nx, nz } = own, at = [ own.x, own.y, own.z ], c = Math.cos( own.turn ), s = Math.sin( own.turn ), p = k * PLACE;
			// ( turned about its height, then stood as the ground faces )
			const ny = Math.sqrt( Math.max( 0.05, 1 - nx * nx - nz * nz ) ), t = 1 / ( 1 + ny ), lean = [ 1 - nx * nx * t, nx, - nx * nz * t, - nx, ny, - nz, - nx * nz * t, nz, 1 - nz * nz * t ];
			for ( let r = 0; r < 3; r ++ ) {

				places[ p + r * 4 ] = ( lean[ r * 3 ] * c - lean[ r * 3 + 2 ] * s ) * size;
				places[ p + r * 4 + 1 ] = lean[ r * 3 + 1 ] * size;
				places[ p + r * 4 + 2 ] = ( lean[ r * 3 ] * s + lean[ r * 3 + 2 ] * c ) * size;
				places[ p + r * 4 + 3 ] = at[ r ];

			}
			words[ p + 12 ] = this.detail.nodeOf( thing );
			places[ p + 14 ] = 1;
			wides[ k ] = this.built.things[ thing ].ball[ 3 ] * size * 2;
			widest = Math.max( widest, wides[ k ] );
			const whole = wholeTill( this.built.things[ thing ], how );
			till = Math.max( till, wides[ k ] / whole.until );
			farthest = Math.max( farthest, whole.farthest );
			which[ k ] = thing;
			low = Math.min( low, own.y );
			high = Math.max( high, own.y );
			if ( this.built.things[ thing ].tops ) { const stone = { at: p, thing }; stones.push( stone ); strewn.stand( own.x, own.z, stone ); }

		}
		return { stones, strewn, count, places, words, which, wides, widest, till, farthest, low, high };

	}

	/** All that is ready of what stands in the cells between two corners, lot by lot. ( The maps of a low light ask for what may stand in its way, which is the whole world: so what is gone through is
	 * the cells where something stands, not all there are. ) And what reaches there from a cell farther off. */
	*lots( x0: number, z0: number, x1: number, z1: number ): Generator<{ lot: Lot; x: number; z: number }> {

		const { half, standing } = this, cell = ( v: number ): number => Math.min( Math.max( Math.floor( ( v + half ) / CELL ), 0 ), 2 * half / CELL - 1 ), i0 = cell( x0 ), i1 = cell( x1 ), j0 = cell( z0 ), j1 = cell( z1 );
		for ( let a = Math.floor( i0 / BLOCK ) * BLOCK; a <= i1; a += BLOCK ) for ( let b = Math.floor( j0 / BLOCK ) * BLOCK; b <= j1; b += BLOCK ) for ( const [ key, here ] of standing.get( blockOf( a, b ) ) ?? NOTHING ) {

			const j = key % 65536, i = ( key - j ) / 65536;
			if ( i < i0 || i > i1 || j < j0 || j > j1 ) continue;
			for ( const lot of here ) yield { lot, x: i * CELL - half, z: j * CELL - half };

		}
		for ( const { i, j, lot } of this.greats.near( ( x0 + x1 ) / 2, ( z0 + z1 ) / 2, Math.max( x1 - x0, z1 - z0 ) / 2 + this.reaches ) ) {

			if ( i >= i0 && i <= i1 && j >= j0 && j <= j1 ) continue;
			const x = i * CELL - half, z = j * CELL - half;
			if ( x + CELL + lot.widest > x0 && x - lot.widest < x1 && z + CELL + lot.widest > z0 && z - lot.widest < z1 ) yield { lot, x, z };

		}

	}

	/** How often trees have come to stand in a cell of `CELL` metres and those round it, by the cell of a place. */
	turnsAt( x: number, z: number ): number {

		const i = Math.floor( ( x + this.half ) / CELL ), j = Math.floor( ( z + this.half ) / CELL );
		let all = 0;
		for ( let a = i - 1; a <= i + 1; a ++ ) for ( let b = j - 1; b <= j + 1; b ++ ) all += this.turns.get( a * 65536 + b ) ?? 0;
		return all;

	}

	/** How tall one of the large ones is, metres. */
	tallOf( { thing, size }: Stands ): number { return this.built.things[ thing ].height * size; }

	/** How high the top of the highest stone is that lies here, metres, but for those that lie higher than `under`; null where none does. */
	stoneAt( x: number, z: number, under = Infinity ): number | null {

		let top: number | null = null;
		const cell = ( v: number ): number => Math.floor( ( v + this.half ) / CELL ), i1 = cell( x + WIDE ), j1 = cell( z + WIDE );
		for ( let i = cell( x - WIDE ); i <= i1; i ++ ) for ( let j = cell( z - WIDE ); j <= j1; j ++ ) for ( const lot of this.standing.get( blockOf( i, j ) )?.get( i * 65536 + j ) ?? [] ) if ( lot.stones.length ) for ( const { at, thing } of lot.strewn.near( x, z ) ) {

			const p = lot.places, dx = x - p[ at + 3 ], dz = z - p[ at + 11 ];
			if ( Math.abs( dx ) > WIDE || Math.abs( dz ) > WIDE || p[ at + 7 ] > under ) continue;
			// ( straight up from here to the plane the stone lies on, and from there to its top )
			const size = Math.hypot( p[ at + 1 ], p[ at + 5 ], p[ at + 9 ] ), up = p[ at + 5 ] / size, dy = - ( p[ at + 1 ] * dx + p[ at + 9 ] * dz ) / p[ at + 5 ], own = ( k: number ): number => ( p[ at + k ] * dx + p[ at + 4 + k ] * dy + p[ at + 8 + k ] * dz ) / size ** 2;
			const { ball, tops } = this.built.things[ thing ], on = ( v: number ): number => Math.floor( ( v / ball[ 3 ] + 1 ) / 2 * TOPS ), u = on( own( 0 ) - ball[ 0 ] ), v = on( own( 2 ) - ball[ 2 ] ), high = u < 0 || v < 0 || u >= TOPS || v >= TOPS ? null : tops![ v * TOPS + u ];
			if ( high !== null ) top = Math.max( top ?? - Infinity, p[ at + 7 ] + dy + high * size / up );

		}
		return top;

	}

	/** whether nothing at all stands in this world, nor ever will */
	get none(): boolean { return ! this.sows && this.byPlace.length === 0 && this.cells.every( ( all ) => all.length === 0 ); }

	/** how much is still on its way: cells round the eye, and patches that are to be sown */
	get missing(): number { return this.coming + this.wanted.length + this.asking.size + this.come.length; }

	/** how many of the cells round the eye are */
	get coming(): number { return this.busy + this.waits + this.arrived.length; }

	private waits = 0;
	/** Whether all is known of what stands near enough to be drawn, as `gather` found it last. */
	whole = false;
	/** the eye has leapt, and what is there is still being fetched */
	private fresh = true;
	private readonly growing = new Set<Cell>();
	private readonly arrived: { cell: Cell; crowd: 0 | 1; ones: Ones; /** nobody has seen it from afar */ grows: boolean; bed: Bed | null }[] = [];
	private readonly own = one();

	/** Finds what stands near enough to be drawn whole, and fetches what it does not know yet. */
	gather( eye: Vec, focal: number ): void {

		const { half, from } = this;
		let fresh = ! from || from.focal !== focal || Math.hypot( from.eye[ 0 ] - eye[ 0 ], from.eye[ 1 ] - eye[ 1 ], from.eye[ 2 ] - eye[ 2 ] ) > 0.002;
		if ( this.sows ) fresh = this.sow( eye, this.sows ) || fresh;
		// ( so many of them in one picture and no more, that none takes longer than the others )
		for ( let many = 0; this.arrived.length && many < AT_ONCE; ) {

			const { cell, crowd, ones, grows, bed } = this.arrived.shift()!, all = this.fresh || ! grows;
			if ( bed?.gone ) continue;
			cell.held = this.lotOf( ones, crowd );
			this.stand( cell.i, cell.j, cell.held );
			if ( bed?.crowd === 0 ) { const key = cell.i * 65536 + cell.j; this.planted ++; this.turns.set( key, ( this.turns.get( key ) ?? 0 ) + 1 ); }
			if ( bed?.crowd === 0 ) cell.trunks = Array.from( { length: ones.count }, ( _, k ) => { ones.read( k, this.own ); return this.trunk( this.own ); } );
			// ( where the eye has only just come to nobody has seen it bare )
			cell.grown = all ? 1 : 0;
			if ( ! all ) this.growing.add( cell );
			many += cell.count;
			fresh = true;

		}
		for ( const cell of this.growing ) { cell.grown = Math.min( 1, cell.grown + 1 / GROWS ); fresh = true; if ( cell.grown === 1 ) this.growing.delete( cell ); }
		const away = ( i: number, j: number, side: number ): number => { const x = i * side - half, z = j * side - half; return Math.hypot( Math.max( x - eye[ 0 ], 0, eye[ 0 ] - x - side ), Math.max( z - eye[ 2 ], 0, eye[ 2 ] - z - side ) ); }, up = ( { low, high }: { low: number; high: number } ): number => Math.max( low - eye[ 1 ], 0, eye[ 1 ] - high );
		if ( fresh ) {

			this.near.count = 0;
			this.from = { eye: [ ...eye ], focal };
			for ( const { i, j, lot } of this.byPlace ) { const d = away( i, j, CELL ); if ( d < lot.farthest ) this.take( lot, d, eye, focal, this.pictured[ 0 ] ); }

		}
		// ( a world of solids alone hands over no second crowd: those have no pictures and are fetched )
		const known = this.second.byteLength ? 1 : 0;
		this.waits = 0;
		this.whole = this.sown( away );
		for ( const crowd of [ 0, 1, 2 ] as const ) for ( const bed of this.beds[ crowd ].values() ) {

			if ( Math.hypot( away( bed.i, bed.j, PATCH[ crowd ] ), up( bed ) ) > READY[ crowd ] + 200 ) { if ( bed.crowd < 2 ) for ( const cell of bed.cells ) if ( cell.held ) this.fall( cell ); continue; }
			for ( const cell of bed.cells ) {

				const d = Math.hypot( away( cell.i, cell.j, CELL ), up( cell ) );
				if ( cell.held ) {

					if ( d > READY[ crowd ] + 80 ) this.fall( cell );
					else if ( fresh ) this.take( cell.held, d, eye, focal, crowd < 2 ? this.pictured[ crowd as 0 | 1 ] : null, FETCHED[ 2 ], bed.grown );
					continue;

				}
				if ( d > READY[ crowd ] ) continue;
				if ( d < ( FETCHED[ crowd ] || READY[ 0 ] ) ) this.whole = false;
				if ( cell.asked ) continue;
				cell.asked = true;
				this.arrived.push( { cell, crowd: crowd === 0 ? 0 : 1, ones: onesOf( bed.words, cell.first, cell.count ), grows: false, bed } );

			}

		}
		for ( const crowd of [ 1, 2 ] ) for ( const cell of this.cells[ crowd ] ) {

			const d = away( cell.i, cell.j, CELL ), far = FETCHED[ crowd ];
			if ( d > far + 40 ) { if ( cell.held && d > far + 120 ) this.fall( cell ); continue; }
			if ( cell.held ) {

				if ( fresh && d < far ) this.take( cell.held, d, eye, focal, crowd === known ? this.pictured[ 1 ] : null, far, cell.grown );
				continue;

			}
			if ( d < far ) this.whole = false;
			if ( cell.asked ) continue;
			if ( crowd === known ) {

				// ( these are all known: their pictures give way to them, whether they are there or not )
				cell.asked = true;
				this.arrived.push( { cell, crowd: 1, ones: onesOf( this.second, cell.first - this.pictured[ 0 ].ones.count, cell.count ), grows: false, bed: null } );
				continue;

			}
			if ( this.busy >= 12 ) { this.waits ++; continue; }
			cell.asked = true;
			this.busy ++;
			void this.read( cell.first * ONE * 4, cell.count * ONE * 4 ).then( ( bytes ) => { this.arrived.push( { cell, crowd: 1, ones: onesOf( bytes ), grows: true, bed: null } ); }, () => { cell.asked = false; } ).finally( () => this.busy -- );

		}
		for ( const { sown } of this.pictured ) sown.tell( eye );
		if ( ! this.missing ) this.fresh = false;

	}

	/** Whether all patches round the eye are there. */
	private sown( away: ( i: number, j: number, side: number ) => number ): boolean {

		const lacks = ( { crowd, i, j }: Patch ): boolean => away( i, j, PATCH[ crowd ] ) < ( FETCHED[ crowd ] || READY[ 0 ] );
		return ! this.wanted.some( lacks ) && ! this.come.some( ( { patch } ) => lacks( patch ) ) && ! [ ...this.asking ].some( ( key ) => lacks( patchOf( key ) ) );

	}

	/** Goes on with what is sown round the eye: takes in what has come, lets go what lies behind, and asks for what is next. Whether anything that is near has changed. */
	private sow( eye: Vec, sows: Sows ): boolean {

		const { beds, asking, come, half, was, rising, pictured } = this, step = was && ! this.fresh ? [ eye[ 0 ] - was[ 0 ], eye[ 2 ] - was[ 2 ] ] : [ 0, 0 ], pace = Math.hypot( ...step );
		const far = [ pictured[ 0 ].sown.reach, pictured[ 1 ].sown.reach, READY[ 2 ] ];
		this.was = [ ...eye ];
		// ( a tree is seen from any height; what is small only by whoever is not far over it )
		const over = ( patch: Patch ): number => { const [ low, high ] = this.spanOf( patch, sows ); return Math.max( low - eye[ 1 ], 0, eye[ 1 ] - high ); };
		const off = ( patch: Patch, x = eye[ 0 ], z = eye[ 2 ] ): number => { const { crowd, i, j } = patch, side = PATCH[ crowd ], px = i * side - half, pz = j * side - half; return Math.hypot( Math.max( px - x, 0, x - px - side ), Math.max( pz - z, 0, z - pz - side ), crowd ? over( patch ) : 0 ); };
		const lets = ( bed: Bed ): void => {

			bed.gone = true;
			beds[ bed.crowd ].delete( keyOf( bed ) );
			rising.delete( bed );
			for ( const cell of bed.cells ) if ( cell.held ) this.fall( cell );
			if ( bed.crowd < 2 ) { const how = pictured[ bed.crowd as 0 | 1 ], side = PATCH[ bed.crowd ]; how.pool?.take( bed.handfuls ); how.sown.set( bed.i - half / side, bed.j - half / side, 0 ); this.woods ++; }

		};
		let look = ! this.asked || Math.hypot( eye[ 0 ] - this.asked[ 0 ], eye[ 1 ] - this.asked[ 1 ], eye[ 2 ] - this.asked[ 2 ] ) > ASKS, changed = false;
		for ( let k = 0; come.length && ( k < TAKES || this.fresh && k < 8 * TAKES ); k ++ ) {

			const { patch, sown: { words, cells, told } } = come.shift()!, { crowd } = patch;
			if ( off( patch ) > far[ crowd ] + FORGET[ crowd ] ) { look = true; continue; }
			const handfuls = crowd < 2 ? pictured[ crowd as 0 | 1 ].pool!.give( told ) : [];
			if ( ! handfuls ) {

				// ( a wood thicker than any there was room for: it is sown less far, which nobody sees but by how near the painted ones are )
				const { sown, name } = pictured[ crowd as 0 | 1 ];
				sown.reach *= 0.85;
				console.warn( `things: no room for more ${ name }, they are sown as far as ${ sown.reach.toFixed( 0 ) } m from now on` );
				look = true;
				continue;

			}
			const places = new Float32Array( words.buffer ), all = Array.from( { length: cells.length / 4 }, ( _, n ) => {

				const [ i, j, first, count ] = cells.subarray( n * 4, n * 4 + 4 );
				let low = Infinity, high = - Infinity;
				for ( let o = first * ONE + 1; o < ( first + count ) * ONE; o += ONE ) { low = Math.min( low, places[ o ] ); high = Math.max( high, places[ o ] ); }
				return { i, j, first, count, low, high, held: null, asked: false, grown: 1 };

			} );
			const bed: Bed = { ...patch, words: words.buffer, handfuls, grown: 0, gone: false, cells: all, low: Math.min( ...all.map( ( c ) => c.low ) ), high: Math.max( ...all.map( ( c ) => c.high ) ) };
			beds[ crowd ].set( keyOf( patch ), bed );
			rising.add( bed );

		}
		for ( const bed of rising ) {

			bed.grown = this.fresh ? 1 : Math.min( 1, bed.grown + 1 / GROWS );
			if ( bed.crowd < 2 ) { const side = PATCH[ bed.crowd ]; pictured[ bed.crowd as 0 | 1 ].sown.set( bed.i - half / side, bed.j - half / side, bed.grown ); }
			if ( bed.grown === 1 ) { rising.delete( bed ); if ( bed.crowd < 2 ) this.woods ++; }
			changed = true;

		}
		if ( look ) {

			this.asked = [ ...eye ];
			for ( const all of beds ) for ( const bed of all.values() ) if ( off( bed ) > far[ bed.crowd ] + FORGET[ bed.crowd ] ) lets( bed );
			const waiting = new Set( [ ...asking, ...come.map( ( { patch } ) => keyOf( patch ) ) ] ), all: { patch: Patch; turn: number }[] = [];
			for ( const crowd of [ 0, 1, 2 ] as const ) {

				const side = PATCH[ crowd ], most = 2 * half / side - 1, on = ( v: number ): number => Math.min( most, Math.max( 0, Math.floor( ( v + half ) / side ) ) ), r = far[ crowd ], ahead = Math.min( AHEAD, 0.4 * r / Math.max( pace, 1e-3 ) );
				for ( let j = on( eye[ 2 ] - r ); j <= on( eye[ 2 ] + r ); j ++ ) for ( let i = on( eye[ 0 ] - r ); i <= on( eye[ 0 ] + r ); i ++ ) {

					const patch = { crowd, i, j }, key = keyOf( patch );
					if ( beds[ crowd ].has( key ) || waiting.has( key ) || off( patch ) >= r ) continue;
					all.push( { patch, turn: URGENT[ crowd ] * off( patch, eye[ 0 ] + step[ 0 ] * ahead, eye[ 2 ] + step[ 1 ] * ahead ) } );

				}

			}
			this.wanted = all.sort( ( a, b ) => b.turn - a.turn ).map( ( { patch } ) => patch );

		}
		// ( what the eye is past before it is there is left where it is )
		const { wanted } = this;
		for ( let k = wanted.length - 1; k >= 0 && asking.size < sows.hands; k -- ) {

			const patch = wanted[ k ], key = keyOf( patch );
			if ( pace * PASSES > far[ patch.crowd ] ) continue;
			wanted.splice( k, 1 );
			asking.add( key );
			void sows.sow( patch ).then( ( sown ) => { come.push( { patch, sown } ); }, ( error: Error ) => { console.error( `things: ${ error.message }` ); } ).finally( () => asking.delete( key ) );

		}
		return changed;

	}

	/** How low and how high something may stand in a patch, metres. */
	private spanOf( patch: Patch, sows: Sows ): readonly [ number, number ] {

		const { spans, half } = this, key = keyOf( patch );
		let span = spans.get( key );
		if ( ! span ) {

			const side = PATCH[ patch.crowd ], [ low, high ] = sows.span( patch.i * side - half, patch.j * side - half, side );
			if ( spans.size >= SPANS ) spans.clear();
			spans.set( key, span = [ low - LOWER, high + HIGHER ] );

		}
		return span;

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

	/** Adds to `near` those of a lot that are within their reach. `d`: how far off the lot begins; `how`: how those give way to their pictures; where they have none they are drawn as far as `far`. `grown`: to how much of their size they have grown, or how many of its leaves one that has pictures has. */
	private take( lot: Lot, d: number, eye: Vec, focal: number, how: Pictured | null, far = 0, grown = 1 ): void {

		if ( d >= ( how ? Math.min( lot.farthest, Math.max( how.nearest, lot.till * focal ) ) : Math.min( far, lot.widest * focal / SMALLEST ) ) ) return;
		const { near, built: { things } } = this;
		this.holds( near.count + lot.count );
		const { places: from, words: read, wides } = lot, { places: to } = near, { words } = this;
		for ( let k = 0; k < lot.count; k ++ ) {

			const p = k * PLACE, whole = how && wholeTill( things[ lot.which[ k ] ], how ), reach = whole ? Math.min( whole.farthest, Math.max( how.nearest, wides[ k ] * focal / whole.until ) ) : Math.min( far, wides[ k ] * focal / SMALLEST ), x = from[ p + 3 ] - eye[ 0 ], y = from[ p + 7 ] - eye[ 1 ], z = from[ p + 11 ] - eye[ 2 ], away = Math.sqrt( x * x + y * y + z * z );
			if ( away >= reach || things[ lot.which[ k ] ].unseen ) continue;
			const o = near.count * PLACE, gone = Math.max( 0, ( away / reach - BEGINS ) / ( 1 - BEGINS ), how ? 1 - grown : 0 ), size = how ? 1 : ( 1 - gone ) * grown;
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
