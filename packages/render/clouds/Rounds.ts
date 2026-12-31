// Which blocks of the nets a frame looks after: some of them each time, so that in a round of frames all have their turn.
//
// A block that has just come into its net comes first, and so does one that the clouds have left, for it has to be emptied. Those with
// clouds in them come round the more often the finer their cells are, for a cloud goes through a small cell sooner. The clear ones only
// need to know now and then whether a cloud shades them. What a finer net tells of is left out in the wider ones, once it is emptied.
import { ACROSS, BLOCK, HIGH, NETS } from './Lists.ts';
import type { Kept } from './Along.ts';
import type { Slice } from './Slices.ts';

const SIDE = ACROSS / BLOCK, FLOORS = HIGH / BLOCK, PLACES = SIDE * SIDE * FLOORS;
/** Frames in which the blocks with clouds come round, for each net; and the clear ones of all. */
export const ROUND = [ 10, 14, 20, 28, 40, 56, 80 ];
const CLEAR = 120;
/** What hides the lamp from a block is worked out anew only at every so many of its turns, by net, once it had the first few: lamp and clouds go slowly against a cell. But all of them get it within some forty frames where they can: a sky that closes would keep the light it had. */
const SHADED = [ 3, 3, 2, 1, 1, 1, 1 ], NEW = 3;
/** cells along its sides that a net does not tell of (nets.wgsl). */
export const RIM = 9;
/** Beside those so many in which a net and the next wider one tell of a place together; and how deep the wider one is looked after under it: a block that has just come in there is gone through before it is asked. */
const MEETS = 16, UNDER = MEETS + BLOCK;
/** What the shaders are to know of both. */
export const RIMS = { RIM, MEETS };

/** What each block of the nets is to be looked after for, by the place where it is kept: all of it can be found before the slice begins. */
export interface Placed {
	/** 1: it has something in it; 2: another net tells of it; 0: it is clear */
	how: Uint8Array<ArrayBuffer>;
	/** those with something in them, by rising places; and where each net's begin, and the last one's end */
	busy: Uint32Array<ArrayBuffer>;
	first: number[];
}

/** `busy`: the blocks with something in them, as blocksOf names them; `cells`: m, the cells of each net. */
export function placed( nets: readonly Pick<Kept, 'i' | 'j' | 'told' | 'left'>[], busy: Uint32Array, cells: readonly { cell: number; tall: number }[] ): Placed {

	const how = new Uint8Array( NETS * PLACES ), places: number[] = [];
	nets.forEach( ( { left }, k ) => { if ( left ) how.fill( 2, k * PLACES, ( k + 1 ) * PLACES ); } );
	for ( let k = 1; k < NETS; k ++ ) {

		if ( ! nets[ k - 1 ].told ) continue;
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
	const all = Uint32Array.from( places ).sort();
	return { how, busy: all, first: Array.from( { length: NETS + 1 }, ( _, k ) => after( all, k * PLACES ) ) };

}

export interface Todo {
	/** four numbers for each block, as cells.wgsl reads them: first those whose cells are looked at, and at the end, from `shade` on, those that get their shade */
	list: Uint32Array<ArrayBuffer>;
	cells: number;
	shade: number;
	all: number;
}

export class Rounds {

	/** for every block by the place where it is kept: how often its cells were looked at since it came in */
	private readonly visits = new Uint16Array( NETS * PLACES );
	private readonly held = new Uint8Array( NETS * PLACES );
	private how = new Uint8Array( NETS * PLACES );
	private readonly waits = new Uint8Array( NETS * PLACES );
	private young: number[] = [];
	/** at first all blocks come twice: what hides the lamp from a block lies in others that were not known the first time */
	private twice = false;
	private readonly at = new Float64Array( NETS );
	private clear = 0;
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

				let fresh = how[ p ] !== 2 && ( was[ p ] === 2 || ( how[ p ] === 0 && held[ p ] === 1 ) );
				if ( moved && ! fresh ) {

					const x = x0 + ( ( sx - x0 ) & SIDE - 1 ), y = y0 + ( ( sy - y0 ) & SIDE - 1 );
					fresh = ! old || x < old.i - SIDE / 2 || x >= old.i + SIDE / 2 || y < old.j - SIDE / 2 || y >= old.j + SIDE / 2;

				}
				if ( ! fresh ) continue;
				visits[ p ] = 0;
				if ( waits[ p ] === 0 ) {

					waits[ p ] = 1;
					this.young.push( p );

				}

			}

		}
		this.slice = slice;
		this.how = how;
		this.windows = slice.nets;

	}

	/** The blocks of the next frame. `most`: how many new ones at once; `sheets`: how many sheets there are; `share`: how much of a usual frame's work. */
	next( most: number, sheets: number, share = 1 ): Todo {

		const { slice, visits, held, how } = this, all: number[] = [], shaded: number[] = [];
		if ( ! slice ) return { list: this.list, cells: 0, shade: 0, all: 0 };
		const young = this.young.splice( 0, most ), there = new Set( young );
		for ( const p of young ) {

			this.waits[ p ] = 0;
			shaded.push( p );

		}
		if ( ! this.twice && this.young.length === 0 ) {

			this.twice = true;
			for ( let p = 0; p < how.length; p ++ ) if ( how[ p ] !== 2 ) this.young.push( p );

		}
		const { busy, first } = slice.placed;
		for ( let k = 0; k < NETS; k ++ ) {

			const many = first[ k + 1 ] - first[ k ];
			if ( many === 0 ) continue;
			// on from where the last frame stopped, whatever places there are now
			const from = Math.max( this.at[ k ], k * PLACES ), more = many / ROUND[ k ] * share, whole = Math.floor( from % 1 + more );
			let n = after( busy, Math.floor( from ) ) - first[ k ];
			for ( let q = 0; q < whole; q ++, n ++ ) {

				const p = busy[ first[ k ] + n % many ];
				if ( ! there.has( p ) && visits[ p ] > 0 ) ( visits[ p ] < NEW || ( visits[ p ] + p ) % SHADED[ k ] === 0 ? shaded : all ).push( p );

			}
			this.at[ k ] = busy[ first[ k ] + n % many ] + ( from % 1 + more ) % 1;

		}
		const shade = all.length;
		all.push( ...shaded );
		const cells = all.length;
		for ( let q = Math.ceil( how.length / CLEAR * share ); q > 0; q -- ) {

			const p = this.clear = ( this.clear + 1 ) % how.length;
			if ( how[ p ] === 0 && visits[ p ] > 0 ) all.push( p );

		}

		if ( this.list.length < all.length * 4 ) this.list = new Uint32Array( all.length * 6 );
		all.forEach( ( p, n ) => {

			const code = codeOf( p, slice ), at = 2 * ( ( ( ( code >>> 24 & 7 ) * FLOORS + ( code >>> 16 & 255 ) ) * SIDE + ( code >>> 8 & 255 ) ) * SIDE + ( code & 255 ) ), own = n < cells && how[ p ] === 1;
			const over = own ? slice.lists[ at + 1 ] : 0;
			this.list.set( [ code, slice.lists[ at ], over & 0xffff | ( over >>> 16 & 255 ? sheets : 0 ) << 16, visits[ p ] ], n * 4 );
			if ( n >= cells ) return;
			held[ p ] = own ? 1 : 0;
			visits[ p ] = visits[ p ] === 65535 ? 65535 - 24 * 1000 : visits[ p ] + 1;

		} );
		return { list: this.list, cells, shade, all: all.length };

	}

	/** How many wait to be looked at for the first time, or at the start for the second. */
	get waiting(): number {

		return this.young.length;

	}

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
