// needs: common.wgsl, volume.wgsl, levels.wgsl, floor.wgsl, probes.wgsl
// How bright the ground is: what it gets straight from the sun and the sky, then from fires and lamps, then
// from what glows (floorlit.wgsl, lampfloor.wgsl), and what things send it; farther out than the sky's maps go
// the sky's light comes with that.

struct Patch { corner: vec3f, cell: f32, soil: vec3f, level: u32 }

@group( 0 ) @binding( 0 ) var<uniform> here: Patch;
@group( 0 ) @binding( 1 ) var straight: texture_2d_array<f32>;
@group( 0 ) @binding( 2 ) var floorGlow: texture_storage_2d_array<rgba16float, write>;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	var p = here.corner + vec3f( f32( id.x ) + 0.5, 0, f32( id.y ) + 0.5 ) * here.cell;
	p.y = floorAt( p );
	let n = floorNormal( p, here.cell );
	let level = levelFrom( here.level, p + n * here.cell );
	let whole = fieldAt( level, select( ALL, WHOLE, skyMapped( p ) ), p + n * here.cell );
	let terms = termsOf( n );
	var falling = vec3f( 0 );
	for ( var k = 0u; k < 9; k ++ ) { falling += whole[ k ].rgb * ( terms[ k ] * CARD[ k ] ); }
	falling = max( falling / max( freeAt( level, p + n * here.cell ), 0.02 ), vec3f( 0 ) );
	textureStore( floorGlow, id.xy, here.level, textureLoad( straight, id.xy, here.level, 0 ) + textureLoad( straight, id.xy, here.level + LEVELS, 0 ) + textureLoad( straight, id.xy, here.level + 2 * LEVELS, 0 ) + vec4f( here.soil * falling / PI, 0 ) );

}
