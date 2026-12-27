// needs: frame.wgsl
// Where a corner of the ground is, and what the ground is there, from the numbers it is kept in ( format.ts ).
//
// With the distance from the eye it goes over from its own place to that of the coarser ground, and has arrived where that
// takes over: what is drawn of the ground is one surface that follows from where the eye is, and from nothing else.
@group( 0 ) @binding( 1 ) var<storage, read> vertices: array<u32>;
@group( 0 ) @binding( 2 ) var<storage, read> slots: array<vec4f>;      // of each tile its corner x, base, z and its side

struct Corner { at: vec3f, faces: vec3f, what: vec4f }
fn endOf( first: u32, tile: vec4f ) -> Corner {

	let a = vertices[ first ];
	let b = vertices[ first + 1 ];
	let step = tile.w / 32768;
	var c: Corner;
	c.at = tile.xyz + vec3f( ( f32( a & 0xffff ) - 8192 ) * step, f32( a >> 16 ) * step * 4, ( f32( b & 0xffff ) - 8192 ) * step );
	c.faces = round8( vec2f( f32( ( b >> 16 ) & 255 ), f32( b >> 24 ) ) / 255 * 2 - 1 );
	c.what = unpack4x8unorm( vertices[ first + 2 ] );
	return c;

}
fn cornerOf( vertex: u32, slot: u32 ) -> Corner {

	let tile = slots[ slot ];
	let level = u32( log2( tile.w / 32 ) + 0.5 );
	let own = endOf( vertex * 6, tile );
	let gone = smoothstep( 0.7, 1.0, distance( own.at, frame.eye.xyz ) / frame.grounds[ level / 4 ][ level % 4 ] );
	if ( gone == 0 ) { return own; }
	let to = endOf( vertex * 6 + 3, tile );
	return Corner( mix( own.at, to.at, gone ), normalize( mix( own.faces, to.faces, gone ) ), mix( own.what, to.what, gone ) );

}
