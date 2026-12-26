// needs: frame.wgsl, ways.wgsl
// A tree far away, from the pictures that were taken of it. Each pixel looks into one of the four taken from nearest to where the
// eye is, the likelier the nearer, and finds in it what its own look would have met; so many pictures gathered are one that turns
// with the eye. On the way in from afar it gives its place to the tree itself, pixel by pixel.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var<storage, read> trees: array<vec4f>;
@group( 0 ) @binding( 2 ) var<uniform> balls: array<vec4f, 32>;
@group( 0 ) @binding( 3 ) var<storage, read> seen: array<u32>;
@group( 0 ) @binding( 4 ) var colours: texture_2d_array<f32>;
@group( 0 ) @binding( 5 ) var faces: texture_2d_array<f32>;
@group( 0 ) @binding( 6 ) var smoothly: sampler;
override SQUARE = -1;       // which of the sun's squares it is drawn for; -1: for the eye
override ALL = false;       // no tree is drawn whole there
override PICTURED = 104.0;  // Things.ts: how far a tree is drawn whole, and from which part of that on it has its picture as well
override NEAREST = 34.0;
override FARTHEST = 300.0;
override BEGINS = 0.78;
override SIDE = 112.0;      // a picture's side, pixels, and how many times it has been halved
override LEVELS = 5.0;

struct Out { @builtin( position ) clip: vec4f, @location( 0 ) at: vec3f, @location( 1 ) @interpolate( flat, either ) middle: vec4f, @location( 2 ) @interpolate( flat, either ) turn: vec2f, @location( 3 ) @interpolate( flat, either ) sheet: u32,
	@location( 4 ) @interpolate( flat, either ) own: vec2f }        // middle.w: how far it reaches; own: a lot, and how much of it is there
@vertex fn vs( @builtin( vertex_index ) vertex: u32, @builtin( instance_index ) instance: u32 ) -> Out {

	let id = seen[ instance ];
	let t = trees[ id * 2 ];
	let more = trees[ id * 2 + 1 ];
	let ball = balls[ u32( more.x ) ];
	let r = ball.y * t.w;
	let middle = t.xyz + vec3f( 0, ball.x * t.w, 0 );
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
	o.middle = vec4f( middle, r );
	o.turn = vec2f( cos( more.y ), sin( more.y ) );
	o.sheet = u32( more.x );
	let reach = clamp( more.z * frame.lens.y / PICTURED, NEAREST, FARTHEST );
	o.own = vec2f( more.w, select( clamp( ( distance( t.xyz, frame.eye.xyz ) / reach - BEGINS ) / ( 1 - BEGINS ), 0.0, 1.0 ), 1.0, ALL ) );
	return o;

}

/** into the tree's own turn, and back */
fn into( v: vec3f, cs: vec2f ) -> vec3f { return vec3f( v.x * cs.x + v.z * cs.y, v.y, -v.x * cs.y + v.z * cs.x ); }
fn back( v: vec3f, cs: vec2f ) -> vec3f { return vec3f( v.x * cs.x - v.z * cs.y, v.y, v.x * cs.y + v.z * cs.x ); }

struct Met { colour: vec4f, faces: vec4f, deep: f32 }
/** What a look from the eye, or along the sun, meets of the tree; its colour's fourth number is 0 where that is nothing. */
fn met( i: Out ) -> Met {

	let turn = select( 0.0, frame.lens.z, SQUARE < 0 );
	let lots = vec2f( woven( i.clip.xy, turn ), woven( i.clip.yx + 31, turn ) );
	let r = i.middle.w;
	let way = select( -frame.sun.xyz, normalize( i.at - frame.eye.xyz ), SQUARE < 0 );
	let from_ = into( select( i.at, frame.eye.xyz, SQUARE < 0 ) - i.middle.xyz, i.turn );
	let d = into( way, i.turn );
	let to = select( -d, normalize( from_ ), SQUARE < 0 );
	// ( never from below, of which there are no pictures )
	let g = clamp( squareOf( normalize( vec3f( to.x, max( to.y, 0.02 ), to.z ) ) ) * WAYS - 0.5, vec2f( 0 ), vec2f( WAYS - 1 ) );
	let cell = min( floor( g ) + select( vec2f( 0 ), vec2f( 1 ), lots < smoothstep( vec2f( 0.3 ), vec2f( 0.7 ), fract( g ) ) ), vec2f( WAYS - 1 ) );
	let w = wayFrom( cell );
	let across = acrossOf( w );
	let up = cross( w, across );
	let fall = min( dot( d, w ), -0.2 );
	let pixel = select( frame.reach[ max( SQUARE, 0 ) ].x * frame.reach[ max( SQUARE, 0 ) ].z, distance( i.at, frame.eye.xyz ) / frame.lens.y * frame.size.x * frame.shown.z, SQUARE < 0 );
	let level = clamp( log2( pixel * SIDE / ( 2 * r ) ), 0.0, LEVELS - 1 );
	// where the look goes through the picture; then where it goes through what stands out of it there
	var out = 0.0;
	var p = vec3f( 0 );
	var uv = vec2f( 0 );
	for ( var k = 0; k < 3; k ++ ) {

		p = from_ + d * ( ( out * r - dot( from_, w ) ) / fall );
		let e = vec2f( dot( p, across ), -dot( p, up ) ) / r;
		if ( k == 2 && any( abs( e ) > vec2f( 0.985 ) ) ) { return Met( vec4f( 0 ), vec4f( 0 ), 0 ); }
		uv = ( cell + clamp( e, vec2f( -0.985 ), vec2f( 0.985 ) ) * 0.5 + 0.5 ) / WAYS;
		if ( k < 2 ) { out = textureSampleLevel( faces, smoothly, uv, i.sheet, level ).w * 2 - 1; }

	}
	var o: Met;
	o.colour = textureSampleLevel( colours, smoothly, uv, i.sheet, level );
	o.faces = textureSampleLevel( faces, smoothly, uv, i.sheet, level );
	if ( i.own.y < 1 && fract( lots.x + 0.618 + lots.y * 0.37 ) >= i.own.y ) { o.colour.a = 0; }
	let at = vec4f( i.middle.xyz + back( p, i.turn ), 1 );
	if ( SQUARE >= 0 ) { o.deep = ( frame.squares[ max( SQUARE, 0 ) ] * at ).z - 1e-4; } else { let c = frame.toClip * at; o.deep = c.z / c.w; }
	return o;

}
struct Kept { @location( 0 ) colour: vec4f, @location( 1 ) faces: vec4f, @builtin( frag_depth ) deep: f32 }
@fragment fn fs( i: Out ) -> Kept {

	let m = met( i );
	if ( m.colour.a < mix( 0.18, 0.62, woven( i.clip.xy + 17, frame.lens.z ) ) ) { discard; }
	let f = m.faces;
	let n = round8( f.xy * 2 - 1 );
	let own = 0.82 + 0.36 * i.own.x;
	// ( what lies deep in the crown sees little of the sky )
	return Kept( vec4f( m.colour.rgb * sqrt( own ), 0.7 ), vec4f( flat8( back( n, i.turn ) ), mix( 0.35, 1.0, smoothstep( 0.35, 0.8, f.w ) ), toldOf( f.z, 0.6 ) ), m.deep );

}
@fragment fn shade( i: Out ) -> @builtin( frag_depth ) f32 {

	let m = met( i );
	if ( m.colour.a < 0.35 ) { discard; }
	return m.deep;

}
