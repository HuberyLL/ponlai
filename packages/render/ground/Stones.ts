// Loose stones: a kind's stone grown at a length of its own.
//
// A stone a third as long is broken from cracks a third as far apart, so its cuts go with its length. What
// weather does to it does not: grain, pits and worn edges have the size they have on any rock, until the stone
// itself is no larger.
import { bodyOf, halfOf, type Stone } from './Body.ts';
import { eased, sized } from './Fit.ts';
import type { GroundNumbers } from './Ground.ts';
import { reliefReach } from './Relief.ts';
import { type RockMesh, growRock } from './Rock.ts';
import { skinOf } from './Skin.ts';
import { unloosed } from './Whole.ts';

/** Grows one stone `length` metres long, its middle at 0. */
export function growStone( kind: GroundNumbers, length: number, seed: number ): RockMesh {

	const from = kind.body as Stone, k = length / 2 / from.half[ 0 ], body: Stone = { ...from, half: [ from.half[ 0 ] * k, from.half[ 1 ] * k, from.half[ 2 ] * k ] }, half = halfOf( body, seed );
	const least = Math.min( ...half ), { fresh, worn } = kind.rock.wear, wear = { ...kind.rock.wear, fresh: Math.min( fresh, 0.1 * least ), worn: Math.min( worn, 0.3 * least ) };
	// (a large one is looked at from as near as a small one)
	const h = Math.min( length / 56, least / 7, Math.max( 0.005, length / 140 ) ), cells = half.map( ( v ) => Math.ceil( v * 1.25 / h ) + 1 );
	const box = [ - cells[ 0 ], - cells[ 1 ], - cells[ 2 ], 2 * cells[ 0 ], 2 * cells[ 1 ], 2 * cells[ 2 ] ] as const, mass = sized( kind.rock.mass, k ), relief = eased( kind.rock.relief, 1.2 * least / ( reliefReach( kind.rock.relief ) || 1 ) );
	// (a stone that would lose all its blocks is one that has none)
	for ( const m of [ mass, { ...mass, cuts: [], trim: 0 } ] ) {

		const mesh = growRock( { ...kind.rock, wear, relief, mass: m }, bodyOf( body, seed ), skinOf( kind.skin, seed ), seed, h, box, 2 );
		if ( mesh ) return unloosed( mesh, cells.flatMap( ( c ) => [ - c * h, c * h ] ), 0 );

	}
	throw new Error( `a '${ kind.name }' ${ length } m long is too thin to grow` );

}
