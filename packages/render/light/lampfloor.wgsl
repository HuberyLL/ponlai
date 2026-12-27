// needs: common.wgsl, volume.wgsl, soil.wgsl, levels.wgsl, floor.wgsl, mist.wgsl, lamps.wgsl
// What the ground gets straight from fires and lamps, or from what glows, on a flat map for each level, laid
// behind those of the sun and the sky (floorlit.wgsl).

@group( 0 ) @binding( 0 ) var<uniform> here: Patch;
@group( 0 ) @binding( 1 ) var straight: texture_storage_2d_array<rgba16float, write>;

/** What the wind moves counts as at rest here (lamps.wgsl). */
fn blownAt( q: vec3f ) -> vec3f { return vec3f( 0 ); }

/** How many ways to the lamps each spot follows. */
const WAYS = 4u;

/** What the ground gets of a lamp, nothing standing between. */
fn falling( i: u32, p: vec3f, n: vec3f ) -> vec3f {

	let shed = lampSheds( i, p, n, GROUND );
	return shed.front + shed.light * ( max( dot( n, shed.toward ), 0 ) * leftAfter( shed.far ) );

}

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= here.many ) ) { return; }
	let kept = keptSpot( here.level, here.first + id.xy );
	let across = clamp( u32( here.cell / 0.1 ), 2, 4 );
	var light = vec3f( 0 );
	for ( var s = 0u; s < across * across && lampsAlong().y > 0; s ++ ) {

		let q = here.corner + ( vec2f( id.xy ) + ( vec2f( f32( s % across ), f32( s / across ) ) + 0.5 ) / f32( across ) ) * here.cell;
		var p = vec3f( q.x, 0, q.y );
		p.y = floorAt( p );
		let n = floorNormal( p, 0.1 );
		let begins = chances( vec3u( kept, here.layer ), s );
		let list = lampsAt( p, begins.yz );
		let many = min( list.y, LAMPS );
		var parts: array<f32, LAMPS>;
		var whole = 0.0;
		for ( var k = 0u; k < many; k ++ ) {

			let i = lampNth( list.x + k );
			parts[ k ] = brightness( falling( i, p, n ) );
			whole += parts[ k ];

		}
		var k = 0u;
		var before = 0.0;
		for ( var j = 0u; j < WAYS && whole > 0; j ++ ) {

			let at = ( f32( j ) + begins.x ) / f32( WAYS ) * whole;
			while ( k + 1 < many && before + parts[ k ] <= at ) {

				before += parts[ k ];
				k ++;

			}
			if ( parts[ k ] <= 0 ) { continue; }
			let i = lampNth( list.x + k );
			light += falling( i, p, n ) * ( whole / ( parts[ k ] * f32( WAYS ) ) * lampOpen( i, p, vec3f( 0 ), vec4f( n, WIDE ), false, chances( vec3u( kept, here.layer + 32 ), s * WAYS + j ).xy, chances( vec3u( kept, here.layer + 64 ), s * WAYS + j ) ) );

		}

	}
	textureStore( straight, kept, here.layer, vec4f( light * soilUnder( here, id.xy ) / ( f32( across * across ) * PI ), 0 ) );

}
