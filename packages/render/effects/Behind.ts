// The frame as something that is seen through finds it behind itself (behind.wgsl): copied into a picture, with levels
// that are each twice as blurred as the one before.
import { TEXTURE, type GpuBuffer, type GpuTexture, type Kit } from '../detail/Gpu.ts';
import taken from './taken.wgsl?raw';

const LEVELS = 7;

export class Behind {

	private picture: GpuTexture | null = null;

	constructor( private readonly kit: Kit ) {}

	/** The frame as it is just now. */
	take( frame: GpuBuffer, width: number, height: number ): GpuTexture {

		const { kit } = this, levels = Math.min( LEVELS, Math.floor( Math.log2( Math.min( width, height ) ) ) );
		if ( this.picture?.width !== width || this.picture.height !== height ) {

			this.picture?.destroy();
			this.picture = kit.texture( 'what lies behind', 'rgba16float', [ width, height ], TEXTURE.SAMPLED | TEXTURE.STORAGE, '2d', levels );

		}
		const picture = this.picture, level = ( baseMipLevel: number ) => ( { texture: picture, view: picture.createView( { baseMipLevel, mipLevelCount: 1 } ) } ), groups = ( k: number ) => [ width, height ].map( ( n ) => Math.ceil( Math.max( n >> k, 1 ) / 8 ) ) as [ number, number ];
		kit.computing( 'what lies behind', ( pass ) => {

			kit.compute( 'what lies behind', taken ).run( pass, { frame, out: level( 0 ) }, ...groups( 0 ) );
			for ( let k = 1; k < levels; k ++ ) kit.compute( 'what lies behind, blurred', taken, 'halve' ).run( pass, { finer: level( k - 1 ), out: level( k ) }, ...groups( k ) );

		} );
		return picture;

	}

	destroy(): void { this.picture?.destroy(); }

}
