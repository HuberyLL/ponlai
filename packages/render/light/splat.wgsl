// needs: common.wgsl, volume.wgsl, points.wgsl
// Puts the points into fine cells, as fine as the gaps between leaves: how much of each axis they
// cover. A piece of a level at a time (settle.wgsl).
@group( 0 ) @binding( 5 ) var<storage, read_write> cover: array<atomic<u32>>;    // COUNTS for each cell
@group( 0 ) @binding( 6 ) var<storage, read_write> filled: array<atomic<u32>>;   // for each of the level's own cells, `box.ratio` of these along an axis, whether anything lies in it

// thin low things by axis, thin high ones; solid low ones by side, solid high ones; and all of the low ones that glow
const COUNTS = 19u;

@compute @workgroup_size( 256 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let p = pointAt( id.xy );
	if ( p.area == 0 ) { return; }
	let kind = materials[ one.material ].kind;
	let high = ( kind & HIGH ) > 0;
	// (what is solid through and through gets a second skin a cell deeper: a surface that runs along the
	// border of two cells would else leave each half open)
	let skins = select( 1u, 2u, ( kind & THICK ) > 0 );
	for ( var s = 0u; s < skins; s ++ ) {

		let o = sumsAt( p.place - p.faces * ( f32( s ) * box.cell ), COUNTS );
		if ( o < 0 ) { continue; }
		let fine = vec3u( floor( ( p.place - p.faces * ( f32( s ) * box.cell ) - box.corner ) / box.cell ) );
		atomicStore( &filled[ boxAt( fine / box.ratio, box.many / box.ratio ) ], 1u );
		for ( var axis = 0u; axis < 3; axis ++ ) {

			let side = select( axis + select( 0u, 3u, high ), 6 + axis * 2 + select( 1u, 0u, p.faces[ axis ] > 0 ) + select( 0u, 6u, high ), ( kind & LEAF ) == 0 );
			let much = u32( abs( p.faces[ axis ] ) * p.area * FINE + 0.5 );
			atomicAdd( &cover[ u32( o ) + side ], much );
			if ( ( kind & GLOWS ) > 0 && ! high ) { atomicAdd( &cover[ u32( o ) + 18 ], much ); }

		}

	}

}
