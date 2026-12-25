// needs: common.wgsl, volume.wgsl, levels.wgsl, floor.wgsl, points.wgsl, send.wgsl, still.wgsl, mist.wgsl, lamps.wgsl
// The light things get straight from fires and lamps, or from what glows, added in the cells of one level to what they
// get from the sun and the sky (straight.wgsl).

/** How many ways to the lamps each point follows. */
const WAYS = 4u;

@compute @workgroup_size( 256 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let p = pointAt( id.xy );
	if ( p.area == 0 || sumsAt( p.place, 1 ) < 0 ) { return; }
	let m = materials[ one.material ];
	let leaf = ( m.kind & LEAF ) > 0;
	let glows = ( m.kind & GLOWS ) > 0;
	let now = swayed( p.place, p.faces, m.kind );
	let who = vec3u( p.index, one.firstPoint, one.firstRow );
	let begins = chances( who, 0 );
	let list = lampsAt( now.place, begins.yz );
	let many = min( list.y, LAMPS );
	var parts: array<f32, LAMPS>;
	var whole = 0.0;
	for ( var k = 0u; k < many; k ++ ) {

		let i = lampNth( list.x + k );
		let to = lampFrom( i, now.place ) - now.place;
		let far = length( to );
		let c = dot( now.faces, to ) / max( far, 1e-3 );
		if ( ( leaf || c > 0 ) && ! ( glows && lampIsOf( i, p.copy ) ) ) { parts[ k ] = brightness( lampLight( i, now.place ) ) * ( abs( c ) * leftAfter( far ) ); }
		whole += parts[ k ];

	}
	if ( whole <= 0 ) { return; }
	var front = vec3f( 0 );
	var back = vec3f( 0 );
	var k = 0u;
	var before = 0.0;
	for ( var j = 0u; j < WAYS; j ++ ) {

		let at = ( f32( j ) + begins.x ) / f32( WAYS ) * whole;
		while ( k + 1 < many && before + parts[ k ] <= at ) {

			before += parts[ k ];
			k ++;

		}
		if ( parts[ k ] <= 0 ) { continue; }
		let i = lampNth( list.x + k );
		let light = lampLight( i, now.place );
		let got = light * ( whole / ( brightness( light ) * f32( WAYS ) ) * lampOpen( i, now.place, now.faces, ( m.kind & SMALL ) > 0, chances( who, j + 1 ).xy, chances( who + 7, j + 1 ) ) );
		if ( dot( now.faces, lampFrom( i, now.place ) - now.place ) > 0 ) { front += got; } else { back += got; }

	}
	send( p, m, front, back );

}
