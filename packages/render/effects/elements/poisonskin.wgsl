// needs: common.wgsl, volume.wgsl, writes.wgsl, shape.wgsl, power.wgsl, speck.wgsl, poison.wgsl
// What the net of corners says of the skin between them: which way it faces, and how thick it is. Ink is neither made nor lost,
// so where a sheet has been drawn out it is thin, and where it lies close together thick. All of it is told to a block of
// cells, which knows how much of the light gets how far into it.
@group( 0 ) @binding( 0 ) var<uniform> now: vec4f;
@group( 0 ) @binding( 1 ) var<storage, read> brews: array<Brew>;
@group( 0 ) @binding( 2 ) var<storage, read> powers: array<Power>;
@group( 0 ) @binding( 3 ) var<storage, read> sheets: array<Sheet>;
@group( 0 ) @binding( 4 ) var<storage, read> corners: array<Corner>;
@group( 0 ) @binding( 5 ) var<storage, read_write> skins: array<Skin>;
@group( 0 ) @binding( 6 ) var<uniform> box: Box;
@group( 0 ) @binding( 7 ) var<storage, read_write> summed: array<atomic<u32>>;
@group( 0 ) @binding( 8 ) var<storage, read_write> asked: array<Speck>;
@group( 0 ) @binding( 9 ) var shade: texture_storage_3d<rgba16float, write>;
@group( 0 ) @binding( 10 ) var<uniform> toward: vec4f;                // where the sun or the moon stands

const WHOLE_ = 4096.0;

@compute @workgroup_size( 64 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let sheet = id.x / CORNERS;
	if ( sheet >= u32( now.y ) ) { return; }
	let own = sheets[ sheet ];
	let b = brews[ own.brew ];
	let e = powers[ b.form ];
	let i = id.x % ROUND;
	let j = id.x % CORNERS / ROUND;
	let here = sheet * CORNERS;
	let c = corners[ id.x ];
	let open = c.ink < 0;
	let left = corners[ here + j * ROUND + select( ( i + ROUND - 1 ) % ROUND, max( i, 1 ) - 1, open ) ].at;
	let right = corners[ here + j * ROUND + select( ( i + 1 ) % ROUND, min( i + 1, ROUND - 1 ), open ) ].at;
	let before = corners[ here + ( max( j, 1 ) - 1 ) * ROUND + i ].at;
	let after = corners[ here + min( j + 1, ALONG - 1 ) * ROUND + i ].at;
	let faces = cross( right - left, after - before );
	let area = 0.25 * length( faces );
	// (as it was let go: a ring's worth round it, and as far along it as it went on the way)
	let whole = ( 2 * PI * 0.7 * 0.4 * e.broad / f32( ROUND ) ) * ( 0.5 * ( b.sinks + 2 * b.rolls * e.broad ) * e.long / f32( ALONG ) );
	// (bubbles and drops say themselves how much there is of them)
	let thick = select( abs( c.ink ), b.thick * abs( c.ink ) * min( whole / max( area, 1e-9 ), 3.5 ), own.what == SHEET );
	skins[ id.x ] = Skin( pack2x16snorm( folded( normalize( faces + vec3f( 0, 1e-12, 0 ) ) ) ), thick );
	if ( thick <= 0 || own.what != SHEET ) { return; }
	let q = vec3i( floor( ( c.at - box.low ) / box.cell ) );
	if ( any( q < vec3i( 0 ) ) || any( q >= vec3i( i32( CELLS_ ) ) ) ) { return; }
	atomicAdd( &summed[ boxAt( vec3u( q ), vec3u( CELLS_ ) ) ], u32( WHOLE_ * min( thick * area / ( box.cell * box.cell ), 64 ) ) );

}

fn stopsIn( q: vec3f ) -> f32 {

	let i = vec3i( floor( q ) );
	if ( any( i < vec3i( 0 ) ) || any( i >= vec3i( i32( CELLS_ ) ) ) ) { return 0; }
	return f32( atomicLoad( &summed[ boxAt( vec3u( i ), vec3u( CELLS_ ) ) ] ) ) / WHOLE_;

}

/** How much lies between a cell and where it is asked toward. */
fn between_( p: vec3f, d: vec3f, steps: u32 ) -> f32 {

	var sum = 0.0;
	for ( var k = 1u; k <= steps; k ++ ) { sum += stopsIn( p + d * f32( k ) ); }
	return sum;

}

@compute @workgroup_size( 4, 4, 4 ) fn shades( @builtin( global_invocation_id ) id: vec3u ) {

	let p = vec3f( id ) + 0.5;
	let own = 0.5 * stopsIn( p );
	var round = array<vec3f, 6>( vec3f( 0, 1, 0 ), vec3f( 0.8, 0.6, 0 ), vec3f( - 0.4, 0.6, 0.69 ), vec3f( - 0.4, 0.6, - 0.69 ), vec3f( 0.5, - 0.5, 0.7 ), vec3f( - 0.5, - 0.5, - 0.7 ) );
	var even = 0.0;
	for ( var k = 0u; k < 6; k ++ ) { even += exp( - 0.6 * ( own + between_( p, round[ k ], 8 ) ) ) / 6; }
	textureStore( shade, id, vec4f( exp( - ( own + between_( p, toward.xyz, 24 ) ) ), even, own, 0 ) );

}

@compute @workgroup_size( 64 ) fn asks( @builtin( global_invocation_id ) id: vec3u ) {

	let sheet = id.x / ASKS;
	var s: Speck;
	if ( sheet < u32( now.y ) ) {

		let row = sheet * CORNERS + ( ASKS_FROM + id.x % ASKS * ASKS_EACH ) * ROUND;
		var at = vec3f( 0 );
		var there = 0.0;
		for ( var k = 0u; k < 4; k ++ ) {

			let c = corners[ row + k * ROUND / 4 ];
			at += 0.25 * c.at;
			there += abs( c.ink );

		}
		s = Speck( at, 1e-3, at, select( 0.0, 1.0, there > 0 ), vec3f( 0 ), 1, AHEAD, 1, id.x, 0 );

	}
	asked[ id.x ] = s;

}
