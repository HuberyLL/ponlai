// A loose stone grown with so many cells along its length: the ground's own stones ( packages/render/ground/Stones.ts ), coarser for those that lie far off.
import { bodyOf, halfOf } from '../../../packages/render/ground/Body.ts';
import { eased, sized } from '../../../packages/render/ground/Fit.ts';
import { reliefReach } from '../../../packages/render/ground/Relief.ts';
import { growRock } from '../../../packages/render/ground/Rock.ts';
import { skinOf } from '../../../packages/render/ground/Skin.ts';

export function stoneMesh( kind, length, seed, along ) {

	const from = kind.body, k = length / 2 / from.half[ 0 ], body = { ...from, half: from.half.map( ( v ) => v * k ) }, half = halfOf( body, seed );
	const least = Math.min( ...half ), { fresh, worn } = kind.rock.wear, wear = { ...kind.rock.wear, fresh: Math.min( fresh, 0.1 * least ), worn: Math.min( worn, 0.3 * least ) };
	const mass = sized( kind.rock.mass, k ), relief = eased( kind.rock.relief, 1.2 * least / ( reliefReach( kind.rock.relief ) || 1 ) );
	// (a stone that is lost between so few cells is grown with more; one that would lose all its blocks is one that has none)
	for ( let h = Math.min( length / along, least / Math.max( 2, along / 8 ) ), tries = 0; tries < 4; tries ++, h /= 1.6 ) for ( const m of [ mass, { ...mass, cuts: [], trim: 0 } ] ) {

		const cells = half.map( ( v ) => Math.ceil( v * 1.25 / h ) + 1 ), box = [ ...cells.map( ( c ) => - c ), ...cells.map( ( c ) => 2 * c ) ], mesh = growRock( { ...kind.rock, wear, relief, mass: m }, bodyOf( body, seed ), skinOf( kind.skin, seed ), seed, h, box, 1 );
		if ( mesh ) return mesh;

	}
	throw new Error( `a '${ kind.name }' ${ length } m long is too thin to grow` );

}
