// steady.wgsl: looks at the clouds that go on from frame to frame. A frame looks at every texel once or twice only; what the frames
// before saw is taken to where the wind has carried it since, and to where the camera looks now, and the new look goes in with it.
// So a picture is as even as one of many looks, and stays still where nothing moves.

struct Steady {
	right: vec4f, up: vec4f, ahead: vec4f,		// the picture's ways, as in look.wgsl
	right0: vec4f, up0: vec4f, ahead0: vec4f,	// and those of the frame before
	eye: vec4f, eye0: vec4f,
	moved: vec4f,		// m that the air has gone since; w: how much brighter that frame's light is in the units of this one
	size: vec2u,
	most: f32,			// how many frames count
	pad: f32,
};

@group( 0 ) @binding( 0 ) var<uniform> D: Steady;
@group( 0 ) @binding( 1 ) var light: texture_2d<f32>;		// develop.wgsl
@group( 0 ) @binding( 2 ) var far: texture_2d<f32>;
@group( 0 ) @binding( 3 ) var light0: texture_2d<f32>;		// the same of the frames before
@group( 0 ) @binding( 4 ) var far0: texture_2d<f32>;		// z: how many they were
@group( 0 ) @binding( 5 ) var smooth_: sampler;				// goes round across
@group( 0 ) @binding( 6 ) var light_out: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 7 ) var far_out: texture_storage_2d<rgba16float, write>;

const TAU = 6.283185307;
const SPREAD = 1.4;		// an old light is let stand as far from the mean of the new ones round it as this many times their own spread
const SKY = 20000.0;	// m: as far off as this counts what has no cloud

fn way( q: vec2f ) -> vec3f {

	if ( D.ahead.w > 0.0 ) {

		let v = q.y / f32( D.size.y );
		let e = 0.25 * TAU * v * v;
		return vec3f( cos( TAU * q.x / f32( D.size.x ) ) * cos( e ), sin( TAU * q.x / f32( D.size.x ) ) * cos( e ), sin( e ) );

	}
	let u = q / vec2f( D.size ) * 2.0 - 1.0;
	return normalize( D.ahead.xyz + u.x * D.right.xyz - u.y * D.up.xyz );

}

// Where the frame before had a way, 0 to 1 across and down.
fn place( d: vec3f ) -> vec2f {

	if ( D.ahead0.w > 0.0 ) { return vec2f( fract( atan2( d.y, d.x ) / TAU ), sqrt( asin( clamp( d.z, 0.0, 1.0 ) ) / ( 0.25 * TAU ) ) ); }
	let t = dot( d, D.ahead0.xyz );
	if ( t <= 0.0 ) { return vec2f( - 1.0 ); }
	return 0.5 + 0.5 * vec2f( dot( d, D.right0.xyz ) / dot( D.right0.xyz, D.right0.xyz ), - dot( d, D.up0.xyz ) / dot( D.up0.xyz, D.up0.xyz ) ) / t;

}

// A look between texels that keeps their edges ( Catmull and Rom's curve; Jimenez 2016 ).
fn keen( t: texture_2d<f32>, uv: vec2f ) -> vec4f {

	let n = vec2f( D.size );
	let p = uv * n;
	let m = floor( p - 0.5 ) + 0.5;
	let f = p - m;
	let w0 = f * ( - 0.5 + f * ( 1.0 - 0.5 * f ) );
	let w1 = 1.0 + f * f * ( - 2.5 + 1.5 * f );
	let w2 = f * ( 0.5 + f * ( 2.0 - 1.5 * f ) );
	let w3 = f * f * ( - 0.5 + 0.5 * f );
	let w12 = w1 + w2;
	let a = ( m - 1.0 ) / n;
	let b = ( m + w2 / w12 ) / n;
	let c = ( m + 2.0 ) / n;
	var s = textureSampleLevel( t, smooth_, b, 0.0 ) * w12.x * w12.y;
	s += textureSampleLevel( t, smooth_, vec2f( b.x, a.y ), 0.0 ) * w12.x * w0.y;
	s += textureSampleLevel( t, smooth_, vec2f( a.x, b.y ), 0.0 ) * w0.x * w12.y;
	s += textureSampleLevel( t, smooth_, vec2f( c.x, b.y ), 0.0 ) * w3.x * w12.y;
	s += textureSampleLevel( t, smooth_, vec2f( b.x, c.y ), 0.0 ) * w12.x * w3.y;
	return s / ( w12.x * w12.y + w12.x * w0.y + w0.x * w12.y + w3.x * w12.y + w12.x * w3.y );

}

@compute @workgroup_size( 8, 8 )
fn steady( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g.xy >= D.size ) ) { return; }

	let now = textureLoad( light, g.xy, 0 );
	let there = textureLoad( far, g.xy, 0 );
	let n = vec2i( D.size );
	var m1 = vec4f( 0.0 );
	var m2 = vec4f( 0.0 );
	var off = vec2f( 0.0 );

	for ( var j = - 1; j <= 1; j ++ ) { for ( var i = - 1; i <= 1; i ++ ) {

		var q = vec2i( g.xy ) + vec2i( i, j );
		q.y = clamp( q.y, 0, n.y - 1 );
		if ( D.ahead.w > 0.0 ) { q.x = ( q.x + n.x ) % n.x; } else { q.x = clamp( q.x, 0, n.x - 1 ); }
		let v = textureLoad( light, q, 0 );
		m1 += v / 9.0;
		m2 += v * v / 9.0;
		let f = textureLoad( far, q, 0 );
		off += vec2f( f.x * f.y, f.y );

	} }

	// where that cloud was
	let r = select( SKY, off.x / max( off.y, 1e-6 ) * 1000.0, off.y > 0.02 );
	let uv = place( normalize( D.eye.xyz + way( vec2f( g.xy ) + 0.5 ) * r - D.moved.xyz - D.eye0.xyz ) );
	var out = now;
	var out_far = vec4f( there.xy, 1.0, 0.0 );

	if ( D.most > 1.0 && all( uv >= vec2f( 0.0 ) ) && all( uv <= vec2f( 1.0 ) ) ) {

		let old_far = textureSampleLevel( far0, smooth_, uv, 0.0 );
		let many = min( old_far.z, D.most - 1.0 );
		if ( many >= 1.0 ) {

			let spread = SPREAD * sqrt( max( m2 - m1 * m1, vec4f( 0.0 ) ) ) + 0.002 * abs( m1 );
			let old = clamp( keen( light0, uv ) * vec4f( vec3f( D.moved.w ), 1.0 ), m1 - spread, m1 + spread );
			let a = 1.0 / ( many + 1.0 );
			out = mix( old, now, a );
			let hides = mix( old_far.y, there.y, a );
			out_far = vec4f( mix( old_far.x * old_far.y, there.x * there.y, a ) / max( hides, 1e-6 ), hides, many + 1.0, 0.0 );

		}

	}

	textureStore( light_out, g.xy, vec4f( out.xyz, clamp( out.w, 0.0, 1.0 ) ) );
	textureStore( far_out, g.xy, out_far );

}
