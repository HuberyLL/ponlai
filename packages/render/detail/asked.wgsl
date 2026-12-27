// The first level of what farthest.wgsl takes, for a picture that is asked only in parts, as a shadow's is. For each part
// `wanted` holds the depth of the farthest place that asks:
// what lies behind that is as good as hidden, and all is where no one asks.
struct Asks { first: u32, tiles: u32, pixels: u32, spare: u32 }      // which of the pictures in `wanted` is the first of these, how many parts each has a side, and how many of its pixels each is wide
@group( 0 ) @binding( 0 ) var<uniform> asks: Asks;
@group( 0 ) @binding( 1 ) var<storage, read> wanted: array<u32>;
@group( 0 ) @binding( 2 ) var shown: texture_depth_2d_array;
@group( 0 ) @binding( 3 ) var after: texture_storage_2d_array<r32float, write>;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= textureDimensions( after ) ) ) { return; }
	let a = id.xy * 2;
	let tile = a / asks.pixels;
	let near = min( min( textureLoad( shown, a, id.z, 0 ), textureLoad( shown, a + vec2u( 1, 0 ), id.z, 0 ) ), min( textureLoad( shown, a + vec2u( 0, 1 ), id.z, 0 ), textureLoad( shown, a + vec2u( 1, 1 ), id.z, 0 ) ) );
	textureStore( after, id.xy, id.z, vec4f( max( near, bitcast<f32>( wanted[ ( ( asks.first + id.z ) * asks.tiles + tile.y ) * asks.tiles + tile.x ] ) ) ) );

}
