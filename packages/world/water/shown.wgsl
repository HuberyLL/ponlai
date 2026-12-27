// shown.wgsl: the windows' water ( Shallows.ts ) as pictures that whoever draws the world reads ( shallows.wgsl ).

struct Show { cells: vec2u, cell: f32, layer: u32, late: f32 };		// late: by how many seconds the picture is later than this water
@group( 0 ) @binding( 0 ) var<uniform> P: Show;
@group( 0 ) @binding( 1 ) var<storage, read> flat_: array<vec4f>;			// level.wgsl's: the surface run on under dry ground, the depth, the velocity
@group( 0 ) @binding( 2 ) var<storage, read> front: array<vec2f>;		// shore.wgsl's: whether it breaks, how fast the surface rises
@group( 0 ) @binding( 7 ) var<storage, read> stirs: array<f32>;			// stirs.wgsl's
@group( 0 ) @binding( 8 ) var stirred_out: texture_storage_2d_array<r32float, write>;
@group( 0 ) @binding( 6 ) var<storage, read> bed: array<vec2f>;
@group( 0 ) @binding( 3 ) var lies: texture_2d<f32>;
@group( 0 ) @binding( 4 ) var flows_out: texture_storage_2d_array<rgba32float, write>;
@group( 0 ) @binding( 5 ) var leans_out: texture_storage_2d_array<rgba16float, write>;

fn index( q: vec2i ) -> u32 { let c = clamp( q, vec2i( 0 ), vec2i( P.cells ) - 1 ); return u32( c.y ) * P.cells.x + u32( c.x ); }

@compute @workgroup_size( 8, 8 )
fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }

	let q = vec2i( id.xy );
	let w = flat_[ index( q ) ];
	var W = array<f32, 3>( 1.0 / 6.0, 4.0 / 6.0, 1.0 / 6.0 );
	var slope = vec2f( 0.0 );
	var broken = 0.0;
	var rises = 0.0;

	for ( var k = - 1; k < 2; k ++ ) {

		slope += W[ k + 1 ] * vec2f( flat_[ index( q + vec2i( 1, k ) ) ].x - flat_[ index( q + vec2i( - 1, k ) ) ].x, flat_[ index( q + vec2i( k, 1 ) ) ].x - flat_[ index( q + vec2i( k, - 1 ) ) ].x );
		for ( var l = - 1; l < 2; l ++ ) { let f = front[ index( q + vec2i( k, l ) ) ]; broken += W[ k + 1 ] * W[ l + 1 ] * f.x; rises += W[ k + 1 ] * W[ l + 1 ] * f.y; }

	}

	// ( the depth less than none under dry ground, so that between two cells it ends where the water does )
	let up = select( 0.0, clamp( rises, - 4.0, 4.0 ) * P.late, w.y > 0.02 );
	textureStore( flows_out, id.xy, P.layer, vec4f( w.x + up, w.x + up - bed[ index( q ) ].x, w.z, - w.w ) );
	textureStore( stirred_out, id.xy, P.layer, vec4f( stirs[ min( index( q ), arrayLength( &stirs ) - 1u ) ] ) );
	textureStore( leans_out, id.xy, P.layer, vec4f( vec2f( slope.x, - slope.y ) / ( 2.0 * P.cell ), clamp( rises, - 8.0, 8.0 ), broken + select( 0.0, 2.0, textureLoad( lies, id.xy, 0 ).w > 0.5 ) ) );

}
