// mirrored.wgsl: what stands round the water, as one ripple of it mirrors it.
//
// A still pool shows everything beside it upside down, just as if its twin stood under the water: so the twins are drawn once, by the
// same camera, with a wider edge (`mirrored`: their light; `mirrored_near`: how near they are, by nearest.wgsl). A ripple sends the ray
// another way. Its own twin runs down under the water from the same spot, and is followed across that picture until it meets
// something: over what it cannot meet it goes in one step, however large that is. On still water that is the very pixel; on a rippled one the picture breaks up and is drawn out, as it is on a lake.
// A shader that uses it binds the two pictures and the camera as `E`.
//!use eye.wgsl

const STEPS = 72;			// squares looked at, at the most
const THICK = 1.12;			// farther behind the front of a thing, in its own distance, it has passed it by, and shows itself again beyond

// Waves lift the water over ground that would stand out of a still one: what is no higher than the spot where the ray starts ( z ) lies under the water there, and no way up meets it.
fn stands_over( z: f32, x: vec2f, near: f32, size: vec2f ) -> bool {

	let d = ( x - 0.5 * size ) / E.at.w;
	return 2.0 * E.up.w - E.at.z - ( E.ahead.z + E.right.z * d.x - E.up.z * d.y ) * NEAR / near > z;

}

// p: where the ray starts, l: its way, going up. Gives the light and 1, or nothing.
fn mirrored_at( p: vec3f, l: vec3f ) -> vec4f {

	let size = vec2f( textureDimensions( mirrored ) );
	let q = vec3f( p.xy, 2.0 * E.up.w - p.z ) - E.at.xyz;
	let b = vec3f( l.xy, - l.z );
	let here = vec3f( dot( q, E.right.xyz ), - dot( q, E.up.xyz ), dot( q, E.ahead.xyz ) );
	let along = vec3f( dot( b, E.right.xyz ), - dot( b, E.up.xyz ), dot( b, E.ahead.xyz ) );
	if ( here.z <= NEAR ) { return vec4f( 0.0 ); }

	// Across the picture the ray is a straight line, and the inverse of its distance changes evenly along it.
	let start = 0.5 * size + E.at.w * here.xy / here.z;
	let speed = E.at.w * ( along.xy * here.z - here.xy * along.z ) / here.z;
	let quick = length( speed );
	if ( quick < 1e-6 ) { return vec4f( 0.0 ); }

	let way = speed / quick;
	let near = NEAR / here.z;
	let fall = - NEAR * along.z / ( quick * here.z );			// of the inverse distance, for each pixel
	let room = select( ( vec2f( 0.0 ) - start ) / way, ( size - start ) / way, way > vec2f( 0.0 ) );
	var end = min( select( 1e9, room.x, abs( way.x ) > 1e-6 ), select( 1e9, room.y, abs( way.y ) > 1e-6 ) );
	if ( fall < 0.0 ) { end = min( end, - near / fall ); }		// its vanishing point
	else if ( fall > 0.0 ) { end = min( end, ( 1.0 - near ) / fall ); }

	let top = textureNumLevels( mirrored_near ) - 1u;
	let on = select( vec2f( 0.0 ), vec2f( 1.0 ), way > vec2f( 0.0 ) );
	var e = 0.0;
	var level = 2u;

	for ( var i = 0; i < STEPS && e < end; i ++ ) {

		// How near is it where it comes into this square and where it leaves it, and how near are the things there?
		let side = f32( 1u << level );
		let x = start + way * ( e + 0.01 );
		let cell = floor( x / side );
		let out = select( vec2f( 1e9 ), ( ( cell + on ) * side - x ) / way, abs( way ) > vec2f( 1e-6 ) );
		let next = e + max( min( out.x, out.y ), 0.0 ) + 0.02;
		let ends = near + fall * vec2f( e, min( next, end ) );
		let things = textureLoad( mirrored_near, vec2i( cell ), level ).xy;

		if ( things.x <= min( ends.x, ends.y ) || things.y >= THICK * max( ends.x, ends.y ) ) {

			e = next;
			level = min( level + 1u, top );

		} else if ( level > 0u ) {

			level --;

		} else {

			if ( stands_over( p.z, x, things.x, size ) ) { return textureLoad( mirrored, vec2i( cell ), 0 ); }
			e = next;

		}

	}

	return vec4f( 0.0 );

}

// What the same picture shows where such a ray goes out of sight, for one that has the sky in it too: the spot toward which it runs, or the last one before the picture's edge.
fn mirrored_beyond( p: vec3f, l: vec3f ) -> vec3f {

	let size = vec2f( textureDimensions( mirrored ) );
	let b = vec3f( l.xy, - l.z );
	let along = vec3f( dot( b, E.right.xyz ), - dot( b, E.up.xyz ), max( dot( b, E.ahead.xyz ), 1e-3 ) );
	return textureLoad( mirrored, vec2i( clamp( 0.5 * size + E.at.w * along.xy / along.z, vec2f( 0.0 ), size - 1.0 ) ), 0 ).rgb;

}
