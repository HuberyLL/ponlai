// needs: what Light.ts `looking` has, faces.wgsl, shown.wgsl, behind.wgsl, seenpast.wgsl
// Balls of glass over the frame: what is seen through each, bent as it goes in and as it comes out, and the light that its
// skin mirrors (Layer.ts `lit`).
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var depth: texture_depth_2d;                    // the layer's
@group( 0 ) @binding( 2 ) var scene: texture_depth_2d;                    // what lies behind it
@group( 0 ) @binding( 7 ) var<storage, read> lit: array<vec4f>;
@group( 0 ) @binding( 8 ) var<storage, read_write> frame: array<vec4f>;

/** How much slower light is in glass. */
const SLOWS = 1.5;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( depth );
	if ( any( id.xy >= size ) || kindAt( id.xy ).x == 0 ) { return; }
	let k = id.y * size.x + id.x;
	let ray = rayOf( eye, id.xy );
	let d = normalize( ray );
	let far = length( ray ) * eye.at.w / textureLoad( depth, id.xy, 0 );
	let behind = length( ray ) * eye.at.w / max( textureLoad( scene, id.xy, 0 ), 1e-4 );
	let p = eye.at.xyz + d * far;
	let shown = shownAt( id.xy );
	let n = shown.normal;
	let wide = f32( kindAt( id.xy ).z ) / 4000;
	let inside = refract( d, n, 1 / SLOWS );
	let across = - 2 * wide * dot( inside, n );
	let leaves_ = p + inside * across;
	let m = normalize( leaves_ - ( p - n * wide ) );
	let goes = refract( inside, - m, SLOWS );
	let shine = glossOf( n, - d, shown.front.w, shown.through.w );
	let past = seenPast( eye, leaves_, goes, max( behind - far, 0.05 ), 0.01 ) * shown.front.rgb * ( ( 1 - shine.taken ) * ( 1 - shine.taken ) );
	// (the mist before it is in what lies behind it too, and has been seen through it; what its skin sends has lost by then what that takes)
	frame[ k ] = vec4f( past + lit[ k ].rgb + veilBefore( eye, id.xy, far ).light * shine.taken, 1 );

}
