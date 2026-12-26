// needs: format.wgsl, and how corners move (still.wgsl)
// Draws the picked blocks: for each pixel which triangle of which it is, and how deep. All else is asked of the triangle later.

struct Look { toClip: mat4x4f, eye: vec4f, begins: vec4u }      // eye.w: 1 seen from a place, 0 from afar along `eye`; begins: where the view's picks begin, and how many fit there
@group( 0 ) @binding( 0 ) var<uniform> look: Look;
@group( 0 ) @binding( 1 ) var<storage, read> blocks: array<Block>;
@group( 0 ) @binding( 2 ) var<storage, read> places: array<Place>;
@group( 0 ) @binding( 3 ) var<storage, read> picks: array<Pick>;
@group( 0 ) @binding( 4 ) var<storage, read> corners: array<u32>;
@group( 0 ) @binding( 5 ) var<storage, read> triangles: array<u32>;
@group( 0 ) @binding( 6 ) var<storage, read> sheets: array<u32>;      // for each material whether both its sides are seen

/** A corner where it is now, in the world. */
fn cornerAt( p: Place, b: Block, corner: u32 ) -> vec3f {

	let w = ( b.corner + corner ) * CORNER_WORDS;
	let v = corners[ w ];
	let zs = corners[ w + 1 ];
	return moved( stands( p, b.origin + b.step * vec3f( f32( v & 0xffff ), f32( v >> 16 ), f32( zs & 0xffff ) ) ), swayOf( p, zs, corners[ w + 5 ] ) );

}

/** The way the surface faces at a corner, in its thing's own room. */
fn normalAt( b: Block, corner: u32 ) -> vec3f {

	let n = corners[ ( b.corner + corner ) * CORNER_WORDS + 2 ];
	return vec3f( vec3i( vec3u( n << 22, n << 12, n << 2 ) ) >> vec3u( 22 ) ) / 511;

}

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
