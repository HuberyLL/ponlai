// needs: common.wgsl
// A block of cells fitted to what hangs in it, smoke or dust: narrow where that is narrow and wide where it is
// wide, leaning as it leans, and the cells lie so close that each is about as high as it is wide.
struct Fitted {
	lo: vec3f,        // the box that holds all of it
	grows: f32,       // the logarithm of how many times wider it is at its top than at its foot
	size: vec3f,
	more: f32,        // exp( grows ) - 1
	foot: vec4f,      // where it begins along x and z at its foot, and how wide it is there each way
	head: vec4f,      // and at its top
}

/** Where a place is among the cells, each way from 0 to 1. */
fn amongCells( c: Fitted, p: vec3f ) -> vec3f {

	let high = clamp( ( p.y - c.lo.y ) / c.size.y, 0, 1 );
	let r = mix( c.foot, c.head, high );
	return vec3f( ( p.x - r.x ) / r.z, log( 1 + high * c.more ) / c.grows, ( p.z - r.y ) / r.w );

}

/** And the place that lies there. */
fn placeAmong( c: Fitted, q: vec3f ) -> vec3f {

	let high = ( exp( q.y * c.grows ) - 1 ) / c.more;
	let r = mix( c.foot, c.head, high );
	return vec3f( r.x + q.x * r.z, c.lo.y + high * c.size.y, r.y + q.z * r.w );

}

/** From where to where a ray is in it, metres: nowhere where the second is not more than the first. */
fn spanOf( c: Fitted, from_: vec3f, d: vec3f, metres: f32 ) -> vec2f {

	// (each side is a plane: how far inside it the ray begins, and how much farther in each metre)
	let high = ( from_.y - c.lo.y ) / c.size.y;
	let rises = d.y / c.size.y;
	let r = mix( c.foot, c.head, high );
	let leans = ( c.head - c.foot ) * rises;
	let ins = vec3f( from_.x - r.x, high, from_.z - r.y );
	let goes = vec3f( d.x - leans.x, rises, d.z - leans.y );
	let outs = vec3f( r.z, 1, r.w ) - ins;
	let gone = vec3f( leans.z, 0, leans.w ) - goes;
	let a = - ins / goes;
	let b = - outs / gone;
	var span = vec2f( 0, metres );
	for ( var k = 0; k < 3; k ++ ) {

		if ( goes[ k ] > 0 ) { span.x = max( span.x, a[ k ] ); }
		else if ( goes[ k ] < 0 ) { span.y = min( span.y, a[ k ] ); }
		else if ( ins[ k ] < 0 ) { return vec2f( 0 ); }
		if ( gone[ k ] > 0 ) { span.x = max( span.x, b[ k ] ); }
		else if ( gone[ k ] < 0 ) { span.y = min( span.y, b[ k ] ); }
		else if ( outs[ k ] < 0 ) { return vec2f( 0 ); }

	}
	return span;

}
