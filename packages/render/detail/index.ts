// The detail system: whatever is made in the finest detail, drawn with about as many triangles as the picture has pixels.
// This is its part on the graphics card; what it draws is built by data.ts.
export { Heeds } from './Heed.ts';
export { COUNTS, Depths, Detail, Picks, RASTER, Sorted, idTarget, type Beneath, type Crowd, type Hiding, type Motion, type Room, type Seen, type Standing } from './Detail.ts';
// (the light's shaders, the sea's and the open world's run by the same)
export { BUFFER, Kit, TEXTURE, type Bindings, type ComputePass, type Device, type Encoder, type GpuBuffer, type GpuSampler, type GpuTexture, type GpuView, type QuerySet, type RenderPass, type RenderStep } from './Gpu.ts';
export { gpuDevice } from '../util/ThreeDevice.ts';
export { halfOf, PIECE, PLACE } from './Pack.ts';
export { Sizes } from './Sizes.ts';
export { WGSL } from './shaders.ts';
export { skinOf, SKIN, STRAYS, type SkinNumbers } from './Skins.ts';
