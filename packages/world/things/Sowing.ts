// What stands on a stretch of ground, worked out from the land and the rules of growth.ts alone.
//
// Nothing here knows of an eye, a clock or a graphics card, and nothing depends on what was sown before: the same stretch of the
// same land always bears the same, whoever asks for it and in whatever order, and what stands at its edge fits what stands beyond.
// A small world is sown beforehand, all of it, and kept on the disk ( tools/world/plant.mjs ); a wide one stretch by stretch,
// while one goes through it, by workers of the page ( `Lands`, Things.ts `Sows` ).
import { bytesOf, MAP, sideOf, type Tile } from '../land/format.ts';
import { RIVER_PIECE, riversNear, type Near as Bank } from '../land/rivers.ts';
import { type Lived, STAND } from '../lived/format.ts';
import { Ground, NONE } from '../lived/Ground.ts';
import { withoutAdrift } from '../lived/corners.ts';
import { near, type Near, Worked } from '../lived/Worked.ts';
import { Fields } from './fields.ts';
import { CELL, onesOf, ONE, toldOf, wordsOf } from './format.ts';
import type { GrownPlace, Sort } from './growth.ts';

const ramp = ( v: number, none: number, all: number ): number => { const t = Math.min( 1, Math.max( 0, ( v - none ) / ( all - none ) ) ); return t * t * ( 3 - 2 * t ); };
const mixed = ( h: number ): number => { h = Math.imul( h ^ h >>> 15, 2246822519 ); h = Math.imul( h ^ h >>> 13, 3266489917 ); return ( h ^ h >>> 16 ) >>> 0; };
/** a number from 0 to 1, always the same for the same three */
export const lot = ( i: number, j: number, k: number ): number => mixed( Math.imul( i, 1597334677 ) ^ Math.imul( j, 3812015801 ) ^ Math.imul( k, 668265263 ) ) / 4294967296;
/** numbers that go over into each other from one whole place to the next */
export function mess( x: number, z: number ): number {

	const i = Math.floor( x ), j = Math.floor( z ), f = x - i, g = z - j, u = f * f * ( 3 - 2 * f ), v = g * g * ( 3 - 2 * g );
	return ( lot( i, j, 9 ) * ( 1 - u ) + lot( i + 1, j, 9 ) * u ) * ( 1 - v ) + ( lot( i, j + 1, 9 ) * ( 1 - u ) + lot( i + 1, j + 1, 9 ) * u ) * v;

}
const wander = ( x: number, z: number, long: number ): number => mess( x / long, z / long ) * 0.55 + mess( x / long * 2.13 + 17.3, z / long * 2.13 ) * 0.3 + mess( x / long * 4.7 + 5.1, z / long * 4.7 ) * 0.15;

/** How the ground lies at a place: how high, how steeply it rises to the east and to the south, metres a metre, and how much of it is rock. */
export interface Lies { high: number; gx: number; gz: number; bare: number }
/** The land as whoever sows asks for it. */
export interface Soil {
	readonly sea: number;
	/** writes how the ground lies; false where there is none */
	lies( x: number, z: number, out: Lies ): boolean;
	/** how high it is there exactly, where `lies` tells it only nearly */
	exactly?( x: number, z: number ): number;
	/** how steeply it rises some metres uphill: what is steep there lets something fall */
	above( x: number, z: number, gx: number, gz: number ): number;
	/** what above.bin tells there, 0 to 1: of its four numbers the one of that place in it */
	map( x: number, z: number, which: 1 | 2 | 3 ): number;
	/** metres to the nearest bank, below 0 in the water */
	river( x: number, z: number ): number;
	/** writes how much spirit energy there is and of what; without it nobody has told */
	spirit?( x: number, z: number, out: GrownPlace ): void;
	/** writes what is way and worked ground; without it there is none */
	worked?( x: number, z: number ): Readonly<Near>;
	/** whether what people have sown on a field there has ears: only then whole plants of it stand there, and all else are blades ( lawn/ ) */
	ripe?( x: number, z: number ): boolean;
	/** whether something built stands there, or so near that nothing of this crowd grows */
	built( x: number, z: number, y: number, crowd: number ): boolean;
	/** whether something that reaches so far, metres, would hide what is to be seen */
	covers?( x: number, z: number, far: number ): boolean;
}
/** What there is to sow: which things each kind is, by their numbers, and how far each thing reaches, metres. */
export interface Seeds { kinds: Readonly<Record<string, readonly number[]>>; reach: ArrayLike<number> }

/** how far each crowd keeps from a way and from worked ground, metres */
const KEEPS = [ 1.6, 0.5, 0.05 ];
const FIFTHS = [ 0.2, 0.2, 0.2, 0.2, 0.2 ];

/** Sows a square of ground. `crowd`: that crowd alone. `put` is handed each that stands there: its crowd, x, y, z and the two numbers that say the rest ( format.ts `ONE` ). */
export function sow( x0: number, z0: number, side: number, sorts: readonly Sort[], { kinds, reach }: Seeds, soil: Soil, put: ( crowd: number, x: number, y: number, z: number, a: number, b: number ) => void, crowd: number | null = null ): void {

	const at: Lies = { high: 0, gx: 0, gz: 0, bare: 0 }, p: GrownPlace = { over: 0, up: 1, wood: 0, wet: 0, river: 99, bare: 0, scree: 0, broad: 0, close: 0, x: 0, z: 0, climate: 0.5, qi: 0, five: [ ...FIFTHS ], worked: 99, plot: null };
	sorts.forEach( ( sort, s ) => {

		if ( crowd !== null && sort.crowd !== crowd || ! sort.kinds.some( ( { kind } ) => kinds[ kind ]?.length ) ) return;
		const w = sort.apart, apart = ( w * 0.72 ) ** 2, X = ( i: number, j: number ): number => ( i + 0.08 + 0.84 * lot( i, j, s * 8 + 1 ) ) * w, Z = ( i: number, j: number ): number => ( j + 0.08 + 0.84 * lot( i, j, s * 8 + 2 ) ) * w;
		for ( let j = Math.floor( z0 / w ); j * w < z0 + side; j ++ ) for ( let i = Math.floor( x0 / w ); i * w < x0 + side; i ++ ) {

			const x = X( i, j ), z = Z( i, j );
			if ( x < x0 || z < z0 || x >= x0 + side || z >= z0 + side ) continue;
			const mine = lot( i, j, s * 8 + 3 );
			let gives = false;
			for ( let b = - 1; b <= 1 && ! gives; b ++ ) for ( let a = - 1; a <= 1; a ++ ) if ( ( a || b ) && lot( i + a, j + b, s * 8 + 3 ) > mine && ( X( i + a, j + b ) - x ) ** 2 + ( Z( i + a, j + b ) - z ) ** 2 < apart ) { gives = true; break; }
			if ( gives || ! soil.lies( x, z, at ) || at.high < soil.sea - 6 || soil.built( x, z, at.high, sort.crowd ) ) continue;
			const { gx, gz } = at, steep = Math.sqrt( gx * gx + gz * gz ), up = 1 / Math.sqrt( 1 + steep * steep );
			p.x = x; p.z = z;
			p.over = at.high - soil.sea;
			p.up = up;
			p.wood = soil.map( x, z, 1 ); p.wet = soil.map( x, z, 2 ); p.climate = soil.map( x, z, 3 );
			p.river = soil.river( x, z );
			p.bare = Math.max( ramp( up, 0.74, 0.62 ), at.bare * ramp( up, 0.93, 0.84 ) );
			// ( steep ground above it has something to let fall )
			p.scree = up > 0.7 ? ramp( soil.above( x, z, gx, gz ), 0.9, 1.7 ) * ramp( up, 0.7, 0.8 ) : 0;
			p.broad = wander( x + 900, z, 210 ); p.close = wander( x, z + 400, 26 );
			soil.spirit?.( x, z, p );
			const own = soil.worked?.( x, z );
			p.worked = own ? Math.min( own.way, own.plot ) : 99;
			p.plot = own && own.plot <= 0 && own.way > 0 ? own.plotKind : null;
			// ( ground that is only kept free of trees bears all that is low )
			const held = own !== undefined && ( own.way < KEEPS[ sort.crowd ] || own.plot < KEEPS[ sort.crowd ] && ! ( own.plotKind === 'clear' && sort.crowd === 2 ) );
			if ( ( p.plot === 'paddy' || p.plot === 'field' ) && sort.crowd === 2 && ! soil.ripe?.( x, z ) ) p.plot = null;
			let left = lot( i, j, s * 8 + 4 );
			for ( const k of sort.kinds ) {

				if ( k.tended ? p.plot === null || ! k.tended.includes( p.plot ) : held ) continue;
				const much = k.much( p );
				if ( left >= much ) { left -= much; continue; }
				// ( where nothing of its kind is built yet its place stays empty: once it is, all others stand where they stood )
				const of = kinds[ k.kind ];
				if ( ! of?.length ) break;
				const size = k.size ?? [ 0.8, 1.2 ], large = size[ 0 ] + ( size[ 1 ] - size[ 0 ] ) * lot( i, j, s * 8 + 5 ), turn = Math.floor( lot( i, j, s * 8 + 6 ) * 256 ), lean = Number( k.lies ?? 0 );
				const thing = of[ Math.floor( lot( i, j, s * 8 + 7 ) * of.length ) ];
				if ( soil.covers?.( x, z, reach[ thing ] * large ) ) break;
				const y = soil.exactly?.( x, z ) ?? at.high;
				put( sort.crowd, x, y - ( ( k.sunk ?? 0 ) + ( k.foot ?? 0 ) * Math.min( 1.2, steep * ( 1 - lean ) ) ) * large, z, ...wordsOf( thing, turn, large, Math.floor( mine * 256 ), - gx * up * lean, - gz * up * lean, p.wood ) );
				break;

			}

		}

	} );

}

/** The side of the squares in which each crowd is sown, metres: the farther out it is known, the wider. */
export const PATCH = [ 512, 128, 64 ] as const;
/** One of those: of which crowd, and which one from the land's corner on. */
export interface Patch { crowd: 0 | 1 | 2; i: number; j: number }
/** What is sown there: as on the disk, cell by cell; i, j, first and how many of each cell that has any; and the same as the card has it, where it has pictures ( format.ts `toldOf` ). */
export interface Sown { words: Uint32Array<ArrayBuffer>; cells: Uint32Array<ArrayBuffer>; told: Float32Array<ArrayBuffer> }
/** What of the maps and the rivers of a whole world is needed for one patch. */
export interface Cut { above: Uint8Array<ArrayBuffer>; i0: number; j0: number; wide: number; rivers: Float32Array<ArrayBuffer> }

/** how far round a patch is asked how the ground lies, and how far apart, metres: the land's own net is wider */
const HEM = 8, NET = 4;
/** and a tile of the ground ends so far before its side at the most: what lies there is the next one's, metres */
const PAST = 32;
/** what lies so far over the land is the top of a rock that hangs there, metres */
const HANGS = 20;
/** so near a river its bank is told of */
const BANK = 12;

/** Cuts what a patch needs out of what lies over a whole world. Sorting the rivers takes a moment, once. */
export class Cuts {

	private readonly at = new Map<number, number[]>();
	private readonly size: number;
	private readonly above: Uint8Array;
	private readonly rivers: Float32Array;

	constructor( size: number, above: Uint8Array, rivers: Float32Array ) {

		this.size = size;
		this.above = above;
		this.rivers = rivers;
		const side = PATCH[ 0 ], on = ( v: number ): number => Math.floor( ( v + size / 2 ) / side );
		for ( let o = 0; o < rivers.length; o += RIVER_PIECE ) {

			const r = BANK + Math.max( rivers[ o + 3 ], rivers[ o + 7 ] ), i1 = on( Math.max( rivers[ o ], rivers[ o + 4 ] ) + r ), j1 = on( Math.max( rivers[ o + 2 ], rivers[ o + 6 ] ) + r );
			for ( let j = on( Math.min( rivers[ o + 2 ], rivers[ o + 6 ] ) - r ); j <= j1; j ++ ) for ( let i = on( Math.min( rivers[ o ], rivers[ o + 4 ] ) - r ); i <= i1; i ++ ) {

				const key = j * 65536 + i, here = this.at.get( key );
				if ( here ) here.push( o ); else this.at.set( key, [ o ] );

			}

		}

	}

	of( { crowd, i, j }: Patch ): Cut {

		const { size, above, rivers } = this, side = PATCH[ crowd ], many = PATCH[ 0 ] / side, on = ( v: number ): number => Math.min( MAP - 1, Math.max( 0, Math.floor( v / size * MAP - 0.5 ) ) );
		const i0 = on( i * side - HEM ), j0 = on( j * side - HEM ), wide = on( ( i + 1 ) * side + HEM ) + 2 - i0, high = on( ( j + 1 ) * side + HEM ) + 2 - j0, map = new Uint8Array( wide * high * 4 );
		for ( let b = 0; b < high; b ++ ) for ( let a = 0; a < wide; a ++ ) { const from = ( Math.min( MAP - 1, j0 + b ) * MAP + Math.min( MAP - 1, i0 + a ) ) * 4; for ( let k = 0; k < 4; k ++ ) map[ ( b * wide + a ) * 4 + k ] = above[ from + k ]; }
		const x0 = i * side - size / 2 - BANK, z0 = j * side - size / 2 - BANK, x1 = x0 + side + 2 * BANK, z1 = z0 + side + 2 * BANK;
		const near = ( this.at.get( Math.floor( j / many ) * 65536 + Math.floor( i / many ) ) ?? [] ).filter( ( o ) => { const r = Math.max( rivers[ o + 3 ], rivers[ o + 7 ] ); return Math.max( rivers[ o ], rivers[ o + 4 ] ) + r > x0 && Math.min( rivers[ o ], rivers[ o + 4 ] ) - r < x1 && Math.max( rivers[ o + 2 ], rivers[ o + 6 ] ) + r > z0 && Math.min( rivers[ o + 2 ], rivers[ o + 6 ] ) - r < z1; } ), pieces = new Float32Array( near.length * RIVER_PIECE );
		near.forEach( ( o, k ) => pieces.set( rivers.subarray( o, o + RIVER_PIECE ), k * RIVER_PIECE ) );
		return { above: map, i0, j0, wide, rivers: pieces };

	}

}

/** What is known of a whole world before anything is sown in it. `half`, `high`: how far each thing reaches to its side and to its front, and how high it is, metres; `sheets`: which sheet of pictures each has in the first crowd and in the second. */
export interface Estate { size: number; sea: number; tiles: readonly Tile[]; sorts: readonly Sort[]; seeds: Seeds; sheets: readonly [ readonly number[], readonly number[] ]; /** spirit.bin */ spirit: Uint8Array | null; lived: Lived | null; /** which thing each of the kinds of `lived` is, or - 1 */ things: readonly number[]; half: readonly ( readonly [ number, number ] )[]; /** how high the land is, metres, as maps.bin has it: with it the land under a rock that hangs in the air is sown as well as the rock */ heights?: Int16Array | null }

/** how many places each way spirit.bin tells of, and how many bytes each has */
const SPIRITS = 512, SPIRIT = 6;
/** What is built keeps low growth off its walls, and what has a crown farther, metres; what stands higher over the ground than this is a bridge that trees may stand under. */
const WALLS = [ 7, 1.4, 0.5 ], UNDER = 26;

/** A whole world that is sown patch by patch. Whoever has it fetches the ground it asks for ( `lacks`, `give` ) before it is sown. */
export class Lands {

	private readonly ground: Ground;
	/** the ground of each tile that has rocks hanging in the air, without them */
	private readonly under = new Map<Tile, Ground>();
	private readonly keeps: number;
	private readonly estate: Estate;
	private readonly worked: Worked | null;
	private readonly fields: Fields | null;
	/** which of what is built reaches into each cell */
	private readonly stands = new Map<number, number[]>();
	private readonly all: Near = near();

	constructor( estate: Estate, keeps = 48 ) {

		this.estate = estate;
		this.keeps = keeps;
		const { size, tiles, lived, things, half } = estate;
		this.ground = new Ground( tiles, size, undefined, keeps );
		this.worked = lived && new Worked( lived );
		this.fields = lived && new Fields( lived );
		if ( ! lived ) return;
		const on = ( v: number ): number => Math.floor( ( v + size / 2 ) / CELL );
		for ( let k = 0; k < lived.told.stands; k ++ ) {

			const o = k * STAND, [ kind, x, , z, , large ] = lived.stands.subarray( o, o + STAND ), thing = things[ kind ];
			if ( thing < 0 ) continue;
			const r = Math.hypot( ...half[ thing ] ) * large + WALLS[ 0 ];
			for ( let j = on( z - r ); j <= on( z + r ); j ++ ) for ( let i = on( x - r ); i <= on( x + r ); i ++ ) { const key = j * 65536 + i, here = this.stands.get( key ); if ( here ) here.push( o ); else this.stands.set( key, [ o ] ); }

		}

	}

	private corner( { crowd, i, j }: Patch ): [ number, number, number ] { const side = PATCH[ crowd ]; return [ i * side - this.estate.size / 2, j * side - this.estate.size / 2, side ]; }

	/** The tiles of the ground that are still to be given before a patch can be sown. */
	lacks( patch: Patch ): Tile[] {

		const [ x, z, side ] = this.corner( patch ), edge = this.estate.size / 2 - 1, on = ( v: number ): number => Math.min( edge, Math.max( - edge, v ) ), x0 = on( x - HEM ), z0 = on( z - HEM ), x1 = on( x + side + HEM + PAST ), z1 = on( z + side + HEM + PAST );
		return this.ground.tilesIn( x0, z0, x1, z1 );

	}

	give( tile: Tile, bytes: ArrayBuffer ): void {

		if ( bytes.byteLength !== bytesOf( tile ) ) throw new Error( `sowing: a tile of ${ bytes.byteLength } bytes, not ${ bytesOf( tile ) }` );
		this.ground.give( tile, bytes );
		const { size, heights } = this.estate, { under } = this;
		if ( ! heights ) return;
		const on = ( v: number ): number => Math.min( MAP - 1, Math.max( 0, Math.floor( ( v / size + 0.5 ) * MAP ) ) ), land = withoutAdrift( tile, bytes, size, ( x, z ) => heights[ on( z ) * MAP + on( x ) ] );
		if ( land === bytes ) return;
		const own = new Ground( [ tile ], size, undefined, 1 );
		own.give( tile, land );
		under.delete( tile );
		under.set( tile, own );
		if ( under.size > this.keeps ) under.delete( under.keys().next().value! );

	}

	/** Sows one patch. */
	sow( patch: Patch, cut: Cut ): Sown {

		const { sorts, seeds, sheets } = this.estate, [ x0, z0, side ] = this.corner( patch ), cells = side / CELL, lists: number[][] = Array.from( { length: cells * cells }, () => [] ), f = new Float32Array( 1 ), bits = new Uint32Array( f.buffer ), as = ( v: number ): number => { f[ 0 ] = v; return bits[ 0 ]; };
		for ( const soil of this.soil( x0, z0, side, cut ) ) sow( x0, z0, side, sorts, seeds, soil, ( _, x, y, z, a, b ) => { lists[ Math.min( cells - 1, Math.floor( ( z - z0 ) / CELL ) ) * cells + Math.min( cells - 1, Math.floor( ( x - x0 ) / CELL ) ) ].push( as( x ), as( y ), as( z ), a, b ); }, patch.crowd );
		const many = lists.reduce( ( n, l ) => n + l.length, 0 ), words = new Uint32Array( many ), told: number[] = [];
		let at = 0;
		lists.forEach( ( list, k ) => { if ( ! list.length ) return; words.set( list, at ); told.push( patch.i * cells + k % cells, patch.j * cells + Math.floor( k / cells ), at / ONE, list.length / ONE ); at += list.length; } );
		return { words, cells: Uint32Array.from( told ), told: patch.crowd < 2 ? toldOf( onesOf( words.buffer ), sheets[ patch.crowd as 0 | 1 ], Array.from( seeds.reach, ( r ) => 2 * r ) ) : new Float32Array( 0 ) };

	}

	/** The land under one patch: how it lies is asked of a net of places first, and of the ground itself only where something does stand. Where rocks hang over it there are two: the land, and after it the rocks alone. */
	private soil( x0: number, z0: number, side: number, { above, i0, j0, wide, rivers }: Cut ): Soil[] {

		const { ground, worked, fields, stands, all, estate: { size, sea, spirit, lived, half, things } } = this, n = ( side + 2 * HEM ) / NET + 1, high = new Float32Array( n * n ), loose = new Float32Array( n * n ), fx = x0 - HEM, fz = z0 - HEM;
		ground.net( fx, fz, NET, n, high, loose );
		const hung = [ ...this.under ].filter( ( [ t ] ) => { const wide = sideOf( t.level ), x = t.i * wide - size / 2, z = t.j * wide - size / 2; return x < x0 + side + HEM && x + wide > fx && z < z0 + side + HEM && z + wide > fz; } );
		// ( the land, without what hangs over it )
		const low = hung.length ? high.slice() : high, lowLoose = hung.length ? loose.slice() : loose, one = new Float32Array( hung.length && n * n ), its = new Float32Array( hung.length && n * n );
		for ( const [ , own ] of hung ) { own.net( fx, fz, NET, n, one, its ); for ( let k = 0; k < n * n; k ++ ) if ( one[ k ] !== NONE && one[ k ] < low[ k ] ) { low[ k ] = one[ k ]; lowLoose[ k ] = its[ k ]; } }
		const under = ( x: number, z: number ): number | undefined => { let least = ground.at( x, z )?.high; for ( const [ , own ] of hung ) { const at = own.at( x, z ); if ( at && ( least === undefined || at.high < least ) ) least = at.high; } return least; };
		const on = ( high: Float32Array, x: number, z: number ): number => { const a = Math.min( n - 1.001, Math.max( 0, ( x - fx ) / NET ) ), b = Math.min( n - 1.001, Math.max( 0, ( z - fz ) / NET ) ), i = Math.floor( a ), j = Math.floor( b ), u = a - i, v = b - j, o = j * n + i; return ( high[ o ] * ( 1 - u ) + high[ o + 1 ] * u ) * ( 1 - v ) + ( high[ o + n ] * ( 1 - u ) + high[ o + n + 1 ] * u ) * v; };
		const bank = rivers.length ? riversNear( rivers, x0, z0, x0 + side, z0 + side, BANK ) : null, by = {} as Bank;
		const spirits = ( u: number, v: number, k: number ): number => spirit![ ( Math.min( SPIRITS - 1, Math.max( 0, v ) ) * SPIRITS + Math.min( SPIRITS - 1, Math.max( 0, u ) ) ) * SPIRIT + k ] / 255;
		const soil = ( high: Float32Array, loose: Float32Array, exactly: ( x: number, z: number ) => number | undefined, hangs: boolean ): Soil => { const of = ( x: number, z: number ): number => on( high, x, z ); return {
			sea,
			lies( x, z, out ) {

				out.high = of( x, z );
				if ( out.high < NONE / 1e3 || hangs && out.high < on( low, x, z ) + HANGS ) return false;
				const e = NET / 2;
				out.gx = ( of( x + e, z ) - of( x - e, z ) ) / NET;
				out.gz = ( of( x, z + e ) - of( x, z - e ) ) / NET;
				out.bare = 1 - loose[ Math.round( ( z - fz ) / NET ) * n + Math.round( ( x - fx ) / NET ) ];
				return true;

			},
			exactly: ( x, z ) => exactly( x, z ) ?? of( x, z ),
			above( x, z, gx, gz ) { const l = Math.hypot( gx, gz ) || 1, dx = gx / l, dz = gz / l; return ( of( x + dx * 4.5, z + dz * 4.5 ) - of( x + dx * 2.5, z + dz * 2.5 ) ) / 2; },
			map( x, z, which ) {

				const u = Math.min( MAP - 1.001, Math.max( 0, ( x / size + 0.5 ) * MAP - 0.5 ) ) - i0, v = Math.min( MAP - 1.001, Math.max( 0, ( z / size + 0.5 ) * MAP - 0.5 ) ) - j0, i = Math.floor( u ), j = Math.floor( v ), p = u - i, q = v - j, o = ( j * wide + i ) * 4 + which, down = wide * 4;
				return ( ( above[ o ] * ( 1 - p ) + above[ o + 4 ] * p ) * ( 1 - q ) + ( above[ o + down ] * ( 1 - p ) + above[ o + down + 4 ] * p ) * q ) / 255;

			},
			river( x, z ) { if ( ! bank ) return 99; bank( x, z, by ); return by.far < Infinity ? by.far - by.half : 99; },
			spirit: spirit ? ( x, z, out ) => {

				const u = ( x / size + 0.5 ) * SPIRITS - 0.5, v = ( z / size + 0.5 ) * SPIRITS - 0.5, i = Math.floor( u ), j = Math.floor( v ), p = u - i, q = v - j, mid = ( k: number ): number => ( spirits( i, j, k ) * ( 1 - p ) + spirits( i + 1, j, k ) * p ) * ( 1 - q ) + ( spirits( i, j + 1, k ) * ( 1 - p ) + spirits( i + 1, j + 1, k ) * p ) * q, five = out.five as number[];
				out.qi = mid( 0 );
				for ( let k = 0; k < 5; k ++ ) five[ k ] = mid( k + 1 );

			} : undefined,
			worked: worked ? ( x, z ) => worked.at( x, z, all ) : undefined,
			ripe: fields ? ( x, z ) => fields.ripe( x, z ) : undefined,
			built( x, z, y, crowd ) {

				const here = lived && stands.get( Math.floor( ( z + size / 2 ) / CELL ) * 65536 + Math.floor( ( x + size / 2 ) / CELL ) );
				if ( ! here ) return false;
				for ( const o of here ) {

					const s = lived.stands, [ w, d ] = half[ things[ s[ o ] ] ], large = s[ o + 5 ], dx = x - s[ o + 1 ], dz = z - s[ o + 3 ], c = Math.cos( s[ o + 4 ] ), e = Math.sin( s[ o + 4 ] );
					// ( a fence or a lamp asks for less room than a hall )
					const keeps = Math.min( WALLS[ crowd ], 0.3 + 0.7 * Math.min( w, d ) * large );
					if ( s[ o + 2 ] - y < UNDER && Math.abs( dx * c - dz * e ) < w * large + keeps && Math.abs( dx * e + dz * c ) < d * large + keeps ) return true;

				}
				return false;

			},
		}; };
		const top = ( x: number, z: number ): number | undefined => ground.at( x, z )?.high;
		return hung.length ? [ soil( low, lowLoose, under, false ), soil( high, loose, top, true ) ] : [ soil( high, loose, top, false ) ];

	}

}
