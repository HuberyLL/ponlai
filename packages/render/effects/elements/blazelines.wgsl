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
/** Steps from place to place: near by, more than one, or they would have corners. */
override STEPS = 1u;
/** The least half width that is drawn, pixels; and how far out it is drawn, over its half width. */
const LEAST = 0.62;
const EDGE = 1.7;

struct Corner { @builtin( position ) clip: vec4f, @location( 0 ) sends: vec3f, @location( 1 ) across: f32 }

/** A place on the way from one to the next, and one that is not there: as far on as the last step went. */
fn onWay( first: u32, from_: u32, t: f32 ) -> vec3f {

	let b = lines[ first + from_ ].xyz;
	let c = lines[ first + from_ + 1 ].xyz;
	let before = lines[ first + max( from_, 1 ) - 1 ];
	let after = lines[ first + min( from_ + 2, PLACES - 1 ) ];
	return smoothWay( select( before.xyz, 2 * b - c, from_ == 0 || before.w < 0 ), b, c, select( after.xyz, 2 * c - b, from_ + 2 >= PLACES || after.w < 0 ), t );

}

/** One stretch of a line, from place to place. */
@vertex fn vs( @builtin( vertex_index ) v: u32, @builtin( instance_index ) stretch: u32 ) -> Corner {

	var out: Corner;
	out.clip = vec4f( 0, 0, 2, 1 );
	let line_ = stretch / ( PLACES - 1 );
	let from_ = stretch % ( PLACES - 1 );
	let first = line_ * PLACES;
	if ( lines[ first + from_ ].w < 0 || lines[ first + from_ + 1 ].w < 0 ) { return out; }
	let k = from_ + v / 2;
	var own = lines[ first + min( k, PLACES - 1 ) ];
	var a = lines[ first + clamp( k, 1, PLACES ) - 1 ];
	var b = lines[ first + min( k + 1, PLACES - 1 ) ];
	if ( a.w < 0 ) { a = own; }
	if ( b.w < 0 ) { b = own; }
	if ( STEPS > 1 ) {

		let t = f32( v / 2 ) / f32( STEPS );
		own = vec4f( onWay( first, from_, t ), mix( lines[ first + from_ ].w, lines[ first + from_ + 1 ].w, t ) );
		a = vec4f( onWay( first, from_, t - 0.1 ), 0 );
		b = vec4f( onWay( first, from_, t + 0.1 ), 0 );

	}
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
	// (one that is drawn out much farther than its tongue is long has been torn)
	let usual = drawnFar( its.combed ) * e.long * ( e.runs + 0.5 * e.rises * e.lives ) / f32( PLACES - 1 );
	let torn = select( smoothstep( 5.0, 2.5, distance( lines[ first + from_ ].xyz, lines[ first + from_ + 1 ].xyz ) / usual ), 1.0, FLIES || its.combed <= 0 );
	// (a few are bright and many faint)
	let much = select( its.strands * ( 0.1 + 3 * few * few ), its.glow * ( 0.4 + 0.6 * lot.y ), FLIES );
	// (a fleck is no part of the flame: it glows less, and more red)
	out.sends = mix( e.cool, e.hot, select( heat, heat * heat, FLIES ) ) * ( its.bright * around[ 0 ] * much * torn * shinesAt( heat ) * wide / drawn * exp( - mist.thick * ( span.y - span.x ) ) );
	out.across = side * EDGE;
	return out;

}

@fragment fn fs( i: Corner ) -> @location( 0 ) vec4f { return vec4f( i.sends * ( exp( - 2 * i.across * i.across ) * pastAll( i.clip, 0 ) ), 0 ); }
