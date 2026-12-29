// needs: frame.wgsl, corner.wgsl
// Draws the ground: for each pixel how deep it lies, which way it faces and what it is there. What that looks like is worked out
// afterwards, once for each pixel where nothing stands before it ( coat.wgsl ): most of its triangles are about as large as one.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;

struct Out { @builtin( position ) clip: vec4f, @location( 0 ) off: vec3f, @location( 1 ) faces: vec3f, @location( 2 ) what: vec4f }     // off: from the eye
@vertex fn vs( @builtin( vertex_index ) vertex: u32, @builtin( instance_index ) slot: u32 ) -> Out {

	let c = cornerOf( vertex, slot );
	return Out( frame.toClip * vec4f( c.at, 1 ), c.at - frame.eye.xyz, c.faces, c.what );

}

struct Kept { @location( 0 ) faces: vec4f, @location( 1 ) what: vec4f }      // the way it faces, smoothed over its corners, and the way the triangle does
@fragment fn fs( i: Out ) -> Kept {

	let own = cross( dpdy( i.off ), dpdx( i.off ) );
	return Kept( vec4f( flat8( normalize( i.faces ) ), flat8( own / max( length( own ), 1e-20 ) ) ), i.what );

}
