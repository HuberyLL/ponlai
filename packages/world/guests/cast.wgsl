// needs: common.wgsl ( of the light )
// What of the sun's or the moon's light the guests of the world leave a place: from maps of them along its way, a fine one round the nearest and a wide one; and from two more of the far ones and the large, ships, wherever they fly ( Casts.ts ).
struct Cast {
	u: vec4f,         // a place's coordinates in the map: across and up, -1 to 1; and its depth, 0 nearest the sun
	v: vec4f,
	d: vec4f,
	is: vec4f,        // whether there is anything in it; how wide a texel is, metres; how deep the map goes, metres; half the lamp's width, as a slope
}
@group( 0 ) @binding( 27 ) var<uniform> casts_: array<Cast, 4>;
@group( 0 ) @binding( 28 ) var castMaps: texture_depth_2d_array;

const CAST_SEEKS = 10u;
const CAST_TAPS = 14u;

fn castChance( p: vec3f, k: u32 ) -> f32 {

	let q = bitcast<vec3u>( p );
	var h = ( q.x * 1597334677u ) ^ ( q.y * 3812015801u ) ^ ( q.z * 2798796415u ) ^ ( ( choice.turn + k * 64 ) * 2654435769u );
	h = ( h ^ ( h >> 15 ) ) * 2246822519u;
	return f32( h ^ ( h >> 13 ) ) / 4294967296.0;

}
/** evenly over a disc */
fn castSpot( i: u32, n: u32, turn: f32 ) -> vec2f {

	let a = 2.39996323 * f32( i ) + 2 * PI * turn;
	return sqrt( ( f32( i ) + 0.5 ) / f32( n ) ) * vec2f( cos( a ), sin( a ) );

}

fn leftBy( p: vec3f, toward: vec3f ) -> f32 { return min( leftIn( 0, 2, p, toward ), leftIn( 2, 4, p, toward ) ); }
/** by the first of some maps that holds the place */
fn leftIn( first: u32, end: u32, p: vec3f, toward: vec3f ) -> f32 {

	for ( var k = first; k < end; k ++ ) {

		let c = casts_[ k ];
		if ( c.is.x == 0 ) { continue; }
		// ( as far toward the sun as a face that it grazes would else shade itself )
		let q = vec4f( p + toward * ( 2 * c.is.y + 0.004 ), 1 );
		let at = vec3f( dot( c.u, q ), dot( c.v, q ), dot( c.d, q ) );
		// ( the map ends behind the last of them: where nothing is written it says 1, which is before no place farther on )
		let deep = min( at.z, 1.0 );
		let texels = f32( textureDimensions( castMaps ).x );
		let st = vec2f( at.x + 1, 1 - at.y ) * 0.5 * texels;
		// ( the fine one is asked as far as its edge, and there the wide one takes over )
		if ( any( st < vec2f( 24 ) ) || any( st > vec2f( texels - 24 ) ) || at.z <= 0 ) { continue; }
		let turn = castChance( p, k );
		// how far off is what stands before it, on the whole: the farther, the softer its shade
		var sum = 0.0;
		var found = 0.0;
		let search = clamp( at.z * c.is.z * c.is.w / c.is.y, 2, 22 );
		for ( var i = 0u; i < CAST_SEEKS; i ++ ) {

			let z = textureLoad( castMaps, vec2i( st + castSpot( i, CAST_SEEKS, turn ) * search ), k, 0 );
			if ( z < deep ) { sum += z; found += 1; }

		}
		if ( found == 0 ) { return 1; }
		let wide = clamp( ( at.z - sum / found ) * c.is.z * c.is.w / c.is.y, 0.9, 22 );
		var left = 0.0;
		for ( var i = 0u; i < CAST_TAPS; i ++ ) { left += select( 0.0, 1.0, textureLoad( castMaps, vec2i( st + castSpot( i, CAST_TAPS, turn ) * wide ), k, 0 ) >= deep ); }
		return left / f32( CAST_TAPS );

	}
	return 1;

}
