import * as THREE from 'three/webgpu';
import { bakeProceduralTextures, type DetailTextures } from '../../render/index.ts';
import { createSoilTexture } from './Soil.ts';
import { groundBase } from './GroundBake.ts';
import { useMeadowTexels } from './Meadow.ts';

// The island's ground textures: shared detail maps, the island's scans and its soil map.

/** The scans' layers in the texture arrays: the cliff's stone and the island's ground, the meadow's
 * and the bamboo groves' alike (CC0 scans: the stone's irregular mineral relief, the ground's soil;
 * generated textures still serve moss and sand). */
export const SCAN_LAYER = { rock: 0, meadow: 1 } as const;
const SCAN_FILES = [ 'rock/rock', 'ground/meadow' ];

export interface GroundTextures extends DetailTextures {
	soil: THREE.DataArrayTexture; // layers: the root bed (Soil.ts), the bamboo groves' density
}

/** Bakes the detail maps, loads the island's scans, then makes the soil map, from the texels the
 * ground's bake worker made (GroundBake.ts), whose meadow texels it hands on (Meadow.ts). */
export async function bakeGroundTextures( renderer: THREE.WebGPURenderer ): Promise<GroundTextures> {

	const [ detail, base ] = await Promise.all( [ bakeProceduralTextures( renderer, SCAN_FILES ), groundBase() ] );
	useMeadowTexels( base.meadow );
	return { ...detail, soil: createSoilTexture( base.soil ) };

}
