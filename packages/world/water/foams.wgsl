// needs: shallows.wgsl
// What foam and bubbles lie on the water near the eye, and how wet it has left the ground ( Foams.ts ): fields one inside the other, the finest
// first. Past them all, and where none is, both are nothing, and what others say of it counts: `frothPart` tells how much.
struct Froths {
	place: array<vec4f, 3>,     // of each: where its first corner lies, x and the world's -z; how wide a cell is; how much of it is shown
	late: vec4f,                // by how many seconds the picture is later than each; and how many cells each has on a side
}
@group( 0 ) @binding( 53 ) var<uniform> froths: Froths;
@group( 0 ) @binding( 54 ) var froth_map: texture_2d_array<f32>;          // cover, bubbles in the water, thickness, how white ( packages/render/sea/cover.wgsl )
@group( 0 ) @binding( 55 ) var wet_map: texture_2d_array<f32>;            // how much of a film still shines, how dark it is
@group( 0 ) @binding( 56 ) var froth_smooth: sampler;

/** How much of a place each field tells: the finest that holds it most, towards its edge the next. */
fn frothShares( at: vec2f ) -> vec3f {

	var out = vec3f( 0 );
	var left = 1.0;
	for ( var k = 0; k < 3; k ++ ) {

		let w = froths.place[ k ];
		if ( w.w <= 0 ) { continue; }
		let p = ( vec2f( at.x, -at.y ) - w.xy ) / ( w.z * froths.late.w );
		let share = left * w.w * smoothstep( 0.0, 0.12, min( min( p.x, p.y ), min( 1 - p.x, 1 - p.y ) ) );
		out[ k ] = share;
		left -= share;

	}
	return out;

}
/** How much of a place they tell at all; the rest is whoever's that tells of foam farther off. */
fn frothPart( at: vec2f ) -> f32 { return dot( frothShares( at ), vec3f( 1 ) ); }

/** How the water runs there that carries the foam: nowhere where none stands. */
fn frothRuns( at: vec2f ) -> vec2f {

	let n = shallows.side.x;
	for ( var k = 0; k < i32( shallows.side.y ); k ++ ) {

		let w = shallows.place[ k ];
		let p = ( vec2f( at.x, -at.y ) - w.xy ) / w.z - 0.5;
		if ( w.w <= 0 || any( p < vec2f( 0 ) ) || any( p >= vec2f( n - 1 ) ) ) { continue; }
		let i = vec2i( p );
		let f = p - floor( p );
		let flow = mix( mix( textureLoad( flows, i, k, 0 ), textureLoad( flows, i + vec2i( 1, 0 ), k, 0 ), f.x ), mix( textureLoad( flows, i + vec2i( 0, 1 ), k, 0 ), textureLoad( flows, i + vec2i( 1, 1 ), k, 0 ), f.x ), f.y );
		return flow.zw * smoothstep( 0.0, 0.01, flow.y );

	}
	return vec2f( 0 );

}

/** `frothAt` for whoever knows how the water runs there. */
fn frothOn( at: vec2f, runs: vec2f, wide: f32 ) -> vec4f {

	let shares = frothShares( at );
	var sum = vec4f( 0 );
	for ( var k = 0; k < 3; k ++ ) {

		if ( shares[ k ] <= 0 ) { continue; }
		let w = froths.place[ k ];
		// ( the foam moves in steps longer than a picture: it is as far on as the water has come since )
		let p = vec2f( at.x, -at.y ) - vec2f( runs.x, -runs.y ) * froths.late[ k ];
		sum += shares[ k ] * textureSampleLevel( froth_map, froth_smooth, ( p - w.xy ) / ( w.z * froths.late.w ), k, log2( max( wide / w.z, 1.0 ) ) );

	}
	return sum;

}
/** What lies on the water at a place, x and z, as the mean over so many metres: how much of it foam covers, the bubbles in the water, how thick the foam is, in layers that hide it, how white that is, 0 to 1. */
fn frothAt( at: vec2f, wide: f32 ) -> vec4f { return frothOn( at, frothRuns( at ), wide ); }

fn frothLot( p: vec2i ) -> f32 {

	var h = bitcast<u32>( p.x * 73856093 ) ^ bitcast<u32>( p.y * 19349663 );
	h = ( h ^ ( h >> 15 ) ) * 2246822519u;
	h = ( h ^ ( h >> 13 ) ) * 3266489917u;
	return f32( ( h ^ ( h >> 16 ) ) & 0xffff ) / 65535;

}
fn frothBlots( p: vec2f ) -> f32 {

	let i = vec2i( floor( p ) );
	let f = p - floor( p );
	let u = f * f * ( 3 - 2 * f );
	return mix( mix( frothLot( i ), frothLot( i + vec2i( 1, 0 ) ), u.x ), mix( frothLot( i + vec2i( 0, 1 ) ), frothLot( i + vec2i( 1, 1 ) ), u.x ), u.y ) - 0.5;

}
/** What the water has left on the ground at a place, x and z: how much of a film still shines on it, and how much of it is still dark. */
fn wetAt( at: vec2f ) -> vec2f {

	// ( water creeps on through sand, so the dark ends in blotches and not at the line of the last wave: packages/render/sea/washed.wgsl )
	const CREEPS = 0.3;
	let shares = frothShares( at );
	var own = vec2f( 0 );
	for ( var k = 0; k < 3; k ++ ) {

		if ( shares[ k ] <= 0 ) { continue; }
		let w = froths.place[ k ];
		let p = ( vec2f( at.x, -at.y ) - w.xy ) / ( w.z * froths.late.w );
		own += shares[ k ] * vec2f( textureSampleLevel( wet_map, froth_smooth, p, k, 0 ).x, textureSampleLevel( wet_map, froth_smooth, p, k, log2( max( CREEPS / w.z, 1.0 ) ) ).y );

	}
	if ( own.y <= 0.001 ) { return own; }
	let y = at / 1.6;
	let blots = 1.3 * ( frothBlots( y ) + 0.6 * frothBlots( 2 * y + 23.1 ) + 0.36 * frothBlots( 4 * y - 11.7 ) + 0.216 * frothBlots( 8 * y + 5.3 ) );
	return vec2f( own.x, smoothstep( 0.0, 1.0, own.y + 0.26 * blots * smoothstep( 0.0, 0.2, own.y ) ) );

}
