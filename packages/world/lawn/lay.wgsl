// needs: frame.wgsl, corner.wgsl, shares.wgsl
// The ground round the eye seen from right above: how high it lies, how much of it is turf, and which way it faces.
struct From { middle: vec2f, half: f32, high: f32 }
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 12 ) var<uniform> lay: From;
struct Out { @builtin( position ) clip: vec4f, @location( 0 ) at: vec3f, @location( 1 ) faces: vec3f, @location( 2 ) what: vec4f }
@vertex fn vs( @builtin( vertex_index ) vertex: u32, @builtin( instance_index ) slot: u32 ) -> Out {

	let c = cornerOf( vertex, slot );
	return Out( vec4f( ( c.at.xz - lay.middle ) / lay.half * vec2f( 1, -1 ), 0.5 + c.at.y / lay.high, 1 ), c.at, c.faces, c.what );

}
struct Kept { @location( 0 ) high: f32, @location( 1 ) lies: vec4f }
@fragment fn fs( i: Out ) -> Kept {

	let n = normalize( i.faces );
	let s = sharesAt( i.at, n, i.what, 0 );
	// ( what is bare rock or more of something else grows none )
	let turf = s.share[ TURF ] * smoothstep( 0.6, 0.2, s.bare ) * smoothstep( 0.1, 0.35, s.share[ TURF ] );
	return Kept( i.at.y, vec4f( turf, n.x * 0.5 + 0.5, n.z * 0.5 + 0.5, s.seen.y ) );

}
