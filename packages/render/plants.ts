// The render pipeline's plants entry point: what a grown plant's numbers are made of.
//
// The plants (vegetation/grown/) are plain code. This entry point is apart from the headless one
// (data.ts) because the island's chunk worker loads that one, and the world generator's pin
// (island/world/WorldSeed.ts `WORLD_GENERATOR.sources`) hashes what the worker loads: a change to
// how a plant grows must not reach it while no plant of these stands in the world. Every file it
// loads imports relative paths only (tools/repo/verify-layers.mjs), and it loads in plain node
// (tools/repo/verify-entry-points.mjs).
export type { Blade } from './vegetation/grown/Blade.ts';
export type { PlantNumbers } from './vegetation/grown/Grown.ts';
export type { GrownMesh } from './vegetation/grown/GrownMesh.ts';
export type { Cluster, Ring } from './vegetation/grown/Ring.ts';
export type { Roots } from './vegetation/grown/Roots.ts';
export type { Shoot } from './vegetation/grown/Shoot.ts';
export type { Glow, Rind, Sheet } from './vegetation/grown/Surface.ts';
export type { Turned } from './vegetation/grown/Turned.ts';
export type { Dress, Rope } from './vegetation/grown/Vine.ts';
