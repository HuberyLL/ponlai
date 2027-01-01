// The light that a place gets from the liquids round it that shine ( Glare.ts ): from rings round it, each twice as wide as the last, of which the one counts
// most that is as far off as the place lies over the liquid. So lava lights the cliff it runs under, and a spring the reeds and the mist on its bank.
struct Glare { corner: vec2f, side: f32, base: f32, gain: f32, levels: f32, steams: f32, spare: f32 }       // where the map begins, how wide it is, over what its heights count; how many times brighter all that glows is than at night, 0 where nothing does; how often the map is there; whether anything steams within it, or has lights that float over it ( steam.wgsl )
@group( 0 ) @binding( 154 ) var<uniform> glare: Glare;
@group( 0 ) @binding( 155 ) var glare_map: texture_2d<f32>;
@group( 0 ) @binding( 156 ) var glare_by: sampler;

/** `n`: which way the place faces, 0 for air, that is lit from all sides. Over a white card's brightness times pi. */
fn glareOn( p: vec3f, n: vec3f ) -> vec3f {

	if ( glare.gain <= 0 ) { return vec3f( 0 ); }
	let uv = ( p.xz - glare.corner ) / glare.side;
	let inside = smoothstep( 0.5, 0.42, max( abs( uv.x - 0.5 ), abs( uv.y - 0.5 ) ) );
	if ( inside <= 0 ) { return vec3f( 0 ); }
	let cell = glare.side / f32( textureDimensions( glare_map ).x );
	var sum = vec3f( 0 );
	for ( var k = 0; k < i32( glare.levels ); k += 1 ) {

		let far = cell * exp2( f32( k ) );
		// ( what faces a side is lit from there )
		let g = textureSampleLevel( glare_map, glare_by, uv + n.xz * 0.8 * far / glare.side, f32( k ) );
		let all_ = g.r + g.g + g.b;
		if ( all_ <= 1e-6 ) { continue; }
		let over = p.y - glare.base - g.a / all_;
		// ( from under it nothing is seen of it )
		let x = max( over + 0.3, 0.0 ) / far;
		let counts = x / ( 0.35 + x * x ) * smoothstep( -0.6, 0.3, over );
		let toward = normalize( vec3f( n.x, -0.4 * min( x, 2.0 ) - 0.05, n.z ) );
		sum += g.rgb * counts * select( 0.25 + 0.75 * max( dot( n, toward ), 0.0 ), 0.3, dot( n, n ) < 0.5 );

	}
	return sum * inside * glare.gain * 1.7 * 3.14159;

}
