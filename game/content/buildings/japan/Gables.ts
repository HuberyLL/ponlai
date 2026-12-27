// The gables that stand on a roof's side: what a castle's keep, a temple's front and the door of an inn are known by.
//
// Each is a small roof of its own whose ridge comes out of the greater one, straight like any gable or in one curve
// that swells over the middle and runs out level to both ends. Whoever sets it on a roof marries the two; where the
// one ends under the other there is a valley, as under any two roofs that meet.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Skeleton, bones, heightOf, moved, rectangle, roofOver } from '../../../../packages/render/building.ts';

export interface GableOn {
	/** from eave to eave, how far back its ridge goes, how high that is over the eaves */
	wide: number; long: number; rise: number;
	/** one curve over the middle, level at both ends */
	curved?: boolean;
	/** how far the eaves and the front of the roof hang out */
	eave?: number; over?: number;
	/** what lies on its rafters */
	laid?: number;
	/** what the wall under it is called; '': there is none */
	of?: string;
	/** boards lie under the front of its roof and stand under its wall, where the greater roof has made way for it: else the sun falls through there on the wall below */
	shuts?: boolean;
}
/** A gable. `at`: the middle of the line its front wall stands on, as high as its eaves; `out`: which way it looks, quarters from the front to the right. */
export function gable( at: Readonly<Vec>, out: 0 | 1 | 2 | 3, { wide, long, rise: high, curved = false, eave = curved ? 0.02 : 0.35, over = 0.45, laid = 0.16, of = 'gable', shuts = false }: GableOn ): Skeleton {

	const half = wide / 2, whole = half + eave, slope = high / half, rise = curved ? Array.from( { length: 13 }, ( _, i ) => { const u = i / 12; return [ - eave + whole * u, high * u * u * ( 3 - 2 * u ) ] as const; } ) : [ [ - eave, - eave * slope * 0.9 ], [ 0, 0 ], [ 0.5 * half, 0.47 * high ], [ half, high ] ] as const;
	const sides = roofOver( rectangle( long, wide ), 0, rise, { as: 'gables', over }, { out: 0, up: 0, reach: 0 }, { corner: 0, over: 1 } ).map( ( s ) => ( { ...s, single: true } ) ), height = heightOf( rise ), m = 24;
	const house = bones( {
		bars: shuts ? ( [ [ long / 2 + over / 2 - 0.06, - 0.26, 0.06, over ], [ long / 2 - 0.08, - 0.14, 0.3, 0.08 ] ] as const ).map( ( [ x, y, tall, broad ] ) => ( { as: 'beam', from: [ x, y, 0.1 - half ], to: [ x, y, half - 0.1 ], high: tall, wide: broad } ) ) : [],
		roofs: [ { of: of || 'gable', sides, closing: 'gables', purlins: curved ? [ 0.12 * whole, 0.55 * whole, half ] : [ 0, 0.5 * half, half ], rafter: 0.06, thick: 0.06 + laid } ],
		walls: of ? [ { as: 'pediment', of, from: [ long / 2 - 0.08, 0, half ], to: [ long / 2 - 0.08, 0, - half ], thick: 0.1, out: [ 1, 0, 0 ], head: Array.from( { length: m + 1 }, ( _, q ) => { const a = wide * q / m; return [ a, Math.max( 0.01, height( half - Math.abs( a - half ) ) - 0.02 ) ] as const; } ) } ] : [],
	} );
	// (its front wall stands on the line it is told; from there the ridge goes back)
	const turn = [ - Math.PI / 2, 0, Math.PI / 2, Math.PI ][ out ], back = long / 2, way = [ [ 0, 1 ], [ 1, 0 ], [ 0, - 1 ], [ - 1, 0 ] ][ out ];
	return moved( house, [ at[ 0 ] - way[ 0 ] * back, at[ 1 ], at[ 2 ] - way[ 1 ] * back ], turn );

}
