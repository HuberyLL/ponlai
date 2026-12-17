import type { Grid } from './grid.ts';
import { planar } from './maths.ts';
import type { Vec2 } from './types.ts';

// What the game reads off the island's ground: the cells near a point, and clearance.
//
// What the game reads off the island's ground for its places (places.ts): the cells within a
// distance of a point, and whether a patch of ground is clear for something to stand on it.
// Everything derives from the grid (the world's own island and obstacles), never from coordinates
// placed by hand, so any island gets the same rules.

/** open ground a building needs round the ground it blocks (m), for clearAround */
export const CLEAR_RING = 1.0;

/** The cell indices whose centres lie within r of a point (on the grid). */
export function cellsWithin( grid: Grid, p: Vec2, r: number ): number[] {

	const out: number[] = [];
	const i0 = Math.floor( ( p.x - r - grid.x0 ) / grid.size ), i1 = Math.floor( ( p.x + r - grid.x0 ) / grid.size );
	const j0 = Math.floor( ( p.z - r - grid.z0 ) / grid.size ), j1 = Math.floor( ( p.z + r - grid.z0 ) / grid.size );
	for ( let j = j0; j <= j1; j ++ ) for ( let i = i0; i <= i1; i ++ ) {

		if ( ! grid.inBounds( i, j ) ) continue;
		const k = j * grid.cols + i;
		if ( planar( grid.centreX( k ) - p.x, grid.centreZ( k ) - p.z ) <= r ) out.push( k );

	}
	return out;

}

/**
 * Whether all the ground within r of a point is open main ground. Something blocking a disc with
 * such a clear ring round it cannot cut the main ground in two: every way across goes round.
 */
export function clearAround( grid: Grid, p: Vec2, r: number ): boolean {

	const k = grid.indexAt( p.x, p.z );
	if ( k < 0 || grid.region[ k ] !== grid.main ) return false;
	return cellsWithin( grid, p, r ).every( ( c ) => grid.region[ c ] === grid.main );

}
