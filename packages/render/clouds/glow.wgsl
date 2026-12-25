// glow.wgsl: the light inside the clouds: how much of the lamp is hidden from every cell, and for every grain of cells the light that
// its cloud sends to the eye after it was turned any number of times.
//
// That light is found by following it backwards: from a drop in the grain, along the way of the look, on and on from drop to drop
// until it leaves the clouds, and at each drop what the lamp sends there is added. It is even over a hundred metres or so and changes
// slowly, so few paths in each grain tell it, and a frame needs to follow only some of them. The lamp's light that is turned once, which
// draws every fold, is not in it: the picture adds it where it looks ( look.wgsl ).
//
// The paths start where the eye sees the cloud of a grain, more of them where it is thick. A grain far off is taller than many a layer
// of cloud: the light of all of it would be that of the bright top and the dark foot together, and only the foot is seen from below.
// Beside its neighbours a grain has as much say as it holds cloud, times the root of how much of that is seen: worked out for a flat
// cloud, this shows its true light within two hundredths, however thick the grains are ( the whole grain's light up to four times it ).
//!use lamp.wgsl

override ALONE: bool = false;					// the light of a stroke of lightning and no other
const HAZE = 1e-5;								// g/m3: what turns light in the clear air under a closed sky, where that is followed too
const SPECK = 1.25;								// so many times as bright as the third brightest round it a grain may be
const EVEN = 100.0;								// m: over so far the light in a cloud is even where it comes from all round
const DEEP = vec2f( 4.0, 12.0 );				// optical depths straight up: under so much of a closed sky it does
const LOST = 1.0 / 800.0;						// of its light a drop keeps so much: after some hundred turns in thick cloud it tells

@group( 0 ) @binding( 11 ) var<storage, read> todo: array<vec4u>;			// the blocks that may hold cloud ( fill.wgsl )
@group( 0 ) @binding( 23 ) var grams: texture_3d<f32>;						// g/m3, for every cell of the nets
@group( 0 ) @binding( 24 ) var<storage, read> peak: array<f32>;				// the thickest in each block
@group( 0 ) @binding( 25 ) var<storage, read_write> peak_out: array<f32>;
@group( 0 ) @binding( 26 ) var<storage, read_write> cast_out: array<u32>;	// half floats, two in each
@group( 0 ) @binding( 27 ) var<storage, read_write> sum: array<vec4f>;		// the light of all paths of a grain times how much cloud was found where they start; w: how much that was
@group( 0 ) @binding( 28 ) var glow_out: texture_storage_3d<rgba16float, write>;

struct Carried {
	by: array<vec4i, 7>,		// how many grains each net has gone along the air since the last time; z w: where it was then, in its own grains
	keep: f32,					// how much of what was known then still counts
	gain: f32,					// how much brighter it is in the units of now
};
@group( 0 ) @binding( 29 ) var<uniform> C: Carried;
@group( 0 ) @binding( 30 ) var<storage, read> was: array<vec4f>;	// `sum` as it was
struct Sharing {
	soft: f32,					// how little a grain's neighbours count in its light: half as much a grain away, for 1
	closed: f32,				// how closed the sky is, 0 to 1
	even: f32,					// how much of the light comes from all round and not from a lamp, as in the dusk
};
@group( 0 ) @binding( 31 ) var<uniform> H: Sharing;

const BEFORE = 10u;								// looks from a place back to the eye, for the cloud that stands before it
const APART = 0.75;								// cells from one to the next

fn thick_at( k: u32, w: vec3f ) -> f32 { return in_net( grams, smooth_, k, w ).x; }

// The share of a place that the eye sees through the cloud close before it. e: the way of the look there.
fn shows( k: u32, w: vec3f, e: vec3f ) -> f32 {

	let h = APART * N[ k ].cell;
	var s = 0.0;
	for ( var i = 0u; i < BEFORE; i ++ ) { s += thick_at( k, w - e * ( f32( i ) + 0.5 ) * h ); }
	return exp( - V.thick * s * h );

}

@compute @workgroup_size( 4, 4, 4 )
fn peaks( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g >= vec3u( BLOCKS.xy, BLOCKS.z * NETS ) ) ) { return; }

	let k = g.z / BLOCKS.z;
	let b = vec3u( g.xy, g.z % BLOCKS.z );
	let c = vec3i( b * BLOCK );
	var m = 0.0;

	// ( a look between cells takes the next one in too )
	for ( var z = - 1; z <= i32( BLOCK ); z ++ ) { for ( var y = - 1; y <= i32( BLOCK ); y ++ ) { for ( var x = - 1; x <= i32( BLOCK ); x ++ ) {

		let q = clamp( c + vec3i( x, y, z ), vec3i( 0 ), vec3i( i32( ACROSS ) - 1, i32( ACROSS ) - 1, i32( HIGH ) - 1 ) );
		m = max( m, textureLoad( grams, q + vec3i( 0, 0, i32( k * HIGH ) ), 0 ).x );

	} } }

	peak_out[ block_at( k, b ) ] = m;

}

// Grams of cloud between a place and the lamp, on every square metre.
fn towards( at: vec3f, d: vec3f ) -> f32 {

	var w = at;
	var s = 0.0;

	for ( var n = 0u; n < 600u; n ++ ) {

		let k = net_of( w );
		if ( k == NETS || w.z > HIGHEST ) { break; }
		let e = rising( w, d );
		let block = stay( k, w, e );

		if ( peak[ block.block ] <= 0.0 ) { w += e * block.far; continue; }

		// a cell at a time
		let h = 1.0 / max( max( abs( e.x ), abs( e.y ) ) / N[ k ].cell, abs( e.z ) / N[ k ].tall );
		let steps = ceil( block.far / h );
		let l = block.far / steps;
		for ( var j = 0.0; j < steps; j += 1.0 ) { s += l * thick_at( k, w + e * ( l * ( j + 0.5 ) ) ); }
		w += e * block.far;

	}

	return s;

}

@compute @workgroup_size( 4, 8, 4 )
fn hidden( @builtin( global_invocation_id ) at: vec3u ) {

	let g = at + vec3u( 0u, 0u, V.from_ );
	if ( g.x * 2u >= ACROSS || g.y >= ACROSS || g.z >= HIGH * NETS ) { return; }

	let k = g.z / HIGH;
	let size = vec3f( N[ k ].cell, N[ k ].cell, N[ k ].tall );
	var v: vec2f;
	let d = V.sun.xyz + vec3f( 1.3e-6, 1.1e-6, 1.7e-6 );
	for ( var i = 0u; i < 2u; i ++ ) { v[ i ] = towards( N[ k ].lo + ( vec3f( vec3u( 2u * g.x + i, g.y, g.z % HIGH ) ) + 0.5 ) * size, d ); }
	cast_out[ ( g.z * ACROSS + g.y ) * ( ACROSS / 2u ) + g.x ] = pack2x16float( v );

}

// The way to the next drop that turns the light; when it gets away, less than nothing by the way that it went in the nets. From block to block, each with its own thickest.
fn flight( o: vec3f, d: vec3f, easy: f32 ) -> f32 {

	var t = 0.0;

	for ( var n = 0u; n < 400u; n ++ ) {

		let w = risen( o + d * t );
		let k = net_of( w );
		if ( k == NETS ) { return - max( t, 1.0 ); }
		let block = stay( k, w, rising( w, d ) );
		let end = t + block.far;
		let m = V.thick * easy * peak[ block.block ];

		if ( m > 1e-7 ) {

			for ( var j = 0u; j < 4000u; j ++ ) {

				t -= log( 1.0 - rnd() ) / m;
				if ( t >= end ) { break; }
				if ( rnd() * m < V.thick * easy * thick_at( k, risen( o + d * t ) ) ) { return t; }

			}

		}

		t = end;

	}

	return - t;

}

const NEAR_BOLT = 2500.0;	// m2: a path that comes by so close to a stroke finds no more light than here, or it would be a speck
const HAZY = 20000.0;		// m: about so far off is the air that lights the sky's rim

// What a path sees that gets away after `far` m: the sky, and before it air that may stand in the clouds' shade, where only the grey light under them is left.
fn away( o: vec3f, d: vec3f, far: f32 ) -> vec3f {

	let l = sky( o, d );
	if ( d.z < - 0.015 ) { return l; }

	let u = air_at( d, far );
	let some = risen( o - d * HAZY * log( 1.0 - rnd() * ( 1.0 - exp( - far / HAZY ) ) ) );
	let shaded = 1.0 - through_clouds( some, 0.0 );
	if ( shaded < 0.001 ) { return l; }
	return max( l + shaded * ( ( 1.0 - textureSampleLevel( air_left, smooth_, u, 0.0 ).xyz ) * 0.6 / PI * daylight( some ) - textureSampleLevel( air_light, smooth_, u, 0.0 ).xyz ), vec3f( 0.0 ) );

}

// The light that a drop at a place sends on along d ( the way of the look that found it ): all that comes to it, however often it was turned before, but not the lamp's own that comes to it straight.
fn sent( from_: vec3f, d0: vec3f ) -> vec3f {

	var o = from_;
	var d = d0;
	var l = vec3f( 0.0 );
	var easy = 1.0;
	var alive = 1.0;

	for ( var k = 0u; k < V.bounces; k ++ ) {

		// Half the light a drop turns goes on within a degree or so. Past the first drop that counts as not turned at all, in a
		// cloud half as thick. After many turns the light has forgotten where it came from: a cloud thinner still, that turns it
		// any way, gives the same, sooner.
		if ( k == 1u ) { easy = V.wide; }
		if ( k == 24u ) { easy = V.soften; }
		if ( k >= 24u ) { alive *= 1.0 - LOST; }
		if ( k > 0u ) {

			let hit = flight( o, d, easy );
			if ( hit < 0.0 ) { if ( ! ALONE ) { l += alive * away( o, d, - hit ); } break; }
			o += d * hit;

		}

		let w = risen( o );
		let what = min( k, 1u ) + select( 0u, 2u, rnd() < icy( w.z ) );
		if ( k > 0u && ! ALONE ) {

			var f = 1.0 / ( 4.0 * PI );
			if ( k < 24u ) { f = phase( dot( d, lamp() ), what ); }
			l += alive * sunlight( w.z ) * f * exp( - deep_at( w ) * min( easy, V.wide ) );

		}

		// lightning: some place of the stroke, if nothing stands between. The pieces that send most here are asked most often, and even
		// the first drop counts what goes on within a degree or two as not turned: too few paths would find it
		if ( V.flashes > 0u ) {

			var i = 0u;
			var own = 0.0;
			var all_ = 0.0;
			for ( var n = 0u; n < V.flashes; n ++ ) {

				let m = 0.5 * ( V.bolt[ n ].xyz + V.bolt[ n + 1u ].xyz ) - o;
				let much = V.bolt[ n ].w / max( dot( m, m ), 2500.0 );
				all_ += much;
				if ( rnd() * all_ < much ) { i = n; own = much; }

			}
			let v = mix( V.bolt[ i ].xyz, V.bolt[ i + 1u ].xyz, rnd() ) - o;
			let r = length( v );
			let seen = flight( o, v / r, min( easy, V.wide ) );
			if ( own > 0.0 && ( seen < 0.0 || seen > r ) ) {

				var h = 1.0 / ( 4.0 * PI );
				if ( k < 24u ) { h = phase( dot( d, v ) / r, what | 1u ); }
				if ( k == 0u ) { h *= V.wide; }
				l += alive * V.flash.xyz * V.bolt[ i ].w * h * all_ / ( own * f32( V.flashes ) * max( r * r, NEAR_BOLT ) );

			}

		}

		// after so many turns any drop near by tells the same: what the paths before found there
		if ( k + 1u == V.bounces && V.eye.w > 0.0 ) { l += alive * glow_at( w ).xyz; }
		if ( k < 24u ) { d = scattered( d, what ); } else { d = turned( d, 2.0 * rnd() - 1.0 ); }

	}

	return l;

}

@compute @workgroup_size( 4, 4, 4 )
fn follow( @builtin( workgroup_id ) which: vec3u, @builtin( local_invocation_id ) l: vec3u ) {

	let b = todo[ which.x ].x;
	let k = ( b >> 24u ) & 7u;
	let haze = select( 0.0, HAZE, ( b >> 31u ) > 0u );
	let c = vec3u( b & 0xffu, ( b >> 8u ) & 0xffu, ( b >> 16u ) & 0xffu ) * ( BLOCK / 2u ) + l;
	let size = 2.0 * vec3f( N[ k ].cell, N[ k ].cell, N[ k ].tall );
	let mid = N[ k ].lo + ( vec3f( c ) + 0.5 ) * size;

	// what a finer net holds with room to spare is told there
	if ( k > 0u ) {

		let q = cells_in( k - 1u, mid );
		if ( all( q.xy > vec2f( 10.0 ) ) && all( q.xy < vec2f( f32( ACROSS ) - 10.0 ) ) && q.z < f32( HIGH ) - 10.0 ) { return; }

	}

	let at = ( ( k * GRAINS.z + c.z ) * GRAINS.y + c.y ) * GRAINS.x + c.x;
	state = hash3( vec3u( at, V.pass_, 77u ) ).x;
	var all_ = vec4f( 0.0 );

	for ( var s = 0u; s < V.spp; s ++ ) {

		// somewhere in the grain, more likely where there is more cloud and the eye sees it
		var w = vec3f( 0.0 );
		var m = 0.0;
		var holds = 0.0;
		let look = rising( mid, normalize( vec3f( mid.xy, mid.z - dot( mid.xy, mid.xy ) * BEND ) - V.eye.xyz ) );

		for ( var j = 0u; j < 8u; j ++ ) {

			let p = mid + ( vec3f( rnd(), rnd(), rnd() ) - 0.5 ) * size;
			let here = thick_at( k, p ) + haze;
			let v = here * shows( k, p, look );
			holds += here;
			m += v;
			if ( rnd() * m < v ) { w = p; }

		}

		if ( m <= 0.0 ) { continue; }
		let o = vec3f( w.xy, w.z - dot( w.xy, w.xy ) * BEND );
		all_ += sqrt( m * holds ) * vec4f( sent( o, normalize( o - V.eye.xyz + vec3f( 1.3e-6, 1.1e-6, 1.7e-6 ) ) ), 1.0 );

	}

	sum[ at ] += all_;

}

fn was_at( k: u32, c: vec3i ) -> vec4f {

	if ( any( c < vec3i( 0 ) ) || any( c >= vec3i( GRAINS ) ) ) { return vec4f( 0.0 ); }
	let q = vec3u( c );
	return was[ ( ( k * GRAINS.z + q.z ) * GRAINS.y + q.y ) * GRAINS.x + q.x ];

}

// The nets ride on the air and their clouds change slowly: what was found of the light still tells most of it. Where a net comes over new
// air the next one, twice as wide, knew it already.
@compute @workgroup_size( 4, 4, 4 )
fn carry( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g >= vec3u( GRAINS.xy, GRAINS.z * NETS ) ) ) { return; }

	let k = g.z / GRAINS.z;
	let c = vec3i( vec3u( g.xy, g.z % GRAINS.z ) ) + vec3i( C.by[ k ].xy, 0 );
	var v = was_at( k, c );
	if ( any( c.xy < vec2i( 0 ) ) || any( c.xy >= vec2i( GRAINS.xy ) ) ) {

		if ( k + 1u < NETS ) { v = was_at( k + 1u, vec3i( ( ( C.by[ k ].zw + c.xy ) >> vec2u( 1u ) ) - C.by[ k + 1u ].zw, select( c.z, c.z >> 1u, N[ k + 1u ].tall > N[ k ].tall ) ) ); }

	}
	sum[ ( g.z * GRAINS.y + g.y ) * GRAINS.x + g.x ] = v * C.keep * vec4f( vec3f( C.gain ), 1.0 );

}

// Each grain with its neighbours, which know nearly the same. x y z hold the light times w: between grains too, each has as much say as it holds cloud.
// None may be much brighter than the third brightest round it: a rare path that found a bright place far off would stand there as a speck.
// Under a closed sky few paths find their way out, but the light there has come from all round and is even over a hundred metres and more: there
// neighbours as near as that count for more. ( Under a heaped cloud they do not, or its shaded side would lose its folds; nor for a stroke's
// light, which is bright in one place and would run along the whole layer. )
@compute @workgroup_size( 4, 4, 4 )
fn settle( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g >= vec3u( GRAINS.xy, GRAINS.z * NETS ) ) ) { return; }

	let k = g.z / GRAINS.z;
	let c = vec3i( vec3u( g.xy, g.z % GRAINS.z ) );
	let size = 2.0 * vec3f( N[ k ].cell, N[ k ].cell, N[ k ].tall );
	let over = V.thick * in_net( shade, smooth_, k, N[ k ].lo + ( vec3f( c ) + 0.5 ) * size ).x * max( V.sun.z, 0.02 );
	let soft = mix( vec3f( H.soft ), min( 0.5 * max( size * size / ( EVEN * EVEN ), vec3f( 1.0 ) ), vec3f( H.soft ) ), max( H.closed * smoothstep( DEEP.x, DEEP.y, over ), H.even ) );
	var near: array<vec4f, 27>;
	var top = array<vec3f, 3>( vec3f( - 1.0 ), vec3f( - 1.0 ), vec3f( - 1.0 ) );

	for ( var i = 0; i < 27; i ++ ) {

		let q = c + vec3i( i % 3, ( i / 3 ) % 3, i / 9 ) - 1;
		if ( any( q < vec3i( 0 ) ) || any( q >= vec3i( GRAINS ) ) ) { continue; }
		let v = sum[ ( ( k * GRAINS.z + u32( q.z ) ) * GRAINS.y + u32( q.y ) ) * GRAINS.x + u32( q.x ) ];
		if ( v.w <= 0.0 ) { continue; }
		near[ i ] = vec4f( v.xyz / v.w, v.w );
		var m = near[ i ].xyz;
		for ( var j = 0; j < 3; j ++ ) {

			let more = max( top[ j ], m );
			m = min( top[ j ], m );
			top[ j ] = more;

		}

	}

	let most = select( vec3f( 1e9 ), top[ 2 ] * SPECK, top[ 2 ] >= vec3f( 0.0 ) );
	var s = vec4f( 0.0 );

	for ( var i = 0; i < 27; i ++ ) {

		let e = vec3f( vec3i( i % 3, ( i / 3 ) % 3, i / 9 ) - 1 );
		s += near[ i ].w * exp2( - dot( e * e, soft ) ) * vec4f( min( near[ i ].xyz, most ), 1.0 );

	}

	let seen = clamp( s.w / max( V.ground.w, 1.0 ), 1e-3, 1.0 );
	textureStore( glow_out, g, select( vec4f( 0.0 ), vec4f( s.xyz / max( s.w, 1e-9 ), 1.0 ) * seen, s.w > 0.0 ) );

}