// brinks.wgsl: where the ground drops so steeply that water does not run down it as a layer but falls free. Which sides of the cells those are is found once from the
// ground (Falls.ts `brinksOf`) and told by a whole number that stands over the cell's roughness: 1 what leaves it to the east falls, 2 what leaves the next one to the west
// does, 4 and 8 the same to the north and to the south.

// Whether water falls over the side between two cells now: off the first ( 1 ), off the second ( -1 ) or not at all, for a wall that stands under a pool has one level on both
// sides of it. m: the first cell's number, moved on by 2 for its north side; a, b: how high the ground of each stands, and how deep its water.
fn falls_between( m: u32, a: vec2f, b: vec2f ) -> i32 {

	if ( ( m & 1u ) > 0u && b.x + b.y < a.x ) { return 1; }
	if ( ( m & 2u ) > 0u && a.x + a.y < b.x ) { return - 1; }
	return 0;

}
