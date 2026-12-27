//!use common.wgsl
//!use ../heavens/noise.wgsl
// galaxy.wgsl: the Milky Way as a map of its light. Nothing is painted: a model of the galaxy is looked through from where a sun like
// ours stands in it. A flat disc of stars, the bulge in its middle and clouds of young stars shine; a thinner layer of dust lies between,
// in clouds and threads. The dark rift, the one broadest and brightest stretch and the brown rims of the dark lanes come of themselves.
//
// The map goes, across, once round in longitude, the galaxy's middle at its centre; up, in latitude, REACH degrees each way.
// Lengths are in thousands of parsecs (kpc). Made once, when a world is loaded.

const REACH = 45.0;
const SUN = 8.2;		// kpc from the galaxy's middle to where we stand

struct Way {
	size: vec2u,
	first: u32,			// the first row of this strip: a map is made in strips, so that no one dispatch holds the GPU long
	seed: u32,
	dust: f32,			// how much of it there is; 1 as round our sun
	clumps: f32,		// how unevenly it lies
	bulge: f32,			// how bright the middle is against the disc
	steps: u32,
};

@group( 0 ) @binding( 0 ) var<uniform> W: Way;
@group( 0 ) @binding( 1 ) var map: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size( 8, 8 )
fn look( @builtin( global_invocation_id ) g: vec3u ) {

	let q = vec2u( g.x, g.y + W.first );
	if ( q.x >= W.size.x || q.y >= W.size.y ) { return; }

	let l = ( ( f32( q.x ) + 0.5 ) / f32( W.size.x ) - 0.5 ) * TAU;
	let b = ( 0.5 - ( f32( q.y ) + 0.5 ) / f32( W.size.y ) ) * 2.0 * REACH * PI / 180.0;
	let d = vec3f( cos( b ) * cos( l ), cos( b ) * sin( l ), sin( b ) );
	let fine = TAU / f32( W.size.x );
	let grow = pow( 25.0 / 0.05, 1.0 / f32( W.steps ) );
	var s = 0.05;
	var tau = 0.0;
	var light = vec3f( 0.0 );

	for ( var k = 0u; k < W.steps; k ++ ) {

		let ds = s * ( grow - 1.0 );
		let at = s + 0.5 * ds;
		let p = vec3f( - SUN, 0.0, 0.02 ) + d * at;
		let r = length( p.xy );
		let least = at * fine;
		let h = abs( p.z );
		s += ds;
		if ( h > 3.0 ) { break; }

		// stars: old ones in a thin and a thick disc, the bulge, a little stretched, and young ones in clouds along the plane
		let disc = exp( - ( r - SUN ) / 2.6 ) * smoothstep( 16.0, 12.0, r );
		let core = W.bulge * exp( - sqrt( dot( p.xy * vec2f( 0.75, 1.1 ), p.xy * vec2f( 0.75, 1.1 ) ) + p.z * p.z * 2.4 ) / 0.62 );
		let old = disc * ( 0.8 * exp( - h / 0.28 ) + 0.12 * exp( - h / 0.9 ) );
		let young = disc * exp( - h / 0.1 ) * exp( 4.2 * rough( p, 1.5, max( least, 0.05 ), 0.6, W.seed * 40u ) - 0.8 );

		// dust: thick in the plane, all in clouds, and the clouds in threads. What lies near us lies in a belt that is tipped against the plane and
		// waves, so the rift wanders off the middle of the band
		let belt = 0.34 * exp( - at * at / 0.8 );
		let low = p.z - 0.02 - belt * ( p.x + SUN ) * 0.8 - 0.07 * swell( vec3f( p.xy / 1.1, 3.7 ), W.seed * 40u + 36u );
		let bent = p + 0.12 * vec3f( rough( p, 0.42, max( least, 0.03 ), 0.5, W.seed * 40u + 10u ), rough( p.yzx, 0.42, max( least, 0.03 ), 0.5, W.seed * 40u + 14u ), 0.0 );
		let cloud = rough( bent, 0.62, least, 0.7, W.seed * 40u + 20u );
		let thread = 1.0 - 2.4 * abs( rough( bent, 0.3, least, 0.62, W.seed * 40u + 30u ) );
		let dust = 0.74 * W.dust * exp( - ( r - SUN ) / 4.0 ) * exp( - pow( abs( low ) / 0.12, 1.3 ) ) * smoothstep( 0.06, 0.16, at ) * exp( W.clumps * ( cloud * 1.5 + 0.45 * thread ) - 0.5 * W.clumps );

		let more = min( dust * ds, 6.0 );
		let through = ( 1.0 - exp( - more * vec3f( 0.76, 1.0, 1.3 ) ) ) / max( more * vec3f( 0.76, 1.0, 1.3 ), vec3f( 1e-5 ) );
		light += exp( - tau * vec3f( 0.76, 1.0, 1.3 ) ) * through * ds * ( old * vec3f( 1.04, 1.0, 0.86 ) + core * vec3f( 1.12, 1.0, 0.74 ) + 0.5 * young * vec3f( 0.86, 1.0, 1.22 ) );
		tau += more;

	}

	textureStore( map, q, vec4f( light, 1.0 ) );

}
