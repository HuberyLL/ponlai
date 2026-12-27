// needs: format.wgsl, how corners move (still.wgsl) and where they are drawn (plain.wgsl), corners.wgsl
// Draws the picked blocks: for each pixel which triangle of which it is, and how deep. All else is asked of the triangle later.

override FULL = false;      // the blocks with many triangles, which lie at the end of the list

struct Out { @builtin( position ) @invariant clip: vec4f, @location( 0 ) @interpolate( flat, either ) id: u32, @location( 1 ) uv: vec2f, @location( 2 ) @interpolate( flat, either ) material: u32 }

@vertex fn vs( @builtin( vertex_index ) vertex: u32, @builtin( instance_index ) instance: u32 ) -> Out {

	let pick = look.begins.x + select( instance, look.begins.y - 1 - instance, FULL );
	let at = picks[ pick ];
	let b = blocks[ at.block ];
	let t = vertex / 3;
	var o: Out;
	o.clip = vec4f( 2, 2, 2, 1 );
	if ( t >= ( b.count & 0xffff ) ) { return o; }
	let tri = triangles[ b.triangle + t ];
	let p = places[ at.place ];
	if ( gone( p, b, at.block, t, tri >> 24 ) ) { return o; }
	let k = vertex % 3;
	let here = cornerAt( p, b, ( tri >> ( 8 * k ) ) & 255 );
	if ( sheets[ tri >> 24 ] == 0 ) {

		// (only the side it faces)
		let e = cornerAt( p, b, ( tri >> ( 8 * ( ( k + 1 ) % 3 ) ) ) & 255 ) - here;
		let f = cornerAt( p, b, ( tri >> ( 8 * ( ( k + 2 ) % 3 ) ) ) & 255 ) - here;
		if ( dot( cross( e, f ), look.eye.xyz - here * look.eye.w ) <= 0 ) { return o; }

	}
	o.clip = drawn( look.toClip * vec4f( here, 1 ), here, turned( p, normalAt( b, ( tri >> ( 8 * k ) ) & 255 ) ), tri >> 24 );
	o.id = pick * MOST_TRIANGLES + t;
	o.uv = unpack2x16float( corners[ ( b.corner + ( ( tri >> ( 8 * k ) ) & 255 ) ) * CORNER_WORDS + 3 ] );
	o.material = tri >> 24;
	return o;

}

@fragment fn fs( i: Out ) -> @location( 0 ) u32 {

	if ( ! covers( i.uv, i.material, dpdx( i.uv ), dpdy( i.uv ) ) ) { discard; }
	return i.id;

}
