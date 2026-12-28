// needs: common.wgsl, shape.wgsl, curled.wgsl, volume.wgsl, mist.wgsl
// Where every stretch of every stroke is just now, and how it shines (ThunderStrikes.ts says which strokes there are, and
// ThunderTrees.ts which stretches one is made of). A stretch goes from knot to knot, and between them its way is torn at
// its middle, then each half at its own, and so on: an arc is as crooked near by as from afar.
struct Stroke {
	form: u32,        // which shape it runs over, and which copy of that
	copy: u32,
	end: u32,         // past its last stretch
	goes: u32,        // over the shape, or through the air: to another knot, to a place, or off (ThunderStrikes.ts)
	second: f32,      // when the shape is asked where it is
	surge: f32,       // how far along its trunk light is that runs along it, metres; as hot as `limbs`
	front: f32,       // how far along its ways it has come, metres
	lift: f32,        // how high it stands off the shape halfway; in the air how flat it lies on the ground, 0 or 1
	knot: u32,        // where it begins, and where it ends if that is a knot too
	other: u32,
	seed: u32,
	energy: u32,
	to: vec3f,
	bow: f32,         // how far it bends aside in the air, over how long it is
	trunk: f32,       // how hot its trunk is, and its limbs
	limbs: f32,
	glow: f32,        // what glows on after it
	white: f32,       // 1: it has arrived somewhere, and all it carries runs through its trunk; 0: it ends in the air
	lies: vec3f,      // how far the air has carried it by the time it strikes again
	wide: f32,        // half how wide its core is, metres
	apart: f32,       // how far it has broken up
	age: f32,
	all: f32,         // how far it is to its farthest tip along its ways
	reach: f32,       // and how far off that is
	tip: vec3f,       // where, for one that grew in the open air
	first: u32,       // the first of the knots that it grew over
}
struct Stretch { a: u32, b: u32, own: u32, trunk: u32, from_: f32, to_: f32, near: f32, far: f32 }
/** An energy's own numbers (Thunder.ts `Discharged`). */
struct Discharge { hot: vec3f, bright: f32, cool: vec3f, kinks: f32, after: vec3f, halo: f32, drifts: f32, glows: f32, hairs: f32, silks: f32 }
struct Knot { at: vec3f, light: u32 }

@group( 0 ) @binding( 0 ) var<storage, read> strokes: array<Stroke>;
@group( 0 ) @binding( 1 ) var<storage, read> stretches: array<Stretch>;
@group( 0 ) @binding( 2 ) var<storage, read> knots: array<vec4f>;
@group( 0 ) @binding( 3 ) var<storage, read> work: array<vec4u>;              // which stroke, from which stretch on, the block of the way it took before, and how late this one is (ThunderStrikes.ts `writtenDown`)
@group( 0 ) @binding( 4 ) var<storage, read> energies: array<Discharge>;
@group( 0 ) @binding( 5 ) var<storage, read_write> points: array<Knot>;       // nine to a stretch
@group( 0 ) @binding( 6 ) var<storage, read_write> cores: array<vec4u>;       // half how wide each is at both ends, metres; the light of the coat it has, and of the silk behind it (as `Knot.light`)

const OVER = 0u;
const TO_KNOT = 1u;
const TO_PLACE = 2u;
const BLOCK = 16u;
const POINTS = 9u;
/** So much more is the light of a point kept as than it is (volume.wgsl `squeezed`). */
const KEPT = 64.0;

/** What a knot of the shape is just now. */
fn spotAt( s: Stroke, knot: u32 ) -> Spot {

	let k = knots[ knot ];
	return spotOf( formOf( s.form ), u32( k.x ), k.y, 0, s.copy, s.second );

}

/** The room that a stroke through the air grew in, as it stands in the world: where 0 is, and its three ways, each as long as its reach is there. */
struct Room { at: vec3f, x: vec3f, y: vec3f, z: vec3f, bows: vec3f }
fn roomOf( s: Stroke ) -> Room {

	let p = spotAt( s, s.knot );
	let from_ = p.at + p.off * 0.004;
	var to = s.to;
	var aside = p.off;
	if ( s.goes == TO_KNOT ) {

		let q = spotAt( s, s.other );
		to = q.at + q.off * 0.004;
		// (hot air rises, and the arc with it)
		aside += q.off + vec3f( 0, 1.5, 0 );

	} else if ( s.goes != TO_PLACE ) { to = from_ + p.off * s.to.x + p.along * s.to.y + cross( p.along, p.off ) * s.to.z; }
	let y = to - from_;
	let long = max( length( y ), 1e-4 );
	let up = y / long;
	let lot = chances( vec3u( s.seed, 3, 5 ), 0 );
	let side = normalize( cross( up, select( vec3f( 0, 1, 0 ), vec3f( 1, 0, 0 ), abs( up.y ) > 0.9 ) ) );
	let turn = 2 * PI * lot.x;
	let x = side * cos( turn ) + cross( up, side ) * sin( turn );
	let free = aside - up * dot( aside, up );
	return Room( from_, x * long, y, cross( x, up ) * long, normalize( free + x * 0.3 ) * ( s.bow * long ) );

}

/** Where a knot of a tree is just now; `along`: how far from its root. */
fn placeOf( s: Stroke, room: Room, knot: u32, along: f32 ) -> vec3f {

	var at: vec3f;
	if ( s.goes == OVER ) {

		let p = spotAt( s, knot );
		let x = clamp( along / s.all, 0, 1 );
		at = p.at + p.off * ( 0.004 + s.lift * 4 * x * ( 1 - x ) );

	} else {

		// (its own farthest tip is where it goes to)
		let q = knots[ knot ].xyz;
		let t = s.tip / s.reach;
		let u = normalize( cross( t, vec3f( 1, 0, 0.3 ) ) );
		let own = vec3f( dot( q, u ), dot( q, t ), dot( q, cross( u, t ) ) ) / s.reach;
		at = room.at + room.x * own.x + room.y * own.y + room.z * own.z + room.bows * ( 4 * clamp( own.y, 0, 1 ) * ( 1 - clamp( own.y, 0, 1 ) ) );
		// (what creeps over the ground lies flat on it)
		at.y = mix( at.y, room.at.y + room.y.y * own.y + 0.08 * abs( at.y - room.at.y - room.y.y * own.y ), s.lift );

	}
	// (the air it has made hot is carried off and curls)
	return at + s.lies * 0.5 + curled( at * 6 + f32( s.seed & 255 ) ) * ( 0.5 * length( s.lies ) + 0.12 * energies[ s.energy ].drifts * s.age );

}

/** The way from `a` to `b` torn aside at its middle: now and then far, mostly a little. */
fn torn( a: vec3f, b: vec3f, who: vec3u, much: f32 ) -> vec3f {

	let lot = chances( who, 1 );
	let more = chances( who, 2 );
	return 0.5 * ( a + b ) + ( lot - 0.5 ) * ( distance( a, b ) * much * ( 0.55 + 2.2 * more.x * more.x * more.x * more.x ) );

}

/** How much of the light that runs along a trunk is at a place of it: a short head and a longer tail. */
fn running( s: Stroke, along: f32 ) -> f32 {

	let x = ( along - s.surge ) / ( 0.05 * s.all );
	return exp( - select( - 0.4 * x, x * x, x > 0 ) );

}

/** By night pictures are balanced for the light of a fire, and the eye is wide open; by day neither is so. A discharge looks blue and white in both. */
fn asSeen( c: vec3f ) -> vec3f {

	let day = clamp( log2( max( brightness( mist.light ), 1e-4 ) / 0.03 ) / 6.4, 0, 1 );
	return c * mix( vec3f( 3.6, 3, 0.5 ), vec3f( 1 ), day ) * exp2( 5 * day );

}

@compute @workgroup_size( 16 ) fn main( @builtin( workgroup_id ) block: vec3u, @builtin( local_invocation_index ) i: u32 ) {

	let n = work[ block.x ];
	let k = n.y + i;
	let slot = block.x * BLOCK + i;
	let s = strokes[ n.x ];
	if ( k >= s.end || s.front <= stretches[ min( k, arrayLength( &stretches ) - 1 ) ].near ) {

		for ( var p = 0u; p < POINTS; p ++ ) { points[ slot * POINTS + p ] = Knot( vec3f( 0 ), 0 ); }
		cores[ slot ] = vec4u( 0 );
		return;

	}
	let t = stretches[ k ];
	let e = energies[ s.energy ];
	var room: Room;
	if ( s.goes != OVER ) { room = roomOf( s ); }
	var at: array<vec3f, 9>;
	at[ 0 ] = placeOf( s, room, s.first + t.a, t.near );
	at[ 8 ] = placeOf( s, room, s.first + t.b, t.far );
	for ( var step = 4u; step > 0; step /= 2 ) {

		for ( var p = step; p < 8; p += 2 * step ) { at[ p ] = torn( at[ p - step ], at[ p + step ], vec3u( t.own * 8 + p, s.seed, 7 ), e.kinks ); }

	}
	// how unevenly it shines and how wide it is, knot by knot, so that it goes on without a step
	let first = chances( vec3u( t.a, s.seed, 11 ), 0 );
	let last = chances( vec3u( t.b, s.seed, 11 ), 0 );
	let trunk = t.trunk == 1;
	let main_ = select( 0.0, s.white, trunk );
	let runs = s.limbs * main_ * running( s, 0.5 * ( t.near + t.far ) );
	for ( var p = 0u; p < POINTS; p ++ ) {

		let x = f32( p ) / 8;
		let along = mix( t.near, t.far, x );
		let carries = mix( t.from_, t.to_, x );
		let lot = mix( first, last, x );
		let seen = 1 - smoothstep( s.front - 0.02 * s.all, s.front, along );
		// (what has arrived carries all it has through all of its trunk; in what has not, it thins out toward every tip)
		let share = mix( pow( carries, e.hairs ), 1, main_ );
		let heat = mix( s.limbs * mix( 1, 0.4, s.white ), s.trunk + s.limbs * running( s, along ), main_ ) * share * ( 0.55 + 0.9 * lot.x );
		let head = exp( - ( s.front - along ) / ( 0.05 * s.all ) ) * select( 0.0, 1.0, s.front < s.all );
		let colour = mix( e.cool, e.hot, clamp( main_ + 0.5 * share * s.white, 0, 1 ) );
		let breaks = smoothstep( 1.5 * s.apart - 0.35, 1.5 * s.apart + 0.15, fract( lot.y + 0.3 * lot.z ) );
		let light = colour * ( heat + 1.5 * s.limbs * head * share ) + e.after * ( e.glows * s.glow * share * breaks );
		points[ slot * POINTS + p ] = Knot( at[ p ], squeezed( asSeen( light ) * ( e.bright * seen * KEPT ) ) );

	}
	let own = vec2f( first.z, last.z );
	let wide = s.wide * mix( clamp( 1.3 * pow( vec2f( t.from_, t.to_ ), vec2f( 0.45 ) ), vec2f( 0.12 ), vec2f( 1 ) ), 0.4 + 1.3 * own * own, main_ );
	cores[ slot ] = vec4u( bitcast<vec2u>( wide ), squeezed( asSeen( e.cool ) * ( e.bright * e.halo * ( main_ * s.trunk + runs ) * select( 0.0, 1.0, t.far <= s.front ) * KEPT ) ),
		squeezed( asSeen( e.after ) * ( e.bright * e.silks * s.glow / max( s.wide, 1e-6 ) * 1e-3 * select( 0.0, 1.0, t.far <= s.front ) * KEPT ) ) );

}
