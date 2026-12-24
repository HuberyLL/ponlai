// needs: common.wgsl
// Draws what casts shade into one map: depth alone.
@group( 0 ) @binding( 0 ) var<uniform> map: Map;
@group( 0 ) @binding( 1 ) var<storage, read> materials: array<Material>;

@vertex fn vs( @location( 0 ) p: vec3f, @location( 2 ) a: vec4f, @location( 3 ) b: vec4f, @location( 4 ) c: vec4f, @location( 5 ) material: u32 ) -> @builtin( position ) vec4f {

	let q = vec4f( p, 1 );
	let at = mapped( map, vec3f( dot( a, q ), dot( b, q ), dot( c, q ) ) );
	return vec4f( at.xy, at.z + select( map.slope.w, 0, ( materials[ material ].kind & ( LEAF | SMALL ) ) > 0 ), 1 );

}
