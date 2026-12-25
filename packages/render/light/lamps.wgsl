// needs: common.wgsl
// Fires and lamps: flames that send light to every side. Declares its bindings itself, in the group of
// the sun. (What glows all over, glows.wgsl, stands in for it and answers the same questions.)
//
// A flame is as large as a hand or an arm, so its shadows are soft: parts of it light what others do not
// reach. It is therefore told as a few places strewn over it, each a small disc of light. Whoever asks
// picks some of all the places there are, the more often the more light they bring if nothing stands
// between (Shirley, Wang and Zimmerman, Monte Carlo Techniques for Direct Lighting Calculations, 1996), and
// follows the way to one spot on the disc of each through a map of what stands round the flame (as Unreal
// Engine 5 does: Shadow Map Ray Tracing). So the work does not grow with the number of flames, and chance
// decides nothing but the edge of a shadow.

/** `top`: how much of its light goes straight up or down, against what goes to a side; `light`: what it
 * brings to a card a metre off to the side, as in `Map`; `apart`: how far the next place of the same flame
 * lies, metres; `eye`: whose maps know what stands round it. */
struct LampPlace { at: vec3f, top: f32, light: vec3f, apart: f32, eye: u32 }
/** Where six maps are drawn from, a square of `size` texels for each side: the first of them is the `first`
 * of its size, counted from `layer` on. `solid`: how thick the things are that lie right among the flames, metres,
 * a fire's logs; 0: it burns free. */
struct LampEye { at: vec3f, size: f32, layer: u32, first: u32, solid: f32 }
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

/** Whether it is a part of the thing it is asked for (common.wgsl `copyAt`), which knows its own light already. */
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

/** Where on it its light comes from, as a place sees it: a flame is many places already. */
fn lampFrom( i: u32, p: vec3f ) -> vec3f { return lampAt( i ); }

/** What one of them brings to a card that faces it, nothing standing between. */
fn lampLight( i: u32, p: vec3f ) -> vec3f {

	let own = lamps.all[ i ];
	let v = p - own.at;
	// (within a flame it is as bright as the flame, however near the next place)
	let far = max( length( v ), own.apart );
	return own.light * ( lampAlong( i, v / far ) / ( far * far ) );

}

/** How wide the disc is that a place stands for, in gaps between places: measured against a whole flame. */
const DISC_OF_PLACE = 0.55;

/** The stretches a way to a lamp is followed in: so many from the place asked, short ones first, up to the last
 * bit before the lamp; then that bit, cut at so many metres before the spot. The last is the spot itself. */
const STRETCHES = 5u;
const BEFORE = array<f32, 6>( 0.4, 0.15, 0.08, 0.03, 0, 0 );

/** Whether the way from a place to a lamp is open: 1 or 0. `g`: the way the place's own triangle faces, nought in
 * the air; `amid`: whether it is one of many small things that fill the air round it, a tree's leaves (that is of use
 * to glows.wgsl alone); `spot`: chance, which spot of the lamp is asked; `shake`: chance too, which draws the maps' texels
 * soft and the stretches of a way as one.
 *
 * The maps are seen from the eye, a hand off the spot at the most. What stands near the lamp hides other things
 * from the spot than from the eye, so the maps are read where the way itself runs, stretch by stretch; and what
 * a map shows there is in the way if it stands as far from the eye as that stretch. Among a fire's logs the ends
 * of a stretch lie in all directions from the eye: there one point of it is asked whether it lies in a log. */
fn lampOpen( i: u32, p: vec3f, g: vec3f, amid: bool, spot: vec2f, shake: vec3f ) -> f32 {

	let place = lamps.all[ i ];
	let own = lamps.eyes[ place.eye ];
	let ahead = normalize( place.at - p );
	let u = normalize( cross( select( vec3f( 0, 1, 0 ), vec3f( 1, 0, 0 ), abs( ahead.y ) > 0.99 ), ahead ) );
	let turn = spot.y * 2 * PI;
	let v = p - own.at;
	let way = place.at + ( u * cos( turn ) + cross( ahead, u ) * sin( turn ) ) * ( DISC_OF_PLACE * place.apart * sqrt( spot.x ) ) - p;
	let far = max( length( way ), 1e-3 );
	let closest = - dot( v, way ) / ( far * far );      // where the way passes nearest the eye
	// (one over the distance along an axis changes evenly across the picture of a flat thing: so what a texel
	// shows is judged against the place's own plane there, and a leaf in the light never shades itself)
	let facing = dot( g, v );
	let steep = select( - 1.0, 1.0, facing > 0 ) / max( abs( facing ), 0.04 * length( v ) );
	let last = min( far, 1 ) / far;
	let wide = 1 - 2 / own.size;                        // a side's picture leaves a texel free all round
	let across = u32( lamps.page / own.size );
	var from_ = 0.0;
	var off = length( v );
	for ( var k = 0u; k < STRETCHES + select( 3u, 5u, own.solid > 0 ); k ++ ) {

		let u = f32( k + 1 ) / f32( STRETCHES );
		let to = select( 1 - BEFORE[ max( k + 1, STRETCHES ) - STRETCHES ] * last, u * u * ( 1 - BEFORE[ 0 ] * last ), k < STRETCHES );
		let next = length( v + way * to );
		let q = v + way * mix( from_, to, shake.z );
		let a = abs( q );
		let axis = select( select( 2u, 1u, a.y >= a.z ), 0u, a.x >= a.y && a.x >= a.z );
		let aside = vec2f( q[ ( axis + 1 ) % 3 ], q[ ( axis + 2 ) % 3 ] ) / max( a[ axis ], 1e-4 );
		let texel = clamp( floor( ( aside * wide * 0.5 + 0.5 ) * own.size + shake.xy - 0.5 ), vec2f( 0 ), vec2f( own.size - 1 ) );
		let tile = own.first + axis * 2 + select( 0u, 1u, q[ axis ] < 0 );
		let there = textureLoad( lampMaps, vec2u( texel ) + vec2u( tile % across, tile / across % across ) * u32( own.size ), own.layer + tile / ( across * across ), 0 ) / lamps.near;
		let middle = ( ( texel + 0.5 ) / own.size * 2 - 1 ) / wide;
		var d = vec3f( select( 1.0, - 1.0, q[ axis ] < 0 ) );
		d[ ( axis + 1 ) % 3 ] = middle.x;
		d[ ( axis + 2 ) % 3 ] = middle.y;
		let plane = max( dot( g, d ) * steep, 0 );
		if ( there > plane * ( 1 + 0.6 / own.size + 0.003 * plane ) ) {

			let shown = length( d ) / there;
			let near = length( v + way * clamp( closest, from_, to ) );
			let most = max( off, next );
			// (what it shows is the side toward the lamp: the thing goes on behind it)
			let passes = ( shown < most + 0.003 ) && ( shown > near - 0.25 * ( most - near ) );
			let behind = length( q ) - shown;
			let lies = ( behind > 0.002 ) && ( behind < own.solid );
			if ( select( passes, lies, own.solid > 0 && k > STRETCHES ) ) { return 0; }

		}
		from_ = to;
		off = next;

	}
	return 1;

}
