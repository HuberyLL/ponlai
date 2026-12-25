// Between two rounds of the walk: what waited is done, what was left waits now. And after the last: how much is to be drawn.
struct Counts { waiting: u32, next: u32, picks: u32, places: u32, triangles: u32, full: u32, late: u32 }
struct Most { queue: u32, picks: u32, late: u32, things: u32 }
@group( 0 ) @binding( 0 ) var<uniform> most: Most;
@group( 0 ) @binding( 1 ) var<storage, read_write> counts: Counts;
@group( 0 ) @binding( 2 ) var<storage, read_write> args: array<u32, 8>;      // of the next dispatch, three; from the fourth on of the draw, four

@compute @workgroup_size( 1 ) fn begin() {

	counts = Counts( 0, most.things, 0, most.things, 0, 0, 0 );

}

/** The second go begins with what the first has kept. */
@compute @workgroup_size( 1 ) fn resume() {

	counts.next = 0;
	counts.picks = 0;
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
	args[ 4 ] = 384;
	args[ 5 ] = min( counts.picks, most.picks );
	args[ 6 ] = 0;
	args[ 7 ] = 0;

}
