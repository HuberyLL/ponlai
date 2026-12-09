// The game's graphics: the quality of every layer the island's page builds, merged.
//
// The render pipeline and the island each declare their part of the quality beside their code
// (render/GraphicsOptions.ts `RENDER_GRAPHICS`, island/IslandQuality.ts `ISLAND_GRAPHICS`): their
// tables, runtime parts and menu options. `GRAPHICS` merges the two (render/GraphicsOptions.ts
// `createGraphics`, which throws on a name both declare), and the app's modules and the tools take
// the menu's model from here: the merged table, the options and the records (GraphicsSettings.ts,
// GraphicsControl.ts). The test scenes' page builds the render pipeline alone and merges its part
// alone (ScenesBoot.ts).
import { RENDER_GRAPHICS, createGraphics } from '../packages/render/setup.ts';
import { ISLAND_GRAPHICS } from '../packages/island/land.ts';

export const GRAPHICS = createGraphics( [ RENDER_GRAPHICS, ISLAND_GRAPHICS ] );

/** The merged profile: every layer's settings. */
export type GraphicsProfile = ReturnType<typeof GRAPHICS.profile>;
