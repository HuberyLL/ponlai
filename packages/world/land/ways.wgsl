// needs: frame.wgsl, shares.wgsl
// The ways that people have trodden and laid over a land, and the ground they work: which reach a place, how they divide it
// into stones, furrows, beds and fields, and what grows there. ground.wgsl paints by it ( worked.wgsl ) and the grass is sown by it.
//
// All of it is told by where a place lies in its way or its plot, and by lots of each stone's and each field's own. What
// comes again and again is not looked at in one point but summed over what the pixel sees of it ( `linesIn` ): with the
// distance a joint or a furrow goes over into its share of the ground by itself, and nothing is left that could shimmer.
@group( 0 ) @binding( 90 ) var<storage, read> worked: array<u32>;       // where what lies ( lived/Ways.ts )
@group( 0 ) @binding( 91 ) var<storage, read> shapes: array<vec4f>;     // and what it is: two for each

/** 0 in a land without ways and fields: nothing of all this is then in a shader, where even what is never run has its price */
override WORKED: f32 = 1;
/** the squares in which they are kept ( lived/Worked.ts ) */
const SQUARE = 32.0;
const SQUARES_WIDE = 16;
const PATH = 0u; const ROAD = 1u; const PAVED = 2u; const GREAT = 3u;
const YARD = 8u; const PAVING = 9u; const PADDY = 10u; const FIELD = 11u; const HERBS = 12u; const CLEAR = 13u;
const NOWHERE = 0xffffffffu;
/** no pixel is told of more of the ground than so wide a piece of it, metres: lived/Ways.ts keeps them as far round as that needs */
const WIDEST = 9.0;
/** so far the edge of what is trodden goes in and out, metres */
const EATS = 0.45;

/** Where the list of a place begins in `worked`; 0: nothing lies there. */
fn listOf( p: vec2f ) -> u32 {

	let across = bitcast<i32>( worked[ 2 ] );
	let c = vec2i( floor( ( p - vec2f( f32( bitcast<i32>( worked[ 0 ] ) ), f32( bitcast<i32>( worked[ 1 ] ) ) ) ) / SQUARE ) );
	if ( any( c < vec2i( 0 ) ) || c.x >= across * SQUARES_WIDE || c.y >= bitcast<i32>( worked[ 3 ] ) * SQUARES_WIDE ) { return 0; }
	let wide = worked[ 4 + ( c.y / SQUARES_WIDE ) * across + c.x / SQUARES_WIDE ];
	if ( wide == 0 ) { return 0; }
	return worked[ 4 + i32( wide ) + ( c.y % SQUARES_WIDE ) * SQUARES_WIDE + c.x % SQUARES_WIDE ];

}

/** A place on a way: metres to its edge, below 0 on it; which way that grows; how far along the way, and how far to its right. */
struct OnWay { far: f32, out: vec2f, along: f32, right: f32, half: f32, lot: f32, way: vec2f }
fn onWay( k: u32, p: vec2f ) -> OnWay {

	let a = shapes[ 2 * k ];
	let b = shapes[ 2 * k + 1 ];
	let long = max( distance( a.xy, a.zw ), 1e-3 );
	let way = ( a.zw - a.xy ) / long;
	let to = p - a.xy;
	let t = clamp( dot( to, way ), 0.0, long );
	let right = dot( to, vec2f( -way.y, way.x ) );
	let off = to - t * way;
	let far = length( off );
	return OnWay( far - b.x, select( vec2f( -way.y, way.x ) * sign( right + 1e-9 ), off / max( far, 1e-6 ), far > 1e-4 ), b.y + t, far * sign( right + 1e-9 ), b.x, b.w, way );

}
/** A place in a plot: metres to its edge, below 0 in it; which way that grows; where it lies from the middle, to the right and to the front. */
struct InPlot { far: f32, out: vec2f, at: vec2f, half: vec2f, turn: vec2f, lot: f32 }
fn inPlot( k: u32, p: vec2f ) -> InPlot {

	let a = shapes[ 2 * k ];
	let b = shapes[ 2 * k + 1 ];
	let to = p - a.xy;
	let at = vec2f( to.x * b.x - to.y * b.y, to.x * b.y + to.y * b.x );
	let over = abs( at ) - a.zw;
	let past = max( over, vec2f( 0 ) );
	let side = select( vec2f( 0, sign( at.y ) ), vec2f( sign( at.x ), 0 ), over.x > over.y );
	let far = select( max( over.x, over.y ), length( past ), all( over > vec2f( 0 ) ) );
	let own = select( side, past * sign( at ) / max( far, 1e-6 ), all( over > vec2f( 0 ) ) );
	return InPlot( far, outOf( own, b.xy ), at, a.zw, b.xy, b.w );

}
/** A way in a plot's own ground as it lies in the world. */
fn outOf( own: vec2f, turn: vec2f ) -> vec2f { return vec2f( own.x * turn.x + own.y * turn.y, -own.x * turn.y + own.y * turn.x ); }

/** What is to be looked at in a place: of each kind of way the nearest piece, and the plot laid last, and what that lies over where it ends. */
struct Found { ways: array<u32, 4>, far: array<f32, 4>, top: u32, under: u32, any: bool }
/** `reach`: metres outside its edge at which one still tells of a place. */
fn foundAt( p: vec2f, reach: f32 ) -> Found {

	var out: Found;
	out.top = NOWHERE;
	out.under = NOWHERE;
	if ( WORKED == 0 ) { return out; }
	let first = listOf( p );
	if ( first == 0 ) { return out; }
	out.far = array<f32, 4>( reach, reach, reach, reach );
	out.ways = array<u32, 4>( NOWHERE, NOWHERE, NOWHERE, NOWHERE );
	let many = worked[ 4 + first ];
	for ( var n = 0u; n < many; n ++ ) {

		let k = worked[ 5 + first + n ];
		let kind = u32( shapes[ 2 * k + 1 ].z );
		if ( kind >= YARD ) {

			let a = shapes[ 2 * k ];
			let b = shapes[ 2 * k + 1 ];
			let to = p - a.xy;
			let over = abs( vec2f( to.x * b.x - to.y * b.y, to.x * b.y + to.y * b.x ) ) - a.zw;
			let far = max( over.x, over.y );
			if ( far >= reach ) { continue; }
			out.under = select( out.top, NOWHERE, far < -reach );
			out.top = k;
			out.any = true;
			continue;

		}
		let a = shapes[ 2 * k ];
		let to = p - a.xy;
		let way = a.zw - a.xy;
		let far = length( to - way * clamp( dot( to, way ) / max( dot( way, way ), 1e-6 ), 0.0, 1.0 ) ) - shapes[ 2 * k + 1 ].x;
		if ( far < out.far[ kind ] ) { out.far[ kind ] = far; out.ways[ kind ] = k; out.any = true; }

	}
	return out;

}

// ---- what comes again and again, as a pixel `wide` metres wide sees it

/** how much of what is seen lies on this side of an edge that is so far off, below 0 inside */
fn within( far: f32, wide: f32 ) -> f32 { return clamp( 0.5 - far / wide, 0.0, 1.0 ); }
/** and between two */
fn between( x: f32, from_: f32, to: f32, wide: f32 ) -> f32 { return max( 0.0, min( x + 0.5 * wide, to ) - max( x - 0.5 * wide, from_ ) ) / wide; }
/** How much of it is lines, so broad, whose middles lie at every whole `apart`. */
fn linesIn( x: f32, apart: f32, broad: f32, wide: f32 ) -> f32 {

	let s = vec2f( x + 0.5 * wide, x - 0.5 * wide ) + 0.5 * broad;
	let n = floor( s / apart );
	let sum = n * broad + min( s - n * apart, vec2f( broad ) );
	return clamp( ( sum.x - sum.y ) / wide, 0.0, 1.0 );

}
/** how much is left of what is so long */
fn staysOf( long: f32, wide: f32 ) -> f32 { return 1 - smoothstep( 0.22, 0.6, wide / long ); }
/** One of a row of pieces that are about 1 long, each end moved by a lot up to `loose`: which, and how far it is to where it begins and ends. */
fn pieceOf( x: f32, seed: i32, loose: f32 ) -> vec3f {

	var i = i32( floor( x ) );
	let a = f32( i ) + loose * ( lots( vec2i( i, seed ) ).x - 0.5 );
	let b = f32( i + 1 ) + loose * ( lots( vec2i( i + 1, seed ) ).x - 0.5 );
	if ( x < a ) { return vec3f( f32( i - 1 ), x - f32( i - 1 ) - loose * ( lots( vec2i( i - 1, seed ) ).x - 0.5 ), a - x ); }
	if ( x >= b ) { return vec3f( f32( i + 1 ), x - b, f32( i + 2 ) + loose * ( lots( vec2i( i + 2, seed ) ).x - 0.5 ) - x ); }
	return vec3f( f32( i ), x - a, b - x );

}

// ---- how a plot is divided into fields, and what stands in each

/** what grows in rows: numbers that the grass is told of ( lawn/blade.wgsl ) */
const SEEDLINGS = 1u; const RICE = 2u; const RIPE = 3u; const SPROUTS = 4u; const GREENS = 5u; const WHEAT = 6u; const RAPE = 7u; const HERB = 8u;
/** One field: where a place lies across its rows and along them, metres from its corner; how far it is to its edge, and which way that lies in the plot; what grows there, 0 nothing; lots of its own. */
struct Plotted { at: vec2f, edge: f32, out: vec2f, crop: u32, lot: vec3f, turned: bool }
fn fieldOf( q: InPlot, kind: u32, p: vec2f ) -> Plotted {

	// ( rows run the long way; no bank is drawn with a ruler )
	let turned = q.half.x > q.half.y;
	let half = select( q.half, q.half.yx, turned );
	let wants = select( vec2f( 15, 70 ), vec2f( 21, 38 ), kind == PADDY );
	let many = max( vec2f( 1 ), floor( 2 * half / wants + 0.6 ) );
	let size = 2 * half / many;
	let bent = 0.55 * vec2f( sin( p.y / 17.3 + 9 * q.lot ) + 0.4 * sin( p.y / 7.1 ), sin( p.x / 15.7 + 5 * q.lot ) + 0.4 * sin( p.x / 6.3 ) );
	let at = select( q.at, q.at.yx, turned ) + half + bent;
	let seed = i32( q.lot * 60000 );
	let i = clamp( floor( at.x / size.x ), 0.0, many.x - 1 );
	// ( the fields of one row end where those of the next do not )
	let stagger = ( lots( vec2i( seed, i32( i ) ) ).x - 0.5 ) * 0.7;
	let j = clamp( floor( at.y / size.y - stagger ), 0.0, many.y - 1 );
	let from_ = vec2f( i * size.x, select( ( j + stagger ) * size.y, -1e3, j == 0 ) );
	let to = vec2f( ( i + 1 ) * size.x, select( ( j + 1 + stagger ) * size.y, 1e3, j == many.y - 1 ) );
	var o: Plotted;
	o.turned = turned;
	o.lot = lots( vec2i( seed + 131 * i32( i ), 977 + i32( j ) ) );
	// ( the outermost edge is the plot's own, and that is straight )
	let inner = min( select( at - from_, vec2f( 1e3 ), vec2f( i, j ) == vec2f( 0 ) ), select( to - at, vec2f( 1e3 ), vec2f( i, j ) == many - 1 ) );
	o.edge = min( min( inner.x, inner.y ), -q.far + 0.35 * bent.x );
	let side = select( vec2f( 0, select( -1.0, 1.0, to.y - at.y < at.y - from_.y ) ), vec2f( select( -1.0, 1.0, to.x - at.x < at.x - from_.x ), 0 ), inner.x < inner.y );
	o.out = select( outOf( select( side, side.yx, turned ), q.turn ), q.out, -q.far + 0.35 * bent.x < min( inner.x, inner.y ) );
	o.at = at - vec2f( i * size.x, 0 ) - bent * vec2f( 0.3, 1 );
	// ( neighbours sow alike, and a few do not )
	let about = lots( vec2i( seed / 4096 + 7, 5 ) ).x;
	let l = fract( o.lot.x * 0.8 + 0.2 * about );
	if ( kind == PADDY ) { o.crop = select( select( select( RIPE, RICE, l < 0.8 ), SEEDLINGS, l < 0.45 ), 0u, l < 0.2 ); }
	else { o.crop = select( select( select( select( RAPE, WHEAT, l < 0.94 ), GREENS, l < 0.64 ), SPROUTS, l < 0.38 ), 0u, l < 0.16 ); }
	return o;

}
/** What stands in a bed of herbs is of one kind: dark leaves or silver ones, some red, some in flower. */
fn herbColour( lot: f32 ) -> vec3f {

	// ( a blade keeps its lot in eight bits )
	let own = fract( floor( lot * 255 ) / 255 * vec2f( 7, 31 ) );
	let green = mix( mix( vec3f( 0.045, 0.1, 0.025 ), vec3f( 0.16, 0.22, 0.13 ), own.x * own.x ), vec3f( 0.17, 0.055, 0.06 ), step( 0.88, own.y ) );
	return mix( green, vec3f( 0.3, 0.24, 0.36 ), 0.6 * step( own.y, 0.1 ) );

}
/** What a field of it looks like from where no single plant is made out: old leaves below, and the tips over them. */
fn cropColour( crop: u32, lot: f32 ) -> vec3f {

	if ( crop == HERB ) { return herbColour( lot ); }
	var all = array<vec3f, 9>( vec3f( 0.12, 0.09, 0.06 ), vec3f( 0.118, 0.195, 0.04 ), vec3f( 0.088, 0.152, 0.029 ), vec3f( 0.4, 0.29, 0.075 ), vec3f( 0.118, 0.18, 0.046 ), vec3f( 0.06, 0.115, 0.032 ), vec3f( 0.47, 0.34, 0.12 ), vec3f( 0.56, 0.45, 0.035 ), vec3f( 0.09, 0.16, 0.05 ) );
	return all[ crop ] * mix( vec3f( 0.84, 0.9, 0.9 ), vec3f( 1.16, 1.08, 1.1 ), lot );

}
/** how far the rows of a crop lie apart, metres */
fn rowsOf( crop: u32 ) -> f32 { return select( 0.62, 0.3, crop <= RIPE ); }
/** and how high it stands */
fn tallOf( crop: u32, lot: f32 ) -> f32 {

	var tall = array<f32, 9>( 0.0, 0.2, 0.55, 0.8, 0.14, 0.42, 0.85, 0.9, 0.3 );
	return tall[ crop ] * ( 0.85 + 0.3 * lot );

}
/** Beds of herbs run the long way, so broad and so far apart. Hands back where a place lies across its bed and along it, from the middle, and which bed it is. */
const BED = 1.2; const BEDS = 1.8; const LONG = 6.6; const LONGS = 7.3;
fn bedOf( q: InPlot ) -> vec4f {

	let turned = q.half.x > q.half.y;
	let half = select( q.half, q.half.yx, turned );
	let at = select( q.at, q.at.yx, turned );
	// ( whole beds alone, and a path round them )
	let many = max( vec2f( 1 ), floor( ( 2 * half - 0.5 ) / vec2f( BEDS, LONGS ) ) );
	let k = at / vec2f( BEDS, LONGS ) + 0.5 * many;
	let i = clamp( floor( k ), vec2f( 0 ), many - 1 );
	return vec4f( ( k - i - 0.5 ) * vec2f( BEDS, LONGS ), i );

}

// ---- what of it the grass asks for

/** how much of a plot is left where the ground is so steep; `up`: how far it looks up, 1 where it is level */
fn workable( up: f32 ) -> f32 { return smoothstep( 0.76, 0.86, up ); }
/** How much of the grass that would grow here does, how high it may be, whether a crop is sown instead, and how much grass is kept here whatever else would lie here. */
fn grassOn( p: vec2f ) -> vec4f {

	let f = foundAt( p, EATS );
	if ( ! f.any ) { return vec4f( 1, 1, 0, 0 ); }
	var out = vec4f( 1, 1, 0, 0 );
	let ragged = EATS * wander( p, 1.3 );
	if ( f.top != NOWHERE ) {

		let q = inPlot( f.top, p );
		let kind = u32( shapes[ 2 * f.top + 1 ].z );
		let in_ = smoothstep( 0.12, -0.12, q.far + select( ragged, 0.0, kind == PAVING ) );
		if ( kind == CLEAR ) { out.y = mix( 1.0, 0.42, smoothstep( 0.4, -0.4, q.far ) ); out.w = 0.9 * in_; }
		else if ( kind == YARD ) { out = mix( out, vec4f( 0.42 * smoothstep( 0.1, 0.55, wander( p + 55, 3.1 ) ), 0.4, 0, 0 ), in_ ); }
		else if ( kind == PAVING ) { out.x = 1 - in_; }
		else if ( kind == HERBS ) { let b = bedOf( q ); out = mix( out, vec4f( 0, 1, select( 0.0, 1.0, all( abs( b.xy ) < 0.5 * vec2f( BED, LONG ) - 0.06 ) ), 0 ), in_ ); }
		else {

			let c = fieldOf( q, kind, p );
			let bank = select( 0.55, 0.42, kind == PADDY );
			let sown = smoothstep( bank - 0.1, bank + 0.1, c.edge );
			out = mix( out, vec4f( 0, 0.55, sown * f32( c.crop != 0 ), 0.75 * ( 1 - sown ) ), step( q.far, 0.1 ) );

		}

	}
	for ( var w = 0u; w < 4; w ++ ) {

		if ( f.ways[ w ] == NOWHERE ) { continue; }
		let r = onWay( f.ways[ w ], p );
		let edge = r.far + ragged * select( clamp( 0.3 + 0.35 * r.half, 0.0, 1.0 ), 0.3, w >= PAVED );
		let here = smoothstep( 0.1, -0.15, edge );
		// ( beside a way it is trodden and bitten short )
		out.y *= mix( 0.45, 1.0, smoothstep( -0.1, EATS, edge ) );
		out = mix( out, vec4f( 0, 0.5, 0, select( 0.0, 0.8 * greenOn( r, p, 0 ), w == ROAD ) ), here );

	}
	return out;

}
/** where the wheels of carts run on a road, metres from the middle of their own half of it; and how broad */
const WHEELS = 0.78; const RUT = 0.4;
/** How far a place on a road lies from the middle of where carts go: a broad one has room for two. */
fn cartAt( r: OnWay ) -> f32 {

	let sways = 0.22 * sin( r.along / 9.1 + 7 * r.lot ) + 0.12 * sin( r.along / 3.7 );
	return select( r.right, abs( r.right ) - 0.5 * r.half, r.half > 2.9 ) + sways;

}
/** how much grass is left between the wheels */
fn greenOn( r: OnWay, p: vec2f, wide: f32 ) -> f32 {

	// ( it runs out to a point where it ends )
	let broad = 0.4 * smoothstep( -0.4, 0.15, wanderSeen( p + 21, 4.3, wide ) );
	return between( cartAt( r ), -broad, broad, max( wide, 0.16 ) );

}

/** What of a crop would grow nearest to a place: where in the world, how high, which; 0: none does. */
struct Planted { at: vec2f, high: f32, crop: u32, lot: f32 }
/** `lot`: how far from the middle of its row it stands. */
fn cropAt( p: vec2f, lot: f32 ) -> Planted {

	let f = foundAt( p, 0 );
	var out = Planted( p, 0, 0, 0 );
	if ( f.top == NOWHERE ) { return out; }
	for ( var w = 0u; w < 4; w ++ ) { if ( f.ways[ w ] != NOWHERE ) { return out; } }
	let q = inPlot( f.top, p );
	let kind = u32( shapes[ 2 * f.top + 1 ].z );
	if ( kind == HERBS ) {

		let b = bedOf( q );
		if ( any( abs( b.xy ) > 0.5 * vec2f( BED, LONG ) - 0.07 ) ) { return out; }
		let own = lots( vec2i( b.zw ) + vec2i( i32( q.lot * 9999 ), 3 ) );
		// ( clumps, each about its own middle )
		const CLUMPS = vec2f( 0.285, 0.31 );
		let clump = floor( b.xy / CLUMPS );
		let one = lots( vec2i( clump ) * 3 + vec2i( b.zw ) * 41 );
		let on = ( clump + 0.5 + 0.35 * ( one.xy - 0.5 ) ) * CLUMPS + ( b.xy - ( clump + 0.5 ) * CLUMPS ) * 0.55;
		let to = clamp( on, -0.5 * vec2f( BED, LONG ) + 0.09, 0.5 * vec2f( BED, LONG ) - 0.09 ) - b.xy;
		out.at = p + outOf( select( to, to.yx, q.half.x > q.half.y ), q.turn );
		out.crop = HERB;
		out.lot = own.x;
		out.high = mix( 0.12, 0.5, own.y * own.y ) * ( 0.6 + 0.6 * one.z ) * step( 0.07, one.z );
		return out;

	}
	if ( kind != PADDY && kind != FIELD ) { return out; }
	let c = fieldOf( q, kind, p );
	if ( c.crop == 0 || c.edge < select( 0.6, 0.45, kind == PADDY ) ) { return out; }
	// ( each goes to the middle of the row it is nearest to, and young ones to where their own tuft was set )
	let apart = rowsOf( c.crop );
	let loose = vec2f( lot - 0.5, fract( lot * 37 ) - 0.5 ) * apart * select( 0.55, 0.2, c.crop == SEEDLINGS || c.crop == SPROUTS );
	let sets = select( vec2f( apart, 0.07 ), vec2f( apart, 0.24 ), c.crop == SEEDLINGS || c.crop == SPROUTS );
	let to = ( floor( c.at / sets ) + 0.5 ) * sets - c.at + loose;
	out.at = p + outOf( select( to, to.yx, c.turned ), q.turn );
	out.crop = c.crop;
	out.lot = c.lot.y;
	out.high = tallOf( c.crop, c.lot.z ) * smoothstep( 0.2, 1.1, c.edge );
	return out;

}
