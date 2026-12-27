// needs: frame.wgsl, shares.wgsl
// Sows grass round the eye: every place of a grid in the world has one blade with lots of its own, and those that are in sight
// are written down. Each ring round the eye has a wider grid and wider blades than the last, so that as much is covered.
struct Ring { corner: vec2f, step: f32, count: f32, from_: f32, to: f32, wide: f32, most: f32 }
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

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( vec2f( id.xy ) >= vec2f( ring.count ) ) ) { return; }
	let cell = vec2i( floor( ring.corner / ring.step + 0.5 ) ) + vec2i( id.xy );
	let a = lots( cell * 2 + 5 );
	let b = lots( cell * 2 + vec2i( 1, 0 ) - 9 );
	let xz = ( vec2f( cell ) + a.xy ) * ring.step;
	let off = distance( xz, frame.eye.xz );
	if ( off < ring.from_ * ( 0.86 + 0.14 * a.z ) || off > ring.to * ( 0.86 + 0.14 * a.z ) ) { return; }
	let k = select( 1, 0, all( abs( xz - sown.middle.xy ) < vec2f( sown.half.x * 0.98 ) ) );
	let uv = ( xz - select( sown.middle.zw, sown.middle.xy, k == 0 ) ) / ( 2 * sown.half[ k ] ) + 0.5;
	if ( any( abs( uv - 0.5 ) > vec2f( 0.49 ) ) ) { return; }
	let l = textureSampleLevel( lies, smoothly, uv, k, 0 );
	// ( towards its edge it stands in single tufts and not as one mown patch )
	let lone = lots( vec2i( floor( xz / 0.34 ) ) + 77 ).x;
	if ( l.x < mix( b.x, lone, 0.6 ) * 0.9 + 0.06 ) { return; }
	let y = textureSampleLevel( highs, smoothly, uv, k, 0 ).x;
	let at = vec3f( xz.x, y, xz.y );
	for ( var p = 0; p < 5; p ++ ) { if ( dot( sown.planes[ p ], vec4f( at + vec3f( 0, 0.2, 0 ), 1 ) ) < -0.5 ) { return; } }
	// blades stand in tufts that lean alike; meadows are tall in one place and short in another
	let tuft = lots( vec2i( floor( xz / 0.21 + 0.35 * ( a.yz - 0.5 ) ) ) );
	let patches = wander( xz + 40, 7.0 );
	let meadow = smoothstep( -0.15, 0.6, wander( xz - 70, 46.0 ) + 0.3 * patches );
	let tall = ( 0.15 + 0.07 * patches + 0.07 * tuft.x + meadow * ( 0.2 + 0.16 * tuft.x * tuft.y ) ) * ( 1 - 0.45 * l.w ) * mix( 0.55, 1.15, b.y ) * mix( 0.35, 1.0, smoothstep( 0.05, 0.75, l.x + 0.25 * ( tuft.z - 0.5 ) ) );
	let i = atomicAdd( &args.many, 1 );
	if ( i >= u32( ring.most ) ) { atomicSub( &args.many, 1 ); return; }
	var o: Blade;
	o.at = at - vec3f( 0, 0.012, 0 );
	o.turn = ( tuft.y * 0.55 + b.z * 0.45 ) * 12.566;
	o.high = tall;
	o.wide = ring.wide * mix( 0.7, 1.25, a.z );
	o.bend = mix( 0.25, 1.05, tuft.z * 0.5 + a.x * 0.5 );
	o.tint = pack4x8unorm( vec4f( b.x, clamp( 0.5 + 0.5 * wander( xz, 90.0 ), 0, 1 ), clamp( 0.5 + 0.5 * wander( xz + 300, 11.0 ), 0, 1 ), l.y ) );
	blades[ i ] = o;

}
