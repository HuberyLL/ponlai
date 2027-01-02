// dome.wgsl: what the rest of the world asks of the sky ( LiveSky.ts ): how bright it is any way, clouds and all; how it lights a surface by the
// way that faces.
//!use lamp.wgsl
//!use drapes.wgsl

struct Asked {
	burns: f32,					// how strongly a stroke of lightning burns
	share: f32,					// how much of what was told last comes in now
};
@group( 0 ) @binding( 71 ) var<uniform> Q: Asked;
@group( 0 ) @binding( 72 ) var round_: texture_2d<f32>;		// the clouds all round: their light, and what is left of what stands beyond the air
@group( 0 ) @binding( 79 ) var kept: texture_2d<f32>;		// and of the clear air's own light, by colour
@group( 0 ) @binding( 73 ) var flash: texture_2d<f32>;		// what they make of the stroke
@group( 0 ) @binding( 74 ) var mirror: texture_2d<f32>;		// what stands beyond the air
@group( 0 ) @binding( 75 ) var dome_out: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 76 ) var dome: texture_2d<f32>;
@group( 0 ) @binding( 77 ) var<storage, read_write> falls_on: array<vec4f>;		// nine colours
@group( 0 ) @binding( 78 ) var<storage, read> falls_told: array<vec4f>;
@group( 0 ) @binding( 80 ) var dome_was: texture_2d<f32>;

@compute @workgroup_size( 8, 8 )
fn whole( @builtin( global_invocation_id ) g: vec3u ) {

	let n = textureDimensions( dome_out );
	if ( any( g.xy >= n ) ) { return; }
	let uv = ( vec2f( g.xy ) + 0.5 ) / vec2f( n );
	let d = way_of( uv );
	let c = textureSampleLevel( round_, smooth_, uv, 0.0 );
	var l = c.xyz + textureSampleLevel( kept, smooth_, uv, 0.0 ).xyz * textureSampleLevel( world, smooth_, round_at( d ), 0.0 ).xyz + c.w * textureSampleLevel( mirror, smooth_, dome_at( d ), 0.0 ).xyz;
	if ( Q.burns > 0.0 ) { l += Q.burns * textureSampleLevel( flash, smooth_, uv, 0.0 ).xyz; }
	textureStore( dome_out, g.xy, vec4f( l, c.w ) );

}

const ROWS = 64u;
const EACH = 4u;				// every so many texels is asked
var<workgroup> sums: array<array<vec3f, 9>, 64>;

// The light that falls on a surface from all of the sky, by the way it faces: nine numbers for each colour ( Ramamoorthi and Hanrahan 2001 ), to be
// taken times 1, y, z, x, x y, y z, 3 z z - 1, x z, x x - y y.
@compute @workgroup_size( 64 )
fn falls( @builtin( local_invocation_index ) i: u32 ) {

	let n = textureDimensions( dome );
	let v = ( f32( i * EACH ) + 0.5 * f32( EACH ) ) / f32( n.y );
	for ( var x = 0u; x < n.x; x += EACH ) {

		let d = way_of( vec2f( ( f32( x ) + 0.5 * f32( EACH ) ) / f32( n.x ), v ) );
		// ( how much of the sky a texel stands for )
		let l = textureLoad( dome, vec2u( x + EACH / 2u, i * EACH + EACH / 2u ), 0 ).xyz * length( d.xy ) * PI * v * f32( EACH ) / f32( n.y ) * TAU * f32( EACH ) / f32( n.x );
		let b = array<f32, 9>( 1.0, d.y, d.z, d.x, d.x * d.y, d.y * d.z, 3.0 * d.z * d.z - 1.0, d.x * d.z, d.x * d.x - d.y * d.y );
		for ( var k = 0u; k < 9u; k ++ ) { sums[ i ][ k ] += l * b[ k ]; }

	}
	workgroupBarrier();
	if ( i > 0u ) { return; }
	// what each of them keeps of a surface's wide view, and its own size
	let each = array<f32, 9>( 0.25, 0.5, 0.5, 0.5, 0.9375, 0.9375, 0.078125, 0.9375, 0.234375 );
	for ( var k = 0u; k < 9u; k ++ ) {

		var all_ = vec3f( 0.0 );
		for ( var y = 0u; y < ROWS; y ++ ) { all_ += sums[ y ][ k ]; }
		falls_on[ k ] = vec4f( all_ * each[ k ], 0.0 );

	}

}

// What is told once a round comes in little by little until the next is there: else the light on land, water and mist would leap with each, and who
// flies in under a storm would see all of it grow dark at once.
@compute @workgroup_size( 8, 8 )
fn come( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g.xy >= textureDimensions( dome_out ) ) ) { return; }
	textureStore( dome_out, g.xy, mix( textureLoad( dome_was, g.xy, 0 ), textureLoad( dome, g.xy, 0 ), Q.share ) );

}
@compute @workgroup_size( 1 )
fn come_down() { for ( var k = 0u; k < 9u; k ++ ) { falls_on[ k ] = mix( falls_on[ k ], falls_told[ k ], Q.share ); } }
