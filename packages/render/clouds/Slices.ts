// Who is up over a slice of time, for a sky that is seen live.
//
// To find which clouds are up, which pages show them and which of them may stand in every block of the
// nets takes longer than a frame has. So it is done ahead, for a slice of the clouds' time at once and
// away from the frame: how every cloud stands at both ends of the slice, with the same two pages, and
// lists that hold all through it. The card then sets each cloud between the two (ride.wgsl).
//
// Nothing here touches the card, so it may run in a worker.
import type { Kept } from './Along.ts';
import type { PageFile, PageKey } from './BookIndex.ts';
import type { Sheet, Shower } from './Clouds.ts';
import { ACROSS, BLOCK, HIGH, NETS, blocksOf, placesOf, type Layer, type Net, type Span } from './Lists.ts';
import type { Up } from './Roster.ts';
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
	written( key: PageKey ): PageFile | null;
	/** what share of the book pages take */
	share( keys: readonly PageKey[] ): number;
	/** the pages of the slice before, which stay up while those of this one come */
	before: readonly PageKey[];
	/** m, where the eye will be, and the nets round it */
	eye: V2;
	nets: readonly Kept[];
}

/** `seen`: that of the slice before. */
export function sliceOf( a: End, b: End, { written, share, before, eye, nets }: SliceOptions, seen = SEEN ): Slice {

	const later = new Map( b.up.map( ( q ) => [ q.who, q ] ) ), pairs: [ Up, Up ][] = [], gone = ( q: Up ): Up => ( { ...q, wet: q.wet - AWAY } );
	for ( const q of a.up ) {

		pairs.push( [ q, later.get( q.who ) ?? gone( q ) ] );
		later.delete( q.who );

	}
	for ( const q of later.values() ) pairs.push( [ gone( q ), q ] );

	// ( a page is told by the place it stands in the file's own list, so that asking for thousands of them makes no text )
	const pages: PageKey[] = [], known = new Map<string, number>();
	const numbered = ( key: PageKey ) => {

		const name = `${ key.run } ${ key.life ?? '-' } ${ key.t } ${ key.size }`;
		let n = known.get( name );
		if ( n === undefined ) known.set( name, n = pages.push( key ) - 1 );
		return n;

	};
	interface Shown { q0: Up; q1: Up; k: number; next: number; page: number; other: number; file: PageFile }
	const shown = ( fine: number ): { up: Shown[]; over: number[] } => {

		pages.length = 0;
		known.clear();
		const sized = ( key: Omit<PageKey, 'size'>, wide: number, far: number ): PageKey => {

			let size = 2;
			while ( size > 0 && ( written( { ...key, size } )?.cell ?? 0 ) * wide > fine * far ) size --;
			return { ...key, size };

		};
		const up = pairs.flatMap( ( [ q0, q1 ] ): Shown[] => {

			const { life } = q0, last = life.t.length - 1, k = Math.min( Math.max( Math.floor( ( q0.page + q1.page ) / 2 ), 0 ), last ), moment = ( n: number ) => ( { run: life.run, life: life.k, t: life.t[ n ] } );
			const page = sized( moment( k ), q0.wide, Math.hypot( q0.at[ 0 ] - eye[ 0 ], q0.at[ 1 ] - eye[ 1 ], q0.at[ 2 ] ) ), file = written( page );
			if ( ! file ) return [];
			const next = k < last && written( { ...moment( k + 1 ), size: page.size } ) ? k + 1 : k;
			return [ { q0, q1, k, next, page: numbered( page ), other: next > k ? numbered( { ...moment( next ), size: page.size } ) : - 1, file } ];

		} );
		return { up, over: [ ...a.sheets, ...b.sheets ].map( ( s ) => numbered( sheetPage( s, written, fine ) ) ) };

	};
	// The book holds two slices at a time, and for an eye that goes fast the next one is another sky: there must be room for this one beside the one before
	// ( more than FULL never ), and then for as much that is new again.
	const stays = share( before ), fits = ( spare: number ): boolean => {

		const both = share( [ ...before, ...pages ] );
		return both <= FULL && share( pages ) + ( stays > 0 ? both - stays : 0 ) <= 1 - spare;

	};
	// a crowded sky may need more than the book holds: then all of it is a little coarser, until there is room to spare
	let what = shown( seen );
	while ( ! fits( SPARE[ stays > 0 ? 0 : 1 ] ) && seen < COARSE ) what = shown( seen *= 1.15 );
	while ( seen > SEEN ) {

		const finer = Math.max( seen / 1.15, SEEN ), other = shown( finer );
		if ( ! fits( SPARE[ 1 ] ) ) {

			what = shown( seen );
			break;

		}
		[ seen, what ] = [ finer, other ];

	}

	const { up } = what, begins = new Float32Array( Math.max( up.length, 1 ) * CLOUD ), ends = begins.slice(), which = new Uint32Array( up.length * 2 );
	const spans = up.map( ( { q0, q1, k, next, page, other, file }, n ): Span => {

		for ( const [ to, q ] of [ [ begins, q0 ], [ ends, q1 ] ] as const ) {

			to.set( [ ...q.at, 0, Math.cos( q.turn ), Math.sin( q.turn ), q.flip, 0, q.wide, q.tall, next > k ? q.page - k : 0, q.wet, q.rough, q.knob, q.eddy, q.seed, q.crisp, q.torn, q.faint, 0, q.rise, q.loose ], n * CLOUD );

		}
		which.set( [ page, other < 0 ? page : other ], n * 2 );
		const { lo, cell, tall, n: many } = file, wide = [ 0, 1 ].map( ( c ) => Math.max( Math.abs( lo[ c ] ), Math.abs( lo[ c ] + many[ c ] * cell ) ) ), low = Math.min( q0.at[ 2 ], q1.at[ 2 ] ), high = Math.max( q0.at[ 2 ], q1.at[ 2 ] );
		return { entry: n, x: ( q0.at[ 0 ] + q1.at[ 0 ] ) / 2, y: ( q0.at[ 1 ] + q1.at[ 1 ] ) / 2, reach: Math.hypot( ...wide ) * q0.wide + 60, low: low + lo[ 2 ] * q0.tall - 60, high: high + ( lo[ 2 ] + many[ 2 ] * tall ) * q0.tall + 60 };

	} );
	const layers = [ ...a.sheets, ...b.sheets ].map( ( s ) => heightsOf( s, written( sheetPage( s, written, seen ) )! ) );
	const { todo, list } = blocksOf( nets, { spans, layers, rain: - 1, showers: 0 } ), rain = Math.max( - 1, ...[ ...a.showers, ...b.showers ].map( ( r ) => r.base + LEAVES ) );
	return {
		from: a.t, to: b.t, clouds: up.length, begins, ends, pages: [ ...pages ], which, nets: nets.map( ( { i, j, told, left, next, gives } ) => ( { i, j, told, left, next, gives } ) ), lists: placesOf( { todo, list } ), placed: placed( nets, withRain( nets, todo, rain ), nets ),
		top: Math.max( rain, 0, ...layers.map( ( l ) => l.roof ), spans.reduce( ( m, s ) => Math.max( m, s.high ), 0 ) ), foot: Math.min( ...layers.map( ( l ) => l.floor ), spans.reduce( ( m, s ) => Math.min( m, s.low ), 1e6 ) ), rain: Math.max( rain, 0 ), seen,
	};

}

/** The page of a sheet, no finer than the eye can see from under it. */
export function sheetPage( { page, wide, base }: Sheet, written: SliceOptions[ 'written' ], seen: number ): PageKey {

	let size = 2;
	while ( size > 0 && ( written( { ...page, size } )?.cell ?? 0 ) * wide > seen * base ) size --;
	return { ...page, size };

}

/** m between which a sheet lies. */
export const heightsOf = ( { base, tall }: Sheet, { lo, n, tall: cell }: PageFile ): Layer => ( { floor: base + ( lo[ 2 ] - 60 ) * tall, roof: base + ( lo[ 2 ] + n[ 2 ] * cell + 60 ) * tall } );

/** The blocks that have clouds or sheets in them, and all in which rain may fall. */
function withRain( nets: readonly Net[], todo: Uint32Array, rain: number ): Uint32Array {

	const out: number[] = [], has = new Set<number>();
	for ( let n = 0; n < todo.length; n += 4 ) out.push( todo[ n ] );
	if ( rain < 0 ) return Uint32Array.from( out );
	for ( const code of out ) has.add( code );
	const side = ACROSS / BLOCK;
	for ( let k = 0; k < NETS; k ++ ) for ( let h = 0; h < HIGH / BLOCK && h * nets[ k ].tall * BLOCK < rain; h ++ ) for ( let j = 0; j < side; j ++ ) for ( let i = 0; i < side; i ++ ) {

		const code = i | j << 8 | h << 16 | k << 24;
		if ( ! has.has( code ) ) out.push( code );

	}
	return Uint32Array.from( out );

}
