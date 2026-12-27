// The shifts of a picture's frames, for a still taken from many of them: together they weigh the
// neighbourhood of a pixel as the offline renderer's filter does (Blackman-Harris, 3 pixels across).

const HALF = 1.5, STEPS = 512;
const weight = ( x: number ) => {

	const t = 2 * Math.PI * ( x / ( 2 * HALF ) + 0.5 );
	return 0.35875 - 0.48829 * Math.cos( t ) + 0.14128 * Math.cos( 2 * t ) - 0.01168 * Math.cos( 3 * t );

};
const summed = Array.from( { length: STEPS + 1 }, () => 0 );
for ( let i = 0; i < STEPS; i ++ ) summed[ i + 1 ] = summed[ i ] + weight( - HALF + ( i + 0.5 ) / STEPS * 2 * HALF );

function placed( u: number ): number {

	const want = u * summed[ STEPS ];
	let i = 0;
	while ( i < STEPS - 1 && summed[ i + 1 ] < want ) i ++;
	return - HALF + ( i + ( want - summed[ i ] ) / ( summed[ i + 1 ] - summed[ i ] ) ) / STEPS * 2 * HALF;

}

/** The shifts of a still of `count` frames, pixels. */
export function shiftsOf( count: number ): [ x: number, y: number ][] {

	const raw = Array.from( { length: count }, ( _, i ) => [ 0.7548776662466927, 0.5698402909980532 ].map( ( step ) => placed( ( 0.5 + i * step ) % 1 ) ) );
	// (so few do not lie evenly round the pixel's middle, and the whole picture would stand a little aside)
	const mean = [ 0, 1 ].map( ( a ) => raw.reduce( ( sum, s ) => sum + s[ a ], 0 ) / count );
	return raw.map( ( s ) => [ s[ 0 ] - mean[ 0 ], s[ 1 ] - mean[ 1 ] ] );

}
