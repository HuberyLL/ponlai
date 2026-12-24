// needs: common.wgsl
// Fires and lamps: a few places that send light to every side, each with six maps of what stands
// round it. Declares its bindings itself, in the group of the sun.
//
// A flame's shadows are soft because parts of it light what others do not reach. So it is asked as a
// few places strewn over it, the way the sun is asked as a few directions over its disc.

/** `top`: how much of its light goes straight up or down, against what goes to a side; `light`: what it
 * brings to a card a metre off to the side, as in `Map`; `apart`: how far the next place of the same lamp lies, metres. */
struct LampPlace { at: vec3f, top: f32, light: vec3f, apart: f32 }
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

/** How much of one place is seen from another, 0 to 1. `g`: the way its own triangle faces. */
fn lampSeen( i: u32, p: vec3f, g: vec3f ) -> f32 {

	let v = p - lamps.all[ i ].at;
	let a = abs( v );
	let axis = select( select( 2u, 1u, a.y >= a.z ), 0u, a.x >= a.y && a.x >= a.z );
	let u = ( axis + 1 ) % 3;
	let w = ( axis + 2 ) % 3;
	let away = 1 / max( a[ axis ], 1e-3 );
	let st = ( vec2f( v[ u ], v[ w ] ) * ( away * lamps.wide ) * 0.5 + 0.5 ) * lamps.size - 0.5;
	let whole = floor( st );
	let f = st - whole;
	let there = textureGather( lampMaps, lampTaps, ( whole + 1 ) / lamps.size, i * 6 + axis * 2 + select( 0u, 1u, v[ axis ] < 0 ) ) / lamps.near;
	// (one over the distance changes evenly across the picture of a flat thing: so the four texels round
	// the place are judged against its own plane, as the sun's are)
	let facing = dot( g, v );
	let lean = vec2f( g[ u ], g[ w ] ) * ( 2 / ( lamps.size * lamps.wide ) * select( - 1.0, 1.0, facing > 0 ) / max( abs( facing ), 0.04 * length( v ) ) );
	let low = away - dot( lean, f );
	let own = max( vec4f( low + lean.y, low + lean.x + lean.y, low + lean.x, low ), vec4f( 1e-3 ) );
	return blended( select( vec4f( 0 ), vec4f( 1 ), there <= own * ( 1 + 0.6 / lamps.size + 0.003 * own ) ), f );

}
