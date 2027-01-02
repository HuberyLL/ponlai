// needs: frame.wgsl, pools.wgsl, airs.wgsl
// Where the sea of clouds lies. Once for a world: how low the land is round a place, for there the mist gathers, and how high it
// stands about it, for that keeps the wind out. Then with each picture: how high the mist stands now, as it drifts, swells and sinks.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var land: texture_2d<f32>;                    // how high the ground is
@group( 0 ) @binding( 2 ) var from_: texture_2d<f32>;
@group( 0 ) @binding( 3 ) var into: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 133 ) var grains: texture_3d<f32>;                // poolsgrain.wgsl
@group( 0 ) @binding( 134 ) var rolling_: sampler;

/** m: the land that is asked for its lowest, for its highest far round, and for its highest close by; and how far all three are smoothed */
const LOWEST = 1300.0;
const WALLS = 3000.0;
const PEAKS = 800.0;
const SMOOTHED = 650.0;

fn within_( at: vec2i ) -> vec2i { return clamp( at, vec2i( 0 ), vec2i( textureDimensions( from_ ) ) - 1 ); }

@compute @workgroup_size( 8, 8 ) fn begin( @builtin( global_invocation_id ) at: vec3u ) {

	let many = textureDimensions( land ) / textureDimensions( into );
	var low = 1e5;
	var high = -1e5;
	for ( var j = 0u; j < many.y; j ++ ) { for ( var i = 0u; i < many.x; i ++ ) { let h = max( textureLoad( land, at.xy * many + vec2u( i, j ), 0 ).r, pools.size.y ); low = min( low, h ); high = max( high, h ); } }
	textureStore( into, at.xy, vec4f( low, high, high, 1 ) );

}

fn gathers( at: vec2i, way: vec2i ) -> vec4f {

	let texel = pools.size.x / f32( textureDimensions( from_ ).x );
	let far = i32( WALLS / texel );
	// ( a small world has small texels: some of them are enough )
	let step = max( far / 32, 1 );
	var s = textureLoad( from_, at, 0 );
	for ( var k = - far; k <= far; k += step ) {

		let there = textureLoad( from_, within_( at + way * k ), 0 );
		let off = abs( f32( k ) ) * texel;
		s.y = max( s.y, there.y );
		if ( off <= LOWEST ) { s.x = min( s.x, there.x ); }
		if ( off <= PEAKS ) { s.z = max( s.z, there.z ); }

	}
	return s;

}
fn smooths( at: vec2i, way: vec2i ) -> vec4f {

	let texel = pools.size.x / f32( textureDimensions( from_ ).x );
	let far = i32( 2.0 * SMOOTHED / texel );
	let step = max( far / 32, 1 );
	var s = vec4f( 0 );
	var all_ = 0.0;
	for ( var k = - far; k <= far; k += step ) {

		let x = f32( k ) * texel / SMOOTHED;
		let w = exp( - x * x );
		s += w * textureLoad( from_, within_( at + way * k ), 0 );
		all_ += w;

	}
	return s / all_;

}
@compute @workgroup_size( 8, 8 ) fn gather_x( @builtin( global_invocation_id ) at: vec3u ) { textureStore( into, at.xy, gathers( vec2i( at.xy ), vec2i( 1, 0 ) ) ); }
@compute @workgroup_size( 8, 8 ) fn gather_y( @builtin( global_invocation_id ) at: vec3u ) { textureStore( into, at.xy, gathers( vec2i( at.xy ), vec2i( 0, 1 ) ) ); }
@compute @workgroup_size( 8, 8 ) fn smooth_x( @builtin( global_invocation_id ) at: vec3u ) { textureStore( into, at.xy, smooths( vec2i( at.xy ), vec2i( 1, 0 ) ) ); }
@compute @workgroup_size( 8, 8 ) fn smooth_y( @builtin( global_invocation_id ) at: vec3u ) { textureStore( into, at.xy, smooths( vec2i( at.xy ), vec2i( 0, 1 ) ) ); }

fn grained( at: vec2f, wide: f32, layer: f32 ) -> f32 { return textureSampleLevel( grains, rolling_, vec3f( at / wide, layer ), 0.0 ).r; }

/** m/s: how fast the whole of it drifts, and how fast its waves go over it */
const DRIFTS = 5.0;
const WAVES = 9.0;
@compute @workgroup_size( 8, 8 ) fn lay( @builtin( global_invocation_id ) g: vec3u ) {

	let at = g.xy + vec2u( 0u, u32( pools.strip.x ) );
	let uv = ( vec2f( at ) + 0.5 ) / vec2f( textureDimensions( into ) );
	let p = ( uv - 0.5 ) * pools.size.x;
	let lies = textureSampleLevel( from_, pools_by, uv, 0.0 );
	let walled = smoothstep( 150.0, 1100.0, lies.y - lies.x );
	let peaks = smoothstep( 200.0, 700.0, lies.z - lies.x );
	let q = p - frame.wind.xy * DRIFTS * pools.much.y;
	let w = p - frame.wind.xy * WAVES * pools.much.y;
	let turns = pools.much.y * 0.0004;
	// where there is any: in wide fields of many kilometres, of which hollows are full first
	let field = 0.65 * grained( q, 31000.0, 0.13 + turns ) + 0.35 * grained( q, 9700.0, 0.61 + turns ) + 0.16 * ( walled - 0.5 );
	// ( the air of a place may have more of it than another, or none: there it gets shallower and sinks into the ground, for a face
	// that went back at once would be steeper than poolsseen.wgsl's long steps allow for )
	let own = select( 1.0, airAt( p ).lies.z, placed_air.size.y > 0.0 );
	let much = pools.much.x * max( own, 1.0 );
	let full = smoothstep( 0.92 - 0.75 * much, 1.2 - 0.75 * much, field ) * min( own, 1.0 );
	// its face heaves: broad swells, and lumps on them
	let heaves = 520.0 * ( grained( w, 6100.0, 0.37 + 2.0 * turns ) - 0.5 ) + 300.0 * ( grained( w, 2300.0, 0.83 + 3.0 * turns ) - 0.5 );
	let high = lies.x - 90.0 + full * ( 130.0 + ( 0.2 + 0.8 * walled ) * ( 420.0 + heaves ) );
	// the bands: where mountains stand up out of it, some hundred metres over its face
	let some = smoothstep( 0.5, 0.68, grained( vec2f( q.x * 0.7 + q.y * 0.3, q.y ), 5300.0, 0.29 + 2.0 * turns ) );
	let hangs = lies.x + 650.0 + 1100.0 * grained( q, 12500.0, 0.47 ) + 160.0 * ( grained( q, 2900.0, 0.71 ) - 0.5 );
	textureStore( into, at, vec4f( high, hangs, some * peaks * pools.size.z * min( own, 1.0 ), lies.x ) );

}
