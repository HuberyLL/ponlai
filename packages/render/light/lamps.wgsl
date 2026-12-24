// needs: common.wgsl
// Fires and lamps: a few places that send light to every side, each with six maps of what stands
// round it. Declares its bindings itself, in the group of the sun.
//
// A flame's shadows are soft because parts of it light what others do not reach. So it is asked as a
// few places strewn over it, the way the sun is asked as a few directions over its disc.

/** `top`: how much of its light goes straight up or down, against what goes to a side; `light`: what it
 * brings to a card a metre off to the side, as in `Map`; `apart`: how far the next place of the same lamp lies,
 * metres; `mates`: how many of the places from here on are the same lamp's, on the first of them. */
struct LampPlace { at: vec3f, top: f32, light: vec3f, apart: f32, mates: u32 }
/** `size`: how many texels across a map is; `near`: the plane that is drawn as 1; `wide`: a side's picture is this much of its map. */
struct Lamps { places: u32, size: f32, near: f32, wide: f32, all: array<LampPlace, 32> }

@group( 2 ) @binding( 17 ) var<uniform> lamps: Lamps;
@group( 2 ) @binding( 18 ) var lampMaps: texture_depth_2d_array;     // near over the distance along the side's axis: 0 is without end
@group( 2 ) @binding( 19 ) var lampTaps: sampler;

/** What one place brings to a card that faces it, nothing standing between. */
fn lampLight( i: u32, p: vec3f ) -> vec3f {

	let own = lamps.all[ i ];
	let v = p - own.at;
	// (within a flame it is as bright as the flame, however near the next place)
	let far = max( dot( v, v ), own.apart * own.apart );
	return own.light * ( sqrt( 1 - v.y * v.y / far * ( 1 - own.top * own.top ) ) / far );

}

/** The four texels round a direction in a place's maps. `there`: one over how far off each of them is, along
 * the axis of that side; `away`: the same of the spot asked; `f`: where it lies between them. */
struct Taps { there: vec4f, away: f32, f: vec2f, axis: u32 }

fn lampTapsAt( i: u32, v: vec3f ) -> Taps {

	let a = abs( v );
	let axis = select( select( 2u, 1u, a.y >= a.z ), 0u, a.x >= a.y && a.x >= a.z );
	let away = 1 / max( a[ axis ], 1e-3 );
	let st = ( vec2f( v[ ( axis + 1 ) % 3 ], v[ ( axis + 2 ) % 3 ] ) * ( away * lamps.wide ) * 0.5 + 0.5 ) * lamps.size - 0.5;
	let whole = floor( st );
	return Taps( textureGather( lampMaps, lampTaps, ( whole + 1 ) / lamps.size, i * 6 + axis * 2 + select( 0u, 1u, v[ axis ] < 0 ) ) / lamps.near, away, st - whole, axis );

}

/** What stands nearer to a place of a flame than so many gaps between its places, a log in the fire, hides it
 * as a whole: nothing is known of what lies behind. */
const CLOSE = 3.0;

/** `seen`: how much of a lamp's place is seen, 0 to 1; `close`: how much of it is hidden by what stands close to
 * it. `past`: the way from what hides the rest to the spot asked, over the way there from the lamp: a lamp moved
 * aside by a metre moves the shadow by so many. */
struct Met { seen: f32, close: f32, past: f32 }

/** What lies between one of a lamp's places and a spot. `g`: the way its own triangle faces. */
fn lampMet( i: u32, p: vec3f, g: vec3f ) -> Met {

	let v = p - lamps.all[ i ].at;
	let taps = lampTapsAt( i, v );
	// (one over the distance changes evenly across the picture of a flat thing: so the four texels round
	// the place are judged against its own plane, as the sun's are)
	let facing = dot( g, v );
	let lean = vec2f( g[ ( taps.axis + 1 ) % 3 ], g[ ( taps.axis + 2 ) % 3 ] ) * ( 2 / ( lamps.size * lamps.wide ) * select( - 1.0, 1.0, facing > 0 ) / max( abs( facing ), 0.04 * length( v ) ) );
	let low = taps.away - dot( lean, taps.f );
	let own = max( vec4f( low + lean.y, low + lean.x + lean.y, low + lean.x, low ), vec4f( 1e-3 ) );
	let free = select( vec4f( 0 ), vec4f( 1 ), taps.there <= own * ( 1 + 0.6 / lamps.size + 0.003 * own ) );
	let close = select( vec4f( 0 ), 1 - free, own * length( v ) < taps.there * ( CLOSE * lamps.all[ i ].apart ) );
	let rest = 1 - free - close;
	return Met( blended( free, taps.f ), blended( close, taps.f ), dot( ( taps.there / own - 1 ) * rest, vec4f( 1 ) ) / max( dot( rest, vec4f( 1 ) ), 1 ) );

}

fn lampSeen( i: u32, p: vec3f, g: vec3f ) -> f32 { return lampMet( i, p, g ).seen; }

/** Spots on the disc that a place stands for, and how wide that is, in gaps between places: measured against a whole flame. */
const SPOTS = 6u;
const DISC_OF_PLACE = 0.55;

/** How much is seen of a place as the small disc of light it stands for, past all that hides it from at least
 * `mid` before the spot (as `past` in `Met`): its one hard edge becomes a slope, and the edges of all of them
 * together a smooth one. What lies nearer to the spot, the ground it lies on above all, is left out: that
 * throws a sharp edge, and the place's middle alone tells it. */
fn lampOpen( i: u32, v: vec3f, past: f32, mid: f32 ) -> f32 {

	let d = normalize( v );
	let u = normalize( cross( select( vec3f( 0, 1, 0 ), vec3f( 1, 0, 0 ), abs( d.y ) > 0.99 ), d ) );
	let w = cross( d, u );
	let apart = lamps.all[ i ].apart;
	var hidden = 0.0;
	var known = 0.0;
	for ( var j = 0u; j < SPOTS; j ++ ) {

		let r = DISC_OF_PLACE * apart * past * sqrt( ( f32( j ) + 0.5 ) / f32( SPOTS ) );
		let a = ( f32( j ) + f32( i ) * 0.618034 ) * 2.399963;
		let taps = lampTapsAt( i, v + ( u * cos( a ) + w * sin( a ) ) * r );
		let hides = select( vec4f( 0 ), vec4f( 1 ), taps.there > vec4f( taps.away * ( 1 + mid ) ) );
		let close = select( vec4f( 0 ), hides, vec4f( taps.away * length( v ) ) < taps.there * ( CLOSE * apart ) );
		hidden += blended( hides - close, taps.f );
		known += 1 - blended( close, taps.f );

	}
	return 1 - hidden / max( known, 1e-3 );

}
