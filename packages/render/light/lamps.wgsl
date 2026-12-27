// needs: common.wgsl
// Fires and lamps: flames that send light to every side. Declares its bindings itself, in the group of
// the sun. (What glows all over, glows.wgsl, stands in for it and answers the same questions.)
//
// A flame is as large as a hand or an arm, so its shadows are soft: parts of it light what others do not
// reach. It is therefore told as a few places strewn over it, each a small disc of light. Whoever asks
// picks some of all the places there are, the more often the more light they bring if nothing stands
// between (Shirley, Wang and Zimmerman, Monte Carlo Techniques for Direct Lighting Calculations, 1996), and
// asks a map of what stands round the flame whether the way is open. So the work does not grow with the
// number of flames, and chance decides nothing but the edge of a shadow.
//
// A torch has one map, drawn from its middle, and the way to one spot of each place is followed through it (as
// Unreal Engine 5 does: Shadow Map Ray Tracing). That lets light through where small things lie close to one
// another: what a leaf hides from the middle is not known, and a spot beside it may look past the leaf. A fire on
// the ground, among grass and moss, therefore has many maps, and each answers for the places round it as it sees.
// What hangs in the air and is long has a few, and the ways to its places are followed as to a torch: else a third of
// its light would go out at once when a stem comes before one of them.
//
// The maps are of things at rest. What the wind has brought before a lamp is looked for where it rests, as the sun's
// maps are asked (sun.wgsl `aside`). Whoever asks says how far the wind moves what rests at a place, `blownAt`.

/** `top`: how much of its light goes straight up or down, against what goes to a side; `light`: what it
 * brings to a card a metre off to the side, as in `Map`; `apart`: how far the next place of the same flame
 * lies, metres; `eye`: whose maps know what stands round it. */
struct LampPlace { at: vec3f, top: f32, light: vec3f, apart: f32, eye: u32 }
/** Where six maps are drawn from, a square of `size` texels for each side: the first of them is the `first`
 * of its size, counted from `layer` on. They show leaves and all else that is thin; what is thick, stones and the ground,
 * has six of its own, half as wide, the layer and the first of which are `thick`: a leaf close to a flame hides what
 * lies behind it, and light would pass through a rock. `follows`: 1 where the
 * way to each place is followed, and not only asked for from here. */
struct LampEye { at: vec3f, size: f32, layer: u32, first: u32, thick: u32, follows: u32 }
/** `near`: the plane that is drawn as 1; `page`: how many texels across a layer is. */
struct Lamps { places: u32, near: f32, page: f32, all: array<LampPlace, 128>, eyes: array<LampEye, 64> }

@group( 2 ) @binding( 17 ) var<uniform> lamps: Lamps;
@group( 2 ) @binding( 18 ) var lampMaps: texture_depth_2d_array;     // near over the distance along the side's axis: 0 is without end

/** As many at the most light one place. */
const LAMPS = 128u;

/** The list of those that light a place, and of those a ray through the air passes: where it begins and how
 * many it holds; and which lamp such a one of a list is. */
fn lampsAt( p: vec3f, shake: vec2f ) -> vec2u { return vec2u( 0, lamps.places ); }
fn lampsAlong() -> vec2u { return vec2u( 0, lamps.places ); }
fn lampNth( k: u32 ) -> u32 { return k; }

/** Whether it is a part of the thing it is asked for (common.wgsl `glowingAs`), which knows its own light already. */
fn lampIsOf( i: u32, copy: u32 ) -> bool { return false; }

/** Where it is, half how wide, what it brings to a card a metre off to the side it sends the most to, and what part
 * of that goes along a direction. */
fn lampAt( i: u32 ) -> vec3f { return lamps.all[ i ].at; }
fn lampWide( i: u32 ) -> f32 { return 0.5 * lamps.all[ i ].apart; }
fn lampSends( i: u32 ) -> vec3f { return lamps.all[ i ].light; }
fn lampAlong( i: u32, d: vec3f ) -> f32 {

	let top = lamps.all[ i ].top;
	return sqrt( 1 - d.y * d.y * ( 1 - top * top ) );

}

/** What one of them brings to a thing there that faces `n`, nothing standing between; nothing stands among flames. */
fn lampSheds( i: u32, p: vec3f, n: vec3f, kind: u32 ) -> Shed {

	let own = lamps.all[ i ];
	let to = own.at - p;
	let metres = length( to );
	// (within a flame it is as bright as the flame, however near the next place)
	let far = max( metres, own.apart );
	return Shed( to / max( metres, 1e-3 ), max( metres, 1e-3 ), own.light * ( lampAlong( i, to / far ) / ( far * far ) ), vec3f( 0 ), vec3f( 0 ) );

}

/** How wide the disc is that a place stands for, in gaps between places: measured against a whole flame. */
const DISC_OF_PLACE = 0.55;

/** The stretches a way to a lamp is followed in: so many from the place asked, short ones first, up to the last
 * bit before the lamp; then that bit, cut at so many metres before the spot. */
const STRETCHES = 5u;
const BEFORE = array<f32, 4>( 0.4, 0.15, 0.08, 0.03 );

/** How far from an eye the thing is that one of its maps shows toward `q`, if it stands before the surface `g` (common.wgsl
 * `surface`) of the place at `v`, both as seen from the eye; ENDLESS if nothing does. `shake`: chance, which draws the
 * texels soft. */
const ENDLESS = 1e9;
fn standsBefore( own: LampEye, thick: bool, q: vec3f, v: vec3f, g: vec4f, shake: vec2f ) -> f32 {

	let size = own.size * select( 1, 0.5, thick );
	let wide = 1 - 2 / size;                        // a side's picture leaves a texel free all round
	let across = u32( lamps.page / size );
	let a = abs( q );
	let axis = select( select( 2u, 1u, a.y >= a.z ), 0u, a.x >= a.y && a.x >= a.z );
	let aside = vec2f( q[ ( axis + 1 ) % 3 ], q[ ( axis + 2 ) % 3 ] ) / max( a[ axis ], 1e-4 );
	let texel = clamp( floor( ( aside * wide * 0.5 + 0.5 ) * size + shake - 0.5 ), vec2f( 0 ), vec2f( size - 1 ) );
	let tile = select( own.first, own.thick & 65535, thick ) + axis * 2 + select( 0u, 1u, q[ axis ] < 0 );
	let there = textureLoad( lampMaps, vec2u( texel ) + vec2u( tile % across, tile / across % across ) * u32( size ), select( own.layer, own.thick >> 16, thick ) + tile / ( across * across ), 0 ) / lamps.near;
	let middle = ( ( texel + 0.5 ) / size * 2 - 1 ) / wide;
	var d = vec3f( select( 1.0, - 1.0, q[ axis ] < 0 ) );
	d[ ( axis + 1 ) % 3 ] = middle.x;
	d[ ( axis + 2 ) % 3 ] = middle.y;
	// (one over the distance along an axis changes evenly across the picture of a flat thing: so what a texel
	// shows is judged against the place's own plane there, and a leaf in the light never shades itself. And no
	// further from the place than its surface goes on: beside a leaf of moss stands another)
	let far = length( v );
	let long = length( d );
	let facing = dot( g.xyz, v );
	let steep = select( - 1.0, 1.0, facing > 0 ) / max( abs( facing ), 0.04 * far );
	let plane = clamp( dot( g.xyz, d ) * steep, long / ( far + g.w ), long / max( far - g.w, 1e-3 ) );
	return select( ENDLESS, long / there, there > plane * ( 1 + min( 0.6 / size + 0.003 * plane, apartOf( g ) * plane ) ) );

}

/** So near the place that asks, metres, things move as it does itself. */
const AS_ONE = 0.3;

/** Whether the way from a place to a lamp is open: 1 or 0. `by`: how far the wind has moved the place from where it rests; `g`: its own surface as it rests (common.wgsl `surface`), all nought in
 * the air; `amid`: whether it is one of many small things that fill the air round it, a tree's leaves (that is of use
 * to glows.wgsl alone); `spot`: chance, which spot of the lamp is asked; `shake`: chance too, which draws the maps' texels
 * soft and the stretches of a way as one.
 *
 * What stands near a flame hides other things from a spot than from the eye, a hand off or, in what is long, an arm.
 * So where a flame hangs in the air, the map is read where the way itself runs, stretch by stretch; and
 * what it shows there is in the way if it stands as far from the eye as that stretch. */
fn lampOpen( i: u32, p: vec3f, by: vec3f, g: vec4f, amid: bool, spot: vec2f, shake: vec3f ) -> f32 {

	let place = lamps.all[ i ];
	let own = lamps.eyes[ place.eye ];
	let v = p - own.at;
	if ( own.follows == 0 ) {

		if ( standsBefore( own, true, v, v, g, shake.xy ) < ENDLESS ) { return 0; }
		// (what is thin has moved: first how far off it stands, then where that rests)
		let there = standsBefore( own, false, v, v - by, g, shake.xy );
		let part = select( 0.5, min( there / max( length( v ), 1e-3 ), 1 ), there < ENDLESS );
		let off = mix( by, blownAt( own.at + v * part ), min( length( v ) * ( 1 - part ) / AS_ONE, 1 ) );
		return select( 0.0, 1.0, standsBefore( own, false, v * part - off, v - by, g, shake.xy ) == ENDLESS );

	}
	let ahead = normalize( place.at - p );
	let u = normalize( cross( select( vec3f( 0, 1, 0 ), vec3f( 1, 0, 0 ), abs( ahead.y ) > 0.99 ), ahead ) );
	let turn = spot.y * 2 * PI;
	let way = place.at + ( u * cos( turn ) + cross( ahead, u ) * sin( turn ) ) * ( DISC_OF_PLACE * place.apart * sqrt( spot.x ) ) - p;
	let far = max( length( way ), 1e-3 );
	let closest = - dot( v, way ) / ( far * far );      // where the way passes nearest the eye
	let last = min( far, 1 ) / far;
	var from_ = 0.0;
	var off = length( v );
	for ( var k = 0u; k < STRETCHES + 3; k ++ ) {

		let u = f32( k + 1 ) / f32( STRETCHES );
		let to = select( 1 - BEFORE[ max( k + 1, STRETCHES ) - STRETCHES ] * last, u * u * ( 1 - BEFORE[ 0 ] * last ), k < STRETCHES );
		let next = length( v + way * to );
		let q = v + way * mix( from_, to, shake.z );
		let near = length( v + way * clamp( closest, from_, to ) );
		let most = max( off, next );
		let blown = mix( by, blownAt( own.at + q ), min( length( q - v ) / AS_ONE, 1 ) );
		for ( var s = 0u; s < 2; s ++ ) {

			// (what it shows is the side toward the lamp: the thing goes on behind it)
			let thick = s == 1;
			let shown = standsBefore( own, thick, select( q - blown, q, thick ), select( v - by, v, thick ), g, shake.xy );
			if ( shown < most + 0.003 && shown > near - 0.25 * ( most - near ) ) { return 0; }

		}
		from_ = to;
		off = next;

	}
	return 1;

}
