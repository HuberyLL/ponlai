// needs: format.wgsl, and how corners move (still.wgsl)
// The picked blocks as both ways of drawing them read them: the card's own (draw.wgsl) and ours (raster.wgsl). They must put
// every corner at the same place, to the last bit.

struct Look { toClip: mat4x4f, eye: vec4f, begins: vec4u }      // eye.w: 1 seen from a place, 0 from afar along `eye`, 2 from a place, along lines that bend towards straight down; begins: where the view's picks begin, and how many fit there; and as a number with a fraction, metres, how near to the eye leaves thin out, that none is ever in its face; the picture's width, and above it its height, pixels
@group( 0 ) @binding( 0 ) var<uniform> look: Look;
@group( 0 ) @binding( 1 ) var<storage, read> blocks: array<Block>;
@group( 0 ) @binding( 2 ) var<storage, read> places: array<Place>;
@group( 0 ) @binding( 3 ) var<storage, read> picks: array<Pick>;
@group( 0 ) @binding( 4 ) var<storage, read> corners: array<u32>;
@group( 0 ) @binding( 5 ) var<storage, read> triangles: array<u32>;
@group( 0 ) @binding( 6 ) var<storage, read> sheets: array<u32>;      // for each material whether both its sides are seen

/** A corner where it is now, in the world. */
fn cornerAt( p: Place, b: Block, corner: u32 ) -> vec3f {

	let w = ( b.corner + corner ) * CORNER_WORDS;
	let v = corners[ w ];
	let zs = corners[ w + 1 ];
	return moved( stands( p, b.origin + b.step * vec3f( f32( v & 0xffff ), f32( v >> 16 ), f32( zs & 0xffff ) ) ), swayOf( p, zs, corners[ w + 5 ] ) );

}

/** The way the surface faces at a corner, in its thing's own room. */
fn normalAt( b: Block, corner: u32 ) -> vec3f {

	let n = corners[ ( b.corner + corner ) * CORNER_WORDS + 2 ];
	return vec3f( vec3i( vec3u( n << 22, n << 12, n << 2 ) ) >> vec3u( 22 ) ) / 511;

}

/** Whether a block's triangle is left out: where something else takes the thing's place, and right before the eye. */
fn gone( p: Place, b: Block, block: u32, t: u32, material: u32 ) -> bool {

	let lot = ( ( ( block * 1597334677u ) ^ ( t * 3812015801u ) ) * 2246822519u ) >> 24;
	if ( ( p.thing >> 24 ) > lot ) { return true; }
	let thins = bitcast<f32>( look.begins.z );
	return thins > 0 && sheets[ material ] == 1 && 256 * ( 1 - smoothstep( 0.3 * thins, thins, distance( stands( p, b.tight.xyz ), look.eye.xyz ) ) ) > f32( lot );

}
