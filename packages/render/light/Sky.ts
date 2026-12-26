// The sky as light: how much of it each direction of a set stands for.
import type { Vec } from './Directions.ts';

/** A round picture of the sky in true brightness: rows from straight up, columns from the east by the north, four numbers a texel. */
export interface Panorama { width: number; height: number; data: Float32Array }

/** Which of some directions each texel lies nearest to, for every other row and column of a picture so large or for all of them. */
const nearest = new WeakMap<readonly Vec[], { width: number; near: Uint16Array }>();
/** What was shared out last among some directions, and of which sky. */
const shared = new WeakMap<readonly Vec[], { data: Float32Array; shares: Vec[] }>();

/** Shares the upper half of the sky out among directions, each texel to the nearest: what a card facing
 * each one gets from its piece. A piece is told by one direction, so the sum on a level card comes out
 * a little off; the shares are weighed by their height to set it right. */
export function sharedOut( sky: Panorama, directions: readonly Vec[] ): Vec[] {

	const { width, height, data } = sky, last = shared.get( directions );
	if ( last?.data === data ) return last.shares;
	const flat = Float32Array.from( directions.flat() ), sums = new Float64Array( directions.length * 3 ), whole = [ 0, 0, 0 ], level = [ 0, 0, 0 ];
	// (a texel is far smaller than a piece: every other one is enough, none twice the size of a piece's edge)
	const step = directions.length > 256 ? 1 : 2, had = nearest.get( directions ), near = had?.width === width ? had.near : new Uint16Array( Math.ceil( height / 2 / step ) * Math.ceil( width / step ) ), known = near === had?.near;
	let texel = 0;
	for ( let y = step >> 1; y < height / 2; y += step ) {

		const up = ( y + ( step > 1 ? 0 : 0.5 ) ) / height * Math.PI, sin = Math.sin( up ), cos = Math.cos( up ), area = sin * ( Math.PI / height ) * ( 2 * Math.PI / width ) * step * step;
		for ( let x = step >> 1; x < width; x += step ) {

			if ( ! known ) {

				const a = ( x + ( step > 1 ? 0 : 0.5 ) ) / width * 2 * Math.PI, dx = sin * Math.cos( a ), dz = - sin * Math.sin( a );
				let most = - 2;
				for ( let i = 0; i < flat.length; i += 3 ) {

					const c = flat[ i ] * dx + flat[ i + 1 ] * cos + flat[ i + 2 ] * dz;
					if ( c > most ) {

						most = c;
						near[ texel ] = i / 3;

					}

				}

			}
			const best = near[ texel ++ ] * 3;
			const o = ( y * width + x ) * 4;
			for ( let c = 0; c < 3; c ++ ) {

				const share = data[ o + c ] * area;
				sums[ best + c ] += share;
				whole[ c ] += share;
				level[ c ] += share * cos;

			}

		}

	}
	// (each share times a + b y, so that both sums are kept)
	const weigh = [ 0, 1, 2 ].map( ( c ) => {

		let one = 0, two = 0;
		directions.forEach( ( d, i ) => {

			one += sums[ i * 3 + c ] * d[ 1 ];
			two += sums[ i * 3 + c ] * d[ 1 ] ** 2;

		} );
		const b = ( level[ c ] - one ) / Math.max( two - one * one / Math.max( whole[ c ], 1e-30 ), 1e-30 );
		return { a: 1 - b * one / Math.max( whole[ c ], 1e-30 ), b };

	} );
	const shares = directions.map( ( d, i ) => [ 0, 1, 2 ].map( ( c ) => sums[ i * 3 + c ] * ( weigh[ c ].a + weigh[ c ].b * d[ 1 ] ) ) as unknown as Vec );
	nearest.set( directions, { width, near } );
	shared.set( directions, { data, shares } );
	return shares;

}

/** The picture and its halves, each half as wide and as high as the one before, down to a few texels. */
export function halves( sky: Panorama ): Panorama[] {

	const out = [ sky ];
	for ( let last = sky; last.height > 4; ) {

		const width = last.width / 2, height = last.height / 2, data = new Float32Array( width * height * 4 ), from = last.data, row = last.width * 4;
		for ( let y = 0; y < height; y ++ ) for ( let x = 0; x < width; x ++ ) for ( let c = 0; c < 4; c ++ ) {

			const o = y * 2 * row + x * 8 + c;
			data[ ( y * width + x ) * 4 + c ] = ( from[ o ] + from[ o + 4 ] + from[ o + row ] + from[ o + row + 4 ] ) / 4;

		}
		out.push( last = { width, height, data } );

	}
	return out;

}
