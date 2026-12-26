// needs: common.wgsl, still.wgsl
// Draws what stands on one side of a lamp's place into its map: depth alone (lamps.wgsl).
struct Side { at: vec3f, near: f32, axis: u32, side: f32, wide: f32, texel: f32 }     // texel: how wide one is a metre away

@group( 0 ) @binding( 0 ) var<uniform> one: Side;
@group( 0 ) @binding( 1 ) var<storage, read> materials: array<Material>;

@vertex fn vs( @location( 0 ) p: vec3f, @location( 1 ) n: vec3f, @location( 2 ) a: vec4f, @location( 3 ) b: vec4f, @location( 4 ) c: vec4f, @location( 5 ) material: u32 ) -> @builtin( position ) vec4f {

	let q = vec4f( p, 1 );
	let kind = materials[ material ].kind;
	var v = swayed( vec3f( dot( a, q ), dot( b, q ), dot( c, q ) ), vec3f( 0 ), kind ).place - one.at;
	// (what is thick is drawn a little thinner, or the ground's small rises shade it: see depth.wgsl)
	if ( ( kind & THICK ) > 0 ) { v -= normalize( vec3f( dot( a.xyz, n ), dot( b.xyz, n ), dot( c.xyz, n ) ) ) * min( 0.3 * one.texel * length( v ), 0.01 ); }
	return vec4f( v[ ( one.axis + 1 ) % 3 ] * one.wide, - v[ ( one.axis + 2 ) % 3 ] * one.wide, one.near, v[ one.axis ] * one.side );

}
