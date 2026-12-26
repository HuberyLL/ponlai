// The terrain generator: a recipe goes in, and the ground of any area of its world comes out.
export type { Area, Chart, Ground, Recipe, Setting } from './kernel/types.ts';
export { growGround, growPart, growWorld, partsFor, settingOf, type Part, type World } from './kernel/evaluate.ts';
export { cellAt, cellX, cellZ, linearAt, smoothAt } from './kernel/chart.ts';
export { nearby, solidAt, spanAt } from './kernel/ground.ts';
export { hash, layered, noise } from './kernel/maths.ts';
export { streamsIn, type Stretch } from './processes/water.ts';
export { makers } from './makers.ts';
export * as recipes from './recipes/index.ts';
