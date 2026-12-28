// needs: what Light.ts `looking` has, behind.wgsl
// Lays the films over the frame: what they stop of the light from behind, what they send, and the mist before them. Air that is drawn
// into lines bends light a little: what lies far behind them trembles, and what stands in them hardly does.
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var sends: texture_2d<f32>;        // the light of all films, each by how much it stops; w: how much that is on the whole
@group( 0 ) @binding( 2 ) var lies: texture_2d<f32>;         // x: how far off they are, each by the same
@group( 0 ) @binding( 3 ) var depth: texture_depth_2d;
@group( 0 ) @binding( 8 ) var<storage, read_write> frame: array<vec4f>;

/** How far it bends what lies behind, over how high the picture is: half of this at the most. */
const BENDS = 0.045;

/** How far off what the picture shows at a pixel is, metres. */
fn shownAt( pixel: vec2u ) -> f32 { return length( rayOf( eye, pixel ) ) * eye.at.w / max( textureLoad( depth, pixel, 0 ), 1e-9 ); }

fn thickAt( st: vec2f, by: vec2f ) -> f32 { return textureSampleLevel( sends, softly, st + by, 0 ).w; }

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( sends );
	if ( any( id.xy >= size ) ) { return; }
	let own = textureLoad( sends, id.xy, 0 );
	let one = 1 / vec2f( size );
	let st = ( vec2f( id.xy ) + 0.5 ) * one;
	// (by each lock, and by all of it as a lens)
	var slope = vec2f( 0 );
	var near = vec2f( textureLoad( lies, id.xy, 0 ).x, own.w );
	for ( var i = 0; i < 2; i ++ ) {

		let far = f32( size.y ) * select( 0.006, 0.02, i == 1 ) * one;
		slope += select( 1.0, 2.0, i == 1 ) * vec2f( thickAt( st, vec2f( far.x, 0 ) ) - thickAt( st, vec2f( - far.x, 0 ) ), thickAt( st, vec2f( 0, far.y ) ) - thickAt( st, vec2f( 0, - far.y ) ) );

	}
	// (how far off they are, beside them too)
	for ( var i = 0; i < 4; i ++ ) {

		let by = ( vec2f( vec2i( i & 1, i >> 1 ) ) * 2 - 1 ) * 0.015 * f32( size.y ) * one;
		near += vec2f( textureSampleLevel( lies, softly, st + by, 0 ).x, thickAt( st, by ) );

	}
	if ( own.w <= 1e-5 && dot( slope, slope ) <= 1e-10 ) { return; }
	let k = id.y * size.x + id.x;
	// The side that is turned from the sun or the moon lies in the shade of the rest: it sends less and is grey before what is bright.
	let toward = vec2f( dot( mist.toward, normalize( eye.right.xyz ) ), - dot( mist.toward, normalize( eye.up.xyz ) ) );
	let shade = dot( slope, toward ) / ( 0.15 + length( slope ) );
	let left = exp( - own.w * ( 1 + 0.8 * max( shade, 0 ) ) );
	let off = near.x / max( near.y, 1e-6 );
	var bent = slope * f32( size.y ) * BENDS / ( 0.5 + 2 * length( slope ) );
	let there = vec2u( clamp( vec2f( id.xy ) + bent, vec2f( 0 ), vec2f( size ) - 1 ) );
	bent *= smoothstep( 0.4, 4.0, min( shownAt( id.xy ), shownAt( there ) ) - off );
	let behind = lightBehind( st + bent * one, 1 );
	let light = own.rgb / max( own.w, 1e-6 ) * ( 1 - select( 0.25, 0.65, shade > 0 ) * shade ) + veilBefore( eye, id.xy, off ).light;
	frame[ k ] = vec4f( behind * left + light * ( 1 - left ), frame[ k ].w );

}
