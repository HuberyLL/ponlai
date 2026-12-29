// lay.wgsl: writes the sums of clear.wgsl into pictures that can be read smoothly, and tells how much light the sky brings to level ground.

const PI = 3.141592653589793;

@group( 0 ) @binding( 0 ) var<storage, read> sum: array<vec4f>;
@group( 0 ) @binding( 1 ) var flat_: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 2 ) var light: texture_storage_3d<rgba16float, write>;
@group( 0 ) @binding( 3 ) var left: texture_storage_3d<rgba16float, write>;
@group( 0 ) @binding( 4 ) var<storage, read_write> total: array<vec4f>;
@group( 0 ) @binding( 5 ) var picture: texture_2d<f32>;

@compute @workgroup_size( 8, 8 )
fn round( @builtin( global_invocation_id ) g: vec3u ) {

	let n = textureDimensions( flat_ );
	if ( any( g.xy >= n ) ) { return; }
	textureStore( flat_, g.xy, sum[ g.y * n.x + g.x ] );

}

@compute @workgroup_size( 4, 4, 4 )
fn air( @builtin( global_invocation_id ) g: vec3u ) {

	let n = textureDimensions( light );
	if ( any( g >= n ) ) { return; }
	let i = 2u * ( ( g.z * n.y + g.y ) * n.x + g.x );
	textureStore( light, g, sum[ i ] );
	textureStore( left, g, sum[ i + 1u ] );

}

// The light of the sky on level ground, from every fourth place of the round picture. One row for each of the workers, the first adds them up.
// And the lamp's own light is made fit to use: that of a sun near the horizon is redder than the picture's colours can be, so its blue comes out a
// little below nothing. No light is, and whoever multiplies it, as the glitter on the sea does, would take blue away.
var<workgroup> rows: array<vec3f, 64>;

@compute @workgroup_size( 64 )
fn on_ground( @builtin( local_invocation_index ) k: u32 ) {

	let n = textureDimensions( picture );
	let y = f32( n.y / 2u + 4u * k ) + 2.0;
	let v = 2.0 * y / f32( n.y ) - 1.0;
	let e = v * v * 0.5 * PI;
	var s = vec3f( 0.0 );
	for ( var x = 0u; x < n.x; x += 4u ) { s += textureLoad( picture, vec2u( x + 2u, u32( y ) ), 0 ).xyz; }
	// ( how much of the sky a place of the picture stands for, and how steeply its light comes down )
	rows[ k ] = s * sin( e ) * cos( e ) * ( 2.0 * v * 0.5 * PI ) * ( 8.0 / f32( n.y ) ) * ( 8.0 * PI / f32( n.x ) );
	workgroupBarrier();

	if ( k < 16u ) { total[ k ] = max( total[ k ], vec4f( 0.0 ) ); }
	if ( k == 0u ) {

		var all_ = vec3f( 0.0 );
		for ( var i = 0u; i < 64u; i ++ ) { all_ += rows[ i ]; }
		total[ 16 ] = vec4f( all_, 0.0 );

	}

}
