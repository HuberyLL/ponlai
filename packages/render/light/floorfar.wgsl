// needs: common.wgsl, volume.wgsl, levels.wgsl
// The ground's light for what stands high over it: the widest level once more, each spot of it the
// mean of a square of spots.

struct Wide { layer: u32, reach: u32 }     // which of the blended layers; how many spots to each side

@group( 0 ) @binding( 0 ) var<uniform> wide: Wide;
@group( 0 ) @binding( 1 ) var levelGlow: texture_2d_array<f32>;
@group( 0 ) @binding( 2 ) var farGlow: texture_storage_2d_array<rgba16float, write>;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let r = i32( wide.reach );
	var sum = vec4f( 0 );
	for ( var y = - r; y <= r; y ++ ) { for ( var x = - r; x <= r; x ++ ) { sum += textureLoad( levelGlow, keptSpot( LEVELS - 1, vec2u( clamp( vec2i( id.xy ) + vec2i( x, y ), vec2i( 0 ), vec2i( CELLS.xz ) - 1 ) ) ), LEVELS - 1, 0 ); } }
	textureStore( farGlow, keptSpot( LEVELS - 1, id.xy ), wide.layer, sum / f32( ( 2 * r + 1 ) * ( 2 * r + 1 ) ) );

}
