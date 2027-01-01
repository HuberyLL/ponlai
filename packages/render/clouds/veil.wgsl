// veil.wgsl: the clouds' shade in the clear air, for every way of a picture and up to every distance: there the air has less light of its own, and a
// little of the grey light under the clouds. Near a low sun the air before a dark cloud is far brighter than the cloud: a look that asked for the
// shade itself, at a few places of its way, would find something else each time. So one way for a whole patch of texels is gone through in many steps,
// and what the frames before found counts with it. Each way has its turn some times in a round; in between it only takes along what was found.
//!use before.wgsl
//!use wants.wgsl
//!use sight.wgsl

@group( 0 ) @binding( 65 ) var struck: texture_3d<f32>;							// glance.wgsl
@group( 0 ) @binding( 69 ) var veil0: texture_3d<f32>;							// of the frame before
@group( 0 ) @binding( 71 ) var veil_out: texture_storage_3d<rgba16float, write>;	// before.wgsl, `dimmed`
@group( 0 ) @binding( 72 ) var gleam_out: texture_storage_3d<rgba16float, write>;	// the light of a stroke of lightning in that air

override STRUCK: bool = false;	// whether there is one
override TURNS: f32 = 1.0;		// how many times in a round of looks a way is gone through ( Sight.ts )
const EACH = 2u;				// places in a slice, and where no frame before knew of it
const FIRST = 8u;
const ASKS = 0.1;				// so many places want the light near the ground under a closed sky: many of them the same

// The way that just passes over the sea's edge, on the side to which a look goes.
fn level( o: vec3f, d: vec3f ) -> vec3f {

	let a = normalize( d.xy );
	return normalize( vec3f( a, - 1.999 * sqrt( max( risen( o ).z, 0.1 ) * BEND ) - 2.0 * BEND * dot( o.xy, a ) ) );

}

@compute @workgroup_size( 8, 8 )
fn veil( @builtin( global_invocation_id ) g: vec3u ) {

	let n = vec3u( textureDimensions( veil_out ).xy, SLICES );
	if ( any( g.xy >= n.xy ) ) { return; }
	state = hash3( vec3u( g.xy, E.frame ) ).x;
	let round_ = E.ahead.w > 0.0;
	let wide = vec2f( E.size ) / vec2f( n.xy );	// texels
	let along = way_at( ( vec2f( g.xy ) + 0.5 ) * wide );
	let known = E.lasts > 0.0 && inside( was_at( E.eye.xyz + along * REACH, 0u ) );
	let each = select( FIRST, EACH, known );
	let moment = f32( hash3( vec3u( g.xy, 7u ) ).x >> 8u ) / 16777216.0;
	// ( where a stroke lights nothing it is as if there were none )
	let lit = STRUCK && dot( along, E.struck.xyz ) >= E.struck.w;
	if ( known && ! lit && u32( E.now * TURNS + moment ) == u32( E.then * TURNS + moment ) ) {

		let size = vec2f( textureDimensions( veil0 ).xy );
		for ( var k = 0u; k < SLICES; k ++ ) {

			let u = column( clamp( was_at( E.eye.xyz + along * ends_at( k ), 0u ), vec2f( 0.0 ), vec2f( 1.0 ) ), size, round_ );
			let z = ( f32( k ) + 0.5 ) / f32( 2u * SLICES );
			textureStore( veil_out, vec3u( g.xy, k ), vec4f( textureSampleLevel( veil0, smooth_, vec3f( u, z ), 0.0 ).xyz, 0.0 ) );
			textureStore( veil_out, vec3u( g.xy, k + SLICES ), vec4f( E.gain * textureSampleLevel( veil0, smooth_, vec3f( u, z + 0.5 ), 0.0 ).xyz, 0.0 ) );
			if ( STRUCK ) { textureStore( gleam_out, vec3u( g.xy, k ), vec4f( 0.0 ) ); }

		}
		return;

	}
	let o = V.eye.xyz;
	var d = way_at( ( vec2f( g.xy ) + vec2f( rnd(), rnd() ) ) * wide );
	let wet = meets_sea( o, d );
	let top = rises_to( o, d, E.top );
	var past = false;
	var a = Before( vec3f( 1.0 ), vec3f( 0.0 ) );
	var from_ = 0.0;
	var all_ = vec3f( 0.0 );	// the clear air's light up to here, and what the clouds leave of it
	var kept = vec3f( 0.0 );
	var grey = vec3f( 0.0 );
	var gleam = vec3f( 0.0 );

	for ( var k = 0u; k < SLICES; k ++ ) {

		let to = ends_at( k );
		if ( ! past && to > wet ) {

			// a way that ends in the sea goes on along the sea's edge: texels over that ask here, too
			past = true;
			d = level( o, d );
			a = before( d, from_ );

		}
		let b = before( d, to );
		let own = max( b.light - a.light, vec3f( 0.0 ) );
		all_ += own;
		if ( from_ >= top ) { kept += own; } else {

			let less = max( a.left - b.left, vec3f( 0.0 ) ) * 0.6 / PI;
			for ( var j = 0u; j < each; j ++ ) {

				let r = mix( from_, to, ( f32( j ) + rnd() ) / f32( each ) );
				let m = risen( o + d * r );
				let v = through_clouds( m, 0.0 );
				kept += v / f32( each ) * own;
				if ( v >= 0.999 ) { continue; }
				let low = vec3f( m.xy, max( m.z, 5.0 ) );
				if ( V.flash.w > 0.0 && rnd() < ASKS ) { want_light( low ); }
				grey += ( 1.0 - v ) / f32( each ) * less * daylight( m );
				if ( STRUCK && V.flash.w > 0.0 ) {

					let i = net_of( low );
					if ( i < NETS ) { let s = in_nets( struck, broad_net( i ), low ); gleam += ( 1.0 - v ) / f32( each ) * less * PI / OVERHEAD * V.flash.w * select( vec3f( 0.0 ), s.xyz / max( s.w, 1e-6 ), s.w > 1e-5 ); }

				}

			}

		}
		a = b;
		from_ = to;

		var share = select( vec3f( 1.0 ), kept / max( all_, vec3f( 1e-9 ) ), all_ > vec3f( 1e-9 ) );
		var light = grey;
		let uv = was_at( E.eye.xyz + along * to, 0u );
		if ( E.lasts > 0.0 && inside( uv ) ) {

			let u = column( uv, vec2f( textureDimensions( veil0 ).xy ), round_ );
			let z = ( f32( k ) + 0.5 ) / f32( 2u * SLICES );
			share = mix( textureSampleLevel( veil0, smooth_, vec3f( u, z ), 0.0 ).xyz, share, E.airs );
			light = mix( E.gain * textureSampleLevel( veil0, smooth_, vec3f( u, z + 0.5 ), 0.0 ).xyz, light, E.airs );

		}
		textureStore( veil_out, vec3u( g.xy, k ), vec4f( share, 0.0 ) );
		textureStore( veil_out, vec3u( g.xy, k + SLICES ), vec4f( light, 0.0 ) );
		if ( STRUCK ) { textureStore( gleam_out, vec3u( g.xy, k ), vec4f( gleam, 0.0 ) ); }

	}

}
