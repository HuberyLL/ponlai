// needs: format.wgsl
// Between two rounds of the walk: what waited is done, what was left waits now. And after the last: how much is to be drawn.
const VIEWS = 16;
struct Counts { waiting: u32, next: u32, places: u32, full: u32, late: u32, most: u32, each: u32, spare: u32, picks: array<array<u32, 2>, VIEWS>, triangles: array<u32, VIEWS> }
struct Most { queue: u32, picks: u32, late: u32, waiting: u32, places: u32 }
@group( 0 ) @binding( 0 ) var<uniform> most: Most;
@group( 0 ) @binding( 1 ) var<storage, read_write> counts: Counts;
@group( 0 ) @binding( 2 ) var<storage, read_write> args: array<u32, 4 + 12 * VIEWS>;      // of the next dispatch, three; from the fourth on of each view's two draws, four each; and behind them of each view's groups for raster.wgsl, three, and how many blocks those are

@compute @workgroup_size( 1 ) fn begin() {

	counts = Counts();
	counts.next = most.waiting;
	counts.each = most.picks;
	counts.places = most.places;

}

/** The second go begins with what the first has kept. */
@compute @workgroup_size( 1 ) fn resume() {

	counts.next = 0;
	counts.picks = array<array<u32, 2>, VIEWS>();
	args[ 0 ] = ( min( counts.late, most.late ) + 63 ) / 64;
	args[ 1 ] = 1;
	args[ 2 ] = 1;

}

@compute @workgroup_size( 1 ) fn again() {

	counts.waiting = min( counts.next, most.queue );
	counts.next = 0;
	args[ 0 ] = ( counts.waiting + 63 ) / 64;
	args[ 1 ] = 1;
	args[ 2 ] = 1;

}

@compute @workgroup_size( 1 ) fn finish() {

	if ( counts.next > 0 ) { counts.full |= 8; }
	for ( var v = 0u; v < VIEWS; v ++ ) { counts.most = max( counts.most, counts.picks[ v ][ 0 ] + counts.picks[ v ][ 1 ] ); }
	for ( var v = 0u; v < VIEWS; v ++ ) { for ( var full = 0u; full < 2; full ++ ) {

		if ( counts.picks[ v ][ 0 ] + counts.picks[ v ][ 1 ] > most.picks ) { counts.full |= 2; }
		let at = 4 + ( v * 2 + full ) * 4;
		args[ at ] = 3 * select( FEW_TRIANGLES, MOST_TRIANGLES, full == 1 );
		args[ at + 1 ] = min( counts.picks[ v ][ full ], most.picks );
		args[ at + 2 ] = 0;
		args[ at + 3 ] = 0;

	} }
	for ( var v = 0u; v < VIEWS; v ++ ) {

		let many = min( counts.picks[ v ][ 0 ], most.picks );
		let at = 4 + 8 * VIEWS + v * 4;
		args[ at ] = min( many, 65535u );
		args[ at + 1 ] = ( many + 65534 ) / 65535;
		args[ at + 2 ] = 1;
		args[ at + 3 ] = many;

	}

}
