// The motion package: how a figure of a person moves, whatever it moves for.
//
// Its entry point, and all of it runs headless: Rig.ts writes to three.js's objects but needs none of
// its code. README.md says how the parts fit.
export { MotionChoice } from './Choice.ts';
export { holdOf, lieOn, singly } from './Load.ts';
export type { Load } from './Load.ts';
export { readLibrary } from './Library.ts';
export { Performer } from './Performer.ts';
export type { BodyFigure, Intent, BodyPlace } from './Performer.ts';
export { Rig } from './Rig.ts';
export type { RigNames } from './Rig.ts';
export type { Shown } from './Shown.ts';
export { J, JOINTS } from './Skeleton.ts';
export type { Joint } from './Skeleton.ts';
export { Together } from './Together.ts';
