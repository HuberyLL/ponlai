// A house of the first builders long after the last one went: the same skeletons and the same lists, a state they are in
// and what has come to live on them ( green/Planting.ts ). Nothing here is laid for a ruin alone.
import { bones, box } from '../../../../packages/render/building.ts';
import { about } from '../green/Others.ts';
import type { GreenPlace } from '../green/Place.ts';
import { stoneFields } from './Between.ts';

/** The house of reef stone and the walls round its fields: the straw has blown off and most of the poles have come down, the walls stand as high as the wind left them, creepers from one field to the next. */
export function leftReef(): GreenPlace {

	const ground = bones( { floors: [ { as: 'floor', corners: box( 60, 50, [ 0, 0 ] ), holes: [], top: - 0.01, thick: 0.3, way: [ 1, 0, 0 ], of: 'garden' } ] } );
	return { climate: 'warm', seed: 4, parts: [ { by: 'reef house', house: stoneFields(), decay: { crooked: 0.25, lean: [ 0.01, 0 ], worn: 0.95, fallen: 0.42 } }, { by: 'garden', house: ground } ],
		green: [ { on: [ 'reef house' ], much: 0.7, wild: 1, step: 0.3 }, about( 'left', 'warm', ( x, z ) => Math.abs( x - 2 ) < 17 && z > - 9 && z < 15, 1 ) ] };

}
