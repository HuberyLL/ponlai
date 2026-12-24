// needs: common.wgsl, volume.wgsl, points.wgsl, send.wgsl, levels.wgsl, probes.wgsl
// The light things get from other things, gathered into the cells of one level: every strewn point
// asks the probes round it (glow.wgsl).

@compute @workgroup_size( 256 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let p = pointAt( id.xy );
	if ( p.area == 0 || sumsAt( p.place, 1 ) < 0 ) { return; }
	let m = materials[ one.material ];
	// (from outside of what is solid: the probes within it know nothing)
	let at = p.place + p.faces * select( box.cell, 0, ( m.kind & LEAF ) > 0 );
	let whole = fieldAt( box.level, WHOLE, at );
	let terms = termsOf( p.faces );
	var even = vec3f( 0 );     // the part a card gets whichever side it turns
	var odd = vec3f( 0 );
	for ( var k = 0u; k < 9; k ++ ) {

		let c = whole[ k ].rgb * ( terms[ k ] * CARD[ k ] );
		if ( k > 0 && k < 4 ) { odd += c; } else { even += c; }

	}
	let free = max( freeAt( box.level, at ), 0.02 );
	send( p, m, max( even + odd, vec3f( 0 ) ) / free, max( even - odd, vec3f( 0 ) ) / free );

}
