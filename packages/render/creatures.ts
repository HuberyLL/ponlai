// The render pipeline's creatures entry point: what an animal is told by.
//
// The creatures (creature/) are plain code. This entry point is apart from the headless one (data.ts)
// because the island's chunk worker loads that one, and the world generator's pin
// (island/world/WorldSeed.ts `WORLD_GENERATOR.sources`) hashes what the worker loads: a change to how
// a coat grows must not reach it while no creature of these stands in the world. Every file it loads
// imports relative paths only (tools/repo/verify-layers.mjs), and it loads in plain node
// (tools/repo/verify-entry-points.mjs).
export type { Act, Hold } from './creature/Act.ts';
export type { Tone } from './creature/Coat.ts';
export type { Coat, Creature, Leather, EyeLook, HornLook } from './creature/Creature.ts';
export type { Covert, FeatherMark, Fan, Plumage, Plume } from './creature/Feathers.ts';
export type { Flight } from './creature/Flight.ts';
export { CURLS, MANE, PLUSH, SILK, SLEEK } from './creature/Fur.ts';
export type { Fur, More, Place, HairTuft } from './creature/Fur.ts';
export type { Gait, Tread } from './creature/Gait.ts';
export type { Layer } from './creature/Paint.ts';
export type { PlateShape, Scales } from './creature/Plates.ts';
export type { Where } from './creature/Regions.ts';
export type { ShellLook } from './creature/Shell.ts';
export type { Build, Wing } from './creature/Stance.ts';
export type { Trail } from './creature/Trail.ts';
export { blend, unit as unitVector } from './creature/Vec.ts';
export type { Vec as Triple } from './creature/Vec.ts';
export type { Row } from './creature/Whiskers.ts';
