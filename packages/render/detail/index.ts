// The detail system: whatever is made in the finest detail, drawn with about as many triangles as the picture has pixels.
// This is its part on the graphics card; what it draws is built by data.ts.
export { COUNTS, Depths, Detail, Picks, idTarget, type Beneath, type Hiding, type Motion, type Room, type Seen, type Standing } from './Detail.ts';
// (the light's shaders run by the same)
export { BUFFER, Kit, TEXTURE, type Bindings, type Device, type Encoder, type GpuBuffer, type GpuTexture, type GpuView, type RenderPass, type RenderStep } from './Gpu.ts';
export { gpuDevice } from '../three/Backend.ts';
