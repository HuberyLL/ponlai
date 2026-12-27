// needs: what Light.ts `looking` has, behind.wgsl, seenpast.wgsl, watermet.wgsl
// Water over the frame: what is seen through it, bent as it goes in and again as it comes out, a little of its red lost on the way; what its
// skin mirrors (Layer.ts `lit`, for the first of the two; the one behind it finds that here, coarsely); the sun or the moon where they are seen through it; and what
// the air in it scatters.
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<storage, read> met: array<Met>;
@group( 0 ) @binding( 2 ) var scene: texture_depth_2d;
@group( 0 ) @binding( 7 ) var<storage, read> lit: array<vec4f>;
@group( 0 ) @binding( 8 ) var<storage, read_write> frame: array<vec4f>;
@group( 0 ) @binding( 9 ) var<uniform> tint: vec4f;                    // what a metre of it takes of the light; w: any number, another for each frame
// LAYER: 0: the first water that a ray meets, 1: what lies behind that

/** How much slower light is in water. */
const SLOWS = 1.333;

fn pixelOf( p: vec3f ) -> vec2i { return vec2i( spotIn( eye, p ) * vec2f( eye.right.w, eye.up.w ) ); }

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = vec2u( u32( eye.right.w ), u32( eye.up.w ) );
	if ( any( id.xy >= size ) ) { return; }
	let k = id.y * size.x + id.x;
	let m = met[ 2 * k + LAYER ];
	if ( m.in_ <= 0 ) { return; }
	let skin = unpack4x8unorm( m.skin );
	let ray = rayOf( eye, id.xy );
	let d = normalize( ray );
	let behind = length( ray ) * eye.at.w / max( textureLoad( scene, id.xy, 0 ), 1e-5 );
	let p = eye.at.xyz + d * m.in_;
	var n = facesAs( m.faces );
	n = normalize( n - d * max( dot( n, d ) + 0.02, 0 ) );
	let spread = spreadOf( id.xy, LAYER, eye );

	// in: bent at the skin, and on to the far side, whose skin is known where this ray's own pixel sees it (Wyman, An Approximate Image-Space Approach for Interactive Refraction, 2005)
	let deep = max( m.out_ - m.in_, 1e-4 );
	let inside = refract( d, n, 1 / SLOWS );
	let q = p + inside * deep;
	let at = pixelOf( q );
	var far = facesAs( m.back );
	if ( all( at >= vec2i( 0 ) ) && all( at < vec2i( size ) ) ) {

		let other = met[ 2 * ( u32( at.y ) * size.x + u32( at.x ) ) + LAYER ];
		if ( other.out_ > 0 && abs( other.out_ - distance( q, eye.at.xyz ) ) < 0.6 * deep + 0.02 ) { far = facesAs( other.back ); }

	}
	far = normalize( far - inside * min( dot( far, inside ) - 0.02, 0 ) );
	var goes = refract( inside, - far, SLOWS );
	var left = 1.0;
	let lies = m.back == LIES;
	// (where it meets the far side too flat, all of it is turned back in, and leaves somewhere else)
	if ( lies ) { goes = inside; } else if ( dot( goes, goes ) < 0.5 ) { goes = reflect( inside, far ); left = 0.92; } else { left = 1 - mirrors( SLOWS, max( dot( goes, far ), 0.02 ) ); }
	let shine = glossOf( n, - d, 0.04, 0.3 );
	let through = left * ( 1 - shine.taken ) * exp( - tint.rgb * deep );
	let blur = clamp( 0.8 * spread, 0.01, 0.4 );
	var light = seenPast( eye, q, goes, select( max( behind - m.in_, 0.05 ), 0.004, lies ), blur ) * through;

	// the sun or the moon, seen through it as through a lens: where it throws them toward the eye
	let sharp = max( blur, 0.04 );
	let off = distance( goes, mist.toward );
	let glow = exp( - off * off / ( sharp * sharp ) ) / ( PI * sharp * sharp );
	let veil = veilBefore( eye, id.xy, m.in_ );
	let near = p + n * 0.02;
	if ( glow > 1e-3 && ! lies ) { light += beamOn( near, u32( tint.w ) ) * through * ( min( glow, 30 ) * veil.left ); }

	// the air in it
	let airy = 1 - exp( - 60 * skin.z * deep );
	if ( airy > 0.004 ) {

		let ahead = dot( d, mist.toward );
		let falls = fallsOn( near, n ) * 0.7 + fallsOn( near, - n ) * 0.3 + beamOn( near, u32( tint.w ) ) * ( 0.25 + 0.6 * pow( max( 0.5 + 0.5 * ahead, 0 ), 6 ) );
		light = mix( light, ( falls * vec3f( 0.8, 0.95, 1 ) * veil.left + veil.light ) * ( 1 - shine.taken ), airy );

	}
	light *= 1 - skin.x;
	if ( LAYER == 0 ) { light += lit[ k ].rgb; } else {

		let up = reflect( d, n );
		light += ( glimpse( p, up, max( spread, 0.05 ) ) * shine.taken + beamOn( near, u32( tint.w ) ) * glossToward( shine, mist.toward, spread ) ) * veil.left;
		light += skin.x * 0.85 * veil.left * ( fallsOn( near, n ) + beamOn( near, u32( tint.w ) ) * max( dot( n, mist.toward ), 0.15 ) );

	}
	light += veil.light * ( shine.taken + ( 1 - shine.taken ) * skin.x );
	frame[ k ] = vec4f( mix( frame[ k ].rgb, light, skin.y ), frame[ k ].a );

}
