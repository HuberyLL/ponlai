// needs: what Light.ts `looking` has, faces.wgsl, shown.wgsl, behind.wgsl, seenpast.wgsl, lumps.wgsl, ice.wgsl, iceinner.wgsl
// Clear crystals over the frame: the light of what is seen through each, on the way that it takes inside, over what of the
// light on it the crystal itself sends to the eye (Layer.ts `lit`).
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var depth: texture_depth_2d;                    // the layer's
@group( 0 ) @binding( 2 ) var scene: texture_depth_2d;                    // what lies behind it
@group( 0 ) @binding( 7 ) var<storage, read> lit: array<vec4f>;
@group( 0 ) @binding( 8 ) var<storage, read_write> frame: array<vec4f>;
@group( 0 ) @binding( 9 ) var glowing: texture_2d<u32>;                   // which crystal it is, from 1 on, and how much its skin hides, 0 to 255 (iceclear.wgsl)
@group( 0 ) @binding( 10 ) var<storage, read> ice: array<Crystal>;
@group( 0 ) @binding( 11 ) var<uniform> asked: vec4u;                     // x: which frame of a picture it is

/** How the sun looks through faces that are not quite flat and ice that is not quite clear: most of its light keeps together, and some of it is spread over so much of a turn that a whole face is bright with it. */
const KEEPS = 900.0;
const SPREADS = 16.0;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( depth );
	if ( any( id.xy >= size ) || kindAt( id.xy ).x == 0 ) { return; }
	let told = textureLoad( glowing, id.xy, 0 ).x;
	let which = ( told & 0xffffff ) - 1;
	let k = id.y * size.x + id.x;
	let ray = rayOf( eye, id.xy );
	let d = normalize( ray );
	let far = length( ray ) * eye.at.w / textureLoad( depth, id.xy, 0 );
	let behind = length( ray ) * eye.at.w / max( textureLoad( scene, id.xy, 0 ), 1e-4 );
	let p = eye.at.xyz + d * far;
	let shown = shownAt( id.xy );
	let n = shown.normal;
	let shine = glossOf( n, - d, shown.front.w, shown.through.w );
	let turn = chances( vec3u( id.xy, 41 ), asked.x ).x;
	let way = inner( which, p, n, d, turn );
	// (frost lets nothing through, nor does a worn edge)
	let bare = 1 - f32( told >> 24 ) / 255;
	let left = way.left * ( ( 1 - shine.taken ) * bare );
	var past = vec3f( 0 );
	if ( any( left > vec3f( 0.004 ) ) ) {

		past = seenPast( eye, way.at, way.toward, max( behind - far - way.long, 0.05 ), 0.02 );
		// (the sun or the moon itself, past a face that happens to throw its light this way)
		let sharp = dot( way.toward, mist.toward );
		// (on an edge, or in a crystal as fine as a pixel, that holds many ways that it is bent)
		let keeps = mix( KEEPS, 40.0, smoothstep( 0.2, 0.36, shown.front.w ) );
		if ( sharp > 0.6 ) { past += beamOn( p, asked.x * 7 + id.x + id.y * 3 ) * ( ( 0.5 * keeps * exp( keeps * ( sharp - 1 ) ) + 0.5 * SPREADS * exp( SPREADS * ( sharp - 1 ) ) ) * 0.5 / PI ); }

	}
	// (the mist before it is in what lies behind it too, and has been seen through it; what the crystal sends itself has lost by then what that takes)
	frame[ k ] = vec4f( past * left + lit[ k ].rgb + way.milk * COLD * ( shinesAt( which, within( which, p ).z ) * bare ) + veilBefore( eye, id.xy, far ).light * ( 1 - left ), 1 );

}
