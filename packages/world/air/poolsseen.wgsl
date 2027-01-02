// needs: aloft.wgsl, frame.wgsl, shadows.wgsl, pools.wgsl, airs.wgsl
// The sea of clouds as the eye sees it, in a picture of its own with half as many lines. `look` goes along each way through what the map
// tells, in long steps where there is none, and adds up what the lamp and the sky make of it: with each picture along one way of four, each
// of them in its turn. `settle` fills in those between and lays all of it over what the last pictures found there. It stands without the picture's own shift, as the picture of the clouds does.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var smoothly: sampler;
@group( 0 ) @binding( 2 ) var fronts: texture_depth_2d;
@group( 0 ) @binding( 3 ) var fresh: texture_2d<f32>;                   // what `look` found: light; the share of what stands behind that is left
@group( 0 ) @binding( 4 ) var fresh_far: texture_2d<f32>;               // km: how far it is, and how far the way goes
@group( 0 ) @binding( 5 ) var last: texture_2d<f32>;
@group( 0 ) @binding( 6 ) var last_far: texture_2d<f32>;
@group( 0 ) @binding( 7 ) var into: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 8 ) var into_far: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 43 ) var fog: texture_3d<f32>;
@group( 0 ) @binding( 133 ) var grains: texture_3d<f32>;                // poolsgrain.wgsl
@group( 0 ) @binding( 134 ) var rolling_: sampler;

/** m: how far it is followed */
const POOLS_END = 60000.0;
const MANY = 96;
/** when so little is left of what stands behind, a look ends */
const ENOUGH = 0.01;
/** how steep its face is at most, for the long steps */
const STEEP = 0.55;
/** m: about half as wide as the narrowest bands are */
const WIDTH = 380.0;
/** a step within it: so many metres at least, and such a share of how far off it is */
const SHORTEST = 24.0;
const GROWS = 0.016;
/** and the farther in it is, the longer: what is seen through half of it shows half as much */
const DEEPER = 2.2;
fn longAt( t: f32 ) -> f32 { return max( mix( 1.8, 1.0, smoothstep( 60.0, 900.0, t ) ) * SHORTEST, GROWS * t * ( 1.0 + t / 14000.0 ) ); }
/** where it is so thin that a step takes less than this of what comes, the step is longer, up to so many times, but not over so many metres: longer ones would show in the lumps of what hangs there */
const THIN = 0.06;
const LONGER = 3.0;
const LONGEST = 110.0;
/** m: so far on what has been found of the lamp's way to it still holds */
const LIT = 80.0;
/** over its face it thins out little by little: so thick it still is there, and over how many metres that falls to a third */
const VEIL = 0.035;
const VEILS = 230.0;
/** how strongly noise wears its face away, in shares of FACED */
const LUMPS = 2.6;
const FINER = 1.2;
const FINEST = 0.7;

fn wayStraight( uv: vec2f ) -> vec3f { return wayOf( &frame, uv + uv - straightAt( &frame, wayOf( &frame, uv ) ) ); }

/** how much of it there is at a place, and whether that lies in one of its heads or in a crease between them: both 0 to 1 */
fn thickAt( p: vec3f, m: vec4f, far: f32 ) -> vec2f {

	let body = ( m.x - p.y ) / FACED;
	let band = ( BAND * m.z - abs( p.y - m.y ) ) / FACED - 2.2 * ( 1.0 - m.z );
	var d = max( body, band );
	if ( d < - 0.5 * ( LUMPS + FINER + FINEST ) ) { return vec2f( 0.0, 1.0 ); }
	let q = p - vec3f( frame.wind.x, 0.12, frame.wind.y ) * 7.0 * pools.much.y;
	// ( the wind draws it out: along its way all of it is longer )
	let w = normalize( frame.wind.xy + vec2f( 1e-4, 0.0 ) );
	let r = vec3f( dot( q.xz, w ) * 0.62, q.y, dot( q.xz, vec2f( - w.y, w.x ) ) );
	let g = textureSampleLevel( grains, rolling_, r / vec3f( 1700.0, 1000.0, 1700.0 ), 0.0 );
	d += LUMPS * ( g.y - 0.5 );
	var head = smoothstep( 0.25, 0.7, g.y );
	// ( round heads with creases between them )
	if ( far < 11000.0 ) {

		let round = min( abs( textureSampleLevel( grains, rolling_, r.zxy / 640.0, 0.0 ).y - 0.5 ) * 4.0, 1.0 );
		let share = smoothstep( 11000.0, 4000.0, far );
		d += FINER * ( round - 0.45 ) * share;
		head *= mix( 1.0, 0.6 + 0.5 * round, share );

	}
	if ( far < 3000.0 ) { d += FINEST * ( textureSampleLevel( grains, rolling_, r.yzx / 150.0, 0.0 ).y - 0.5 ) * smoothstep( 3000.0, 1200.0, far ); }
	// ( under its face it is thinner near the ground: who walks there sees some way. And what hangs at a mountain's side is a veil )
	return vec2f( smoothstep( 0.0, 1.0, d ) * select( 0.4, mix( 0.22, 1.0, smoothstep( 40.0, 260.0, p.y - m.w ) ), body >= band ), min( head, 1.0 ) );

}

/** which way it sends the light on: most of it on ahead, some back */
fn sends_( c: f32, lean: f32 ) -> f32 { return ( 1.0 - lean * lean ) / pow( 1.0 + lean * lean - 2.0 * lean * c, 1.5 ); }

struct Lamplight { sun: vec3f, round: vec3f }
// ( from all round it gets what the land beside it gets, a little by how thick the clouds are right over it: under a closed sky these alone know it too dark )
fn lampAt( p: vec3f ) -> Lamplight {

	let past = pastAir( p );
	let sun = sunlight( p.y - frame.lens.w ) * underSky( p );
	return Lamplight( sun * past.lamp, mix( round_light( placed( p, frame.lens.w ) ), skyLight( vec3f( 0.0, 1.0, 0.0 ) ), 0.5 ) * past.round + sun * past.astray + past.glow );

}

/** which way of each two by two `look` goes along with this picture: one, then the one across from it, then the two others */
fn inTurn() -> vec2u { return array( vec2u( 0, 0 ), vec2u( 1, 1 ), vec2u( 1, 0 ), vec2u( 0, 1 ) )[ u32( frame.lens.z ) & 3u ]; }

/** where a way of this picture lies in the one that is drawn, which is shifted by a part of a pixel; and what stands there, metres off */
fn shiftedAt( uv: vec2f ) -> vec2f { return uv + uv - straightAt( &frame, wayOf( &frame, uv ) ); }
fn endsAt( shifted: vec2f ) -> f32 {

	let depth = textureLoad( fronts, vec2i( clamp( shifted, vec2f( 0 ), vec2f( 0.9999 ) ) * frame.size.xy ), 0 );
	if ( depth <= 0.0 ) { return POOLS_END; }
	return min( POOLS_END, distance( placeOf( &frame, shifted, depth ), frame.eye.xyz ) );

}

@compute @workgroup_size( 8, 8 ) fn look( @builtin( global_invocation_id ) g: vec3u ) {

	let size = vec2f( textureDimensions( into ) );
	let at = 2u * g.xy + inTurn();
	if ( any( vec2f( at ) >= size ) ) { return; }
	let shifted = shiftedAt( ( vec2f( at ) + 0.5 ) / size );
	let way = wayOf( &frame, shifted );
	let ends = endsAt( shifted );
	var stop = ends;
	// ( all of it lies between the land's lowest and the highest that it reaches )
	var t = 0.0;
	let eye = frame.eye.xyz;
	if ( eye.y > pools.much.z ) { if ( way.y >= 0.0 ) { stop = 0.0; } else { t = ( eye.y - pools.much.z ) / - way.y; } }
	else if ( way.y > 0.0 ) { stop = min( stop, ( pools.much.z - eye.y ) / way.y ); }
	var light = vec3f( 0 );
	var left = 1.0;
	var off = 0.0;
	var all_ = 0.0;
	let turn = woven( vec2f( g.xy ), frame.lens.z );
	let c = dot( way, frame.sun.xyz );
	var lamp_ = Lamplight( vec3f( 0 ), vec3f( 0 ) );
	var asked = -1.0;
	// ( the way of the lamp's light to some of the steps alone: the pictures after this one ask at others )
	var deep = 0.0;
	var known = -1.0;
	// ( by how much the last step was longer, and how thick it was where that began: what lies on that part is told by both its ends, or the way into each lump would be passed over )
	var more = 0.0;
	var began = 0.0;
	t += turn * longAt( t );
	for ( var k = 0; k < MANY && t < stop && left > ENOUGH; k ++ ) {

		let p = eye + way * t;
		let m = poolAt( p.xz );
		let long = longAt( t ) * mix( DEEPER, 1.0, left );
		let close = mix( pools.much.w, 1.0, smoothstep( 60.0, 900.0, t ) ) * smoothstep( POOLS_END, 0.6 * POOLS_END, t ) * POOL * pools.size.w;
		// what is free over it, or under and over a band
		var gap = p.y - m.x - 1.7 * FACED;
		if ( m.z > 0.01 ) { gap = min( gap, abs( p.y - m.y ) - BAND - 0.7 * FACED ); }
		if ( gap > 0.0 ) {

			var goes = max( long, gap / ( abs( way.y ) + STEEP ) );
			// ( a band may begin ahead where there is none here: at its height no step is longer than one is wide )
			if ( m.z <= 0.01 && pools.size.z > 0.0 ) { goes = min( goes, max( WIDTH + 0.03 * t, ( abs( p.y - m.y ) - BAND - 0.7 * FACED ) / ( abs( way.y ) + STEEP ) ) ); }
			goes = min( goes, stop - t );
			let over = max( p.y + 0.5 * goes * way.y - m.x, 0.0 );
			let part_ = exp( - 0.86 * goes * close * VEIL * exp( - over / VEILS ) * smoothstep( 0.0, 250.0, m.x - m.w ) );
			if ( part_ < 0.9995 ) {

				if ( asked < 0.0 || t > 1.35 * asked ) { lamp_ = lampAt( p ); asked = t; }
				let adds = lamp_.sun * sunPast( p, 0u ) * ( 0.3 + 0.35 * sends_( c, 0.6 ) ) / ( 4.0 * PI ) + lamp_.round * 0.7 / PI;
				light += left * ( 1.0 - part_ ) * adds;
				off += left * ( 1.0 - part_ ) * t;
				all_ += left * ( 1.0 - part_ );
				left *= part_;

			}
			known = -1.0;
			more = 0.0;
			// ( by its own part of it: else all ways of a neighbourhood would come upon the face in the same few steps, and show them )
			t += goes * mix( 0.72, 1.0, fract( turn + f32( k ) * 0.618034 ) ) + 0.01;
			continue;

		}
		// ( close to the eye there is less of it: one sees where one goes )
		let here = thickAt( p, m, t );
		let much = here.x * close;
		let holds = much * long + 0.5 * ( began + much ) * more;
		began = much;
		more = max( min( long * clamp( THIN / max( much * long, 1e-6 ), 1.0, LONGER ), LONGEST ) - long, 0.0 );
		if ( t + long + more > stop ) { more = 0.0; }
		if ( holds > 1e-4 ) {

			if ( asked < 0.0 || t > 1.35 * asked ) { lamp_ = lampAt( p ); asked = t; }
			// how much of it the lamp's light has come through: near by with all its lumps, farther off by the map
			if ( t > known ) {

				known = t + max( LIT, 1.5 * ( long + more ) );
				var q = p + frame.sun.xyz * 45.0;
				deep = 95.0 * thickAt( q, poolAt( q.xz ), t ).x;
				q = p + frame.sun.xyz * 150.0;
				deep += 180.0 * thickAt( q, poolAt( q.xz ), max( t, 4000.0 ) ).x;
				q = p + frame.sun.xyz * 450.0;
				deep += 430.0 * poolThere( poolAt( q.xz ), q.y );
				q = p + frame.sun.xyz * 1300.0;
				deep += 1100.0 * poolThere( poolAt( q.xz ), q.y );
				deep *= POOL * pools.size.w;

			}
			// ( light that is turned again and again goes farther in and forgets where it came from: Wrenninge 2013 )
			var sunny = 0.0;
			var part = 1.0;
			var takes = 1.0;
			for ( var o = 0; o < 3; o ++ ) {

				let lean = 0.8 * takes;
				sunny += part * exp( - deep * takes ) * mix( sends_( c, - 0.35 * takes ), sends_( c, lean ), 0.72 );
				part *= 0.55;
				takes *= 0.3;

			}
			let over = max( max( m.x - p.y, 0.0 ), m.z * max( m.y + BAND - p.y, 0.0 ) * step( abs( p.y - m.y ), BAND ) );
			let open = 0.5 + 0.5 * exp( - over / 160.0 );
			let adds = lamp_.sun * sunPast( p, 0u ) * sunny * mix( 0.34, 0.94, here.y ) / ( 4.0 * PI ) + lamp_.round * open * mix( 0.54, 1.0, here.y ) / PI;
			let part_ = exp( - holds );
			light += left * ( 1.0 - part_ ) * adds;
			off += left * ( 1.0 - part_ ) * t;
			all_ += left * ( 1.0 - part_ );
			left *= part_;

		}
		t += long + more;

	}
	// ( a look ends where a hundredth is left: that goes too, or what stands behind closed clouds would have to be lit for it )
	let rest = max( left - ENOUGH, 0.0 ) / ( 1.0 - ENOUGH );
	light *= ( 1.0 - rest ) / max( 1.0 - left, 1e-6 );
	left = rest;
	// what the air before it takes and adds
	let far = select( ends, off / max( all_, 1e-6 ), all_ > 1e-4 );
	if ( all_ > 1e-4 ) {

		let d = aloft( way );
		let air = airTo( d, far );
		// ( where the way ends at land that is the end of the look at the clouds too; else the sea's edge parts their picture )
		let q = straightAt( &frame, way );
		var clouds = cloudsAt( d, q, d.z < - 2.0 * sqrt( max( V.eye.z, 0.0 ) * BEND ) );
		if ( ends < POOLS_END && eye.y + way.y * ends > frame.lens.w + 3.0 ) { clouds = cloudsBefore( q ); }
		light = light * air.left + airUnder( d, far, ends, clouds ) * all_;

	}
	textureStore( into, at, vec4f( light, left ) );
	textureStore( into_far, at, vec4f( far / 1000.0, ends / 1000.0, 0, 0 ) );

}

@compute @workgroup_size( 8, 8 ) fn settle( @builtin( global_invocation_id ) at: vec3u ) {

	let n = vec2i( textureDimensions( into ) );
	if ( any( vec2i( at.xy ) >= n ) ) { return; }
	let uv = ( vec2f( at.xy ) + 0.5 ) / vec2f( n );
	// ( what lies between is what those round it have that end as far off as it does )
	let apart_ = vec2i( ( at.xy + inTurn() ) & vec2u( 1u ) );
	let own = all( apart_ == vec2i( 0 ) );
	var now = textureLoad( fresh, at.xy, 0 );
	var now_far = textureLoad( fresh_far, at.xy, 0 );
	if ( ! own ) { now_far.y = endsAt( shiftedAt( uv ) ) / 1000.0; }
	var low = vec4f( 1e9 );
	var high = vec4f( 0 );
	var mean = vec4f( 0 );
	var many = 0.0;
	var between = vec4f( 0 );
	var far = 0.0;
	var all_ = 0.0;
	// ( those that were looked along nearest to it, to each side: itself and the next two, or one and one )
	for ( var j = apart_.y - 2; j < 3; j += 2 ) { for ( var i = apart_.x - 2; i < 3; i += 2 ) {

		let k = vec2i( at.xy ) + vec2i( i, j );
		if ( any( k < vec2i( 0 ) ) || any( k >= n ) ) { continue; }
		let c = textureLoad( fresh, k, 0 );
		let c_far = textureLoad( fresh_far, k, 0 );
		low = min( low, c );
		high = max( high, c );
		mean += c;
		many += 1.0;
		let off = ( c_far.y - now_far.y ) / max( min( c_far.y, now_far.y ), 0.02 );
		let like = 1.0 / ( ( 0.0004 + off * off ) * f32( i * i + j * j + 1 ) );
		between += c * like;
		far += c_far.x * like;
		all_ += like;

	} }
	mean /= many;
	if ( ! own ) { now = between / all_; now_far.x = far / all_; }
	if ( frame.world.w > 0 ) {

		let p = frame.eye.xyz + wayStraight( uv ) * now_far.x * 1000.0;
		let q = frame.before * vec4f( p, 1 );
		let old = q.xy / q.w * vec2f( 0.5, -0.5 ) + 0.5;
		if ( q.w > 0 && all( old > vec2f( 0 ) ) && all( old < vec2f( 1 ) ) ) {

			let had = textureSampleLevel( last, smoothly, old, 0 );
			let had_far = textureSampleLevel( last_far, smoothly, old, 0 );
			// ( where something else stood in the way before, or stood no more, the old picture is worth nothing )
			let same = smoothstep( 0.35, 0.15, abs( had_far.y - now_far.y ) / max( min( had_far.y, now_far.y ), 0.02 ) );
			let wide = 0.35 * ( high - low ) + 0.02 * mean;
			let share = mix( 1.0, select( 0.03, 0.19, own ), same );
			now = mix( clamp( had, low - wide, high + wide ), now, share );
			now_far.x = mix( had_far.x, now_far.x, share );

		}

	}
	textureStore( into, at.xy, now );
	textureStore( into_far, at.xy, now_far );

}
