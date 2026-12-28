// needs: common.wgsl, waterknots.wgsl, waterfield.wgsl
// Makes the pieces of the water ready to be asked, and lists which of them may be seen in each tile of the picture, link by link.
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<storage, read> knots: array<Knot>;
@group( 0 ) @binding( 2 ) var<storage, read_write> heads: array<atomic<u32>>;      // the last link of each tile, 0: none; and in front of them how many links there are
@group( 0 ) @binding( 3 ) var<storage, read_write> links: array<vec2u>;            // a piece, and the link before it

@group( 0 ) @binding( 4 ) var<storage, read_write> pieces: array<Piece>;
@group( 0 ) @binding( 5 ) var<uniform> now: Now;

/** Pixels to a tile, each way. */
const TILE = 8u;

/** A place in pixels, and how far ahead it lies. */
fn pictured( p: vec3f ) -> vec3f {

	let q = p - eye.at.xyz;
	let deep = dot( q, eye.ahead.xyz );
	let st = vec2f( dot( q, eye.right.xyz ) / dot( eye.right.xyz, eye.right.xyz ), - dot( q, eye.up.xyz ) / dot( eye.up.xyz, eye.up.xyz ) ) / max( deep, 0.02 );
	return vec3f( ( 0.5 * st + 0.5 ) * vec2f( eye.right.w, eye.up.w ), deep );

}

/** One piece, ready to be asked. */
fn opened_( a: Knot, b: Knot, c: Knot, strand: u32 ) -> Piece {

	let begins = 0.5 * ( a.at + b.at ) - eye.at.xyz;
	let ends = 0.5 * ( b.at + c.at ) - eye.at.xyz;
	let knot = b.at - eye.at.xyz;
	let middle = 0.5 * ( begins + ends );
	// (one that is thinner than a pixel is drawn as wide as one, and fainter)
	let least = 0.55 * 2 * length( eye.up.xyz ) / eye.up.w * length( middle );
	let shown = max( vec3f( 0.5 * ( a.wide + b.wide ), b.wide, 0.5 * ( b.wide + c.wide ) ), vec3f( select( 0.0, least, b.wide > 0 && b.made != FILM ) ) );
	var out: Piece;
	out.a = begins;
	out.b = 2 * ( knot - begins );
	out.c = begins - 2 * knot + ends;
	out.wideA = shown.x;
	out.wideB = shown.y;
	out.wideC = shown.z;
	out.acrossA = foldedAs( normalize( a.across + b.across + vec3f( 0, 1e-9, 0 ) ) );
	out.acrossB = foldedAs( normalize( b.across + c.across + vec3f( 0, 1e-9, 0 ) ) );
	out.broadA = 0.5 * ( a.broad + b.broad );
	out.broadB = 0.5 * ( b.broad + c.broad );
	out.middle = middle;
	out.far = 0.5 * distance( begins, ends ) + 0.5 * distance( knot, middle ) + reachOf( a, b, c, max( max( shown.x, shown.y ), shown.z ) );
	out.beadsA = 0.5 * ( a.beads + b.beads );
	out.beadsB = 0.5 * ( b.beads + c.beads );
	out.parted = pack4x8unorm( vec4f( 0.5 * ( a.parted + b.parted ), 0.5 * ( b.parted + c.parted ), 0.5 * b.ripples, 0 ) ) | ( ( b.own >> 16 ) << 24 );
	out.long = distance( begins, ends ) + 0.3 * distance( knot, middle );
	out.skin = pack4x8unorm( vec4f( b.froth, min( b.wide / max( shown.y, 1e-6 ), 1 ), b.airy, 0 ) ) | ( b.made << 24 );
	out.strand = strand | ( b.own << 16 );
	out.onA = 0.5 * ( a.on + b.on );
	out.onB = 0.5 * ( b.on + c.on );
	return out;

}

/** The least that a piece of a strand is long in the picture, pixels. Were they shorter, the same water would crowd ever more of them into a tile the farther off it is, and a tile has room for so many (watertrace.wgsl `MOST`). */
const LEAST = 2.0;

/** How many knots a strand's pieces go on by, so that they are not too short, and which of its knots is the last. */
fn apartOn( strand: u32 ) -> vec2u {

	var last = 0u;
	var long = 0.0;
	var before = vec2f( 0 );
	for ( var n = 0u; n < KNOTS; n ++ ) {

		let k = knots[ strand * KNOTS + n ];
		if ( ! told( k ) ) { break; }
		let here = pictured( k.at ).xy;
		if ( n > 0 ) { long += distance( here, before ); }
		before = here;
		last = n;

	}
	// (a strand has two pieces at least)
	var apart = 1u;
	while ( apart < 8 && 4 * apart <= last && long * f32( apart ) < LEAST * f32( last ) ) { apart *= 2; }
	return vec2u( apart, last );

}

@compute @workgroup_size( 64 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= now.strands * PIECES + now.drops ) { return; }
	let of_ = knotOf( id.x, now.strands );
	var on = vec3u( of_.x, of_.x + 1, of_.x + 2 );
	if ( of_.y < now.strands ) {

		let told_ = apartOn( of_.y );
		let first = of_.y * KNOTS + id.x % PIECES * told_.x;
		let last = of_.y * KNOTS + told_.y;
		if ( first + told_.x >= last ) { return; }
		on = vec3u( first, first + told_.x, min( first + 2 * told_.x, last ) );

	}
	let a = knots[ on.x ];
	let b = knots[ on.y ];
	let c = knots[ on.z ];
	let wide = max( max( a.wide, b.wide ), c.wide );
	if ( wide <= 1e-5 || ! told( a ) || ! told( b ) || ! told( c ) ) { return; }
	let begins = 0.5 * ( a.at + b.at );
	let ends = 0.5 * ( b.at + c.at );
	// (its curve bows out from the straight line between its ends by no more than half as far as the knot does)
	let far = 0.5 * distance( b.at, 0.5 * ( begins + ends ) ) + reachOf( a, b, c, wide );
	let p = pictured( begins );
	let q = pictured( ends );
	let deep = min( p.z, q.z ) - far;
	if ( max( p.z, q.z ) + far < 0.02 ) { return; }
	let pixels = 0.5 * eye.up.w / length( eye.up.xyz );
	let size = vec2f( eye.right.w, eye.up.w );
	let reach = far * pixels / max( deep, 0.05 ) + 1.5;
	let low = min( p.xy, q.xy ) - reach;
	let high = max( p.xy, q.xy ) + reach;
	if ( any( high < vec2f( 0 ) ) || any( low >= size ) ) { return; }
	let tiles = vec2u( ceil( size / f32( TILE ) ) );
	let from_ = vec2u( max( low, vec2f( 0 ) ) ) / TILE;
	let to = min( vec2u( min( high, size - 1 ) ) / TILE, tiles - 1 );
	pieces[ id.x ] = opened_( a, b, c, of_.y );
	let way = q.xy - p.xy;
	let long = max( dot( way, way ), 1e-6 );
	for ( var y = from_.y; y <= to.y; y ++ ) { for ( var x = from_.x; x <= to.x; x ++ ) {

		let middle = ( vec2f( vec2u( x, y ) ) + 0.5 ) * f32( TILE );
		let t = clamp( dot( middle - p.xy, way ) / long, 0, 1 );
		if ( distance( middle, p.xy + way * t ) > reach + 0.7072 * f32( TILE ) ) { continue; }
		let link = atomicAdd( &heads[ 0 ], 1 ) + 1;
		if ( link >= arrayLength( &links ) ) { return; }
		links[ link ] = vec2u( id.x, atomicExchange( &heads[ 1 + y * tiles.x + x ], link ) );

	} }

}
