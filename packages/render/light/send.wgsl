// needs: common.wgsl, volume.wgsl, points.wgsl
// How a point leaves the light it sends in its cell. Declares its binding itself.
@group( 0 ) @binding( 5 ) var<storage, read_write> sums: array<atomic<i32>>;    // SENT for each cell

/** What falls on a point's front and on its back, over a white card's brightness times pi: it sends its share on. */
fn send( p: Point, m: Material, front: vec3f, back: vec3f ) {

	let at = sumsAt( p.place, SENT );
	if ( at < 0 ) { return; }
	let own = turnedBack( m );
	let leaf = ( m.kind & LEAF ) > 0;
	let unit = p.area * FINE_LIGHT / ( PI * box.brightest );
	let ahead = ( front * own + back * m.through ) * unit;
	let behind = select( vec3f( 0 ), ( back * own + front * m.through ) * unit, leaf );
	let terms = termsOf( p.faces );
	// (rounded up as often as what is left over is large: what a small leaf far from a fire sends is
	// less than one of these parts, and would be lost)
	var odds = f32( ( p.index * 2447445413u ) >> 8 ) / 16777216;
	for ( var k = 0u; k < 9; k ++ ) {

		let c = ( ahead + behind * select( 1.0, - 1.0, k > 0 && k < 4 ) ) * terms[ k ];
		for ( var i = 0u; i < 3; i ++ ) {

			atomicAdd( &sums[ u32( at ) + k * 3 + i ], i32( floor( c[ i ] + odds ) ) );
			odds = fract( odds + 0.618034 );

		}

	}

}
