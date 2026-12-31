// needs: beast.wgsl
// What moves on a body besides the body: how its hair, its feathers and its fins give way to its own movement and to the air. All of them ask the same here, and differ only by how long they are and how freely they give.
//
// Three things add up. What a bone does is followed late, the farther out the later ( Carried.ts ). The air that goes by, the wind less the bone's own way, bends a thing its own way, and a gust can be seen going over a
// coat. And what gives to the air never lies still in it: a wave runs from its root to its end, faster and wider the faster the air is. Which moment of that wave a thing has is told by where it grows, so that neighbours go
// together as a lock does, and the next lock a little after.

/** What stirs at a place. */
struct Stirs {
	end: vec3f,        // how far behind its root the end of a long hair is there, and its middle, metres
	middle: vec3f,
	air: vec3f,        // how the air goes by there, metres a second
	beat: f32,         // how far the waves have gone, in waves
}
/** so fast the air bends a hair half of the most that it can, metres a second */
const BENDS_AT = 7.0;
/** how wide the waves are over the length of what gives freely: in still air, and how much more in a gale */
const STILL = 0.045;
const FLIES = 0.13;
/** how many of them there are on the way from its root to its end */
const ON_WAY = 0.85;
/** gusts: how long three of them are over the ground, one over metres */
const GUSTS = vec3f( 0.42, 1.13, 2.9 );

/** How the wind goes there: in gusts that go over the ground with it, none as broad as the land. `at`: counted from the eye. */
fn windAt( at: vec3f, second: f32 ) -> vec3f {

	let fast = length( sees.wind.xz );
	if ( fast < 1e-3 ) { return vec3f( 0 ); }
	let toward = sees.wind.xz / fast;
	// ( from a corner that is near by, for the digits )
	let p = at.xz + sees.eye.xz % 512;
	let on = dot( p, toward ) - fast * second;
	let aside = p.x * toward.y - p.y * toward.x;
	let waves = sin( on * GUSTS + vec3f( 0, 1.7, 4.1 ) + 1.4 * sin( aside * GUSTS.zxy * 0.37 + vec3f( 2.2, 0, 5.3 ) + at.y * 0.21 ) );
	let gust = max( 0.62 + 0.44 * waves.x + 0.3 * waves.y + 0.2 * waves.z, 0.08 );
	return vec3f( toward.x - toward.y * 0.3 * waves.y, 0.16 * waves.z, toward.y + toward.x * 0.3 * waves.y ) * ( fast * gust );

}
/** `first`: the row that all bones of a picture begin with; `at`: where the bones have the place. */
fn stirsAt( first: f32, bones: u32, shares: vec4f, at: vec3f ) -> Stirs {

	var s: Stirs;
	var turn = vec3f( 0 );
	var second = 0.0;
	for ( var k = 0u; k < 4; k ++ ) {

		if ( shares[ k ] == 0 ) { continue; }
		let i = u32( first ) + ( ( bones >> ( k * 8 ) ) & 255 ) * ROWS + 3;
		let middle = beastBones[ i + 1 ];
		let turned = beastBones[ i + 2 ];
		s.end += beastBones[ i ].xyz * shares[ k ];
		s.middle += middle.xyz * shares[ k ];
		turn += turned.xyz * shares[ k ];
		s.air -= beastBones[ i + 3 ].xyz * shares[ k ];
		// ( these are the same for all its bones )
		s.beat = middle.w;
		second = turned.w;

	}
	let swung = cross( turn, at );
	s.end += swung;
	s.middle += swung * 0.5;
	s.air += windAt( at, second );
	return s;

}
/** How strongly air so fast bears on a thing, 0 to 1. */
fn bearsOf( air: vec3f ) -> f32 { let q = dot( air, air ); return q / ( q + BENDS_AT * BENDS_AT * sqrt( beast.grown.y ) ); }
/** Which moment of the wave a thing has that grows there, radians: a lock's own. `root`: metres of the model. */
fn lockOf( root: vec3f ) -> f32 { return 1.7 * sin( dot( root, vec3f( 2.1, 1.3, 1.7 ) ) + 1.1 * sin( dot( root, vec3f( -1.1, 2.6, 0.9 ) ) ) ) + 0.35 * sin( dot( root, vec3f( 9.3, -5.1, 7.7 ) ) ); }

/**
 * How far a point of what grows is moved. `out`: the way its skin faces, `along`: the way it grows, `long`: metres, `way`: how far from its root to its end the point is, `late` and `limp`: how much of the bone's lag and of the
 * air's push it takes at its end, `lock`: which moment of the wave it has.
 */
fn stirredBy( s: Stirs, out: vec3f, along: vec3f, long: f32, way: f32, late: f32, limp: f32, lock: f32 ) -> vec3f {

	let bears = bearsOf( s.air );
	let flow = s.air / max( length( s.air ), 1e-3 );
	let far = pow( max( way, 1e-4 ), 1.6 );
	let turn = ( s.beat - way * ON_WAY ) * 6.2831853 + lock;
	// ( those of a lock, and of a whole tail, go to the same side together: each to a side of its own, they would come apart into a cloud )
	let aside = normalize( cross( along, vec3f( 0, 1, 0 ) ) + vec3f( 1e-3, 0, 0 ) );
	let above = cross( aside, along );
	var by = mix( s.middle, s.end, way ) * ( late * far );
	by += ( flow - along * dot( flow, along ) ) * ( long * limp * bears * far );
	by += ( aside * sin( turn ) + above * ( 0.7 * sin( turn * 2 + lock ) ) ) * ( long * limp * ( STILL + FLIES * bears ) * pow( max( way, 1e-4 ), 1.2 ) );
	// ( not into the skin, and no farther than it is long )
	by -= out * ( min( dot( by, out ), 0 ) * 0.85 );
	return by / sqrt( dot( by, by ) / ( long * long * 0.4 + 1e-6 ) + 1 );

}
