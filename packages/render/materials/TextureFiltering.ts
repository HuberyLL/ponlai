// The surfaces' anisotropic filtering, scaled to the quality table's setting.
//
// Each surface texture names the ratio it takes at high (`surfaceAnisotropy( 8 )`), and the
// quality table's `textureFiltering` (8 on every tier; the menu's texture filtering) scales it, held
// to WebGPU's range. It is read once as the textures are made, so it changes with a reload. The sea's
// maps are not among them: their filter is part of the sea's slopes (ocean/UnresolvedSlopes.ts).
import { loadTier, qualityProfile } from '../Quality.ts';

const HIGH = 8, MOST = 16;
const RATIO = qualityProfile( loadTier() ).textureFiltering / HIGH;

/** The anisotropy a surface texture takes whose ratio at high is `base`. */
export function surfaceAnisotropy( base: number ): number {

	return Math.min( Math.max( base * RATIO, 1 ), MOST );

}
