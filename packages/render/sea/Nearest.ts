// How near the things in a picture are, and the same for squares of it that grow from one pixel to 256: a ray across the picture passes over what it cannot meet (nearest.wgsl).
import type { GpuTexture } from '../detail/Gpu.ts';
import { level, type Kernels, type Work } from './Kernels.ts';

const LEVELS = 9, LARGEST = 1 << LEVELS - 1;

export class Nearest {

	readonly map: GpuTexture;

	constructor( private readonly kernels: Kernels, width: number, height: number ) {

		this.map = kernels.kit.texture( 'how near things are', 'rg32float', [ width, height ].map( ( n ) => Math.ceil( n / LARGEST ) * LARGEST ), undefined, '2d', LEVELS );

	}

	/** Takes it from a picture's depth. */
	take( work: Work, depth: GpuTexture ): this {

		const { kernels, map } = this, halve = kernels.kernel( 'nearest.wgsl', 'halve' );
		work.run( kernels.kernel( 'nearest.wgsl', 'first' ), { depth, into: level( map, 0, '2d' ) }, map.width / 8, map.height / 8 );
		for ( let l = 1; l < LEVELS; l ++ ) work.run( halve, { fine: level( map, l - 1, '2d' ), into: level( map, l, '2d' ) }, ( map.width >> l ) / 8, ( map.height >> l ) / 8 );
		return this;

	}

	destroy(): void {

		this.map.destroy();

	}

}
