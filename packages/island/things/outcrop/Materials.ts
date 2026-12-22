import { float, mix, smoothstep, vec3 } from 'three/tsl';
import type { Shared, WaveMaps } from '../../../render/index.ts';
import type { GroundTextures } from '../../materials/GroundTextures.ts';
import { LIP_SKIN, makeTerrainMaterial } from '../../materials/TerrainMaterial.ts';
import type { WorldFields } from '../../world/WorldFields.ts';

// The outcrops' surface: the cliff's rock, dry, under a skin of its own.
//
// An edit here is taken by an open page without a reload (things/Drawn.ts). The rock itself, which the
// cliffs and the sea's stones share, is materials/TerrainMaterial.ts's; the shade between an outcrop's
// stones and the next's is baked with their meshes (Mesh.ts `tint`).

/** The weathering skin on the faces that look up, as on the cliff's old top, without which the noon sun
 * drew them pale: its colour (a linear factor), its strength from the stone's low grain to its raised,
 * and how far up a face looks (its normal's y) where it begins and where it is whole. */
const SKIN = { colour: LIP_SKIN, relief: [ 0.85, 1.1 ], up: [ 0.1, 0.6 ] } as const;

/** What the outcrops are drawn with. */
export interface OutcropScene { textures: GroundTextures; shared: Shared; waveMaps: WaveMaps; fields: WorldFields }

export const outcropMaterial = ( { textures, shared, waveMaps, fields }: OutcropScene ) => makeTerrainMaterial( 'cliff', textures, shared, waveMaps, fields.shore, {
	vegetation: false, dry: true,
	skin: ( relief, up ) => mix( vec3( 1 ), vec3( ...SKIN.colour ).mul( mix( float( SKIN.relief[ 0 ] ), float( SKIN.relief[ 1 ] ), relief ) ), smoothstep( SKIN.up[ 0 ], SKIN.up[ 1 ], up ) ),
} );
