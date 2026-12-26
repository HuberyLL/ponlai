// needs: frame.wgsl, ways.wgsl
// A tree far away: the picture that was taken of it from about where the eye is, stood up there and lit like the tree itself.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var<storage, read> trees: array<vec4f>;
@group( 0 ) @binding( 2 ) var<uniform> balls: array<vec4f, 32>;
@group( 0 ) @binding( 3 ) var<storage, read> seen: array<u32>;
@group( 0 ) @binding( 4 ) var colours: texture_2d_array<f32>;
@group( 0 ) @binding( 5 ) var faces: texture_2d_array<f32>;
@group( 0 ) @binding( 6 ) var smoothly: sampler;
override SQUARE = -1;       // which of the sun's squares it is drawn for; -1: for the eye

struct Out { @builtin( position ) clip: vec4f, @location( 0 ) uv: vec2f, @location( 1 ) @interpolate( flat, either ) sheet: u32, @location( 2 ) @interpolate( flat, either ) turn: vec2f, @location( 3 ) @interpolate( flat, either ) own: f32,
	@location( 4 ) at: vec3f, @location( 5 ) @interpolate( flat, either ) out: vec3f }
@vertex fn vs( @builtin( vertex_index ) vertex: u32, @builtin( instance_index ) instance: u32 ) -> Out {

	let id = seen[ instance ];
	let t = trees[ id * 2 ];
	let more = trees[ id * 2 + 1 ];
	let ball = balls[ u32( more.x ) ];
	let cs = vec2f( cos( more.y ), sin( more.y ) );
	let middle = t.xyz + vec3f( 0, ball.x * t.w, 0 );
	let to = select( frame.sun.xyz, normalize( frame.eye.xyz - middle ), SQUARE < 0 );
	// ( as the tree itself is turned; and never from below, of which there are no pictures )
	let own = normalize( vec3f( to.x * cs.x + to.z * cs.y, max( to.y, 0.02 ), -to.x * cs.y + to.z * cs.x ) );
	let cell = clamp( floor( squareOf( own ) * WAYS ), vec2f( 0 ), vec2f( WAYS - 1 ) );
	let way = wayFrom( cell );
	let across = acrossOf( way );
	let up = cross( way, across );
	let e = array<vec2f, 6>( vec2f( -1, -1 ), vec2f( 1, -1 ), vec2f( 1, 1 ), vec2f( -1, -1 ), vec2f( 1, 1 ), vec2f( -1, 1 ) )[ vertex ];
	let p = ( across * e.x + up * e.y ) * ball.y * t.w;
	let place = middle + vec3f( p.x * cs.x - p.z * cs.y, p.y, p.x * cs.y + p.z * cs.x );
	var o: Out;
	if ( SQUARE < 0 ) { o.clip = frame.toClip * vec4f( place, 1 ); } else { o.clip = frame.squares[ max( SQUARE, 0 ) ] * vec4f( place, 1 ); }
	o.uv = ( cell + clamp( vec2f( e.x, -e.y ), vec2f( -0.985 ), vec2f( 0.985 ) ) * 0.5 + 0.5 ) / WAYS;
	o.sheet = u32( more.x );
	o.turn = cs;
	o.own = more.w;
	o.at = place;
	o.out = vec3f( way.x * cs.x - way.z * cs.y, way.y, way.x * cs.y + way.z * cs.x ) * ball.y * t.w;
	return o;

}

/** what stands out of a picture hides and shades as the tree itself would */
fn deepOf( i: Out, out: f32 ) -> f32 {

	let at = vec4f( i.at + i.out * ( out * 2 - 1 ), 1 );
	if ( SQUARE >= 0 ) { return ( frame.squares[ max( SQUARE, 0 ) ] * at ).z - 1e-4; }
	let c = frame.toClip * at;
	return c.z / c.w;

}
struct Kept { @location( 0 ) colour: vec4f, @location( 1 ) faces: vec4f, @builtin( frag_depth ) deep: f32 }
@fragment fn fs( i: Out ) -> Kept {

	let c = textureSample( colours, smoothly, i.uv, i.sheet );
	let f = textureSample( faces, smoothly, i.uv, i.sheet );
	if ( c.a < mix( 0.18, 0.62, woven( i.clip.xy, frame.lens.z ) ) ) { discard; }
	let n = round8( f.xy * 2 - 1 );
	let own = 0.82 + 0.36 * i.own;
	// ( what lies deep in the crown sees little of the sky )
	return Kept( vec4f( c.rgb * sqrt( own ), 0.7 ), vec4f( flat8( vec3f( n.x * i.turn.x - n.z * i.turn.y, n.y, n.x * i.turn.y + n.z * i.turn.x ) ), mix( 0.35, 1.0, smoothstep( 0.35, 0.8, f.w ) ), toldOf( f.z, 0.6 ) ), deepOf( i, f.w ) );

}
@fragment fn shade( i: Out ) -> @builtin( frag_depth ) f32 {

	let c = textureSample( colours, smoothly, i.uv, i.sheet );
	if ( c.a < 0.35 ) { discard; }
	return deepOf( i, textureSample( faces, smoothly, i.uv, i.sheet ).w );

}
