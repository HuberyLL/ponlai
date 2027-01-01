// sight.wgsl: a picture of the clouds that goes on from frame to frame. A frame looks at one texel of every tile of four by four, each time at
// another, and at a few more where the picture has only just come into sight ( pick.wgsl, glance.wgsl ); what the last frames saw is taken to
// where it is now, and what is new goes in with it ( fuse.wgsl ). While the camera turns some looks go ahead of it and only ask: else the clouds at
// that side of the picture would come into sight with next to nothing known of their light.

struct Sight {
	right: vec4f, up: vec4f, ahead: vec4f,		// half the picture's breadth and height at distance 1, and where it looks; w of ahead: 1 for the whole sky round the eye instead, finest at the horizon; its x and y then: which way the camera looks
	right0: vec4f, up0: vec4f, ahead0: vec4f,	// the same of the frame before
	eye: vec4f, eye0: vec4f,
	moved: array<vec4f, 3>,		// m that the air, the rows and the ice have gone since; z: that folds rise in it
	size: vec2u,
	tiles: vec2u,
	frame: u32,
	most: u32,					// so many looks there may be beside one for each tile
	lasts: f32,					// the share of what was known that still counts
	gain: f32,					// how much brighter the light of the frame before is in the units of now
	fine: f32,					// how long a step is, and how long it counts when it picks its shelf: 1 for the finest picture
	coarse: f32,
	top: f32,					// m, over which there is no cloud
	burns: f32,					// the share of what was known of a stroke of lightning that still counts
	right1: vec4f, up1: vec4f, ahead1: vec4f,	// the same as the first three, as it will be in a little while if the camera goes on as it does; w: how far its eye will have gone, m, 0 if it hardly does,
	comes: u32,					// and so many looks go to what will have come into sight by then
	seconds: f32,				// since the frame before
	size0: vec2u,				// the size of the frame before's picture
	then: f32,					// how many rounds of looks there were up to this frame, one at every tile in each,
	now: f32,					// and with it
	airs: f32,					// so much what is found of the air's shade counts beside what was known ( veil.wgsl )
	news: u32,					// 1: what the looks found new up to the last frame is in the picture; 2: what they did up to this one goes into it now ( fuse.wgsl ); 3: both
	struck: vec4f,				// the middle of the ways on which what a stroke of lightning lights is seen, and the cosine of how far off it they go ( Sight.ts `cone` )
};
@group( 0 ) @binding( 56 ) var<uniform> E: Sight;

const SIDE = 4u;				// texels of a tile
const FEW = 4u;					// looks at a tile in one frame, at most

fn way_at( q: vec2f ) -> vec3f {

	if ( E.ahead.w > 0.0 ) {

		let v = q.y / f32( E.size.y );
		let e = 0.5 * PI * v * v;
		return vec3f( cis( TAU * q.x / f32( E.size.x ) ) * cos( e ), sin( e ) ) + vec3f( 1.3e-6, 1.1e-6, 1.7e-6 );

	}
	let u = q / vec2f( E.size ) * 2.0 - 1.0;
	return normalize( E.ahead.xyz + u.x * E.right.xyz - u.y * E.up.xyz + vec3f( 1.3e-6, 1.1e-6, 1.7e-6 ) );

}

// Which of a tile's sixteen texels a look falls on, by how many there were at it before.
fn place_of( tile: vec2u, many: u32 ) -> u32 { return ( many + hash3( vec3u( tile, 5u ) ).x ) & 15u; }

// Where in the picture that is, in texels, for the n-th look at a tile in this frame. place: that of the first one. Sixteen in a row go through all texels, any four are far apart.
fn spot( tile: vec2u, n: u32, place: u32 ) -> vec2f {

	let i = ( place + n ) & 15u;
	let b = vec4u( i, i >> 1u, i >> 2u, i >> 3u ) & vec4u( 1u );
	let p = vec2u( 2u * ( b.x ^ b.y ) + ( b.z ^ b.w ), 2u * b.x + b.z );
	return vec2f( tile * SIDE + p ) + unit3( vec3u( tile.x | ( n << 16u ), tile.y, E.frame ) ).xy;

}

fn shot_at( tile: vec2u, n: u32 ) -> u32 { return ( tile.y * E.tiles.x + tile.x ) * FEW + n; }

// What a look brings: the clouds' light and what is left of what stands behind; how far off they are, km, and how much they hide; which air most of it rides on; and how good it is: 0, 1 if its light was only guessed, 2 if a part of its way was not known.
// keeps: how much of the light of the clear air on all of its way the clouds' shade leaves there.
struct Shot { light: vec4f, keeps: vec3f, far: f32, hides: f32, kind: u32, poor: u32, good: bool };

// ( the shares by their roots, 9, 10 and 9 bits: fine where little is left. by: 0 to 1, by chance, so that the mean of many is right )
const ROOTS = vec3f( 511.0, 1023.0, 511.0 );
fn packed( s: Shot, frame: u32, by: f32 ) -> vec4u {

	let l = min( s.light, vec4f( 65000.0 ) );
	let k = vec3u( min( sqrt( clamp( s.keeps, vec3f( 0.0 ), vec3f( 1.0 ) ) ) * ROOTS + by, ROOTS ) );
	return vec4u( pack2x16float( l.xy ), pack2x16float( l.zw ), ( pack2x16float( vec2f( s.far, 0.0 ) ) & 0xffffu ) | ( u32( clamp( s.hides, 0.0, 1.0 ) * 255.0 + 0.5 ) << 16u ) | ( ( frame & 0xffu ) << 24u ), k.x | ( k.y << 9u ) | ( k.z << 19u ) | ( s.kind << 28u ) | ( s.poor << 30u ) );

}
fn unpacked( v: vec4u, frame: u32 ) -> Shot {

	let k = vec3f( vec3u( v.w, v.w >> 9u, v.w >> 19u ) & vec3u( ROOTS ) ) / ROOTS;
	return Shot( vec4f( unpack2x16float( v.x ), unpack2x16float( v.y ) ), k * k, unpack2x16float( v.z ).x, f32( ( v.z >> 16u ) & 0xffu ) / 255.0, ( v.w >> 28u ) & 3u, v.w >> 30u, ( v.z >> 24u ) == ( frame & 0xffu ) );

}

// What stands in the place of a look at a tile that nobody sees ( pick.wgsl ): for fuse.wgsl none of this frame.
const NO_LOOK = 2u;
// What pick.wgsl tells of a tile: 1 if it gets more than one look, NO_LOOK if none, as it is covered; and the place of its first ( `spot` ).
fn dealt( how: u32, place: u32 ) -> u32 { return how | ( place << 4u ); }
fn how_dealt( v: u32 ) -> u32 { return v & 15u; }
fn place_dealt( v: u32 ) -> u32 { return v >> 4u; }
fn no_look( frame: u32 ) -> vec4u { return vec4u( 0u, 0u, ( ( frame + 128u ) & 0xffu ) << 24u, 0xffffffffu ); }
// And in the place of one that is to come: where it falls, and how far off that ends it which stands before the sky there, m; 0: nothing does. It counts as none of this
// frame, too: one that falls beside the picture is never taken, and in every 256th frame it would be read as if it had been, and shine at the picture's side.
fn a_look( place: u32, ends: f32, frame: u32 ) -> vec4u { return vec4u( place, bitcast<u32>( ends ), ( ( frame + 128u ) & 0xffu ) << 24u, 0u ); }
fn is_no_look( v: vec4u, frame: u32 ) -> bool { return v.w == 0xffffffffu && ( v.z >> 24u ) == ( ( frame + 128u ) & 0xffu ); }

const SKY = 20000.0;		// m: as far off as this counts what has no cloud

// Where in the frame before stood what is at a place now, 0 to 1 across and down; less than 0 if it was behind. kind: the air it rides on.
fn was_at( p: vec3f, kind: u32 ) -> vec2f {

	let d = p - E.moved[ min( kind, 2u ) ].xyz - E.eye0.xyz;
	if ( E.ahead0.w > 0.0 ) {

		let v = normalize( d );
		return vec2f( fract( atan2( v.y, v.x ) / TAU ), sqrt( asin( clamp( v.z, 0.0, 1.0 ) ) / ( 0.5 * PI ) ) );

	}
	let t = dot( d, E.ahead0.xyz );
	if ( t <= 0.0 ) { return vec2f( - 1.0 ); }
	return 0.5 + 0.5 * vec2f( dot( d, E.right0.xyz ) / dot( E.right0.xyz, E.right0.xyz ), - dot( d, E.up0.xyz ) / dot( E.up0.xyz, E.up0.xyz ) ) / t;

}
fn inside( uv: vec2f ) -> bool { return all( uv >= vec2f( 0.0 ) ) && all( uv <= vec2f( 1.0 ) ); }

// How far the eye will have gone by then.
fn way_on() -> vec3f { return vec3f( E.right1.w, E.up1.w, E.ahead1.w ); }
// Who flies through a cloud has left behind by the next picture all that he sees of it in this one: nothing would ever be known, and a few looks alone would
// tell of each place, another thing every time. But it is the same mist on all sides, and what was seen that way goes on, though not for long.
// How much what hides so much so far off is such: by how soon it is passed. ( There is no door between the two: places on both sides of one would differ. )
const PASSED = vec2f( 0.7, 1.8 );	// s
fn misty( clouds: vec3f ) -> f32 {

	let fast = length( E.eye.xyz - E.eye0.xyz ) / max( E.seconds, 1e-3 );
	return smoothstep( 0.15, 0.5, clouds.y ) * smoothstep( PASSED.y, PASSED.x, 1000.0 * clouds.x / max( clouds.y * fast, 1e-3 ) );

}
// A way that the picture does not hold yet and will soon, found by chance; w: 0 if there was none. For an eye that flies all of them are such.
fn coming( n: u32 ) -> vec4f {

	let flies = any( way_on() != vec3f( 0.0 ) );
	for ( var j = 0u; j < 8u; j ++ ) {

		let u = unit3( vec3u( n, j, E.frame ) ).xy * 2.0 - 1.0;
		let d = normalize( E.ahead1.xyz + u.x * E.right1.xyz - u.y * E.up1.xyz + vec3f( 1.3e-6, 1.1e-6, 1.7e-6 ) );
		let q = vec2f( dot( d, E.right.xyz ) / dot( E.right.xyz, E.right.xyz ), dot( d, E.up.xyz ) / dot( E.up.xyz, E.up.xyz ) );
		if ( flies || any( abs( q ) > vec2f( dot( d, E.ahead.xyz ) ) ) ) { return vec4f( d, 1.0 ); }

	}
	return vec4f( 0.0 );

}
