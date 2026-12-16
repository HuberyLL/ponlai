import { noise3, smoothstep } from '../../render/data.ts';
import { LAND } from '../world/LandLattice.ts';

// The ground's fields that are functions of position alone, and their maps' texels.
//
// The meadow's fields (Meadow.ts) and the root bed's (Soil.ts), and the texels of their maps over
// the land lattice's whole extent, at 0.25 m. They import nothing of three's, so the ground's bake
// worker (GroundBake.ts) runs them off the main thread; the main thread reads the same functions
// (the meadow's colours at a point), and both give the same bits.

export const MEADOW_EXTENT = 2 * LAND.half;
export const MEADOW_SIZE = MEADOW_EXTENT * 4;

export interface MeadowSample { growth: number; tone: number }

export function sampleMeadow( x: number, z: number ): MeadowSample {

	const broad = noise3( x * 0.24 + 2.7, 0.5, z * 0.24 - 1.3 ) * 0.5 + 0.5;
	const clump = noise3( x * 0.65 - 3.1, 2.5, z * 0.65 + 4.8 ) * 0.5 + 0.5;
	const growth = smoothstep( 0.3, 0.7, broad * 0.72 + clump * 0.28 );
	const tone = noise3( x * 0.1 + 11.3, 7.7, z * 0.1 - 4.6 );
	return { growth, tone };

}

/** The meadow map's texels (Meadow.ts `meadowTexels`), MEADOW_SIZE square: R the turf's tone, G, B
 * and A 0. */
export function meadowToneTexels(): Uint8Array {

	const data = new Uint8Array( MEADOW_SIZE * MEADOW_SIZE * 4 );
	for ( let row = 0; row < MEADOW_SIZE; row ++ ) {

		const z = ( ( row + 0.5 ) / MEADOW_SIZE - 0.5 ) * MEADOW_EXTENT;
		for ( let column = 0; column < MEADOW_SIZE; column ++ ) {

			// Bake texel centres so xz / MEADOW_EXTENT + 0.5 agrees with CPU instance colours.
			const x = ( ( column + 0.5 ) / MEADOW_SIZE - 0.5 ) * MEADOW_EXTENT;
			const k = ( row * MEADOW_SIZE + column ) * 4;
			data[ k ] = Math.round( ( sampleMeadow( x, z ).tone * 0.5 + 0.5 ) * 255 );

		}

	}
	return data;

}

export const SOIL_EXTENT = 2 * LAND.half;
export const SOIL_SIZE = SOIL_EXTENT * 4;

interface SoilSample { thickness: number; exposure: number; variation: number }

function sampleWithGrowth( x: number, z: number, growth: number ): SoilSample {

	const broad = noise3( x * 0.27 + 3.8, 8.7, z * 0.27 - 2.1 ) * 0.5 + 0.5;
	const pocket = noise3( x * 0.61 - 6.2, 3.4, z * 0.61 + 7.1 ) * 0.5 + 0.5;
	const depth = noise3( x * 0.19 - 2.6, 5.8, z * 0.19 + 9.3 ) * 0.5 + 0.5;
	// Broad patches expose only part of the rim. Short growth increases their strength
	// after the patch gate, so a short meadow patch is not automatically bare soil.
	const exposure = smoothstep( 0.51, 0.68, broad * 0.72 + pocket * 0.28 ) * ( 0.3 + ( 1 - growth ) * 0.7 );
	const thickness = smoothstep( 0.23, 0.72, depth * 0.7 + growth * 0.3 );
	// The quarter-metre grid supports colour drifts; grain comes from the existing
	// terrain detail maps so this field does not bake sub-texel freckles into the lip.
	const variation = noise3( x * 1.05 + 8.6, 1.7, z * 1.05 - 5.3 ) * 0.5 + 0.5;
	return { thickness, exposure, variation };

}

function sampleSoil( x: number, z: number ): SoilSample {

	return sampleWithGrowth( x, z, sampleMeadow( x, z ).growth );

}

/** A share in 0 to 1 as a byte. */
export const pack = ( value: number ) => Math.round( Math.min( 1, Math.max( 0, value ) ) * 255 );

/** The soil map's texels before the land is known (Soil.ts `createSoilTexture`), SOIL_SIZE square in
 * two layers: the first's G, B and A the root bed's thickness, exposure and variation, its R 0; the
 * second's G 128 (the land's height level at ISLAND_TOP), the rest 0. */
export function soilTexels(): Uint8Array {

	const data = new Uint8Array( SOIL_SIZE * SOIL_SIZE * 4 * 2 );
	for ( let row = 0; row < SOIL_SIZE; row ++ ) {

		const z = ( ( row + 0.5 ) / SOIL_SIZE - 0.5 ) * SOIL_EXTENT;
		for ( let column = 0; column < SOIL_SIZE; column ++ ) {

			const x = ( ( column + 0.5 ) / SOIL_SIZE - 0.5 ) * SOIL_EXTENT;
			const soil = sampleSoil( x, z );
			const k = ( row * SOIL_SIZE + column ) * 4;
			// R is unused; the land's height starts level at ISLAND_TOP (`setSoilLevels`)
			data[ SOIL_SIZE * SOIL_SIZE * 4 + k + 1 ] = 128;
			data[ k + 1 ] = pack( soil.thickness );
			data[ k + 2 ] = pack( soil.exposure );
			data[ k + 3 ] = pack( soil.variation );

		}

	}
	return data;

}
