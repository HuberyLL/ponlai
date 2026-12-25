// needs: common.wgsl, thing.wgsl, weather.wgsl
// Where a thing lies that a picture shows bent by water (bent.wgsl), for whoever lights it: the functions of packages/render/light/still.wgsl.
struct Swayed { place: vec3f, faces: vec3f }

fn swayed( rest: vec3f, faces: vec3f, kind: u32 ) -> Swayed { return Swayed( rest, faces ); }

fn rested( place: vec3f, faces: vec3f, kind: u32 ) -> Swayed {

	let way = place - eye.at.xyz;
	let far = length( way );
	let d = way / far;
	if ( d.y >= - 1e-3 ) { return Swayed( place, faces ); }

	// (the level is known where the ray meets the water, and that where the level is known; it changes slowly from place to place)
	var level = levelAt( place );
	var s = place;
	for ( var i = 0; i < 3; i ++ ) {

		if ( level < NO_WATER + 1 ) { return Swayed( place, faces ); }
		s = eye.at.xyz + d * ( ( level - eye.at.y ) / d.y );
		level = levelAt( s );

	}
	let under = far - distance( s, eye.at.xyz );
	if ( under <= 0 ) { return Swayed( place, faces ); }
	let flat_ = d.xz / 1.333;
	return Swayed( s + vec3f( flat_.x, - sqrt( 1 - dot( flat_, flat_ ) ), flat_.y ) * under, faces );

}

fn waxing( rest: vec3f, kind: u32 ) -> f32 { return 1; }
