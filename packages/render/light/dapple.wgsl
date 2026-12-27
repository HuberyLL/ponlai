// needs: common.wgsl, landed.wgsl
// How much of the sun's disc is seen past the crowns, on a few sheets one above the other.
//
// A spot of light under a tree is an image of the sun, and its edge is as wide as the crown is far.
// The maps give the crown's leaves once for each direction, sharp, so a place that asks them alone
// shows the grain of all those edges. On a sheet the answers of neighbours are blended, as the light
// itself is; a place under it reads the sheet and asks the maps only for what stands in between.
//
// The sheets follow the land (land.wgsl), or none would hang over a hillside where a wood stands on it.
//
// The light spreads on its way down from the sheet, as wide as the disc: so a sheet tells what comes
// through it to a place this far under it, which is where its readers stand on average (sun.wgsl).
const UNDER = 5.0;     // metres along the light

struct One { level: u32, first: u32, row: u32, size: u32, spread: f32 }     // first: which of its sheets are drawn, four of them; row: the first of those that are drawn now, of `size`; spread: soften.wgsl

@group( 0 ) @binding( 0 ) var<uniform> one: One;
@group( 0 ) @binding( 1 ) var<storage, read> falls: array<Fall>;
@group( 0 ) @binding( 2 ) var maps: texture_depth_2d_array;
@group( 0 ) @binding( 3 ) var<storage, read> suns: array<Map>;
@group( 0 ) @binding( 4 ) var taps: sampler;
@group( 0 ) @binding( 5 ) var drawn: texture_storage_2d<rgba16float, write>;     // the rows that are drawn now
@group( 0 ) @binding( 6 ) var<storage, read> lands: array<f32>;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) within: vec3u ) {

	let id = within + vec3u( 0, one.row, 0 );
	let fall = falls[ one.level ];
	let q = ( vec2f( id.xy ) + 0.5 ) / f32( one.size ) * 2 - 1;
	let line = fall.middle.xyz + fall.across.xyz * q.x - fall.up.xyz * q.y;
	let directions = u32( fall.toward.w );
	let down = UNDER * fall.toward.y;
	let lowest = fall.across.w + landed( vec2f( q.x, - q.y ), one.level ) + LOWEST * fall.toward.y;
	var open = vec4f( 0 );
	for ( var k = 0u; k < 4; k ++ ) {

		let height = lowest + fall.up.w * f32( one.first + k );
		let p = line + fall.toward.xyz * ( ( height - line.y ) / fall.toward.y );
		for ( var i = 0u; i < directions; i ++ ) {

			let layer = one.level * directions + i;
			let toward = suns[ layer ].toward.xyz;
			let at = mapped( suns[ layer ], p - fall.toward.xyz * UNDER + toward * ( down / toward.y ) );
			open[ k ] += select( 1.0, seen( maps, taps, suns[ layer ], layer, at, vec4f( 0, 1, 0, WIDE ) ), holds( at ) );

		}

	}
	textureStore( drawn, within.xy, open / f32( directions ) );

}
