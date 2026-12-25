// The first level of what farthest.wgsl takes, for a picture that is asked only in parts, as a shadow's is. For each part
// `wanted` holds the depth of the farthest place that asks:
// what lies behind that is as good as hidden, and all is where no one asks.
struct Asks { begins: u32, tiles: u32, pixels: u32, spare: u32 }      // where the picture's own begin in `wanted`, how many a side, and how many of its pixels each is wide
@group( 0 ) @binding( 0 ) var<uniform> asks: Asks;
@group( 0 ) @binding( 1 ) var<storage, read> wanted: array<u32>;
@group( 0 ) @binding( 2 ) var shown: texture_depth_2d;
@group( 0 ) @binding( 3 ) var after: texture_storage_2d<r32float, write>;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= textureDimensions( after ) ) ) { return; }
	let a = id.xy * 2;
	let tile = a / asks.pixels;
	let near = min( min( textureLoad( shown, a, 0 ), textureLoad( shown, a + vec2u( 1, 0 ), 0 ) ), min( textureLoad( shown, a + vec2u( 0, 1 ), 0 ), textureLoad( shown, a + vec2u( 1, 1 ), 0 ) ) );
	textureStore( after, id.xy, vec4f( max( near, bitcast<f32>( wanted[ asks.begins + tile.y * asks.tiles + tile.x ] ) ) ) );

}
