// bow.wgsl: the rainbow: the light that the drops of falling rain turn back, each colour at its own angle from the point opposite the
// sun. It stands wherever the look goes through rain that the sun reaches.
//!use lamp.wgsl
//!use shower.wgsl

@group( 0 ) @binding( 9 ) var<storage, read> showers: array<Shower>;		// up to the first that has no rain in it
@group( 0 ) @binding( 42 ) var<storage, read> turned_back: array<vec4f>;	// how much of the light falling rain sends a way, beside what it would if it sent it evenly all round, for every eighth of a degree from the point opposite the sun ( RainbowTable.data.ts )

fn bow( o: vec3f, d: vec3f, far: f32 ) -> vec3f {

	let at = acos( clamp( - dot( d, V.sun.xyz ), - 1.0, 1.0 ) ) / PI * 1440.0 - 0.5;
	if ( at > 510.0 || V.sun.w > 0.0 ) { return vec3f( 0.0 ); }
	let i = u32( max( at, 0.0 ) );
	let colour = mix( turned_back[ i ].xyz, turned_back[ i + 1u ].xyz, max( at, 0.0 ) - f32( i ) );
	let g = max( length( d.xy ), 1e-3 );
	var r = vec3f( 0.0 );

	for ( var k = 0u; k < arrayLength( &showers ); k ++ ) {

		let s = showers[ k ];
		if ( s.thick <= 0.0 ) { break; }

		// the stretch of the look that lies in it
		let m = s.at + s.lean * s.base * 0.5 - o.xy;
		let mid = dot( m, d.xy ) / ( g * g );
		let off = m - d.xy * mid;
		let half = sqrt( max( 4.0 * s.wide * s.wide - dot( off, off ), 0.0 ) ) / g;
		let first = max( mid - half, 0.0 );
		let long = min( mid + half, far ) - first;
		if ( long <= 0.0 ) { continue; }

		for ( var n = 0u; n < 3u; n ++ ) {

			let t = first + long * ( f32( n ) + rnd() ) / 3.0;
			let w = risen( o + d * t );
			// ( most of it falls in the shade of its own cloud, and that is soon told )
			let sunny = through_clouds( w, 0.0 );
			if ( sunny < 0.002 ) { continue; }
			r += long / 3.0 * falls( s, w ) * sunny * textureSampleLevel( air_left, smooth_, air_at( d, t ), 0.0 ).xyz * sunlight( w.z );

		}

	}

	// half of what a drop takes goes straight on round its edge and is no loss; of the rest the table tells, and the whole is made twice as strong as that, to be seen at once
	return r * V.thick * 1.1 * colour / ( 4.0 * PI );

}
