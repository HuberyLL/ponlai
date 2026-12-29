// needs: frame.wgsl
// How much of the half world over a surface is open, as far as the picture itself can tell: along a few ways the highest that
// stands beside it is looked for ( Jimenez and others 2016 ). At half the picture's size, a part of it from the last picture.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var smoothly: sampler;
@group( 0 ) @binding( 2 ) var depths: texture_depth_2d;
@group( 0 ) @binding( 3 ) var facing: texture_2d<f32>;
@group( 0 ) @binding( 4 ) var last: texture_2d<f32>;
@group( 0 ) @binding( 5 ) var hollows: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 6 ) var<storage, read> near: array<vec4f>;      // what near things send, the fourth 0 where that is not known ( light.wgsl )
@group( 0 ) @binding( 7 ) var<uniform> nearer: vec4f;                 // how much of it is shown, and where that ends; the fourth: 1 while lightning burns
/** Pixels at the edge of what is asked read from here too, metres. */
const EDGE = 0.95;
const PI = 3.14159265;
const WIDE = 2.2;      // metres
const LOOKS = 6;

fn sees( uv: vec2f ) -> vec3f { return placeOf( &frame, uv, textureLoad( depths, vec2i( clamp( uv, vec2f( 0 ), vec2f( 0.9999 ) ) * frame.size.xy ), 0 ) ); }

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) at: vec3u ) {

	let size = vec2f( textureDimensions( hollows ) );
	let uv = ( vec2f( at.xy ) + 0.5 ) / size;
	let pixel = vec2i( uv * frame.size.xy );
	let depth = textureLoad( depths, pixel, 0 );
	if ( depth == 0 ) { textureStore( hollows, at.xy, vec4f( 1, 1, 0, 0 ) ); return; }
	let far = frame.lens.x / depth;
	let p = placeOf( &frame, ( vec2f( pixel ) + 0.5 ) * frame.size.zw, depth );
	// ( the light round the eye knows what stands beside a place: nobody asks here )
	if ( nearer.x >= 1 && nearer.w == 0 && distance( p, frame.eye.xyz ) < EDGE * nearer.y && near[ u32( pixel.y ) * u32( frame.size.x ) + u32( pixel.x ) ].w > 0 ) { textureStore( hollows, at.xy, vec4f( 1, far, 0, 0 ) ); return; }
	let v = normalize( frame.eye.xyz - p );
	let n = round8( textureLoad( facing, pixel, 0 ).xy );
	let turn = woven( vec2f( at.xy ), frame.lens.z );
	let start = fract( hash1( at.xy ) + frame.lens.z * 0.618034 );
	let wide = clamp( WIDE * frame.lens.y / far, 4.0, 0.2 * frame.size.y );
	let reach = wide * far / frame.lens.y;
	var open = 0.0;
	for ( var w = 0; w < 2; w ++ ) {

		let a = ( f32( w ) + turn ) * PI / 2;
		let d = vec2f( cos( a ), sin( a ) );
		// the plane that this way and the eye lie in
		let s = normalize( placeOf( &frame, uv + d * frame.size.zw * 8, depth ) - p );
		let axis = normalize( cross( s, v ) );
		let t = cross( v, axis );
		let flatN = n - axis * dot( n, axis );
		let l = length( flatN );
		let g = sign( dot( flatN, t ) ) * acos( clamp( dot( flatN, v ) / max( l, 1e-4 ), -1.0, 1.0 ) );
		var ends = vec2f( -1 );
		for ( var side = 0; side < 2; side ++ ) {

			let way = select( -1.0, 1.0, side == 1 );
			var h = cos( g + way * PI / 2 );
			for ( var k = 0; k < LOOKS; k ++ ) {

				let q = ( f32( k ) + start ) / f32( LOOKS );
				let o = sees( uv + d * way * ( 1.5 + q * q * wide ) * frame.size.zw ) - p;
				let m = length( o );
				h = max( h, mix( dot( o / m, v ), -1.0, clamp( ( m - reach * 0.6 ) / ( reach * 0.8 ), 0.0, 1.0 ) ) );

			}
			ends[ side ] = way * acos( clamp( h, -1.0, 1.0 ) );

		}
		ends.x = g + max( ends.x - g, -PI / 2 );
		ends.y = g + min( ends.y - g, PI / 2 );
		let arc = 0.25 * ( ( -cos( 2 * ends.x - g ) + cos( g ) + 2 * ends.x * sin( g ) ) + ( -cos( 2 * ends.y - g ) + cos( g ) + 2 * ends.y * sin( g ) ) );
		open += l * arc / 2;

	}
	open = clamp( open, 0.0, 1.0 );
	let q = frame.before * vec4f( p, 1 );
	let old = q.xy / q.w * vec2f( 0.5, -0.5 ) + 0.5;
	if ( frame.world.w > 0 && q.w > 0 && all( old > vec2f( 0 ) ) && all( old < vec2f( 1 ) ) ) {

		let had = textureSampleLevel( last, smoothly, old, 0 );
		// ( only of what was as far from the eye )
		if ( abs( had.g - q.w ) < 0.04 * q.w ) { open = mix( had.r, open, 0.1 ); }

	}
	textureStore( hollows, at.xy, vec4f( open, far, 0, 0 ) );

}
