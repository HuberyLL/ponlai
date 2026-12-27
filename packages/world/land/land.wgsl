// needs: frame.wgsl, corner.wgsl, ground.wgsl
// Draws the ground: for each pixel how deep it lies, its colour and roughness, and the way it faces.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;

struct Out { @builtin( position ) @invariant clip: vec4f, @location( 0 ) at: vec3f, @location( 1 ) faces: vec3f, @location( 2 ) what: vec4f }
@vertex fn vs( @builtin( vertex_index ) vertex: u32, @builtin( instance_index ) slot: u32 ) -> Out {

	let c = cornerOf( vertex, slot );
	return Out( frame.toClip * vec4f( c.at, 1 ), c.at, c.faces, c.what );

}

struct Kept { @location( 0 ) colour: vec4f, @location( 1 ) faces: vec4f }
@fragment fn fs( i: Out ) -> Kept {

	// ( as fine as the finished picture shows it )
	let sharp = frame.size.x * frame.shown.z;
	let s = groundAt( i.at, normalize( i.faces ), i.what, dpdx( i.at ) * sharp, dpdy( i.at ) * sharp, distance( i.at, frame.eye.xyz ) );
	return Kept( vec4f( sqrt( s.colour ), s.rough ), vec4f( flat8( s.faces ), s.open, toldOf( s.through, 1 ) ) );

}
