// needs: common.wgsl, weather.wgsl
// How the wood's things are seen that lie in water: each at the one spot of its still surface through which the eye sees it. Whoever
// looks them up again knows the rule too (packages/render/sea/sunken.wgsl): what the picture calls their distance is the whole
// way to them, along the straight line on which they seem to lie.

const INDEX = 1.333;

/** The spot of the still water at this level that shows a place under it. */
fn windowTo( p: vec3f, level: f32 ) -> vec3f {

	let deep = level - p.y;
	let high = max( eye.at.y - level, 1e-3 );
	let q = p.xz - eye.at.xz;
	let flat_ = length( q );
	if ( flat_ < 1e-6 ) { return vec3f( p.x, level, p.z ); }

	// (Newton's way to the place where the two angles agree; under water no ray runs flatter than so)
	let least = max( flat_ - 1.1215 * deep, 0 );
	var s = clamp( flat_ / ( 1 + deep / ( INDEX * high ) ), least, flat_ );
	for ( var i = 0; i < 4; i ++ ) {

		let a = inverseSqrt( s * s + high * high );
		let b = inverseSqrt( ( flat_ - s ) * ( flat_ - s ) + deep * deep );
		s = clamp( s - ( s * a - INDEX * ( flat_ - s ) * b ) / ( high * high * a * a * a + INDEX * deep * deep * b * b * b ), least, flat_ );

	}
	let at = eye.at.xz + q * s / flat_;
	return vec3f( at.x, level, at.y );

}

fn shownAt( p: vec3f ) -> vec4f {

	let level = waterAt( p );
	if ( p.y >= level ) { return eye.toClip * vec4f( p, 1 ); }
	let s = windowTo( p, level );
	let c = eye.toClip * vec4f( s, 1 );
	let near = distance( s, eye.at.xyz );
	return vec4f( c.xy, c.z * near / ( near + distance( p, s ) ), c.w );

}

fn drawn( clip: vec4f, place: vec3f, normal: vec3f, material: u32 ) -> vec4f {

	let c = shownAt( place );
	return c + vec4f( eye.jitter.xy * c.w, 0, 0 );

}

struct Line { start: vec3f, way: vec3f }
fn overThem( places: array<vec3f, 3> ) -> f32 { return max( waterAt( places[ 0 ] ), max( waterAt( places[ 1 ] ), waterAt( places[ 2 ] ) ) ); }

/** From where the line of sight meets the water, on into it. */
fn lineOf( way: vec3f, level: f32 ) -> Line {

	if ( level < NO_WATER + 1 || way.y > - 1e-4 ) { return Line( eye.at.xyz, way ); }
	let flat_ = normalize( way ).xz / INDEX;
	return Line( eye.at.xyz + way * ( ( level - eye.at.y ) / way.y ), vec3f( flat_.x, - sqrt( 1 - dot( flat_, flat_ ) ), flat_.y ) );

}

/** What stands out of the water is not seen through it. */
fn leftOut( p: vec3f ) -> bool { return p.y > waterAt( p ) + 0.01; }

/** What the water does to the light on the way is worked out where it is worked out for all that lies in it (bathed.wgsl). */
fn murkAt( deep: f32 ) -> vec3f { return vec3f( 1 ); }
