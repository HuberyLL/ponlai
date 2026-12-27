// What the clouds' shaders look up: the block of eddies that folds them, and how drops and ice turn light.
import { TEXTURE, type GpuTexture, type Kit } from '../detail/Gpu.ts';
import { KINDS, TURNS, turningTables } from './Drops.ts';
import { shader } from './shaders.ts';

/** The block of eddies that folds the clouds, with its coarser copies. */
export function eddiesOf( kit: Kit, side = 128 ): GpuTexture {

	const code = shader( 'noise.wgsl' ), levels = Math.log2( side ) - 1;
	const texture = kit.device.createTexture( { label: 'clouds, eddies', size: [ side, side, side ], dimension: '3d', format: 'rgba16float', mipLevelCount: levels, usage: TEXTURE.SAMPLED | TEXTURE.STORAGE } );
	const level = ( k: number ) => ( { texture, view: texture.createView( { baseMipLevel: k, mipLevelCount: 1 } ) } );
	for ( let k = 0; k < levels; k ++ ) {

		const n = side >> k, groups = Math.ceil( n / 4 ), B = kit.uniform( 'clouds, eddies', Uint32Array.of( n, 7, 0, k ) );
		kit.computing( 'clouds, eddies', ( pass ) => k === 0 ? kit.compute( 'clouds, eddies', code, 'make' ).run( pass, { B, block_out: level( 0 ) }, groups, groups, groups ) : kit.compute( 'clouds, eddies halved', code, 'halve' ).run( pass, { B, block_out: level( k ), block_in: level( k - 1 ) }, groups, groups, groups ) );

	}
	return texture;

}

/** How light is turned ( lamp.wgsl ), the share of it that is turned by more than a degree or two, and the mean cosine. */
export interface Turns { texture: GpuTexture; wide: number; mean: number }

/** `half`: half the lamp's breadth, radians, if it is wide. */
export function turnsOf( kit: Kit, half: number ): Turns {

	const { table, wide, mean } = turningTables( 18, half ), texture = kit.texture( 'clouds, how they turn light', 'rg32float', [ TURNS, KINDS ], TEXTURE.SAMPLED | TEXTURE.COPY_DST );
	kit.device.queue.writeTexture( { texture }, table, { bytesPerRow: TURNS * 8 }, [ TURNS, KINDS ] );
	return { texture, wide, mean };

}
