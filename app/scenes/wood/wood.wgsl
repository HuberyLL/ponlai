// needs: common.wgsl, still.wgsl
// The wood's things say what they are and nothing of light: where, which way they face, the colour
// they turn back, the colour they let through, how rough they are.

@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<storage, read> materials: array<Material>;

struct Corner {
	@builtin( position ) clip: vec4f,
	@location( 0 ) place: vec3f,
	@location( 1 ) normal: vec3f,
	@location( 2 ) @interpolate( flat ) material: u32,
}

@vertex fn vs( @location( 0 ) p: vec3f, @location( 1 ) n: vec3f, @location( 2 ) a: vec4f, @location( 3 ) b: vec4f, @location( 4 ) c: vec4f, @location( 5 ) material: u32 ) -> Corner {

	let at = vec4f( p, 1 );
	let now = swayed( vec3f( dot( a, at ), dot( b, at ), dot( c, at ) ), vec3f( dot( a.xyz, n ), dot( b.xyz, n ), dot( c.xyz, n ) ), materials[ material ].kind );
	var o: Corner;
	o.place = now.place;
	o.clip = eye.toClip * vec4f( o.place, 1 );
	o.clip += vec4f( eye.jitter.xy * o.clip.w, 0, 0 );
	o.normal = now.faces;
	o.material = material;
	return o;

}

fn folded( n: vec3f ) -> vec2f {

	let p = n.xy / ( abs( n.x ) + abs( n.y ) + abs( n.z ) );
	return select( ( 1 - abs( p.yx ) ) * select( vec2f( - 1 ), vec2f( 1 ), p >= vec2f( 0 ) ), p, n.z >= 0 );

}

struct Thing {
	@location( 0 ) front: vec4f,      // w: how rough
	@location( 1 ) through: vec4f,    // w: its shine
	@location( 2 ) facing: vec4f,     // the smooth normal and the triangle's own, folded
	@location( 3 ) kind: vec2u,       // what it is, and how much of it is glossy
}

@fragment fn fs( i: Corner, @builtin( front_facing ) front: bool ) -> Thing {

	let m = materials[ i.material ];
	// (a thin leaf is seen from both sides: it faces whoever looks at it)
	let side = select( - 1.0, 1.0, front );
	var flat_ = normalize( cross( dpdy( i.place ), dpdx( i.place ) ) );
	flat_ *= select( - 1.0, 1.0, dot( flat_, eye.at.xyz - i.place ) > 0 );
	var o: Thing;
	o.front = vec4f( m.front, select( m.matt, m.gloss, front ) );
	o.through = vec4f( m.through, m.shine );
	o.facing = vec4f( folded( normalize( i.normal ) * side ), folded( flat_ ) );
	o.kind = vec2u( m.kind + 1, u32( round( m.waxy * 255 ) ) );
	return o;

}
