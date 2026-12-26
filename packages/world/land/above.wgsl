// needs: nothing
// The world seen from above, a texel to every few metres: how much of the sky the land itself leaves open there, how deep
// in the wood it lies, how wet it is, and how level. Worked out once, from how high the ground is and how much water passes.
@group( 0 ) @binding( 0 ) var heights: texture_2d<f32>;      // height, and the ground whose water passes, m²
@group( 0 ) @binding( 1 ) var above: texture_storage_2d<rgba8unorm, write>;
@group( 0 ) @binding( 2 ) var<uniform> how: vec4f;            // metres a texel, the sea's level

fn high( p: vec2i ) -> f32 { return textureLoad( heights, clamp( p, vec2i( 0 ), vec2i( textureDimensions( heights ) ) - 1 ), 0 ).r; }
fn mess( p: vec2f ) -> f32 {

	let i = floor( p );
	let f = p - i;
	let u = f * f * ( 3 - 2 * f );
	let q = vec2u( vec2i( i ) + 32768 );
	return mix( mix( lot( q ), lot( q + vec2u( 1, 0 ) ), u.x ), mix( lot( q + vec2u( 0, 1 ) ), lot( q + 1 ), u.x ), u.y );

}
fn lot( p: vec2u ) -> f32 {

	var h = ( p.x * 1597334677u ) ^ ( p.y * 3812015801u );
	h = ( h ^ ( h >> 15 ) ) * 2246822519u;
	return f32( h ^ ( h >> 13 ) ) / 4294967296.0;

}

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let at = vec2i( id.xy );
	let y = high( at );
	var open = 0.0;
	for ( var w = 0; w < 24; w ++ ) {

		let a = ( f32( w ) + 0.5 ) / 24 * 6.2831853;
		let d = vec2f( cos( a ), sin( a ) );
		var most = 0.0;
		var far = 1.5;
		for ( var k = 0; k < 26; k ++ ) {

			most = max( most, ( high( at + vec2i( round( d * far ) ) ) - y ) / ( far * how.x ) );
			far *= 1.24;

		}
		// ( of the light from up there, weighed by how steeply it falls: one less the sine squared of the edge of what is in the way )
		open += 1 / ( 1 + most * most );

	}
	open /= 24;
	let gx = ( high( at + vec2i( 1, 0 ) ) - high( at - vec2i( 1, 0 ) ) ) / ( 2 * how.x );
	let gz = ( high( at + vec2i( 0, 1 ) ) - high( at - vec2i( 0, 1 ) ) ) / ( 2 * how.x );
	let steep = sqrt( gx * gx + gz * gz );
	let flow = textureLoad( heights, at, 0 ).g;
	let wet = clamp( log2( max( 1.0, flow / 900 / ( 0.03 + steep ) ) ) / 14, 0.0, 1.0 );
	let over = y - how.y;
	let p = vec2f( at ) * how.x;
	let patches = mess( p / 420 ) * 0.5 + mess( p / 170 + 31.7 ) * 0.32 + mess( p / 61 + 7.9 ) * 0.18;
	// woods keep to where it is neither too steep nor too close to the sea, and leave the open to grass
	var wood = smoothstep( 0.36, 0.52, patches + 0.25 * ( wet - 0.35 ) + 0.1 * smoothstep( 0.15, 0.5, steep ) );
	wood *= smoothstep( 3.0, 7.0, over ) * smoothstep( 1.25, 0.8, steep ) * smoothstep( 520.0, 330.0, over );
	textureStore( above, id.xy, vec4f( open, wood, wet, 1 / ( 1 + steep ) ) );

}
