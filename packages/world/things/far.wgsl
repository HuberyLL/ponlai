// needs: frame.wgsl, ways.wgsl, own.wgsl, stand.wgsl, sown.wgsl, rained.wgsl
// A plant far away, from the pictures that were taken of it. Each pixel looks into one of the four taken from nearest to where the
// eye is, the more often the nearer it is, and finds in it what its own look would have met: so they are one that turns with the eye.
//
// What a picture's texel tells is a mean over many leaves: how much of it they fill, how far they stand out, how far the ways they
// face agree. A pixel shows one of them, as it does of the plant itself: something is there as often as the mean says, it stands
// out more or less than the mean, and it faces a way out of those that have this mean. So whatever light does with a leaf comes out
// the same on average: a mean leaf would have no gloss, and behind the foremost it would always lie in their shade. Which one it is
// hangs on the place on the plant, in specks finer than a pixel, and the upscaler makes one of what the pictures between them have
// seen; on the way in from afar it gives its place to the plant itself in the same way.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var<storage, read> stands: array<Stand>;
@group( 0 ) @binding( 2 ) var<uniform> balls: array<vec4f, 256>;
@group( 0 ) @binding( 3 ) var<storage, read> seen: array<u32>;
@group( 0 ) @binding( 4 ) var colours: texture_2d_array<f32>;       // portray.wgsl; the colours as light
@group( 0 ) @binding( 5 ) var faces: texture_2d_array<f32>;
@group( 0 ) @binding( 6 ) var smoothly: sampler;
@group( 0 ) @binding( 7 ) var looks: texture_2d_array<f32>;
override SQUARE = -1;       // which of the sun's squares it is drawn for; -1: for the eye
override ALL = false;       // none is drawn whole there
override NEAREST = 34.0;    // Things.ts: how far one is drawn whole at the least, and from which part of that on it has its picture as well
override BEGINS = 0.78;
override SIDE = 80.0;       // a picture's side, pixels, and how many times it has been halved
override LEVELS = 5.0;
/** how wide a speck is, of a pixel that is shown */
const SPECK = 0.35;

struct Out { @builtin( position ) clip: vec4f, @location( 0 ) at: vec3f, @location( 1 ) @interpolate( flat, either ) middle: vec4f, @location( 2 ) @interpolate( flat, either ) id: vec2u,
	@location( 3 ) @interpolate( flat, either ) there: f32, @location( 4 ) on: vec2f }        // middle.w: how far it reaches; id: which it is, and its sheet; there: how much of it; on: where on its picture, -1 to 1
@vertex fn vs( @builtin( vertex_index ) vertex: u32, @builtin( instance_index ) instance: u32 ) -> Out {

	let id = seen[ instance ];
	let t = stands[ id ];
	let sheet = t.sheet;
	let ball = vec4f( balls[ sheet ].xy, abs( balls[ sheet ].zw ) );
	let faint = select( 1, faintOf( ball.y * t.size, distance( t.at, frame.eye.xyz ), frame.lens.y ), balls[ sheet ].z < 0 && SQUARE < 0 );
	let r = ball.y * t.size * faint;
	let middle = t.at + upOf( t ) * ball.x * t.size * faint;
	let away = distance( frame.eye.xyz, middle );
	let to = select( frame.sun.xyz, ( frame.eye.xyz - middle ) / away, SQUARE < 0 );
	let across = normalize( select( vec3f( to.z, 0, -to.x ), vec3f( 1, 0, 0 ), abs( to.y ) > 0.999 ) );
	let up = cross( to, across );
	let e = array<vec2f, 6>( vec2f( -1, -1 ), vec2f( 1, -1 ), vec2f( 1, 1 ), vec2f( -1, -1 ), vec2f( 1, 1 ), vec2f( -1, 1 ) )[ vertex ];
	// ( a ball seen from near by looks wider than it is )
	let wide = select( r, r / sqrt( max( 0.2, 1 - r * r / ( away * away ) ) ), SQUARE < 0 );
	let place = middle + ( across * e.x + up * e.y ) * wide;
	var o: Out;
	if ( SQUARE < 0 ) { o.clip = frame.toClip * vec4f( place, 1 ); } else { o.clip = frame.squares[ max( SQUARE, 0 ) ] * vec4f( place, 1 ); }
	o.at = place;
	o.on = e;
	o.middle = vec4f( middle, r );
	o.id = vec2u( id, sheet );
	let reach = clamp( t.wide * frame.lens.y / ball.z, NEAREST, ball.w );
	o.there = select( clamp( ( distance( t.at, frame.eye.xyz ) / reach - BEGINS ) / ( 1 - BEGINS ), 0.0, 1.0 ), 1.0, ALL );
	if ( SQUARE < 0 && sowing.reach > 0 && f32( id ) >= sowing.kept ) { o.there *= treesAt( t.at ); }
	return o;

}

/** What a look meets in one of the pictures, all of it counted by how much is there; and where. */
struct Met { colour: vec3f, there: f32, faces: vec3f, through: f32, rough: f32, shine: f32, at: vec3f }
/** From `from_` along `d`; `stray`: which one of the leaves there, by how many of their mean strayings it stands out more than they do on average. */
fn into_one( cell: vec2f, from_: vec3f, d: vec3f, r: f32, sheet: u32, level: f32, stray: f32 ) -> Met {

	let w = wayFrom( cell );
	let across = acrossOf( w );
	let up = cross( w, across );
	let fall = min( dot( d, w ), -0.2 );
	// where the look goes through the picture; then where it goes through what stands out of it there
	var out = 0.0;
	var p = vec3f( 0 );
	var uv = vec2f( 0 );
	for ( var k = 0; k < 3; k ++ ) {

		p = from_ + d * ( ( out * r - dot( from_, w ) ) / fall );
		let e = vec2f( dot( p, across ), -dot( p, up ) ) / r;
		if ( k == 2 && any( abs( e ) > vec2f( 0.985 ) ) ) { return Met( vec3f( 0 ), 0, vec3f( 0 ), 0, 0, 0, p ); }
		uv = ( cell + clamp( e, vec2f( -0.985 ), vec2f( 0.985 ) ) * 0.5 + 0.5 ) / WAYS;
		if ( k < 2 ) { out = textureSampleLevel( faces, smoothly, uv, sheet, level ).w * 2 - 1; }

	}
	let c = textureSampleLevel( colours, smoothly, uv, sheet, level );
	let l = textureSampleLevel( looks, smoothly, uv, sheet, max( level - 1, 0 ) );
	// ( what the card writes of nothing is a hair beside the middle )
	return Met( c.rgb, c.a, ( textureSampleLevel( faces, smoothly, uv, sheet, level ).xyz * 255 - 127.5 ) / 127.5, l.x, l.y, l.w, p + d * ( stray * l.z * r / fall ) );

}
/** The look of a pixel, from the eye or along the sun: where from and where to, as the plant stands; and between which four pictures it lies, and how far. */
struct Looking { from_: vec3f, d: vec3f, cell: vec2f, part: vec2f }
fn looking( i: Out ) -> Looking {

	let t = stands[ i.id.x ];
	let from_ = into( select( i.at, frame.eye.xyz, SQUARE < 0 ) - i.middle.xyz, t );
	let d = into( select( -frame.sun.xyz, normalize( i.at - frame.eye.xyz ), SQUARE < 0 ), t );
	let to = select( -d, normalize( from_ ), SQUARE < 0 );
	// ( never from below, of which there are no pictures )
	let g = clamp( squareOf( normalize( vec3f( to.x, max( to.y, 0.02 ), to.z ) ) ) * WAYS - 0.5, vec2f( 0 ), vec2f( WAYS - 1 ) );
	return Looking( from_, d, floor( g ), smoothstep( vec2f( 0.2 ), vec2f( 0.8 ), fract( g ) ) );

}
fn deepAt( clip: mat4x4f, at: vec3f, i: Out ) -> f32 { let c = clip * vec4f( i.middle.xyz + back( at, stands[ i.id.x ] ), 1 ); return c.z / c.w; }
fn levelOf( i: Out, pixel: f32 ) -> f32 { return clamp( log2( pixel * SIDE / ( 2 * i.middle.w ) ), 0.0, LEVELS - 1 ); }

/** One of the ways that a look along `v` sees leaves face whose mean is `m`: some of them face one way and the others all ways alike, of which it sees the more the squarer they face it. */
fn oneOf( m: vec3f, v: vec3f, lots: vec3f ) -> vec3f {

	// how many those others are: | m - b 2/3 v | = 1 - b
	let long = min( length( m ), 0.999 );
	let half = 1 - 2.0 / 3 * dot( m, v );
	let b = ( 1 - long * long ) / ( half + sqrt( max( half * half + 5.0 / 9 * ( long * long - 1 ) + 1e-6, 0.0 ) ) );
	if ( lots.x >= b ) { return normalize( m - b * 2.0 / 3 * v ); }
	let side = normalize( select( vec3f( v.z, 0, -v.x ), vec3f( 1, 0, 0 ), abs( v.y ) > 0.99 ) );
	let a = 6.2831853 * lots.y;
	return normalize( sqrt( lots.z ) * ( cos( a ) * side + sin( a ) * cross( v, side ) ) + sqrt( 1 - lots.z ) * v );

}
struct Kept { @location( 0 ) colour: vec4f, @location( 1 ) faces: vec4f, @location( 2 ) what: vec4f, @location( 3 ) id: u32, @builtin( frag_depth ) deep: f32 }      // id: no thing's triangle is seen there any more ( Things.ts )
@fragment fn fs( i: Out ) -> Kept {

	let pixel = distance( i.at, frame.eye.xyz ) / frame.lens.y * frame.size.x * frame.shown.z;
	// ( the specks are halved in width from time to time as one comes nearer: none of them is ever as wide as a pixel )
	let speck = vec2u( ( i.on * 0.5 + 0.5 ) * exp2( ceil( log2( 2 * i.middle.w / ( pixel * SPECK ) ) ) ) );
	let lots = lotsOf( vec3u( speck, i.id.x ) );
	let more = lotsOf( vec3u( speck, i.id.x ^ 0x5bd1e995u ) );
	let which = lotsOf( vec3u( speck, i.id.x ^ 0x2c1b3c6du ) );
	let l = looking( i );
	let m = into_one( min( l.cell + select( vec2f( 0 ), vec2f( 1 ), which.xy < l.part ), vec2f( WAYS - 1 ) ), l.from_, l.d, i.middle.w, i.id.y, levelOf( i, pixel ), ( 2 * which.z - 1 ) * sqrt( 3.0 ) );
	if ( lots.x >= m.there * i.there || m.there < 0.004 ) { discard; }
	let t = stands[ i.id.x ];
	let own = select( ownOf( t.at.xz ), vec3f( 1 ), balls[ i.id.y ].z < 0 );
	let v = into( normalize( frame.eye.xyz - i.at ), t );
	let n = back( oneOf( m.faces / m.there, v, more ), t );
	let rough = m.rough / m.there;
	let rains = frame.rain.y;
	return Kept( vec4f( sqrt( m.colour / m.there * own * ( 1 - 0.12 * soakOf( rains ) ) ), mix( rough, min( rough, 0.5 ), filmOf( rains ) ) ),
		vec4f( flat8( n ), 1, toldOf( m.through / m.there, 1 ) ), vec4f( 0, 0, 0, FAR_PLANT + FAR_SHINES * m.shine / m.there ), 0xfffffffe, deepAt( frame.toClip, m.at, i ) );

}
@fragment fn shade( i: Out ) -> @builtin( frag_depth ) f32 {

	let k = max( SQUARE, 0 );
	let level = levelOf( i, frame.reach[ k ].x * frame.reach[ k ].z );
	let l = looking( i );
	var at = vec4f( 0 );
	for ( var j = 0; j < 4; j ++ ) {

		let c = vec2f( f32( j & 1 ), f32( j >> 1 ) );
		let much = mix( 1 - l.part.x, l.part.x, c.x ) * mix( 1 - l.part.y, l.part.y, c.y );
		if ( much < 0.004 ) { continue; }
		let m = into_one( min( l.cell + c, vec2f( WAYS - 1 ) ), l.from_, l.d, i.middle.w, i.id.y, level, 0 );
		at += vec4f( m.at, 1 ) * much * m.there;

	}
	if ( at.w < 0.35 ) { discard; }
	return deepAt( frame.squares[ k ], at.xyz / at.w, i ) - 1e-4;

}
