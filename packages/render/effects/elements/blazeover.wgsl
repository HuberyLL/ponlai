// needs: what Light.ts `looking` has, behind.wgsl, lumps.wgsl
// A blaze over the frame: what lies behind it, bent by the hot air, as far as the blaze lets it through; what it sends itself; and the
// mist before it.
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var ends_: texture_2d<f32>;
@group( 0 ) @binding( 2 ) var hidden0: texture_2d<f32>;
@group( 0 ) @binding( 3 ) var hidden1: texture_2d<f32>;
@group( 0 ) @binding( 4 ) var shone: texture_2d<f32>;
@group( 0 ) @binding( 5 ) var heat: texture_2d<f32>;
@group( 0 ) @binding( 6 ) var<uniform> now: vec4f;
@group( 0 ) @binding( 7 ) var scene: texture_depth_2d;
@group( 0 ) @binding( 8 ) var<storage, read_write> frame: array<vec4f>;

/** Soot keeps back much more of the blue than of the red: so a flame that goes out before the sky is red, not pink. */
const SOOT = vec3f( 0.75, 1.15, 2.6 );
/** How far hot air bends a ray at the most, radians. */
const BENDS_BY = 0.006;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( shone );
	if ( any( id.xy >= size ) ) { return; }
	let k = id.y * size.x + id.x;
	let st = ( vec2f( id.xy ) + 0.5 ) / vec2f( size );
	let hot = textureSampleLevel( heat, softly, st, 0 ).xy;
	let hides = dot( textureLoad( hidden0, id.xy, 0 ), vec4f( 1 ) ) + dot( textureLoad( hidden1, id.xy, 0 ), vec4f( 1 ) );
	let own = textureLoad( shone, id.xy, 0 ).rgb;
	if ( hides <= 0 && hot.x < 0.004 && all( own == vec3f( 0 ) ) ) { return; }
	let ray = rayOf( eye, id.xy );
	var past = frame[ k ].rgb;
	if ( hot.x >= 0.004 ) {

		// (the air is hot in lumps, which go up with it)
		let deep = hot.y / hot.x;
		let p = eye.at.xyz + ray * deep - vec3f( 0, 1.1 * now.x, 0 );
		let bend = ( lumpsAt( p / 0.34 ).xy + 0.5 * lumpsAt( p / 0.13 + 0.4 ).zw ) * ( BENDS_BY * ( 1 - exp( - 1.5 * hot.x ) ) );
		let there = st + bend * vec2f( 0.5 / length( eye.right.xyz ), 0.5 / length( eye.up.xyz ) );
		// (what stands before the hot air is not bent by it)
		let far = eye.at.w / max( textureLoad( scene, clamp( vec2i( there * vec2f( size ) ), vec2i( 0 ), vec2i( size ) - 1 ), 0 ), 1e-6 );
		if ( far > deep && eye.at.w / max( textureLoad( scene, id.xy, 0 ), 1e-6 ) > deep ) { past = lightBehind( there, 1 ); }

	}
	let left = exp( - hides * SOOT );
	if ( hides <= 0 ) {

		frame[ k ] = vec4f( past + own, frame[ k ].w );
		return;

	}
	let veil = veilBefore( eye, id.xy, length( ray ) * - textureLoad( ends_, id.xy, 0 ).x );
	frame[ k ] = vec4f( past * left + own * veil.left + veil.light * ( 1 - left ), frame[ k ].w );

}
