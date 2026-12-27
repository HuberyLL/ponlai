// airing.wgsl: the light in the wood's air, asked as asking.wgsl asks for that on the water: white cards hang in every cell of a box, one for each of six ways, and the
// wood's light tells what it brings to them; `gather` puts that where what flies there looks it up (packages/render/sea/aloft.wgsl).
//!use asking.wgsl

struct Airing {
	to_wide: mat4x4f,		// the wood's colours are a screen's, the water's those of Rec. 2020
	corner: vec3f,			// the box, in the water's own room
	cell: f32,
	cells: vec3u,
	block: u32,				// the cards of all the cells over one another stand in so many pixels to a side
	toward: vec3f,			// to the sun
	sun: f32,				// what a white card turned to the free sun sends back of it, by the eye
	bed_corner: vec2f,
	bed_cell: f32,
	high: f32,				// how high the eye stands that sees them
	bed_cells: vec2u,
	near: f32,
	slack: f32,
};

@group( 0 ) @binding( 2 ) var<uniform> A: Airing;

fn facing_of( k: u32 ) -> vec3f {

	let a = k / 2u;
	return select( - 1.0, 1.0, ( k & 1u ) == 0u ) * vec3f( vec3u( a ) == vec3u( 0u, 1u, 2u ) );

}

@fragment
fn hang( @builtin( position ) at: vec4f ) -> Card {

	let q = vec2u( at.xy ) % A.block;
	let k = q.y * A.block + q.x;
	if ( k >= 6u * A.cells.z ) { discard; }
	return white_card( facing_of( k % 6u ), A.near / ( A.high - A.corner.z - ( f32( k / 6u ) + 0.5 ) * A.cell ) );

}

@group( 0 ) @binding( 3 ) var<storage, read> all_: array<vec4f>;		// what the cards send back of all the light; and of all but the sun's
@group( 0 ) @binding( 4 ) var<storage, read> round: array<vec4f>;
@group( 0 ) @binding( 5 ) var<storage, read> bed: array<f32>;
@group( 0 ) @binding( 6 ) var into: texture_storage_3d<rgba16float, write>;

const TO_EYE = vec3f( 0.2126, 0.7152, 0.0722 );

@compute @workgroup_size( 4, 4, 4 )
fn gather( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id >= A.cells ) ) { return; }

	let p = A.corner + ( vec3f( id ) + 0.5 ) * A.cell;
	let b = vec2u( clamp( ( p.xy - A.bed_corner ) / A.bed_cell, vec2f( 0.0 ), vec2f( A.bed_cells ) - 1.0 ) );
	let clear = select( 0.0, 1.0, p.z > bed[ b.y * A.bed_cells.x + b.x ] + 0.03 );
	var light = array<vec3f, 6>();
	var beam = 0.0;
	var free = 1e-9;

	for ( var f = 0u; f < 6u; f ++ ) {

		let k = 6u * id.z + f;
		let i = ( id.y * A.block + k / A.block ) * A.cells.x * A.block + id.x * A.block + k % A.block;
		light[ f ] = max( ( A.to_wide * vec4f( round[ i ].rgb, 0.0 ) ).rgb, vec3f( 0.0 ) );
		beam += dot( all_[ i ].rgb - round[ i ].rgb, TO_EYE );
		free += A.sun * max( dot( facing_of( f ), A.toward ), 0.0 );

	}

	for ( var f = 0u; f < 6u; f ++ ) { textureStore( into, vec3u( id.x + f * A.cells.x, id.yz ), clear * vec4f( light[ f ], select( 1.0, clamp( beam / free, 0.0, 1.0 ), f == 1u ) ) ); }

}
