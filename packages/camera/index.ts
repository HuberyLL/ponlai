// The camera system's entry point: the only names other packages import from it.
//
// It is plain TypeScript, without three.js and without the browser, so it runs in Node.js as it does on
// a page. A page's devices reach it through browser.ts.
export { CameraSystem } from './CameraSystem.ts';
export { Hand } from './Hand.ts';
export type { Shot } from './Shot.ts';
export { BUILT, GROUND, LEAVES, THIN, floorAt, meet } from './Sight.ts';
export type { World } from './Sight.ts';
export { together, travelling } from './Subject.ts';
export type { Subject, SubjectPose } from './Subject.ts';
export * as SHOTS from './shots.ts';
export type { Vec3 } from './Vec.ts';
