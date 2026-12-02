import * as THREE from 'three/webgpu';
import { float, texture, uniform } from 'three/tsl';
import { sampleMeadow } from './Meadow.ts';
import { ISLAND_TOP, LAND_REACH, type HeightFn } from '../world/WorldShapes.ts';
import { LAND } from '../world/LandLattice.ts';
import { noise3, smoothstep } from '../../render/data.ts';
import { groveAt } from '../world/BambooGroves.ts';
import { sampleCoast, coastSample, type CoastField } from '../world/CoastField.ts';
import { sandShare, bankShare, bankOpen } from '../world/Heights.ts';
import { sampleField } from '../world/ChunkMerge.ts';
import type { ShoreField } from '../../render/data.ts';

// The root bed cut open at the meadow's shoulder (TerrainMaterial's root-soil cut).
// Thickness and exposed patches vary independently, so the root bed never becomes a belt.
// The map covers the land lattice's whole extent, wherever the land lies, at 0.25 m.
// Its first layer's R and second layer's A hold the coast's ground: a grass bank's (`soilBank`) and
// the share that is a beach's sand (Heights.ts `sandShare`), written with the land's heights
// (`setSoilShore`) and zero away from the coast. R carries two shares in one channel, the bank's
// ground (Heights.ts `bankShare`) and, of it, its open earth where the turf has ended (`bankOpen`), as
// half their sum: a third layer for one value would add half again to the map's memory. Their
// decoding is exact where the bank is the whole coast; where it fades into another kind, over tens
// of metres, it reads a little more bank ground and a little less open earth.
// Its second layer holds the bamboo groves' density there (R: BambooGroves.ts `groveAt`, drawn at
// GROVE_CELL and filled in between), and the land's height (the height map, Heights.ts, over
// ISLAND_TOP +- SOIL_LEVEL_RANGE, in 16 bits: G the high byte, B the low, which linear filtering
// recombines: about 0.14 mm a step) for the meadow's top (both TerrainMaterial.ts). The map is made
// before the world, with the land's height level at ISLAND_TOP; the world's heights are written in
// once it has loaded (`setSoilLevels`). The rest are functions of the world position alone. One array of the two keeps
// the terrain's fragment stage within WebGPU's 16 sampled textures. The meadow's blades read the
// groves' density too, at their roots (world/Grass.ts `aoCanopy`, `grass.ao.canopy`), through a
// base node the map is set on when it is made (`soilGroveAt`).
export const SOIL_EXTENT = 2 * LAND.half;
const SOIL_SIZE = SOIL_EXTENT * 4;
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
 * that is the bank's (`ground`) and the share that is its open earth, no turf over it (`open`). */
export function soilBank( layer0: THREE.Node<'vec4'> ): { ground: THREE.Node<'float'>; open: THREE.Node<'float'> } {

	const r2 = layer0.r.mul( 2 );
	return { ground: r2.min( 1 ), open: r2.sub( 1 ).max( 0 ) };

}

/** Writes the coast's ground into the map (the first layer's R: the bank's, `soilBank`; the second's
 * A: the beach's sand) from the shore's signed distance `shore` (ChunkMerge.ts, clamped to
 * +-LAND_REACH) and the coast field. */
export function setSoilShore( map: THREE.DataArrayTexture, shore: ShoreField, coast: CoastField ): void {

	const data = map.image.data as Uint8Array, layer = SOIL_SIZE * SOIL_SIZE * 4, c = coastSample();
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
			sampleCoast( coast, x, z, c );
			data[ k ] = pack( ( bankShare( d, c ) + bankOpen( d, c, x, z ) ) / 2 );
			data[ layer + k + 3 ] = pack( sandShare( d, c ) );

		}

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

const pack = ( value: number ) => Math.round( Math.min( 1, Math.max( 0, value ) ) * 255 );

export function createSoilTexture(): THREE.DataArrayTexture {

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

