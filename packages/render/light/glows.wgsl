// needs: common.wgsl, volume.wgsl, levels.wgsl, floor.wgsl
// What glows all over, plants and shining water, as many small lights. Stands in for lamps.wgsl and
// answers the same questions; which light tells where: Glows.ts.
//
// A patch of glowing skin is one light. There are far too many of them for maps of what stands round each. But
// each is wide for how near it is to what it lights, so its shadows have no edges, and the cells that know what
// stands where are fine enough: the way to a light is followed through these.

/** `wide`: what a card gets falls off as one over the square of the distance and of this; `light`: what it brings to
 * a card a metre off on its brightest side, as in `Map`; `reach`: how far the thing it belongs to goes on round it; 0
 * for a flat square of shining water, below 0 for one of a carpet: that is what stands among its leaves gets (`lampSheds`);
 * `sends`: what part of that light goes along a direction, nine numbers (Glows.ts), never below 0; `of_`: what kind of thing that is, in the first eight bits, and which one (common.wgsl `glowingAs`). */
struct Glow { at: vec3f, wide: f32, light: vec3f, reach: f32, sends: vec3u, of_: u32 }

@group( 2 ) @binding( 17 ) var<storage, read> glows: array<Glow>;
// The ground is cut into squares, and for each there is a list of lights: what is near by patches, what is further
// off by the handful, by the plant and by many plants. The corner of all squares and how wide one is, metres; how many there are along x and along z;
// the list for a ray through the air, where it begins and how many it holds; then the same two for each square, and the lists.
@group( 2 ) @binding( 18 ) var<storage, read> glowLists: array<u32>;
@group( 1 ) @binding( 2 ) var stops: texture_3d<f32>;       // as in walk.wgsl

const LAMPS = 192u;
/** How high a carpet of moss, fallen leaves and grass stands over the leaves of it that shine; and how far among the
 * others these shine; metres. */
const HAND = 0.085;
const FINGER = 0.04;
const LISTS = 8u;

fn lampsAlong() -> vec2u { return vec2u( glowLists[ 5 ], glowLists[ 6 ] ); }

/** (`shake`: from one square to the next the lists change little, and chance blends that little over a square) */
fn lampsAt( p: vec3f, shake: vec2f ) -> vec2u {

	let q = floor( ( p.xz - vec2f( bitcast<f32>( glowLists[ 0 ] ), bitcast<f32>( glowLists[ 1 ] ) ) ) / bitcast<f32>( glowLists[ 2 ] ) + shake - 0.5 );
	// (outside all squares the nearest one's list serves: Glows.ts)
	let c = vec2u( clamp( q, vec2f( 0 ), vec2f( vec2u( glowLists[ 3 ], glowLists[ 4 ] ) ) - 1 ) );
	let at = LISTS + 2 * ( c.y * glowLists[ 3 ] + c.x );
	return vec2u( glowLists[ at ], glowLists[ at + 1 ] );

}

fn lampNth( k: u32 ) -> u32 { return glowLists[ k ]; }
fn lampIsOf( i: u32, copy: u32 ) -> bool { return glows[ i ].of_ >> 8 == copy; }

fn lampAt( i: u32 ) -> vec3f { return glows[ i ].at; }
fn lampWide( i: u32 ) -> f32 { return glows[ i ].wide; }
fn lampSends( i: u32 ) -> vec3f { return glows[ i ].light; }
fn lampAlong( i: u32, d: vec3f ) -> f32 { return sending( glows[ i ].sends, d ); }

/** Where on a light its light comes from, as a place sees it. A bud's comes from its middle. Shining water and moss lie in flat
 * squares, and what stands in them is nearer to them than they are wide: over a square its light comes from right below,
 * beside it from its middle. (Asked from their middles, a leaf a finger over the water gets a fifth of its light; this
 * way the squares together are within a twentieth of a whole sheet, however near the place is.) */
fn lampFrom( i: u32, p: vec3f ) -> vec3f {

	let own = glows[ i ];
	if ( own.reach > 0 ) { return own.at; }
	let v = own.at.xz - p.xz;
	let e = dot( v, v ) / ( own.wide * own.wide );
	let q = p.xz + v * ( 1 - 1 / ( 1 + e * e * e * e ) );
	return vec3f( q.x, own.at.y, q.y );

}

/** (two times: a byte tells of numbers from - 1 to 1) */
fn sending( s: vec3u, d: vec3f ) -> f32 {

	let first = unpack4x8snorm( s.x );
	let twos = vec4f( d.x * d.y, d.y * d.z, d.x * d.z, d.y * d.y - 1.0 / 3 );
	return 2 * max( first.x + dot( first.yzw, d ) + dot( unpack4x8snorm( s.y ), twos ) + unpack4x8snorm( s.z ).x * ( d.x * d.x - d.z * d.z ), 0 );

}

/** What it brings to a thing there that faces `n` ( 0: to the mean of its two sides ), nothing standing between: from where
 * it lies, and from all round as far as the thing is among the shining leaves of a carpet: a leaf, or the soil; a stone there
 * pushes them aside. `sends` tells only of what leaves the carpet, and half of its light does not. The shining leaves are all
 * round, but the higher a leaf stands the more of them lie below it, and one on top is lit from below alone; the soil has them
 * all over it. (0.4 and 0.7: as rays through the carpet's leaves have it) */
fn lampSheds( i: u32, p: vec3f, n: vec3f, kind: u32 ) -> Shed {

	let own = glows[ i ];
	let wide = own.wide * own.wide;
	let to = own.at - p;
	let off = dot( to.xz, to.xz );
	var from_ = to;
	var soft = wide;
	var amid = 0.0;       // how far it is among them, 0 to 1
	var round = vec2f( 0 );
	if ( own.reach <= 0 ) {

		// (as `lampFrom`)
		let e = off / wide;
		let e2 = e * e;
		let near = 1 - 1 / ( 1 + e2 * e2 );
		from_ = vec3f( to.x * near, to.y, to.z * near );
		soft = 0.7 * wide;
		let h = - to.y / HAND;
		let spreads = wide + 4 * FINGER * FINGER;     // twice the mean square of the way its light goes among the leaves
		if ( own.reach < 0 && abs( h ) < 1 && off < 5 * spreads && ( kind & ( THICK | GROUND ) ) != THICK && ( kind & HIGH ) == 0 ) {

			amid = exp( - 2 * off / spreads ) * ( 1 - h * h );
			let above = select( - 0.7 * h, 1, ( kind & GROUND ) > 0 ) * n.y;
			round = vec2f( 1 + above, 1 - above ) * ( - own.reach * amid * ( 1 - 0.4 * abs( h ) ) / spreads );

		}

	}
	let square = dot( from_, from_ );
	let far = sqrt( max( square, 1e-6 ) );
	let toward = from_ / far;
	return Shed( toward, far, own.light * ( sending( own.sends, - toward ) * ( 1 - amid ) / ( square + soft ) ), own.light * round.x, own.light * round.y );

}

/** How much of a light is seen from a place, 0 to 1: past what stands in the cells between, and over the ground. What
 * the thing it belongs to hides of it is told by `sends`: as near to it as that goes on, only what does not glow counts,
 * the grass at a bud's foot; and for a carpet nothing that is as low as that does, for what stands in it is told of too. */
fn lampOpen( i: u32, p: vec3f, by: vec3f, g: vec4f, amid: bool, spot: vec2f, shake: vec3f ) -> f32 {

	let own = glows[ i ];
	let from_ = lampFrom( i, p );
	let ahead = normalize( from_ - p );
	let u = normalize( cross( select( vec3f( 0, 1, 0 ), vec3f( 1, 0, 0 ), abs( ahead.y ) > 0.99 ), ahead ) );
	let turn = spot.y * 2 * PI;
	var to = from_ + ( u * cos( turn ) + cross( ahead, u ) * sin( turn ) ) * ( own.wide * sqrt( spot.x ) );
	to.y = max( to.y, own.at.y );
	// (a cell off the place's own surface, or it would stand in its own light; a leaf is a small part of what its cell
	// stops, and its neighbours there do stand before it)
	let finest = volume.levels[ min( levelOf( p ), LEVELS - 1 ) ].w;
	let start = p + g.xyz * select( select( - finest, finest, dot( g.xyz, ahead ) > 0 ), 0, amid );
	let way = to - start;
	let far = length( way );
	let d = normalize( way );
	var stopped = 0.0;
	var t = finest * shake.x;
	for ( var k = 0u; k < 64 && t < far; k ++ ) {

		// (coarser cells midway, where both ends are far)
		let q = start + d * t;
		let wide = 0.1 * min( t, far - t );
		var level = 0u;
		while ( level < LEVELS - 1 && ( volume.levels[ level ].w < wide || inside( level, q ) < 0 ) ) { level ++; }
		let size = volume.levels[ level ].w;
		let cell = ( q - volume.levels[ level ].xyz ) / size;
		if ( all( cell >= volume.begins[ level ].xyz ) && all( cell < volume.ends[ level ].xyz ) ) {

			let place = stopsAt( level, vec3u( cell ) );
			let low = textureLoad( stops, place + LOW_THINGS, 0 );
			// (a cell tells of all that is in it, and a thin carpet is spread over its whole height: one that begins
			// in the carpet counts for nothing)
			let foot = q.y - fract( cell.y ) * size;
			let within = ( far - t < 1 && foot < min( floorAt( q ) + 0.035, own.at.y ) + HAND ) || ( far - t < 1.5 * size && foot < own.at.y );
			let near = select( far - t < own.reach, within, own.reach < 0 );
			stopped += length( d * depthTold( textureLoad( stops, place, 0 ).xyz ) ) + length( d * depthTold( low.xyz ) ) * ( 1 - select( 0, select( low.w, 1, own.reach < 0 ), near ) );

		}
		if ( stopped > 6 || q.y < floorAt( q ) - 0.02 ) { return 0; }
		t += size;

	}
	return exp( - stopped );

}
