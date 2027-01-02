// shade.wgsl: how much cloud hides the lamp from the cells of some blocks ( glow.wgsl ), for nets that are kept up to date bit by bit. Where the
// land is, what was found before goes over into what is found now little by little ( Eases.ts ): `find` keeps both, `ease` mixes them.
//!use glow.wgsl

@group( 0 ) @binding( 53 ) var shade_out: texture_storage_3d<r16float, write>;
@group( 0 ) @binding( 32 ) var<storage, read_write> both: array<u32>;		// for every cell of a block on its way, the old shade and the new, half floats
@group( 0 ) @binding( 43 ) var<storage, read> eases: array<vec2u>;			// where a block is kept and, from the sixteenth bit on, where in `both`; how far it is, a float
struct Shades {
	which: u32,
	cells: u32,
	last: u32,			// the one after the last of the blocks
	first: u32,			// the first that gets its shade
	ahead: vec2f,
	eased: u32,			// the first of them that gets it little by little
	eases: u32,			// how many are on their way
};
@group( 0 ) @binding( 29 ) var<uniform> frame: Shades;

const CELLS = BLOCK * BLOCK * BLOCK;
// What is found for a cell of a block and the one beside it, and where they are kept.
struct Found { at: vec3u, now: vec2f };
fn found( b: u32, l: vec3u ) -> Found {

	let k = ( b >> 24u ) & 7u;
	let block = vec3u( b & 0xffu, ( b >> 8u ) & 0xffu, ( b >> 16u ) & 0xffu );
	let place = stored( k, block );
	let c = block * BLOCK + vec3u( 2u * l.x, l.yz );
	let size = vec3f( N[ k ].cell, N[ k ].cell, N[ k ].tall );
	let d = V.sun.xyz + vec3f( 1.3e-6, 1.1e-6, 1.7e-6 );
	var now: vec2f;
	for ( var i = 0u; i < 2u; i ++ ) { now[ i ] = towards( N[ k ].lo + ( vec3f( c + vec3u( i, 0u, 0u ) ) + 0.5 ) * size, d ); }
	return Found( vec3u( place.xy * BLOCK, ( k * BLOCKS.z + place.z ) * BLOCK ) + vec3u( 2u * l.x, l.yz ), now );

}
fn cell_of( slot: u32, l: vec3u ) -> u32 { return slot * CELLS + ( l.z * BLOCK + l.y ) * BLOCK + 2u * l.x; }

@compute @workgroup_size( 4, 8, 8 )
fn hide( @builtin( workgroup_id ) which: vec3u, @builtin( local_invocation_id ) l: vec3u ) {

	if ( frame.first + which.x >= frame.eased ) { return; }
	let f = found( todo[ frame.first + which.x ].x, l );
	for ( var i = 0u; i < 2u; i ++ ) { textureStore( shade_out, f.at + vec3u( i, 0u, 0u ), vec4f( f.now[ i ], 0.0, 0.0, 0.0 ) ); }

}

@compute @workgroup_size( 4, 8, 8 )
fn find( @builtin( workgroup_id ) which: vec3u, @builtin( local_invocation_id ) l: vec3u ) {

	if ( frame.eased + which.x >= frame.last ) { return; }
	let b = todo[ frame.eased + which.x ];
	let f = found( b.x, l );
	for ( var i = 0u; i < 2u; i ++ ) { both[ cell_of( b.w, l ) + i ] = pack2x16float( vec2f( textureLoad( shade, f.at + vec3u( i, 0u, 0u ), 0 ).x, f.now[ i ] ) ); }

}

@compute @workgroup_size( 4, 8, 8 )
fn ease( @builtin( workgroup_id ) which: vec3u, @builtin( local_invocation_id ) l: vec3u ) {

	if ( which.x >= frame.eases ) { return; }
	let one = eases[ which.x ];
	let p = one.x & 0xffffu;
	let at = vec3u( p % BLOCKS.x, ( p / BLOCKS.x ) % BLOCKS.y, p / ( BLOCKS.x * BLOCKS.y ) ) * BLOCK + vec3u( 2u * l.x, l.yz );
	for ( var i = 0u; i < 2u; i ++ ) {

		let v = unpack2x16float( both[ cell_of( one.x >> 16u, l ) + i ] );
		textureStore( shade_out, at + vec3u( i, 0u, 0u ), vec4f( mix( v.x, v.y, bitcast<f32>( one.y ) ), 0.0, 0.0, 0.0 ) );

	}

}
