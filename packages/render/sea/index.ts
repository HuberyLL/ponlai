// The render pipeline's sea entry point: the new water, its waves, its foam, its light, and the pictures of it.
//
// It stands beside the sea that runs (ocean/) and takes nothing from it, and the game does not load it: the pages it
// is built on do (demos/scenes/cove/, demos/scenes/glade/), and the open world takes its waves (packages/world/water/Swell.ts).
// Its shaders are .wgsl files that the bundler brings in, so it does not load in plain node. It holds re-exports only.
export { Kernels, level, pour, pyramid, type Block, type Drawer, type Given, type Work } from './Kernels.ts';
export { Breakers, CARRY, type WaterBody, type BreakersOptions } from './Breakers.ts';
export type { Breath } from './Breath.ts';
export { Boils, Cover, Foam, Whitecaps, type Breaking, type FoamField, type FoamOptions } from './Foam.ts';
export { WaterDepths, type Heights, type Shade } from './Depths.ts';
export { Flying, type FlyingLook } from './Flying.ts';
export { everywhere, type Tiles } from './Lively.ts';
export { SkyOverWater, narrow, wide, type AirKind, type Photo } from './Heaven.ts';
export { Nearest } from './Nearest.ts';
export { into, NEARER, places } from './Picture.ts';
export { lightOf, Sea, Surface, type WaterParts, type SeenAs, type StandingBy, type WaterKind } from './Sea.ts';
export { WaterSheet } from './Sheet.ts';
export { Shore, type ShoreKind, type ShoreOptions } from './Shore.ts';
export { Surf, type Coast, type SurfLook } from './Surf.ts';
export { lawn, WaterView, type Camera, type FanOptions } from './View.ts';
export { ALL, Waves, type Shares, type WavesOptions } from './Waves.ts';
export { TILE_SIZES, TILE_TURNS, WEATHERS, type SeaWeather } from './weathers.ts';
