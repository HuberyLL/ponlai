// needs: common.wgsl, still.wgsl
// Draws what casts shade into one map: depth alone.
@group( 0 ) @binding( 0 ) var<uniform> map: Map;
@group( 0 ) @binding( 1 ) var<storage, read> materials: array<Material>;

@vertex fn vs( @location( 0 ) p: vec3f, @location( 1 ) n: vec3f, @location( 2 ) a: vec4f, @location( 3 ) b: vec4f, @location( 4 ) c: vec4f, @location( 5 ) material: u32 ) -> @builtin( position ) vec4f {

	let q = vec4f( p, 1 );
	let kind = materials[ material ].kind;
	var place = swayed( vec3f( dot( a, q ), dot( b, q ), dot( c, q ) ), vec3f( 0 ), kind ).place;
	var deeper = select( map.slope.w, 0, ( kind & ( LEAF | SMALL ) ) > 0 );
	if ( ( kind & THICK ) > 0 ) {

		// (light that only grazes the ground must not be stopped by its own small rises: what is thick is
		// drawn thinner by as much, which counts the more the flatter the light falls)
		place -= normalize( vec3f( dot( a.xyz, n ), dot( b.xyz, n ), dot( c.xyz, n ) ) ) * ( deeper / length( map.d.xyz ) );
		deeper = 0;

	}
	let at = mapped( map, place );
	// (what stands nearer the light than the map tells apart casts its shade all the same)
	return vec4f( at.xy, max( at.z + deeper, 0 ), 1 );

}
