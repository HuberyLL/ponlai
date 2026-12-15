// The render pipeline's weather entry point: the weather's chain, plain code the game's rules run.
//
// The render pipeline's weather entry point: the weather's chain (sky/WeatherChain.ts), the seeded
// draws the render pipeline's own weather and the game's rules both take their turns from, and its
// types. It is apart from the headless entry point (data.ts) because the island's chunk worker
// loads that one: the world generator's pin (island/world/WorldSeed.ts `WORLD_GENERATOR.sources`)
// hashes what the worker loads, so a change to the chain must not reach it. Every file it loads
// imports relative paths only (tools/repo/verify-layers.mjs), and it loads in plain node
// (tools/repo/verify-entry-points.mjs). A name is in one entry point only: these are not in
// render/index.ts or render/data.ts.
export { RESTING_WIND, drawHold, drawTurn, seededStreams } from './sky/WeatherChain.ts';
export type { ChainStreams, SkyWind, WeatherName, WindLevel } from './sky/WeatherChain.ts';
