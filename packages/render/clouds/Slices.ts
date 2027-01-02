// Who is up over a slice of time, for a sky that is seen live.
//
// To find which clouds are up, which pages show them and which of them may stand in every block of the
// nets takes longer than a frame has. So it is done ahead, for a slice of the clouds' time at once and
// away from the frame: how every cloud stands at both ends of the slice, with the same two pages, and
// lists that hold all through it. The card then sets each cloud between the two (ride.wgsl).
//
// Nothing here touches the card, so it may run in a worker.
import type { Kept } from './Along.ts';
import type { BookIndex, PageFile, PageKey } from './BookIndex.ts';
import type { Sheet, Shower } from './Clouds.ts';
import type { Lies } from './Land.ts';
import { ACROSS, BLOCK, HIGH, NETS, blocksOf, placesOf, type Layer, type Net, type Span } from './Lists.ts';
import type { Life, Up } from './Roster.ts';
import { placed, type Placed } from './Rounds.ts';

type V2 = readonly [ number, number ];
/** What is up at one end of a slice. */
export interface End { t: number; up: readonly Up[]; sheets: readonly Sheet[]; showers: readonly Shower[] }
/** Which block of the air a net has its middle over, whether it may be asked and is looked after, and to which one it gives way (Along.ts). */
export type Laid = Pick<Kept, 'i' | 'j' | 'told' | 'left' | 'next' | 'gives'>;
export interface Slice {
	from: number;
	to: number;
	clouds: number;
	/** the clouds as the shaders read them, but for the numbers of their pages */
	begins: Float32Array<ArrayBuffer>;
	ends: Float32Array<ArrayBuffer>;
	/** all pages of the slice, the sheets' too; and for every cloud which two of them show it */
	pages: PageKey[];
	which: Uint32Array<ArrayBuffer>;
	nets: Laid[];
	/** for every block of the nets which clouds may stand in it (Lists.ts, `placesOf`) */
	lists: Uint32Array<ArrayBuffer>;
	/** what every block is to be looked after for */
	placed: Placed;
	/** m, over which there is nothing; under which there is nothing but rain; and over which there is none of that, 0 if it is dry */
	top: number;
	foot: number;
	rain: number;
	/** the size of a page's cell that this sky may have, as a share of the distance */
	seen: number;
}

/** Numbers of a cloud, as shape.wgsl reads them. */
export const CLOUD = 24;
/** A cell of a page as a share of the distance, below which finer ones show nothing more; and how much of the book stays free: less than the first, and the sky gets a little coarser while its new pages still find room beside the old ones; more than the second, and it goes back to finer ones, or begins with them. */
const SEEN = 0.002, SPARE = [ 0.12, 0.18 ], FULL = 0.97;
/** At this share of the distance every page is in its coarsest cells. */
const COARSE = 0.1;
/** m from which a shower comes over the foot of its cloud. */
const LEAVES = 150;
/** g/m3 less, and a cloud is not there. */
const AWAY = 3;

export interface SliceOptions {
	book: Pick<BookIndex, 'written' | 'sizes' | 'takes'>;
	/** the pages of the slice before, which stay up while those of this one come */
	before: readonly PageKey[];
	/** m, where the eye will be, and the nets round it */
	eye: V2;
	nets: readonly Kept[];
	/** how high the land lies under it */
	lies: Lies;
}

/** A cloud at both ends of a slice, how far off it is, which moment of its life it is in, and the pages of that and of the next one in all their sizes. */
interface Pair { q0: Up; q1: Up; far: number; k: number; own: readonly PageFile[]; after: readonly PageFile[] | undefined }
/** Which pages a slice shows at a fineness: all of them, by what is written down of each, in the order they are first asked for; and by cloud its size of cell, its page and the next moment's, - 1 where there is none. */
interface Chosen { pages: PageKey[]; files: Map<PageFile, number>; size: Int8Array; page: Int32Array; next: Int32Array }

/** `seen`: that of the slice before. */
export function sliceOf( a: End, b: End, { book, before, eye, nets, lies }: SliceOptions, seen = SEEN ): Slice {

	const written = ( key: PageKey ): PageFile | null => book.written( key ), sheets = [ ...a.sheets, ...b.sheets ];
	const later = new Map( b.up.map( ( q ) => [ q.who, q ] ) ), pairs: Pair[] = [], gone = ( q: Up ): Up => ( { ...q, wet: q.wet - AWAY } );
	const pair = ( q0: Up, q1: Up ): void => {

		const { life, at } = q0, last = life.t.length - 1, k = Math.min( Math.max( Math.floor( ( q0.page + q1.page ) / 2 ), 0 ), last ), all = book.sizes( life ), own = all[ k ];
		if ( own ) pairs.push( { q0, q1, far: Math.hypot( at[ 0 ] - eye[ 0 ], at[ 1 ] - eye[ 1 ], at[ 2 ] ), k, own, after: all[ k + 1 ] } );

	};
	for ( const q of a.up ) {

		pair( q, later.get( q.who ) ?? gone( q ) );
		later.delete( q.who );

	}
	for ( const q of later.values() ) pair( gone( q ), q );

	// ( a page is told by what is written down of it, so that asking for thousands of them makes no text )
	const chosen = ( fine: number ): Chosen => {

		const pages: PageKey[] = [], files = new Map<PageFile, number>(), size = new Int8Array( pairs.length ), page = new Int32Array( pairs.length ), next = new Int32Array( pairs.length );
		const numbered = ( file: PageFile, { life, k }: { life: Life; k: number }, s: number ): number => {

			let n = files.get( file );
			if ( n === undefined ) files.set( file, n = pages.push( { run: life.run, life: life.k, t: life.t[ k ], size: s } ) - 1 );
			return n;

		};
		pairs.forEach( ( { q0: { life, wide }, far, k, own, after }, n ) => {

			let s = 2;
			while ( s > 0 && ( own[ s ]?.cell ?? 0 ) * wide > fine * far ) s --;
			size[ n ] = s;
			page[ n ] = own[ s ] ? numbered( own[ s ], { life, k }, s ) : - 1;
			next[ n ] = own[ s ] && after?.[ s ] ? numbered( after[ s ], { life, k: k + 1 }, s ) : - 1;

		} );
		for ( const sheet of sheets ) {

			const key = sheetPage( sheet, written, fine ), file = written( key )!;
			if ( ! files.has( file ) ) files.set( file, pages.push( key ) - 1 );

		}
		return { pages, files, size, page, next };

	};
	// The book holds two slices at a time, and for an eye that goes fast the next one is another sky: there must be room for this one beside the one before
	// ( more than FULL never ), and then for as much that is new again.
	const old = new Set( before.map( written ).filter( ( file ) => file !== null ) ), stays = book.takes( old ), fits = ( { files }: Chosen, spare: number ): boolean => {

		const both = book.takes( new Set( [ ...old, ...files.keys() ] ) );
		return both <= FULL && book.takes( files.keys() ) + ( stays > 0 ? both - stays : 0 ) <= 1 - spare;

	};
	// a crowded sky may need more than the book holds: then all of it is a little coarser, until there is room to spare
	let what = chosen( seen );
	while ( ! fits( what, SPARE[ stays > 0 ? 0 : 1 ] ) && seen < COARSE ) what = chosen( seen *= 1.15 );
	while ( seen > SEEN ) {

		const finer = Math.max( seen / 1.15, SEEN ), other = chosen( finer );
		if ( ! fits( other, SPARE[ 1 ] ) ) break;
		[ seen, what ] = [ finer, other ];

	}

	const { pages, size, page, next } = what, up = page.reduce( ( many, n ) => many + ( n < 0 ? 0 : 1 ), 0 ), begins = new Float32Array( Math.max( up, 1 ) * CLOUD ), ends = begins.slice(), which = new Uint32Array( up * 2 ), spans: Span[] = [];
	pairs.forEach( ( { q0, q1, k, own }, n ) => {

		if ( page[ n ] < 0 ) return;
		const entry = spans.length, goes = next[ n ] >= 0, { lo, cell, tall, n: many } = own[ size[ n ] ], wide = ( c: 0 | 1 ): number => Math.max( Math.abs( lo[ c ] ), Math.abs( lo[ c ] + many[ c ] * cell ) );
		laid( begins, entry * CLOUD, q0, goes ? q0.page - k : 0 );
		laid( ends, entry * CLOUD, q1, goes ? q1.page - k : 0 );
		which[ entry * 2 ] = page[ n ];
		which[ entry * 2 + 1 ] = goes ? next[ n ] : page[ n ];
		spans.push( {
			entry, x: ( q0.at[ 0 ] + q1.at[ 0 ] ) / 2, y: ( q0.at[ 1 ] + q1.at[ 1 ] ) / 2, reach: Math.hypot( wide( 0 ), wide( 1 ) ) * q0.wide + 60,
			low: Math.min( q0.at[ 2 ], q1.at[ 2 ] ) + lo[ 2 ] * q0.tall - 60, high: Math.max( q0.at[ 2 ], q1.at[ 2 ] ) + ( lo[ 2 ] + many[ 2 ] * tall ) * q0.tall + 60,
		} );

	} );
	const layers = sheets.map( ( s ) => heightsOf( s, written( sheetPage( s, written, seen ) )! ) );
	const { todo, list } = blocksOf( nets, { spans, layers, rain: - 1, showers: 0 } ), rain = Math.max( - 1, ...[ ...a.showers, ...b.showers ].map( ( r ) => r.base + LEAVES ) );
	return {
		from: a.t, to: b.t, clouds: up, begins, ends, pages, which, nets: nets.map( ( { i, j, told, left, next, gives } ) => ( { i, j, told, left, next, gives } ) ), lists: placesOf( { todo, list } ), placed: placed( nets, withRain( nets, todo, rain ), nets, lies ),
		top: Math.max( rain, 0, ...layers.map( ( l ) => l.roof ), spans.reduce( ( m, s ) => Math.max( m, s.high ), 0 ) ), foot: Math.min( ...layers.map( ( l ) => l.floor ), spans.reduce( ( m, s ) => Math.min( m, s.low ), 1e6 ) ), rain: Math.max( rain, 0 ), seen,
	};

}

/** Writes a cloud down as the shaders read it; `between`: how far it is from its page on to the next. */
function laid( to: Float32Array, o: number, { at, turn, flip, wide, tall, wet, rough, knob, eddy, seed, crisp, torn, faint, rise, loose }: Up, between: number ): void {

	to[ o ] = at[ 0 ];
	to[ o + 1 ] = at[ 1 ];
	to[ o + 2 ] = at[ 2 ];
	to[ o + 4 ] = Math.cos( turn );
	to[ o + 5 ] = Math.sin( turn );
	to[ o + 6 ] = flip;
	to[ o + 8 ] = wide;
	to[ o + 9 ] = tall;
	to[ o + 10 ] = between;
	to[ o + 11 ] = wet;
	to[ o + 12 ] = rough;
	to[ o + 13 ] = knob;
	to[ o + 14 ] = eddy;
	to[ o + 15 ] = seed;
	to[ o + 16 ] = crisp;
	to[ o + 17 ] = torn;
	to[ o + 18 ] = faint;
	to[ o + 20 ] = rise;
	to[ o + 21 ] = loose;

}

/** The page of a sheet, no finer than the eye can see from under it. */
export function sheetPage( { page, wide, base }: Sheet, written: ( key: PageKey ) => PageFile | null, seen: number ): PageKey {

	let size = 2;
	while ( size > 0 && ( written( { ...page, size } )?.cell ?? 0 ) * wide > seen * base ) size --;
	return { ...page, size };

}

/** m between which a sheet lies. */
export const heightsOf = ( { base, tall, heaps = 0 }: Sheet, { lo, n, tall: cell }: PageFile ): Layer => ( { floor: base + ( lo[ 2 ] - 60 ) * tall, roof: base + ( lo[ 2 ] + n[ 2 ] * cell + 60 ) * tall * ( 1 + heaps ) } );

/** The blocks that have clouds or sheets in them, and all in which rain may fall. */
function withRain( nets: readonly Net[], todo: Uint32Array, rain: number ): Uint32Array {

	const out: number[] = [], side = ACROSS / BLOCK, floors = HIGH / BLOCK, has = new Uint8Array( NETS * floors * side * side );
	for ( let n = 0; n < todo.length; n += 4 ) {

		const code = todo[ n ];
		out.push( code );
		has[ ( ( ( code >>> 24 ) * floors + ( code >>> 16 & 255 ) ) * side + ( code >>> 8 & 255 ) ) * side + ( code & 255 ) ] = 1;

	}
	if ( rain >= 0 ) for ( let k = 0; k < NETS; k ++ ) for ( let h = 0; h < floors && h * nets[ k ].tall * BLOCK < rain; h ++ ) for ( let j = 0; j < side; j ++ ) for ( let i = 0; i < side; i ++ ) {

		if ( ! has[ ( ( k * floors + h ) * side + j ) * side + i ] ) out.push( i | j << 8 | h << 16 | k << 24 );

	}
	return Uint32Array.from( out );

}
