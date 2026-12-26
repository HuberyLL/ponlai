// The baked surfaces of the ground ( tools/world/surfaces.mjs ) as pictures on the graphics card, for ground.wgsl.
import { TEXTURE, type GpuBuffer, type GpuTexture, type Kit } from '../../render/detail/index.ts';

export interface Baked { side: number; grain: number; layers: { name: string; wide: number; high: number; middle: number; grain: number; mean: [ number, number, number ] }[] }
export interface Surfaces { layers: GpuBuffer; layerColours: GpuTexture; layerShapes: GpuTexture; layerGrains: GpuTexture }

/** in the order ground.wgsl numbers them */
const ORDER = [ 'sand', 'wet-sand', 'pebbles', 'gravel', 'soil', 'wood-floor', 'turf', 'scree', 'cliff', 'limestone', 'sea-bed' ];

export async function surfacesOf( kit: Kit, baked: Baked, read: ( name: string ) => Promise<ArrayBuffer> ): Promise<Surfaces> {

	const { side, grain } = baked, sizes = [ side, side, grain ], levels = sizes.map( ( s ) => Math.log2( s ) + 1 );
	const all = [ 'colours', 'shapes', 'grains' ].map( ( name, k ) => kit.texture( name, 'rgba8unorm', [ sizes[ k ], sizes[ k ], ORDER.length ], TEXTURE.SAMPLED | TEXTURE.COPY_DST, '2d', levels[ k ] ) );
	const numbers = new Float32Array( ORDER.length * 8 );
	await Promise.all( ORDER.map( async ( name, z ) => {

		const l = baked.layers.find( ( b ) => b.name === name );
		if ( ! l ) throw new Error( `world: no surface '${ name }' is baked` );
		numbers.set( [ l.wide, l.high, l.middle, l.grain, ...l.mean, name === 'cliff' || name === 'limestone' || name === 'sea-bed' ? 0 : 1 ], z * 8 );
		const bytes = await read( `${ name }.bin` );
		let at = 0;
		all.forEach( ( texture, k ) => {

			for ( let level = 0; level < levels[ k ]; level ++ ) {

				const s = sizes[ k ] >> level;
				kit.device.queue.writeTexture( { texture, mipLevel: level, origin: [ 0, 0, z ] }, new Uint8Array( bytes, at, s * s * 4 ), { bytesPerRow: s * 4, rowsPerImage: s }, [ s, s, 1 ] );
				at += s * s * 4;

			}

		} );

	} ) );
	return { layers: kit.uniform( 'layers', numbers ), layerColours: all[ 0 ], layerShapes: all[ 1 ], layerGrains: all[ 2 ] };

}
