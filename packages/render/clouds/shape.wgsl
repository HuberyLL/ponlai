// shape.wgsl: the clouds of the sky at a place. Each is a page of the book ( one moment of one life, how much cloud a cubic metre
// holds, below zero how far from having any ) set down at a place, turned, stretched a little, and folded finely by the block of
// eddies ( noise.wgsl ). Where clouds overlap there is one cloud, the denser of them. The book itself is read by leaf and wrapped,
// which are elsewhere: book.wgsl or bricks.wgsl.
//!use common.wgsl
//!use shower.wgsl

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
	rise: f32,			// m that its eddies have risen by now
	loose: f32,			// how far even an edge that grows gives way, 0 to 1: at night no warm air pushes it out
	pad0: f32,
	pad1: f32,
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
	ebb: f32,			// g/m3 less far from `mid`: the weather sits over the island, and the sky is lighter beyond it
	rim: f32,			// m, how far out half of that is gone
	steep: f32,			// how fast its rim thickens: the larger, the nearer to a cut
	faint: f32,			// as a cloud's
	fine: f32,			// the share of close patches in how its damp changes, 0 to 1: a storm's are half as wide
	foot: f32,			// m, under which its air holds no cloud
	front: vec2f,		// s/m: weather comes over the sea with the wind; so many seconds from now a place far off is like here
	slip: vec2f,		// m that its damp has gone along it by itself: so it opens and closes in new places
	mid: vec2f,			// m: the weather that it belongs to sits over this place
	rise: f32,			// m that its eddies have risen by now
	strays: f32,		// how unevenly it ends round `mid`: as a power of e, how much farther or nearer for an `astray` of 1
	heaps: f32,			// 0: its top is as level as the page's. Else it heaps up round `mid`, at most by this share of its height, and is thin where it ends
	even: f32,			// 1 if it is as damp everywhere as the first number after this says: then nobody needs to work that out
	soon: array<f32, 16>,	// g/m3 more than the page has, at times SOON seconds apart, the third of them now
};

@group( 0 ) @binding( 3 ) var<storage, read> clouds: array<Cloud>;
@group( 0 ) @binding( 4 ) var<storage, read> list: array<u32>;		// which clouds may touch a part of the sky, part by part; from RAINS on it is a shower
@group( 0 ) @binding( 5 ) var eddies: texture_3d<f32>;
@group( 0 ) @binding( 6 ) var around: sampler;
@group( 0 ) @binding( 8 ) var<storage, read> sheets: array<Sheet>;
@group( 0 ) @binding( 9 ) var<storage, read> showers: array<Shower>;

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

const FAR = - 3.0;				// g/m3 where there is no page
override BARE_TOO: bool = true;	// whether it matters how far a place without any cloud is from having some: not to one who only asks how much there is
const GAINS = vec2f( - 0.05, 0.1 );	// g/m3 more at the next moment: from an edge that gives way, as one that only stands still does, to a firm one
const THIN = 2.0;					// how far in an edge that gives way is thin, in g/m3 for each of torn
const ICE = vec2f( 6500.0, 9500.0 );	// m: from drops to ice
const BARE = - 0.6;				// g/m3: so far from having cloud that nothing done to an edge brings one there

fn held( c: Cloud, w: vec3f, cell: f32 ) -> f32 {

	var q = w - c.at;
	q = vec3f( ( c.turn.x * q.x + c.turn.y * q.y ) * c.flip / c.wide, ( c.turn.x * q.y - c.turn.y * q.x ) / c.wide, q.z / c.tall );

	let p = pages[ c.page ];
	let size = vec3f( p.n ) * vec3f( p.cell, p.cell, p.tall );
	let room = 0.4 * c.eddy * c.rough + 2.0 * p.cell;
	if ( any( q < p.lo - room ) || any( q > p.lo + size + room ) ) { return FAR; }

	// High up a cloud is ice: its edge has no round heads and is not torn to tufts, it is smooth and drawn out along the wind.
	let ice = smoothstep( ICE.x, ICE.y, w.z );
	let along = vec3f( mix( 1.0, 0.2, ice ), 1.0, 1.0 );
	let e = swirl( q * along + vec3f( 0.37, 0.71, 0.13 ) * c.seed * c.eddy - vec3f( 0.0, 0.0, c.rise ), c.eddy, cell );
	let r = q + e.xyz * c.rough;

	// Where a cloud gains ground its edge is firm and round heads push out of it; where it gives way, dry air is stirred into it.
	let a = leaf( c.page, r );
	var b = a;
	var firm = c.firm;
	if ( c.next != c.page ) {

		b = leaf( c.next, r );
		firm = smoothstep( GAINS.x, GAINS.y, b - a );

	}
	firm *= 1.0 - c.loose;
	var v = mix( a, b, c.mix_ ) + c.wet;
	if ( max( a, b ) + c.wet + c.torn < BARE ) { return v; }

	let knob = c.knob * firm * ( 1.0 - ice );
	if ( knob > 0.0 ) {

		// outward is where there is less cloud
		let h = 2.0 * p.cell;
		let s = vec3f( written( c, r + vec3f( h, 0.0, 0.0 ) ), written( c, r + vec3f( 0.0, h, 0.0 ) ), written( c, r + vec3f( 0.0, 0.0, h ) ) ) + c.wet - v;
		v = written( c, r + s / max( length( s ), 1e-3 ) * e.w * knob ) + c.wet;

	}

	if ( c.torn > 0.0 ) { v += c.torn * ( 1.0 - firm ) * ( 1.0 - ice ) * rim_of( v ) * frayed( q + vec3f( 0.71, 0.13, 0.37 ) * c.seed * c.eddy - vec3f( 0.0, 0.0, c.rise ), 4.0 * c.eddy, cell ); }
	// There it also thins out a long way before it ends, and light goes through it.
	if ( v > 0.0 ) { v *= v / ( v + THIN * c.torn * ( 1.0 - firm ) + 1e-6 ); }
	// Air has only begun to give up its water where a cloud begins: its foot melts away, whatever its head does. A page starts four
	// cells under its cloud.
	v = rimmed( v, c.crisp * firm * ( 1.0 - ice ) * smoothstep( 0.0, min( 350.0, 0.3 * size.z ), q.z - p.lo.z - 4.0 * p.tall ), 4.0 );
	return select( v, v * c.faint, v > 0.0 );

}

// A growing cloud's rim is as thick as its inside a few metres in, which cells as coarse as a page's cannot say.
fn rimmed( v: f32, crisp: f32, steep: f32 ) -> f32 { return select( v, v + crisp * ( 1.0 - exp( - steep * v / max( crisp, 1e-4 ) ) ), v > 0.0 ); }

const SOON = 800.0;
const STRAY = 1200.0;		// s, for an astray of 1
const RISES = 0.01;		// g/m3 more in every metre over a sheet's foot, at most
const HEAPS = 4200.0;	// m, how far apart a sheet that heaps up does so
const ENDS = 0.95;		// g/m3 less, and a grown layer has no cloud left in most places

// The border of a weather is no ruled line and no circle: how much sooner or later, nearer or farther than that it lies, about - 0.5 to 0.5.
fn astray( s: Sheet, w: vec2f ) -> f32 { return 2.0 * patches( ( w - s.shift ) / 8000.0, u32( s.seed ) + 57u ) - 1.0; }

// How damp a sheet is over a place, in the weather that reaches that place now.
fn wet_at( s: Sheet, w: vec2f, astray: f32 ) -> f32 {

	let k = clamp( ( dot( w, s.front ) + STRAY * astray ) / SOON + 2.0, 0.0, 14.999 );
	let i = u32( k );
	return mix( s.soon[ i ], s.soon[ i + 1u ], k - f32( i ) );

}

const CLOSE = 0.457;	// how wide a close patch is

fn patched( q: vec2f, salt: u32, fine: f32 ) -> f32 {

	if ( fine <= 0.0 ) { return patches( q, salt ); }
	let b = patches( q / CLOSE, salt );
	if ( fine >= 1.0 ) { return b; }
	return mix( patches( q, salt ), b, fine );

}

// How much cloud a sheet has at a place, below zero how far from having any, before anything is done to its edge.
fn layer( s: Sheet, w: vec3f, cell: f32 ) -> f32 {

	let p = pages[ s.page ];
	let roof = p.lo.z + p.tall * f32( p.n.z ) + 80.0;
	var tall = s.tall;
	if ( s.heaps > 0.0 && w.z < s.base + roof * tall * ( 1.0 + s.heaps ) ) {

		// ( out there none of it is left, however unevenly it ends )
		let off = length( w.xy - s.mid ) / max( s.rim, 1.0 );
		if ( off > 2.0 ) { return FAR; }
		// ( a storm that is seen from far away, from the side, is no board )
		let high = smoothstep( 0.25, 0.8, patches( ( w.xy - s.shift ) / HEAPS, u32( s.seed ) + 83u ) );
		// ( it ends farther out where it is high: with one slope all round it would be a hill. But nothing may be steep, or the cells that the light is kept in show )
		let ends = smoothstep( 0.5, 1.1, off + 0.5 * ( 0.5 - high ) );
		tall *= mix( 0.75 + ( 0.25 + s.heaps ) * high, 0.45, ends );

	}
	var q = vec3f( w.xy - s.shift, ( w.z - s.base ) / tall );
	if ( q.z < p.lo.z - 80.0 || q.z > roof ) { return FAR; }
	q = vec3f( ( s.turn.x * q.x + s.turn.y * q.y ) / s.wide, ( s.turn.x * q.y - s.turn.y * q.x ) / s.wide, q.z );
	var level = s.soon[ 0 ];
	if ( s.even <= 0.0 ) {

		let stray = astray( s, w.xy );
		let out_ = smoothstep( 0.5, 1.5, length( w.xy - s.mid ) / max( s.rim * exp( s.strays * stray ), 1.0 ) );
		level = wet_at( s, w.xy, stray ) - s.ebb * out_ + s.swing * ( 2.0 * patched( vec2f( ( q.x - s.slip.x ) / s.long_, q.y - s.slip.y ) * s.wide / s.patch_, u32( s.seed ), s.fine ) - 1.0 );

	}

	// From cloudy to clear in a narrower band, about the place where the cloud ends: how much of the sky it covers stays, and it is
	// thick up to its edge, as a dark layer is, in place of thinning out like a lens.
	let damp = max( ( level + ENDS ) * s.sharp - ENDS, - 2.5 );

	if ( ! BARE_TOO && s.torn <= 0.0 && p.most + min( damp, 0.4 ) <= 0.0 ) { return FAR; }

	let still = q;
	if ( s.rough > 0.0 ) { q += swirl( q - vec3f( 0.0, 0.0, s.rise ), s.eddy, cell ).xyz * s.rough; }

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
	if ( s.torn > 0.0 && v > - 2.0 * s.torn - 0.5 ) { v += s.torn * rim_of( v ) * frayed( still - vec3f( 0.0, 0.0, s.rise ), 4.0 * s.eddy, cell ); }
	// rising air gives cloud from much the same height on everywhere, so the underside is level, but for what eddies carry through it
	return min( v, ( s.base + q.z * tall - s.foot ) * RISES );

}

fn laid( s: Sheet, w: vec3f, cell: f32 ) -> f32 {

	let v = rimmed( layer( s, w, cell ), s.crisp, s.steep );
	return select( v, v * s.faint, v > 0.0 );

}

const MERGE = 0.05;		// g/m3 within which two clouds melt into one

// A smooth greater-of-two.
fn merged( s: f32, v: f32 ) -> f32 {

	let h = max( MERGE - abs( s - v ), 0.0 ) / MERGE;
	return max( s, v ) + h * h * MERGE * 0.25;

}

const RAINS = 0x80000000u;

struct Parts {
	first: u32,			// where the clouds that may touch it begin in the list
	many: u32,
	sheets: u32,		// how many sheets may, the first of all
	showers: u32,		// and how many of the first showers, which fall everywhere
};

// How much cloud, and rain that hides as much, a cubic metre holds at a place w over the round earth. cell: m, below which nothing shows.
fn density( w: vec3f, cell: f32, parts: Parts ) -> f32 {

	var s = - 9.0;
	var rain = 0.0;

	for ( var k = 0u; k < parts.many; k ++ ) {

		let i = list[ parts.first + k ];
		if ( i >= RAINS ) { rain += falls( showers[ i - RAINS ], w ); } else { s = merged( s, held( clouds[ i ], w, cell ) ); }

	}

	for ( var k = 0u; k < parts.sheets; k ++ ) { s = max( s, laid( sheets[ k ], w, cell ) ); }
	for ( var k = 0u; k < parts.showers; k ++ ) { rain += falls( showers[ k ], w ); }
	return max( s, 0.0 ) + rain;

}
