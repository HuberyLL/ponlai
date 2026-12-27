// needs: common.wgsl, volume.wgsl, levels.wgsl, floor.wgsl, points.wgsl, send.wgsl, still.wgsl, mist.wgsl, lamps.wgsl
// The light things get straight from fires and lamps, or from what glows, added in the cells of one level to what they
// get from the sun and the sky (straight.wgsl).

/** What the wind moves counts as at rest here (lamps.wgsl). */
fn blownAt( q: vec3f ) -> vec3f { return vec3f( 0 ); }

/** How many ways to the lamps each point follows. */
const WAYS = 4u;

/** How straight a lamp's light falls on a thing, and what the mist leaves of it; below 0 on its back, which only a leaf shows. */
fn falling( shed: Shed, now: Swayed, leaf: bool ) -> f32 {

	let c = dot( now.faces, shed.toward ) * leftAfter( shed.far );
	return select( max( c, 0 ), c, leaf );

}

@compute @workgroup_size( 256 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let p = pointAt( id.xy );
	if ( p.area == 0 || sumsAt( p.place, 1 ) < 0 ) { return; }
	let m = materials[ one.material ];
	let leaf = ( m.kind & LEAF ) > 0;
	let own = glowingAs( m.kind, p.copy );
	let now = Swayed( p.place, p.faces );
	let who = vec3u( p.index, one.firstPoint, 0 );
	let begins = chances( who, 0 );
	let list = lampsAt( now.place, begins.yz );
	let many = min( list.y, LAMPS );
	var parts: array<f32, LAMPS>;
	var whole = 0.0;
	for ( var k = 0u; k < many; k ++ ) {

		let i = lampNth( list.x + k );
		if ( ! ( own > 0 && lampIsOf( i, own ) ) ) {

			let shed = lampSheds( i, now.place, now.faces, m.kind );
			parts[ k ] = brightness( shed.front + shed.back * f32( leaf ) ) + brightness( shed.light ) * abs( falling( shed, now, leaf ) );

		}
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
		let open = whole / ( parts[ k ] * f32( WAYS ) ) * lampOpen( i, now.place, vec3f( 0 ), surface( now.faces, m.kind ), ( m.kind & SMALL ) > 0, chances( who, j + 1 ).xy, chances( who + 7, j + 1 ) );
		let shed = lampSheds( i, now.place, now.faces, m.kind );
		let c = falling( shed, now, leaf );
		front += ( shed.front + shed.light * max( c, 0 ) ) * open;
		back += ( shed.back * f32( leaf ) + shed.light * max( - c, 0 ) ) * open;

	}
	send( p, m, front, back );

}
