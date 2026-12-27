// needs: format.wgsl, and how corners move (still.wgsl)
// Draws the picked blocks: for each pixel which triangle of which it is, and how deep. All else is asked of the triangle later.

struct Look { toClip: mat4x4f, eye: vec4f, begins: vec4u }      // eye.w: 1 seen from a place, 0 from afar along `eye`, 2 from a place, along lines that bend towards straight down; begins: where the view's picks begin, and how many fit there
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

override FULL = false;      // the blocks with many triangles, which lie at the end of the list

struct Out { @builtin( position ) @invariant clip: vec4f, @location( 0 ) @interpolate( flat, either ) id: u32, @location( 1 ) uv: vec2f, @location( 2 ) @interpolate( flat, either ) material: u32 }
/** And where it is in the world, for a picture that leaves out some of what it sees. */
struct Placed { @builtin( position ) @invariant clip: vec4f, @location( 0 ) @interpolate( flat, either ) id: u32, @location( 1 ) uv: vec2f, @location( 2 ) @interpolate( flat, either ) material: u32, @location( 3 ) place: vec3f }

fn placed( vertex: u32, instance: u32 ) -> Placed {

	let pick = look.begins.x + select( instance, look.begins.y - 1 - instance, FULL );
	let at = picks[ pick ];
	let b = blocks[ at.block ];
	let t = vertex / 3;
	var o: Placed;
	o.clip = vec4f( 2, 2, 2, 1 );
	if ( t >= ( b.count & 0xffff ) ) { return o; }
	let tri = triangles[ b.triangle + t ];
	let p = places[ at.place ];
	let k = vertex % 3;
	var here: vec3f;
	if ( sheets[ tri >> 24 ] == 0 ) {

		// (only the side it faces. All three corners ask it in the same words: of a triangle seen along its edge each would round
		// its own answer, and one that stays away alone would draw it out across the picture)
		let all = array( cornerAt( p, b, tri & 255 ), cornerAt( p, b, ( tri >> 8 ) & 255 ), cornerAt( p, b, ( tri >> 16 ) & 255 ) );
		let faces = cross( all[ 1 ] - all[ 0 ], all[ 2 ] - all[ 0 ] );
		// (what turns away from the straight line and from above turns away from all between them)
		if ( dot( faces, look.eye.xyz - all[ 0 ] * min( look.eye.w, 1 ) ) <= 0 && ( look.eye.w <= 1 || faces.y <= 0 ) ) { return o; }
		here = all[ k ];

	} else { here = cornerAt( p, b, ( tri >> ( 8 * k ) ) & 255 ); }
	o.clip = drawn( look.toClip * vec4f( here, 1 ), here, turned( p, normalAt( b, ( tri >> ( 8 * k ) ) & 255 ) ), tri >> 24 );
	o.id = pick * MOST_TRIANGLES + t;
	o.uv = unpack2x16float( corners[ ( b.corner + ( ( tri >> ( 8 * k ) ) & 255 ) ) * CORNER_WORDS + 3 ] );
	o.material = tri >> 24;
	o.place = here;
	return o;

}

@vertex fn vs( @builtin( vertex_index ) vertex: u32, @builtin( instance_index ) instance: u32 ) -> Out {

	let o = placed( vertex, instance );
	return Out( o.clip, o.id, o.uv, o.material );

}

@vertex fn vsPlaced( @builtin( vertex_index ) vertex: u32, @builtin( instance_index ) instance: u32 ) -> Placed { return placed( vertex, instance ); }

@fragment fn fs( i: Out ) -> @location( 0 ) u32 {

	if ( ! covers( i.uv, i.material, dpdx( i.uv ), dpdy( i.uv ) ) ) { discard; }
	return i.id;

}

@fragment fn fsPlaced( i: Placed ) -> @location( 0 ) u32 {

	// (how it changes to the next pixel is asked before anything is left out)
	let across = dpdx( i.uv );
	let up = dpdy( i.uv );
	if ( leaves( i.place ) || ! covers( i.uv, i.material, across, up ) ) { discard; }
	return i.id;

}
