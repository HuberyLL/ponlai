// needs: common.wgsl, volume.wgsl, floor.wgsl, mist.wgsl, lamps.wgsl
// What the ground gets straight from fires and lamps, on a flat map for each level, laid behind those
// of the sun and the sky (floorlit.wgsl).

struct Patch { corner: vec3f, cell: f32, soil: vec3f, level: u32 }

@group( 0 ) @binding( 0 ) var<uniform> here: Patch;
@group( 0 ) @binding( 1 ) var straight: texture_storage_2d_array<rgba16float, write>;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let across = clamp( u32( here.cell / 0.05 ), 2, 8 );
	var light = vec3f( 0 );
	for ( var s = 0u; s < across * across && lamps.places > 0; s ++ ) {

		let q = here.corner.xz + ( vec2f( id.xy ) + ( vec2f( f32( s % across ), f32( s / across ) ) + 0.5 ) / f32( across ) ) * here.cell;
		var p = vec3f( q.x, 0, q.y );
		p.y = floorAt( p );
		let n = floorNormal( p, 0.1 );
		for ( var i = 0u; i < lamps.places; i ++ ) {

			let to = lamps.all[ i ].at - p;
			let far = length( to );
			let c = dot( n, to ) / max( far, 1e-3 );
			if ( c > 0 ) { light += lampLight( i, p ) * ( c * lampSeen( i, p, n ) * leftAfter( far ) ); }

		}

	}
	textureStore( straight, id.xy, here.level + LEVELS, vec4f( light * here.soil / ( f32( across * across ) * PI ), 0 ) );

}
