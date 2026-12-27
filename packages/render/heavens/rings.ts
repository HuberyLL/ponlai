// The tables of rings.wgsl and bow.wgsl.
import { HALO_TABLE } from '../clouds/HaloTable.data.ts';
import { RAINBOW_TABLE } from './RainbowTable.data.ts';

/** The colours of the ring round the sun without its grey, four numbers to a place. */
export const HALO = Float32Array.from( { length: HALO_TABLE.length / 3 * 4 }, ( _, k ) => {

	const row = 3 * Math.floor( k / 4 ), c = k % 4;
	return c === 3 ? 0 : HALO_TABLE[ row + c ] - ( HALO_TABLE[ row ] + HALO_TABLE[ row + 1 ] + HALO_TABLE[ row + 2 ] ) / 3;

} );
/** The colours of the rainbow, four numbers to a place. */
export const RAINBOW = Float32Array.from( { length: RAINBOW_TABLE.length / 3 * 4 }, ( _, k ) => k % 4 === 3 ? 0 : RAINBOW_TABLE[ 3 * Math.floor( k / 4 ) + k % 4 ] );
