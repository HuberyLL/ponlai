// The render pipeline's ground entry point: what a loose ground's and a rock face's numbers are made of.
//
// The ground (ground/) is plain code. This entry point is apart from the headless one (data.ts) for
// the reason the plants' is (plants.ts): a change to how the ground is grown must not reach the
// world generator's pin while none of it lies in the world.
export type { FloorNumbers, SurfaceNumbers } from './ground/Floor.ts';
export type { GroundNumbers } from './ground/Ground.ts';
export type { Leaf, Paving } from './ground/Pieces.ts';
export type { StoneSet } from './ground/Strewn.ts';
