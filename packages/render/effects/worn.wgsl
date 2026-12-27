// needs: common.wgsl, curled.wgsl
// How a thing wears away that turns to ash: each place of it goes at its own moment, one patch after another from its
// edges inward. What is left of the thing (the scene's own shader) and what flies off it (flight.wgsl) ask the same
// question, so that a flake leaves just where the thing ends.

/** Uneven, from 0 to 1, with patches about a metre over `often` wide. */
fn patchy( p: vec3f ) -> f32 {

	let i = floor( p );
	let f = fract( p );
	let w = f * f * ( 3 - 2 * f );
	var sum = 0.0;
	for ( var c = 0u; c < 8; c ++ ) {

		let o = vec3f( vec3u( c & 1, ( c >> 1 ) & 1, c >> 2 ) );
		let g = mix( 1 - w, w, o );
		sum += g.x * g.y * g.z * chances( vec3u( vec3i( i + o ) ), 0 ).x;

	}
	return sum;

}

/** What part of the thing has gone before a place on it goes, 0 to 1. `p`: where it is in the thing's own room. */
fn wornAt( p: vec3f ) -> f32 {

	let by = 0.42 * patchy( p * 3.1 ) + 0.3 * patchy( p * 8.3 + 5.7 ) + 0.18 * patchy( p * 21 ) + 0.1 * patchy( p * 53 );
	// (as many places go in every moment: the sum of four such lies round a half and thins out to both sides)
	return smoothstep( 0.2, 0.8, by );

}
