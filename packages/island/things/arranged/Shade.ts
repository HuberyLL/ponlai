import { fbm2, smoothstep } from '../../../render/data.ts';
import { groveAt } from '../../world/BambooGroves.ts';
import { beachShare, inlandDepth } from '../../world/Terrain.ts';
import { broadleaf } from '../broadleaf/Place.ts';
import { elephantEar } from '../elephantEar/Place.ts';
import { FERNS, fern } from '../fern/Place.ts';
import { monstera } from '../monstera/Place.ts';
import type { ArrangedGround, PageGround } from '../Placed.ts';
import { drawn, range, stream } from '../Planting.ts';

// The shade's plants: monsteras, elephant ears and ferns, low under the woods.
//
// Each kind stands in drifts of its own (`drift`: a low noise per kind, the monsteras and the elephant
// ears where theirs is over `over`, the ferns between them), in two passes. The land's (`shade`): under
// the canopies (things/Placed.ts `canopy`), and in a ring under each broadleaf tree's crown, ferns
// alone. The page's (`edgeShade`), one lattice: just inside a grove's edge (`density`: the groves'
// density, kept by `chance`), and now and then along the top of a cliff, between its edge and the
// coast's walk (`cliff`: at least `inset` m in from the edge by the rim ground and less than `inland`
// m in from the coast), ferns alone, smaller there.

const SHADE = {
	drift: { scale: 11, over: 0 }, // the noise's wavelength (m), and the level over which a kind's holds it
	broadleaf: { count: [ 7, 11 ] as const, ring: [ 1.6, 4.5 ] as const },
	edge: { cell: 1.6, density: [ 0.35, 0.9 ] as const, chance: 0.9 },
	cliff: { inset: 1.2, inland: 5, chance: 0.15, scale: [ 0.7, 1 ] as const },
};

// a shade plant at ( x, z ): a monstera or an elephant ear in its kind's drift, a fern between
function drifted( { onTop, plant }: Pick<ArrangedGround, 'onTop' | 'plant'>, x: number, z: number, rng: () => number ): void {

	const D = SHADE.drift, f = 1 / D.scale, m = fbm2( x * f + 11.3, z * f - 7.9, 2 ), e = fbm2( x * f - 23.1, z * f + 5.4, 2 );
	const thing = m > D.over && m >= e ? monstera : e > D.over ? elephantEar : fern, own = thing.grow( rng );
	if ( thing === fern || onTop( x, z, 0.8 ) ) plant( thing, x, z, own );

}

/** The shade under the crowns. */
export function shade( ground: ArrangedGround ): void {

	const { canopies, sites, onTop, plant } = ground;
	for ( const [ k, { x: cx, z: cz, under } ] of canopies.entries() ) {

		const rng = stream( k, 2, 8807 ), n = Math.round( range( under.count, rng() ) );
		for ( let q = 0; q < n; q ++ ) {

			const a = ( q + rng() ) / n * Math.PI * 2, r = range( under.ring, rng() );
			const x = cx + Math.cos( a ) * r, z = cz + Math.sin( a ) * r;
			if ( onTop( x, z, 1 ) && groveAt( x, z ) === 0 ) drifted( ground, x, z, rng );

		}

	}
	const B = SHADE.broadleaf;
	for ( const [ t, tree ] of sites[ broadleaf.name ]!.entries() ) {

		const rng = stream( t, 0, 8803 ), n = Math.round( range( B.count, rng() ) );
		for ( let k = 0; k < n; k ++ ) {

			const a = ( k + rng() ) / n * Math.PI * 2, r = range( B.ring, rng() );
			const x = tree.x + Math.cos( a ) * r, z = tree.z + Math.sin( a ) * r;
			if ( onTop( x, z, 1 ) ) plant( fern, x, z, fern.grow( rng ) );

		}

	}

}

/** The shade in the groves' edges and the ferns along the cliffs' tops, among the others in one
 * lattice. */
export function edgeShade( ground: PageGround ): void {

	const { terrain, lattice, onTop, plant } = ground, E = SHADE.edge, C = SHADE.cliff;
	lattice( E.cell, ( i, j ) => {

		const rng = stream( i, j, 9901 );
		const x = ( i + 0.15 + 0.7 * rng() ) * E.cell, z = ( j + 0.15 + 0.7 * rng() ) * E.cell, draw = rng();
		const d = groveAt( x, z );
		if ( d >= E.density[ 0 ] && d <= E.density[ 1 ] ) {

			// most likely midway into the edge's shade
			const mid = 1 - Math.abs( ( d - E.density[ 0 ] ) / ( E.density[ 1 ] - E.density[ 0 ] ) * 2 - 1 );
			if ( draw < E.chance * smoothstep( 0, 0.5, mid ) && onTop( x, z, 0.6 ) ) drifted( ground, x, z, rng );
			return;

		}
		if ( draw < C.chance && onTop( x, z, C.inset ) && inlandDepth( terrain, x, z ) < C.inland && beachShare( terrain, x, z ) < 0.3 ) plant( fern, x, z, drawn( rng, { ...FERNS, scale: C.scale } ) );

	} );

}
