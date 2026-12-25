// The render pipeline's reef entry point: what the numbers of a sea floor are made of, its rock, its
// sand, and each thing that grows there.
//
// How they grow (reef/) is plain code. This entry point is apart from the headless one (data.ts) for
// the plants' reason (plants.ts): the world generator's pin hashes what the chunk worker loads, and
// nothing of this stands in the world yet. Every file it loads imports relative paths only
// (tools/repo/verify-layers.mjs), and it loads in plain node (tools/repo/verify-entry-points.mjs).
export type { Arms } from './reef/Arms.ts';
export type { Ball } from './reef/Ball.ts';
export type { Bed } from './reef/Bed.ts';
export type { CoralNumbers } from './reef/Coral.ts';
export type { Cup } from './reef/Cups.ts';
export type { Dress as ReefDress } from './reef/Dress.ts';
export type { Feather } from './reef/Feather.ts';
export type { ReefGlow } from './reef/Glow.ts';
export type { Lobes } from './reef/Lobes.ts';
export type { Plate } from './reef/Plate.ts';
export type { Reef } from './reef/Reef.ts';
export type { Rock } from './reef/Rock.ts';
export type { Small } from './reef/Small.ts';
export type { Sparks } from './reef/Sparks.ts';
export type { ReefSurface } from './reef/Surface.ts';
export type { Thicket } from './reef/Thicket.ts';
export type { Tuft } from './reef/Turf.ts';
export type { Whale } from './reef/Whale.ts';
