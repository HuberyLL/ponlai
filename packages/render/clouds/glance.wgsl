// glance.wgsl: the clouds as look.wgsl shows them, for a sky that is seen live: the looks go through the shapes at hand ( stock.wgsl ), with
// steps as long as there, and work out the light at a few places of their way through a cloud: between two of them it changes evenly.
//
// A graphics card does the same with many looks at a time, and those that have nothing to do wait for the others. So every turn of the
// loop asks for one place, on the way of the look or towards the lamp from a place of it. What is dear and seldom, the light of a place, rain and
// the wisps of ice, waits till a turn that all have in common; and there a look that has come to its end makes way for the next of the list.
//!use steps.wgsl
//!use shape.wgsl
//!use bricks.wgsl
//!use lamp.wgsl
//!use stock.wgsl
//!use rain.wgsl
//!use wants.wgsl
//!use before.wgsl
//!use strides.wgsl
//!use sight.wgsl

@group( 0 ) @binding( 58 ) var<storage, read_write> rays: array<atomic<u32>>;		// the first look that none has begun; how many there are beside one for each tile; then which: the tile, and in the two highest bits which of its looks
@group( 0 ) @binding( 59 ) var<storage, read_write> shots: array<vec4u>;
@group( 0 ) @binding( 23 ) var grams: texture_3d<f32>;
@group( 0 ) @binding( 74 ) var veil: texture_3d<f32>;								// the clouds' shade in the air before them ( before.wgsl )
@group( 0 ) @binding( 75 ) var gleam: texture_3d<f32>;
@group( 0 ) @binding( 65 ) var struck: texture_3d<f32>;								// as `glow`, the light of a stroke of lightning alone at its full strength
@group( 0 ) @binding( 66 ) var<storage, read_write> flashes: array<vec2u>;			// what the clouds make of that, for each look, and how much of it is known, half floats

override COVERED: bool = false;	// whether anything stands before the sky ( pick.wgsl )
override SHARE: f32 = 0.5;		// of all that a look can lose: after so much the light is worked out anew
override LONG: f32 = 8.0;		// cells of the nets: or after so far
override HOPS: u32 = 3u;		// looks towards the lamp through the shapes
override ICES: u32 = 3u;		// places of a look where it asks for wisps of ice: they are so thin that a few tell them
override THINLY: f32 = 0.06;		// a step through thin cloud is as much longer as it takes to lose so much there: what hides little is told by few places
override LONGER: f32 = 5.0;		// but no longer than so many usual ones
override TIRES: f32 = 0.02;		// a look's steps grow by so much of the first ones with each place that it has asked for: all wait for the last of them, which would go through a whole sky of thin cloud in hundreds
override ENOUGH: f32 = 0.03;		// where less than so much of a look is left the cloud on from there is taken to be as bright as its last place
override GATHER: u32 = 8u;		// what only few of the looks that go side by side need at a time waits for a turn that they have in common, one of so many
override COUNTS: bool = false;	// for a report: whether to count what the turns are for
override STRUCK: bool = false;	// whether there is one
override BAND: f32 = 0.3;		// between two shelves some looks ask the finer and some the coarser one, over so much of the way from one to the next: so no line shows where one ends

const NOWHERE = 1e9;			// m: how far off a place is that is not to come
const OVER = 1e8;				// and how far a look has gone that is at its end: past all places that are
const HIDDEN = 9.0;				// behind clouds so deep nothing of the lamp is left
const FACE = 0.9998;			// cosine: so near the lamp's middle its own face may shine through a cloud
const COMES = 0.02;				// g/m3 in a cell of the nets: so much is a cloud, and no mist
const LATE = 6.0;				// a brick that has stood so many times too long is as good as none
override AWAY: f32 = 3.0;		// and the picture of the whole sky, which looks in every second frame and at far more of them than the camera does, waits so many times as long before it asks
const DRIPS = vec2f( 300.0, 0.08 );	// m from one place in rain to the next, or as a share of the distance
const BEYOND = 0xffffffffu;		// what is said of a place where a shelf has no bricks any more
const NONE = 0xffffffffu;		// no brick ( those of a finer shelf lie before those of a coarser one in the table )
var<private> state_of: u32;		// what the table says of the brick that was asked last
var<private> bare_lo: vec3f;	// the box round the last place that has no cloud, if it has none
var<private> bare_hi: vec3f;
var<private> clear_: f32;		// how far a line may go on from there without meeting any
var<private> kind_of: u32;		// which air the cloud there rides on
var<private> own_shelf: f32;
var<private> coarse: f32;
var<private> slow: f32;			// by how much longer bricks stand in this frame than they should, and by how many shelves looks go for coarser ones ( asks.wgsl )
var<private> crowded: f32;
var<private> marks: u32;		// now and then a look leaves word that a brick is still seen
var<private> lacks: u32;
var<private> counted: vec4u;		// places asked for on the way, and towards the lamp; places in rain and ice; and turns spent waiting

// The tile of a look: those side by side are done together.
fn tile_of( n: u32, across: u32 ) -> vec2u {

	let i = n & 63u;
	let q = vec2u( ( i & 1u ) | ( ( i >> 1u ) & 2u ) | ( ( i >> 2u ) & 4u ), ( ( i >> 1u ) & 1u ) | ( ( i >> 2u ) & 2u ) | ( ( i >> 3u ) & 4u ) );
	let t = n >> 6u;
	return vec2u( t % across, t / across ) * 8u + q;

}

// Whether there is cloud at a place, or will be in a moment: the nets know it, for theirs are the clouds of a little later ( cells.wgsl ).
fn comes( w: vec3f ) -> bool {

	let k = net_of( w );
	return k < NETS && in_net( grams, k, w ).x - rain_at( k, w ) > COMES;

}

// How much cloud a cubic metre holds at a place, by one shelf. If its brick is missing, `missing` says which that is.
var<private> missing: u32;
fn by_shelf( kind: u32, shelf: u32, w: vec3f ) -> f32 {

	let s = S.shelves[ kind * SHELVES + shelf ];
	let q = ( w - s.lo ) / s.size;
	let b = floor( q );
	bare_lo = s.lo + b * s.size;
	bare_hi = bare_lo + s.size;
	state_of = BEYOND;
	if ( any( b.xy < vec2f( 0.0 ) ) || any( b.xy >= vec2f( f32( s.wide ) ) ) ) { return 0.0; }
	state_of = NOTHING;
	if ( b.z < 0.0 || b.z >= f32( s.rows ) ) { return 0.0; }
	let brick = s.corner + vec2i( b.xy );
	let p = vec2u( brick ) & vec2u( s.wide - 1u );
	let i = s.first + ( u32( b.z ) * s.wide + p.y ) * s.wide + p.x;
	let v = table[ i ];
	let state_ = v.x & STATE;
	let age = f32( S.frame - v.y ) / slow;
	let bare = state_ == NOTHING;
	let stays = S.stays[ kind ] * f32( 1u << shelf );
	if ( state_ == MISSING || ( v.x ^ tag_of( brick, s.wide ) ) >> 18u != 0u || age > LATE * stays * select( 1.0, PATIENT, bare ) ) {

		state_of = MISSING;
		if ( state_ >= 2u && homes[ state_ - 2u ].home == i + 1u ) { atomicStore( &homes[ state_ - 2u ].seen, S.frame ); }
		missing = i;
		return 0.0;

	}
	// weather comes over large cells as fast as over small ones; and what has no cloud waits for the nets to have some there, which some of the looks ask
	let due = age / ( ( 0.75 + 0.5 * rnd() ) * min( stays, S.stays.z ) * select( 1.0, AWAY, E.ahead.w > 0.0 ) );
	if ( due > 1.0 && ( ! bare || due > PATIENT || ( rnd() < 0.25 && comes( bare_lo + vec3f( rnd(), rnd(), rnd() ) * s.size ) ) ) ) { ask( OLD, OF_BRICKS, i ); }
	if ( state_ == NOTHING ) { return 0.0; }

	let slot = state_ - 2u;
	marks ++;
	if ( ( marks & 7u ) == 0u && atomicLoad( &homes[ slot ].seen ) != S.frame ) { atomicStore( &homes[ slot ].seen, S.frame ); }
	let g = ( q - b ) * FILLED;
	let part = min( vec3u( g * 0.25 ), vec3u( 3u ) );
	let n = part.x + 4u * part.y + 16u * part.z;
	if ( ( ( homes[ slot ].parts[ n >> 5u ] >> ( n & 31u ) ) & 1u ) == 0u ) {

		let side = 4.0 * s.size / FILLED;
		bare_lo += vec3f( part ) * side;
		bare_hi = min( bare_hi, bare_lo + side );
		return 0.0;

	}
	state_of = state_;
	return told( textureSampleLevel( stock, smooth_, ( vec3f( corner_of( slot ) ) + g + 0.5 ) / vec3f( S.slots * 16u ), 0.0 ).xy );

}

// The same by the shelf for a step so long, or by a coarser one while that is missing, or where that ends.
//
// Where none of them has it, only the coarsest is asked for, and before all others: when the eye comes out of a thick cloud all of the sky is missing at once,
// and of the finest there are more bricks in it than the stock holds. Of those a few hundred do, so that all of the picture is there in a round or two and
// then grows finer; or it would come piece by piece, and what stood there before would stay till then.
fn by_kind( kind: u32, w: vec3f, h: f32 ) -> f32 {

	let shelf = u32( clamp( floor( log2( h / FINEST ) + S.finer[ kind ] + own_shelf + crowded ), 0.0, f32( SHELVES ) - 1.0 ) );
	var finest = NONE;
	for ( var k = shelf; k < min( shelf + 3u, SHELVES ); k ++ ) {

		let v = by_shelf( kind, k, w );
		if ( state_of == BEYOND ) { continue; }
		if ( state_of == MISSING ) { finest = min( finest, missing ); continue; }
		if ( finest != NONE ) { ask( BRICKS, OF_BRICKS, finest ); }
		return v;

	}
	if ( finest != NONE ) { ask( NEEDED, OF_BRICKS, missing ); }
	lacks = 2u;
	state_of = MISSING;
	return 0.0;

}

// How much cloud a cubic metre holds at a place, whatever air it rides on; and how far a line may go on from there without any ( `clear_` ).
fn at_hand( w: vec3f, e: vec3f, h: f32 ) -> f32 {

	var v = by_kind( 0u, w, h );
	kind_of = 0u;
	clear_ = select( 0.0, leaves( w, e, bare_lo, bare_hi ), state_of == NOTHING );
	for ( var kind = 1u; kind < KINDS; kind ++ ) {

		let low = S.heights.x;
		let high = S.heights.y;
		if ( high <= low ) { continue; }
		if ( w.z < low ) {

			if ( e.z > 0.0 ) { clear_ = min( clear_, ( low - w.z ) / e.z + 0.1 ); }

		} else if ( w.z > high ) {

			if ( e.z < 0.0 ) { clear_ = min( clear_, ( high - w.z ) / e.z + 0.1 ); }

		} else {

			let u = by_kind( kind, w, h );
			clear_ = min( clear_, select( 0.0, leaves( w, e, bare_lo, bare_hi ), state_of == NOTHING ) );
			if ( u > v ) { v = u; kind_of = kind; }

		}

	}
	return v;

}

// The light inside a cloud, or a guess where none is known yet.
fn glow_there( w: vec3f ) -> vec3f {

	want_light( w );
	let v = glow_at( w );
	if ( v.w > 0.0 ) { return v.xyz; }
	lacks = max( lacks, 1u );
	return glow_guessed( w );

}

// The light of the air before a place, dimmed by the clouds' shade: `light` is what the clear air has. And what a stroke of lightning adds to it.
fn air_before( q: vec2f, r: f32, light: vec3f ) -> vec3f {

	let v = dimmed( veil, q / vec2f( E.size ), r, E.ahead.w > 0.0 );
	return v.keeps * light + v.grey;

}
fn gleam_before( q: vec2f, r: f32 ) -> vec3f {

	let n = vec3f( textureDimensions( gleam ) );
	let k = slice_at( r );
	return textureSampleLevel( gleam, smooth_, vec3f( column( q / vec2f( E.size ), n.xy, E.ahead.w > 0.0 ), ( max( k, 1.0 ) - 0.5 ) / n.z ), 0.0 ).xyz * min( k * k, 1.0 );

}

// How much coarser than its steps the shapes are that a look asks for. All round it is the finest where the camera looks, down to the horizon: the
// brightness of a picture goes by the sky there, and water shows it. The camera asks for the same shapes, so they hardly cost room.
const SIDEWAYS = vec2f( 0.75, 0.81 );	// the cosine of how far beside the camera's way, and the sine of how high; between the two some looks do the one, some the other
const UPWARD = vec2f( 0.52, 0.45 );
fn coarse_at( d: vec3f ) -> f32 {

	let by = rnd();
	let there = E.ahead.w > 0.0 && dot( d.xy, E.ahead.xy ) > mix( SIDEWAYS.x, SIDEWAYS.y, by ) * length( d.xy ) && d.z < mix( UPWARD.x, UPWARD.y, by );
	return select( E.coarse, 1.0, there );

}

const CLEAR = 0.01;		// a look of which clouds hide less tells of a stroke of lightning whatever is known of its light in them

// w: 1, or 0 where none is known yet: that is not the same as dark.
fn struck_there( w: vec3f ) -> vec4f {

	let k = net_of( w );
	if ( ! STRUCK || k == NETS ) { return vec4f( 0.0 ); }
	let v = in_nets( struck, broad_net( k ), w );
	return select( vec4f( 0.0 ), vec4f( v.xyz / max( v.w, 1e-6 ), 1.0 ), v.w > 1e-5 );

}
// The light of a stroke that comes from a place, where so much of the look is left when it gets there.
fn struck_from( q: vec2f, r: f32, left: vec3f, w: vec3f ) -> vec4f {

	let there = struck_there( w );
	return vec4f( gleam_before( q, r ) + left * there.xyz, 1.0 ) * there.w;

}

@compute @workgroup_size( 64 )
fn glance( @builtin( local_invocation_index ) i: u32 ) {

	var o = V.eye.xyz;
	let across = ( E.tiles.x + 7u ) / 8u;
	let plain = across * ( ( E.tiles.y + 7u ) / 8u ) * 64u;
	let more = min( atomicLoad( &rays[ 1 ] ), E.most );
	slow = max( bitcast<f32>( atomicLoad( &asked[ SLOW ] ) ), 1.0 );
	crowded = bitcast<f32>( atomicLoad( &asked[ CROWDED ] ) );
	marks = i;

	// the look
	var alive = false;
	var shot = 0u;
	var early = false;			// nobody sees it: it is ahead of the camera, so that what it asks for is there by the time that this comes into sight
	var d = vec3f( 0.0 );
	var turns = vec2f( 0.0 );
	var stop = 0.0;
	var last = GONE;
	var t = 0.0;
	var k = 0u;
	var left = 1.0;
	var light = vec3f( 0.0 );
	var far = vec2f( 0.0 );
	var mine = vec3f( 0.0 );	// how much it lost to each kind of cloud
	var bare = true;			// whether the last place had no cloud: then the way may be clear for a while
	// the next place in rain, and in the ice
	var q = vec2f( 0.0 );
	var u_ice = 0.0;			// where in each of its stretches there a look asks: from frame to frame a tile's go through all of a stretch evenly
	var a_wet = 0.0;
	var r_wet = 0.0;
	var end_wet = 0.0;
	var ices = 0u;
	var a_ice = 0.0;
	var b_ice = 0.0;
	var r_ice = 0.0;
	// the last place whose light was worked out, how far off it is, and what the look lost since then: how much, and that times how far from there; where it was in cloud last
	var lit = vec3f( 0.0 );
	var lit2 = vec4f( 0.0 );	// ( the same for the light of a stroke of lightning, as far as it is known )
	var flash = vec4f( 0.0 );
	var at = - 1.0;
	var gone = vec2f( 0.0 );
	var inside = 0.0;
	var wider = 1.0;			// how many usual steps the next one is long
	var places = 0.0;			// that it asked for
	// a place whose light is wanted: where, how far off, how much the look loses there; the way to the lamp and how far; the stride, where it began, and the cloud so far
	var stride = 0u;
	var w1 = vec3f( 0.0 );
	var r1 = 0.0;
	var lost1 = 0.0;
	var e1 = vec3f( 0.0 );
	var far1 = 0.0;
	var a1 = 0.0;
	var grams1 = 0.0;

	for ( var turn = 0u; turn < 100000u; turn ++ ) {

		if ( turn % GATHER == 0u ) {

			if ( stride > HOPS ) {

				// what of the lamp comes to the place is known now
				let own = glow_there( w1 ) + sunlight( w1.z ) * mix( turns.x, turns.y, icy( w1.z ) ) * exp( - ( V.thick * grams1 + deep_at( w1 + e1 * far1 ) ) * V.wide );
				let b = before( d, r1 );
				let l = air_before( q, r1, b.light ) + b.left * own;
				if ( at >= 0.0 ) { light += gone.x * lit + ( l - lit ) * gone.y / max( r1 - at, 1e-3 ); }
				lit = l;
				if ( STRUCK ) {

					let l2 = struck_from( q, r1, b.left, w1 );
					if ( at >= 0.0 ) { flash += gone.x * lit2 + ( l2 - lit2 ) * gone.y / max( r1 - at, 1e-3 ); }
					lit2 = l2;

				}
				at = r1;
				gone = vec2f( lost1, 0.0 );
				stride = 0u;

			}

			// what hangs in the air on the way there, before anything else
			while ( alive && stride == 0u && min( r_wet, r_ice ) <= t && left >= DIM ) {

				counted.z ++;
				let ice = r_ice <= r_wet;
				let r = select( r_wet, r_ice, ice );
				let p = risen( o + d * r );
				var lost = 0.0;
				if ( ice ) {

					let first_ = S.parts.x + S.parts.y;
					var there = 0.0;
					for ( var j = first_; j < first_ + S.parts.z; j ++ ) { there = max( there, laid( sheets[ j ], p, max( NEAREST, EVEN * r ) * coarse ) ); }
					lost = left * ( 1.0 - exp( - V.thick * there * ( b_ice - a_ice ) / f32( ICES ) ) );
					ices ++;
					r_ice = select( NOWHERE, a_ice + ( b_ice - a_ice ) * ( f32( ices ) + u_ice ) / f32( ICES ), ices < ICES );

				} else {

					let long = max( DRIPS.x, DRIPS.y * a_wet );
					if ( r < end_wet ) { lost = left * ( 1.0 - exp( - V.thick * rain_at( min( net_of( p ), NETS - 1u ), p ) * min( long, end_wet - a_wet ) ) ); }
					a_wet += long;
					r_wet = select( NOWHERE, a_wet + max( DRIPS.x, DRIPS.y * a_wet ) * rnd(), a_wet < end_wet );

				}
				if ( lost <= 1e-5 ) { continue; }
				let b = before( d, r );
				light += lost * ( air_before( q, r, b.light ) + b.left * ( glow_there( p ) + sunlight( p.z ) * mix( turns.x, turns.y, select( 0.0, icy( p.z ), ice ) ) * exp( - deep_at( p ) * V.wide ) ) );
				if ( STRUCK ) { flash += lost * struck_from( q, r, b.left, p ); }
				left -= lost;
				far += lost * vec2f( r, 1.0 );
				if ( ice ) { mine.z += lost; } else { mine.x += lost; }

			}

			if ( alive && stride == 0u && ( t >= stop || left < last ) ) {

				if ( at >= 0.0 ) { light += gone.x * lit; flash += gone.x * lit2; }
				// all of the air on the way, as far as it is seen: here the grey light in it; whoever shows the picture knows its own
				let air = dimmed( veil, q / vec2f( E.size ), stop, E.ahead.w > 0.0 );
				light += left * air.grey;
				if ( STRUCK && ! early ) {

					// ( the clouds of which it is not known are taken to be as the others )
					let hides = 1.0 - left;
					let say = select( min( flash.w / max( hides, 1e-6 ), 1.0 ), 1.0, hides < CLEAR );
					let all_ = select( vec3f( 0.0 ), flash.xyz * hides / max( flash.w, 1e-6 ), flash.w > 0.0 ) + left * gleam_before( q, stop );
					flashes[ shot ] = vec2u( pack2x16float( all_.xy ), pack2x16float( vec2f( all_.z, say ) ) );

				}
				let kind = select( select( 0u, 1u, mine.y > mine.x ), 2u, mine.z > max( mine.x, mine.y ) );
				if ( ! early ) { shots[ shot ] = packed( Shot( vec4f( light, select( left, 0.0, left < last ) ), air.keeps, 0.001 * far.x / max( far.y, 1e-6 ), far.y, kind, lacks, true ), E.frame, rnd() ); }
				alive = false;

			}

			if ( ! alive ) {

				var n = atomicAdd( &rays[ 0 ], 1u );
				var tile = tile_of( n, across );
				// ( past those that nobody sees )
				while ( COVERED && n < plain && all( tile < E.tiles ) && is_no_look( shots[ shot_at( tile, 0u ) ], E.frame ) ) { n = atomicAdd( &rays[ 0 ], 1u ); tile = tile_of( n, across ); }
				if ( n >= plain + more + E.comes ) { break; }
				early = n >= plain + more;
				var which = 0u;
				var place = 0u;
				if ( n < plain && all( tile < E.tiles ) ) { place = shots[ shot_at( tile, 0u ) ].x; }
				if ( n >= plain && ! early ) {

					let one = atomicLoad( &rays[ 2u + n - plain ] );
					which = one >> 30u;
					place = ( one >> 24u ) & 15u;
					tile = vec2u( ( one & 0xffffffu ) % E.tiles.x, ( one & 0xffffffu ) / E.tiles.x );

				}
				if ( early ) {

					let there = coming( n );
					if ( there.w == 0.0 ) { continue; }
					d = there.xyz;
					q = vec2f( 0.5 );
					shot = n;

				} else {

					if ( any( tile >= E.tiles ) ) { continue; }
					shot = shot_at( tile, which );
					q = spot( tile, which, place );
					if ( any( q >= vec2f( E.size ) ) ) { continue; }
					d = way_at( q );

				}
				state = hash3( vec3u( shot, E.frame, select( 911u, 912u, early ) ) ).x;
				// ( from anywhere on the way that the eye has before it )
				o = V.eye.xyz + select( vec3f( 0.0 ), way_on() * rnd(), early );
				own_shelf = BAND * ( rnd() - 0.5 );
				coarse = coarse_at( d );
				let c = dot( d, V.sun.xyz );
				let part = select( 0u, 4u, V.sun.w > 0.0 );
				turns = vec2f( phase( c, part ), phase( c, select( 2u, 5u, V.sun.w > 0.0 ) ) );
				stop = min( meets_sea( o, d ), REACH );
				// ( what stands there ends it: so the picture tells what clouds are before a mountain, and none behind it )
				if ( COVERED && ! early ) { let ends = bitcast<f32>( shots[ shot ].y ); if ( ends > 0.0 ) { stop = min( stop, ends ); } }
				last = select( GONE, DIM, c < FACE || V.sun.w > 0.0 );
				alive = true;
				t = 0.0;
				k = 0u;
				left = 1.0;
				light = vec3f( 0.0 );
				flash = vec4f( 0.0 );
				far = vec2f( 0.0 );
				mine = vec3f( 0.0 );
				bare = true;
				lacks = 0u;
				at = - 1.0;
				gone = vec2f( 0.0 );
				inside = 0.0;
				wider = 1.0;
				places = 0.0;
				stride = 0u;
				u_ice = fract( f32( hash3( vec3u( tile, 23u ) ).x >> 8u ) / 16777216.0 + f32( ( E.frame + 4u * which ) & 4095u ) * 0.61803399 );
				a_wet = 0.0;
				end_wet = select( 0.0, min( stop, rises_to( o, d, F.base + LEAVES ) ), F.many > 0u );
				r_wet = select( NOWHERE, DRIPS.x * rnd(), end_wet > 0.0 );
				ices = 0u;
				a_ice = min( stop, rises_to( o, d, S.heights.z ) );
				b_ice = min( stop, rises_to( o, d, S.heights.w ) );
				r_ice = select( NOWHERE, a_ice + ( b_ice - a_ice ) * u_ice / f32( ICES ), S.heights.w > S.heights.z && b_ice > a_ice && ICES > 0u );

			}

		}
		if ( ! alive || stride > HOPS ) { counted.w ++; continue; }

		// the next place
		var w = vec3f( 0.0 );
		var e = vec3f( 0.0 );
		var r = 0.0;
		var h = 0.0;
		var b1 = 0.0;
		if ( stride == 0u ) {

			if ( bare && t < stop ) {

				// on through empty air
				for ( var i = 0u; i < 4u; i ++ ) {

					let w0 = risen( o + d * t );
					k = net_from( k, w0 );
					if ( k == NETS ) { t = OVER; break; }
					let free = clear_for( k, w0, rising( w0, d ) );
					if ( free <= 0.0 ) { bare = false; break; }
					t += free;
					if ( t >= stop ) { break; }

				}

			}
			if ( t >= stop || left < last ) { t = OVER; continue; }
			if ( bare || ( min( r_wet, r_ice ) <= t && left >= DIM ) ) { continue; }
			h = max( NEAREST, EVEN * t );
			r = t + h * E.fine * max( wider, 1.0 + TIRES * places ) * rnd();
			w = risen( o + d * r );
			e = rising( w, d );

		} else {

			b1 = far1 * f32( stride * stride ) / f32( HOPS * HOPS );
			w = w1 + e1 * mix( a1, b1, rnd() );
			e = e1;
			h = max( NEAREST, EVEN * r1 );

		}

		if ( stride == 0u ) { counted.x ++; } else { counted.y ++; }
		let there = at_hand( w, e, h * coarse );
		h *= E.fine * select( max( wider, 1.0 + TIRES * places ), 1.0, stride > 0u );

		if ( stride > 0u ) {

			grams1 += ( b1 - a1 ) * there;
			a1 = b1;
			stride ++;
			continue;

		}
		t += h;
		places += 1.0;
		if ( there <= 0.0 ) {

			bare = true;
			wider = 1.0;
			t = max( t, r + clear_ );
			continue;

		}
		let lost = left * ( 1.0 - exp( - V.thick * there * h ) );
		if ( THINLY > 0.0 ) { wider = clamp( THINLY / max( left, 0.1 ) * h / ( max( NEAREST, EVEN * t ) * E.fine ) / max( V.thick * there * h, 1e-6 ), 1.0, LONGER ); }
		mine[ kind_of ] += lost;
		if ( left < DIM ) { left -= lost; continue; }
		if ( at >= 0.0 && r - inside > 4.0 * h ) {

			// out of one cloud and into the next
			light += gone.x * lit;
			flash += gone.x * lit2;
			at = - 1.0;

		}
		inside = r;
		far += lost * vec2f( r, 1.0 );
		left -= lost;
		if ( at >= 0.0 && gone.x <= SHARE * ( left + lost + gone.x ) && r - at <= LONG * N[ k ].cell * ( 1.0 + TIRES * places ) ) {

			gone += lost * vec2f( 1.0, r - at );
			if ( left < ENOUGH ) { gone += left * vec2f( 1.0, r - at ); far += left * vec2f( r, 1.0 ); left = 0.0; }
			continue;

		}

		// the light is worked out anew here: first how much cloud there is on the way to the lamp
		w1 = w;
		r1 = r;
		lost1 = lost;
		e1 = rising( w, lamp() );
		a1 = 0.0;
		grams1 = 0.0;
		far1 = WALK / max( max( abs( e1.x ), abs( e1.y ) ) / N[ k ].cell, abs( e1.z ) / N[ k ].tall );
		stride = select( HOPS + 1u, 1u, deep_at( w1 + e1 * far1 ) * V.wide < HIDDEN );

	}
	if ( COUNTS ) { for ( var j = 0u; j < 4u; j ++ ) { atomicAdd( &asked[ COUNTED + j ], counted[ j ] ); } }

}
