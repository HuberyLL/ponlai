// needs: common.wgsl, shape.wgsl, power.wgsl, speck.wgsl, breeze.wgsl
// The pollen that hangs round growing wood: a few grains that come off it, drift with the wind and shine a little.
@group( 0 ) @binding( 0 ) var<uniform> now: vec4f;                      // x: the second; y: how many energies there are
@group( 0 ) @binding( 1 ) var<storage, read> dusty: array<vec4f>;       // each: which one it is; how many of the grains are there; how brightly they shine; how long they go along with the shape
@group( 0 ) @binding( 2 ) var<storage, read> powers: array<Power>;
@group( 0 ) @binding( 3 ) var<storage, read_write> motes: array<Speck>;

/** How long a grain is seen, seconds. */
const LASTS = 2.6;

@compute @workgroup_size( 64 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= arrayLength( &motes ) ) { return; }
	motes[ id.x ] = Speck();
	let one = dusty[ id.x % u32( now.y ) ];
	let k = id.x / u32( now.y );
	if ( f32( k ) >= one.y ) { return; }
	let form = u32( one.x );
	let e = powers[ form ];
	let f = formOf( form );
	let turns = ( now.x - f.begins ) / LASTS + chances( vec3u( k, 81, e.seed ), 0 ).x - 1;
	let part = fract( turns );
	let who = vec3u( k, 83 + u32( i32( floor( turns ) ) + 8 ), e.seed );
	let a = chances( who, 0 );
	let b = chances( who, 1 );
	let c = chances( who, 2 );
	let born = now.x - part * LASTS;
	if ( born < f.begins ) { return; }
	let since = part * LASTS;
	let p = spotOf( f, min( u32( a.x * f32( f.lines ) ), f.lines - 1 ), a.y, 0, min( u32( a.z * f32( f.copies ) ), f.copies - 1 ), min( now.x, born + one.w ) );
	let way = normalize( 2 * b - 1 + p.off );
	let drift = breezeAt( p.at, 0.5 * ( now.x + born ) ) * since;
	let goes = p.off * 0.03 + way * ( 0.2 * c.x * ( 1 - exp( - 1.5 * since ) ) ) + 0.015 * vec3f( sin( 2.1 * now.x + 6.28 * c.y ), sin( 1.7 * now.x + 6.28 * c.z ), sin( 2.4 * now.x + 6.28 * b.x ) ) + vec3f( 0, 0.05 * since, 0 ) + 0.6 * drift;
	let at = p.at + goes;
	let there = smoothstep( 0.0, 0.15, part ) * smoothstep( 1.0, 0.6, part ) * muchAt( f, now.x - f.begins ).x;
	motes[ id.x ] = Speck( at, mix( 5e-4, 1.1e-3, b.y * b.y ), at, there, e.hot * ( one.z * there * ( 0.4 + 0.6 * sin( 3 * now.x + 6.28 * a.x ) * sin( 3 * now.x + 6.28 * a.x ) ) ), 0.8, 0.4, 0.75, id.x, pack4x8unorm( vec4f( 1, 0.9, 0.5, 1 ) ) );

}
