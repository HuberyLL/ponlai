import { LACE_SIZE, laceData } from './LaceField.ts';

// The surf foam's lace worker (LaceBake.ts), which bakes the lace's texels.
//
// It bakes them once and posts them, their buffer transferred.

const texels = laceData( LACE_SIZE );
self.postMessage( texels, { transfer: [ texels.buffer ] } );
