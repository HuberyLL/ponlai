// The picture the interface lies on: laid down, shaded where words need it, and blurred to be asked about.

struct Frame { size: vec2f, k: f32, time: f32, crop: vec4f, still: vec4f }
@group(0) @binding(0) var<uniform> frame: Frame;
@group(0) @binding(1) var even: sampler;
@group(0) @binding(2) var picture: texture_2d<f32>;
@group(0) @binding(3) var ground: texture_2d<f32>;
@group(0) @binding(4) var shades: texture_2d<f32>;

struct V { @builtin(position) at: vec4f, @location(0) uv: vec2f }
@vertex fn whole( @builtin(vertex_index) i: u32 ) -> V {

	let p = vec2f( f32( i & 1u ) * 4. - 1., f32( i >> 1u ) * 4. - 1. );
	return V( vec4f( p, 0., 1. ), vec2f( p.x + 1., 1. - p.y ) * .5 );

}
fn luma( c: vec3f ) -> f32 { return dot( c, vec3f( .2126, .7152, .0722 ) ); }
fn seen( uv: vec2f ) -> vec3f { return textureSampleLevel( picture, even, frame.crop.xy + uv * frame.crop.zw, 0. ).rgb; }

/** As small as Sheet.ts makes it; the fourth is the square of its brightness, for how uneven it is. */
@fragment fn small( v: V ) -> @location(0) vec4f {

	let cell = vec2f( dpdx( v.uv.x ), dpdy( v.uv.y ) ); var c = vec4f( 0. );
	for ( var i = 0; i < 64; i ++ ) {

		let p = seen( v.uv + ( vec2f( f32( i % 8 ), f32( i / 8 ) ) - 3.5 ) / 8. * cell );
		c += vec4f( p, luma( p ) * luma( p ) );

	}
	return c / 64.;

}

fn along( uv: vec2f, step: vec2f ) -> vec4f {

	var c = vec4f( 0. ); var w = 0.;
	for ( var i = - 5; i <= 5; i ++ ) {

		let g = exp( - f32( i * i ) / 10. );
		c += textureSampleLevel( ground, even, uv + step * f32( i ), 0. ) * g;
		w += g;

	}
	return c / w;

}
@fragment fn across( v: V ) -> @location(0) vec4f { return along( v.uv, vec2f( 1. / f32( textureDimensions( ground ).x ), 0. ) ); }
@fragment fn down( v: V ) -> @location(0) vec4f { return along( v.uv, vec2f( 0., 1. / f32( textureDimensions( ground ).y ) ) ); }

fn hash( p: vec2f ) -> f32 {

	var q = fract( vec3f( p.xyx ) * .1031 );
	q += dot( q, q.yzx + 33.33 );
	return fract( ( q.x + q.y ) * q.z );

}
fn noise( p: vec2f ) -> f32 {

	let i = floor( p ); let f = p - i; let u = f * f * ( 3. - 2. * f );
	return mix( mix( hash( i ), hash( i + vec2f( 1., 0. ) ), u.x ), mix( hash( i + vec2f( 0., 1. ) ), hash( i + 1. ), u.x ), u.y );

}

/** Under a page the world withdraws to its broadest lights, as through dyed paper: `far` is all that is left of it, and the brighter it is the more it is held back, so that words read the same on it by day and by night. How far it has gone is `still.a`. */
fn rest( c: vec3f, far: vec3f, uv: vec2f ) -> vec3f {

	let p = uv * vec2f( frame.size.x / frame.size.y, 1. );
	// (the dye lies unevenly in the paper)
	let dye = noise( p * vec2f( 2.6, 3.4 ) + 7. ) * .55 + noise( p * vec2f( 6.5, 8. ) ) * .3 + noise( p * vec2f( 17., 22. ) ) * .15;
	let q = uv * 2. - 1.; let edge = 1. - .3 * clamp( dot( q * q, vec2f( .8, .6 ) ), 0., 1.3 );
	let l = luma( far ); let light = mix( far, l * vec3f( .78, .98, 1.26 ), .55 );
	let laid = ( frame.still.rgb * .66 + light * 1.05 / ( 1. + 5.4 * l ) ) * ( 1. + .4 * ( dye - .5 ) ) * edge + ( hash( floor( uv * frame.size ) ) - .5 ) * .006;
	return mix( c, max( laid, vec3f( 0. ) ), frame.still.a );

}

/** Under words the picture is brought down to what they can be read on, and never further: a dark place stays as it is. */
@fragment fn under( v: V ) -> @location(0) vec4f {

	let c = seen( v.uv );
	// (how bright it is far and wide: a flame in the dark keeps its light, and a head before the sky has no glow round it)
	var g = vec4f( 0. ); var far = vec3f( 0. );
	for ( var i = 0; i < 25; i ++ ) {

		let o = vec2f( f32( i % 5 ), f32( i / 5 ) ) - 2.;
		g += textureSampleLevel( ground, even, v.uv + o * vec2f( .13, .17 ), 0. ) / 25.;
		far += textureSampleLevel( ground, even, v.uv + o * vec2f( .034, .06 ), 0. ).rgb / 25.;

	}
	let l = luma( g.rgb ); let e = l + .35 * sqrt( max( g.a - l * l, 0. ) );
	let s = textureSampleLevel( shades, even, v.uv, 0. ).r;
	return vec4f( rest( c * mix( 1., clamp( .5 / max( e, .001 ), .78, 1. ), s ), far, v.uv ), 1. );

}
