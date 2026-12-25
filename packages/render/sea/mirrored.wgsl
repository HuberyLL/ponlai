// mirrored.wgsl: what stands round the water, as one ripple of it mirrors it.
//
// A still pool shows everything beside it upside down, just as if its twin stood under the water: so the twins are drawn once, by the
// same camera, with a wider edge (`mirrored`: their light; `mirrored_far`: how far they are, as eye.wgsl's `clip` has it). A ripple sends the ray
// another way. Its own twin runs down under the water from the same spot, and is followed across that picture until it meets
// something. On still water that is the very pixel; on a rippled one the picture breaks up and is drawn out, as it is on a lake.
// A shader that uses it binds the two pictures and the camera as `E`.
//!use eye.wgsl

const STEPS = 64;

// The inverse of how far away the twin at a place of that picture is; 0: there is none. Waves lift the water over ground that would stand out of a
// still one: what is no higher than the spot where the ray starts ( z ) lies under the water there, and no way up meets it.
fn twin_at( x: vec2f, size: vec2f, z: f32 ) -> f32 {

	let far = textureLoad( mirrored_far, vec2i( clamp( x, vec2f( 0.0 ), size - 1.0 ) ), 0 ) / NEAR;
	let d = ( x - 0.5 * size ) / E.at.w;
	let tall = 2.0 * E.up.w - E.at.z - ( E.ahead.z + E.right.z * d.x - E.up.z * d.y ) / max( far, 1e-9 );
	return select( 0.0, far, tall > z );

}

// p: where the ray starts, l: its way, going up. shake: 0 to 1, where in the first step it begins. Gives the light and 1, or nothing.
fn mirrored_at( p: vec3f, l: vec3f, shake: f32 ) -> vec4f {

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
	let fall = - along.z / ( quick * here.z );			// of the inverse distance, for each pixel
	let room = select( ( vec2f( 0.0 ) - start ) / way, ( size - start ) / way, way > vec2f( 0.0 ) );
	var end = min( select( 1e9, room.x, abs( way.x ) > 1e-6 ), select( 1e9, room.y, abs( way.y ) > 1e-6 ) );
	if ( fall < 0.0 ) { end = min( end, - 1.0 / ( here.z * fall ) ); }		// its vanishing point
	else if ( fall > 0.0 ) { end = min( end, ( 1.0 / NEAR - 1.0 / here.z ) / fall ); }
	if ( end <= 0.0 ) { return vec4f( 0.0 ); }

	let stride = end / f32( STEPS );
	var before = 0.0;

	for ( var i = 0; i < STEPS; i ++ ) {

		let e = ( f32( i ) + shake ) * stride;

		if ( twin_at( start + way * e, size, p.z ) > 1.0 / here.z + fall * e ) {

			// Between the last step and this one it went in: where?
			var a = before;
			var c = e;
			for ( var k = 0; k < 7; k ++ ) {

				let m = 0.5 * ( a + c );
				if ( twin_at( start + way * m, size, p.z ) > 1.0 / here.z + fall * m ) { c = m; } else { a = m; }

			}

			// (far behind the front of a thing it has passed it by, and shows itself again beyond)
			let x = vec2i( clamp( start + way * c, vec2f( 0.0 ), size - 1.0 ) );
			let face = NEAR / textureLoad( mirrored_far, x, 0 );
			let ray = 1.0 / max( 1.0 / here.z + fall * c, 1e-6 );
			if ( ray - face < 0.12 * face ) { return textureLoad( mirrored, x, 0 ); }

		}

		before = e;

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
