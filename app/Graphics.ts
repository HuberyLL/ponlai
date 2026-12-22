// The game's graphics: the quality of every layer the island's page builds, merged.
//
// The test scenes' page builds the render pipeline alone and merges its part alone (ScenesBoot.ts).
import { RENDER_GRAPHICS, createGraphics } from '../packages/render/setup.ts';
import { ISLAND_GRAPHICS } from '../packages/island/land.ts';

export const GRAPHICS = createGraphics( [ RENDER_GRAPHICS, ISLAND_GRAPHICS ] );

export type GraphicsProfile = ReturnType<typeof GRAPHICS.profile>;
