// How much light a rough glossy surface turns back, all directions together: what is left of the
// light for the colour under the gloss, and how strong a blurred reflection has to be.
//
// The gloss is the usual one: tiny mirrors spread as GGX with Smith's shadowing, each mirroring as a
// dielectric does. `shine` scales what it turns back straight on: 0.5 is a refractive index of 1.45.

export const TABLE = 32;
/** What the table's first three numbers stand for: reflection straight on. */
const F0S = [ 0.01, 0.03, 0.07 ];
const STRAIGHT_ON = ( 0.45 / 2.45 ) ** 2;

function fresnel( c: number, eta: number ): number {

	const g = Math.sqrt( eta * eta - 1 + c * c ), a = ( g - c ) / ( g + c ), b = ( c * ( g + c ) - 1 ) / ( c * ( g - c ) + 1 );
	return 0.5 * a * a * ( 1 + b * b );

}

/** Looking at `mu` (the cosine to the normal): how much of the light gets past the mirrors' own shadows, and for each eta how far on average from straight on (0) to grazing (1) the mirrors are met. */
function measured( mu: number, rough: number, etas: readonly number[], n: number ): { past: number; graze: number[] } {

	const alpha = Math.max( rough * rough, 1e-4 ), side = Math.sqrt( 1 - mu * mu ), length = Math.hypot( alpha * side, mu ), x = alpha * side / length, z = mu / length;
	const lambda = ( c: number ) => 0.5 * ( Math.sqrt( 1 + alpha * alpha * Math.max( 1 / ( c * c ) - 1, 0 ) ) - 1 ), own = lambda( mu ), graze = etas.map( () => 0 );
	let past = 0;
	for ( let i = 0; i < n; i ++ ) for ( let j = 0; j < n; j ++ ) {

		// (only the mirrors seen from here: Heitz, Sampling the GGX Distribution of Visible Normals, 2018)
		const r = Math.sqrt( ( i + 0.5 ) / n ), p = 2 * Math.PI * ( j + 0.5 ) / n, a = r * Math.cos( p ), s = 0.5 * ( 1 + z ), b = ( 1 - s ) * Math.sqrt( 1 - a * a ) + s * r * Math.sin( p ), c = Math.sqrt( Math.max( 0, 1 - a * a - b * b ) );
		const hx = alpha * ( - z * b + x * c ), hy = alpha * a, hz = Math.max( 0, x * b + z * c ), l = Math.hypot( hx, hy, hz ), vh = ( hx * side + hz * mu ) / l, out = 2 * vh * hz / l - mu;
		if ( out <= 0 ) continue;
		const g = ( 1 + own ) / ( 1 + own + lambda( out ) );
		past += g;
		etas.forEach( ( eta, k ) => {

			const f0 = ( ( eta - 1 ) / ( eta + 1 ) ) ** 2;
			graze[ k ] += g * ( fresnel( vh, eta ) - f0 ) / ( 1 - f0 );

		} );

	}
	return { past: past / n ** 2, graze: graze.map( ( s ) => s / past ) };

}

const etaOf = ( f0: number ) => ( 1 + Math.sqrt( f0 ) ) / ( 1 - Math.sqrt( f0 ) );

/** By the cosine across and the roughness down, TABLE each: how far toward grazing for three reflections straight on, then how much gets past the mirrors' own shadows (gloss.wgsl). */
export function glossTable(): Float32Array {

	const out = new Float32Array( TABLE * TABLE * 4 ), etas = F0S.map( etaOf );
	for ( let y = 0; y < TABLE; y ++ ) for ( let x = 0; x < TABLE; x ++ ) {

		const { past, graze } = measured( ( x + 0.5 ) / TABLE, ( y + 0.5 ) / TABLE, etas, 16 );
		out.set( [ ...graze, past ], ( y * TABLE + x ) * 4 );

	}
	return out;

}

/** What part of the light from everywhere the gloss turns back. */
export function glossShare( rough: number, shine: number ): number {

	const f0 = 2 * shine * STRAIGHT_ON, N = 16;
	if ( f0 === 0 ) return 0;
	let sum = 0;
	for ( let i = 0; i < N; i ++ ) {

		const mu = ( i + 0.5 ) / N, { past, graze } = measured( mu, rough, [ etaOf( f0 ) ], 16 );
		sum += 2 * mu / N * past * ( f0 + ( 1 - f0 ) * graze[ 0 ] );

	}
	return sum;

}
