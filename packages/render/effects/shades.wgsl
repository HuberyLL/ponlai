// needs: common.wgsl, fitted.wgsl, clouds.wgsl, castmap.wgsl
// What pieces that fly about and dust leave of the sun's light, as the light asks for it (render/light/open.wgsl,
// which this stands in for). The dust that is asked is that of the two nearest clouds.
@group( 0 ) @binding( 27 ) var<uniform> cast_: Cast;
@group( 0 ) @binding( 28 ) var pieces: texture_depth_2d;
@group( 0 ) @binding( 29 ) var clamps: sampler;
@group( 0 ) @binding( 30 ) var<uniform> cloudA: Cloud;
@group( 0 ) @binding( 31 ) var cellsA: texture_3d<f32>;
@group( 0 ) @binding( 32 ) var<uniform> cloudB: Cloud;
@group( 0 ) @binding( 33 ) var cellsB: texture_3d<f32>;

/** What part of the sun a piece hides from a place: between the four texels round it. */
fn hiddenBy( p: vec3f ) -> f32 {

	let q = vec4f( p, 1 );
	let at = vec3f( dot( cast_.u, q ), dot( cast_.v, q ), dot( cast_.d, q ) );
	if ( cast_.pieces == 0 || any( abs( at.xy ) >= vec2f( 0.995 ) ) || at.z <= 0 || at.z >= 1 ) { return 0; }
	let st = vec2f( at.x + 1, 1 - at.y ) * 0.5 * f32( textureDimensions( pieces ).x ) - 0.5;
	let i = vec2i( floor( st ) );
	let f = fract( st );
	// (so much nearer must it be, or a piece would shade itself)
	let z = at.z - 0.006 * length( cast_.d.xyz );
	let before = vec4f( vec4<bool>( textureLoad( pieces, i, 0 ) < z, textureLoad( pieces, i + vec2i( 1, 0 ), 0 ) < z, textureLoad( pieces, i + vec2i( 0, 1 ), 0 ) < z, textureLoad( pieces, i + vec2i( 1, 1 ), 0 ) < z ) );
	return mix( mix( before.x, before.y, f.x ), mix( before.z, before.w, f.x ), f.y );

}

/** How much of a cloud lies between a place and the sun: each of its cells knows that for itself (cloudlit.wgsl), so the first one that a ray meets is asked. */
fn behind( c: Cloud, cells: texture_3d<f32>, p: vec3f, toward: vec3f ) -> f32 {

	let span = spanOf( c.cells, p, toward, 1e6 );
	if ( span.x >= span.y ) { return 0; }
	return textureSampleLevel( cells, clamps, amongCells( c.cells, p + toward * span.x ), 0 ).y;

}

fn leftOf( p: vec3f, toward: vec3f ) -> f32 {

	return ( 1 - hiddenBy( p ) ) * exp( - behind( cloudA, cellsA, p, toward ) - behind( cloudB, cellsB, p, toward ) );

}
