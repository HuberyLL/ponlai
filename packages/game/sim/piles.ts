import { count, transfer, weightOf, weightOfKind } from './items.ts';
import type { Holder } from './items.ts';
import { forget } from './known.ts';
import type { Place } from './places.ts';
import { optionsAt } from './registry.ts';
import type { Sim } from './Sim.ts';
import { planar } from './maths.ts';
import type { PileState, Vec2 } from './types.ts';

// The piles system: items lying on the ground, a pile of one kind to a cell of the ground grid.
//
// The piles system: what lies on the ground (docs/design/game-design.md, "Items and carrying").
// A pile is items of one kind on one cell of the ground grid (grid.ts, half a metre), at most
// PILE_CAPACITY kilograms; it blocks nothing, and lies only on a cell one can walk on (never under a
// trunk, a block of stone or a building). Items come to lie there by being put down (`dropAt`: the
// `put` option at the ground, content/carry.ts) and as an islander dies (Sim.ts): they fall on the
// cell at the feet, and what that cell cannot take goes to the nearest cell that can (`dropCells`:
// by distance, then by the cell's index), so nothing put down is ever lost. A pile is a place
// (places.ts), by its id (pile1, pile2: the count of piles ever made, never reused), stood at from
// its own cell and the eight round it; it offers the options registered at `pile` (taking:
// content/carry.ts) and shows what it holds to whoever sees it, as an open heap does (a chest shows
// its contents only to someone at it). A pile that is taken empty is gone. A blueprint is never
// placed over a pile (buildings.ts `blueprintRefusal`). Beyond sight, an islander knows of the piles
// it has seen (known.ts), and perceives of each item the NEAREST of them on the main ground
// (`nearestPiles`, for agent.ts perception; never every pile).

/** the most a pile on one cell holds (kg): a heap on half a metre square (first value) */
export const PILE_CAPACITY = 50;
/** the piles holding an item that an islander knows of beyond sight (`nearestPiles`) */
export const NEAREST_PILES = 3;
// standing on a pile's cell or on one of the eight round it is standing at it (cells)
const PILE_REACH = 1;

const HEAP = 'pile:';
/** What lies on the ground of an item, as a kind of thing found (events.ts `finished` `saw`). */
export const heapOf = ( item: string ): string => HEAP + item;
/** The item of such a kind; none of another kind. */
export const heapItem = ( kind: string ): string | undefined => kind.startsWith( HEAP ) ? kind.slice( HEAP.length ) : undefined;

/** The pile on cell k, or undefined. */
export function pileAt( sim: Sim, k: number ): PileState | undefined {

	return sim.state.piles.find( ( p ) => sim.grid.indexAt( p.x, p.z ) === k );

}

/** A pile as a holder (items.ts), the room a cell gives. */
export function pileStore( pile: PileState ): Holder {

	return { items: pile.items, capacity: PILE_CAPACITY };

}

/** The kind a pile holds (a pile holds one, and is gone once empty). */
export function pileKind( pile: PileState ): string {

	return Object.keys( pile.items )[ 0 ];

}

/** The NEAREST_PILES piles on the main ground that hold an item, of those `known` (all, without it),
 * nearest a point first (then by the order made). */
export function nearestPiles( sim: Sim, item: string, p: Vec2, known: ( pile: PileState ) => boolean = () => true ): PileState[] {

	const grid = sim.grid;
	return sim.state.piles
		.filter( ( pile ) => count( pile.items, item ) > 0 && known( pile ) && grid.region[ grid.indexAt( pile.x, pile.z ) ] === grid.main )
		.map( ( pile ) => ( { pile, d: planar( pile.x - p.x, pile.z - p.z ) } ) )
		.sort( ( a, b ) => a.d - b.d )
		.slice( 0, NEAREST_PILES )
		.map( ( { pile } ) => pile );

}

/** Take a pile away once nothing lies in it. */
export function clearPile( sim: Sim, pile: PileState ): void {

	if ( weightOf( pile.items ) > 0 ) return;
	sim.state.piles = sim.state.piles.filter( ( p ) => p !== pile );
	forget( sim, pile.id );

}

/** Each cell of the ground an item put down at cell k may fall on, nearest first: the walkable
 * cells of k's region (its connected ground: the main ground when k is not walkable), by distance
 * from k's centre, then by index. */
export function* dropCells( sim: Sim, k: number ): Generator<number> {

	const grid = sim.grid, cols = grid.cols;
	const region = grid.open[ k ] === 1 ? grid.region[ k ] : grid.main;
	const ci = k % cols, cj = ( k - ci ) / cols;
	// windows of growing reach: every cell within distance R of k lies within the window of side
	// 2R + 1, so once R's window is sorted the cells farther than the last window's reach and
	// within R come out in order
	const side = Math.max( cols, grid.rows );
	for ( let reach = 2, done = - 1; done < 2 * side * side; reach *= 2 ) {

		const found: { k: number; d: number }[] = [];
		for ( let j = Math.max( 0, cj - reach ); j <= Math.min( grid.rows - 1, cj + reach ); j ++ ) for ( let i = Math.max( 0, ci - reach ); i <= Math.min( cols - 1, ci + reach ); i ++ ) {

			const c = j * cols + i, d = ( i - ci ) * ( i - ci ) + ( j - cj ) * ( j - cj );
			if ( d > done && d <= reach * reach && grid.open[ c ] === 1 && grid.region[ c ] === region ) found.push( { k: c, d } );

		}
		found.sort( ( a, b ) => a.d - b.d || a.k - b.k );
		for ( const f of found ) yield f.k;
		done = reach * reach;

	}

}

/** Put n of a kind from a holder down on the ground at a point: on the cell there while it takes
 * them, then on the nearest cells that can (`dropCells`): a cell with a pile of the same kind takes
 * what its room allows, a free one starts a pile. The caller checked the holder holds them. */
export function dropAt( sim: Sim, from: Holder, at: Vec2, kind: string, n: number ): void {

	const each = weightOfKind( kind );
	let left = n;
	for ( const k of dropCells( sim, sim.grid.indexAt( at.x, at.z ) ) ) {

		let pile = pileAt( sim, k );
		if ( pile && pileKind( pile ) !== kind ) continue;
		const fits = Math.min( left, Math.floor( ( PILE_CAPACITY - ( pile ? weightOf( pile.items ) : 0 ) ) / each ) );
		if ( fits <= 0 ) continue;
		if ( ! pile ) sim.state.piles.push( pile = newPile( sim, k ) );
		transfer( sim, from, pileStore( pile ), kind, fits );
		left -= fits;
		if ( left === 0 ) return;

	}
	throw new Error( `Nowhere left to lay ${ left } ${ kind }` );

}

/** Everything a holder holds put down at a point, kind by kind in its order (an islander dying). */
export function dropAll( sim: Sim, from: Holder, at: Vec2 ): void {

	for ( const kind of Object.keys( from.items ) ) dropAt( sim, from, at, kind, count( from.items, kind ) );

}

// a new, empty pile on cell k, its id the next one (SimState.systems.piles.made)
function newPile( sim: Sim, k: number ): PileState {

	const made = ++ sim.state.systems.piles.made;
	return { id: `pile${ made }`, x: sim.grid.centreX( k ), z: sim.grid.centreZ( k ), items: {} };

}

function pilePlace( sim: Sim, pile: PileState ): Place {

	const grid = sim.grid, cols = grid.cols, k = grid.indexAt( pile.x, pile.z );
	const ci = k % cols, cj = ( k - ci ) / cols;
	const near: number[] = [];
	for ( let j = cj - PILE_REACH; j <= cj + PILE_REACH; j ++ ) for ( let i = ci - PILE_REACH; i <= ci + PILE_REACH; i ++ ) if ( grid.inBounds( i, j ) ) near.push( j * cols + i );
	return {
		id: pile.id,
		kind: 'pile',
		reaches: ( c ) => near.includes( c ),
		near: () => near,
		distance: ( q ) => planar( q.x - pile.x, q.z - pile.z ),
		shows: () => ( { items: { ...pile.items } } ),
		options: optionsAt( 'pile', pile ),
	};

}

/** The piles as places (places.ts). */
export function piles( sim: Sim ): Place[] {

	return sim.state.piles.map( ( p ) => pilePlace( sim, p ) );

}

/** The pile with an id as a place, or null (places.ts `placeById`). */
export function pileById( sim: Sim, id: string ): Place | null {

	const pile = sim.state.piles.find( ( p ) => p.id === id );
	return pile ? pilePlace( sim, pile ) : null;

}
