// The places a game check needs, found on whatever island it stands on by the island's own data.
//
// A check says what kind of place it needs (bushes with room for a fire, a tree out of its sight, a
// spot away from the sea) and these look for it, always in the same order: what grows in the
// roster's order, ground by its cells nearest a point first, the first cell of two as near. So a run
// repeats exactly, and an island without such a place fails with what was looked for, not with a
// sentence that reads otherwise. A module; it is no command of its own.
import { reachable } from '../../packages/game/sim/resources.ts';

/** metres between two points of the ground */
export const gap = ( a, b ) => Math.hypot( a.x - b.x, a.z - b.z );

/** The centre of the open cell of the main ground nearest `p` of those that fit; `what` names such a
 * place for the failure. */
export function groundWhere( sim, p, what, fits ) {

	const { grid } = sim;
	let best = null, least = Infinity;
	for ( let k = 0; k < grid.open.length; k ++ ) {

		if ( grid.region[ k ] !== grid.main ) continue;
		const at = grid.centreOf( k ), d = gap( at, p );
		if ( d < least && fits( at ) ) [ best, least ] = [ at, d ];

	}
	if ( ! best ) throw new Error( `the island has no ${ what }` );
	return best;

}

/** The first of a kind that can be walked to and fits, in the roster's order, or nearest `p` first
 * where one is given; `what` as above. */
export function growingWhere( sim, kind, what, fits, p = null ) {

	const list = sim.resources.list.filter( ( r ) => r.kind === kind && reachable( sim, r ) );
	if ( p ) list.sort( ( a, b ) => gap( a, p ) - gap( b, p ) );
	const found = list.find( fits );
	if ( ! found ) throw new Error( `the island has no ${ what }` );
	return found;

}

/** The share of the ground within `r` metres of a point that is open: how much room there is to build
 * on. */
export function roomAt( sim, p, r ) {

	const { grid } = sim, n = Math.ceil( r / grid.size ), k = grid.indexAt( p.x, p.z );
	let all = 0, open = 0;
	for ( let j = - n; j <= n; j ++ ) for ( let i = - n; i <= n; i ++ ) {

		if ( Math.hypot( i, j ) * grid.size > r ) continue;
		all ++;
		if ( grid.region[ k + j * grid.cols + i ] === grid.main ) open ++;

	}
	return open / all;

}

/** One of a kind and one of another, at least `apart` metres between them, the two with the most
 * room to build within `r` metres of each (of the worse of the two), of those that fit. */
export function apartWithRoom( sim, kind, other, apart, r, fits = () => true ) {

	const of = ( name ) => sim.resources.list.filter( ( x ) => x.kind === name && reachable( sim, x ) ).map( ( x ) => ( { x, room: roomAt( sim, x, r ) } ) );
	const ones = of( kind ), others = of( other );
	let best = null, most = 0;
	for ( const a of ones ) for ( const b of others ) {

		const room = Math.min( a.room, b.room );
		if ( room > most && gap( a.x, b.x ) >= apart && fits( a.x, b.x ) ) [ best, most ] = [ [ a.x, b.x ], room ];

	}
	if ( ! best ) throw new Error( `the island has no ${ kind } and ${ other } ${ apart } m apart with room beside each` );
	return best;

}
