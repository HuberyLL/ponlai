// The wood's sky and sun as the water knows them (packages/render/sea/Heaven.ts): the same panorama, laid out from the zenith down to the horizon.
import type { Panorama, Shining, Vec } from '../../../packages/render/light/index.ts';
import { SkyOverWater, type Kernels, type Photo } from '../../../packages/render/sea/index.ts';

const float = new Float32Array( 1 ), bits = new Uint32Array( float.buffer );
/** A number as sixteen bits; no light is below nothing. */
function half( value: number ): number {

	float[ 0 ] = Math.min( Math.max( value, 0 ), 65504 );
	const e = ( bits[ 0 ] >> 23 ) - 112;
	if ( e <= 0 ) return e < - 10 ? 0 : ( bits[ 0 ] & 0x7fffff | 0x800000 ) >> 14 - e;
	return e << 10 | ( bits[ 0 ] & 0x7fffff ) >> 13;

}

/** The upper half of a panorama, turned round: the water's map runs the other way. And the light that it all throws on level ground. */
function photoOf( { width, height, data }: Panorama ): { photo: Photo; level: Vec } {

	const rows = height / 2, texels = new Uint16Array( width * rows * 4 ), level = [ 0, 0, 0 ];
	for ( let y = 0; y < rows; y ++ ) {

		const down = ( y + 0.5 ) / height * Math.PI, piece = Math.sin( down ) * Math.cos( down ) * ( Math.PI / height ) * ( 2 * Math.PI / width );
		for ( let x = 0; x < width; x ++ ) for ( let c = 0; c < 3; c ++ ) {

			const light = data[ ( y * width + width - 1 - x ) * 4 + c ];
			texels[ ( y * width + x ) * 4 + c ] = half( light );
			level[ c ] += light * piece;

		}

	}
	return { photo: { width, height: rows, texels }, level: level as unknown as Vec };

}

export function heavenOf( kernels: Kernels, { sun, sky }: Shining ): SkyOverWater {

	const { photo, level } = photoOf( sky ), [ x, y, z ] = sun?.toward ?? [ 0, 1, 0 ], way = Math.atan2( - z, x );
	// (its `at` is where across the picture the sun stands: that the wood's are told from the east on)
	return new SkyOverWater( kernels, { photo, at: 0.5 - way / ( 2 * Math.PI ) + 0.5, height: Math.asin( y ), way, sun: ( sun?.light ?? [ 0, 0, 0 ] ).map( ( c ) => c * Math.PI ) as unknown as Vec, sky: level, air: { far: 1e12, colour: [ 0, 0, 0 ], height: 0.05, hides: 0 } } );

}
