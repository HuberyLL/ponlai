// needs: frame.wgsl, shares.wgsl, ways.wgsl, behind.wgsl ( of the things )
// Sows grass round the eye: every place of a grid in the world has one blade with lots of its own, and those that are in sight
// are written down. With the distance there are ever fewer and ever wider ones: of four places that lie together one is drawn
// that stays, and the others shrink away, each at a distance of its own. So a blade is the same from wherever it is seen, and
// none comes or goes at once. Each ring asks only the places that stay as far as it begins.
struct Ring { corner: vec2f, step: f32, count: f32, from_: f32, to: f32, level: i32, most: f32 }
struct Sown { planes: array<vec4f, 6>, middle: vec4f, half: vec4f }      // where the two pictures of the ground lie, and how wide they are
struct Blade { at: vec3f, turn: f32, high: f32, wide: f32, bend: f32, tint: u32 }
struct Args { corners: u32, many: atomic<u32>, first: u32, base: u32 }
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var<uniform> ring: Ring;
@group( 0 ) @binding( 2 ) var<uniform> sown: Sown;
@group( 0 ) @binding( 3 ) var highs: texture_2d_array<f32>;
@group( 0 ) @binding( 4 ) var lies: texture_2d_array<f32>;
@group( 0 ) @binding( 5 ) var<storage, read_write> blades: array<Blade>;
@group( 0 ) @binding( 6 ) var<storage, read_write> args: Args;

/** the side of the finest places, metres, and how wide a blade is near by */
const PLACE = 0.04;
const WIDE = 0.0085;
/** over so much of its distance a blade shrinks away */
const SHRINKS = 0.25;

/** which of the four places of a wider one stays */
fn kept( over: vec2i, level: i32 ) -> vec2i { let q = u32( lots( over + level * 977 ).x * 4 ); return over * 2 + vec2i( vec2u( q & 1, q >> 1 ) ); }

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( vec2f( id.xy ) >= vec2f( ring.count ) ) ) { return; }
	let mine = vec2i( floor( ring.corner / ring.step + 0.5 ) ) + vec2i( id.xy );
	var cell = mine;
	for ( var l = ring.level; l > 0; l -- ) { cell = kept( cell, l ); }
	let a = lots( cell * 2 + 5 );
	let b = lots( cell * 2 + vec2i( 1, 0 ) - 9 );
	var xz = ( vec2f( cell ) + a.xy ) * PLACE;
	if ( distance( xz, frame.eye.xz ) >= ring.to ) { return; }
	// ( the finer picture of the ground passes into the other before it ends )
	let off = abs( xz - sown.middle.xy ) / sown.half.x;
	let fine = smoothstep( 0.96, 0.75, max( off.x, off.y ) );
	let far_uv = ( xz - sown.middle.zw ) / ( 2 * sown.half.y ) + 0.5;
	let near_uv = ( xz - sown.middle.xy ) / ( 2 * sown.half.x ) + 0.5;
	var l = vec4f( 0 );
	var y = 0.0;
	if ( fine < 1 ) { l = textureSampleLevel( lies, smoothly, far_uv, 1, 0 ); y = textureSampleLevel( highs, smoothly, far_uv, 1, 0 ).x; }
	if ( fine > 0 ) { l = mix( l, textureSampleLevel( lies, smoothly, near_uv, 0, 0 ), fine ); y = mix( y, textureSampleLevel( highs, smoothly, near_uv, 0, 0 ).x, fine ); }
	// ( on a field stands what was sown there, in its rows )
	var crop = Planted( xz, 0, 0, 0 );
	if ( l.z > 0.05 ) { crop = cropAt( xz, a.z ); xz = crop.at; }
	let at = vec3f( xz.x, y, xz.y );
	let far = distance( at, frame.eye.xyz );
	if ( far < ring.from_ || far >= ring.to ) { return; }
	for ( var p = 0; p < 5; p ++ ) { if ( dot( sown.planes[ p ], vec4f( at + vec3f( 0, 0.2, 0 ), 1 ) ) < -0.5 ) { return; } }
	// ( towards its edge it stands in single tufts and not as one mown patch )
	let lone = lots( vec2i( floor( xz / 0.34 ) ) + 77 ).x;
	var grown = smoothstep( 0.0, 0.08, l.x - mix( b.x, lone, 0.6 ) * 0.9 - 0.04 );
	if ( crop.crop != 0 ) {

		// ( of young ones a few stand in a tuft )
		if ( ( crop.crop == SEEDLINGS || crop.crop == SPROUTS ) && b.z > 0.4 ) { return; }
		grown = 1;

	}
	let begins = max( ring.from_, 7.0 );
	if ( ring.most < 0 || any( kept( mine >> vec2u( 1 ), ring.level + 1 ) != mine ) ) {

		let ends = mix( begins, ring.to, lots( cell * 2 + vec2i( 0, 1 ) + 31 ).x );
		grown *= smoothstep( ends, ends * ( 1 - SHRINKS ), far );

	}
	if ( grown <= 0.02 ) { return; }
	// blades stand in tufts that lean alike; meadows are tall in one place and short in another
	let tuft = lots( vec2i( floor( xz / 0.21 + 0.35 * ( a.yz - 0.5 ) ) ) );
	let patches = wander( xz + 40, 7.0 );
	let meadow = smoothstep( -0.15, 0.6, wander( xz - 70, 46.0 ) + 0.3 * patches );
	let tall = ( 0.15 + 0.07 * patches + 0.07 * tuft.x + meadow * ( 0.2 + 0.16 * tuft.x * tuft.y ) ) * ( 1 - 0.45 * l.w ) * mix( 0.55, 1.15, b.y ) * mix( 0.35, 1.0, smoothstep( 0.05, 0.75, l.x + 0.25 * ( tuft.z - 0.5 ) ) );
	let high = grown * select( tall * l.y, crop.high * mix( 0.7, 1.15, b.y ), crop.crop != 0 );
	let wide = WIDE * exp2( f32( ring.level ) + log( max( far, begins ) / begins ) / log( ring.to / begins ) ) * mix( 0.7, 1.25, a.z ) * min( 1.0, grown * 2 ) * select( 1.0, select( 1.25, 2.1, crop.crop == GREENS || crop.crop == HERB ), crop.crop != 0 );
	// ( however it is bent, it is in the ball round its middle )
	if ( hidden( at + vec3f( 0, 0.5 * high, 0 ), 0.65 * high + wide + 0.012 ) ) { return; }
	let i = atomicAdd( &args.many, 1 );
	if ( i >= u32( abs( ring.most ) ) ) { atomicSub( &args.many, 1 ); return; }
	var o: Blade;
	o.at = at - vec3f( 0, 0.012, 0 );
	o.turn = ( tuft.y * 0.55 + b.z * 0.45 ) * 12.566;
	o.high = high;
	o.wide = wide;
	o.bend = mix( 0.25, 1.05, tuft.z * 0.5 + a.x * 0.5 );
	o.tint = pack4x8unorm( vec4f( b.x, clamp( 0.5 + 0.5 * wander( xz, 90.0 ), 0, 1 ), clamp( 0.5 + 0.5 * wander( xz + 300, 11.0 ), 0, 1 ), f32( crop.crop ) / 255 ) );
	// ( of what is sown each field has its own colour )
	if ( crop.crop != 0 ) { o.tint = ( o.tint & 0xffff00ffu ) | ( u32( crop.lot * 255 ) << 8 ); }
	blades[ i ] = o;

}
