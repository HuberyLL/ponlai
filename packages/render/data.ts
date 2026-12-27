// The render pipeline's headless entry point: its plain code, free of three.js, for the chunk worker and node.
//
// Every file it loads imports relative paths only (tools/repo/verify-layers.mjs), and it loads in plain
// node (tools/repo/verify-entry-points.mjs). A name is in one entry point only: these are not in
// render/index.ts.
export { hash3i, mulberry32, noise3, smoothstep } from './util/noise.ts';
export { runSteps } from './util/RunSteps.ts';
export { greyAt } from './people/Shaping.ts';
export type { Fold, Look as PersonLook, Palette as PersonPalette, Part, Sex as PersonSex } from './people/Shaping.ts';
