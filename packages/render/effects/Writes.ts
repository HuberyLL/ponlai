// How a solid thing is written down for the light to read it (render/light/writes.wgsl).
import type { GpuTexture } from '../detail/Gpu.ts';
import writes from '../light/writes.wgsl?raw';

/** A file with the functions of render/light/writes.wgsl, and the formats of the pictures it hands over. */
export interface Writes { readonly code: string; readonly targets: readonly GpuTexture[ 'format' ][] }

/** As the light reads it where a scene says nothing else. */
export const WRITES: Writes = { code: writes, targets: [ 'rgba16float', 'rgba16float', 'rgba16float', 'rgba8uint', 'r32uint' ] };

/** By the names that file gives them, as the light asks for them (Light.ts `Seen`). */
export const NAMES = [ 'front', 'through', 'facing', 'kind', 'glowing' ] as const;
