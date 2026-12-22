import type { Grid } from '../grid.ts';
import { knowsCell } from '../known.ts';
import { planar } from '../maths.ts';
import type { Place } from '../places.ts';
import { optionsAt, register } from '../registry.ts';
import type { Sim } from '../Sim.ts';
import type { Villager } from '../types.ts';

// The sea, as a place to walk down to: the beaches along the water, all of them one place.
//
// The sea's edge is one place by the id `sea`, wherever it is reached, which shows nothing: an
// islander goes down to it (actions.ts `approach`) from anywhere on the island. What it offers is
// the options registered at `sea`; there are none.
//
// Where it is follows from the ground alone. Walkable ground ends in front of the water, on a beach
// low (WorldShapes.ts `walkableAt`) and on a cliff or a bank high up; the edge is the band of ground
// within a walk of BAND from a low end, so the top of a steep bank above a beach is no part of it,
// however near. A lagoon's beach is one like any other. An island with no beach has no low end, and
// there it is the band along the high one. An islander goes down to what it has seen of it
// (known.ts), and has it for a place to go to once it has seen any.

export const SEA = 'sea';
/** walkable ground that ends below this height (m) ends at a beach's water */
const LOW = 0.5;
/** how far a walk from where the ground ends one is still at the sea (m) */
const BAND = 2;

/** where the ground ends, and the cells of the band along it (`at`: a byte per cell) */
interface Edge { ends: number[]; cells: number[]; at: Uint8Array }

// (per island top, which no rule changes: the place is built anew each time it is looked up)
const edges = new WeakMap<Uint8Array, Edge>();

function edgeOf( grid: Grid ): Edge {

	const known = edges.get( grid.top );
	if ( known ) return known;
	const { top, cols, size } = grid, rim: number[] = [];
	// (the walkable ground keeps clear of the grid's own border)
	for ( let k = cols; k < top.length - cols; k ++ ) if ( top[ k ] && ! ( top[ k - 1 ] && top[ k + 1 ] && top[ k - cols ] && top[ k + cols ] ) ) rim.push( k );
	const low = rim.filter( ( k ) => grid.height( grid.centreX( k ), grid.centreZ( k ) ) < LOW ), ends = low.length > 0 ? low : rim;
	const at = new Uint8Array( top.length );
	for ( const k of ends ) at[ k ] = 1;
	for ( let last = ends, walked = size; walked <= BAND; walked += size ) {

		const next: number[] = [];
		for ( const k of last ) for ( const to of [ k - 1, k + 1, k - cols, k + cols ] ) if ( top[ to ] && ! at[ to ] ) {

			at[ to ] = 1;
			next.push( to );

		}
		last = next;

	}
	const cells: number[] = [];
	for ( let k = 0; k < at.length; k ++ ) if ( at[ k ] ) cells.push( k );
	const edge = { ends, cells, at };
	edges.set( top, edge );
	return edge;

}

function sea( sim: Sim, body?: Villager ): Place {

	const { grid } = sim, edge = edgeOf( grid );
	return {
		id: SEA,
		kind: SEA,
		reaches: ( k ) => k >= 0 && edge.at[ k ] === 1,
		near: () => body ? edge.cells.filter( ( k ) => knowsCell( sim, body, k ) ) : edge.cells,
		distance: ( p ) => edge.ends.reduce( ( d, k ) => Math.min( d, planar( grid.centreX( k ) - p.x, grid.centreZ( k ) - p.z ) ), Infinity ),
		shows: () => null,
		options: optionsAt( SEA, null ),
	};

}

register( { places: [ { id: SEA, all: ( sim ) => [ sea( sim ) ], byId: ( sim, id, body ) => id === SEA ? sea( sim, body ) : null, knownTo: ( sim, body ) => edgeOf( sim.grid ).cells.some( ( k ) => knowsCell( sim, body, k ) ) } ] } );
