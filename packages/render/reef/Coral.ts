// A coral, a sponge, an anemone or a shell: every kind's numbers go through `growCoral`, and the same
// seed always gives the same one.
import { mulberry32 } from '../util/noise.ts';
import { mix } from '../vegetation/grown/Axis.ts';
import { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import type { Span } from '../vegetation/grown/Ring.ts';
import { type Ball, growBall } from './Ball.ts';
import { type Bush, growBush } from './Bush.ts';
import { type Cluster, growCluster } from './Cluster.ts';
import { Colony, addPart } from './Colony.ts';
import { type Fan, growFan } from './Fan.ts';
import { type Plate, growPlate } from './Plate.ts';
import { type Sheets, growSheets } from './Sheets.ts';
import { type Clam, type Scallop, growClam, growScallop } from './Shell.ts';
import { type Small, addSmall } from './Small.ts';
import type { ReefSurface } from './Surface.ts';
import { type Thicket, growThicket } from './Thicket.ts';

/** A single one of what else stands in numbers. */
export interface Lone { form: 'lone'; member: Small; size: Span }

/** The numbers of a shape alone. */
export type Shape = Thicket | Plate | Ball | Sheets | Cluster | Fan | Bush | Scallop | Clam | Lone;
export type CoralNumbers = { name: string; surfaces: Record<string, ReefSurface> } & Shape;

export function growCoral( numbers: Shape, seed: number ): Colony {

	switch ( numbers.form ) {

		case 'thicket': return growThicket( numbers, seed );
		case 'plate': return growPlate( numbers, seed );
		case 'ball': return growBall( numbers, seed );
		case 'sheets': return growSheets( numbers, seed );
		case 'cluster': return growCluster( numbers, seed );
		case 'fan': return growFan( numbers, seed );
		case 'bush': return growBush( numbers, seed );
		case 'scallop': return growScallop( numbers, seed );
		case 'clam': return growClam( numbers, seed );
		case 'lone': {

			const colony = new Colony(), rng = mulberry32( seed ), one = new GrownMesh();
			addSmall( one, numbers.member, rng );
			addPart( colony.mesh, one, [ 0, 0, 0 ], [ 0, 1, 0 ], [ 1, 0, 0 ], mix( numbers.size[ 0 ], numbers.size[ 1 ], rng() ) );
			return colony;

		}

	}

}
