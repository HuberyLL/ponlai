import { meadowToneTexels, soilTexels } from './GroundFields.ts';
import type { GroundBase } from './GroundBake.ts';

// The ground's bake worker (GroundBake.ts), which bakes the ground's position-only texels.
//
// It bakes them once and posts them, their buffers transferred.

const base: GroundBase = { soil: soilTexels(), meadow: meadowToneTexels() };
self.postMessage( base, { transfer: [ base.soil.buffer, base.meadow.buffer ] } );
