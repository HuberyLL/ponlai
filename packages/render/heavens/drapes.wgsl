// drapes.wgsl: the coloured light ( curtain.wgsl ) as it is kept for whoever looks: a picture of the whole sky round, finest at the horizon, a
// word for each texel. Two of them are kept, of a moment before and one after the one that is shown.
//!use common.wgsl

// Across, the way from east by north; down, from the horizon to straight up ( as in dome.wgsl ).
fn way_of( uv: vec2f ) -> vec3f {

	let e = 0.5 * PI * uv.y * uv.y;
	return vec3f( cis( TAU * uv.x ) * cos( e ), sin( e ) );

}

// Three colours of nine bits and what they are to be multiplied with; by: chance, or an even light would show its steps.
fn packed( c: vec3f, by: vec3f ) -> u32 {

	let e = clamp( ceil( log2( max( max( c.x, c.y ), max( c.z, 1e-9 ) ) ) ), - 24.0, 7.0 );
	let v = min( vec3u( c * exp2( - e ) * 511.0 + by ), vec3u( 511u ) );
	return v.x | ( v.y << 9u ) | ( v.z << 18u ) | ( u32( e + 24.0 ) << 27u );

}
fn unpacked( u: u32 ) -> vec3f { return vec3f( vec3u( u, u >> 9u, u >> 18u ) & vec3u( 511u ) ) / 511.0 * exp2( f32( u >> 27u ) - 24.0 ); }

@group( 0 ) @binding( 30 ) var drapes0: texture_2d<u32>;
@group( 0 ) @binding( 31 ) var drapes1: texture_2d<u32>;

// The light that comes from there, for a strength of 1. share: how far it is from the one moment to the other.
fn draped( d: vec3f, share: f32 ) -> vec3f {

	let n = vec2i( textureDimensions( drapes0 ) );
	if ( n.x == 1 || d.z <= 0.0 ) { return vec3f( 0.0 ); }
	let u = vec2f( fract( atan2( d.y, d.x ) / TAU ), sqrt( asin( min( d.z, 1.0 ) ) * 2.0 / PI ) ) * vec2f( n ) - 0.5;
	let i = vec2i( floor( u ) );
	let f = u - floor( u );
	var s = vec3f( 0.0 );
	for ( var k = 0; k < 4; k ++ ) {

		let o = vec2i( k & 1, k >> 1u );
		let at = vec2i( ( i.x + o.x + n.x ) % n.x, clamp( i.y + o.y, 0, n.y - 1 ) );
		let w = mix( vec2f( 1.0 ) - f, f, vec2f( o ) );
		s += w.x * w.y * mix( unpacked( textureLoad( drapes0, at, 0 ).x ), unpacked( textureLoad( drapes1, at, 0 ).x ), share );

	}
	return s;

}
