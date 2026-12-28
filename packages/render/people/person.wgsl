// What every shader of a person shares: where the bones have a point, what of the sun's way to it the person's own body and
// hair take, and how the picture or a map of the light sees them.
//
// The struct `Person`, everybody's own numbers in rows of four, stands before this ( Drawn.ts writes it from the names of the rows ).
// Places are counted from the eye once they are in the world: far from the world's middle a metre has too few digits for an eyelash.
struct Sees {
	toClip: mat4x4f,       // of a place counted from the eye
	eye: vec4f,            // where that is; how large a pixel is a metre before it
	toward: vec4f,         // the way to the sun or the great moon; which picture this is
	whats: vec4f,          // what the pixels of the skin, the eyes, the hair and of what is worn are called ( the host's )
	chain: vec4f,          // the bones that hair goes with on its way from the head down the back; the first is the skull's
	flats: vec4f,          // how wide a texel of each of the light's two maps is, metres; which of all sets of people this is
	hung: vec4f,           // the grid that the head's hair of somebody in the making hangs in: where it begins, and one over its cell; 0: none
}
@group( 0 ) @binding( 0 ) var<uniform> sees: Sees;
@group( 0 ) @binding( 1 ) var<storage, read> persons: array<Person>;
@group( 0 ) @binding( 2 ) var<storage, read> peopleBones: array<vec4f>;      // each three rows, from where a point stands in the file to where it is; of each person all of now, then all of the last picture
@group( 0 ) @binding( 3 ) var belows: texture_2d<f32>;                       // everybody's hips and legs as cloth feels them ( LowerBody.ts ), one under the other
@group( 0 ) @binding( 4 ) var hairClouds: texture_3d<f32>;                   // everybody's hair, as much of a ray as it takes, and how far off the skin lies
@group( 0 ) @binding( 5 ) var hairAround: texture_3d<f32>;                   // from where the light round the head comes to each place in it, and how open that is
@group( 0 ) @binding( 6 ) var softly: sampler;
@group( 0 ) @binding( 7 ) var<uniform> mapClip: mat4x4f;                     // from the world into a map of the light

/** Which picture is drawn: 0 what the eye sees, 1 and 2 the light's maps. */
override MAP: u32 = 0;
const FULL_TURN = 6.28318530717959;

fn ramp( a: f32, b: f32, x: f32 ) -> f32 { return clamp( ( x - a ) / ( b - a ), 0, 1 ); }

/** A place counted from the eye, in the picture. */
fn clipOf( at: vec3f ) -> vec4f {

	if ( MAP == 0 ) { return sees.toClip * vec4f( at, 1 ); }
	return mapClip * vec4f( sees.eye.xyz + at, 1 );

}

// --- the bones

struct Rows { x: vec4f, y: vec4f, z: vec4f }

/** The mean of some bones by their shares; `first`: the row the person's bones begin with. */
fn mixedOf( first: f32, bones: vec4u, shares: vec4f ) -> Rows {

	var r: Rows;
	for ( var k = 0; k < 4; k ++ ) {

		if ( shares[ k ] == 0 ) { continue; }
		let i = u32( first ) + bones[ k ] * 3;
		r.x += peopleBones[ i ] * shares[ k ];
		r.y += peopleBones[ i + 1 ] * shares[ k ];
		r.z += peopleBones[ i + 2 ] * shares[ k ];

	}
	return r;

}
/** The same by the four numbers a point of the skin or of what is worn holds: which bone, and over it how much of the point goes with it. */
fn heldBy( first: f32, holds: vec4u ) -> Rows { return mixedOf( first, holds >> vec4u( 10 ), vec4f( holds & vec4u( 1023 ) ) / 1023 ); }

fn carried( r: Rows, p: vec3f ) -> vec3f { let q = vec4f( p, 1 ); return vec3f( dot( r.x, q ), dot( r.y, q ), dot( r.z, q ) ); }
/** a direction of the standing body as it lies now, and one of now as it lies in the standing body */
fn turnedWith( r: Rows, d: vec3f ) -> vec3f { return normalize( vec3f( dot( r.x.xyz, d ), dot( r.y.xyz, d ), dot( r.z.xyz, d ) ) ); }
fn turnedFrom( r: Rows, d: vec3f ) -> vec3f { return normalize( r.x.xyz * d.x + r.y.xyz * d.y + r.z.xyz * d.z ); }

/** Where the person stands: the same three rows, into the world, counted from the eye. */
fn standsOf( i: u32 ) -> Rows { return Rows( persons[ i ].now0, persons[ i ].now1, persons[ i ].now2 ); }
fn stoodOf( i: u32 ) -> Rows { return Rows( persons[ i ].was0, persons[ i ].was1, persons[ i ].was2 ); }

/** the way to the lamp in the person's own space */
fn lampFor( i: u32 ) -> vec3f { return turnedFrom( standsOf( i ), sees.toward.xyz ); }

/** What lies over the skin and goes with bones of its own, never nearer to the skin it was made over than there: `skin`, how it would go if it were that skin; `over`, the way out
 * of it, and how much nearer it may come ( 1: other skin keeps it out, `offBody` ). */
fn keptOver( at: vec3f, p: vec3f, skin: Rows, over: vec4f ) -> vec3f {

	const FREE = 0.1;
	let way = turnedWith( skin, over.xyz + vec3f( 0, 0, 1e-6 ) );
	return at + way * ( max( dot( carried( skin, p ) - at, way ) - over.w * FREE, 0 ) * min( ( 1 - over.w ) * 10, 1 ) );

}

/** What hangs, put out of the hips and legs wherever it comes to, as its knots are ( LowerBody.ts, `put` ): `first`, the row the bones begin with;
 * `out`, the way out of the body as the person stands; `low`, how far over the skin it stays, metres. */
fn offBody( i: u32, first: f32, at: vec3f, out: vec3f, low: f32 ) -> vec3f {

	let size = vec2f( textureDimensions( belows ) );
	let slot = persons[ i ].bones.w;
	var place = at;
	for ( var p = 0u; p < 6; p ++ ) {

		let k = u32( first ) + ( PARTS_FROM + p ) * 3;
		let x = peopleBones[ k ];
		let y = peopleBones[ k + 1 ];
		let z = peopleBones[ k + 2 ];
		let here = vec4f( place, 1 );
		let shin = p == 3 || p == 5;
		let v = dot( y, here );
		// ( where on the sheet the joint lies that it ends round )
		let along_ = select( min( v, ( 1 + BELOW_OVER ) / ( 1 + 2 * BELOW_OVER ) ), max( v, BELOW_OVER / ( 1 + 2 * BELOW_OVER ) ), shin );
		// ( the way from the line, and the one out: past it by a little, that is still the side the cloth is of )
		let metre = 1 / length( y.xyz );
		let way = vec3f( dot( x, here ), ( v - along_ ) * metre, dot( z, here ) );
		let toward = way + out * vec3f( BELOW_SIDE, - BELOW_SIDE * step( 1e-6, abs( way.y ) ), BELOW_SIDE );
		let to = toward / max( length( toward ), 1e-4 );
		let round_ = fract( atan2( to.x, to.z ) / FULL_TURN ) * BELOW_ROUND + f32( p ) * ( BELOW_ROUND + 2 ) + 1;
		let down = clamp( along_ * BELOW_HIGH, 0.5, BELOW_HIGH - 0.5 ) + slot * BELOW_HIGH;
		let stands = max( textureSampleLevel( belows, softly, vec2f( round_, down ) / size, 0 ).r * BELOW_REACH + low, 0 );
		let on_ = dot( way, to );
		let under = stands * stands - dot( way, way );
		let begins = select( select( 0.0, persons[ i ].thighs.y, p == 4 ), persons[ i ].thighs.x, p == 2 );
		let counts = select( smoothstep( begins, begins + 0.1, v ), 1 - smoothstep( 0.9, 1.0, v ), shin );
		let lack = select( 0.0, sqrt( max( on_ * on_ + under, 0 ) ) - on_, under > 0 ) * counts;
		place += ( x.xyz * to.x + y.xyz * ( to.y * metre ) + z.xyz * to.z ) * lack;

	}
	return place;

}

// --- What of the sun's light reaches a point past its own body and through its hair.
//
// No map of a scene has texels fine enough for a nose, a lip or the fingers. A body's shade on itself depends only on how it stands
// and on where the light is, so its file holds, for each point and each of a number of directions round its normal, how high the body
// stands there ( a horizon map: Max 1988, "Horizon Mapping: Shadows for Bump-Mapped Surfaces" ), and the vertex stage compares the light's
// height with it. The difference goes evenly over the triangles, so the shade's edge runs through them as sharply as the pixels draw it.
//
// The hair is to the light a cloud: a grid round the head holds how much of a ray its strands take in each cell, and how far the cell
// lies from the skin. A second grid holds from where the light round the head comes to each. The head stands far over the shoulders, and the light comes in
// under a chin and round a jaw: one height in each direction cannot tell that. It is asked of the distances in the grid instead ( `pastHead` ).

/** how soft the edge of a body's own shade is ( radians ) */
const SHADE_SOFT = 0.09;
/** how far ( m ) a ray is walked through the hair, and in how many steps */
const HAIR_REACH = 0.21;
const HAIR_STEPS = 9;
/** how far from the skin ( m ), either way, the distances to it reach that a cell can hold; how much too far a chin or a jaw seems to lie, read between cells that are as broad as it is
 * round; and from how far off the head is asked for by those distances: what is nearer, the heights in the file tell */
const CELL_HOLDS = 0.06;
const CELL_ROUNDED = 0.0012;
const HEAD_APART = 0.05;

/** The height ( radians ) of the light over what the body holds up against it round the point, 0 at the edge of its shade. `rows`: the directions' heights, four to a row; `n`, `l`: the
 * normal and the light as the body stands. */
fn heightOverBody( rows: array<vec4f, 4>, count: u32, n: vec3f, l: vec3f ) -> f32 {

	// ( two directions along the skin, as the file's maker took them )
	let ways = f32( count * 4 );
	let k = 1 / max( n.y + 1, 1e-4 );
	let m = - n.x * n.z * k;
	let t = vec3f( 1 - n.x * n.x * k, - n.x, m );
	let b = vec3f( m, - n.z, 1 - n.z * n.z * k );
	let at = fract( atan2( dot( l, b ), dot( l, t ) ) / FULL_TURN + 1 ) * ways;
	var stands = 0.0;
	for ( var r = 0u; r < count; r ++ ) {

		// ( each direction's share: a tent of one step round the circle )
		let away = abs( fract( ( vec4f( 0, 1, 2, 3 ) + f32( r * 4 ) + ways / 2 - at ) / ways + 1 ) * ways - ways / 2 );
		stands += dot( rows[ r ], max( 1 - away, vec4f( 0 ) ) );

	}
	// ( as angles: their sines hardly differ near the normal, where a closed fold would let half the light in; what is closed all round stays so even for a light straight along it )
	return asin( clamp( dot( l, n ), 0, 1 ) ) - asin( clamp( stands, 0, 1 ) ) - smoothstep( 0.985, 1, stands ) * 0.3;

}
/** The share of the light that passes, of what `heightOverBody` gave. */
fn pastBody( height: f32 ) -> f32 { return smoothstep( - SHADE_SOFT, SHADE_SOFT * 0.15, height ); }

/** From where the light round the head comes to a strand at `p` ( the longer the more it comes from one side ) and how open it lies there. */
fn aroundHair( i: u32, p: vec3f ) -> vec4f {

	let near = clamp( ( p - persons[ i ].lo.xyz ) * persons[ i ].lo.w, vec3f( 0.5 ), persons[ i ].cells.xyz - 0.5 );
	let read = textureSampleLevel( hairAround, softly, ( near + persons[ i ].at.xyz ) / vec3f( textureDimensions( hairAround ) ), 0 );
	return vec4f( read.xyz * 2 - 1, read.w );

}

/** What lies on the light's way to a point, as depths of which it keeps exp( - depth ): the hair, and the head. `first`: how far ( m ) from the point the walk begins. */
fn takenByHair( i: u32, p: vec3f, l: vec3f, first: f32 ) -> vec2f {

	let lo = persons[ i ].lo;
	let cells = persons[ i ].cells;
	let begins = ( p - lo.xyz ) * lo.w;
	let way = l * lo.w;
	let size = vec3f( textureDimensions( hairClouds ) );
	let pace = ( HAIR_REACH - first ) / f32( HAIR_STEPS );
	var taken = vec2f( 0 );
	for ( var k = 0; k < HAIR_STEPS; k ++ ) {

		let q = begins + way * ( ( f32( k ) + 0.5 ) * pace + first );
		let near = clamp( q, vec3f( 0.5 ), cells.xyz - 0.5 );
		let off = abs( q - near );
		if ( off.x + off.y + off.z > 0.75 ) { continue; }
		let cell = textureSampleLevel( hairClouds, softly, ( near + persons[ i ].at.xyz ) / size, 0 );
		taken += vec2f( cell.r * cell.r * cells.w, smoothstep( 0.483, 0.517, cell.g ) * 400 );

	}
	return taken * pace;

}
/** The share of the light that comes through the hair to a point under it, straight or handed on. `head`: how much the head itself stands in the way ( 0 for the skin, whose own shade
 * is `heightOverBody`'s ). */
fn throughHair( i: u32, p: vec3f, l: vec3f, first: f32, head: f32 ) -> f32 {

	let taken = takenByHair( i, p, l, first );
	return exp( - ( taken.x * persons[ i ].mass.w + taken.y * head ) );

}

/** By how much ( radians ) a way `l` from a point `p` keeps clear of the head and the neck: 0 at the edge of their shade as `heightOverBody` counts it, so that the lesser of the
 * two tells. `places`: at how many places of the way the distance is read. */
fn pastHead( i: u32, p: vec3f, l: vec3f, places: i32 ) -> f32 {

	// ( how far off the way comes into the grid and leaves it )
	let lo = persons[ i ].lo;
	let begins = ( p - lo.xyz ) * lo.w;
	let way = l * lo.w + 1e-4;
	let one = ( 0.5 - begins ) / way;
	let other = ( persons[ i ].cells.xyz - 0.5 - begins ) / way;
	let comes = min( one, other );
	let goes = max( one, other );
	let first = max( max( comes.x, comes.y ), max( comes.z, HEAD_APART ) );
	let last = min( min( goes.x, goes.y ), goes.z );
	var least = 1.0;
	if ( last > first ) {

		// ( the distances at the last two places; so set that the first two never seem to pass by a thing )
		let size = vec3f( textureDimensions( hairClouds ) );
		let pace = ( last - first ) / f32( places - 1 );
		var before = vec2f( - 4, - 1 );
		for ( var k = 0; k < places; k ++ ) {

			let off = f32( k ) * pace + first;
			let cell = textureSampleLevel( hairClouds, softly, ( way * off + begins + persons[ i ].at.xyz ) / size, 0 );
			let far = ( 0.5 - cell.g ) * 2 * CELL_HOLDS - CELL_ROUNDED;
			// between two places the way may have come nearer still: it passes a round thing along a parabola
			let bend = before.x - before.y * 2 + far;
			let slope = ( before.x - far ) * 0.5;
			let at = slope / max( bend, 1e-6 );
			let nearest = ( before.y - slope * at * 0.5 ) / ( ( at - 1 ) * pace + off );
			least = min( least, min( far / off, select( 1.0, nearest, bend > 1e-6 && abs( at ) < 1 ) ) );
			before = vec2f( before.y, far );

		}

	}
	// ( what passes through a chin ends there, however thin it is at that place )
	return min( least, least * 1.7 ) - SHADE_SOFT * 0.42;

}
/** A way of the person's own space, asked of the head where it is now. */
fn pastHeadNow( i: u32, p: vec3f, l: vec3f, places: i32 ) -> f32 {

	let head = mixedOf( persons[ i ].bones.x, vec4u( u32( sees.chain.x ), 0, 0, 0 ), vec4f( 1, 0, 0, 0 ) );
	let d = p - vec3f( head.x.w, head.y.w, head.z.w );
	return pastHead( i, head.x.xyz * d.x + head.y.xyz * d.y + head.z.xyz * d.z, turnedFrom( head, l ), places );

}

// --- relief

struct Gradients { x: vec3f, y: vec3f }

/** The gradients of a pair of coordinates over the surface, from the pixel's neighbours: where relief given along the pair pushes the normal ( Mikkelsen 2020, "Surface Gradient-Based
 * Bump Mapping Framework" ). A coordinate in metres has a gradient of one. `n`: the smooth normal; `px`, `py`: how the place changes to the next pixels; `dx`, `dy`: how the pair does. */
fn gradientsOf( n: vec3f, px: vec3f, py: vec3f, dx: vec2f, dy: vec2f ) -> Gradients {

	let rx = cross( py, n );
	let ry = cross( n, px );
	let area = dot( px, rx );
	let over = sign( area ) / max( abs( area ), 1e-12 );
	return Gradients( ( rx * dx.x + ry * dy.x ) * over, ( rx * dx.y + ry * dy.y ) * over );

}
