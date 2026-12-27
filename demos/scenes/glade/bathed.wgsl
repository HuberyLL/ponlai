// bathed.wgsl: the light of what lies in the water, seen through its still surface ( bent.wgsl ). The wood has lit it as if it lay dry, by all but the sun: here
// that light passes the surface and the water over it, and the sun comes as the waves throw it. It is written as the water's own shader looks it up
// (packages/render/sea/sunken.wgsl).
//!use eye.wgsl
//!use sunlit.wgsl

struct Bathed {
	to_wide: mat4x4f,		// the wood's colours are a screen's, the water's those of Rec. 2020; and back
	to_screen: mat4x4f,
	open: vec4f,			// the open sky's light on level ground
	size: vec2u,
	pad: vec2f,				// how much wider this picture is than the eye's, on each side
	thick: f32,				// how much of a beam a metre of the mist stops
	slack: vec3f,
};

@group( 0 ) @binding( 0 ) var<uniform> P: Bathed;
@group( 0 ) @binding( 1 ) var<uniform> E: Eye;
@group( 0 ) @binding( 2 ) var<storage, read_write> lit: array<vec4f>;	// what the wood's light makes of it, and what the water makes of that
@group( 0 ) @binding( 3 ) var far: texture_depth_2d;
@group( 0 ) @binding( 4 ) var front: texture_2d<f32>;
@group( 0 ) @binding( 5 ) var facing: texture_2d<f32>;
@group( 0 ) @binding( 7 ) var<uniform> W: Sunlit;
@group( 0 ) @binding( 8 ) var net: texture_2d<f32>;
@group( 0 ) @binding( 9 ) var depths: texture_2d<f32>;
@group( 0 ) @binding( 10 ) var shade: texture_2d<f32>;
@group( 0 ) @binding( 11 ) var smooth_round: sampler;
@group( 0 ) @binding( 12 ) var<uniform> M: Veil;
@group( 0 ) @binding( 13 ) var crossed: texture_3d<f32>;
@group( 0 ) @binding( 14 ) var aside: texture_3d<f32>;

fn unfolded( f: vec2f ) -> vec3f {

	let n = vec3f( f, 1.0 - abs( f.x ) - abs( f.y ) );
	let t = max( - n.z, 0.0 );
	let m = normalize( vec3f( n.xy - select( vec2f( - t ), vec2f( t ), n.xy >= vec2f( 0.0 ) ), n.z ) );
	return vec3f( m.x, - m.z, m.y );

}

@compute @workgroup_size( 8, 8 )
fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.size ) ) { return; }

	let i = id.y * P.size.x + id.x;
	let thing = textureLoad( far, id.xy, 0 );
	if ( thing <= 0.0 ) { return; }

	// Where it lies: down to the water, and on from there as the water bends the way.
	let d = way_out( E, vec2f( id.xy ) + 0.5 - P.pad );
	let whole = NEAR / thing / dot( d, E.ahead.xyz );
	var level = water_there( E.at.xy + d.xy * whole ).x;
	var s = E.at.xyz;
	for ( var k = 0; k < 3; k ++ ) {

		s = E.at.xyz + d * ( ( level - E.at.z ) / min( d.z, - 1e-3 ) );
		level = water_there( s.xy ).x;

	}

	let under = whole - distance( s, E.at.xyz );
	let b = vec3f( d.xy / WATER, - sqrt( 1.0 - dot( d.xy, d.xy ) / ( WATER * WATER ) ) );
	let p = select( E.at.xyz + d * whole, s + b * under, under > 0.0 );
	let deep = level - p.z;
	let clear = exp( - P.thick * whole );
	let colour = max( ( P.to_wide * vec4f( textureLoad( front, id.xy, 0 ).rgb, 0.0 ) ).rgb, vec3f( 0.0 ) );
	let around = ( P.to_wide * vec4f( lit[ i ].rgb, 0.0 ) ).rgb;
	let up = unfolded( textureLoad( facing, id.xy, 0 ).xy );
	var light = around;

	if ( deep > 0.0 ) {

		// (the sky is seen through a window 48 degrees wide: an upright face, which has half of it in the open, gets a fifth of what level ground does)
		let above = ( up.z + sqrt( up.z * up.z + 0.16 * ( 1.0 - up.z * up.z ) ) ) / ( 1.0 + max( up.z, - 0.9 ) );
		let share = open_at( p.xy, deep ).y;
		light = around * above * depths_at( deep, 0 ) / P.open.rgb + clear * colour / PI * ( sun_on_ground( p.xy, up, deep ) / ( WATER * WATER ) + share * depths_at( deep, 2 ) * ( 0.5 + 0.5 * up.z ) );
		light /= 1.0 - colour * depths_at( deep, 1 );

	} else {

		light += clear * colour / PI * W.sunlight.rgb * open_at( p.xy, 0.0 ).x * max( dot( up, W.toward.xyz ), 0.0 );

	}

	lit[ i ] = vec4f( ( P.to_screen * vec4f( light, 0.0 ) ).rgb, 1.0 );

}
