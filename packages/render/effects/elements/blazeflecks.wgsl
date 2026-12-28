// needs: common.wgsl, floor.wgsl, shape.wgsl, curled.wgsl, power.wgsl, blazetold.wgsl
// Flecks of glowing soot that a blaze throws off: the hot air takes them up and turns them about, and they cool from yellow to red
// and are gone. Each is seen as the piece of its way that the eye takes for one moment, a short thin line (blazelines.wgsl).
// Where a blaze burns on the ground, most of them are embers that it leaves lying there.
@group( 0 ) @binding( 1 ) var<storage, read_write> trails: array<vec4f>;      // `BENDS` places to each, w: how hot it is there, and 2 more for an ember; less than 0: it is not there
@group( 0 ) @binding( 2 ) var<storage, read> powers: array<Power>;
@group( 0 ) @binding( 3 ) var<uniform> now: vec4f;
@group( 0 ) @binding( 4 ) var<storage, read> flecks: array<Tongue>;
@group( 0 ) @binding( 5 ) var<storage, read> burnings: array<Burning>;

const BENDS = 8u;
/** How long a piece of its way is seen at once, seconds. */
const LINGERS = 0.005;

@compute @workgroup_size( 64 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= arrayLength( &flecks ) * BENDS ) { return; }
	let s = flecks[ id.x / BENDS ];
	let e = powers[ s.power ];
	let f = formOf( e.form );
	let since = now.x - f.begins;
	let first = chances( vec3u( s.own, 91 + s.flow, e.seed ), 0 );
	let life = mix( 0.35, 1.5, first.y * first.y ) * burnings[ s.which ].flies;
	var leaves = 0.0;
	var turn = 0.0;
	var fast = 0.5;
	if ( s.flow == GOES ) {

		let d = dueAt( f, true, ( f32( s.own ) + first.x ) / f32( s.many ) );
		leaves = d.x;
		fast += 0.7 * e.throws * pow( d.y, 0.6 );

	} else {

		turn = floor( since / life + first.x );
		leaves = ( turn - first.x ) * life;

	}
	let who = vec3u( s.own, 101 + s.flow + 8 * u32( max( turn, 0 ) ), e.seed );
	let a = chances( who, 0 );
	let b = chances( who, 1 );
	let c = chances( who, 2 );
	let age = since - leaves - f32( id.x % BENDS ) / f32( BENDS - 1 ) * LINGERS;
	let much = select( muchAt( f, leaves ).x, 1, s.flow == GOES );
	if ( age <= 0 || age >= life || a.x > much ) {

		trails[ id.x ] = vec4f( 0, 0, 0, - 1 );
		return;

	}
	let p = spotOf( f, min( u32( b.x * f32( f.lines ) ), f.lines - 1 ), b.y, 0, min( u32( b.z * f32( f.copies ) ), f.copies - 1 ), f.begins + leaves );
	if ( burnings[ s.which ].hugs > 0 && a.z < 0.8 ) {

		let lies = 2 * PI * c.y;
		var on = p.at + vec3f( b.y - 0.5, 0, c.x - 0.5 ) * 0.2 + ( f32( id.x % BENDS ) / f32( BENDS - 1 ) - 0.5 ) * mix( 0.004, 0.016, c.z ) * vec3f( cos( lies ), 0, sin( lies ) );
		on.y = floorAt( on ) + 0.004;
		let cools = age / life;
		trails[ id.x ] = vec4f( on, 2 + ( 0.75 - 0.5 * cools ) * smoothstep( 1.0, 0.7, cools ) * smoothstep( 0.0, 0.1, age ) );
		return;

	}
	let y = 2 * c.x - 1;
	let round = 2 * PI * c.y;
	let way = normalize( p.off + 0.9 * vec3f( sqrt( 1 - y * y ) * cos( round ), y, sqrt( 1 - y * y ) * sin( round ) ) + vec3f( 0, 0.5, 0 ) );
	// (it is thrown, the air soon holds it back, and then it goes up with that)
	let slows = 5.0;
	let rises = mix( 0.4, 1.5, a.y );
	var at = p.at + way * ( fast * mix( 0.4, 1.8, c.z * c.z ) * ( 1 - exp( - slows * age ) ) / slows ) + vec3f( 0, rises * ( age - ( 1 - exp( - 2.5 * age ) ) / 2.5 ), 0 ) + now.yzw * age;
	// (each eddy takes it round: large ones far, small ones make it shiver)
	at += 0.3 * ( 1 - exp( - 2.5 * age ) ) * curled( at / 0.55 + vec3f( 0.2, - 0.6, 0.1 ) * now.x ) + 0.015 * ( 1 - exp( - 7 * age ) ) * curled( at / 0.13 + vec3f( 0.3, - 1.1, 0.2 ) * now.x + 3.3 );
	let part = age / life;
	trails[ id.x ] = vec4f( at, ( 0.8 - 0.5 * part ) * smoothstep( 1.0, 0.8, part ) * smoothstep( 0.0, 0.1, age ) );

}
