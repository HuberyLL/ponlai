// needs: common.wgsl, volume.wgsl, writes.wgsl, shape.wgsl, power.wgsl, speck.wgsl, poison.wgsl
// What the net of corners says of the skin between them: which way it faces, and how thick it is. Ink is neither made nor lost,
// so where a sheet has been drawn out it is thin, and where it lies close together thick. All of it is told to a block of
// cells, which knows how much of the light gets how far into it.
@group( 0 ) @binding( 0 ) var<uniform> now: vec4f;
@group( 0 ) @binding( 1 ) var<storage, read> brews: array<Brew>;
@group( 0 ) @binding( 2 ) var<storage, read> powers: array<Power>;
@group( 0 ) @binding( 3 ) var<storage, read> sheets: array<Sheet>;
@group( 0 ) @binding( 4 ) var<storage, read_write> corners: array<Corner>;
@group( 0 ) @binding( 5 ) var<storage, read_write> skins: array<Skin>;
@group( 0 ) @binding( 6 ) var<uniform> box: Box;
@group( 0 ) @binding( 7 ) var<storage, read_write> summed: array<atomic<u32>>;
@group( 0 ) @binding( 8 ) var<storage, read_write> asked: array<Speck>;
@group( 0 ) @binding( 9 ) var shade: texture_storage_3d<rgba16float, write>;
@group( 0 ) @binding( 10 ) var<uniform> toward: vec4f;                // where the sun or the moon stands
@group( 0 ) @binding( 11 ) var<storage, read> laid: array<Corner>;      // the corners as the flow laid them

const WHOLE_ = 4096.0;

// (in groups of 256: with fewer in each, all the sheets there may be need more groups than WebGPU takes at once)
@compute @workgroup_size( 256 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let sheet = id.x / CORNERS;
	if ( sheet >= u32( now.y ) ) { return; }
	let own = sheets[ sheet ];
	let b = brews[ own.brew ];
	let e = powers[ b.form ];
	let i = id.x % ROUND;
	let j = id.x % CORNERS / ROUND;
	let here = sheet * CORNERS;
	let c = laid[ id.x ];
	let open = c.ink < 0;
	// A film has no crease: it bends as round as it is thick. So each corner lies between those round it, and faces as they do.
	let l = select( ( i + ROUND - 1 ) % ROUND, max( i, 1 ) - 1, open );
	let r = select( ( i + 1 ) % ROUND, min( i + 1, ROUND - 1 ), open );
	let rows = array<u32, 3>( here + ( max( j, 1 ) - 1 ) * ROUND, here + j * ROUND, here + min( j + 1, ALONG - 1 ) * ROUND );
	let a0 = laid[ rows[ 0 ] + l ].at;
	let a1 = laid[ rows[ 0 ] + i ].at;
	let a2 = laid[ rows[ 0 ] + r ].at;
	let b0 = laid[ rows[ 1 ] + l ].at;
	let b2 = laid[ rows[ 1 ] + r ].at;
	let c0 = laid[ rows[ 2 ] + l ].at;
	let c1 = laid[ rows[ 2 ] + i ].at;
	let c2 = laid[ rows[ 2 ] + r ].at;
	corners[ id.x ] = c;
	let film = own.what == SHEET || own.what == FLOOD;
	if ( film ) { corners[ id.x ].at = ( 4 * c.at + 2 * ( a1 + b0 + b2 + c1 ) + a0 + a2 + c0 + c2 ) / 16; }
	let faces = cross( 0.25 * ( a2 - a0 + c2 - c0 ) + 0.5 * ( b2 - b0 ), 0.25 * ( c0 - a0 + c2 - a2 ) + 0.5 * ( c1 - a1 ) );
	let area = 0.25 * length( faces );
	// (as it was let go: a ring's worth round it, and as far along it as it went on the way)
	let whole = select( ( 2 * PI * 0.7 * 0.4 * e.broad / f32( ROUND ) ) * ( 0.5 * ( b.sinks + 2 * b.rolls * e.broad ) * e.long / f32( ALONG ) ), 2 * e.broad / f32( ROUND - 1 ) * b.enters * OVER_ / f32( ALONG - 1 ), own.what == FLOOD );
	// (the others say themselves how much there is of them)
	let ink = select( abs( c.ink ), inkOf( c.ink ), own.what == FLOOD );
	let thick = select( select( 1.0, b.thick, own.what == STROKE ) * ink, b.thick * ink * min( whole / max( area, 1e-9 ), 3.5 ), film );
	skins[ id.x ] = Skin( pack2x16snorm( folded( normalize( faces + vec3f( 0, 1e-12, 0 ) ) ) ), thick );
	if ( thick <= 0 || own.what == BUBBLE || own.what == DROP ) { return; }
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
			there += select( abs( c.ink ), inkOf( c.ink ), sheets[ sheet ].what == FLOOD );

		}
		s = Speck( at, 1e-3, at, select( 0.0, 1.0, there > select( 0.0, 1e-5, sheets[ sheet ].what == FLOOD ) ), vec3f( 0 ), 1, AHEAD, 1, id.x, 0 );

	}
	asked[ id.x ] = s;

}
