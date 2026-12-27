// needs: common.wgsl, volume.wgsl, mist.wgsl
// Arcs as the eye sees them. Each piece is the light of a straight line, summed up along it: the pieces of an arc end where
// the next begin, so that their sum has no knots, however short they are and however the arc turns. What is thinner than a
// pixel is drawn as wide as one and fainter, but not by all of that: an eye that is dazzled sees a thin arc from afar as
// it does from near by, and a shape has to be told by its hairs.
struct Knot { at: vec3f, light: u32 }
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<storage, read> points: array<Knot>;
@group( 0 ) @binding( 2 ) var<storage, read> cores: array<vec4u>;
@group( 0 ) @binding( 3 ) var<storage, read> work: array<vec4u>;

const POINTS = 9u;
const PIECES = 8u;
const BLOCK = 16u;
const KEPT = 64.0;
/** The least half width that is drawn, pixels; and how far out, over that. */
const LEAST = 0.45;
/** How much fainter what is thinner than that becomes: 1 by as much as it is, 0 not at all. */
const FAR = 0.7;
const EDGE = 2.6;

struct Corner { @builtin( position ) clip: vec4f, @location( 0 ) at: vec2f, @location( 1 ) sends: vec3f, @location( 2 ) @interpolate( flat ) shape: vec4f }

struct Shown { at: vec2f, clip: vec4f }
/** Where a place is in the picture, pixels. */
fn shownAt( p: vec3f, half: vec2f ) -> Shown {

	let c = eye.toClip * vec4f( p, 1 );
	return Shown( c.xy / max( c.w, 0.05 ) * half, c );

}

/** What the mist leaves of the light of a place. */
fn leftOf( p: vec3f ) -> f32 {

	let way = p - eye.at.xyz;
	let far = length( way );
	let span = spanSeen( eye, way / far, far );
	return exp( - mist.thick * ( span.y - span.x ) );

}

/** A corner of the box round a line from `a` to `b`, `round` pixels wider than that on all sides. */
fn cornerOf( v: u32, a: Shown, b: Shown, round: f32, half: vec2f ) -> Corner {

	let way = b.at - a.at;
	let long = length( way );
	let u = select( vec2f( 1, 0 ), way / max( long, 1e-6 ), long > 1e-4 );
	let far = ( v & 1 ) == 1;
	let at = vec2f( select( - round, long + round, far ), select( - round, round, v >= 2 ) );
	let place = a.at + u * at.x + vec2f( - u.y, u.x ) * at.y;
	let end = select( a.clip, b.clip, far );
	return Corner( vec4f( ( place / half + eye.jitter.xy ) * end.w, end.zw ), at, vec3f( 0 ), vec4f( long, 0, 0, 0 ) );

}

@vertex fn core( @builtin( vertex_index ) v: u32, @builtin( instance_index ) i: u32 ) -> Corner {

	let slot = i / PIECES;
	let k = i % PIECES;
	let p = points[ slot * POINTS + k ];
	let q = points[ slot * POINTS + k + 1 ];
	var out: Corner;
	out.clip = vec4f( 0, 0, 2, 1 );
	if ( p.light == 0 && q.light == 0 ) { return out; }
	let half = vec2f( eye.right.w, eye.up.w ) * 0.5;
	let a = shownAt( p.at, half );
	let b = shownAt( q.at, half );
	if ( min( a.clip.w, b.clip.w ) < 0.08 ) { return out; }
	let pixels = half.y / length( eye.up.xyz ) / ( 0.5 * ( a.clip.w + b.clip.w ) );      // to a metre there
	let own = mix( bitcast<f32>( cores[ slot ].x ), bitcast<f32>( cores[ slot ].y ), ( f32( k ) + 0.5 ) / f32( PIECES ) ) * pixels;
	let wide = max( own, LEAST );
	out = cornerOf( v, a, b, EDGE * wide, half );
	out.sends = opened( select( p.light, q.light, ( v & 1 ) == 1 ) ) * ( pow( own / wide, FAR ) / KEPT * leftOf( p.at ) );
	out.shape.y = 1 / wide;
	return out;

}

/** How much of a bell lies before `x`. */
fn before( x: f32 ) -> f32 { return 1 / ( 1 + exp( - 1.7 * clamp( x, - 9, 9 ) ) ); }

@fragment fn coreLight( i: Corner ) -> @location( 0 ) vec4f {

	let q = i.at * i.shape.y;
	return vec4f( i.sends * ( exp( - 0.5 * q.y * q.y ) * ( before( q.x ) - before( q.x - i.shape.x * i.shape.y ) ) ), 0 );

}

/** The thin coat of air that shines round an arc which carries much, half how wide it is where it is brightest, metres, and how far out it is drawn, over that. It is too soft to show the smallest kinks: half as many pieces tell it. */
const COAT = 0.003;
const ROUND = 9.0;
const COATED = 4u;
@vertex fn coat( @builtin( vertex_index ) v: u32, @builtin( instance_index ) i: u32 ) -> Corner {

	var out: Corner;
	out.clip = vec4f( 0, 0, 2, 1 );
	let slot = i / COATED;
	let c = cores[ slot ];
	if ( c.z == 0 ) { return out; }
	let p = points[ slot * POINTS + 2 * ( i % COATED ) ];
	let q = points[ slot * POINTS + 2 * ( i % COATED ) + 2 ];
	let half = vec2f( eye.right.w, eye.up.w ) * 0.5;
	let a = shownAt( p.at, half );
	let b = shownAt( q.at, half );
	if ( min( a.clip.w, b.clip.w ) < 0.08 ) { return out; }
	let pixels = half.y / length( eye.up.xyz ) / ( 0.5 * ( a.clip.w + b.clip.w ) );
	let soft = max( COAT * pixels, 0.8 );
	out = cornerOf( v, a, b, ROUND * soft, half );
	// (as much light in all, however wide it is drawn)
	out.sends = opened( c.z ) * ( 0.5 * ( bitcast<f32>( c.x ) + bitcast<f32>( c.y ) ) * pixels / soft / KEPT * leftOf( p.at ) );
	out.shape.y = 1 / soft;
	return out;

}

@fragment fn coatLight( i: Corner ) -> @location( 0 ) vec4f {

	// (light that falls off with the square of how far it is, from every bit of the line: that sum is known)
	let q = i.at * i.shape.y;
	let long = i.shape.x * i.shape.y;
	let h = 1 + q.y * q.y;
	let sum = ( q.x / sqrt( q.x * q.x + h ) - ( q.x - long ) / sqrt( ( q.x - long ) * ( q.x - long ) + h ) ) / ( 2 * h );
	let off = length( vec2f( max( max( - q.x, q.x - long ), 0 ), q.y ) ) / ROUND;
	let ends = max( 1 - off * off, 0 );
	return vec4f( i.sends * ( sum * ends * ends ), 0 );

}

/** What is left of the hot air between the way a stroke takes and the one it took before: a silk that hangs from both. */
struct Fold { @builtin( position ) clip: vec4f, @location( 0 ) sends: vec3f }
@vertex fn silk( @builtin( vertex_index ) v: u32, @builtin( instance_index ) slot: u32 ) -> Fold {

	var out = Fold( vec4f( 0, 0, 2, 1 ), vec3f( 0 ) );
	let block = work[ slot / BLOCK ];
	let own = cores[ slot ].w;
	if ( block.z == 0 || own == 0 ) { return out; }
	let older = block.z * BLOCK + slot % BLOCK;
	let k = v / 2;
	let of_ = select( slot, older, ( v & 1 ) == 1 );
	let p = points[ of_ * POINTS + k ].at;
	let other = points[ select( older, slot, ( v & 1 ) == 1 ) * POINTS + k ].at;
	// (as much of it as there was, however far it is drawn out; and seen along itself it is brighter)
	let far = distance( p, other );
	let along = points[ slot * POINTS + min( k + 1, PIECES ) ].at - points[ slot * POINTS + max( k, 1 ) - 1 ].at;
	let across = cross( along, other - p );
	let faces = abs( dot( across, normalize( p - eye.at.xyz ) ) ) / max( length( across ), 1e-9 );
	// (as much of it as the arc was wide there: from knot to knot that goes on without a step, and so does the silk)
	let own_ = cores[ of_ ];
	let much = 1e3 * mix( bitcast<f32>( own_.x ), bitcast<f32>( own_.y ), f32( k ) / f32( PIECES ) );
	let c = eye.toClip * vec4f( p, 1 );
	out.clip = vec4f( c.xy + eye.jitter.xy * c.w, c.zw );
	out.sends = opened( own_.w ) / KEPT * ( leftOf( p ) * much * pow( 0.02 / ( 0.02 + far ), 1.5 ) / max( faces, 0.25 ) );
	return out;

}

@fragment fn silkLight( i: Fold ) -> @location( 0 ) vec4f { return vec4f( i.sends, 0 ); }
