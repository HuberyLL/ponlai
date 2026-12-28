// needs: common.wgsl, floor.wgsl, curled.wgsl, shape.wgsl, power.wgsl, earth.wgsl, speck.wgsl
// Sand that pours off the stones as they come and fall, and runs out of the joints that stand open in threads, closed where they
// leave and ever looser as they fall; and the dust that is driven out where stones strike each other or the ground or break out
// of it, and that hangs about all of it.
@group( 0 ) @binding( 4 ) var<storage, read> sets: array<Set>;
@group( 0 ) @binding( 5 ) var<storage, read_write> specks: array<Speck>;
@group( 0 ) @binding( 6 ) var<storage, read> rocks: array<Rock>;
@group( 0 ) @binding( 7 ) var<uniform> blows: vec4f;            // the way the wind goes, metres a second
@group( 0 ) @binding( 8 ) var<storage, read> around: array<f32>;   // for each: how much of its own light is seen where it stands (eartharound.wgsl)

/** Each kind of grain counts on from here, so that no two of an earth have the same chances. */
const DRIVEN = 24576u;
const HANGING = 36864u;

/** How long a grain is followed, seconds. */
const LONG = 0.95;
const NONE = Speck( vec3f( 0 ), 0, vec3f( 0 ), 0, vec3f( 0 ), 0, 0, 0, 0, 0 );

/** Where a grain is that began to fall so long ago; the air holds the fine ones back and takes them along (`ends`: how fast it falls in the end, metres a second). */
fn sunk( from_: vec3f, goes: vec3f, ends: f32, long: f32 ) -> vec3f {

	let slows = ends / GRAVITY;
	let runs = slows * ( 1 - exp( - long / slows ) );
	return from_ + goes * runs + ( vec3f( blows.x, 0, blows.z ) * 0.6 - vec3f( 0, ends, 0 ) ) * ( long - runs );

}

fn sandAt( i: u32, id: u32 ) -> Speck {

	let e = earths[ i ];
	let p = powers[ e.form ];
	let f = formOf( e.form );
	let lot = chances( vec3u( id, 61, p.seed ), 0 );
	let one = againAt( f, vec2f( lot.x, 0 ), LONG, now.x );
	if ( ! one.there || e.of_ == 0 || e.pours == 0 ) { return NONE; }
	let who = vec3u( id, 62 + one.turn, p.seed );
	let a = chances( who, 0 );
	let b = chances( who, 1 );
	let c = chances( who, 2 );
	let since = one.born - f.begins;
	let stray = anyWay( b ) * sqrt( c.x );
	// (sand, and with it the fine part that the air holds back: that is the mist a thread turns into)
	let dusty = c.y < 0.7;
	let size = select( 7e-5 * pow( mix( 1, 40, b.z * b.z ), 0.5 ), 5e-5, dusty );
	let ends = select( 1.4 + 6e3 * size, mix( 0.25, 1.3, c.z ), dusty );
	var from_: vec3f;
	var goes: vec3f;
	var cover = select( 2.5, 3.0, dusty );
	if ( id % 3 == 0 ) {

		// What pours off all stones as they come up, and as they fall.
		let which = stoneOf( e, a.x );
		let s = toldOf( e, which );
		let comes = comingOf( which, s, e, p, f, copyOf( e, which ) );
		let left = dueAt( f, true, s.goes ).x;
		let sheds = ( since > comes.leaves && since < comes.shuts + 0.1 ) || ( since > left - 0.05 && since < left + 0.5 );
		if ( ! sheds ) { return NONE; }
		let there = stoneAt( i, which, one.born );
		if ( there.size <= 0 ) { return NONE; }
		from_ = vec3f( there.x.w, there.y.w, there.z.w ) + stray * s.wide;
		goes = anyWay( c ) * 0.2;
		cover *= 0.7 * min( 1, f32( e.of_ ) / 60 );

	} else {

		// Which joint it leaves: for a few seconds it is one, the lower edge of some stone; of two the one that hangs lower.
		let joint = u32( a.x * e.pours );
		let its = chances( vec3u( joint, 63, p.seed ), 0 );
		let term = since / mix( 1.6, 3.5, its.x ) + its.y;
		let two = chances( vec3u( joint, 64 + u32( term ), p.seed ), 0 );
		let first = stoneOf( e, two.x );
		let second = stoneOf( e, two.y );
		let which = select( first, second, toldOf( e, second ).off.y < toldOf( e, first ).off.y );
		let s = toldOf( e, which );
		// it runs while its joint stands open and a little longer, and now and then of itself
		let open = openAt( e, u32( s.nest ), p.seed, 0.12 * s.aside, since );
		let runs = max( smoothstep( 0.05, 0.4, open.much * s.feels ), max( exp( - open.ago / 0.4 ), 0.8 * step( 0.6, two.z ) * smoothstep( 0.0, 0.1, fract( term ) ) * smoothstep( 0.5, 0.35, fract( term ) ) ) );
		// two or three threads side by side, some a hair and one broad; none runs evenly: it stops, and a clot lets go
		let thread = u32( 3 * a.z * a.z );
		let own = chances( vec3u( joint * 8 + thread, 65 + u32( term ), p.seed ), 0 );
		let clot = since * 7 + 9 * own.x;
		let clots = mix( chances( vec3u( u32( clot ), joint * 8 + thread, 66 ), 0 ).x, chances( vec3u( u32( clot ) + 1, joint * 8 + thread, 66 ), 0 ).x, smoothstep( 0.0, 1.0, fract( clot ) ) );
		if ( a.y > runs * smoothstep( 0.42, 0.75, clots ) ) { return NONE; }
		let copy = copyOf( e, which );
		let home = homeOf( f, e, s, copy, one.born );
		let before = homeOf( f, e, s, copy, one.born - 0.02 );
		let moves = ( home.at - before.at ) / 0.02;
		// (down over the stone: to its lower edge)
		let falls = vec3f( 0, - 1, 0 ) + home.off * home.off.y;
		let lower = falls / max( length( falls ), 0.25 );
		let beside = cross( home.off, lower );
		let round_ = 1.7 * ( own.y - 0.5 );
		let sways = vec3f( sin( since * 7 + 9 * own.x ), 0, cos( since * 5 + 9 * own.y ) );
		from_ = home.at + ( lower * cos( round_ ) + beside * sin( round_ ) ) * ( 0.95 * s.wide ) - home.off * ( 0.35 * s.wide ) + stray * ( 0.0015 + 0.006 * own.z * own.z );
		goes = moves * ( 0.3 * min( 1, 4 / max( length( moves ), 1e-3 ) ) ) + lower * 0.15 + sways * 0.05 + anyWay( c ) * ( select( 0.12, 0.35, dusty ) * ( 0.4 + own.z ) * b.y );

	}
	var at = sunk( from_, goes, ends, max( one.age - 0.5 * now.w, 0 ) );
	var to = sunk( from_, goes, ends, one.age + 0.5 * now.w );
	let blown = ( curled( at * 4 + vec3f( 0, since, 0 ) ) + vec3f( blows.x, 0, blows.z ) ) * ( select( 0.06, 0.18, dusty ) * one.age * one.age / LONG );
	at += blown;
	to += blown;
	// (what held together as it left is a mist farther down)
	var there = smoothstep( LONG, 0.3 * LONG, one.age ) * mix( 1.0, 0.25, smoothstep( 0.05, 0.35, one.age ) );
	if ( at.y < floorAt( at ) + 0.001 ) { there = 0; }
	let r = rocks[ i ];
	let tint = mix( r.fresh, r.old, 0.7 * c.x * c.x ) * mix( 0.65, 1.35, fract( c.z * 91 ) );
	// (the light in the joint falls on it as it leaves)
	let lit = select( r.heat * ( 0.8 * r.veiled * around[ i ] * exp( - one.age / 0.12 ) ), vec3f( 0 ), id % 3 == 0 );
	return Speck( at, size, to, cover * there, lit, 0.3, 0.35, 0.85, id, pack4x8unorm( vec4f( min( tint, vec3f( 1 ) ), 1 ) ) );

}

/** What it is ground to is paler than it is, and greyer. */
fn dustOf( i: u32 ) -> u32 { let fresh = rocks[ i ].fresh; return pack4x8unorm( vec4f( mix( fresh, vec3f( dot( fresh, vec3f( 0.33 ) ) ), 0.45 ) * 1.2, 1 ) ); }

/** The fine dust that comes off all of it as long as it is there, hangs in the air and stays behind where it goes: what light falls through it shows. */
fn veilAt( i: u32, id: u32 ) -> Speck {

	let e = earths[ i ];
	let p = powers[ e.form ];
	let f = formOf( e.form );
	let long = 2.2;
	let lot = chances( vec3u( id, 81, p.seed ), 0 );
	let one = againAt( f, vec2f( lot.x, lot.y ), long, now.x );
	if ( ! one.there || e.of_ == 0 ) { return NONE; }
	let who = vec3u( id, 82 + one.turn, p.seed );
	let a = chances( who, 0 );
	let b = chances( who, 1 );
	// (the more the nearer to where the shape crumbles)
	let first = stoneOf( e, a.x );
	let second = stoneOf( e, a.y );
	let which = select( first, second, toldOf( e, second ).ends > toldOf( e, first ).ends );
	let s = toldOf( e, which );
	let copy = copyOf( e, which );
	let home = homeOf( f, e, s, copy, one.born );
	let moves = ( home.at - homeOf( f, e, s, copy, one.born - 0.02 ).at ) / 0.02;
	let slows = 0.35;
	let goes = moves * min( 0.4, 1.6 / max( length( moves ), 1e-3 ) ) + ( home.off + anyWay( a.zyx ) ) * ( 0.12 * e.small );
	var at = home.at + anyWay( b ) * ( 0.8 * s.wide ) + goes * ( slows * ( 1 - exp( - one.age / slows ) ) ) + ( vec3f( blows.x, 0, blows.z ) * 0.5 - vec3f( 0, 0.12, 0 ) ) * one.age;
	at += curled( at * 3.1 + vec3f( 0, - 0.12 * one.age, 0 ) ) * ( 0.09 * e.small * one.age ) + curled( at * 11 ) * ( 0.02 * e.small * one.age );
	let wide = e.small * ( 0.006 + ( 0.008 + 0.03 * b.z ) * sqrt( one.age / long ) );
	let there = smoothstep( 0.0, 0.15, one.age ) * ( 1 - one.age / long );
	// (by night it has some of that light too, while it is still by the joint it came from; and there is no joint any more once all of it falls)
	let r = rocks[ i ];
	return Speck( at, wide, at, 0.035 * e.dusty * there, r.heat * ( r.veiled * around[ i ] * muchAt( f, now.x - f.begins ).x * exp( - 4 * one.age ) ), 1, 0.6, 0.9, id, dustOf( i ) );

}

fn dustAt( i: u32, id: u32 ) -> Speck {

	let e = earths[ i ];
	let seed = powers[ e.form ].seed;
	let lot = chances( vec3u( id, 71, seed ), 0 );
	let which = stoneOf( e, lot.x );
	let s = sets[ e.from_ + which ];
	let LASTS = 1.5;
	if ( s.size <= 0 ) { return NONE; }
	let stone = toldOf( e, which );
	var age = s.shut;
	var place = vec3f( s.x.w, s.y.w, s.z.w );
	// it comes out of the joint round a stone, thrown up and to the side; or from over the ground, out from under one that has fallen, or up behind one that has just broken out
	var ground = dot( s.moved, s.moved ) > 25;
	if ( age > LASTS && ! ground ) {

		let f = formOf( e.form );
		let comes = comingOf( which, stone, e, powers[ e.form ], f, copyOf( e, which ) );
		age = now.x - f.begins - comes.leaves;
		place = comes.from_ + vec3f( 0, 1.5 * s.wide, 0 );
		ground = true;

	}
	if ( age > LASTS ) { return NONE; }
	// (as much for a few stones as there would be were they among many)
	let few = min( 1, f32( e.of_ ) / 120 ) * max( e.dusty, 1 );
	let a = chances( vec3u( id, 72, seed ), 0 );
	let b = chances( vec3u( id, 73, seed ), 0 );
	let axes = transpose( mat3x3f( s.x.xyz, s.y.xyz, s.z.xyz ) );
	let ring = 2 * PI * a.x;
	let along = select( axes * stone.along, vec3f( 1, 0, 0 ), ground );
	let off = select( axes * stone.off, vec3f( 0, 1, 0 ), ground );
	let side = along * cos( ring ) + cross( along, off ) * sin( ring );
	let fast = mix( 0.15, 1.1, a.y * a.y ) * select( 0.8, 1.3, ground ) * sqrt( s.wide / 0.08 );
	let slows = 0.14 + 0.1 * a.z;
	let runs = slows * ( 1 - exp( - age / slows ) );
	let goes = normalize( off * select( 0.9, 0.35, ground ) + side * select( 0.6 * ( b.x - 0.3 ), 1.0, ground ) + anyWay( b ) * 0.35 ) * fast;
	var at = place + side * ( s.wide * 0.9 ) + off * select( 0.2 * s.wide, - 0.4 * s.wide, ground ) + goes * runs + vec3f( blows.x, 0, blows.z ) * ( 0.7 * max( age - 0.1, 0 ) ) - vec3f( 0, 0.05 * age, 0 );
	at += curled( at * 5 + vec3f( 0, - 0.3 * age, 0 ) ) * ( 0.05 * sqrt( age ) ) + curled( at * 15 ) * ( 0.012 * sqrt( age ) );
	let wide = e.small * ( 0.0015 + 0.013 * b.z * sqrt( age ) );
	let there = smoothstep( 0.0, 0.05, age ) * pow( 1 - age / LASTS, 2 );
	return Speck( at, wide, at, 0.12 * few * there * 0.006 / ( wide / e.small + 0.003 ), vec3f( 0 ), 1, 0.5, 0.85, id, dustOf( i ) );

}

@compute @workgroup_size( 64 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	for ( var i = 0u; i < u32( now.y ); i ++ ) {

		let e = earths[ i ];
		let k = id.x - e.grains;
		if ( id.x < e.grains || k >= e.sands + e.drives + e.hazes ) { continue; }
		if ( k < e.sands ) { specks[ id.x ] = sandAt( i, k ); } else if ( k < e.sands + e.drives ) { specks[ id.x ] = dustAt( i, DRIVEN + k - e.sands ); } else { specks[ id.x ] = veilAt( i, HANGING + k - e.sands - e.drives ); }
		return;

	}

}
