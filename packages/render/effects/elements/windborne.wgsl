// needs: common.wgsl, shape.wgsl, curled.wgsl, lumps.wgsl, power.wgsl, speck.wgsl, windflow.wgsl
// What the wind carries: a few leaves, and dust. They tell how fast it is and that it turns: each rolls along in a whirl of its own.
struct Leaf { x: vec4f, y: vec4f, z: vec4f, spare: vec4f }       // three rows, a place on it to one in the world; spare: x: its tint, 0 to 1, y: how large it is, 0: it is not there, z: how broad for its length: a leaf, or a blade of grass

@group( 0 ) @binding( 0 ) var<uniform> now: vec4f;                      // x: the second; y: how many energies there are; z: how long the frame is open
@group( 0 ) @binding( 1 ) var<storage, read> blowings: array<Blowing>;
@group( 0 ) @binding( 2 ) var<storage, read> powers: array<Power>;
@group( 0 ) @binding( 3 ) var<storage, read_write> leaves: array<Leaf>;
@group( 0 ) @binding( 4 ) var<storage, read_write> motes: array<Speck>;

struct Borne { at: vec3f, was: vec3f, age: f32, there: f32 }
/** Where something light is that goes along with the wind, and where it was so long before. `heavy`: how far it lags behind: a leaf goes much more slowly than the air, and is soon left behind by a shape that moves. */
fn borne( k: u32, many: u32, room: u32, i: u32, heavy: f32, before: f32 ) -> Borne {

	let b = blowings[ i ];
	let e = powers[ b.form ];
	let f = formOf( b.form );
	let since = now.x - f.begins;
	let first = chances( vec3u( k, room, e.seed ), 0 );
	let life = 1.5 * e.lives * mix( 0.7, 1.3, first.x );
	let turn = floor( since / life + first.y );
	// (the first of it is taken up as the wind comes)
	let begun = ( turn - first.y ) * life;
	let born = select( begun, dueAt( f, false, first.z ).x, begun < 0 );
	let age = since - born;
	if ( age <= 0 || age >= begun + life - born || ( begun >= 0 && muchAt( f, born ).x < 0.95 * first.z ) ) { return Borne( vec3f( 0 ), vec3f( 0 ), 0, 0 ); }
	let who = vec3u( k, room + 1 + 8 * u32( turn + 1 ), e.seed );
	let a = chances( who, 0 );
	let c = chances( who, 1 );
	let d = chances( who, 2 );
	var film: Film;
	film.form = b.form;
	film.orbits = select( 0.0, 1.0, chances( who, 3 ).x < b.orbits );
	film.climbs = b.climbs;
	film.low = b.low;
	film.lies = b.lies;
	film.tall = b.tall;
	film.phase = 2 * PI * gathered( b, a.yx );
	film.high = 0.1 * b.tall * ( c.x - 0.5 );
	film.whole = 1.02 * b.tall / max( b.climbs, 1e-3 );
	film.copy = min( u32( a.x * f32( f.copies ) ), f.copies - 1 );
	film.line_ = min( u32( gathered( b, a.yx ) * f32( f.lines ) ), f.lines - 1 );
	film.begins = a.z;
	let run = e.runs * mix( 0.6, 1.1, c.x ) * ( 1 - 1.25 * heavy );
	let wide = b.rolls * mix( 0.3, 1.1, c.y * c.y );
	let turns = 0.55 * run / b.rolls * mix( 0.4, 1, c.z );
	var at: array<vec3f, 2>;
	for ( var j = 0u; j < 2; j ++ ) {

		// (when it is let go they fly off the way they were going)
		let now_ = since - f32( j ) * before;
		let free = select( 0, now_ - max( f.until, born ), f.until > 0 && now_ > f.until );
		let t = age - f32( j ) * before - free;
		film.stands = f.begins + born + clung( t, select( e.clings, min( e.clings, 0.3 ), heavy > 0.2 && f.round == 0 ) );
		var gone = 1.0;
		if ( film.orbits == 0 && f.round == 0 ) {

			let grown = goneOf( f, film.line_, film.copy, film.stands, b.path );
			film.whole = grown.x;
			film.grows = grown.y;
			gone = 1 - grown.z;
			film.begins = 1 - ( 1 - a.z ) * gone;

		}
		let s = wayAt( film, f, e, run * ( t - select( 0.5 * life, 0.0, f.round > 0 ) ) * gone );
		let side = cross( s.along, s.off );
		let round = 2 * PI * d.x + turns * t;
		let out = normalize( s.off + 0.7 * ( d.y - 0.5 ) * side );
		// (what runs along the ground tears up what lies there)
		let up = select( 0.0, mix( 0.3, 2.4, d.z * d.z ) * ( 1 - exp( - 2.5 * ( t + free ) ) ) / 2.5, b.lies > 0 );
		let p = s.at + s.off * ( 0.02 + e.lifts * t + 0.6 * wide ) + ( out * cos( round ) - s.along * sin( round ) ) * wide + normalize( s.along + 0.4 * out ) * ( max( e.throws * mix( 0.6, 1.3, d.z ), run ) * ( 1 - exp( - 1.5 * free ) ) / 1.5 ) - vec3f( 0, heavy * ( 0.12 * t * t + 1.2 * free * free ) - up, 0 );
		let large = min( f.size, 1.6 );
		at[ j ] = p + curled( ( p - f.flow * ( e.runs * t ) ) / large + vec3f( 0, 0.21 * f32( k % 7 ), 0 ) ) * ( 0.2 * e.curls * large * ( 1 - exp( - 1.6 * t / sqrt( large ) ) ) );

	}
	let part = age / ( begun + life - born );
	return Borne( at[ 0 ], at[ 1 ], age, smoothstep( 0.0, 0.15, part ) * smoothstep( 1.0, 0.8, part ) );

}

@compute @workgroup_size( 64 ) fn leafs( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= arrayLength( &leaves ) ) { return; }
	leaves[ id.x ].spare = vec4f( 0 );
	var k = id.x;
	for ( var i = 0u; i < u32( now.y ); i ++ ) {

		let many = u32( blowings[ i ].leaves );
		if ( k >= many ) { k -= many; continue; }
		let one = borne( k, many, 91, i, 0.5, 0 );
		let seed = powers[ blowings[ i ].form ].seed;
		if ( one.there <= 0 ) { return; }
		let lot = chances( vec3u( k, 92, seed ), 0 );
		let more = chances( vec3u( k, 92, seed ), 1 );
		// it turns over about its long axis, and slowly about another one
		let fast = 9 * mix( 0.5, 1.6, lot.x );
		let a = 2 * PI * lot.y + fast * one.age;
		let c = 2 * PI * lot.z + 0.31 * fast * one.age;
		let long = vec3f( cos( c ) * 0.8, sin( c ) * 0.8, 0.6 );
		let aside = normalize( cross( long, vec3f( 0.3, 0.5 - more.x, 0.8 ) ) );
		let flat_ = cross( aside, long );
		let x = aside * cos( a ) + flat_ * sin( a );
		let z = flat_ * cos( a ) - aside * sin( a );
		let large = blowings[ i ].leaf * mix( 0.6, 1, more.y ) * one.there;
		leaves[ id.x ] = Leaf( vec4f( vec3f( x.x, long.x, z.x ) * large, one.at.x ), vec4f( vec3f( x.y, long.y, z.y ) * large, one.at.y ), vec4f( vec3f( x.z, long.z, z.z ) * large, one.at.z ), vec4f( more.z, large, select( 0.9, 0.22, lot.y > 0.55 ), 0 ) );
		return;

	}

}

@compute @workgroup_size( 64 ) fn dusts( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= arrayLength( &motes ) ) { return; }
	var out: Speck;
	var k = id.x;
	for ( var i = 0u; i < u32( now.y ); i ++ ) {

		let many = u32( blowings[ i ].dust );
		if ( k >= many ) { k -= many; continue; }
		let one = borne( k, many, 95, i, 0.1, now.z );
		let lot = chances( vec3u( k, 96, powers[ blowings[ i ].form ].seed ), 0 );
		let large = lot.x * lot.x * lot.x;
		if ( one.there > 0 ) { out = Speck( one.was, mix( 2.5e-4, blowings[ i ].grit, large ), one.at, one.there, vec3f( 0 ), 0.5, 0.6, 0.9, id.x, pack4x8unorm( vec4f( mix( mix( vec3f( 0.95, 0.9, 0.8 ), vec3f( 0.7, 0.6, 0.45 ), lot.y ), vec3f( 0.3, 0.23, 0.14 ), smoothstep( 1e-3, 4e-3, blowings[ i ].grit * large ) ), 1 ) ) ); }
		break;

	}
	motes[ id.x ] = out;

}
