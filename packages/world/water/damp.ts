// The shaders that say how wet ground and stones are ( damp.wgsl, washed.wgsl ), with what they ask, for whoever draws them. They read what `Water.lies` holds.
import soaked from '../../render/sea/soaked.wgsl?raw';
import damp from './damp.wgsl?raw';
import sea from './sea.wgsl?raw';
import froth from './froth-for-now.wgsl?raw';
import shallows from './shallows.wgsl?raw';
import washed from './washed.wgsl?raw';

/** what is known of the water near by: how it stands, its foam, and how wet it has left the ground */
export const SHALLOWS = [ sea, shallows, froth ] as const;
/** how dark what is wet gets, alone */
export const SOAKED = soaked + damp;
export const DAMP = [ ...SHALLOWS, SOAKED, washed ].join( '\n' );
