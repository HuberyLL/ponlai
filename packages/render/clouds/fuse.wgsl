// fuse.wgsl: puts the few looks of a frame into the picture of all the frames before. What was seen then is taken to where the wind has carried
// it since, and to where the camera looks now; every new look adds to the texels close round it, and what is old counts for less and less.
// Where the new looks agree that it is not so any more, all of it goes with them.
//!use common.wgsl
//!use sight.wgsl
//!use sea.wgsl

@group( 0 ) @binding( 22 ) var smooth_: sampler;									// goes round across
@group( 0 ) @binding( 59 ) var<storage, read> shots: array<vec4u>;					// glance.wgsl
@group( 0 ) @binding( 60 ) var far0: texture_2d<f32>;								// of the frame before: how much the clouds hide, times how far they are, km; times 1; how much is known; and times which air they ride on
@group( 0 ) @binding( 61 ) var<storage, read> crowded: array<u32>;					// pick.wgsl
@group( 0 ) @binding( 62 ) var light0: texture_2d<f32>;								// the clouds' light, and what is left of what stands behind
@group( 0 ) @binding( 63 ) var light_out: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 64 ) var far_out: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 66 ) var<storage, read> flashes: array<vec2u>;				// the light of a stroke of lightning alone, for each look
@group( 0 ) @binding( 67 ) var flash0: texture_2d<f32>;								// and in the frame before; w: how much is known of it
@group( 0 ) @binding( 68 ) var flash_out: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 76 ) var kept0: texture_2d<f32>;								// how much of the clear air's own light is left, which stands behind and between the clouds
@group( 0 ) @binding( 77 ) var kept_out: texture_storage_2d<rgba16float, write>;	// and how far the ways go there ( `ends_at` )
struct Covers { foot: f32, near: f32, reach: i32, far: f32 };						// pick.wgsl
@group( 0 ) @binding( 78 ) var<uniform> C: Covers;
@group( 0 ) @binding( 79 ) var before: texture_depth_2d;
@group( 0 ) @binding( 80 ) var<storage, read_write> news: array<News>;
@group( 0 ) @binding( 81 ) var shift_out: texture_storage_2d<rgba16float, write>;	// for every tile what is to be added to what was known: to the light, and to what is left of what stands behind;
@group( 0 ) @binding( 82 ) var shift_kept_out: texture_storage_2d<rgba16float, write>;	// to what is left of the air's;
@group( 0 ) @binding( 83 ) var shift_far_out: texture_storage_2d<rgba16float, write>;	// and to how far they are, how much they hide, and which air they ride on
@group( 0 ) @binding( 84 ) var shift: texture_2d<f32>;
@group( 0 ) @binding( 85 ) var shift_kept: texture_2d<f32>;
@group( 0 ) @binding( 86 ) var shift_far: texture_2d<f32>;

override STRUCK: bool = false;	// whether there is one
override NEAR: f32 = 1.6;		// how fast a look's say falls with the square of how many texels away it is
const WIDE = 0.1;				// and that of its little say, where nothing better is known
const LITTLE = 0.002;
const GUESSED = 0.03;			// the say of one whose light was only guessed. One that did not know a part of its way has none, where there is any other: the sun would shine through the gap
const SOFT_TILL = 0.8;		// what less than so much is known of is softer than it will be
const SOLID = 0.25;			// what hides so much counts as a cloud that hides what is behind it
const NEARER = 0.8;			// and one that is at so much of another's distance as nearer than that

// A look at a mountain tells of the clouds before it, and one beside it of all there are. So the sky at its edge, and what of the sky it gives free as the eye goes by,
// must not go by what was seen of the mountain, nor the mountain by what was seen of the sky: there would be a seam along it, for as long as looks count.
const MIDDLE = 15000.0;					// m: a way that ends there is half way between one that ends at the eye, 1, and one that does not, 0
const APART = vec2f( 0.08, 0.3 );		// two that differ by so much have little to tell each other, and more than that nothing, if anything better is known:
const PAST = 2e-5;						// what was seen there last stays behind any look near by that goes as far, and before one that does not
fn ends_at( p: vec2f ) -> f32 {

	let n = textureDimensions( before );
	let depth = textureLoad( before, min( vec2u( p / vec2f( E.size ) * vec2f( n ) ), n - 1u ), 0 );
	return select( 0.0, depth / ( depth + C.near / MIDDLE ), depth > 0.0 );

}
// How much what was seen on a way that ends at a counts for one that ends at b. ( All of it where a cloud before both hides what comes after. )
// clouds: how much they hide, times how far they are, km; times 1
fn counts_for( clouds: vec2f, a: f32, b: f32, least: f32 ) -> f32 {

	let at = clouds.y / max( clouds.y + clouds.x * 1000.0 / MIDDLE, 1e-6 );
	let behind = 1.0 - clouds.y * smoothstep( 0.0, 0.05, at - max( a, b ) );
	return max( 1.0 - behind * smoothstep( APART.x, APART.y, abs( a - b ) ), least );

}

// A look between texels that keeps their edges ( Catmull and Rom's curve; Jimenez 2016 ).
//
// A card reads between two texels in 256 steps. Where the wind takes the clouds by less than such a step in a frame, that would leave
// more of what is finest than there was, frame after frame, till a chequer stands over the clouds: so the place goes to the nearest step.
const STEPS = 256.0;
fn keen( t: texture_2d<f32>, uv: vec2f ) -> vec4f {

	let n = vec2f( E.size0 );
	let p = uv * n;
	let lo = select( vec2f( 0.5 ), vec2f( - n.x, 0.5 ), E.ahead.w > 0.0 );
	let hi = n - lo;
	let m = floor( p - 0.5 ) + 0.5;
	var f = p - m;
	let second = f * ( 0.5 + f * ( 2.0 - 1.5 * f ) );
	let both = 1.0 + 0.5 * f * ( 1.0 - f );
	let step_ = round( second / both * STEPS ) / STEPS;
	f += ( step_ - second / both ) * both * both / ( ( 0.5 + f * ( 4.0 - 4.5 * f ) ) * both - second * ( 0.5 - f ) );
	let w0 = f * ( - 0.5 + f * ( 1.0 - 0.5 * f ) );
	let w1 = 1.0 + f * f * ( - 2.5 + 1.5 * f );
	let w2 = f * ( 0.5 + f * ( 2.0 - 1.5 * f ) );
	let w3 = f * f * ( - 0.5 + 0.5 * f );
	let w12 = w1 + w2;
	let a = clamp( m - 1.0, lo, hi ) / n;
	let b = clamp( m + step_ + 0.25 / STEPS, lo, hi ) / n;		// ( a little past it, whether the card takes the nearest or the one below )
	let c = clamp( m + 2.0, lo, hi ) / n;
	var s = textureSampleLevel( t, smooth_, b, 0.0 ) * w12.x * w12.y;
	s += textureSampleLevel( t, smooth_, vec2f( b.x, a.y ), 0.0 ) * w12.x * w0.y;
	s += textureSampleLevel( t, smooth_, vec2f( a.x, b.y ), 0.0 ) * w0.x * w12.y;
	s += textureSampleLevel( t, smooth_, vec2f( c.x, b.y ), 0.0 ) * w3.x * w12.y;
	s += textureSampleLevel( t, smooth_, vec2f( b.x, c.y ), 0.0 ) * w12.x * w3.y;
	return s / ( w12.x * w12.y + w12.x * w0.y + w0.x * w12.y + w3.x * w12.y + w12.x * w3.y );

}

// One between its texels. Beside the picture there is nothing, unless it goes all the way round.
fn even( t: texture_2d<f32>, uv: vec2f ) -> vec4f {

	let half_ = 0.5 / vec2f( E.size0 );
	return textureSampleLevel( t, smooth_, select( clamp( uv, half_, 1.0 - half_ ), uv, E.ahead.w > 0.0 ), 0.0 );

}

// Mist as the frame before had it, evened a little each time: nothing in it has an edge, and as few looks tell of each place, what differs in it is only grain.
const EVENS = 2.5;				// texels
fn evened( t: texture_2d<f32>, uv: vec2f ) -> vec4f {

	let o = EVENS / vec2f( E.size0 );
	return 0.25 * ( even( t, uv + o ) + even( t, uv - o ) + even( t, uv + vec2f( o.x, - o.y ) ) + even( t, uv + vec2f( - o.x, o.y ) ) );

}

// What the looks of a tile found more than the picture had where they fell.
//
// Each texel would learn of what is new only when a look falls there, the one sooner and the other later: a cloud that forms in a moment would be a
// cloud of dots for a second, and the picture of a sky that darkens would always lag behind. Where the picture is right, a look finds now more and now
// less. Where all of them round a place find the same, all texels there go with them, those too that none fell on ( as Salvi, 2016, and Schied and
// others, 2018, find out whether what is old still holds ).
struct News {
	light: vec4f,
	kept: vec3f,
	brighter: f32,			// by what share of both together
	far: vec3f,
	many: f32,				// how much say they have: 0 if there is nothing to tell
	spread: vec2f,			// the squares of `brighter` and of how much more they hide
	pad: vec2f,
};
override AGREES: bool = true;
const FADES = 0.16;				// s, in which what was known of mist comes to count for a third

// Of what stands before the sea little is cloud, and none of what goes on in the sky over the horizon has a say there.
fn wet( d: vec3f ) -> bool { return E.ahead.w == 0.0 && meets_sea( E.eye.xyz, d ) < 1e8; }
const FOLLOWS = 0.3;							// so much of it is made up for in a round of looks,
const AGREED = vec2f( 0.15, 0.45 );				// where so great a share of the squares is not chance
const ROUND = vec3f( 1.0, 0.726, 0.278 );		// the say of a tile, and of those one and two farther on

@compute @workgroup_size( 8, 8 )
fn compare( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g.xy >= E.tiles ) ) { return; }
	let i = g.y * E.tiles.x + g.x;
	let looks = select( 1u, FEW, how_dealt( crowded[ i ] ) == 1u );
	var looked = false;
	var all_ = News( vec4f( 0.0 ), vec3f( 0.0 ), 0.0, vec3f( 0.0 ), 0.0, vec2f( 0.0 ), vec2f( 0.0 ) );
	for ( var n = 0u; n < looks; n ++ ) {

		let s = unpacked( shots[ shot_at( g.xy, n ) ], E.frame );
		if ( ! s.good ) { continue; }
		looked = true;
		if ( s.poor == 2u ) { continue; }
		let far = s.hides * vec3f( s.far, 1.0, f32( s.kind ) );
		let place = spot( g.xy, n, place_dealt( crowded[ i ] ) );
		let d = way_at( place );
		if ( wet( d ) ) { continue; }
		let at = stood( d, far );
		if ( ! inside( at ) ) { continue; }
		let was = even( far0, at );
		if ( was.z < 0.5 ) { continue; }
		let kept = even( kept0, at );
		if ( counts_for( was.xy, kept.w, ends_at( place ), 0.0 ) < 0.5 ) { continue; }
		let say = select( 1.0, GUESSED, s.poor == 1u );
		let old = even( light0, at ) * vec4f( vec3f( E.gain ), 1.0 );
		let more = ( s.light.y - old.y ) / ( s.light.y + old.y + 1e-9 );
		all_.light += say * ( s.light - old );
		all_.kept += say * ( s.light.w * s.keeps - kept.xyz );
		all_.brighter += say * more;
		all_.far += say * ( far - was.xyw );
		all_.spread += say * vec2f( more * more, ( s.hides - was.y ) * ( s.hides - was.y ) );
		all_.many += say;

	}
	// ( those of all frames of a round are kept until they are put into the picture together: a few alone would agree by chance )
	if ( looked || ( E.news & 1u ) == 1u ) { news[ i ] = all_; }

}

@compute @workgroup_size( 8, 8 )
fn agree( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g.xy >= E.tiles ) ) { return; }
	var light = vec4f( 0.0 );
	var kept = vec3f( 0.0 );
	var far = vec3f( 0.0 );
	var brighter = 0.0;
	var spread = vec2f( 0.0 );
	var many = 0.0;
	var squares = 0.0;
	for ( var n = 0; n < 25; n ++ ) {

		let d = vec2i( n % 5, n / 5 ) - 2;
		var q = vec2i( g.xy ) + d;
		if ( E.ahead.w > 0.0 ) { q.x = ( q.x + i32( E.tiles.x ) ) % i32( E.tiles.x ); }
		if ( any( q < vec2i( 0 ) ) || any( q >= vec2i( E.tiles ) ) ) { continue; }
		let one = news[ u32( q.y ) * E.tiles.x + u32( q.x ) ];
		let w = ROUND[ abs( d.x ) ] * ROUND[ abs( d.y ) ];
		light += w * one.light;
		kept += w * one.kept;
		far += w * one.far;
		brighter += w * one.brighter;
		spread += w * one.spread;
		many += w * one.many;
		squares += w * w * one.many * one.many;

	}
	var goes = 0.0;
	if ( squares > 0.0 ) {

		// ( the mean of a few looks has a square too, by chance alone )
		let one = squares / ( many * many );
		let mean = vec2f( brighter, far.y ) / many;
		let share = ( mean * mean / ( spread / many + 1e-5 ) - one ) / max( 1.0 - one, 1e-3 );
		if ( one < 0.2 ) { goes = FOLLOWS * smoothstep( AGREED.x, AGREED.y, max( share.x, share.y ) ) / many; }

	}
	textureStore( shift_out, g.xy, goes * light );
	textureStore( shift_kept_out, g.xy, vec4f( goes * kept, 0.0 ) );
	textureStore( shift_far_out, g.xy, vec4f( goes * far, 0.0 ) );

}

@compute @workgroup_size( 8, 8 )
fn fuse( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g.xy >= E.size ) ) { return; }
	let p = vec2f( g.xy ) + 0.5;
	let tile = vec2i( g.xy / SIDE );
	let ends = ends_at( p );
	if ( how_dealt( crowded[ u32( tile.y ) * E.tiles.x + u32( tile.x ) ] ) == NO_LOOK ) {

		// ( nothing is known here any more; its light stays only so that what lies beside it is not mixed with black )
		let same = min( vec2u( p * vec2f( E.size0 ) / vec2f( E.size ) ), E.size0 - 1u );
		textureStore( light_out, g.xy, textureLoad( light0, same, 0 ) * vec4f( vec3f( E.gain ), 1.0 ) );
		textureStore( kept_out, g.xy, vec4f( textureLoad( kept0, same, 0 ).xyz, ends ) );
		textureStore( far_out, g.xy, vec4f( 0.0 ) );
		if ( STRUCK ) { textureStore( flash_out, g.xy, vec4f( 0.0 ) ); }
		return;

	}
	let side = select( vec2i( - 1 ), vec2i( 1 ), ( g.xy % SIDE ) >= vec2u( SIDE / 2u ) );
	let round_ = E.ahead.w > 0.0;
	var light = vec4f( 0.0 );
	var kept = vec3f( 0.0 );
	var flash = vec4f( 0.0 );		// w: how much is known of it
	var many = 0.0;
	var broad = vec4f( 0.0 );		// the same of all looks near by, hardly fewer where they are a little farther off
	var broad_kept = vec3f( 0.0 );
	var spare = vec4f( 0.0 );
	var spare_kept = vec3f( 0.0 );
	var spares = 0.0;
	var there = vec3f( 0.0 );		// how much they hide, times how far that is, times 1, times which air it rides on
	var seen = vec4f( 0.0 );		// the same of all of the new looks near by, and how many they are
	var near = vec2f( 1e9, 0.0 );	// how far the nearest cloud about here is, km, and which air it rides on

	for ( var i = 0; i < 4; i ++ ) {

		var q = tile + vec2i( i & 1, i >> 1u ) * side;
		var off = vec2f( 0.0 );
		if ( round_ ) {

			off.x = select( select( 0.0, - f32( E.size.x ), q.x < 0 ), f32( E.size.x ), q.x >= i32( E.tiles.x ) );
			q.x = ( q.x + i32( E.tiles.x ) ) % i32( E.tiles.x );

		}
		if ( any( q < vec2i( 0 ) ) || any( q >= vec2i( E.tiles ) ) ) { continue; }
		let told = crowded[ u32( q.y ) * E.tiles.x + u32( q.x ) ];
		let looks = select( 1u, FEW, how_dealt( told ) == 1u );
		for ( var n = 0u; n < looks; n ++ ) {

			let shot = shot_at( vec2u( q ), n );
			let s = unpacked( shots[ shot ], E.frame );
			if ( ! s.good ) { continue; }
			let place = spot( vec2u( q ), n, place_dealt( told ) );
			let v = place + off - p;
			let far = dot( v, v );
			let clear = s.light.w * s.keeps;
			if ( s.poor == 2u ) { let w = exp( - far * WIDE ); spare += w * s.light; spare_kept += w * clear; spares += w; continue; }
			let say = select( 1.0, GUESSED, s.poor == 1u ) * counts_for( vec2f( s.hides * s.far, s.hides ), ends_at( place ), ends, LITTLE );
			let wide = say * exp( - far * WIDE );
			let w = say * exp( - far * NEAR ) + LITTLE * wide;
			let hides = s.hides * vec3f( s.far, 1.0, f32( s.kind ) );
			light += w * s.light;
			kept += w * clear;
			if ( STRUCK ) { let one = vec4f( unpack2x16float( flashes[ shot ].x ), unpack2x16float( flashes[ shot ].y ) ); flash += exp( - far * WIDE ) * one.w * vec4f( one.xyz, 1.0 ); }
			many += w;
			there += w * hides;
			broad += wide * s.light;
			broad_kept += wide * clear;
			seen += wide * vec4f( hides, 1.0 );
			if ( s.hides > SOLID && s.far < near.x ) { near = vec2f( s.far, f32( s.kind ) ); }

		}

	}

	// Where what is here now was in the frame before. Most of it goes with the clouds that are seen here now and were seen there
	let d = way_at( p );
	let all_near = seen.w;
	seen /= max( all_near, 1e-9 );
	var at = stood( d, seen.xyz );
	var known = 0.0;
	var old_far = vec4f( 0.0 );
	var uv = at;
	if ( inside( at ) ) {

		let first = even( far0, at );
		let r = seen.xyz + select( 0.0, 2.0, first.z > 0.1 ) * first.xyw;
		uv = stood( d, r );
		// but where a nearer cloud is about, its edge may have come over this place, or gone from it
		for ( var i = 0; i < 4; i ++ ) {

			let f = even( far0, at + vec2f( vec2i( i & 1, i >> 1u ) * 4 - 2 ) / vec2f( E.size0 ) );
			if ( f.y > SOLID && f.z > 0.1 && f.x < near.x * f.y ) { near = f.xw / f.y; }

		}
		if ( inside( uv ) ) { old_far = even( far0, uv ); known = old_far.z; }
		let far = select( 0.001 * SKY, r.x / max( r.y, 1e-6 ), r.y > 0.02 );
		if ( near.x < NEARER * far ) {

			let to = stood( d, vec3f( near.x, 1.0, near.y ) );
			if ( inside( to ) ) {

				let f = even( far0, to );
				if ( f.y > SOLID && f.x < near.x / NEARER * f.y ) { uv = to; old_far = f; known = f.z; } else if ( old_far.y > SOLID && old_far.x < NEARER * far * old_far.y ) {

					// that cloud stood here and does not any more: what was seen beside it is the best guess of what it hid
					uv = to;
					old_far = f;
					known = 0.3 * f.z;

				}

			}

		}

	}
	let drifts = drifts_by( d );
	if ( drifts > 1.0 ) { let was = sought( d, drifts ); if ( was.known > 0.0 ) { uv = was.uv; old_far = was.far; known = was.known; } else { known *= 0.3; } }
	if ( drifts > 1.0 && known > 0.0 ) { let off = unlike( d, old_far, tile, side, p ); known *= mix( 1.0, exp( - 0.7 * off.x ), off.y ); }

	if ( known > 0.0 ) { known *= counts_for( old_far.xy, even( kept0, uv ).w, ends, PAST ); }

	// So far of what has a face. Of an eye that flies through a cloud the same way goes on, by as much as what it sees there is mist ( `misty` )
	var mist = 0.0;
	var same = vec2f( 0.0 );
	var by_way = 0.0;				// the share of what is known that comes from there
	if ( any( way_on() != vec3f( 0.0 ) ) ) {

		same = was_at( E.eye.xyz + d * SKY, 0u );
		let was = select( vec4f( 0.0 ), evened( far0, same ), inside( same ) );
		let before = select( 0.0, misty( was.xyw ), was.z > 0.0 );
		// ( where hardly a look fell near by it is as it was. And out of it, as into it, what was seen goes on and is soon forgotten: a few looks at its rags tell
		// of each place another thing, and were all else gone there would be blots as large as tiles, and a veil that is there in one picture and not in the next )
		mist = max( before, misty( seen.xyz ) * smoothstep( 0.0, 0.5, all_near ) );
		let there = was.z * mist * select( 1.0, counts_for( was.xy, even( kept0, same ).w, ends, PAST ), was.z > 0.0 );
		known = known * ( 1.0 - mist );
		by_way = there / max( known + there, 1e-9 );
		known += there;
		old_far = mix( old_far, was, by_way );

	}
	known *= mix( E.lasts, min( E.lasts, exp( - E.seconds / FADES ) ), mist );
	// ( a place of which nothing is known yet begins soft and gets clear by and by: at once as fine as it can be, each texel would tell of the one look nearest to it, and a sky that a mountain gives free would be sand. And mist is soft )
	let soft = select( 0.0, max( smoothstep( SOFT_TILL, 0.2, known ), mist ), all_near > 1e-4 );
	light = mix( light, broad / max( all_near, 1e-9 ) * many, soft );
	kept = mix( kept, broad_kept / max( all_near, 1e-9 ) * many, soft );
	there = mix( there, seen.xyz * many, soft );
	var old = vec4f( 0.0 );
	var old_kept = vec3f( 0.0 );
	if ( known > 0.0 ) {

		if ( by_way < 1.0 ) {

			old = max( keen( light0, uv ), vec4f( 0.0 ) );
			old_kept = max( keen( kept0, uv ).xyz, vec3f( 0.0 ) );

		}
		if ( by_way > 0.0 ) {

			old = mix( old, evened( light0, same ), by_way );
			old_kept = mix( old_kept, evened( kept0, same ).xyz, by_way );

		}
		old *= vec4f( vec3f( E.gain ), 1.0 );
		if ( AGREES && E.news >= 2u && ! wet( d ) ) {

			var tile = p / f32( SIDE ) / vec2f( E.tiles );
			if ( ! round_ ) { tile = clamp( tile, 0.5 / vec2f( E.tiles ), 1.0 - 0.5 / vec2f( E.tiles ) ); }
			// ( mist is new all the time, and alike over the sea's edge and under it: no step is taken there )
			let all_of_it = 1.0 - mist;
			old = max( old + all_of_it * textureSampleLevel( shift, smooth_, tile, 0.0 ), vec4f( 0.0 ) );
			old_kept = clamp( old_kept + all_of_it * textureSampleLevel( shift_kept, smooth_, tile, 0.0 ).xyz, vec3f( 0.0 ), vec3f( 1.0 ) );
			let more = all_of_it * textureSampleLevel( shift_far, smooth_, tile, 0.0 ).xyz;
			let hides = clamp( old_far.y + more.y, 0.0, 1.0 );
			old_far = vec4f( max( old_far.x + more.x, 0.0 ), hides, old_far.z, clamp( old_far.w + more.z, 0.0, 2.0 * hides ) );

		}

	}

	if ( STRUCK ) {

		// ( a place of which nothing is known has no say )
		if ( known > 0.0 ) {

			let n = vec2f( textureDimensions( flash0 ) );
			let at = select( uv, same, by_way > 0.5 ) * n - 0.5;
			for ( var k = 0u; k < 4u; k ++ ) {

				let c = vec2f( f32( k & 1u ), f32( k >> 1u ) );
				var q = floor( at ) + c;
				if ( round_ ) { q.x -= n.x * floor( q.x / n.x ); }
				let there = textureLoad( flash0, vec2u( clamp( q, vec2f( 0.0 ), n - 1.0 ) ), 0 );
				let part = mix( 1.0 - fract( at ), fract( at ), c );
				flash += E.burns * part.x * part.y * there.w * vec4f( there.xyz, 1.0 );

			}

		}
		textureStore( flash_out, g.xy, vec4f( flash.xyz / max( flash.w, 1e-6 ), flash.w ) );

	}
	let all_ = known + many;
	if ( all_ < 1e-6 ) {

		textureStore( light_out, g.xy, select( vec4f( 0.0, 0.0, 0.0, 1.0 ), spare / max( spares, 1e-9 ), spares > 0.0 ) );
		textureStore( kept_out, g.xy, vec4f( select( vec3f( 1.0 ), spare_kept / max( spares, 1e-9 ), spares > 0.0 ), ends ) );
		textureStore( far_out, g.xy, vec4f( 0.0 ) );
		return;

	}
	light = ( light + known * old ) / all_;
	kept = ( kept + known * old_kept ) / all_;
	there = ( there + known * old_far.xyw ) / all_;
	textureStore( light_out, g.xy, vec4f( light.xyz, min( light.w, 1.0 ) ) );
	textureStore( kept_out, g.xy, vec4f( min( kept, vec3f( 1.0 ) ), ends ) );
	textureStore( far_out, g.xy, vec4f( there.xy, all_, there.z ) );

}

// While the eye flies fast a near cloud goes by many texels from one picture to the next, and what is seen in one place now has nothing to do with what stood there. So the picture before is
// gone through along the line on which all lies that may have come here, what is near first: whatever is as far off as it has to be for that has come. ( At a walk that is less than a texel: there the
// place itself tells enough. )
const NEAREST = 0.4;			// km: nothing is looked for that is nearer than so,
const ALONG = 10;				// in so many steps, each as many texels as the next,
const ASTRAY = 1.5;				// and it may have missed the place by so many texels
struct Was { uv: vec2f, known: f32, far: vec4f };
// By how many texels a cloud a kilometre off has moved more than the sky.
fn drifts_by( d: vec3f ) -> f32 { return length( ( stood( d, vec3f( 1.0, 1.0, 0.0 ) ) - stood( d, vec3f( 0.0 ) ) ) * vec2f( E.size0 ) ); }
fn sought( d: vec3f, drifts: f32 ) -> Was {

	let n = vec2f( E.size0 );
	for ( var k = 0; k <= ALONG; k ++ ) {

		let all_the_way = k == ALONG;
		let here = stood( d, select( vec3f( NEAREST / ( 1.0 - f32( k ) / f32( ALONG ) ), 1.0, 0.0 ), vec3f( 0.0 ), all_the_way ) );
		if ( ! inside( here ) ) { continue; }
		let f = even( far0, here );
		if ( f.z < 0.1 || ( f.y <= SOLID && ! all_the_way ) ) { continue; }
		let uv = stood( d, f.xyw );
		if ( ! inside( uv ) || ( ! all_the_way && length( ( uv - here ) * n ) > drifts / ( NEAREST * f32( ALONG ) ) + ASTRAY ) ) { continue; }
		// ( where it stood must be where it was met )
		let g = even( far0, uv );
		if ( length( ( stood( d, g.xyw ) - uv ) * n ) <= ASTRAY ) { return Was( uv, g.z, g ); }
		// no cloud has come here, and one that stood before the sky is gone: what was seen beside it is the best guess
		if ( all_the_way && ( g.y <= SOLID || g.x * f.y > f.x * g.y / NEARER ) ) { return Was( uv, 0.3 * g.z, g ); }

	}
	return Was( vec2f( - 1.0 ), 0.0, vec4f( 0.0 ) );

}
// x: how many texels lie between where the new looks near by say that this stood and where it did, by that of them which agrees most; y: how much say they have.
fn unlike( d: vec3f, old: vec4f, tile: vec2i, side: vec2i, p: vec2f ) -> vec2f {

	let was = stood( d, old.xyw );
	var least = 1e9;
	var say = 0.0;
	for ( var i = 0; i < 4; i ++ ) {

		let q = tile + vec2i( i & 1, i >> 1u ) * side;
		if ( any( q < vec2i( 0 ) ) || any( q >= vec2i( E.tiles ) ) ) { continue; }
		let told = crowded[ u32( q.y ) * E.tiles.x + u32( q.x ) ];
		for ( var n = 0u; n < select( 1u, FEW, how_dealt( told ) == 1u ); n ++ ) {

			let s = unpacked( shots[ shot_at( vec2u( q ), n ) ], E.frame );
			if ( ! s.good || s.poor == 2u ) { continue; }
			let v = spot( vec2u( q ), n, place_dealt( told ) ) - p;
			least = min( least, length( ( stood( d, s.hides * vec3f( s.far, 1.0, f32( s.kind ) ) ) - was ) * vec2f( E.size0 ) ) );
			say += exp( - 0.15 * dot( v, v ) );

		}

	}
	return vec2f( min( least, 20.0 ), min( say, 1.0 ) );

}

// Where in the frame before a place was that goes with some clouds: how much they hide, times how far they are, times 1, times which air they ride on. With hardly any it goes with the sky.
fn stood( d: vec3f, clouds: vec3f ) -> vec2f {

	if ( clouds.y <= 0.02 ) { return was_at( E.eye.xyz + d * SKY, 0u ); }
	return was_at( E.eye.xyz + d * 1000.0 * clouds.x / clouds.y, u32( clouds.z / clouds.y + 0.5 ) );

}
