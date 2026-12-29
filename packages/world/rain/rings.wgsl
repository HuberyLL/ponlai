// needs: frame.wgsl
// The rings that drops send over still water where they fall in: how much it leans there. In each cell of a net one drop after another
// falls, each somewhere else in it; a ring widens, flattens and is gone before the next one.
fn ringLots( v: vec3u ) -> vec3f {

	// ( pcg3d: Jarzynski and Olano, Hash Functions for GPU Rendering, JCGT 2020 )
	var h = v * 1664525u + 1013904223u;
	h.x += h.y * h.z; h.y += h.z * h.x; h.z += h.x * h.y;
	h ^= h >> vec3u( 16u );
	h.x += h.y * h.z; h.y += h.z * h.x; h.z += h.x * h.y;
	return vec3f( h >> vec3u( 8u ) ) / 16777216.0;

}
fn ringsOf( p: vec2f, layer: u32 ) -> vec2f {

	const CELL = 0.2;      // metres
	const EVERY = 0.75;    // seconds
	let at = p / CELL + 0.37 * f32( layer );
	let mid = vec2i( floor( at ) );
	var slope = vec2f( 0 );
	for ( var y = -1; y <= 1; y ++ ) { for ( var x = -1; x <= 1; x ++ ) {

		let cell = mid + vec2i( x, y );
		let who = vec2u( cell + 1048576 );
		let beat = frame.eye.w / EVERY + ringLots( vec3u( who, 31 + layer ) ).z;
		let drop = ringLots( vec3u( who, 64 + layer * 65536 + u32( floor( beat ) + 32768 ) ) );
		if ( drop.z >= frame.rain.x ) { continue; }
		let age = fract( beat ) * EVERY;
		let v = ( at - ( vec2f( cell ) + drop.xy ) ) * CELL;
		let far = max( length( v ), 1e-4 );
		let size = 0.6 + 0.8 * fract( drop.z * 97 );
		// ( a packet of short waves: the crests a finger's breadth apart, the packet a little wider with time )
		let from_ = far - ( 0.006 + 0.26 * age );
		let wide = 0.009 + 0.014 * age;
		let steep = 0.34 * size * exp( -age / 0.21 ) * smoothstep( EVERY, 0.7 * EVERY, age );
		slope += v / far * ( steep * exp( -from_ * from_ / ( wide * wide ) ) * sin( from_ * 6.2831853 / 0.017 ) );

	} }
	return slope;

}
/** The slope of water that rain falls on, as a pixel so many metres wide sees it; and what it does not see of it, as roughness ( the mean square of the slopes ). */
fn ringsAt( p: vec2f, wide: f32 ) -> vec3f {

	const ROUGH = 0.0035;
	if ( frame.rain.x <= 0 ) { return vec3f( 0 ); }
	let seen = 1 - smoothstep( 0.005, 0.014, wide );
	var slope = vec2f( 0 );
	if ( seen > 0 ) { slope = ( ringsOf( p, 0 ) + ringsOf( p, 1 ) ) * seen; }
	return vec3f( slope, ROUGH * frame.rain.x * ( 1 - seen * seen ) );

}
