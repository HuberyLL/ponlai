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
export { SHAPES as HAND_SHAPES } from './Shapes.ts';
export type { ShapeName } from './Shapes.ts';
export { Rig } from './Rig.ts';
export type { RestSkin, RigNames } from './Rig.ts';
export { COUNT, J, PARENT, STANDARD } from './Skeleton.ts';
export type { Joint } from './Skeleton.ts';
export { Together } from './Together.ts';
// What another way of moving the same figures is made of (packages/adept): turns, a way of the least jerk, a hand's shape on a
// figure's own fingers, how thick its body is.
export { BENDS, shaped, fingerTip } from './Fingers.ts';
export { away, decay } from './Inertia.ts';
export type { BodyFigure } from './Performer.ts';
export { PARTS as FLESH, PERSON, gapFrom } from './Volume.ts';
export type { Volume } from './Volume.ts';
export * as QUAT from './quat.ts';
