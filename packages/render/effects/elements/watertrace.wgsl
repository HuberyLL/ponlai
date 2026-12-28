// needs: common.wgsl, waterknots.wgsl, waterfield.wgsl, watermet.wgsl, still.wgsl, faces.wgsl, shown.wgsl
// Finds the water's skin along the ray of every pixel: where the ray goes in and where it comes out again, which way the skin faces at both, and
// the same once more for what lies behind that. The skin is where the distance to it is nothing, and a ray may always go on by as much
// as it is off (Hart, Sphere Tracing, 1996); each tile asks only the pieces that may be seen in it.
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<storage, read> knots: array<Knot>;
@group( 0 ) @binding( 2 ) var<storage, read> heads: array<u32>;
@group( 0 ) @binding( 10 ) var<storage, read> links: array<vec2u>;
@group( 0 ) @binding( 11 ) var<storage, read_write> met: array<Met>;                   // two for each pixel
@group( 0 ) @binding( 12 ) var scene: texture_depth_2d;
@group( 0 ) @binding( 13 ) var<uniform> now: vec4f;                    // x: the second

const TILE = 8u;
/** The most pieces that one tile looks at: of more it takes the nearest. */
const MOST = 128u;

var<workgroup> pieces: array<Piece, MOST>;
var<workgroup> listed: array<u32, MOST>;
var<workgroup> count: u32;

/** How far off a piece lies. */
fn farOf( piece: u32 ) -> f32 { return distance( knots[ knotOf( piece ).x + 1 ].at, eye.at.xyz ); }

/** The pieces of a tile, in no order. */
fn list( tile: u32 ) {

	var n = 0u;
	var link = heads[ 1 + tile ];
	var farthest = 0u;
	var off = - 1.0;
	while ( link != 0 ) {

		let one = links[ link ];
		if ( n < MOST ) { listed[ n ] = one.x; n ++; } else {

			// (it is full: the farthest of them goes, for it is hidden the most)
			if ( off < 0 ) { for ( var i = 0u; i < MOST; i ++ ) { let f = farOf( listed[ i ] ); if ( f > off ) { off = f; farthest = i; } } }
			if ( farOf( one.x ) < off ) { listed[ farthest ] = one.x; off = - 1; }

		}
		link = one.y;

	}
	count = n;

}

/** One piece, ready to be asked. */
fn opened_( piece: u32 ) -> Piece {

	let k = knotOf( piece );
	let a = knots[ k.x ];
	let b = knots[ k.x + 1 ];
	let c = knots[ k.x + 2 ];
	let begins = 0.5 * ( a.at + b.at ) - eye.at.xyz;
	let ends = 0.5 * ( b.at + c.at ) - eye.at.xyz;
	let knot = b.at - eye.at.xyz;
	let middle = 0.5 * ( begins + ends );
	// (one that is thinner than a pixel is drawn as wide as one, and fainter)
	let least = 0.55 * 2 * length( eye.up.xyz ) / eye.up.w * length( middle );
	let shown = max( vec3f( 0.5 * ( a.wide + b.wide ), b.wide, 0.5 * ( b.wide + c.wide ) ), vec3f( select( 0.0, least, b.wide > 0 && b.rim < 1.5 ) ) );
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
	out.parted = pack4x8unorm( vec4f( 0.5 * ( a.parted + b.parted ), 0.5 * ( b.parted + c.parted ), 0.5 * b.ripples, b.mass ) );
	out.long = distance( begins, ends ) + 0.3 * distance( knot, middle );
	out.skin = pack4x8unorm( vec4f( b.froth, min( b.wide / max( shown.y, 1e-6 ), 1 ), b.airy, 0.5 * b.rim ) );
	out.strand = k.y;
	out.onA = 0.5 * ( a.on + b.on );
	out.onB = 0.5 * ( b.on + c.on );
	return out;

}

var<private> asked: vec4u;      // the pieces that this ray may meet, a bit each

/** How far a place is from all of them. */
fn off( p: vec3f ) -> Near {

	var all = Near( 1e3, 0 );
	var one = Near( 1e3, 0 );      // of the strand that is just being asked
	var of_ = 0xffffffffu;
	for ( var w = 0u; w < 4; w ++ ) {

		var bits = asked[ w ];
		while ( bits != 0 ) {

			let i = w * 32 + firstTrailingBit( bits );
			bits &= bits - 1;
			let m = p - pieces[ i ].middle;
			let beyond = pieces[ i ].far + max( min( all.off, one.off ), 0 );
			if ( dot( m, m ) > beyond * beyond ) { continue; }
			let own = offPiece( &pieces[ i ], p );
			if ( pieces[ i ].strand != of_ ) {

				if ( of_ != 0xffffffffu ) { all = joined( all, one ); }
				one = own;
				of_ = pieces[ i ].strand;

			} else if ( own.off < one.off ) { one = own; }

		}

	}
	return joined( all, one );

}

/** Small waves are so much longer along a strand than across it: what flows is drawn out. */
const LONGER = 0.15;

/** A place on a piece as the water counts, which moves along it: how far on, how far aside and how far out, metres; and those three ways. */
struct Counted { at: vec3f, goes: vec3f, across: vec3f, third: vec3f }
fn countedOn( q: ptr<workgroup, Piece>, p: vec3f ) -> Counted {

	// (waves go over a mass every way alike, and do not turn with it)
	if ( unpack4x8unorm( ( *q ).parted ).w > 0.5 ) { return Counted( ( p - ( *q ).a ) / vec3f( LONGER, 1, 1 ), vec3f( 1 / LONGER, 0, 0 ), vec3f( 0, 1, 0 ), vec3f( 0, 0, 1 ) ); }
	let t = nearestOn( q, p );
	let goes = normalize( ( *q ).b + 2 * t * ( *q ).c + vec3f( 0, 1e-9, 0 ) );
	let across = acrossAt( q, t, goes );
	let third = cross( goes, across );
	let off = p - ( *q ).a - ( ( *q ).c * t + ( *q ).b ) * t;
	let on = mix( ( *q ).onA, ( *q ).onB, t );
	return Counted( vec3f( on, dot( off, across ), dot( off, third ) + 1.7 * f32( ( *q ).strand ) ), goes, across, third );

}

/** Small waves on one piece: how they lean, by the slope of uneven lumps that are longer along it than across; they go with the water and slide over it. The finest are not seen from afar: what is lost of their steepness, squared, comes last. */
fn wavesOn( q: ptr<workgroup, Piece>, p: vec3f, pixel: f32 ) -> vec4f {

	let own = countedOn( q, p );
	let ripples = 2 * unpack4x8unorm( ( *q ).parted ).z;
	let at = own.at * vec3f( LONGER, 1, 1 ) + vec3f( 0.05, 0.03, - 0.02 ) * now.x;
	var lean = vec3f( 0 );
	var lost = 0.0;
	var fine = 12.0;
	var steep = ripples;
	for ( var o = 0u; o < 3; o ++ ) {

		let seen = smoothstep( 2.5, 7.0, 1 / ( fine * pixel ) );
		if ( seen > 0 ) { lean += ( seen * steep ) * lumpsOf( at * fine + 9.1 * f32( o ) ).xyz; }
		lost += ( 1 - seen * seen ) * steep * steep;
		fine *= 2.7;
		steep *= 0.35;

	}
	return vec4f( own.goes * ( LONGER * lean.x ) + own.across * lean.y + own.third * lean.z, lost );

}

/** How much of a place on a piece is foam, of what part of it there is any: patches that are drawn out along it, of bubbles that are seen through but for their rims. */
fn foamOn( q: ptr<workgroup, Piece>, p: vec3f, much: f32, pixel: f32 ) -> f32 {

	if ( much < 0.02 ) { return 0; }
	let at = countedOn( q, p ).at * vec3f( 0.35, 1, 1 );
	let there = smoothstep( 1 - much, 1.4 - much, 0.5 + 0.5 * ( lumpsOf( at * 34 ).w + 0.6 * lumpsOf( at * 80 ).w ) );
	let rims = 1 - smoothstep( 0.05, 0.3, abs( lumpsOf( at * 190 ).w ) );
	return there * mix( 0.4, 0.15 + 0.85 * rims, smoothstep( 1.0, 3.0, 1 / ( 190 * pixel ) ) );

}

/** What the skin is like at a place on it: how much of it is foam, how much of a pixel it fills, how much air is under it, and how uneven it is beyond what is seen; how it leans with its waves; and whether it is of something so small that a pixel holds all of it: what all that is near has a part in. `slant`: how the picture shortens it there. */
struct Skin { like_: vec4f, lean: vec3f, tiny: f32 }
fn skinOf( p: vec3f, pixel: f32, slant: f32 ) -> Skin {

	var out = Skin( vec4f( 0 ), vec3f( 0 ), 0 );
	var sum = 1e-9;
	for ( var w = 0u; w < 4; w ++ ) {

		var bits = asked[ w ];
		while ( bits != 0 ) {

			let i = w * 32 + firstTrailingBit( bits );
			bits &= bits - 1;
			let own = offPiece( &pieces[ i ], p );
			let much = exp( - max( own.off, 0 ) / ( 0.15 * own.wide + 1e-4 ) );
			if ( much < 0.03 ) { continue; }
			// (small drops are drawn round by their skin)
			let waves = wavesOn( &pieces[ i ], p, pixel / slant ) * min( own.wide / 0.01, 1 );
			let own_ = unpack4x8unorm( pieces[ i ].skin );
			out.like_ += much * vec4f( foamOn( &pieces[ i ], p, own_.x, pixel ), own_.yz, waves.w );
			out.lean += much * waves.xyz;
			out.tiny += much * smoothstep( 1.5, 0.6, ( own.wide + pieces[ i ].broadA ) / pixel );
			sum += much;

		}

	}
	return Skin( out.like_ / sum, out.lean / sum, out.tiny / sum );

}

/** A way out of the water as its waves turn it. */
fn waved( n: vec3f, lean: vec3f ) -> vec3f { return normalize( n - WAVES * ( lean - n * dot( lean, n ) ) ); }

/** Water that lies on what is there as a film: how thick it is at a place on that, which way its skin faces, and how uneven it is beyond what is seen. */
struct Film { thick: f32, faces: vec3f, lost: f32 }
fn filmAt( n: u32, p: vec3f, faces: vec3f, pixel: f32 ) -> Film {

	/** the most there is of it, metres */
	const MOST_ = 0.005;
	var thick = 0.0;
	var steep = vec3f( 0 );
	var lean = vec3f( 0 );
	var lost = 0.0;
	for ( var i = 0u; i < n; i ++ ) {

		if ( rimOf( pieces[ i ].skin ) < 1.5 ) { continue; }
		let m = p - pieces[ i ].middle;
		if ( dot( m, m ) > pieces[ i ].far * pieces[ i ].far ) { continue; }
		let t = nearestOn( &pieces[ i ], p );
		let off = m + pieces[ i ].middle - pieces[ i ].a - ( pieces[ i ].c * t + pieces[ i ].b ) * t;
		let wide = max( mix( pieces[ i ].broadA, pieces[ i ].broadB, t ), 1e-4 );
		let k = dot( off, off ) / ( wide * wide );
		if ( k >= 1 ) { continue; }
		// (two pieces of one strand share its middle: neither ends where the other begins)
		let own = mix( pieces[ i ].wideA, pieces[ i ].wideC, t ) * ( 1 - k );
		let waves = wavesOn( &pieces[ i ], p, pixel );
		thick += own * ( 1 - k );
		steep -= off * ( 4 * own / ( wide * wide ) );
		lean += waves.xyz * own;
		lost += waves.w * own;

	}
	// (much of it is even in the end)
	let left = exp( - thick / MOST_ );
	let sum = max( thick, 1e-6 );
	let all = steep * left + lean * ( WAVES * min( sum / 0.002, 1 ) / sum );
	return Film( MOST_ * ( 1 - left ), normalize( faces - ( all - faces * dot( all, faces ) ) ), lost / sum );

}

/** The way out of the water at a place on its skin: from four places round it. */
fn outward( p: vec3f, e: f32 ) -> vec3f {

	let k = vec2f( 1, - 1 );
	return normalize( k.xyy * off( p + k.xyy * e ).off + k.yyx * off( p + k.yyx * e ).off + k.yxy * off( p + k.yxy * e ).off + k.xxx * off( p + k.xxx * e ).off + vec3f( 0, 1e-12, 0 ) );

}

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u, @builtin( workgroup_id ) group: vec3u, @builtin( local_invocation_index ) own: u32 ) {

	let size = vec2u( u32( eye.right.w ), u32( eye.up.w ) );
	let across = ( size.x + TILE - 1 ) / TILE;
	if ( own == 0 ) { list( group.y * across + group.x ); }
	let n = workgroupUniformLoad( &count );
	// (by their numbers, so that they are always asked in one order: each finds how many come before it)
	for ( var i = own; i < n; i += 64 ) {

		var before = 0u;
		for ( var j = 0u; j < n; j ++ ) { before += select( 0u, 1u, listed[ j ] < listed[ i ] ); }
		pieces[ before ] = opened_( listed[ i ] );

	}
	workgroupBarrier();
	if ( any( id.xy >= size ) ) { return; }
	let k = ( id.y * size.x + id.x ) * 2;
	let none = Met( 0, 0, 0, 0, 0 );
	met[ k ] = none;
	met[ k + 1 ] = none;
	if ( n == 0 ) { return; }

	let ray = rayOf( eye, id.xy );
	let d = normalize( ray );
	let behind = length( ray ) * eye.at.w / max( textureLoad( scene, id.xy, 0 ), 1e-5 );
	let pixel = 2 * length( eye.up.xyz ) / eye.up.w;
	var from_ = 1e6;
	var to = 0.0;
	asked = vec4u( 0 );
	var films = false;
	for ( var i = 0u; i < n; i ++ ) {

		if ( rimOf( pieces[ i ].skin ) > 1.5 ) { films = true; continue; }

		let m = pieces[ i ].middle;
		let far = pieces[ i ].far;
		let along = dot( m, d );
		let aside = m - d * along;
		let half = far * far - dot( aside, aside );
		if ( half <= 0 || along + far < 0 ) { continue; }
		// (and nearer than that to its straight line)
		let line_ = pieces[ i ].b + pieces[ i ].c;
		let over = cross( d, line_ );
		let long = length( over );
		if ( long > 1e-6 && abs( dot( pieces[ i ].a, over ) ) / long > far - 0.5 * length( line_ ) + 1e-4 ) { continue; }
		asked[ i / 32 ] |= 1u << ( i % 32 );
		from_ = min( from_, along - sqrt( half ) );
		to = max( to, along + sqrt( half ) );

	}
	to = min( to, behind );
	var layer = 0u;
	var t = max( from_, 0.05 );
	for ( ; layer < 2; layer ++ ) {

		var found = false;
		for ( var i = 0; i < 40 && t < to; i ++ ) {

			let o = off( d * t ).off;
			if ( o < 0.15 * pixel * t ) { found = true; break; }
			t += max( o, 0.25 * pixel * t );

		}
		if ( ! found ) { break; }
		t = max( t + off( d * t ).off, 0.05 );
		let e = clamp( 0.35 * pixel * t, 1.5e-4, 2e-3 );
		// (a wave that is seen at a slant is so much shorter in the picture)
		let faces = outward( d * t, e );
		let skin = skinOf( d * t, pixel * t, clamp( - dot( faces, d ), 0.15, 1 ) );
		// (what is no larger than a pixel sends to it what comes from everywhere round it, and no glint fills that: it is as air is, and faces the eye)
		let whole = mix( waved( faces, skin.lean ), - d, 0.95 * skin.tiny );
		var one = Met( t, 0, foldedAs( normalize( whole ) ), 0, pack4x8unorm( vec4f( skin.like_.xy, max( skin.like_.z, 0.12 * skin.tiny ), 0.4 * skin.like_.w ) ) );
		t += max( 2 * e, 0.3 * pixel * t );
		for ( var i = 0; i < 32 && t < to; i ++ ) {

			let o = - off( d * t ).off;
			if ( o < 0.1 * pixel * t ) { break; }
			t += max( o, 0.4 * pixel * t );

		}
		// (water that lies on something comes out nowhere: `back` is nothing then)
		one.out_ = min( t, to );
		if ( t < to || to < behind ) { one.back = foldedAs( normalize( mix( waved( outward( d * t, e ), skinOf( d * t, pixel * t, 1 ).lean ), d, 0.95 * skin.tiny ) ) ); } else { one.back = LIES; }
		met[ k + layer ] = one;
		t += max( 4 * e, pixel * t );

	}
	// what lies on the thing that is seen there, behind all that is before it
	if ( films && layer < 2 && behind < 500 ) {

		let faces = shownAt( id.xy ).normal;
		let slant = clamp( - dot( faces, d ), 0.15, 1 );
		let film = filmAt( n, d * behind, faces, pixel * behind / slant );
		if ( film.thick > 2e-4 ) { met[ k + layer ] = Met( behind - film.thick / slant, behind, foldedAs( film.faces ), LIES, pack4x8unorm( vec4f( 0, smoothstep( 2e-4, 1.2e-3, film.thick ), 0, 0.4 * film.lost ) ) ); }

	}

}
