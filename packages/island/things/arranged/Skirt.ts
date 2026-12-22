import { fbm2 } from '../../../render/data.ts';
import { GROVES, groveAt, outsideGroves } from '../../world/BambooGroves.ts';
import { inlandDepth } from '../../world/Terrain.ts';
import { heliconia } from '../heliconia/Place.ts';
import type { ArrangedGround, PlacedThing } from '../Placed.ts';
import { stream } from '../Planting.ts';
import { shrub } from '../shrub/Place.ts';
import { strelitzia } from '../strelitzia/Place.ts';

// The woods' skirt: shrubs, with heliconias and strelitzias by the groves, round every wood.
//
// In a band `out` m beyond every grove's edge and every canopy, the larger nearer the wood, broken by a
// low noise; so the woods step down to the meadow rather than rising from it bare. No ferns there: in
// the sun a fern seen from above reads as a dark star on the grass.
//
// Each cell of a lattice of `cell` m has a point: where it lies `out` m beyond the nearest canopy (a
// grove's edge less `grove` m, its culms' lean and leaves, or a crown's reach) and the noise (`gaps`:
// wavelength m, the level over which the skirt grows) does not leave it open, it is planted by its own
// draw (`chance`, falling to `far` of it at the skirt's outer side): within `near` m of the canopy the
// larger shrubs (and by a grove, `heliconia` of them heliconias), beyond it the smaller (and by a
// grove, `strelitzia` of them strelitzias).

const SKIRT = {
	cell: 1.3, out: [ 1, 3 ] as const, grove: 2, gaps: { scale: 9, over: - 0.3 }, chance: 1, far: 0.7, near: 1.8,
	heliconia: 0.3, strelitzia: 0.2,
};

export function skirt( { terrain, lattice, canopies, onTop, plant }: ArrangedGround ): void {

	const K = SKIRT;
	lattice( K.cell, ( i, j ) => {

		const rng = stream( i, j, 7741 );
		const x = ( i + 0.15 + 0.7 * rng() ) * K.cell, z = ( j + 0.15 + 0.7 * rng() ) * K.cell, draw = rng();
		const grove = outsideGroves( x, z ) - K.grove;
		const crown = canopies.reduce( ( m, c ) => Math.min( m, Math.hypot( c.x - x, c.z - z ) - c.reach ), Infinity );
		const out = Math.min( grove, crown ), share = ( out - K.out[ 0 ] ) / ( K.out[ 1 ] - K.out[ 0 ] );
		if ( share < 0 || share > 1 || groveAt( x, z ) > 0 || inlandDepth( terrain, x, z ) < GROVES.ring[ 0 ] ) return;
		if ( fbm2( x / K.gaps.scale - 31.7, z / K.gaps.scale + 17.3, 2 ) < K.gaps.over || draw >= K.chance * ( 1 - ( 1 - K.far ) * share ) ) return;
		const kind = rng(), near = out < K.near;
		const stand = ( thing: PlacedThing & Required<Pick<PlacedThing, 'grow'>>, size?: number ) => {

			const own = thing.grow( rng, size );
			if ( onTop( x, z, 0.8 ) ) plant( thing, x, z, own );

		};
		if ( near && grove < crown && kind < K.heliconia ) stand( heliconia );
		else if ( ! near && grove < crown && kind < K.strelitzia ) stand( strelitzia );
		else stand( shrub, near ? 0.45 + 0.55 * rng() : 0.55 * rng() );

	} );

}
