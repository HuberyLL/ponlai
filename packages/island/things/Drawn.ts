import type * as THREE from 'three/webgpu';
import type { PlantInstances, Shared, VegetationKind } from '../../render/index.ts';
import { herbDrawn } from '../world/Herbs.ts';
import type { PlacedThing, ThingFoot, ThingSite } from './Placed.ts';
import { bambooDrawn } from './bamboo/Draw.ts';
import { bananaDrawn } from './banana/Draw.ts';
import { broadleafDrawn } from './broadleaf/Draw.ts';
import { elephantEar } from './elephantEar/Place.ts';
import { fernDrawn } from './fern/Draw.ts';
import { heliconia } from './heliconia/Place.ts';
import { monstera } from './monstera/Place.ts';
import { palmDrawn } from './palm/Draw.ts';
import { pineDrawn } from './pine/Draw.ts';
import { shrubDrawn } from './shrub/Draw.ts';
import { strelitzia } from './strelitzia/Place.ts';

// The island's things as drawn: what each hands the scene, and the order the scene draws them in.
//
// The other half of a thing (things/Placed.ts has the first, and what a thing is). The vegetation's
// stage (IslandStages.ts `createVegetation`) builds every thing of `DRAWN` at its sites and keeps what
// was built by the thing's name, where the resources' amounts (world/ResourceView.ts) and the pointer
// (world/ResourceHighlight.ts) find it. A thing's materials are its folder's Materials.ts: an edit of
// that file alone is taken by an open page, which builds the thing again (`rebuildThing`,
// IslandStages.ts), so the look bench shows it without a reload (tools/kit/look.mjs).
//
// What holds for every plant here, and is not said again in its folder:
// - Its leaves draw before the terrain (`renderOrder` -1): the turf they cover then fails the depth
//   test.
// - Its limbs' attributes are interleaved in one buffer: WebGPU binds at most eight vertex buffers to a
//   pipeline.
// - A form built "as tidewater's" is its record value for value, drawn from one stream in tidewater's
//   order (tools/island/verify-plant-shapes.mjs compares the two), with the attributes the wind and the
//   colours need beside it (`vertexValues`).
// - Its wind's yields ( 1 - stiffness ), flutter and rates (render/vegetation/Deform.ts) are starting
//   values, to be set on the plant bed, unless their source is named.

export interface ThingScene { shared: Shared; renderer: THREE.WebGPURenderer }

export interface BuiltThing {
	/** its instances, in its sites' order */
	plants: PlantInstances;
	/** what the render pipeline draws, in this order */
	kinds: ( VegetationKind & { root: THREE.Object3D } )[];
	/** for a resource, its crown as the pointer meets it: at shares of the stem's height, how far it
	 * reaches out from the axis, a share of the plant's reach (world/ResourceHighlight.ts) */
	outline?: Outline;
}
export type Outline = readonly ( readonly [ share: number, reach: number ] )[];

export interface DrawnThing<S extends ThingFoot = ThingSite> {
	placed: PlacedThing<S>;
	build( sites: readonly S[], scene: ThingScene ): BuiltThing;
}

/** The things in the order the scene draws them: draws of equal render order and depth keep it, so
 * it is part of the picture. */
export const DRAWN: readonly DrawnThing<ThingFoot>[] = [
	bambooDrawn,
	broadleafDrawn,
	pineDrawn,
	shrubDrawn,
	herbDrawn( monstera ),
	herbDrawn( elephantEar ),
	herbDrawn( heliconia ),
	herbDrawn( strelitzia ),
	fernDrawn,
	bananaDrawn,
	palmDrawn,
];
