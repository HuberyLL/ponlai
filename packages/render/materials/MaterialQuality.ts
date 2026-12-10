import { uniform } from 'three/tsl';

// The materials' quality: which of their costly parts the surfaces draw.
//
// The quality table's `materialQuality` (0 to 3: low, medium, high, ultra; the menu's material
// quality) is a uniform the materials read in uniform branches, one shader for every level: at
// MATERIAL_FULL (high's) and above every part is drawn; below it a material skips the parts it
// names, each giving its mean or the light it stands for instead (the hex-tiled scans their weaker
// tiles, HexTiling.ts `hexBaseWeights`; the meadow's ground the blades' marched shade,
// post/MeadowShadows.ts `meadowGroundShadow`). The setting changes on a running page (`setMaterialQuality`, from the
// `materials` part, RenderStages.ts `createLight`): the next draw reads it, with nothing built again.

/** The level from which every part of every material is drawn (high's). */
export const MATERIAL_FULL = 2;

/** The materials' quality level, which their uniform branches read. */
export const materialQuality = uniform( MATERIAL_FULL );

/** Sets the materials' quality level (0 to 3), on a running page too. */
export function setMaterialQuality( level: number ): void {

	if ( ! Number.isInteger( level ) || level < 0 || level > 3 ) throw new RangeError( `MaterialQuality: a level of ${ level }` );
	materialQuality.value = level;

}
