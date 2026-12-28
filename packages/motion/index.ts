// The motion package: how a figure of a person moves, whatever it moves for.
//
// Its entry point, and all of it runs headless: Rig.ts writes to three.js's objects but needs none of
// its code. README.md says how the parts fit.
export { MotionChoice } from './Choice.ts';
export { holdOf, singly } from './Load.ts';
export type { Load } from './Load.ts';
export { readLibrary } from './Library.ts';
export { Performer } from './Performer.ts';
export type { Intent, BodyPlace } from './Performer.ts';
export { Rig } from './Rig.ts';
export type { RestSkin, RigNames } from './Rig.ts';
export { J, PARENT, STANDARD } from './Skeleton.ts';
export type { Joint } from './Skeleton.ts';
export { Together } from './Together.ts';
