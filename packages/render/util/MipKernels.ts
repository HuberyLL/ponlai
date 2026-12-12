import * as THREE from 'three/webgpu';
import { Fn, instanceIndex, storageTexture, uvec2 } from 'three/tsl';
import { ownBinding } from './OwnBinding.ts';

// A mip chain made by compute kernels, for array textures written in compute or drawn into.
//
// One kernel per level, for every texture given and a run of their layers: each texel of level l is
// the mean of its 2 x 2 texels of level l - 1, the sample at their shared corner that three's own
// render-pass chain takes (which rounds a half-float level differently in its last bit). Dispatched
// in one `renderer.compute()` call, the chain is one compute pass, where three's chain is a render
// pass for each level of each layer, whose gaps cost more GPU time than their work.
//
// The textures are storage textures (`isStorageTexture`) with `mipmapsAutoUpdate` off, so that
// three neither makes a chain of its own nor drops the levels given: `StorageArrayTexture`, or a
// render target's texture marked so (its usage then takes storage binding). Each level a kernel
// loads and each it stores is a binding of its own (OwnBinding.ts).

/** The kernels of levels 1 to `levels` - 1 of `textures` (`size` texels square at level 0), over
 * their layers `first` to `first + count - 1`. */
export function mipKernels( textures: readonly THREE.Texture[], size: number, levels: number, first = 0, count = 1 ): THREE.ComputeNode[] {

	const level = ( texture: THREE.Texture, l: number, read: boolean ) => {

		// ( a render target's texture marked a storage texture is one to three, not to its typings )
		const node = ownBinding( storageTexture( texture as THREE.StorageTexture ), `mip-${ l }-${ read ? 'r' : 'w' }` ).setMipLevel( l );
		return read ? node.toReadOnly() : node;

	};
	return Array.from( { length: levels - 1 }, ( _, i ) => {

		const l = i + 1, M = size >> l, MM = M * M;
		return Fn( () => {

			const layer = instanceIndex.div( MM ).add( first ), p = instanceIndex.mod( MM );
			const at = uvec2( p.mod( M ), p.div( M ) );
			const from = at.mul( 2 );
			for ( const texture of textures ) {

				const src = level( texture, l - 1, true );
				const texel = ( dx: number, dy: number ) => src.load( from.add( uvec2( dx, dy ) ) ).depth( layer );
				const mean = texel( 0, 0 ).add( texel( 1, 0 ) ).add( texel( 0, 1 ) ).add( texel( 1, 1 ) ).mul( 0.25 );
				level( texture, l, false ).depth( layer ).store( at, mean );

			}

		} )().compute( MM * count, [ 64 ] );

	} );

}
