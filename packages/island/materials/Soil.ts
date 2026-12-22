import * as THREE from 'three/webgpu';
import { float, texture, uniform } from 'three/tsl';
import { coastGround, ISLAND_TOP, LAND_REACH, type HeightFn } from '../world/WorldShapes.ts';
import { pack, SOIL_EXTENT, SOIL_SIZE, soilTexels } from './GroundFields.ts';
export { SOIL_EXTENT } from './GroundFields.ts';
import { groveAt } from '../things/bamboo/Groves.ts';
import type { TerrainGrids } from '../world/Terrain.ts';
import { sampleField } from '../world/ChunkMerge.ts';
import type { ShoreField } from '../../render/data.ts';

// The root bed cut open at the meadow's shoulder (TerrainMaterial's root-soil cut).
// Thickness and exposed patches vary independently, so the root bed never becomes a belt.
// The map covers the land lattice's whole extent, wherever the land lies, at 0.25 m.
// Its first layer's R and second layer's A hold the coast's ground (WorldShapes.ts `coastGround`):
// a bank's (`soilBank`) and the share that is sand, written with the land's heights
// (`setSoilShore`) and zero away from the coast.
// Its second layer holds the bamboo groves' density there (R: things/bamboo/Groves.ts `groveAt`,
// drawn at GROVE_CELL and filled in between), and the land's height (the height map, over ISLAND_TOP
// +- SOIL_LEVEL_RANGE, in 16 bits: G the high byte, B the low, which linear filtering recombines:
// about 0.14 mm a step) for the meadow's top (both TerrainMaterial.ts). The map is made before the
// world, with the land's height level at ISLAND_TOP and no groves; the world's heights and the
// groves, which follow the land, are written in once it has loaded (`setSoilLevels`,
// `setSoilGroves`). The rest are functions of the world position alone. One array of the two keeps
// the terrain's fragment stage within WebGPU's 16 sampled textures. The meadow's blades read the
// groves' density too, at their roots (world/Grass.ts `aoCanopy`, `grass.ao.canopy`), through a base
// node the map is set on when it is made (`soilGroveAt`).
const GROVE_CELL = 0.5;
// the land's heights the map holds (m about ISLAND_TOP): the shallows' solid to the highest top
const SOIL_LEVEL_RANGE = 4.5;

/** The map's second layer at world `xz` (a node): the bamboo groves' density and the land's height
 * (m). */
export function soilGroveLevel( map: THREE.Texture, xz: THREE.Node<'vec2'> ): { grove: THREE.Node<'float'>; level: THREE.Node<'float'>; sand: THREE.Node<'float'> } {

	const s = texture( map, xz.div( SOIL_EXTENT ).add( 0.5 ) ).depth( float( 1 ) ).level( float( 0 ) ).toVar();
	return { grove: s.r, level: s.g.mul( 65280 / 65535 ).add( s.b.mul( 255 / 65535 ) ).mul( 2 ).sub( 1 ).mul( SOIL_LEVEL_RANGE ).add( ISLAND_TOP ), sand: s.a };

}

/** A grass bank's ground from the map's first layer at a point (a node): the share of the ground
 * that is the bank's. */
export function soilBank( layer0: THREE.Node<'vec4'> ): THREE.Node<'float'> {

	return layer0.r;

}

/** Writes the coast's ground into the map (the first layer's R: the bank's, `soilBank`; the second's
 * A: the sand) from the shore's signed distance `shore` (ChunkMerge.ts, clamped to +-LAND_REACH)
 * and the terrain's rasters. */
export function setSoilShore( map: THREE.DataArrayTexture, shore: ShoreField, terrain: TerrainGrids ): void {

	const data = map.image.data as Uint8Array, layer = SOIL_SIZE * SOIL_SIZE * 4, c = { sand: 0, bank: 0 };
	for ( let row = 0; row < SOIL_SIZE; row ++ ) {

		const z = ( ( row + 0.5 ) / SOIL_SIZE - 0.5 ) * SOIL_EXTENT;
		for ( let column = 0; column < SOIL_SIZE; column ++ ) {

			const x = ( ( column + 0.5 ) / SOIL_SIZE - 0.5 ) * SOIL_EXTENT;
			const k = ( row * SOIL_SIZE + column ) * 4;
			const d = sampleField( shore, x, z );
			if ( Math.abs( d ) >= LAND_REACH ) {

				data[ k ] = 0;
				data[ layer + k + 3 ] = 0;
				continue;

			}
			coastGround( terrain, d, x, z, c );
			data[ k ] = pack( c.bank );
			data[ layer + k + 3 ] = pack( c.sand );

		}

	}
	map.needsUpdate = true;

}

/** Writes the bamboo's groves (things/bamboo/Groves.ts `groveAt`, which follow the land: `setGroveLand`
 * first) into the map's second layer's R, drawn at GROVE_CELL and read bilinearly at the texels. */
export function setSoilGroves( map: THREE.DataArrayTexture ): void {

	const data = map.image.data as Uint8Array;
	// the groves at GROVE_CELL, read bilinearly at the soil's texels
	const n = Math.round( SOIL_EXTENT / GROVE_CELL ) + 1, grove = new Float32Array( n * n );
	const at = ( i: number ) => i * GROVE_CELL - SOIL_EXTENT / 2;
	for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) grove[ j * n + i ] = groveAt( at( i ), at( j ) );
	const layer = SOIL_SIZE * SOIL_SIZE * 4;
	for ( let row = 0; row < SOIL_SIZE; row ++ ) for ( let column = 0; column < SOIL_SIZE; column ++ ) {

		const u = ( column + 0.5 ) / SOIL_SIZE * ( n - 1 ), v = ( row + 0.5 ) / SOIL_SIZE * ( n - 1 );
		const i = Math.min( Math.floor( u ), n - 2 ), j = Math.min( Math.floor( v ), n - 2 ), fu = u - i, fv = v - j;
		const lerp = ( f: Float32Array ) => ( f[ j * n + i ] * ( 1 - fu ) + f[ j * n + i + 1 ] * fu ) * ( 1 - fv ) + ( f[ ( j + 1 ) * n + i ] * ( 1 - fu ) + f[ ( j + 1 ) * n + i + 1 ] * fu ) * fv;
		const k = layer + ( row * SOIL_SIZE + column ) * 4;
		data[ k ] = pack( lerp( grove ) );

	}
	map.needsUpdate = true;

}

/** Writes the land's height `height` (the world's height map, ChunkMerge.ts `surfaceHeights`) into
 * the map's second layer. */
export function setSoilLevels( map: THREE.DataArrayTexture, height: HeightFn ): void {

	const data = map.image.data as Uint8Array, layer = SOIL_SIZE * SOIL_SIZE * 4;
	for ( let row = 0; row < SOIL_SIZE; row ++ ) {

		const z = ( ( row + 0.5 ) / SOIL_SIZE - 0.5 ) * SOIL_EXTENT;
		for ( let column = 0; column < SOIL_SIZE; column ++ ) {

			const x = ( ( column + 0.5 ) / SOIL_SIZE - 0.5 ) * SOIL_EXTENT;
			const level = Math.round( Math.min( 1, Math.max( 0, ( height( x, z ) - ISLAND_TOP ) / SOIL_LEVEL_RANGE * 0.5 + 0.5 ) ) * 65535 );
			const k = layer + ( row * SOIL_SIZE + column ) * 4;
			data[ k + 1 ] = level >> 8;
			data[ k + 2 ] = level & 255;

		}

	}
	map.needsUpdate = true;

}

/** The base node the grass samples the map's second layer through (`soilGroveAt`): a placeholder of
 * the same kind until the map is made (`createSoilTexture` sets it). */
const soilBase = /*@__PURE__*/ texture( placeholder() );

function placeholder(): THREE.DataArrayTexture {

	const t = new THREE.DataArrayTexture( new Uint8Array( 4 * 2 ), 1, 1, 2 );
	t.colorSpace = THREE.NoColorSpace;
	t.magFilter = THREE.LinearFilter;
	t.minFilter = THREE.LinearFilter;
	t.generateMipmaps = false;
	t.needsUpdate = true;
	return t;

}

/** The bamboo groves' density at world `xz` (a node, any stage: sampled at level 0), from the map's
 * second layer through its base node. */
export function soilGroveAt( xz: THREE.Node<'vec2'> ): THREE.Node<'float'> {

	return soilBase.sample( xz.div( SOIL_EXTENT ).add( 0.5 ) ).depth( float( 1 ) ).level( float( 0 ) ).r;

}

export const soilUniforms = {
	strength: uniform( 1 ),
	depth: uniform( 1 ),
};

/** Shows the soil layer or leaves it out: the app's switch (`soil`, the GUI's Ground folder). */
export function setSoilStrength( on: boolean ): void {

	soilUniforms.strength.value = on ? 1 : 0;

}

export const SOIL_PALETTE = {
	cut: [ 0.18, 0.115, 0.062 ],
	root: [ 0.12, 0.075, 0.039 ],
} as const;

/** The soil map, its texels `data` (GroundFields.ts `soilTexels`: the ground's bake worker makes them,
 * GroundBake.ts), the land's to be written in once it has loaded. */
export function createSoilTexture( data = soilTexels() ): THREE.DataArrayTexture {

	const texture = new THREE.DataArrayTexture( data, SOIL_SIZE, SOIL_SIZE, 2 );
	texture.colorSpace = THREE.NoColorSpace;
	texture.magFilter = THREE.LinearFilter;
	texture.minFilter = THREE.LinearFilter;
	texture.wrapS = THREE.ClampToEdgeWrapping;
	texture.wrapT = THREE.ClampToEdgeWrapping;
	// Height mip averages could smear a root band across neighbouring rock shoulders.
	texture.generateMipmaps = false;
	texture.needsUpdate = true;
	texture.name = 'soil-support';
	soilBase.value = texture;
	return texture;

}

