// needs: common.wgsl, volume.wgsl, points.wgsl, send.wgsl, still.wgsl, mist.wgsl, lamps.wgsl
// The light things get straight from fires and lamps, added in the cells of one level to what they
// get from the sun and the sky (straight.wgsl).

@compute @workgroup_size( 256 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let p = pointAt( id.xy );
	if ( p.area == 0 || sumsAt( p.place, 1 ) < 0 ) { return; }
	let m = materials[ one.material ];
	let leaf = ( m.kind & LEAF ) > 0;
	let now = swayed( p.place, p.faces, m.kind );
	var front = vec3f( 0 );
	var back = vec3f( 0 );
	for ( var i = 0u; i < lamps.places; i ++ ) {

		let to = lamps.all[ i ].at - now.place;
		let far = length( to );
		let c = dot( now.faces, to ) / max( far, 1e-3 );
		if ( ! leaf && c <= 0 ) { continue; }
		let light = lampLight( i, now.place ) * ( lampSeen( i, now.place, now.faces ) * leftAfter( far ) );
		front += light * max( c, 0 );
		back += light * max( - c, 0 );

	}
	send( p, m, front, back );

}
