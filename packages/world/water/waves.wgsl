// The sea's waves as sums of many, whose heights follow what was measured at sea and whose phases come from a seed ( Tessendorf
// 2001; the wind's spectrum by Elfouhaily and others 1997 ). Shared out by length among tiles of different sizes, each turned
// its own way, so that none is seen to repeat. `seed` draws them once, `go` gives them for a moment, `add` sums them up,
// `gather` writes what comes of it into textures and keeps the foam that breaking crests leave, `halve` makes them smaller.
const N = 256u;
const TILES = 4u;
const TAU = 6.2831853;
struct Tile { size: f32, turn: f32, longest: f32, shortest: f32, wind: f32, way: f32, index: f32, seed: f32, swell: vec4f }     // swell: how high, its period, its way, how narrow it is
struct Moment { time: f32, step: f32, sharp: f32, spare: f32 }
struct Line { apart: u32, down: u32, tile: u32, spare: u32 }
@group( 0 ) @binding( 0 ) var<uniform> tile: Tile;
@group( 0 ) @binding( 1 ) var<uniform> moment: Moment;
@group( 0 ) @binding( 2 ) var<uniform> line: Line;
@group( 0 ) @binding( 3 ) var<storage, read_write> drawn: array<vec2f>;
@group( 0 ) @binding( 4 ) var<storage, read_write> sums: array<vec2f>;
@group( 0 ) @binding( 5 ) var<storage, read_write> foams: array<f32>;
@group( 0 ) @binding( 6 ) var shape: texture_storage_2d_array<rgba16float, write>;
@group( 0 ) @binding( 7 ) var slope: texture_storage_2d_array<rgba16float, write>;
@group( 0 ) @binding( 8 ) var large: texture_2d_array<f32>;
@group( 0 ) @binding( 9 ) var small: texture_storage_2d_array<rgba16float, write>;

fn cis( a: f32 ) -> vec2f { return vec2f( cos( a ), sin( a ) ); }
fn times( a: vec2f, b: vec2f ) -> vec2f { return vec2f( a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x ); }
fn turned( v: vec2f, a: f32 ) -> vec2f { let c = cis( a ); return vec2f( c.x * v.x - c.y * v.y, c.y * v.x + c.x * v.y ); }
fn mixed( h: u32 ) -> u32 { var x = h; x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }
fn lot( p: vec2i, k: u32 ) -> f32 { return ( f32( mixed( mixed( mixed( bitcast<u32>( p.x ) + 7919u * k ) ^ bitcast<u32>( p.y ) ) ^ ( u32( tile.seed ) * 64 + u32( tile.index ) ) ) >> 8 ) + 0.5 ) / 16777216.0; }

/** how the waves of a length share the ways round the wind's: cos²ˢ of half the angle */
fn ways( a: f32, s: f32 ) -> f32 {

	let c = max( abs( cos( a / 2 ) ), 1e-4 );
	return exp( 2 * s * log( c ) ) * sqrt( max( s, 0.3 ) + 0.25 ) / ( 2 * sqrt( TAU / 2 ) );

}
fn windSea( k: f32, a: f32 ) -> f32 {

	let u = tile.wind;
	let kp = 9.81 / ( u * u ) * 0.9;
	let cp = sqrt( 9.81 / kp );
	let c = sqrt( 9.81 / k * ( 1 + ( k / 370 ) * ( k / 370 ) ) );
	let us = sqrt( ( 0.8 + 0.065 * u ) * 1e-3 ) * u;
	let s = sqrt( k / kp );
	let j = exp( -1.25 / ( s * s * s * s ) ) * pow( 1.7, exp( -( s - 1 ) * ( s - 1 ) / ( 2 * 0.16 ) ) );
	let low = 0.003 * cp / c * j * exp( -0.3 * ( s - 1 ) );
	let high = 0.5 * max( 0.0, 0.01 * ( 1 + select( 3.0, 1.0, us < 0.23 ) * log( us / 0.23 ) ) ) * 0.23 / c * j * exp( -0.25 * ( k / 370 - 1 ) * ( k / 370 - 1 ) );
	let m = 0.1733 + 4 * pow( c / cp, 2.5 ) + 0.13 * us / 0.23 * pow( 0.23 / c, 2.5 );
	return ( low + high ) / ( k * k * k * k ) * ways( a - tile.way, 2.885 * m );

}
fn swell( k: f32, a: f32 ) -> f32 {

	let w = sqrt( 9.81 * k );
	let r = TAU / tile.swell.y / w;
	let g = select( 0.09, 0.07, r > 1 );
	let e = exp( -( 1 / r - 1 ) * ( 1 / r - 1 ) / ( 2 * g * g ) );
	return tile.swell.x * tile.swell.x * 0.13 * r * r * r * r / w * exp( -1.25 * r * r * r * r ) * pow( 6.0, e ) * exp( -pow( 0.45 / r, 6.0 ) ) * 0.5 * w / ( k * k ) * ways( a - tile.swell.z, tile.swell.w );

}
fn signed( id: vec2u ) -> vec2i { let q = vec2i( id ); return select( q, q - i32( N ), q >= vec2i( i32( N ) / 2 ) ); }
fn number( id: vec2u ) -> vec2f { return turned( vec2f( signed( id ) ) * TAU / tile.size, tile.turn ); }
fn place( id: vec2u ) -> u32 { return ( u32( tile.index ) * N + id.y ) * N + id.x; }

@compute @workgroup_size( 8, 8 ) fn seed( @builtin( global_invocation_id ) id: vec3u ) {

	let v = number( id.xy );
	let k = length( v );
	var a = vec2f( 0 );
	if ( k > 0 && k >= TAU / tile.longest && k < TAU / tile.shortest ) {

		let way = atan2( v.y, v.x );
		let q = signed( id.xy );
		a = sqrt( max( 0.0, windSea( k, way ) + swell( k, way ) ) ) * TAU / tile.size * sqrt( -2 * log( lot( q, 1 ) ) ) * cis( TAU * lot( q, 2 ) );

	}
	drawn[ place( id.xy ) ] = a;

}

/** Four pairs of fields: how far a crest is pulled, x and z; how high, and that pull's twist; the slopes; how the pull stretches. */
@compute @workgroup_size( 8, 8 ) fn go( @builtin( global_invocation_id ) id: vec3u ) {

	let v = number( id.xy );
	let k = max( length( v ), 1e-6 );
	let w = sqrt( 9.81 * k * ( 1 + ( k / 370 ) * ( k / 370 ) ) );
	let t = cis( -w * moment.time );
	let h = 0.5 * ( times( drawn[ place( id.xy ) ], t ) + times( drawn[ place( ( vec2u( N ) - id.xy ) % vec2u( N ) ) ], t ) * vec2f( 1, -1 ) );
	let d = v / k;
	let ih = vec2f( -h.y, h.x );
	let at = place( id.xy );
	let all = N * N * TILES;
	sums[ at ] = moment.sharp * ( d.x * ih + d.y * vec2f( -ih.y, ih.x ) );
	let twist = -moment.sharp * v.x * d.y * h;
	sums[ at + all ] = h + vec2f( -twist.y, twist.x );
	sums[ at + 2 * all ] = v.x * ih + v.y * vec2f( -ih.y, ih.x );
	let sz = -moment.sharp * v.y * d.y * h;
	sums[ at + 3 * all ] = -moment.sharp * v.x * d.x * h + vec2f( -sz.y, sz.x );

}

var<workgroup> a: array<vec2f, N>;
var<workgroup> b: array<vec2f, N>;
/** One line at a time, in Stockham's order: 256 numbers in eight goes. */
@compute @workgroup_size( 64 ) fn add( @builtin( workgroup_id ) g: vec3u, @builtin( local_invocation_index ) own: u32 ) {

	let which = g.x + g.y * 1024;
	let start = ( which / N ) * N * N + ( which % N ) * line.down;
	for ( var i = own; i < N; i += 64 ) { a[ i ] = sums[ start + i * line.apart ]; }
	workgroupBarrier();
	for ( var s = 0u; s < 8; s ++ ) {

		let m = 1u << s;
		for ( var i = own; i < N / 2; i += 64 ) {

			let j = i & ( m - 1 );
			let t = cis( TAU / 2 * f32( j ) / f32( m ) );
			let at = ( i - j ) * 2 + j;
			if ( ( s & 1 ) == 0 ) { let p = a[ i ]; let q = times( t, a[ i + N / 2 ] ); b[ at ] = p + q; b[ at + m ] = p - q; }
			else { let p = b[ i ]; let q = times( t, b[ i + N / 2 ] ); a[ at ] = p + q; a[ at + m ] = p - q; }

		}
		workgroupBarrier();

	}
	for ( var i = own; i < N; i += 64 ) { sums[ start + i * line.apart ] = a[ i ]; }

}

@compute @workgroup_size( 8, 8 ) fn gather( @builtin( global_invocation_id ) id: vec3u ) {

	let at = ( id.z * N + id.y ) * N + id.x;
	let all = N * N * TILES;
	let d = sums[ at ];
	let h = sums[ at + all ];
	let s = sums[ at + 2 * all ];
	let e = sums[ at + 3 * all ];
	// where the surface folds over itself a crest breaks, and leaves foam that is long in going
	let fold = ( 1 + e.x ) * ( 1 + e.y ) - h.y * h.y;
	let foam = max( foams[ at ] * exp( -moment.step / 3.5 ), clamp( ( 0.62 - fold ) * 2.2, 0.0, 1.0 ) );
	foams[ at ] = foam;
	textureStore( shape, id.xy, id.z, vec4f( d, h.x, foam ) );
	// ( their squares too: what a smaller copy leaves out of them is a roughness )
	let slopes = s / max( vec2f( 0.35 ), 1 + e );
	textureStore( slope, id.xy, id.z, vec4f( slopes, dot( slopes, slopes ), fold ) );

}

@compute @workgroup_size( 8, 8 ) fn halve( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= textureDimensions( small ) ) ) { return; }
	let p = id.xy * 2;
	textureStore( small, id.xy, id.z, 0.25 * ( textureLoad( large, p, id.z, 0 ) + textureLoad( large, p + vec2u( 1, 0 ), id.z, 0 ) + textureLoad( large, p + vec2u( 0, 1 ), id.z, 0 ) + textureLoad( large, p + vec2u( 1, 1 ), id.z, 0 ) ) );

}
