// needs: common.wgsl
// What each pixel shows, as plain numbers, for laying beside the offline renderer's own.
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var depth: texture_depth_2d;
@group( 0 ) @binding( 2 ) var facing: texture_2d<f32>;
@group( 0 ) @binding( 3 ) var kind: texture_2d<u32>;
@group( 0 ) @binding( 4 ) var<storage, read_write> packed: array<vec4f>;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( depth );
	if ( any( id.xy >= size ) ) { return; }
	let o = ( id.y * size.x + id.x ) * 2;
	let d = textureLoad( depth, id.xy, 0 );
	let f = textureLoad( facing, id.xy, 0 );
	let k = textureLoad( kind, id.xy, 0 ).x;
	let n = select( vec3f( 0 ), unfolded( f.xy ), k > 0 );
	let g = select( vec3f( 0 ), unfolded( f.zw ), k > 0 );
	packed[ o ] = vec4f( f32( k ), select( 0, eye.at.w / d, d > 0 ), n.xy );
	packed[ o + 1 ] = vec4f( n.z, g );

}
