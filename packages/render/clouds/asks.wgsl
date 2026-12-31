// asks.wgsl: what looks found missing, for the passes after them to work out: bricks of the stock ( bake.wgsl ), and the light of grains of the nets
// ( trail.wgsl ). However many ask, each is named once in a frame: a bit tells whether it was.

const BRICKS = 0u;				// where it is told how many of each are asked for: bricks that are missing,
const OLD = 1u;					// bricks that are there but have stood too long,
const LIGHT = 2u;				// grains,
const NEEDED = 3u;				// and bricks that are missing where a look has none at all, not even a coarser one: they go before the others
const SLOW = 8u;				// and by how much longer than they should all bricks stand, a number with a point: so that no more are too old than a frame can do
const CROWDED = 9u;				// and by how many shelves all looks ask coarser bricks, a number with a point: so that all of them find room
const EAGER = 10u;				// and what share of the places whose light is wanted ask for it, a number with a point: so that the list has room for all that do, and none is always left out
const COUNTED = 11u;			// and four numbers for a report ( glance.wgsl )
const LEFT = 15u;				// and what share of the stock had been free with all in it that were asked for, a number with a point; below zero: so much more than it holds
const LISTS = array<u32, 4>( 16u, 16400u, 49168u, 12304u );			// where their numbers begin,
const UPTO = array<u32, 4>( 12304u, 49168u, 114704u, 16400u );		// and end;
const OF_GRAINS = 114704u;		// and where the bits do: first the grains', then the bricks'
const OF_BRICKS = OF_GRAINS + 114688u;

@group( 0 ) @binding( 41 ) var<storage, read_write> asked: array<atomic<u32>>;

fn ask( what: u32, bits: u32, i: u32 ) {

	let at = bits + ( i >> 5u );
	let bit = 1u << ( i & 31u );
	if ( ( atomicLoad( &asked[ at ] ) & bit ) != 0u ) { return; }
	if ( ( atomicOr( &asked[ at ], bit ) & bit ) != 0u ) { return; }
	let n = LISTS[ what ] + atomicAdd( &asked[ what ], 1u );
	if ( n < UPTO[ what ] ) { atomicStore( &asked[ n ], i ); }

}
