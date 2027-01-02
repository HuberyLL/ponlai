// The render pipeline's plants entry point: what a grown plant's numbers are made of.
//
// The plants (vegetation/grown/) are plain code. This entry point is apart from the headless one (data.ts),
// so that whoever wants numbers alone does not load how a plant grows. Every file it loads imports relative
// paths only (tools/repo/verify-layers.mjs), and it loads in plain node (tools/repo/verify-entry-points.mjs).
export type { Blade } from './vegetation/grown/Blade.ts';
export type { PlantNumbers } from './vegetation/grown/Grown.ts';
export type { GrownMesh } from './vegetation/grown/GrownMesh.ts';
export type { Cluster, Ring } from './vegetation/grown/Ring.ts';
export type { Roots } from './vegetation/grown/Roots.ts';
export type { Shoot } from './vegetation/grown/Shoot.ts';
export type { Glow, Rind, Sheet } from './vegetation/grown/Surface.ts';
export type { Turned } from './vegetation/grown/Turned.ts';
export type { Dress, Rope } from './vegetation/grown/Vine.ts';
