// needs: castmap.wgsl
@group( 0 ) @binding( 0 ) var<uniform> cast_: Cast;

@vertex fn vs( @location( 0 ) p: vec3f, @location( 2 ) a: vec4f, @location( 3 ) b: vec4f, @location( 4 ) c: vec4f ) -> @builtin( position ) vec4f {

	let q = vec4f( p, 1 );
	let at = vec4f( dot( a, q ), dot( b, q ), dot( c, q ), 1 );
	return vec4f( dot( cast_.u, at ), dot( cast_.v, at ), dot( cast_.d, at ), 1 );

}
