// crest.wgsl: the thickest cell in each of some blocks and right beside it, and the same for each of its grains: a light path that goes through is
// stopped as often as that asks for.
//!use nets.wgsl
//!use about.wgsl

@group( 0 ) @binding( 11 ) var<storage, read> todo: array<vec4u>;		// as in cells.wgsl
@group( 0 ) @binding( 23 ) var grams: texture_3d<f32>;
@group( 0 ) @binding( 25 ) var<storage, read_write> peak_out: array<f32>;
@group( 0 ) @binding( 79 ) var<storage, read_write> crests_out: array<array<u32, 16>>;	// 8 bits for a grain
@group( 0 ) @binding( 29 ) var<uniform> frame: vec4u;					// y: how many blocks

const SIDE = 5u;			// pairs of cells, from the one before the block to the one after it: a look between two takes the next one in too
var<workgroup> tops: array<f32, 125>;

@compute @workgroup_size( 5, 5, 5 )
fn crest( @builtin( workgroup_id ) which: vec3u, @builtin( local_invocation_id ) l: vec3u, @builtin( local_invocation_index ) i: u32 ) {

	if ( which.x >= frame.y ) { return; }
	let b = todo[ which.x ].x;
	let k = ( b >> 24u ) & 7u;
	let block = vec3u( b & 0xffu, ( b >> 8u ) & 0xffu, ( b >> 16u ) & 0xffu );
	let place = stored( k, block );
	var m = 0.0;
	for ( var n = 0u; n < 8u; n ++ ) {

		let c = vec3i( place * BLOCK + 2u * l + vec3u( n & 1u, ( n >> 1u ) & 1u, n >> 2u ) ) - 1;
		let z = clamp( c.z, 0, i32( HIGH ) - 1 );
		m = max( m, textureLoad( grams, vec3i( c.xy & vec2i( i32( ACROSS ) - 1 ), i32( k * HIGH ) + z ), 0 ).x );

	}
	tops[ i ] = m;
	workgroupBarrier();
	let at = block_at( k, place );
	if ( i == 0u ) {

		var most = 0.0;
		for ( var n = 0u; n < SIDE * SIDE * SIDE; n ++ ) { most = max( most, tops[ n ] ); }
		peak_out[ at ] = most;

	}

	// a grain's own cells are the second of one pair and the first of the next
	if ( i >= 16u ) { return; }
	var told = 0u;
	for ( var x = 0u; x < 4u; x ++ ) {

		var most = 0.0;
		for ( var n = 0u; n < 8u; n ++ ) { most = max( most, tops[ x + ( n & 1u ) + SIDE * ( ( i & 3u ) + ( ( n >> 1u ) & 1u ) ) + SIDE * SIDE * ( ( i >> 2u ) + ( n >> 2u ) ) ] ); }
		told |= crest_told( most ) << ( 8u * x );

	}
	crests_out[ at ][ i ] = told;

}
