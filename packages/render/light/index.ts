// The render pipeline's light entry point: the new light, on its own.
//
// It stands beside the pipeline that runs (lighting/) and takes nothing from it, and only the page it
// is built on loads it (app/scenes/wood/). Its shaders are .wgsl files that the bundler brings in, so
// it does not load in plain node. It holds re-exports only.
export { gpuDevice } from '../three/Backend.ts';
export { Clock } from './Clock.ts';
export { BUFFER, TEXTURE, Kit } from './Gpu.ts';
export type { Bindings, Device, GpuBuffer, GpuTexture, RenderPass, RenderStep } from './Gpu.ts';
export { along, cross, sunward, unit } from './Directions.ts';
export type { Vec } from './Directions.ts';
export { glossShare } from './Gloss.ts';
export { CARPET, copyAt, glowingAs } from './Glows.ts';
export type { Glow } from './Glows.ts';
export type { Lamp } from './Lamps.ts';
export { Light, middleOf } from './Light.ts';
export type { Face, Shining, Vapour } from './Light.ts';
export { EVERYTHING } from './Maps.ts';
export type { Casters, Plane, Sway, Which } from './Maps.ts';
export { Rain } from './Rain.ts';
export type { Panorama } from './Sky.ts';
export { Specks } from './Specks.ts';
export type { Mist, Strewn, Stuff } from './Volume.ts';
