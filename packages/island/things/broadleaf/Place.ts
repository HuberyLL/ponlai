import { hash3i, mulberry32 } from '../../../render/data.ts';
import { groveAt } from '../../world/BambooGroves.ts';
import { inlandDepth } from '../../world/Terrain.ts';
import type { PlacedThing, ThingGround, ThingSite } from '../Placed.ts';
import { clearOfGroves, drawn, landArea, range } from '../Planting.ts';

// Where the broadleaf trees stand, and what the rest of the island asks of them.
//
// Lone trees on the open meadow, landmarks far apart. One per `per` m² of the land (`least` to
// `most`), each standing `inland` m in from the coast (off its walk, WalkLoop.ts), `clear` m clear of
// every grove and `apart` m from the others. Parked while their look is reworked: `most` 0 places
// none (and so no ferns under their crowns: arranged/Shade.ts). When they come back they need a
// `canopy` for the woods' skirt and the outcrops to keep to, which then lays their shade too, and a
// `crown` for the birds to fly over.

const TREES = {
	per: 2000, least: 0, most: 0, inland: 7, clear: 10, apart: 26, lattice: 2,
	scale: [ 0.85, 1.1 ] as const, prototypes: 3,
};

function place( ground: ThingGround ): ThingSite[] {

	const T = TREES, trees: ThingSite[] = [], candidates: { x: number; z: number; rank: number }[] = [];
	const count = Math.min( T.most, Math.max( T.least, Math.round( landArea( ground ) / T.per ) ) );
	ground.lattice( T.lattice, ( i, j ) => {

		const x = ( i + 0.5 ) * T.lattice, z = ( j + 0.5 ) * T.lattice;
		if ( inlandDepth( ground.terrain, x, z ) < T.inland || ! ground.onTop( x, z, 1 ) || groveAt( x, z ) > 0 ) return;
		if ( clearOfGroves( x, z, T.clear * 0.5 ) && clearOfGroves( x, z, T.clear ) ) candidates.push( { x, z, rank: hash3i( i, j, 7411 ) } );

	} );
	candidates.sort( ( a, b ) => a.rank - b.rank );
	for ( const { x, z, rank } of candidates ) {

		if ( trees.length >= count ) break;
		if ( trees.some( ( t ) => Math.hypot( t.x - x, t.z - z ) < T.apart ) ) continue;
		ground.keep( x, z );
		trees.push( { x, y: ground.height( x, z ), z, ...drawn( mulberry32( ( rank * 4294967296 ) >>> 0 ), T ) } );

	}
	return trees;

}

export const broadleaf: PlacedThing = {
	name: 'broadleaf',
	room: 9,
	place,
	grow: ( rng ) => drawn( rng, TREES ),
	trunk: { r: 0.55, beach: false },
	bed: {
		row: 0, width: 11, spacing: 9,
		// the single the first prototype, upright and unscaled; the patch a ring of the prototypes in
		// turn, each turned, scaled and tinted by its number's stream, their crowns meeting as a stand's
		lay( { one, patch, seat, stream } ) {

			const trees: ThingSite[] = [ { ...seat( one.x, one.z ), yaw: 0, scale: 1, prototype: 0, tint: 0.5 } ], n = TREES.prototypes, radius = 4;
			for ( let k = 0; k < n; k ++ ) {

				const rng = stream( k, 2000 ), a = k / n * Math.PI * 2 + rng();
				trees.push( { ...seat( patch.x + Math.cos( a ) * radius, patch.z + Math.sin( a ) * radius ), yaw: rng() * Math.PI * 2, scale: range( TREES.scale, rng() ), prototype: k, tint: rng() } );

			}
			return trees;

		},
	},
};
