// needs: common.wgsl, mist.wgsl, weather.wgsl
// Water that stands in the hollows, laid over the lit things of a frame. The flatter one looks at it, the
// less is seen of what lies under it and the more of what it mirrors: that is a picture of its own, seen by
// a camera as deep under the water as the eye stands over it. Drops that fall in send rings over it.
struct Levels { many: vec4u, at: array<vec4f, 4> }     // how many pools there are, and how high each stands

@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<uniform> under: Eye;
@group( 0 ) @binding( 2 ) var<uniform> levels: Levels;
@group( 0 ) @binding( 3 ) var depth: texture_depth_2d;
@group( 0 ) @binding( 4 ) var<storage, read_write> frame: array<vec4f>;
@group( 0 ) @binding( 5 ) var<storage, read> mirrored: array<vec4f>;

const WATER = 1.333;
/** So far off stands what the pools mirror, on the whole, metres. */
const OFF = 8.0;

/** The rings of the drops that fall on the water round a place: how much it slopes there. In each cell of a net one
 * drop after another falls, each somewhere else in it; a ring widens, flattens and is gone before the next one. */
fn ringsAt( p: vec2f, layer: u32 ) -> vec2f {

	const CELL = 0.2;      // metres
	const EVERY = 0.75;    // seconds
	let at = p / CELL + 0.37 * f32( layer );
	let mid = vec2i( floor( at ) );
	var slope = vec2f( 0 );
	for ( var y = - 1; y <= 1; y ++ ) { for ( var x = - 1; x <= 1; x ++ ) {

		let cell = mid + vec2i( x, y );
		let who = vec3u( vec2u( cell + 4096 ), 31 + layer );
		let beat = weather.time / EVERY + chances( who, 0 ).z;
		let drop = chances( vec3u( who.xy, 64 + layer * 65536 + u32( floor( beat ) + 32768 ) ), 0 );
		let age = fract( beat ) * EVERY;
		if ( drop.z >= rainAt( weather.time - age ) ) { continue; }
		let v = ( at - ( vec2f( cell ) + drop.xy ) ) * CELL;
		let far = max( length( v ), 1e-4 );
		let size = 0.6 + 0.8 * fract( drop.z * 97 );
		// (a packet of short waves: the crests a finger's breadth apart, the packet a little wider with time)
		let from_ = far - ( 0.006 + 0.26 * age );
		let wide = 0.009 + 0.014 * age;
		let steep = 0.34 * size * exp( - age / 0.21 ) * smoothstep( EVERY, 0.7 * EVERY, age );
		slope += v / far * ( steep * exp( - from_ * from_ / ( wide * wide ) ) * sin( from_ * 2 * PI / 0.017 ) );

	} }
	return slope;

}

/** What the camera under the water sees where a place shows. */
fn mirroredAt( p: vec3f ) -> vec3f {

	let size = vec2f( under.right.w, under.up.w );
	let clip = under.toClip * vec4f( p, 1 );
	let q = clamp( ( ( clip.xy / clip.w + under.jitter.xy ) * vec2f( 0.5, - 0.5 ) + 0.5 ) * size - 0.5, vec2f( 0 ), size - 1.001 );
	let i = vec2u( q );
	let f = fract( q );
	let k = i.y * u32( size.x ) + i.x;
	let w = u32( size.x );
	return mix( mix( mirrored[ k ].rgb, mirrored[ k + 1 ].rgb, f.x ), mix( mirrored[ k + w ].rgb, mirrored[ k + w + 1 ].rgb, f.x ), f.y );

}

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( depth );
	if ( any( id.xy >= size ) ) { return; }
	let ray = rayOf( eye, id.xy );
	if ( ray.y >= 0 ) { return; }
	var t = eye.at.w / max( textureLoad( depth, id.xy, 0 ), 1e-9 );
	var there = false;
	for ( var i = 0u; i < levels.many.x; i ++ ) {

		let level = levels.at[ i / 4 ][ i % 4 ];
		let to = ( level - eye.at.y ) / ray.y;
		if ( to <= 0 || to >= t || abs( waterAt( eye.at.xyz + ray * to ) - level ) > 5e-4 ) { continue; }
		t = to;
		there = true;

	}
	if ( ! there ) { return; }
	let p = eye.at.xyz + ray * t;
	let d = normalize( ray );
	let slope = ringsAt( p.xz, 0 ) + ringsAt( p.xz, 1 );
	let n = normalize( vec3f( - slope.x, 1, - slope.y ) );
	let sent = mirrors( WATER, max( dot( - d, n ), 0.02 ) );
	var r = reflect( d, n );
	r = normalize( vec3f( r.x, max( r.y, 0.02 ), r.z ) );
	let span = spanInMist( eye.at.xyz, d, length( ray ) * t );
	let k = id.y * size.x + id.x;
	frame[ k ] = vec4f( frame[ k ].rgb * ( 1 - sent ) + mirroredAt( p + r * OFF ) * ( sent * exp( - mist.thick * ( span.y - span.x ) ) ), 1 );

}
