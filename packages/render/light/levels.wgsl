// needs: common.wgsl, volume.wgsl
// Where the volume's levels stand, and where the store has what they know. Declares its binding itself,
// beside the probes'.
//
// A level is a window that glides over a grid fixed in the world, by whole probes. What is known of a cell is
// kept at the cell's number in that grid, less the store's width as often as it goes: so nothing is moved
// when the window is, nothing that stays in it changes, and what comes in on one side takes the room of
// what has left on the other. A cell or a probe is counted here from the window's low corner.
@group( 3 ) @binding( 0 ) var<uniform> volume: Volume;

/** The last of the levels there are. */
fn widest() -> u32 { return u32( volume.mapped.w ) - 1; }

/** How many cells a level has each way, and probes; and how many half levels lie before it in a store. */
fn cellsOf( level: u32 ) -> vec3u { return select( CELLS, CELLS / vec3u( 1, 2, 1 ), level >= FLAT && level < FLAT + FLATS ); }
fn probesOf( level: u32 ) -> vec3u { return cellsOf( level ) / 2; }
fn halvesBefore( level: u32 ) -> u32 { return 2 * level - clamp( level, FLAT, FLAT + FLATS ) + FLAT; }

fn keptCell( level: u32, c: vec3u ) -> vec3u { return ( c + volume.turns[ level ].xyz ) & ( cellsOf( level ) - 1 ); }
fn keptProbe( level: u32, c: vec3u ) -> vec3u { return ( c + volume.turns[ level ].xyz / 2 ) & ( probesOf( level ) - 1 ); }

/** A spot on the ground is kept as the cells over it are. */
fn keptSpot( level: u32, c: vec2u ) -> vec2u { return ( c + volume.turns[ level ].xz ) & ( CELLS.xz - 1 ); }

/** A cell's number in the buffers, and a probe's. */
fn cellAt( level: u32, c: vec3u ) -> u32 { return halvesBefore( level ) * ( CELLS.x * CELLS.y * CELLS.z / 2 ) + boxAt( keptCell( level, c ), cellsOf( level ) ); }
fn probeAt( level: u32, c: vec3u ) -> u32 { return halvesBefore( level ) * ( PROBES.x * PROBES.y * PROBES.z / 2 ) + boxAt( keptProbe( level, c ), probesOf( level ) ); }

/** Where the textures have what a cell stops of the high things' (the low things' lies LOW_THINGS beside it), and how much of the sun the mist round a probe sees. */
const LOW_THINGS = vec3u( CELLS.x, 0, 0 );
fn stopsAt( level: u32, c: vec3u ) -> vec3u { return keptCell( level, c ) + vec3u( 0, halvesBefore( level ) * CELLS.y / 2, 0 ); }
/** So many cells each way make a block, of which one number says whether anything is in it (gaps.wgsl); and where that is kept. */
const BLOCK = 4u;
fn blockAt( level: u32, c: vec3u ) -> vec3u { return stopsAt( level, c ) / BLOCK; }
fn mistAt( level: u32, c: vec3u ) -> vec3u { return keptProbe( level, c ) + vec3u( 0, 0, level * PROBES.z ); }

/** The room of a level's part and term in the probes' textures: its probes, with those of the far side once more round
 * them, for what blends over the edge of the store. */
const ROOM = PROBES + 2;
fn roomOf( level: u32, part: u32, term: u32 ) -> vec3u { return vec3u( ROOM.x * part, halvesBefore( level ) * PROBES.y / 2 + 2 * level, ROOM.z * term ); }
fn probeTexel( level: u32, part: u32, term: u32, c: vec3u ) -> vec3u { return keptProbe( level, c ) + 1 + roomOf( level, part, term ); }

/** Whether the sky's maps hold all that stands round a place: farther out the probes tell how much of its light comes there. */
fn skyMapped( p: vec3f ) -> bool { return length( p.xz - volume.mapped.xy ) < volume.mapped.z; }

/** How far inside of where a level is asked a place lies, in its cells: below 0 it is out of the probes' reach. */
fn inside( level: u32, p: vec3f ) -> f32 {

	let q = ( p - volume.levels[ level ].xyz ) / volume.levels[ level ].w;
	let d = min( q - volume.begins[ level ].xyz, volume.ends[ level ].xyz - q );
	return min( d.x, min( d.y, d.z ) ) - 1;

}

/** The finest level a place lies in; one more than the widest if none. */
fn levelOf( p: vec3f ) -> u32 {

	var l = 0u;
	while ( l <= widest() && inside( l, p ) < 0 ) { l ++; }
	return l;

}

/** The finest level, from this one on, that knows a place. */
fn levelFrom( first: u32, p: vec3f ) -> u32 {

	var l = first;
	while ( l < widest() && inside( l, p ) < 0 ) { l ++; }
	return l;

}
