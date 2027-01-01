// needs: format.wgsl, how corners move (still.wgsl), corners.wgsl
// Draws what raster.wgsl has left for the card: triangle by triangle, each looked at already.
@group( 0 ) @binding( 9 ) var<storage, read> large: array<u32>;

struct Out { @builtin( position ) @invariant clip: vec4f, @location( 0 ) @interpolate( flat, either ) id: u32 }
@vertex fn vs( @builtin( vertex_index ) vertex: u32 ) -> Out {

	let id = large[ vertex / 3 ];
	let at = picks[ id / MOST_TRIANGLES ];
	let b = blocks[ at.block ];
	let tri = triangles[ b.triangle + id % MOST_TRIANGLES ];
	return Out( look.toClip * vec4f( cornerAt( places[ at.place ], b, cornerIn( b, id % MOST_TRIANGLES, tri, vertex % 3 ) ), 1 ), id );

}
@fragment fn fs( i: Out ) -> @location( 0 ) u32 { return i.id; }
