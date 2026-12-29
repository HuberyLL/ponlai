// What three.js's renderer holds of the GPU, for code that works on the same device with passes of its
// own: `renderer.backend` is public in three r187, but what it carries is not typed and changes between
// versions (tools/repo/verify-three-internals.mjs checks it). A caller with its own narrower type names it as the type
// argument.

interface Holds { device: unknown; get( object: unknown ): { texture?: object } }

const held = ( renderer: unknown ): Holds => ( renderer as { backend: Holds } ).backend;

/** The GPUDevice, once the renderer is initialised. */
export const gpuDevice = <Device = unknown>( renderer: unknown ): Device => held( renderer ).device as Device;

/** The GPUTexture three made for `texture` (undefined while three has made none). */
export const gpuTexture = <Texture = object>( renderer: unknown, texture: object ): Texture | undefined => held( renderer ).get( texture ).texture as Texture | undefined;
