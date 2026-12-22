import { cellsWithin } from '../ground.ts';
import { planar } from '../maths.ts';
import type { Place } from '../places.ts';
import { register } from '../registry.ts';
import type { Sim } from '../Sim.ts';

// A spot of open ground, as a place to walk to: where a look round goes (actions.ts `explore`).
//
// Walking goes to a place, by its id (../actions.ts `go`), and a look round goes to where nothing
// is known to be. So a cell of the ground grid is a place by the id `spot:<cell>`, stood at from
// anywhere within REACH of its middle, which shows nothing and offers nothing. It is made from its
// id alone: no list of places holds one, so nobody perceives any.

const SPOT = 'spot';
/** standing within this distance (m) of a spot's middle is standing at it */
const REACH = 1;

/** The id of the spot at a cell. */
export const spotAt = ( cell: number ): string => `${ SPOT }:${ cell }`;

function spotById( sim: Sim, id: string ): Place | null {

	const cell = Number( /^spot:(\d+)$/.exec( id )?.[ 1 ] ?? - 1 ), { grid } = sim;
	if ( cell < 0 || cell >= grid.open.length ) return null;
	const p = grid.centreOf( cell ), cells = cellsWithin( grid, p, REACH );
	return { id, kind: SPOT, reaches: ( k ) => cells.includes( k ), near: () => cells, distance: ( q ) => planar( q.x - p.x, q.z - p.z ), shows: () => null, options: {} };

}

register( { places: [ { id: SPOT, all: () => [], byId: spotById } ] } );
