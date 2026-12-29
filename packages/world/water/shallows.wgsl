// needs: sea.wgsl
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

/** Where a cubic B-spline between four cells in a row is read at two places instead, each a mean of two that the card takes by itself, and how much each counts ( Sigg and Hadwiger, GPU Gems 2, 2005 ). `f`: how far past the second cell. */
struct Splined { at: vec2f, much: vec2f }
fn splined( f: f32 ) -> Splined {

	let g = 1 - f;
	let w = vec4f( g * g * g, 3 * f * f * f - 6 * f * f + 4, 3 * g * g * g - 6 * g * g + 4, f * f * f ) / 6;
	let much = vec2f( w.x + w.y, w.z + w.w );
	return Splined( vec2f( -1, 1 ) + vec2f( w.y, w.w ) / much, much );

}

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
		let i = floor( p );
		let a = splined( p.x - i.x );
		let b = splined( p.y - i.y );
		let x = ( i.x + 0.5 + a.at ) / f32( n );
		let y = ( i.y + 0.5 + b.at ) / f32( n );
		var flow = vec4f( 0 );
		for ( var v = 0; v < 2; v ++ ) { for ( var u = 0; u < 2; u ++ ) { flow += a.much[ u ] * b.much[ v ] * textureSampleLevel( flows, evenly, vec2f( x[ u ], y[ v ] ), k, 0 ); } }
		let uv = ( p + 0.5 ) / f32( n );
		let lean = textureSampleLevel( leans, evenly, uv, k, 0 );
		let own = textureLoad( leans, vec2i( clamp( floor( p + 0.5 ), vec2f( 0 ), vec2f( f32( n ) - 1 ) ) ), k, 0 ).w;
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
		if ( river > 0.5 ) { o.stirs += share * textureSampleLevel( stirred, evenly, uv, k, 0 ).x; }
		o.part += share;

	}
	let one = 1 / max( o.part, 1e-4 );
	return Shallow( o.high * one, o.deep * one, o.runs * one, o.leans * one, o.rises * one, o.breaks * one, o.river * one, o.stirs * one, o.part );

}
