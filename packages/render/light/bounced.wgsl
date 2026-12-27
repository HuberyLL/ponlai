// needs: common.wgsl, volume.wgsl, points.wgsl, send.wgsl, levels.wgsl, probes.wgsl
// The light things get from other things, gathered into the cells of one level: every strewn point
// asks the probes round it (glow.wgsl): those of the next level where its own have only just come in. Farther
// out than the sky's maps go they tell the sky's light too.

@compute @workgroup_size( 256 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let p = pointAt( id.xy );
	if ( p.area == 0 || sumsAt( p.place, 1 ) < 0 ) { return; }
	let m = materials[ one.material ];
	// (from outside of what is solid: the probes within it know nothing)
	let at = p.place + p.faces * select( box.cell, 0, ( m.kind & LEAF ) > 0 );
	let level = levelFrom( box.level, at );
	let free = max( freeAt( level, at ), 0.02 );
	let whole = fieldAt( level, select( ALL, WHOLE, skyMapped( p.place ) ), at, free );
	let terms = termsOf( p.faces );
	var even = vec3f( 0 );     // the part a card gets whichever side it turns
	var odd = vec3f( 0 );
	for ( var k = 0u; k < 9; k ++ ) {

		let c = whole[ k ].rgb * ( terms[ k ] * CARD[ k ] );
		if ( k > 0 && k < 4 ) { odd += c; } else { even += c; }

	}
	send( p, m, max( even + odd, vec3f( 0 ) ) / free, max( even - odd, vec3f( 0 ) ) / free );

}
