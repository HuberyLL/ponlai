// tiles.wgsl: the cells that a kernel runs over when it is given a list of tiles ( Lively.ts ) and not a whole field: one group to a tile of 8 × 8 cells.

const LISTED = 512u;		// so many tiles to a row of the list; its last row says how many there are

@group( 0 ) @binding( 20 ) var tiles: texture_2d<u32>;

// Which cell this is; one outside every field where the list has no more tiles. z: how many steps ago the tile was last run over.
fn cell_of( group: vec3u, own: vec3u ) -> vec3u {

	let n = group.x + group.y * 65535u;
	let last_row = textureDimensions( tiles ).y - 1u;
	if ( n >= textureLoad( tiles, vec2u( 0u, last_row ), 0 ).x ) { return vec3u( 1u << 30u ); }
	let t = textureLoad( tiles, vec2u( n % LISTED, n / LISTED ), 0 ).x;
	return vec3u( vec2u( t & 1023u, ( t >> 10u ) & 1023u ) * 8u + own.xy, t >> 20u );

}

/** 0: a kernel that is run over a whole field all the same, a group to a tile */
override CHOSEN = 1u;
fn cell_in( group: vec3u, own: vec3u ) -> vec3u {

	if ( CHOSEN == 0u ) { return vec3u( group.xy * 8u + own.xy, 1u ); }
	return cell_of( group, own );

}
