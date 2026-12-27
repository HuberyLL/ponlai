// needs: common.wgsl, mist.wgsl, power.wgsl, blazetold.wgsl, blazepast.wgsl
// What of a blaze is as thin as a hair, drawn as ribbons that face the eye: the threads that its tongues are drawn out into (blaze.wgsl
// `strands`) and its flecks (blazeflecks.wgsl). What is thinner than a pixel is drawn as wide as one and so much the fainter.
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<storage, read> lines: array<vec4f>;       // the places on them, one line after the other, w: how hot, and 2 more for an ember; less than 0: there is nothing of it
@group( 0 ) @binding( 2 ) var<storage, read> powers: array<Power>;
@group( 0 ) @binding( 4 ) var<storage, read> owners: array<Tongue>;     // whose they are
@group( 0 ) @binding( 5 ) var<storage, read> burnings: array<Burning>;
@group( 0 ) @binding( 12 ) var<storage, read> around: array<f32>;       // how much brighter than by night it is drawn (blazearound.wgsl)

/** Places to a line, and lines to an owner; whether they are flecks. */
override PLACES = 24u;
override EACH = 4u;
override FLIES = false;
/** The least half width that is drawn, pixels; and how far out it is drawn, over its half width. */
const LEAST = 0.62;
const EDGE = 1.7;

struct Corner { @builtin( position ) clip: vec4f, @location( 0 ) sends: vec3f, @location( 1 ) across: f32 }

/** One stretch of a line, from place to place. */
@vertex fn vs( @builtin( vertex_index ) v: u32, @builtin( instance_index ) stretch: u32 ) -> Corner {

	var out: Corner;
	out.clip = vec4f( 0, 0, 2, 1 );
	let line_ = stretch / ( PLACES - 1 );
	let from_ = stretch % ( PLACES - 1 );
	let first = line_ * PLACES;
	if ( lines[ first + from_ ].w < 0 || lines[ first + from_ + 1 ].w < 0 ) { return out; }
	let k = from_ + v / 2;
	let own = lines[ first + k ];
	var a = lines[ first + max( k, 1 ) - 1 ];
	var b = lines[ first + min( k + 1, PLACES - 1 ) ];
	if ( a.w < 0 ) { a = own; }
	if ( b.w < 0 ) { b = own; }
	let here = eye.toClip * vec4f( own.xyz, 1 );
	let before = eye.toClip * vec4f( a.xyz, 1 );
	let after = eye.toClip * vec4f( b.xyz, 1 );
	if ( min( here.w, min( before.w, after.w ) ) < 0.12 ) { return out; }
	let half = vec2f( eye.right.w, eye.up.w ) * 0.5;
	let along = ( after.xy / after.w - before.xy / before.w ) * half;
	let long = length( along );
	let u = select( vec2f( 0, 1 ), along / max( long, 1e-6 ), long > 1e-3 );
	let s = owners[ line_ / EACH ];
	let e = powers[ s.power ];
	let its = burnings[ s.which ];
	let lot = chances( vec3u( s.own * EACH + line_ % EACH, 95 + s.flow, e.seed ), 0 );
	let few = lot.x * lot.x * lot.x;
	let pixels = half.y / length( eye.up.xyz ) / here.w;       // to a metre there
	let ember = own.w >= 2;
	let heat = own.w - select( 0.0, 2.0, ember );
	let wide = select( e.fine * mix( 0.35, 1.0, lot.y ), select( mix( 0.2e-3, 0.9e-3, few ), mix( 1e-3, 4e-3, few ), ember ) * its.size, FLIES ) * pixels;
	let drawn = max( wide, LEAST );
	let side = f32( v & 1 ) * 2 - 1;
	let place = here.xy / here.w * half + vec2f( - u.y, u.x ) * ( side * EDGE * drawn );
	out.clip = vec4f( ( place / half + eye.jitter.xy ) * here.w, here.zw );
	let way = own.xyz - eye.at.xyz;
	let far = length( way );
	let span = spanSeen( eye, way / far, far );
	// (a few are bright and many faint)
	let much = select( its.strands * ( 0.1 + 3 * few * few ), its.glow * ( 0.4 + 0.6 * lot.y ), FLIES );
	// (a fleck is no part of the flame: it glows less, and more red)
	out.sends = mix( e.cool, e.hot, select( heat, heat * heat, FLIES ) ) * ( its.bright * around[ 0 ] * much * shinesAt( heat ) * wide / drawn * exp( - mist.thick * ( span.y - span.x ) ) );
	out.across = side * EDGE;
	return out;

}

@fragment fn fs( i: Corner ) -> @location( 0 ) vec4f { return vec4f( i.sends * ( exp( - 2 * i.across * i.across ) * pastAll( i.clip, 0 ) ), 0 ); }
