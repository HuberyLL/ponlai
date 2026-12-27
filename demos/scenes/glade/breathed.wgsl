// needs: common.wgsl
// The mist round the falls as the brook's own air carries it (packages/render/sea/breath.wgsl): the light's vapour.wgsl, which this stands in for. The water's up is z,
// and its y goes north, where the wood's z goes south.
//
// The cells that the air is moved in are coarse. What is finer than they are, the rags and strands of a cloud of spray, a block of uneven air tells that the air takes along: a
// picture that is carried by a stream is soon drawn out of all shape, so each is carried for a while only, and fades as the next one comes (Max and Becker 1995; Neyret, Advected Textures, 2003).
struct Breathed {
	corner: vec3f,
	torn: f32,			// 0: as the cells have it; 1: in rags
	size: vec3f,
	lump: f32,			// the block, metres
	time: f32,
}

@group( 0 ) @binding( 27 ) var<uniform> breathed: Breathed;
@group( 0 ) @binding( 28 ) var breath: texture_3d<f32>;
@group( 0 ) @binding( 29 ) var smoothly: sampler;
@group( 0 ) @binding( 30 ) var moves: texture_3d<f32>;
@group( 0 ) @binding( 31 ) var cloud: texture_3d<f32>;
@group( 0 ) @binding( 32 ) var cloudy: sampler;

/** How long the air takes one picture along, s. */
const CARRIES = 0.9;

fn ownWay( q: vec3f ) -> vec3f { return vec3f( q.x, - q.z, q.y ); }

fn vapourSpan( from_: vec3f, d: vec3f, metres: f32 ) -> vec2f {

	let a = ( breathed.corner - ownWay( from_ ) ) / ownWay( d );
	let b = a + breathed.size / ownWay( d );
	let near = min( a, b );
	let last = max( a, b );
	return vec2f( max( max( near.x, near.y ), max( near.z, 0 ) ), min( min( last.x, last.y ), min( last.z, metres ) ) );

}

fn vapourAt( p: vec3f ) -> f32 {

	let own = ownWay( p );
	let q = ( own - breathed.corner ) / breathed.size;
	let thick = textureSampleLevel( breath, smoothly, q, 0 ).r;
	if ( breathed.torn <= 0 || thick < 1e-3 ) { return thick; }

	let goes = textureSampleLevel( moves, smoothly, q, 0 ).xyz;
	var sum = 0.0;
	var all = 0.0;
	for ( var k = 0; k < 2; k ++ ) {

		let at = breathed.time / CARRIES + 0.5 * f32( k );
		let since = fract( at );
		let own_ = vec3f( 0.37, 0.71, 0.13 ) * ( 2 * floor( at ) + f32( k ) );
		let r = ( own - goes * ( ( since - 0.5 ) * CARRIES ) ) / breathed.lump + own_;
		let bends = textureSampleLevel( cloud, cloudy, r * 0.5, 0 ).xyz - 0.5;
		let share = 1 - abs( 2 * since - 1 );
		sum += share * ( textureSampleLevel( cloud, cloudy, r + 0.35 * bends, 0 ).w - 0.5 );
		all += share * share;

	}
	// (two pictures at once would be paler than one)
	let lumps = 2 * smoothstep( -0.13, 0.17, sum / sqrt( all ) );
	return thick * mix( 1, lumps, breathed.torn );

}

/** Water swallows none of the light, turns it as the mist does, and is too thin here to shade itself. */
fn vapourBefore( p: vec3f ) -> vec2f { return vec2f( 0 ); }
fn vapourWhite() -> vec3f { return vec3f( 1 ); }
fn vapourAhead() -> f32 { return -1; }
fn vapourShines( p: vec3f ) -> vec3f { return vec3f( 0 ); }
