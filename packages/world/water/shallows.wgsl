// How the water lies near the eye, where it really moves ( Shallows.ts ): windows of it one inside the other, the finest first. Past them, and
// from one to the other little by little, it is what sea.wgsl says.
struct Shallows {
	place: array<vec4f, 3>,     // of each: where its first corner lies, x and the world's -z; how wide a cell is; how much of it is shown
	side: vec4f,                // how many cells each has on a side; how many there are; how high the still water beside the eye stands; the seconds since the last picture
}
@group( 0 ) @binding( 50 ) var<uniform> shallows: Shallows;
@group( 0 ) @binding( 51 ) var flows: texture_2d_array<f32>;              // the surface over the still sea, run on under dry ground; how high it stands over the ground as these windows have it, less than 0 where none is; how it runs, x and z
@group( 0 ) @binding( 52 ) var leans: texture_2d_array<f32>;              // its slopes, x and z; how fast it rises; how much of it breaks, and 2 more where it is a river's

@group( 0 ) @binding( 58 ) var stirred: texture_2d_array<f32>;            // how much a river's water is stirred ( stirs.wgsl )

struct Shallow {
	high: f32,                  // over the still sea
	deep: f32,
	runs: vec2f,
	leans: vec2f,
	rises: f32,
	breaks: f32,
	river: f32,
	stirs: f32,                 // m²/s²
	part: f32,                  // how much of what lies here these windows tell; the rest is sea.wgsl's
}

/** How much of the water here takes in air and turns white, 0 to 1: where it breaks, and in a river where its whirls throw it up faster than it falls back, from about half a metre a
second on ( Brocchini and Peregrine, J. Fluid Mech. 449, 2001 ). */
fn whitens( w: Shallow ) -> f32 { return max( w.breaks, smoothstep( 0.45, 0.95, sqrt( w.stirs ) ) ); }

/** The weights of a cubic B-spline between four cells. */
fn splined( f: f32 ) -> vec4f { let g = 1 - f; return vec4f( g * g * g, 3 * f * f * f - 6 * f * f + 4, 3 * g * g * g - 6 * g * g + 4, f * f * f ) / 6; }

/** How much of a place each window tells: the finest that holds it most, towards its edge the next. */
fn sharesOf( at: vec2f ) -> vec3f {

	var out = vec3f( 0 );
	var left = 1.0;
	let n = shallows.side.x;
	for ( var k = 0; k < i32( shallows.side.y ); k ++ ) {

		let w = shallows.place[ k ];
		let p = ( vec2f( at.x, -at.y ) - w.xy ) / w.z / n;
		let edge = min( min( p.x, p.y ), min( 1 - p.x, 1 - p.y ) );
		let share = left * w.w * smoothstep( 0.02, 0.12, edge );
		out[ k ] = share;
		left -= share;

	}
	return out;

}

fn shallowAt( at: vec2f ) -> Shallow {

	var o = Shallow();
	let shares = sharesOf( at );
	let n = i32( shallows.side.x );
	for ( var k = 0; k < 3; k ++ ) {

		let share = shares[ k ];
		if ( share <= 0 ) { continue; }
		let w = shallows.place[ k ];
		let p = ( vec2f( at.x, -at.y ) - w.xy ) / w.z - 0.5;
		let i = vec2i( floor( p ) );
		let a = splined( p.x - floor( p.x ) );
		let b = splined( p.y - floor( p.y ) );
		var flow = vec4f( 0 );
		var lean = vec4f( 0 );
		for ( var v = 0; v < 4; v ++ ) { for ( var u = 0; u < 4; u ++ ) { flow += a[ u ] * b[ v ] * textureLoad( flows, clamp( i + vec2i( u, v ) - 1, vec2i( 0 ), vec2i( n - 1 ) ), k, 0 ); } }
		let e = clamp( i, vec2i( 0 ), vec2i( n - 2 ) );
		let c = vec2i( clamp( floor( p + 0.5 ), vec2f( 0 ), vec2f( f32( n ) - 1 ) ) );
		let f = p - floor( p );
		lean = mix( mix( textureLoad( leans, e, k, 0 ), textureLoad( leans, e + vec2i( 1, 0 ), k, 0 ), f.x ), mix( textureLoad( leans, e + vec2i( 0, 1 ), k, 0 ), textureLoad( leans, e + vec2i( 1, 1 ), k, 0 ), f.x ), f.y );
		let own = textureLoad( leans, c, k, 0 ).w;
		let river = select( 0.0, 1.0, own > 1.5 );
		// ( too wide a cell for a river: that is told by rivers.wgsl )
		if ( river > 0.5 && w.z > 0.5 ) { continue; }
		o.high += share * flow.x;
		o.deep += share * flow.y;
		o.runs += share * flow.zw;
		o.leans += share * lean.xy;
		o.rises += share * lean.z;
		o.breaks += share * clamp( own - 2 * river, 0.0, 1.0 );
		o.river += share * river;
		if ( river > 0.5 ) { o.stirs += share * mix( mix( textureLoad( stirred, e, k, 0 ).x, textureLoad( stirred, e + vec2i( 1, 0 ), k, 0 ).x, f.x ), mix( textureLoad( stirred, e + vec2i( 0, 1 ), k, 0 ).x, textureLoad( stirred, e + vec2i( 1, 1 ), k, 0 ).x, f.x ), f.y ); }
		o.part += share;

	}
	let one = 1 / max( o.part, 1e-4 );
	return Shallow( o.high * one, o.deep * one, o.runs * one, o.leans * one, o.rises * one, o.breaks * one, o.river * one, o.stirs * one, o.part );

}
