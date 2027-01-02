// Which blocks of the nets a frame looks after: some of them each time, so that after a while all have had their turn.
//
// A block that has just come into its net comes first, and so does one that the clouds have left, for it has to be emptied: until then it
// tells of the place that lay there before, kilometres away. All others may take their time: the nets go with the wind, so that what is in
// a cell changes only as clouds come and go. Those with clouds in them come round the more often the finer their cells are. Those that the
// land goes through have what shades them found anew all the time, for there a shadow is seen, and would leap; the clear air only needs to
// know it now and then. What a finer net tells of is left out in the wider ones, once it is emptied.
import { Eases } from './Eases.ts';
import { ACROSS, BLOCK, HIGH, NETS } from './Lists.ts';
import { ROUNDS } from '../detail/Rota.ts';
import type { Lies } from './Land.ts';
import type { Laid, Slice } from './Slices.ts';

const SIDE = ACROSS / BLOCK, FLOORS = HIGH / BLOCK, PLACES = SIDE * SIDE * FLOORS;
/** Rounds in which the blocks with clouds have all had their turn, for each net; the clear ones; and those with land. Told in seconds: in rounds they grew tenfold when there were fewer rounds in a second. */
export const ROUND = [ 1.7, 2.3, 3.3, 4.7, 6.7, 9.3, 13.3 ].map( ( seconds ) => seconds * ROUNDS );
const CLEAR = [ 10, 12, 15, 20, 25, 32, 40 ].map( ( seconds ) => seconds * ROUNDS );
const LAND = [ 1, 1.5, 2, 3, 5, 8, 12 ].map( ( seconds ) => seconds * ROUNDS );
/** m over the land up to which things stand on it. */
const STANDS = 60;
/** What hides the lamp from a block with clouds is worked out anew only at every so many of its turns, by net, once it had the first few: lamp and clouds go slowly against a cell. */
const SHADED = [ 3, 3, 2, 1, 1, 1, 1 ], NEW = 3;
/** cells along its sides that a net does not tell of (nets.wgsl). */
export const RIM = 9;
/** Beside those so many in which a net and the next wider one tell of a place together; and how deep the wider one is looked after under it: a block that has just come in there is gone through before it is asked. */
const MEETS = 16, UNDER = MEETS + BLOCK;
/** What the shaders are to know of both. */
export const RIMS = { RIM, MEETS };

/** What each block of the nets is to be looked after for, by the place where it is kept: all of it can be found before the slice begins. */
export interface Placed {
	/** 1: it has something in it; 2: another net tells of it; 0: it is clear; 3: clear, and the land goes through it */
	how: Uint8Array<ArrayBuffer>;
	/** those with something in them, by rising places; and where each net's begin, and the last one's end */
	busy: Uint32Array<ArrayBuffer>;
	first: number[];
	/** the same for those with land, whatever else they have */
	land: Uint32Array<ArrayBuffer>;
	lands: number[];
}

/** `busy`: the blocks with something in them, as blocksOf names them; `cells`: m, the cells of each net, and where its corner lies; `lies`: how high the land. */
export function placed( nets: readonly Laid[], busy: Uint32Array, cells: readonly { x: number; y: number; cell: number; tall: number }[], lies: Lies ): Placed {

	const how = new Uint8Array( NETS * PLACES ), places: number[] = [];
	nets.forEach( ( { left }, k ) => { if ( left ) how.fill( 2, k * PLACES, ( k + 1 ) * PLACES ); } );
	for ( let k = 1; k < NETS; k ++ ) {

		// ( one that only begins to tell still needs the wider one under it )
		if ( ! nets[ k - 1 ].told || nets[ k - 1 ].left || nets[ k - 1 ].gives[ 0 ] > 0 ) continue;
		const { cell, tall } = cells[ k ], x0 = nets[ k ].i - SIDE / 2, y0 = nets[ k ].j - SIDE / 2, wide = cell * BLOCK;
		for ( let sy = 0; sy < SIDE; sy ++ ) for ( let sx = 0; sx < SIDE; sx ++ ) {

			const x = x0 + ( ( sx - x0 ) & SIDE - 1 ), y = y0 + ( ( sy - y0 ) & SIDE - 1 );
			for ( let h = 0; h < FLOORS; h ++ ) if ( within( nets[ k - 1 ], cells[ k - 1 ], x * wide, y * wide, ( h + 1 ) * tall * BLOCK, wide ) ) how[ ( ( k * FLOORS + h ) * SIDE + sy ) * SIDE + sx ] = 2;

		}

	}
	for ( const code of busy ) {

		const p = placeOf( code, nets );
		if ( how[ p ] === 2 ) continue;
		how[ p ] = 1;
		places.push( p );

	}
	const land: number[] = [];
	nets.forEach( ( net, k ) => {

		if ( net.left ) return;
		const { x, y, cell, tall } = cells[ k ], wide = cell * BLOCK, high = tall * BLOCK;
		for ( let j = 0; j < SIDE; j ++ ) for ( let i = 0; i < SIDE; i ++ ) {

			// ( a cell more all round: between two cells' middles both are asked )
			const [ low, top ] = lies( x + i * wide - cell, y + j * wide - cell, wide + 2 * cell ), column = ( ( j + net.j - SIDE / 2 ) & SIDE - 1 ) * SIDE + ( ( i + net.i - SIDE / 2 ) & SIDE - 1 );
			for ( let h = Math.floor( Math.max( low - tall, 0 ) / high ); h <= Math.min( Math.floor( ( top + STANDS + tall ) / high ), FLOORS - 1 ); h ++ ) {

				const p = ( k * FLOORS + h ) * SIDE * SIDE + column;
				if ( how[ p ] === 2 ) continue;
				if ( how[ p ] === 0 ) how[ p ] = 3;
				land.push( p );

			}

		}

	} );
	const rising = ( all: number[] ): [ Uint32Array<ArrayBuffer>, number[] ] => { const one = Uint32Array.from( all ).sort(); return [ one, Array.from( { length: NETS + 1 }, ( _, k ) => after( one, k * PLACES ) ) ]; }, [ all, first ] = rising( places ), [ on, lands ] = rising( land );
	return { how, busy: all, first, land: on, lands };

}

export interface Todo {
	/** four numbers for each block, as cells.wgsl reads them: first those whose cells are looked at, and at the end, from `shade` on, those that get their shade, from `eased` on bit by bit: the fourth number of these says where both shades are kept */
	list: Uint32Array<ArrayBuffer>;
	cells: number;
	shade: number;
	eased: number;
	all: number;
	/** the blocks whose shade is on its way with this picture ( Eases.ts ) */
	eases: { list: Uint32Array<ArrayBuffer>; many: number };
}

export class Rounds {

	/** for every block by the place where it is kept: how often its cells were looked at since it came in */
	private readonly visits = new Uint16Array( NETS * PLACES );
	private readonly held = new Uint8Array( NETS * PLACES );
	private how = new Uint8Array( NETS * PLACES );
	private readonly waits = new Uint8Array( NETS * PLACES );
	/** 1: the land goes through it */
	private readonly lies = new Uint8Array( NETS * PLACES );
	private readonly eases = new Eases();
	/** those that wait for their first look: of nets that are asked now, and of those that will be once all of it was gone through */
	private young: number[] = [];
	private later: number[] = [];
	/** at first all blocks come twice: what hides the lamp from a block lies in others that were not known the first time */
	private twice = false;
	private readonly at = new Float64Array( NETS );
	private readonly on = new Float64Array( NETS );
	/** the same for the clear ones, from the net's first place on */
	private readonly clear = new Float64Array( NETS );
	private slice: Slice | null = null;
	private windows: readonly { i: number; j: number }[] = [];
	private list = new Uint32Array( 4096 * 4 );

	/** Takes over to the next slice. */
	take( slice: Slice ): void {

		const { visits, held, waits, windows: before, how: was } = this, { how } = slice.placed;
		for ( let k = 0, p = 0; k < NETS; k ++ ) {

			// which columns were in this net before
			const { i, j } = slice.nets[ k ], old = before[ k ], x0 = i - SIDE / 2, y0 = j - SIDE / 2, moved = ! old || old.i !== i || old.j !== j;
			for ( let h = 0; h < FLOORS; h ++ ) for ( let sy = 0; sy < SIDE; sy ++ ) for ( let sx = 0; sx < SIDE; sx ++, p ++ ) {

				let fresh = how[ p ] !== 2 && ( was[ p ] === 2 || ( how[ p ] !== 1 && held[ p ] === 1 ) );
				if ( moved && ! fresh ) {

					const x = x0 + ( ( sx - x0 ) & SIDE - 1 ), y = y0 + ( ( sy - y0 ) & SIDE - 1 );
					fresh = ! old || x < old.i - SIDE / 2 || x >= old.i + SIDE / 2 || y < old.j - SIDE / 2 || y >= old.j + SIDE / 2;

				}
				if ( ! fresh ) continue;
				visits[ p ] = 0;
				this.eases.end( p );
				if ( waits[ p ] === 0 ) {

					waits[ p ] = 1;
					( slice.nets[ k ].told ? this.young : this.later ).push( p );

				}

			}

		}
		this.lies.fill( 0 );
		for ( const p of slice.placed.land ) this.lies[ p ] = 1;
		this.slice = slice;
		this.how = how;
		this.windows = slice.nets;

	}

	/** The blocks of the next frame. `most`: how many new ones at once; `sheets`: how many sheets there are; `share`: how much of a round of the others. */
	next( most: number, sheets: number, share = 1 ): Todo {

		const { slice, visits, held, how, lies, eases } = this, all: number[] = [], shaded: number[] = [], eased: number[] = [], slots: number[] = [];
		if ( ! slice ) return { list: this.list, cells: 0, shade: 0, eased: 0, all: 0, eases: eases.next( 0 ) };
		const there = new Set<number>();
		for ( const line of [ this.young, this.later ] ) {

			let taken = 0;
			for ( ; taken < line.length && there.size < most; taken ++ ) {

				// ( one that nobody looks after any more has its turn when somebody does again )
				const p = line[ taken ];
				this.waits[ p ] = 0;
				eases.end( p );
				if ( how[ p ] !== 2 ) there.add( p );

			}
			line.splice( 0, taken );

		}
		shaded.push( ...there );
		if ( ! this.twice && this.waiting === 0 ) {

			this.twice = true;
			for ( let p = 0; p < how.length; p ++ ) if ( how[ p ] !== 2 ) this.young.push( p );

		}
		const { busy, first, land, lands } = slice.placed;
		for ( let k = 0; k < NETS; k ++ ) this.at[ k ] = turns( busy, first[ k ], first[ k + 1 ], Math.max( this.at[ k ], k * PLACES ), share / ROUND[ k ], ( p ) => {

			if ( ! there.has( p ) && visits[ p ] > 0 ) ( lies[ p ] === 0 && ( visits[ p ] < NEW || ( visits[ p ] + p ) % SHADED[ k ] === 0 ) ? shaded : all ).push( p );

		} );
		const shade = all.length;
		all.push( ...shaded );
		const cells = all.length;
		for ( let k = 0; k < NETS; k ++ ) {

			const from = this.clear[ k ], to = from + Math.min( PLACES / CLEAR[ k ] * share, PLACES );
			for ( let q = Math.floor( from ); q < Math.floor( to ); q ++ ) {

				const p = k * PLACES + q % PLACES;
				if ( how[ p ] === 0 && visits[ p ] > 0 ) all.push( p );

			}
			this.clear[ k ] = to % PLACES;
			this.on[ k ] = turns( land, lands[ k ], lands[ k + 1 ], Math.max( this.on[ k ], k * PLACES ), share / LAND[ k ], ( p ) => {

				if ( visits[ p ] === 0 || there.has( p ) ) return;
				const slot = eases.begin( p, share );
				if ( slot === null ) { all.push( p ); return; }
				eased.push( p );
				slots.push( slot );

			} );

		}
		const easedFrom = all.length;
		all.push( ...eased );

		if ( this.list.length < all.length * 4 ) this.list = new Uint32Array( all.length * 6 );
		all.forEach( ( p, n ) => {

			const code = codeOf( p, slice ), at = 2 * ( ( ( ( code >>> 24 & 7 ) * FLOORS + ( code >>> 16 & 255 ) ) * SIDE + ( code >>> 8 & 255 ) ) * SIDE + ( code & 255 ) ), own = n < cells && how[ p ] === 1;
			const over = own ? slice.lists[ at + 1 ] : 0;
			this.list.set( [ code, slice.lists[ at ], over & 0xffff | ( over >>> 16 & 255 ? sheets : 0 ) << 16, n < easedFrom ? visits[ p ] : slots[ n - easedFrom ] ], n * 4 );
			if ( n >= cells ) return;
			held[ p ] = own ? 1 : 0;
			visits[ p ] = visits[ p ] === 65535 ? 65535 - 24 * 1000 : visits[ p ] + 1;

		} );
		return { list: this.list, cells, shade, eased: easedFrom, all: all.length, eases: eases.next( share ) };

	}

	/** How many wait to be looked at for the first time, or at the start for the second. */
	get waiting(): number {

		return this.young.length + this.later.length;

	}

}

/** So much of some rising places, from one to before another, has its turn: on from where the last frame stopped, whatever places there are now. Tells where it stops. */
function turns( all: Uint32Array, first: number, end: number, from: number, part: number, has: ( p: number ) => void ): number {

	const many = end - first;
	if ( many === 0 ) return from;
	const more = from % 1 + Math.min( many * part, many ), whole = Math.floor( more );
	let n = after( all, Math.floor( from ) ) - first;
	for ( let q = 0; q < whole; q ++, n ++ ) has( all[ first + n % many ] );
	return all[ first + n % many ] + more % 1;

}

/** Whether a block lies where a finer net tells of it, and will for a while. Both in m of the air that carries them. */
function within( finer: { i: number; j: number }, { cell, tall }: { cell: number; tall: number }, x: number, y: number, top: number, wide: number ): boolean {

	const room = ( ACROSS / 2 - RIM - UNDER ) * cell, mx = finer.i * cell * BLOCK, my = finer.j * cell * BLOCK;
	return x > mx - room && x + wide < mx + room && y > my - room && y + wide < my + room && top < ( HIGH - 1 - UNDER ) * tall;

}

/** Where a block is kept, and which of its net's blocks lies in a place. */
function placeOf( code: number, nets: readonly { i: number; j: number }[] ): number {

	const k = code >>> 24 & 7, { i, j } = nets[ k ];
	return ( ( k * FLOORS + ( code >>> 16 & 255 ) ) * SIDE + ( ( code >>> 8 & 255 ) + j - SIDE / 2 & SIDE - 1 ) ) * SIDE + ( ( code & 255 ) + i - SIDE / 2 & SIDE - 1 );

}
function codeOf( p: number, { nets }: Slice ): number {

	const k = Math.floor( p / PLACES ), h = Math.floor( p / ( SIDE * SIDE ) ) % FLOORS, { i, j } = nets[ k ];
	return ( ( p % SIDE - i + SIDE / 2 ) & SIDE - 1 ) | ( ( Math.floor( p / SIDE ) % SIDE - j + SIDE / 2 ) & SIDE - 1 ) << 8 | h << 16 | k << 24;

}

/** The first of some rising numbers that is not under a number. */
function after( all: Uint32Array, p: number ): number {

	let lo = 0, hi = all.length;
	while ( lo < hi ) {

		const mid = lo + hi >>> 1;
		if ( all[ mid ] < p ) lo = mid + 1;
		else hi = mid;

	}
	return lo;

}
