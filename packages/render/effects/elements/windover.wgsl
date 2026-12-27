// needs: what Light.ts `looking` has, behind.wgsl
// Lays the films over the frame: what they stop of the light from behind, what they send, and the mist before them. Air that is drawn
// into lines bends light a little: what lies behind them trembles.
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var sends: texture_2d<f32>;        // the light of all films, each by how much it stops; w: how much that is on the whole
@group( 0 ) @binding( 2 ) var lies: texture_2d<f32>;         // x: how far off they are, each by the same
@group( 0 ) @binding( 8 ) var<storage, read_write> frame: array<vec4f>;

fn thickAt( st: vec2f, by: vec2f ) -> f32 { return textureSampleLevel( sends, softly, st + by, 0 ).w; }

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( sends );
	if ( any( id.xy >= size ) ) { return; }
	let own = textureLoad( sends, id.xy, 0 );
	let one = 1 / vec2f( size );
	let st = ( vec2f( id.xy ) + 0.5 ) * one;
	let far = 3 * one;
	let slope = vec2f( thickAt( st, vec2f( far.x, 0 ) ) - thickAt( st, vec2f( - far.x, 0 ) ), thickAt( st, vec2f( 0, far.y ) ) - thickAt( st, vec2f( 0, - far.y ) ) );
	if ( own.w <= 1e-5 && dot( slope, slope ) <= 1e-10 ) { return; }
	let k = id.y * size.x + id.x;
	let left = exp( - own.w );
	let bent = slope * f32( size.y ) * 0.016 / ( 1 + 2 * length( slope ) );
	let behind = lightBehind( st + bent * one, 1 );
	let off = textureLoad( lies, id.xy, 0 ).x / max( own.w, 1e-6 );
	let light = own.rgb / max( own.w, 1e-6 ) + veilBefore( eye, id.xy, off ).light;
	frame[ k ] = vec4f( behind * left + light * ( 1 - left ), frame[ k ].w );

}
