// compose.wgsl: puts grown clouds into the sky. Each is a page of the book ( one moment of one life, how much cloud a cubic metre
// holds, below zero how far from having any ) set down at a place, turned, stretched a little, and folded finely by the block of
// eddies ( noise.wgsl ). Where clouds overlap there is one cloud, the denser of them. Fills a box of cells.
//
// The sea falls away with distance, so a cloud far off stands lower: heights are taken over the round earth.
//!use common.wgsl

struct Box {
	lo: vec3f,			// m, the box's corner; the eye's foot is the origin
	many: u32,			// how many clouds may touch it
	cell: vec3f,
	fine: u32,			// looks in each cell, along an axis
	n: vec3u,			// cells; across is even
	first: u32,			// where its clouds begin in the list
	round_: f32,		// 1 / ( 2 earth radii ), 1/m
	merge: f32,			// g/m3 within which two clouds melt into one
	sheets: u32,		// how many sheets may touch it, the first of the list
	showers: u32,		// and how many showers
};

struct Page {
	lo: vec3f,			// m, from the cloud's own foot
	cell: f32,
	n: vec3u,
	at: u32,			// its first number in the book
	tall: f32,			// a cell's height
	far: f32,			// what stands outside it
	pad0: f32,
	pad1: f32,
};

struct Cloud {
	at: vec3f,			// m: its foot's place, and how much higher than the book has it
	page: u32,
	turn: vec2f,		// cosine and sine
	flip: f32,			// 1, or - 1 for its mirror image
	next: u32,			// the page after, and how far towards it
	wide: f32,
	tall: f32,
	mix_: f32,
	wet: f32,			// g/m3 more than the page has: it swells or shrinks
	rough: f32,			// how far eddies carry its edge, as a share of their own size
	knob: f32,			// how far round heads push out of it, in the same measure
	eddy: f32,			// m, the side of the block of eddies
	seed: f32,
	crisp: f32,			// g/m3 that stand right behind its edge where it grows
	torn: f32,			// g/m3 that stirred air adds and takes where it gives way: there its edge comes apart in rags
	faint: f32,			// the share of its water that is left: 1, and far less in its last minutes, when light goes through all of it
	firm: f32,			// how far its edge counts as growing, 0 to 1, when the page after is the same one and cannot tell
};

// A sheet of cloud over the whole sky: a page grown in a box that repeats sideways, laid out piece by piece with every piece taken
// from another part of the page, so that no repeat shows. How damp the air is there opens it or closes it.
struct Sheet {
	turn: vec2f,
	shift: vec2f,		// m: the wind has carried it so far
	base: f32,			// m: the height at which the page's floor lies
	page: u32,
	wide: f32,
	tall: f32,
	sharp: f32,			// how abruptly it ends: 1, and it thins out like a lens; 8, and it stays thick up to its edge
	swing: f32,			// how much its damp changes over the sky
	patch_: f32,		// m, over how far
	piece: f32,			// m, the size of a piece
	rough: f32,
	eddy: f32,
	seed: f32,
	long_: f32,			// patches this many times longer than wide, along the wind
	torn: f32,			// g/m3 that eddies half a kilometre wide and finer add and take: they tear its edge
	crisp: f32,			// as a cloud's
	ebb: f32,			// g/m3 less far from the origin: the weather sits over the island, and the sky is lighter beyond it
	rim: f32,			// m, how far out half of that is gone
	steep: f32,			// how fast its rim thickens: the larger, the nearer to a cut
	faint: f32,			// as a cloud's
	front: vec2f,		// s/m: weather comes over the sea with the wind; so many seconds from now a place far off is like here
	soon: array<f32, 16>,	// g/m3 more than the page has, at times SOON seconds apart, the third of them now
};

// Rain under a cloud, seen from afar: a curtain from its base to the sea, in streaks that lean with the wind.
struct Shower {
	at: vec2f,			// m, where it leaves the cloud
	lean: vec2f,		// m sideways for each m that it falls
	base: f32,			// m
	wide: f32,			// m
	thick: f32,			// g/m3 of cloud that would hide as much
	seed: f32,
};

@group( 0 ) @binding( 9 ) var<storage, read> showers: array<Shower>;
@group( 0 ) @binding( 8 ) var<storage, read> sheets: array<Sheet>;
@group( 0 ) @binding( 0 ) var<uniform> B: Box;
@group( 0 ) @binding( 1 ) var<storage, read> book: array<u32>;		// half floats, two in each
@group( 0 ) @binding( 2 ) var<storage, read> pages: array<Page>;
@group( 0 ) @binding( 3 ) var<storage, read> clouds: array<Cloud>;
@group( 0 ) @binding( 4 ) var<storage, read> list: array<u32>;
@group( 0 ) @binding( 5 ) var eddies: texture_3d<f32>;
@group( 0 ) @binding( 6 ) var around: sampler;
@group( 0 ) @binding( 7 ) var<storage, read_write> out: array<u32>;

fn letter( p: Page, c: vec3i ) -> f32 {

	if ( any( c < vec3i( 0 ) ) || any( c >= vec3i( p.n ) ) ) { return p.far; }
	let i = p.at + ( u32( c.z ) * p.n.y + u32( c.y ) ) * p.n.x + u32( c.x );
	let v = unpack2x16float( book[ i >> 1u ] );
	return select( v.x, v.y, ( i & 1u ) == 1u );

}

fn leaf( k: u32, q: vec3f ) -> f32 {

	let p = pages[ k ];
	let g = ( q - p.lo ) / vec3f( p.cell, p.cell, p.tall ) - 0.5;
	if ( any( g < vec3f( - 1.0 ) ) || any( g > vec3f( p.n ) ) ) { return p.far; }
	let i = vec3i( floor( g ) );
	let f = g - floor( g );
	let a = mix( letter( p, i ), letter( p, i + vec3i( 1, 0, 0 ) ), f.x );
	let b = mix( letter( p, i + vec3i( 0, 1, 0 ) ), letter( p, i + vec3i( 1, 1, 0 ) ), f.x );
	let c = mix( letter( p, i + vec3i( 0, 0, 1 ) ), letter( p, i + vec3i( 1, 0, 1 ) ), f.x );
	let d = mix( letter( p, i + vec3i( 0, 1, 1 ) ), letter( p, i + vec3i( 1, 1, 1 ) ), f.x );
	return mix( mix( a, b, f.y ), mix( c, d, f.y ), f.z );

}

fn written( c: Cloud, q: vec3f ) -> f32 {

	let a = leaf( c.page, q );
	if ( c.mix_ <= 0.0 ) { return a; }
	return mix( a, leaf( c.next, q ), c.mix_ );

}

// Eddies of eight sizes from two looks at the block, the second a sixteenth as wide. cell: m, below which nothing shows.
fn swirl( q: vec3f, side: f32, cell: f32 ) -> vec4f {

	let texel = side / f32( textureDimensions( eddies ).x );
	let a = textureSampleLevel( eddies, around, q / side, log2( max( cell / texel, 1.0 ) ) );
	let r = vec3f( 0.8 * q.x - 0.6 * q.y, 0.6 * q.x + 0.8 * q.y, q.z ) * 16.0 / side;
	let b = textureSampleLevel( eddies, around, r, log2( max( cell * 16.0 / texel, 1.0 ) ) );
	// a sixteenth as wide, and FALL to the fourth as strong
	return ( a * vec4f( 1.0 ) + b * 0.1575 ) * side;

}

// Air that is being stirred is damp here and dry there, from eddies half a kilometre wide down to a cell: about - 1 to 1. An eddy an
// eighth as wide differs half as much from what is round it.
fn frayed( q: vec3f, side: f32, cell: f32 ) -> f32 {

	let texel = side / f32( textureDimensions( eddies ).x );
	var p = q;
	var part = 1.0;
	var wide = 1.0;
	var s = 0.0;

	for ( var k = 0u; k < 4u; k ++ ) {

		s += part * textureSampleLevel( eddies, around, p / side, log2( max( cell * wide / texel, 1.0 ) ) )[ k % 3u ];
		// each look four times as fine, and turned, so that they do not line up
		p = vec3f( 0.8 * p.x - 0.6 * p.y, 0.6 * p.x + 0.8 * p.y, p.z ) * 4.0;
		wide *= 4.0;
		part *= 0.63;

	}

	return 4.2 * s;

}

// Dry air gets at the outside of a cloud; its inside is damp all through, and stirring changes nothing there.
fn rim_of( v: f32 ) -> f32 { let q = max( v, 0.0 ) / 0.3; return 1.0 / ( 1.0 + q * q ); }

const GAINS = vec2f( - 0.05, 0.1 );	// g/m3 more at the next moment: from an edge that gives way, as one that only stands still does, to a firm one
const THIN = 2.0;					// how far in an edge that gives way is thin, in g/m3 for each of torn

fn held( c: Cloud, w: vec3f, cell: f32 ) -> f32 {

	var q = w - c.at;
	q = vec3f( ( c.turn.x * q.x + c.turn.y * q.y ) * c.flip / c.wide, ( c.turn.x * q.y - c.turn.y * q.x ) / c.wide, q.z / c.tall );

	let p = pages[ c.page ];
	let size = vec3f( p.n ) * vec3f( p.cell, p.cell, p.tall );
	let room = 0.4 * c.eddy * c.rough + 2.0 * p.cell;
	if ( any( q < p.lo - room ) || any( q > p.lo + size + room ) ) { return p.far; }

	let e = swirl( q + vec3f( 0.37, 0.71, 0.13 ) * c.seed * c.eddy, c.eddy, cell );
	var r = q + e.xyz * c.rough;

	// Where a cloud gains ground its edge is firm and round heads push out of it; where it gives way, dry air is stirred into it.
	var firm = c.firm;
	if ( c.next != c.page ) { firm = smoothstep( GAINS.x, GAINS.y, leaf( c.next, r ) - leaf( c.page, r ) ); }

	if ( c.knob * firm > 0.0 ) {

		// outward is where there is less cloud
		let h = 1.5 * p.cell;
		let s = vec3f( written( c, r + vec3f( h, 0.0, 0.0 ) ) - written( c, r - vec3f( h, 0.0, 0.0 ) ), written( c, r + vec3f( 0.0, h, 0.0 ) ) - written( c, r - vec3f( 0.0, h, 0.0 ) ), written( c, r + vec3f( 0.0, 0.0, h ) ) - written( c, r - vec3f( 0.0, 0.0, h ) ) );
		r += s / max( length( s ), 1e-3 ) * e.w * c.knob * firm;

	}

	var v = written( c, r ) + c.wet;
	if ( c.torn > 0.0 ) { v += c.torn * ( 1.0 - firm ) * rim_of( v ) * frayed( q + vec3f( 0.71, 0.13, 0.37 ) * c.seed * c.eddy, 4.0 * c.eddy, cell ); }
	// There it also thins out a long way before it ends, and light goes through it.
	if ( v > 0.0 ) { v *= v / ( v + THIN * c.torn * ( 1.0 - firm ) + 1e-6 ); }
	// Air has only begun to give up its water where a cloud begins: its foot melts away, whatever its head does. A page starts four
	// cells under its cloud.
	v = rimmed( v, c.crisp * firm * smoothstep( 0.0, min( 350.0, 0.3 * size.z ), q.z - p.lo.z - 4.0 * p.tall ), 4.0 );
	return select( v, v * c.faint, v > 0.0 );

}

fn wrapped( k: u32, q: vec3f ) -> f32 {

	let p = pages[ k ];
	let g = ( q - p.lo ) / vec3f( p.cell, p.cell, p.tall ) - 0.5;
	if ( g.z < 0.0 || g.z > f32( p.n.z - 1u ) ) { return p.far; }
	let n = vec3i( p.n );
	let i = vec3i( floor( g ) );
	let f = g - floor( g );
	let a = ( ( i.xy % n.xy ) + n.xy ) % n.xy;
	let b = ( a + 1 ) % n.xy;
	let z = vec2i( i.z, min( i.z + 1, n.z - 1 ) );
	var r = vec2f( 0.0 );
	r.x = mix( mix( letter( p, vec3i( a, z.x ) ), letter( p, vec3i( b.x, a.y, z.x ) ), f.x ), mix( letter( p, vec3i( a.x, b.y, z.x ) ), letter( p, vec3i( b, z.x ) ), f.x ), f.y );
	r.y = mix( mix( letter( p, vec3i( a, z.y ) ), letter( p, vec3i( b.x, a.y, z.y ) ), f.x ), mix( letter( p, vec3i( a.x, b.y, z.y ) ), letter( p, vec3i( b, z.y ) ), f.x ), f.y );
	return mix( r.x, r.y, f.z );

}

// A growing cloud's rim is as thick as its inside a few metres in, which cells as coarse as a page's cannot say.
fn rimmed( v: f32, crisp: f32, steep: f32 ) -> f32 { return select( v, v + crisp * ( 1.0 - exp( - steep * v / max( crisp, 1e-4 ) ) ), v > 0.0 ); }

// Smooth noise over the plane, 0 to 1.
fn patches( q: vec2f, salt: u32 ) -> f32 {

	var sum = 0.0;
	var size = 1.0;
	var scale = 1.0;

	for ( var k = 0u; k < 4u; k ++ ) {

		let p = q * scale + f32( k ) * 17.3;
		let i = vec2i( floor( p ) );
		var f = p - floor( p );
		f = f * f * ( 3.0 - 2.0 * f );
		let c = vec4f( unit3( vec3u( vec2u( i + 32768 ), salt + k ) ).x, unit3( vec3u( vec2u( i + vec2i( 32769, 32768 ) ), salt + k ) ).x, unit3( vec3u( vec2u( i + vec2i( 32768, 32769 ) ), salt + k ) ).x, unit3( vec3u( vec2u( i + 32769 ), salt + k ) ).x );
		sum += size * mix( mix( c.x, c.y, f.x ), mix( c.z, c.w, f.x ), f.y );
		size *= 0.55;
		scale *= 2.03;

	}

	return sum / 1.9886;

}

const SOON = 800.0;
const STRAY = vec2f( 1200.0, 1.7 );		// s, and as a power of e, for an astray of 1
const ENDS = 0.95;		// g/m3 less, and a grown layer has no cloud left in most places

// The border of a weather is no ruled line and no circle: how much sooner or later, nearer or farther than that it lies, about - 0.5 to 0.5.
fn astray( s: Sheet, w: vec2f ) -> f32 { return 2.0 * patches( ( w - s.shift ) / 8000.0, u32( s.seed ) + 57u ) - 1.0; }

// How damp a sheet is over a place, in the weather that reaches that place now.
fn wet_at( s: Sheet, w: vec2f, astray: f32 ) -> f32 {

	let k = clamp( ( dot( w, s.front ) + STRAY.x * astray ) / SOON + 2.0, 0.0, 14.999 );
	let i = u32( k );
	return mix( s.soon[ i ], s.soon[ i + 1u ], k - f32( i ) );

}

fn laid( s: Sheet, w: vec3f, cell: f32 ) -> f32 {

	let p = pages[ s.page ];
	var q = vec3f( w.xy - s.shift, ( w.z - s.base ) / s.tall );
	if ( q.z < p.lo.z - 80.0 || q.z > p.lo.z + p.tall * f32( p.n.z ) + 80.0 ) { return p.far; }
	q = vec3f( ( s.turn.x * q.x + s.turn.y * q.y ) / s.wide, ( s.turn.x * q.y - s.turn.y * q.x ) / s.wide, q.z );
	let stray = astray( s, w.xy );
	let out_ = smoothstep( 0.5, 1.5, length( w.xy ) / max( s.rim * exp( STRAY.y * stray ), 1.0 ) );
	let level = wet_at( s, w.xy, stray ) - s.ebb * out_ + s.swing * ( 2.0 * patches( vec2f( q.x / s.long_, q.y ) * s.wide / s.patch_, u32( s.seed ) ) - 1.0 );

	// From cloudy to clear in a narrower band, about the place where the cloud ends: how much of the sky it covers stays, and it is
	// thick up to its edge, as a dark layer is, in place of thinning out like a lens.
	let damp = max( ( level + ENDS ) * s.sharp - ENDS, - 2.5 );

	let still = q;
	if ( s.rough > 0.0 ) { q += swirl( q, s.eddy, cell ).xyz * s.rough; }

	// six-sided pieces ( Heitz and Neyret 2018; Mikkelsen 2022 ): each place blends the three nearest, sharply
	let u = q.xy / s.piece;
	let t = vec2f( u.x - 0.57735027 * u.y, 1.15470054 * u.y );
	let i = vec2i( floor( t ) );
	let f = t - floor( t );
	let o = select( 0, 1, f.x + f.y > 1.0 );
	let c = array<vec2i, 3>( i + o, i + vec2i( 1, 0 ), i + vec2i( 0, 1 ) );
	var m = vec3f( 1.0 - f.x - f.y, f.x, f.y );
	if ( o == 1 ) { m = vec3f( f.x + f.y - 1.0, 1.0 - f.y, 1.0 - f.x ); }
	m = pow( m, vec3f( 5.0 ) );
	m /= m.x + m.y + m.z;
	var v = 0.0;

	for ( var k = 0u; k < 3u; k ++ ) {

		if ( m[ k ] < 0.004 ) { continue; }
		let r = unit3( vec3u( vec2u( c[ k ] + 32768 ), u32( s.seed ) + 91u ) );
		v += m[ k ] * wrapped( s.page, vec3f( q.xy + r.xy * vec2f( p.n.xy ) * p.cell, q.z ) );

	}

	// more water than this makes no cloud darker, only brings its foot down to the sea
	v += min( damp, 0.4 );
	// where a layer is near its end, stirred air leaves rags of it and holes
	if ( s.torn > 0.0 && v > - 2.0 * s.torn - 0.5 ) { v += s.torn * rim_of( v ) * frayed( still, 4.0 * s.eddy, cell ); }
	v = rimmed( v, s.crisp, s.steep );
	return select( v, v * s.faint, v > 0.0 );

}

fn density( p: vec3f, cell: f32 ) -> f32 {

	let w = vec3f( p.xy, p.z + dot( p.xy, p.xy ) * B.round_ );
	var s = - 9.0;

	for ( var k = 0u; k < B.many; k ++ ) {

		let v = held( clouds[ list[ B.first + k ] ], w, cell );
		// a smooth greater-of-two
		let h = max( B.merge - abs( s - v ), 0.0 ) / max( B.merge, 1e-6 );
		s = max( s, v ) + h * h * B.merge * 0.25;

	}

	for ( var k = 0u; k < B.sheets; k ++ ) { s = max( s, laid( sheets[ k ], w, cell ) ); }

	s = max( s, 0.0 );

	for ( var k = 0u; k < B.showers; k ++ ) {

		let r = showers[ k ];
		let fall = r.base - w.z;
		if ( fall < - 150.0 ) { continue; }
		let q = ( w.xy - r.at - r.lean * fall ) / r.wide;
		let far = dot( q, q );
		if ( far > 4.0 ) { continue; }
		// streaks: shafts a tenth as wide as the curtain, the same all the way down
		let shaft = 0.5 + smoothstep( 0.2, 0.9, patches( q * 7.0, u32( r.seed ) ) );
		s += r.thick * shaft * exp( - 1.6 * far ) * smoothstep( - 150.0, 100.0, fall );

	}

	return s;

}

fn cell_of( g: vec3u ) -> f32 {

	let cell = max( B.cell.x, B.cell.z );
	var s = 0.0;
	let n = B.fine;

	for ( var k = 0u; k < n * n * n; k ++ ) {

		let o = ( vec3f( vec3u( k % n, ( k / n ) % n, k / ( n * n ) ) ) + 0.5 ) / f32( n );
		s += density( B.lo + ( vec3f( g ) + o ) * B.cell, cell / f32( n ) );

	}

	return s / f32( n * n * n );

}

@compute @workgroup_size( 4, 8, 4 )
fn fill( @builtin( global_invocation_id ) g: vec3u ) {

	if ( g.x * 2u >= B.n.x || g.y >= B.n.y || g.z >= B.n.z ) { return; }

	let c = vec3u( g.x * 2u, g.yz );
	out[ ( g.z * B.n.y + g.y ) * ( B.n.x / 2u ) + g.x ] = pack2x16float( vec2f( cell_of( c ), cell_of( c + vec3u( 1u, 0u, 0u ) ) ) );

}
