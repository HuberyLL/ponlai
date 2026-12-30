// needs: frame.wgsl
// Which surface lies where: how much of each there is at a place, by how steep and wet it is, how deep in the wood and how
// near the sea. The ground is painted by it and the grass is sown by it, so that they agree.
const LAYERS = 11u;
const SAND = 0u; const WET = 1u; const PEBBLES = 2u; const GRAVEL = 3u; const SOIL = 4u; const WOOD = 5u; const TURF = 6u; const SCREE = 7u; const CLIFF = 8u; const LIME = 9u; const SEABED = 10u;
@group( 0 ) @binding( 9 ) var maps: texture_2d<f32>;            // open to the sky, wood, wet, and how dry, cold or burnt ( format.ts `climateOf` )
@group( 0 ) @binding( 11 ) var smoothly: sampler;
@group( 0 ) @binding( 13 ) var lottery: texture_2d<f32>;         // a square of lots, over and over
@group( 0 ) @binding( 14 ) var rolling: sampler;

fn lots( p: vec2i ) -> vec3f {

	let q = vec2u( p + 32768 );
	var h = ( q.x * 1597334677u ) ^ ( q.y * 3812015801u );
	h = ( h ^ ( h >> 15 ) ) * 2246822519u;
	let g = ( h * 3266489917u ) ^ ( h >> 13 );
	let k = ( g * 668265263u ) ^ ( g >> 15 );
	return vec3f( f32( h >> 8 ), f32( g >> 8 ), f32( k >> 8 ) ) / 16777216.0;

}
/** a number between 0 and 1 for each place of a grid, and smoothly between them */
fn mess( p: vec2f ) -> f32 {

	let i = floor( p );
	let f = p - i;
	return textureSampleLevel( lottery, rolling, ( i + f * f * ( 3 - 2 * f ) + 0.5 ) / vec2f( textureDimensions( lottery ) ), 0 ).x;

}
/** wandering between -1 and 1, over a few sizes from `long` down */
fn wander( p: vec2f, long: f32 ) -> f32 { return wanderSeen( p, long, 0 ); }
/** The same as seen by a pixel so many metres wide: what is finer than that is not there, for a pixel that hit now this and now that of it would flicker. */
fn wanderSeen( p: vec2f, long: f32, wide: f32 ) -> f32 {

	let left = 1 - smoothstep( vec3f( 0.3 ), vec3f( 0.9 ), wide / long * vec3f( 1, 2.13, 4.7 ) );
	var sum = 0.0;
	if ( left.x > 0 ) { sum += ( mess( p / long ) * 2 - 1 ) * 0.5 * left.x; }
	if ( left.y > 0 ) { sum += ( mess( p / long * 2.13 + 17.3 ) * 2 - 1 ) * 0.3 * left.y; }
	if ( left.z > 0 ) { sum += ( mess( p / long * 4.7 + 5.1 ) * 2 - 1 ) * 0.2 * left.z; }
	return sum;

}

/** What the years and the rain make of so much green: browner on dry backs, darker and bluer in wet hollows. */
fn greenOf( broad: f32, close: f32, wet: f32 ) -> vec3f {

	let dry = clamp( 0.42 + 0.62 * broad + 0.3 * close - 0.9 * ( wet - 0.3 ), 0.0, 1.0 );
	return mix( mix( vec3f( 0.74, 0.88, 0.95 ), vec3f( 1.3, 1.08, 1.05 ), min( dry * 1.6, 1.0 ) ), vec3f( 2.1, 1.38, 1.9 ), smoothstep( 0.6, 1.0, dry ) );

}

struct Shares { share: array<f32, LAYERS>, dry: f32, burnt: f32, snows: f32, bare: f32, soaked: f32, broad: f32, close: f32, small: f32, seen: vec4f }
/** How high snow stays all the year: where it is always cold, `climate` 0, from under the sea's height up. */
fn snowsFrom( climate: f32 ) -> f32 { return mix( frame.world.y, -900.0, smoothstep( 0.44, 0.06, climate ) ); }

/** `what`: how hard the rock is there, a lot of its bed's own, how loose the ground is, how wet; `wide`: how much of the ground a pixel sees, metres. */
fn sharesAt( at: vec3f, n: vec3f, what: vec4f, wide: f32 ) -> Shares {

	var o: Shares;
	let seen = textureSampleLevel( maps, smoothly, at.xz / ( 2 * frame.world.x ) + 0.5, 0 );
	let over = at.y - frame.lens.w;
	let broad = wanderSeen( at.xz, 90, wide );
	let close = wanderSeen( at.xz + 300, 11, wide );
	let small = wanderSeen( at.zx + 71, 2.3, wide );
	let ruffled = 0.5 * close + 0.35 * small;

	// ( rock comes out where nothing holds on; what is loose lies steeper than turf does )
	let bare = clamp( smoothstep( 0.8, 0.64, n.y + 0.05 * ruffled ) + smoothstep( 0.4, 0.15, what.z + 0.2 * ruffled ) * smoothstep( 0.93, 0.84, n.y ) * 0.9, 0.0, 1.0 );
	// ( a river has its stones with it as far as the sea: what the sand of the shore covers is the land beside it )
	let bed = smoothstep( 0.5, 0.88, what.w + 0.26 * ruffled ) * smoothstep( -1.8, -0.6, over );
	let shore = smoothstep( 3.4, 2.1, over + 0.9 * broad + 0.4 * ruffled ) * ( 1 - bed );
	let soaked = smoothstep( 0.55, 0.15, over + 0.12 * ruffled );
	let sunk = smoothstep( -0.6, -1.6, over + 0.3 * ruffled );
	let wood = smoothstep( 0.3, 0.72, seen.y + 0.34 * ruffled );
	let steep = smoothstep( 0.9, 0.8, n.y + 0.04 * ruffled );
	let worn = smoothstep( 0.25, 0.75, 0.55 * close + 0.45 * small - 0.1 + 0.4 * steep );

	o.share[ TURF ] = ( 1 - shore ) * ( 1 - bed ) * ( 1 - wood * 0.85 ) * ( 1 - 0.75 * worn );
	o.share[ WOOD ] = ( 1 - shore ) * ( 1 - bed ) * wood;
	o.share[ SOIL ] = ( 1 - shore ) * ( 1 - bed ) * worn * 0.8 * ( 1 - wood * 0.6 );
	o.share[ SCREE ] = ( 1 - shore ) * steep * smoothstep( 0.1, 0.6, close + 0.3 ) * 0.9;
	o.share[ PEBBLES ] = bed * ( 1 - 0.35 * smoothstep( 0.0, 0.5, small ) );
	o.share[ GRAVEL ] = bed * 0.7 * smoothstep( -0.1, 0.5, small );
	o.share[ SAND ] = shore * ( 1 - soaked );
	o.share[ WET ] = shore * soaked * ( 1 - sunk );
	o.share[ SEABED ] = sunk;
	// ( where it hardly rains nothing grows: sand lies there where the wind has brought it, and between that the stones it has left )
	let dry = smoothstep( 0.56, 0.68, seen.w + 0.054 * broad + 0.03 * ruffled );
	// ( and what fire has burnt is as bare, but the loose ground there is broken rock and ash )
	let burnt = smoothstep( 0.86, 0.95, seen.w + 0.03 * broad + 0.02 * ruffled );
	if ( dry > 0 ) {

		let blown = smoothstep( 0.3, 0.7, what.z + 0.15 * ruffled ) * ( 1 - bed );
		for ( var i = 0u; i < LAYERS; i ++ ) { if ( i != SEABED && i != WET ) { o.share[ i ] *= 1 - dry; } }
		o.share[ SAND ] += dry * ( 1 - sunk ) * ( 1 - soaked ) * mix( 0.45 + 0.3 * close, 1.0, blown ) * ( 1 - 0.8 * burnt );
		o.share[ GRAVEL ] += dry * ( 1 - sunk ) * ( 1 - blown ) * ( 0.6 - 0.3 * close );
		o.share[ SCREE ] += burnt * ( 1 - sunk ) * ( 1 - soaked ) * ( 0.65 + 0.4 * broad );

	}
	// ( and under the snow and between its last patches there are only stones )
	let snows = smoothstep( -260, 160, at.y - snowsFrom( seen.w ) + 160 * broad );
	if ( snows > 0 ) {

		for ( var i = 0u; i < LAYERS; i ++ ) { if ( i != SEABED && i != WET ) { o.share[ i ] *= 1 - snows; } }
		o.share[ SCREE ] += snows * ( 1 - sunk ) * ( 1 - soaked ) * 0.8;
		o.share[ GRAVEL ] += snows * ( 1 - sunk ) * ( 1 - soaked ) * ( 0.5 + 0.4 * close );

	}
	o.dry = dry;
	o.burnt = burnt;
	o.snows = snows;
	o.bare = bare;
	o.soaked = soaked;
	o.broad = broad;
	o.close = close;
	o.small = small;
	o.seen = seen;
	return o;

}
