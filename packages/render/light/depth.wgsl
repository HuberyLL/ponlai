// needs: common.wgsl
// Draws what casts shade into one map: depth alone.
@group( 0 ) @binding( 0 ) var<uniform> map: Map;

@vertex fn vs( @location( 0 ) p: vec3f, @location( 2 ) a: vec4f, @location( 3 ) b: vec4f, @location( 4 ) c: vec4f ) -> @builtin( position ) vec4f {

	let q = vec4f( p, 1 );
	return vec4f( mapped( map, vec3f( dot( a, q ), dot( b, q ), dot( c, q ) ) ), 1 );

}
