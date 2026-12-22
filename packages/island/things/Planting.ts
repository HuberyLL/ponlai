import { hash3i, mulberry32 } from '../../render/data.ts';
import { GROUND_CELL, LAND } from '../world/LandLattice.ts';
import { inlandDepth } from '../world/Terrain.ts';
import type { PlacedThing, ThingBed, ThingFoot, ThingGround, ThingResource, ThingSite } from './Placed.ts';
import { GROVES, groveAt } from './bamboo/Groves.ts';

// What the things' placements share: the draws, the way round the groves, a plain plant's numbers.
//
// Every place is drawn from a hash of its world lattice's cell and the land's fields alone (`stream`,
// `range`), the same on every load of one world and for any land. Most plants have no numbers of
// their own beyond a site's: `drawn` draws one, and `plainPlant` makes what such a kind says of
// itself (things/Placed.ts `grow`, `bed`). Plain numbers and no three.js.

/** A range's least and most. */
export type Range = readonly [ number, number ];
/** The value `t` (0..1) of the way through a range. */
export const range = ( r: Range, t: number ) => r[ 0 ] + ( r[ 1 ] - r[ 0 ] ) * t;
/** The generator of a world lattice's cell ( i, j ), its own for each `salt`. */
export const stream = ( i: number, j: number, salt: number ) => mulberry32( ( hash3i( i, j, salt ) * 4294967296 ) >>> 0 );

/** A site's numbers but its foot. */
export type Grown<S extends ThingFoot = ThingSite> = Omit<S, 'x' | 'y' | 'z'>;

/** A plant's turn, scale, prototype and seed, drawn in this order: its scale at `size` (0..1) of the
 * range, drawn if not given. */
export const drawn = ( rng: () => number, { scale, prototypes }: { scale: Range; prototypes: number }, size?: number ): Grown =>
	( { yaw: rng() * Math.PI * 2, scale: range( scale, size ?? rng() ), prototype: Math.floor( rng() * prototypes ), tint: rng() } );

/** What a kind whose plants are `drawn` says of itself: how one grows, and its bed: a single of the
 * first prototype, unscaled, and a patch of radius `patch` on a lattice of `step` m, each point
 * strayed by `jitter` of it, on the streams from `salt`. */
export function plainPlant( numbers: { scale: Range; prototypes: number }, { patch, step, jitter, salt, ...bed }: Omit<ThingBed<ThingSite>, 'lay'> & { patch: number; step: number; jitter: number; salt: Range } ) {

	return {
		grow: ( rng: () => number, size?: number ) => drawn( rng, numbers, size ),
		bed: {
			...bed,
			lay( { one, patch: at, seat, stream } ) {

				const plants: ThingSite[] = [ { ...seat( one.x, one.z ), yaw: 0, scale: 1, prototype: 0, tint: 0.5 } ], n = Math.ceil( patch / step );
				for ( let j = - n; j <= n; j ++ ) for ( let i = - n; i <= n; i ++ ) {

					const rng = stream( i + salt[ 0 ], j + salt[ 1 ] );
					const x = at.x + ( i + jitter * ( rng() - 0.5 ) ) * step, z = at.z + ( j + jitter * ( rng() - 0.5 ) ) * step;
					if ( Math.hypot( x - at.x, z - at.z ) <= patch ) plants.push( { ...seat( x, z ), ...drawn( rng, numbers ) } );

				}
				return plants;

			},
		},
	} satisfies Pick<PlacedThing, 'grow' | 'bed'>;

}

const groundCell = ( v: number ) => Math.floor( ( v + LAND.half ) / GROUND_CELL );
/** What people take one by one: each plant a resource of its own, named by its foot's cell of the
 * game's ground (every plant's room is wider than a cell, so a cell holds at most one of a kind). */
export const single: ThingResource<ThingSite> = {
	clumped: false,
	size: ( { scale } ) => scale,
	gather: ( feet ) => feet.map( ( { x, z }, n ) => ( { i: groundCell( x ), j: groundCell( z ), members: [ n ] } ) ),
};

const AROUND = [ 0, 1, 2, 3, 4, 5, 6, 7 ].map( ( k ) => [ Math.cos( k * Math.PI / 4 ), Math.sin( k * Math.PI / 4 ) ] );
/** Whether no grove stands at ( x, z ), nor `r` m from it. */
export const clearOfGroves = ( x: number, z: number, r: number ) => groveAt( x, z ) === 0 && AROUND.every( ( [ cx, cz ] ) => groveAt( x + cx * r, z + cz * r ) === 0 );

/** The land's area (m²), on a lattice of 2 m. */
export function landArea( { terrain, lattice }: ThingGround ): number {

	let cells = 0;
	lattice( 2, ( i, j ) => {

		if ( inlandDepth( terrain, ( i + 0.5 ) * 2, ( j + 0.5 ) * 2 ) > 0 ) cells ++;

	} );
	return cells * 4;

}

// the way out of the groves at ( x, z ) (unit, or null where they are flat)
function outOfGroves( x: number, z: number ): { x: number; z: number } | null {

	const e = 0.5, gx = groveAt( x + e, z ) - groveAt( x - e, z ), gz = groveAt( x, z + e ) - groveAt( x, z - e ), l = Math.hypot( gx, gz );
	return l > 1e-4 ? { x: - gx / l, z: - gz / l } : null;

}

// a grove's edge, by the groves' density there, and the tries a cell has to find it
const EDGE = { density: [ 0.02, 0.6 ] as Range, tries: 32 };

/** Groups of a few along the groves' open edges: each cell of a world lattice (`cell` m) looks for a
 * point on a grove's edge and, by its own draw (`chance`), starts a group there: `clumps` places along
 * the edge, `spread` m apart give or take half of `jitter`, each `out` m out from it (down the
 * density's slope), handed to `place` with the cell's generator. */
export function alongGroves( { terrain, lattice }: ThingGround, E: { salt: number; cell: number; chance: number; clumps: Range; spread: number; jitter: number; out: Range }, place: ( x: number, z: number, rng: () => number ) => void ): void {

	lattice( E.cell, ( i, j ) => {

		const rng = stream( i, j, E.salt );
		if ( rng() >= E.chance ) return;
		let at: { x: number; z: number; out: { x: number; z: number } } | null = null;
		for ( let t = 0; t < EDGE.tries && ! at; t ++ ) {

			const x = ( i + rng() ) * E.cell, z = ( j + rng() ) * E.cell, d = groveAt( x, z ), out = outOfGroves( x, z );
			if ( d >= EDGE.density[ 0 ] && d <= EDGE.density[ 1 ] && out && inlandDepth( terrain, x, z ) >= GROVES.ring[ 0 ] ) at = { x, z, out };

		}
		if ( ! at ) return;
		const n = Math.round( range( E.clumps, rng() ) );
		for ( let k = 0; k < n; k ++ ) {

			// along the edge and a little out from it
			const along = ( k - ( n - 1 ) / 2 ) * E.spread + ( rng() - 0.5 ) * E.jitter, outward = range( E.out, rng() );
			place( at.x - at.out.z * along + at.out.x * outward, at.z + at.out.x * along + at.out.z * outward, rng );

		}

	} );

}
