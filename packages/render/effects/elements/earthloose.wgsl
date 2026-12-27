// needs: common.wgsl, floor.wgsl, curled.wgsl, shape.wgsl, power.wgsl, earth.wgsl, speck.wgsl
// Sand that runs out of the joints in threads, closed where they leave and ever looser as they fall, and the dust that is driven out where stones strike each other or
// the ground, and that hangs about all of it.
@group( 0 ) @binding( 4 ) var<storage, read> sets: array<Set>;
@group( 0 ) @binding( 5 ) var<storage, read_write> specks: array<Speck>;
@group( 0 ) @binding( 6 ) var<storage, read> rocks: array<Rock>;
@group( 0 ) @binding( 7 ) var<uniform> blows: vec4f;            // the way the wind goes, metres a second
@group( 0 ) @binding( 8 ) var<uniform> shares: vec4u;           // x: how many of the specks are sand; y: how many dust that a blow drives out; the rest hangs about the shape

/** How long a grain is followed, seconds. */
const LONG = 0.95;
const NONE = Speck( vec3f( 0 ), 0, vec3f( 0 ), 0, vec3f( 0 ), 0, 0, 0, 0, 0 );

/** Where a grain is that began to fall so long ago; the air holds the fine ones back and takes them along (`ends`: how fast it falls in the end, metres a second). */
fn sunk( from_: vec3f, goes: vec3f, ends: f32, long: f32 ) -> vec3f {

	let slows = ends / GRAVITY;
	let runs = slows * ( 1 - exp( - long / slows ) );
	return from_ + goes * runs + ( vec3f( blows.x, 0, blows.z ) * 0.6 - vec3f( 0, ends, 0 ) ) * ( long - runs );

}

fn sandAt( id: u32 ) -> Speck {

	let e = earths[ id % u32( now.y ) ];
	let p = powers[ e.form ];
	let f = formOf( e.form );
	let lot = chances( vec3u( id, 61, p.seed ), 0 );
	let one = againAt( f, vec2f( lot.x, 0 ), LONG, now.x );
	if ( ! one.there || e.of_ == 0 ) { return NONE; }
	let who = vec3u( id, 62 + one.turn, p.seed );
	let a = chances( who, 0 );
	let b = chances( who, 1 );
	let c = chances( who, 2 );
	// Which joint it leaves: for a few seconds it is one, the lower edge of some stone; of two the one that hangs lower.
	let joint = u32( a.x * e.pours );
	let its = chances( vec3u( joint, 63, p.seed ), 0 );
	let term = ( one.born - f.begins ) / mix( 2.2, 4.5, its.x ) + its.y;
	let two = chances( vec3u( joint, 64 + u32( term ), p.seed ), 0 );
	let first = e.from_ + min( u32( two.x * f32( e.of_ ) ), e.of_ - 1 );
	let second = e.from_ + min( u32( two.y * f32( e.of_ ) ), e.of_ - 1 );
	let s = stones[ select( first, second, stones[ second ].off.y < stones[ first ].off.y ) ];
	// it runs while its joint stands open and a little longer; some never quite stop
	let since = one.born - f.begins;
	let open = openAt( e, u32( s.nest ), p.seed, 0.045 * s.aside, since );
	let runs = max( smoothstep( 0.05, 0.4, open.much * s.feels ), max( exp( - open.ago / 0.35 ), 0.5 * step( 0.65, two.z ) ) ) * smoothstep( 0.0, 0.12, fract( term ) ) * smoothstep( 1.0, 0.8, fract( term ) );
	// a few threads side by side, some a hair and one or two broad; none runs evenly
	let thread = u32( 5 * a.z * a.z );
	let own = chances( vec3u( joint * 8 + thread, 65 + u32( term ), p.seed ), 0 );
	let clot = since * 11 + 9 * own.x;
	let clots = mix( chances( vec3u( u32( clot ), joint * 8 + thread, 66 ), 0 ).x, chances( vec3u( u32( clot ) + 1, joint * 8 + thread, 66 ), 0 ).x, smoothstep( 0.0, 1.0, fract( clot ) ) );
	if ( a.y > runs * smoothstep( 0.2, 0.9, clots + 0.3 * own.y ) ) { return NONE; }
	let copy = u32( s.owner ) >> 8;
	let home = homeOf( f, e, s, copy, one.born );
	let before = homeOf( f, e, s, copy, one.born - 0.02 );
	let moves = ( home.at - before.at ) / 0.02;
	// (down over the stone: to its lower edge)
	let falls = vec3f( 0, - 1, 0 ) + home.off * home.off.y;
	let lower = falls / max( length( falls ), 0.25 );
	let beside = cross( home.off, lower );
	let round_ = 1.7 * ( own.y - 0.5 );
	let broad = 0.0008 + 0.0045 * own.z * own.z * own.z;
	let stray = anyWay( b ) * sqrt( c.x );
	let from_ = home.at + ( lower * cos( round_ ) + beside * sin( round_ ) ) * ( 0.95 * s.wide ) - home.off * ( 0.35 * s.wide ) + stray * broad + beside * ( 0.004 * sin( since * 5 + 9 * own.x ) );
	// (sand, and with it the fine part that the air holds back: that is the veil beside a thread)
	let dusty = c.y < 0.5;
	let size = select( 7e-5 * pow( mix( 1, 40, b.z * b.z ), 0.5 ), 5e-5, dusty );
	let ends = select( 1.4 + 6e3 * size, mix( 0.25, 1.3, c.z ), dusty );
	let goes = moves * ( 0.7 * min( 1, 4 / max( length( moves ), 1e-3 ) ) ) + lower * 0.15 + anyWay( vec3f( c.z, own.x, own.y ) ) * 0.03 + anyWay( c ) * ( select( 0.045, 0.16, dusty ) * ( 0.4 + own.z ) );
	var at = sunk( from_, goes, ends, max( one.age - 0.5 * now.w, 0 ) );
	var to = sunk( from_, goes, ends, one.age + 0.5 * now.w );
	if ( dusty ) { let blown = curled( at * 4 ) * ( 0.09 * one.age * one.age / LONG ); at += blown; to += blown; }
	var there = smoothstep( LONG, 0.6 * LONG, one.age );
	if ( at.y < floorAt( at ) + 0.001 ) { there = 0; }
	let r = rocks[ e.form ];
	let tint = mix( r.fresh, r.old, 0.7 * c.x * c.x ) * mix( 0.65, 1.35, fract( c.z * 91 ) );
	return Speck( at, size, to, select( 6.0, 4.0, dusty ) * there, vec3f( 0 ), 0.3, 0.35, 0.85, id, pack4x8unorm( vec4f( min( tint, vec3f( 1 ) ), 1 ) ) );

}

/** What it is ground to is paler than it is, and greyer. */
fn dustOf( form: u32 ) -> u32 { let fresh = rocks[ form ].fresh; return pack4x8unorm( vec4f( mix( fresh, vec3f( dot( fresh, vec3f( 0.33 ) ) ), 0.45 ) * 1.2, 1 ) ); }

/** The fine dust that comes off all of it as long as it is there, hangs in the air and stays behind where it goes: what light falls through it shows. */
fn veilAt( id: u32 ) -> Speck {

	let e = earths[ id % u32( now.y ) ];
	let p = powers[ e.form ];
	let f = formOf( e.form );
	let long = 2.2;
	let lot = chances( vec3u( id, 81, p.seed ), 0 );
	let one = againAt( f, vec2f( lot.x, lot.y ), long, now.x );
	if ( ! one.there || e.of_ == 0 ) { return NONE; }
	let who = vec3u( id, 82 + one.turn, p.seed );
	let a = chances( who, 0 );
	let b = chances( who, 1 );
	let s = stones[ e.from_ + min( u32( a.x * f32( e.of_ ) ), e.of_ - 1 ) ];
	let copy = u32( s.owner ) >> 8;
	let home = homeOf( f, e, s, copy, one.born );
	let moves = ( home.at - homeOf( f, e, s, copy, one.born - 0.02 ).at ) / 0.02;
	let slows = 0.35;
	let goes = moves * min( 0.4, 1.6 / max( length( moves ), 1e-3 ) ) + ( home.off + anyWay( a.zyx ) ) * 0.12;
	var at = home.at + anyWay( b ) * ( 1.1 * s.wide ) + goes * ( slows * ( 1 - exp( - one.age / slows ) ) ) + ( vec3f( blows.x, 0, blows.z ) * 0.5 - vec3f( 0, 0.12, 0 ) ) * one.age;
	at += curled( at * 3.1 + vec3f( 0, - 0.12 * one.age, 0 ) ) * ( 0.09 * one.age ) + curled( at * 11 ) * ( 0.02 * one.age );
	let wide = 0.006 + ( 0.008 + 0.03 * b.z ) * sqrt( one.age / long );
	let there = smoothstep( 0.0, 0.15, one.age ) * ( 1 - one.age / long );
	return Speck( at, wide, at, 0.05 * e.dusty * there, vec3f( 0 ), 1, 0.6, 0.9, id, dustOf( e.form ) );

}

fn dustAt( id: u32 ) -> Speck {

	let lot = chances( vec3u( id, 71, 5 ), 0 );
	let which = min( u32( lot.x * now.z ), u32( now.z ) - 1 );
	let s = sets[ which ];
	let LASTS = 1.5;
	if ( s.size <= 0 || s.shut > LASTS ) { return NONE; }
	let a = chances( vec3u( id, 72, 5 ), 0 );
	let b = chances( vec3u( id, 73, 5 ), 0 );
	let axes = transpose( mat3x3f( s.x.xyz, s.y.xyz, s.z.xyz ) );
	let place = vec3f( s.x.w, s.y.w, s.z.w );
	let stone = stones[ which ];
	let fell = dot( s.moved, s.moved ) > 25;
	// out of the joint round it, thrown up and to the side; or, where it has fallen, out from under it over the ground
	let ring = 2 * PI * a.x;
	let along = axes * stone.along;
	let off = select( axes * stone.off, vec3f( 0, 1, 0 ), fell );
	let side = normalize( select( along, vec3f( 1, 0, 0 ), fell ) * cos( ring ) + cross( select( along, vec3f( 1, 0, 0 ), fell ), off ) * sin( ring ) );
	let fast = mix( 0.15, 1.1, a.y * a.y ) * select( 0.8, 1.3, fell ) * sqrt( s.wide / 0.08 );
	let slows = 0.14 + 0.1 * a.z;
	let age = s.shut;
	let runs = slows * ( 1 - exp( - age / slows ) );
	let goes = normalize( off * select( 0.9, 0.25, fell ) + side * select( 0.6 * ( b.x - 0.3 ), 1.0, fell ) + anyWay( b ) * 0.35 ) * fast;
	var at = place + side * ( s.wide * 0.9 ) + off * select( 0.2 * s.wide, - 0.4 * s.wide, fell ) + goes * runs + vec3f( blows.x, 0, blows.z ) * ( 0.7 * max( age - 0.1, 0 ) ) - vec3f( 0, 0.05 * age, 0 );
	at += curled( at * 5 + vec3f( 0, - 0.3 * age, 0 ) ) * ( 0.05 * sqrt( age ) ) + curled( at * 15 ) * ( 0.012 * sqrt( age ) );
	let wide = 0.0015 + 0.013 * b.z * sqrt( age );
	let there = smoothstep( 0.0, 0.05, age ) * pow( 1 - age / LASTS, 2 );
	return Speck( at, wide, at, 0.12 * there * 0.006 / ( wide + 0.003 ), vec3f( 0 ), 1, 0.5, 0.85, id, dustOf( s.owner ) );

}

@compute @workgroup_size( 64 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= arrayLength( &specks ) ) { return; }
	if ( id.x < shares.x ) { specks[ id.x ] = sandAt( id.x ); } else if ( id.x < shares.x + shares.y ) { specks[ id.x ] = dustAt( id.x ); } else { specks[ id.x ] = veilAt( id.x ); }

}
