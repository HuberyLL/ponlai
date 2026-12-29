// needs: format.wgsl, how corners move (still.wgsl), and the bindings `corners` and `triangles`
// A block's corners, read back from their words (Pack.ts writes them). There are two ways they lie: corners that several
// triangles share, CORNER_WORDS each, which a triangle names; and, in a block of loose triangles, LOOSE_WORDS a triangle, with
// what all three of its corners have in common kept once. There the corners are counted through: a triangle's are 3 t to 3 t + 2.

/** Which of its block's corners is a triangle's `k`-th; `word` is the triangle's own. */
fn cornerIn( b: Block, t: u32, word: u32, k: u32 ) -> u32 { return select( ( word >> ( 8 * k ) ) & 255, t * 3 + k, isLoose( b ) ); }

/** Where a corner lies: two words, three numbers of 16 bits, and 16 bits more. */
fn placeWords( b: Block, corner: u32 ) -> vec2u {

	let w = b.corner + select( corner * CORNER_WORDS, corner / 3 * LOOSE_WORDS + corner % 3 * 2, isLoose( b ) );
	return vec2u( corners[ w ], corners[ w + 1 ] );

}
fn unpackedAt( b: Block, words: vec2u ) -> vec3f { return b.origin + b.step * vec3f( f32( words.x & 0xffff ), f32( words.x >> 16 ), f32( words.y & 0xffff ) ); }

/** A corner's sway where its part stands (Mesh.ts `CORNER.sway`); `words` are its own. */
fn swayWords( p: Place, b: Block, corner: u32, words: vec2u ) -> vec3f {

	if ( isLoose( b ) ) { let w = b.corner + corner / 3 * LOOSE_WORDS; return swayOf( p, corners[ w + 1 ], corners[ w + 3 ] >> 16 ); }
	return swayOf( p, words.y, corners[ b.corner + corner * CORNER_WORDS + 5 ] );

}

/** How a loose triangle is moved from where it rests: as its first corner is, all of it, for it hangs together with nothing. */
fn shiftOf( p: Place, b: Block, t: u32 ) -> vec3f {

	let words = placeWords( b, t * 3 );
	let rest = stands( p, unpackedAt( b, words ) );
	return moved( rest, swayWords( p, b, t * 3, words ) ) - rest;

}

fn normalAt( b: Block, corner: u32 ) -> vec3f {

	let n = corners[ b.corner + select( corner * CORNER_WORDS + 2, corner / 3 * LOOSE_WORDS + 6, isLoose( b ) ) ];
	return vec3f( vec3i( vec3u( n << 22, n << 12, n << 2 ) ) >> vec3u( 22 ) ) / 511;

}

fn uvAt( b: Block, corner: u32 ) -> vec2f {

	if ( ! isLoose( b ) ) { return unpack2x16float( corners[ b.corner + corner * CORNER_WORDS + 3 ] ); }
	// ( six numbers of ten bits, wherever there was room, in parts of a power of two )
	let w = b.corner + corner / 3 * LOOSE_WORDS;
	let first = corners[ w + 8 ];
	let own = triangles[ b.triangle + corner / 3 ];
	let last = corners[ w + 5 ] >> 16;
	let k = corner % 3;
	let q = select( select( vec2u( own >> 10, last >> 5 ), vec2u( first >> 20, own ), k == 1 ), vec2u( first, first >> 10 ), k == 0 ) & vec2u( 1023 );
	return vec2f( q ) / 1023 * exp2( f32( last & 31 ) - 8 );

}

fn toneAt( b: Block, corner: u32 ) -> vec4f { return unpack4x8unorm( corners[ b.corner + select( corner * CORNER_WORDS + 4, corner / 3 * LOOSE_WORDS + 7, isLoose( b ) ) ] ); }
