// depths.wgsl: how much light the ground under still water gets from the sky, by its depth, laid out once for a sky and a water.
// All light is told as it would be out of the water: going in, a ray is packed closer by the square of water's index, and coming out
// again spread by as much.
//   row 0: the sky's, bent into the window that it is seen through from below, less what the water takes on the way
//   row 1: how much of what the ground sends up comes back to it from the surface's underside, which mirrors all that comes at a slant
//   row 2: the water's own light
// The sun's own share is no even light but a net of lines: net.wgsl.
//!use heavens.wgsl
//!use fresnel.wgsl

struct Depths {
	absorb: vec4f,			// as water.wgsl has them; the depth in the last cell
	fill: vec4f,
	deep: vec4f,
};

@group( 0 ) @binding( 0 ) var<uniform> D: Depths;
@group( 0 ) @binding( 1 ) var sky: texture_2d<f32>;
@group( 0 ) @binding( 2 ) var smooth_round: sampler;
@group( 0 ) @binding( 3 ) var into: texture_storage_2d<rgba16float, write>;

const RINGS = 64u;
const ROUND = 48u;
const WATER = 1.34;

@compute @workgroup_size( 8 )
fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let n = textureDimensions( into ).x;
	if ( id.x >= n ) { return; }

	let u = f32( id.x ) / f32( n - 1u );
	let h = D.absorb.w * u * u;
	var from_above = vec3f( 0.0 );
	var back = vec3f( 0.0 );
	var own = vec3f( 0.0 );

	for ( var j = 0u; j < RINGS; j ++ ) {

		// (rings of equal weight on level ground)
		let c = sqrt( ( f32( j ) + 0.5 ) / f32( RINGS ) );
		let across = WATER * sqrt( 1.0 - c * c );
		let through = exp( - D.absorb.rgb * h / c );
		let given = D.deep.rgb * ( 1.0 - exp( - D.fill.rgb * h / c ) );
		var mirrors = 1.0;

		if ( across < 1.0 ) {

			let z = sqrt( 1.0 - across * across );
			mirrors = fresnel( z, WATER );
			for ( var i = 0u; i < ROUND; i ++ ) { from_above += ( 1.0 - mirrors ) * through * sky_at( vec3f( across * cis( TAU * ( f32( i ) + 0.5 ) / f32( ROUND ) ), z ), 2e-3 ); }

		}

		back += mirrors * through * through;
		own += given * ( 1.0 + mirrors * through );

	}

	textureStore( into, vec2u( id.x, 0u ), vec4f( from_above * PI / f32( RINGS * ROUND ), 1.0 ) );
	textureStore( into, vec2u( id.x, 1u ), vec4f( back / f32( RINGS ), 1.0 ) );
	textureStore( into, vec2u( id.x, 2u ), vec4f( own * PI / f32( RINGS ), 1.0 ) );

}
