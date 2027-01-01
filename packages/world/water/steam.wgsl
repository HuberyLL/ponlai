// needs: glared.wgsl
// What rises from a liquid that is warm with power or cold as no sun has seen it ( Glare.ts lays where, Liquids.ts `mist` how much ): steam that creeps over it in heaps with clear
// air between them, so that one sees the water, which stays water. It is part of the air ( air/fog.wgsl ): the light of the liquid under it stands in it, and the sun's.
@group( 0 ) @binding( 157 ) var steam_map: texture_2d<f32>;              // how much steam, and that times how high the liquid's face lies over `glare.base`; the same of the lights that float over it
@group( 0 ) @binding( 158 ) var patterns: texture_2d<f32>;
@group( 0 ) @binding( 159 ) var again: sampler;

/** how high it is a third as thick where there is next to none and, more by so much, in the middle of a heap, metres; and how much it hides there, a metre */
const STEAM_HIGH = vec2f( 0.3, 1.5 );
const STEAM_THICK = vec2f( 0.025, 0.24 );
/** it is not seen farther off than this, metres */
const STEAM_SEEN = 700.0;

/** The mean of exp( -h / high ) on the way from one height to another. */
fn thinned( from_: f32, to: f32, high: f32 ) -> f32 {

	let rise = to - from_;
	if ( abs( rise ) < 0.05 ) { return exp( -0.5 * ( from_ + to ) / high ); }
	return high * ( exp( -from_ / high ) - exp( -to / high ) ) / rise;

}
/** How much of it lies on a short way from one place to the next, both in the world, the second so far from the eye: what that lets through is exp( - this ). */
fn steamOn( a: vec3f, b: vec3f, far: f32, now: f32 ) -> f32 {

	if ( glare.steams <= 0 || far > STEAM_SEEN ) { return 0; }
	let mid = 0.5 * ( a + b );
	let uv = ( mid.xz - glare.corner ) / glare.side;
	if ( any( uv < vec2f( 0 ) ) || any( uv > vec2f( 1 ) ) ) { return 0; }
	let told = textureSampleLevel( steam_map, glare_by, uv, 0 );
	if ( told.x < 0.004 ) { return 0; }
	let face = glare.base + told.y / told.x;
	let low = min( a.y, b.y ) - face;
	let high = max( a.y, b.y ) - face;
	if ( high <= 0 || low > 9 ) { return 0; }
	// ( of a way that goes down into the liquid only what lies over it counts )
	let over = select( 1.0, ( high - max( low, 0.0 ) ) / ( high - low ), high - low > 1e-3 );
	let stands = max( mid.y - face, 0.0 );
	// ( two patterns go over each other, and the higher up the farther apart they are, each its own way: so it rolls. Mist has no edges: only what is large in them is taken, far off less still )
	let fine = log2( max( far * 0.1, 1.0 ) );
	let broad = textureSampleLevel( patterns, again, mid.xz / 46 + vec2f( 0.011, 0.006 ) * now + vec2f( -0.011, 0.007 ) * stands, clamp( fine, 2.0, 6.0 ) ).r;
	let shreds = textureSampleLevel( patterns, again, vec2f( mid.z, -mid.x ) / 19 + vec2f( -0.015, 0.02 ) * now + vec2f( 0.035, -0.02 ) * stands, clamp( fine, 3.0, 7.0 ) ).r;
	let heaps = smoothstep( 0.42, 1.0, 0.55 * broad + 0.6 * shreds );
	return told.x * over * distance( a, b ) * ( STEAM_THICK.x + STEAM_THICK.y * heaps ) * thinned( max( low, 0.0 ), high, STEAM_HIGH.x + STEAM_HIGH.y * heaps ) * smoothstep( STEAM_SEEN, 0.7 * STEAM_SEEN, far );

}
