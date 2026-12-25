// needs: common.wgsl
// The mist round the falls as the brook's own air carries it (packages/render/sea/breath.wgsl): the light's vapour.wgsl, which this stands in for. The water's up is z,
// and its y goes north, where the wood's z goes south.
struct Breathed {
	corner: vec3f,
	size: vec3f,
}

@group( 0 ) @binding( 27 ) var<uniform> breathed: Breathed;
@group( 0 ) @binding( 28 ) var breath: texture_3d<f32>;
@group( 0 ) @binding( 29 ) var smoothly: sampler;

fn ownWay( q: vec3f ) -> vec3f { return vec3f( q.x, - q.z, q.y ); }

fn vapourSpan( from_: vec3f, d: vec3f, metres: f32 ) -> vec2f {

	let a = ( breathed.corner - ownWay( from_ ) ) / ownWay( d );
	let b = a + breathed.size / ownWay( d );
	let near = min( a, b );
	let last = max( a, b );
	return vec2f( max( max( near.x, near.y ), max( near.z, 0 ) ), min( min( last.x, last.y ), min( last.z, metres ) ) );

}

fn vapourAt( p: vec3f ) -> f32 { return textureSampleLevel( breath, smoothly, ( ownWay( p ) - breathed.corner ) / breathed.size, 0 ).r; }
