// needs: common.wgsl, rain.wgsl ( of the light )
// Turns what the rain meets, as seen from where it falls, into heights over the ground ( Roofs.ts ).
struct Roofing { corner: vec2f, lean: vec2f, gap: f32, from_: f32, spare: vec2f }     // the square's corner; metres aside for each that the rain falls; how wide a texel is; a height, about the ground's
@group( 0 ) @binding( 0 ) var<uniform> roofing: Roofing;
@group( 0 ) @binding( 1 ) var into: texture_storage_2d<rg32float, write>;

/** How high lies what the rain meets first along a line, metres, or far down; `p`: a place of that line, `q`: the one a metre over it. */
fn metAt( maps: texture_depth_2d_array, m: Map, p: vec3f, q: vec3f ) -> f32 {

	let a = mapped( m, p );
	if ( any( abs( a.xy ) >= vec2f( 0.995 ) ) ) { return -1e4; }
	let met = textureLoad( maps, vec2u( ( vec2f( a.x, -a.y ) * 0.5 + 0.5 ) * m.toward.w ), 0, 0 );
	if ( met >= 1 ) { return -1e4; }
	return p.y + ( met - a.z ) / ( mapped( m, q ).z - a.z );

}
@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let line = roofing.corner + ( vec2f( id.xy ) + 0.5 ) * roofing.gap;
	let p = vec3f( line.x - roofing.lean.x * roofing.from_, roofing.from_, line.y - roofing.lean.y * roofing.from_ );
	let q = p + vec3f( -roofing.lean.x, 1, -roofing.lean.y );
	textureStore( into, id.xy, vec4f( metAt( highRains, highRain[ 0 ], p, q ), metAt( lowRains, lowRain[ 0 ], p, q ), 0, 0 ) );

}
