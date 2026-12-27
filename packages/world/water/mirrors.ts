// The shader that finds what the water mirrors ( mirrors.wgsl ), in the parts that stand before and after what it asks of the light.
import fresnel from '../../render/sea/fresnel.wgsl?raw';
import leaning from '../../render/sea/leaning.wgsl?raw';
import frame from '../picture/frame.wgsl?raw';
import facets from './facets.wgsl?raw';
import mirrors from './mirrors.wgsl?raw';
import nothing from './nothing.wgsl?raw';

/** which way a pixel of the water mirrors, for whoever lights it */
export const FACETS = [ fresnel, leaning, facets ] as const;
export const MIRRORS = { before: [ frame, ...FACETS ], after: [ mirrors ] } as const;
/** where nobody knows what stands past the picture */
export const ALONE = [ ...MIRRORS.before, nothing, ...MIRRORS.after ] as const;
