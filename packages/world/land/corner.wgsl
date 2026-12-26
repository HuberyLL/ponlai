// Where a corner of the ground is, and what the ground is there, from the three numbers it is kept in ( format.ts ).
@group( 0 ) @binding( 1 ) var<storage, read> vertices: array<u32>;
@group( 0 ) @binding( 2 ) var<storage, read> slots: array<vec4f>;      // of each tile its corner x, base, z and its side

struct Corner { at: vec3f, faces: vec3f, what: vec4f }
fn cornerOf( vertex: u32, slot: u32 ) -> Corner {

	let a = vertices[ vertex * 3 ];
	let b = vertices[ vertex * 3 + 1 ];
	let tile = slots[ slot ];
	let step = tile.w / 32768;
	var c: Corner;
	c.at = tile.xyz + vec3f( ( f32( a & 0xffff ) - 8192 ) * step, f32( a >> 16 ) * step * 4, ( f32( b & 0xffff ) - 8192 ) * step );
	c.faces = round8( vec2f( f32( ( b >> 16 ) & 255 ), f32( b >> 24 ) ) / 255 * 2 - 1 );
	c.what = unpack4x8unorm( vertices[ vertex * 3 + 2 ] );
	return c;

}
