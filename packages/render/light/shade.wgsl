// needs: common.wgsl, volume.wgsl, levels.wgsl, floor.wgsl, mist.wgsl, walk.wgsl, sun.wgsl or sunkept.wgsl, sky.wgsl, gloss.wgsl, probes.wgsl, still.wgsl, thing.wgsl, lent.wgsl
// The light of one picture: what each pixel's thing receives on its front and on its back from the sun
// or the moon, from the sky and from everything round it (fires and lamps: lamplit.wgsl; what is seen of the
// sky and of what glows: unlit.wgsl).
//
// How the small things close by stand before the sky is asked leaf by leaf, of 64 directions, and each pixel asks eight
// of them (glances.wgsl). So it is worked out twice what a pixel sends to the eye: as if nothing stood close by, and as if
// all of the sky were hidden by what does. Both are smooth and cost little. How much of the way it is from the one to
// the other is told by the directions, each counted by how much its light would do for this very pixel, and that
// the pixels round it find out together (skylent.wgsl).

@group( 0 ) @binding( 7 ) var lent: texture_2d<u32>;                 // whether each pixel sees the sky, in one direction in eight (lent.wgsl)
@group( 0 ) @binding( 9 ) var<storage, read_write> sum: array<vec4f>;
@group( 0 ) @binding( 10 ) var told: texture_storage_2d<rgba16float, write>;       // what the open sky adds to what a pixel sends
@group( 0 ) @binding( 11 ) var shares: texture_storage_2d<r32uint, write>;         // how much of that its directions find (lent.wgsl `sharesAs`)

/** The narrowest reflection the sky's directions can tell of; and one so narrow that a single ray of it in each frame
 * shows more. Water makes such reflections. */
const NARROWEST = 0.3;
const KEEN = 0.05;
/** So much of what changes over once and over twice round the sphere is left in the mean over such a reflection. */
const ONCE = 0.88;
const TWICE = 0.69;

/** What the probes know, as it falls on a thing's front, on its back and into its reflection. `past`: what lies behind the things that are asked leaf by
 * leaf; `things`: what those send, and how much of the view they take; `under`: what comes from below, but for the ground's own light, in the same way. */
struct Fields {
	past: array<vec3f, 3>,
	things: array<vec4f, 3>,
	under: array<vec4f, 3>,
	mist: vec4f,
	at: vec3f,                   // where they are asked
	bright: array<f32, 9>,       // how bright `past` is, and how much of the view `things` take, by the nine terms of the upper half (`toldOf`)
	hidden: array<f32, 9>,
}

/** What a level's probes tell of a place by the first of the nine terms, and where the others are read. */
struct Firsts { q: vec3f, over: f32, sky: vec3f, things: vec4f, below: vec4f }

/** One of the other eight, as a part of the first (probes.wgsl). */
fn leanAt( q: vec3f, level: u32, part: u32, k: u32 ) -> vec4f { return textureSampleLevel( leans, blend, ( q + vec3f( roomOf( level, part, k - 1 ) ) ) / vec3f( textureDimensions( leans ) ), 0 ); }

/** Adds one of the nine terms of the upper half of the sphere (volume.wgsl `onHalf`). `does`: what it does for the front, for the back and for the reflection, above and below. */
fn adds( out: ptr<function, Fields>, f: ptr<function, Firsts>, level: u32, tree: bool, k: u32, does: vec4f ) {

	var past = ( *f ).sky;
	var things = ( *f ).things;
	var under = ( *f ).below;
	if ( k > 3 ) {

		let bright = leanAt( ( *f ).q, level, select( TWICE_, TWICE_TREE, tree ), k ) * ( *f ).over;
		past *= bright.x;
		things *= select( bright.yyyz, bright.xxxy, tree );
		under *= vec4f( vec3f( select( 0, bright.z, tree ) ), bright.w );

	} else if ( k > 0 ) {

		// (a tree's leaf asks the sky itself: `around`)
		if ( ! tree ) { past *= leanAt( ( *f ).q, level, SKY, k ).rgb * ( *f ).over; }
		things *= leanAt( ( *f ).q, level, select( LOW, HIGH_, tree ), k ) * ( *f ).over;
		under *= leanAt( ( *f ).q, level, BELOW, k ) * ( *f ).over;

	}
	( *out ).past[ 0 ] += past * does.x;
	( *out ).past[ 1 ] += past * does.y;
	( *out ).past[ 2 ] += past * does.z;
	( *out ).things[ 0 ] += things * does.x;
	( *out ).things[ 1 ] += things * does.y;
	( *out ).things[ 2 ] += things * does.z;
	( *out ).under[ 0 ] += under * does.y;
	( *out ).under[ 1 ] += under * does.x;
	( *out ).under[ 2 ] += under * does.w;
	( *out ).bright[ k ] += brightness( past );
	( *out ).hidden[ k ] += things.w;

}

/** A sum of those terms, toward a direction. */
fn toldOf( t: ptr<function, array<f32, 9>>, d: vec3f ) -> f32 {

	let zz = 3 * d.z * d.z - 1;
	let aside = d.x * d.x - d.y * d.y;
	return HALF * ( ( *t )[ 0 ] + 3 * ( ( *t )[ 1 ] * ( 2 * d.y - 1 ) + ( *t )[ 2 ] * d.z + ( *t )[ 3 ] * d.x )
		+ 18.949 * ( ( *t )[ 4 ] * d.x + ( *t )[ 5 ] * d.z ) * ( d.y - 0.375 )
		+ ( *t )[ 6 ] * ( 5 * ( 6 * ( ( 2 - zz - 3 * aside ) / 6 - d.y ) + 1 ) ) + ( *t )[ 7 ] * 7.5 * d.x * d.z + ( *t )[ 8 ] * 1.875 * ( aside - zz ) );

}

/** The probes at a place. Toward the edge of a level more and more pixels ask the next one instead, by `chance`: each asks one alone, and its neighbours and the pictures after this blend them. `n`: how the surface faces; `above`, `below`: where its reflection goes, up and down, and
 * `left` how much of what changes over once and over twice round the sphere it leaves; `off`: the way out, for a place on a face; `walled`: that face is a wall of the ground's.
 * (Each term's share is worked out where it is needed and nothing is kept in tables: a step that holds many numbers at once is given to few pixels at a time.) */
fn fieldsAt( p: vec3f, off: vec3f, walled: bool, tree: bool, n: vec3f, above: vec3f, below: vec3f, left: vec2f, chance: f32 ) -> Fields {

	var out: Fields;
	let first = min( levelOf( p ), widest() );
	let level = select( first + 1, first, first == widest() || inside( first, p ) / 8 > chance );
	let cell = volume.levels[ level ].w;
	var at = p + off * cell;
	// (in a fold of a wall, or where rock hangs before it, what lies before the wall begins some steps further out)
	for ( var k = 0; k < 3 && walled && ( floorAt( at ) > at.y || freeAt( level, at ) < 0.1 ); k ++ ) { at += off * cell; }
	// (not from under the ground: the probes there know nothing)
	at.y = max( at.y, floorAt( at ) + cell );
	out.at = at;
	var f: Firsts;
	f.over = 1 / max( freeAt( level, at ), 0.02 );
	let w = f.over;
	if ( tree && mist.thick > 0 ) { out.mist = vec4f( firstAt( level, ALL, at ).rgb * 0.282095, firstAt( level, WHOLE, at ).w ) * w; }
	f.q = among( level, at );
	if ( ! tree ) { f.sky = firstAt( level, SKY, at ).rgb * w; }
	f.things = firstAt( level, select( LOW, HIGH_, tree ), at ) * w;
	f.below = firstAt( level, BELOW, at ) * w;

	// what the upper half of the sphere gives a card for each of the terms (`fromAbove`), its front and its back, and what a single direction has of them
	let y = vec2f( n.y, - n.y );
	let up = vec2f( above.y, below.y );
	let one = vec4f( 1.570796 * ( 1 + y ), 1, 1 );
	let rise = vec4f( 0.66777 + y * ( 1.0472 + y * ( 0.31658 + 0.06078 * y * y ) ), up * left.x );
	adds( &out, &f, level, tree, 0, HALF * one );
	adds( &out, &f, level, tree, 1, HALF * 3 * ( 2 * rise - one ) );
	let slant = vec2f( 1, - 1 ) * ( 1.0472 + y * ( 0.70455 + y * y * ( 0.37423 * y * y - 0.13436 ) ) );
	let cross_ = vec2f( 1, - 1 ) * 0.392699 * ( 1 + y );
	let z = vec4f( slant * n.z, vec2f( above.z, below.z ) * left.x );
	adds( &out, &f, level, tree, 2, HALF * 3 * z );
	adds( &out, &f, level, tree, 5, HALF * 18.949 * ( vec4f( cross_ * n.z, up * vec2f( above.z, below.z ) * left.y ) - 0.375 * z ) );
	let x = vec4f( slant * n.x, vec2f( above.x, below.x ) * left.x );
	adds( &out, &f, level, tree, 3, HALF * 3 * x );
	adds( &out, &f, level, tree, 4, HALF * 18.949 * ( vec4f( cross_ * n.x, up * vec2f( above.x, below.x ) * left.y ) - 0.375 * x ) );
	adds( &out, &f, level, tree, 7, HALF * 7.5 * vec4f( vec2f( 0.392699 * n.x * n.z ), vec2f( above.x * above.z, below.x * below.z ) * left.y ) );
	let level_ = 0.19635 - 0.392699 * y - 0.589049 * y * y;
	let turn = 0.392699 * ( n.x * n.x - n.z * n.z );
	let zz = vec4f( level_ - 1.5 * turn, ( 3 * vec2f( above.z * above.z, below.z * below.z ) - 1 ) * left.y );
	let aside = vec4f( level_ + 0.5 * turn, vec2f( above.x * above.x - up.x * up.x, below.x * below.x - up.y * up.y ) * left.y );
	adds( &out, &f, level, tree, 6, HALF * 5 * ( 6 * ( ( 2 * one - zz - 3 * aside ) / 6 - rise ) + one ) );
	adds( &out, &f, level, tree, 8, HALF * 1.875 * ( aside - zz ) );
	return out;

}

/** The ground under a place, as the plane it is there. */
struct Under { over: f32, faces: vec3f }

fn underAt( p: vec3f ) -> Under {

	let over = max( p.y - floorAt( p ), 0 );
	return Under( over, floorNormal( p, clamp( over, 0.2, 8 ) ) );

}

/** How much the map of the ground's heights can tell a place of the ground that lies before it. A wall of the ground is one step in
 * that map: a place on it, or in one of its folds, would find the step itself and nothing of what lies at its foot. `faces`: the way the surface there lies. */
fn toldAt( p: vec3f, faces: vec3f, kind: u32 ) -> f32 {

	let level = min( floorNormal( p, 0.08 ).y, select( 1.0, faces.y, ( kind & GROUND ) > 0 ) );
	return smoothstep( 0.35, 0.55, level ) * ( 1 - smoothstep( 0.02, 0.08, floorAt( p ) - p.y ) );

}

/** What the ground sends to a place from where a direction meets it that goes down: a mean over so many
 * radians. */
fn groundFrom( p: vec3f, u: Under, d: vec3f, blur: f32 ) -> vec3f {

	let t = u.over * u.faces.y / max( - dot( d, u.faces ), 0.02 );
	let q = p.xz + d.xz * t;
	let wide = blur * t;
	var level = 0u;
	for ( ; level < widest(); level ++ ) {

		let own = volume.levels[ level ];
		let at = ( q - own.xz ) / own.w;
		if ( own.w >= wide && all( at > volume.begins[ level ].xz + 1 ) && all( at < volume.ends[ level ].xz - 1 ) ) { break; }

	}
	let own = volume.levels[ level ];
	let blended = select( 0, u32( clamp( ceil( log2( wide / own.w ) ), 0, f32( FLOORS - LEVELS ) ) ), level == widest() );
	// (it is kept by its place in the world: levels.wgsl)
	let wide_ = vec2f( CELLS.xz );
	return textureSampleLevel( floorGlow, blend, ( clamp( ( q - own.xz ) / own.w, vec2f( 0.5 ), wide_ - 0.5 ) + vec2f( volume.turns[ level ].xz ) ) / wide_, select( level, LEVELS - 1 + blended, blended > 0 ), 0 ).rgb;

}

/** The same as far as the map tells what lies before a place (`tells`), and for the rest as it is seen from `at`, where the probes are asked. */
fn groundSeen( p: vec3f, here: Under, at: vec3f, there: Under, tells: f32, d: vec3f, blur: f32 ) -> vec3f {

	var light = vec3f( 0 );
	if ( tells > 0 ) { light += groundFrom( p, here, d, blur ) * tells; }
	if ( tells < 1 ) { light += groundFrom( at, there, d, blur ) * ( 1 - tells ); }
	return light;

}

/** The ground is asked in so few directions, evenly spread, one steep and three aslant, and each stands for so many radians round it.
 * From one pixel to the next they turn by a quarter of the way to where the next of them is, so that four pixels ask four times as many. */
const DOWNS = 4u;
const DOWN_WIDE = 0.5;

/** The j-th of them, turned round to look up; `turned`: 0 to 1. */
fn downward( j: u32, turned: f32 ) -> vec3f {

	let steep = j == 0;
	let a = 2 * PI * select( ( f32( j ) + turned ) / f32( DOWNS - 1 ), turned, steep );
	return vec3f( select( 0.927, 0.4841, steep ) * vec2f( cos( a ), sin( a ) ), select( 0.375, 0.875, steep ) ).xzy;

}

/** The cosine, no less than 0, as a mean over what such a direction stands for. */
fn onto( c: f32 ) -> f32 { return select( 0.5 * pow( max( c + DOWN_WIDE, 0 ), 2 ) / ( 2 * DOWN_WIDE ) , c, c > DOWN_WIDE ); }

/** What a thing gets from everywhere: `round`: whatever stands close by; `shut`: from the things close by, were all of the sky behind them;
 * `open`: from what lies behind them, were none there. `found`, `all`: how much of that light the pixel's own directions find, and how much they would. */
struct Round { round: Lit, shut: Lit, open: Lit, found: f32, all: f32 }

/** The sky and the light of other things. `d`: the way its reflection goes.
 *
 * Upward, each direction is asked of the sky's maps, by the pixels in turns (lent.wgsl). A tree's leaf or twig sees the sky or another part
 * of the tree. Anything else, its trunk too, sees past the low things what the probes know of the crowns
 * and the sky behind them: crowns are far from it, and a few hard directions through them would print
 * their leaves on it.
 * Where something low is in the way it sends what the probes know of the low things there.
 *
 * Downward the probes know what the things send, and how much of the ground those leave. The ground's own light is asked of its map,
 * as it is seen from the place itself: under a stone that is the shade right there, and not the lit ground beside it where the
 * probes stand. A wall is seen from outside, from where the probes are asked.
 *
 * A reflection is as blurred here as the directions are wide, and has the strength the gloss has; of a very narrow one only what
 * is close by is told here (`glimpsed`). */
fn around( pixel: vec2u, t: Thing, d: vec3f, keen: bool ) -> Round {

	let p = t.rest.place;
	let n = t.normal;
	let shine = t.shine;
	let tree = isTree( t.kind );
	let share = shareOf( pixel, choice.turn );
	let bits = textureLoad( lent, pixel, 0 ).x;
	var out: Round;

	let above = normalize( vec3f( d.x, max( d.y, 0.05 ), d.z ) );
	let below = normalize( vec3f( - d.x, max( - d.y, 0.05 ), - d.z ) );
	let tells = toldAt( p, t.rest.faces, t.kind );
	var fields = fieldsAt( p, select( t.rest.faces, vec3f( 0 ), ( t.kind & LEAF ) > 0 ), tells < 0.5, tree, n, above, below, select( vec2f( ONCE, TWICE ), vec2f( 1 ), keen ),
		fract( evenIn( pixel, 0.5 ) + f32( choice.turn ) * 0.618034 ) );

	// how much of the reflection goes up; a very narrow one goes one way or the other
	let rises = select( smoothstep( - 0.5, 0.5, d.y ), 0, keen );
	let into = vec3f( 1.570796 * ( 1 + n.y ), 1.570796 * ( 1 - n.y ), 1 );

	// from below: how much of what lies there is bare ground, for each of those that anything comes of, and what that sends
	let bare = vec3f( bareIn( fields.under[ 0 ], into.y ), select( 0, bareIn( fields.under[ 1 ], into.x ), any( t.through > vec3f( 0 ) ) ), select( 0, bareIn( fields.under[ 2 ], 1 ), shine.sent > 0 && ! keen ) );
	var ground = array<vec3f, 3>();
	if ( any( bare > vec3f( 0 ) ) ) {

		let here = underAt( p );
		var there: Under;
		if ( tells < 1 ) { there = underAt( fields.at ); }
		let turned = f32( ( ( pixel.x & 1 ) * 2 + ( pixel.y & 1 ) * 3 + choice.turn ) & 3 ) / 4;
		for ( var j = 0u; j < DOWNS; j ++ ) {

			let look = downward( j, turned );
			let c = dot( n, look );
			let much = vec2f( onto( - c ), onto( c ) ) * ( 2 * PI / f32( DOWNS ) );
			if ( all( much * bare.xy == vec2f( 0 ) ) ) { continue; }
			let light = groundSeen( p, here, fields.at, there, tells, - look, DOWN_WIDE );
			ground[ 0 ] += light * much.x;
			ground[ 1 ] += light * much.y;

		}
		if ( bare.z > 0 ) { ground[ 2 ] = groundSeen( p, here, fields.at, there, tells, - below, NARROWEST ); }

	}
	out.round = Lit( max( fields.under[ 0 ].rgb, vec3f( 0 ) ) + bare.x * ground[ 0 ], max( fields.under[ 1 ].rgb, vec3f( 0 ) ) + bare.y * ground[ 1 ], ( max( fields.under[ 2 ].rgb, vec3f( 0 ) ) + bare.z * ground[ 2 ] ) * ( shine.sent * ( 1 - rises ) ) );
	if ( keen ) { out.round.gloss = vec3f( 0 ); }

	// from what is close by, and from behind it
	out.shut = Lit( hiding( fields.things[ 0 ], into.x ), hiding( fields.things[ 1 ], into.y ), hiding( fields.things[ 2 ], 1 ) * ( shine.sent * rises ) );
	if ( tree ) {

		if ( mist.thick == 0 ) {

			out.open.front = skyOn( n );
			if ( any( t.through > vec3f( 0 ) ) ) { out.open.back = skyOn( - n ); }

		} else {

			// (through the mist before it, direction by direction)
			var sunk = vec2f( 0 );
			for ( var i = 0u; i < skies.directions; i ++ ) {

				let toward = wides[ i ].toward.xyz;
				let clear = leftAfter( wayFrom( p, toward ) );
				let c = dot( n, toward );
				let light = wides[ i ].light.rgb * clear;
				out.open.front += light * max( c, 0 );
				out.open.back += light * max( - c, 0 );
				sunk += ( 1 - clear ) * vec2f( max( c, 0 ), max( - c, 0 ) );

			}
			sunk *= 2 * PI / f32( skies.directions );
			out.round.front += mistSending( fields.mist.rgb, fields.mist.w, normalize( n + vec3f( 0, 1.001, 0 ) ) ) * sunk.x;
			out.round.back += mistSending( fields.mist.rgb, fields.mist.w, normalize( vec3f( 0, 1.001, 0 ) - n ) ) * sunk.y;

		}
		if ( rises > 0 && shine.sent > 0 ) {

			let clear = leftAfter( wayFrom( p, above ) );
			out.open.gloss = skyToward( above, 2 * max( shine.alpha, NARROWEST ) ) * ( clear * shine.sent * rises );
			out.round.gloss += mistSending( fields.mist.rgb, fields.mist.w, above ) * ( ( 1 - clear ) * shine.sent * rises );

		}

	} else { out.open = Lit( max( fields.past[ 0 ], vec3f( 0 ) ), max( fields.past[ 1 ], vec3f( 0 ) ), max( fields.past[ 2 ], vec3f( 0 ) ) * ( shine.sent * rises ) ); }

	// what the pixel's own directions find of it. A direction counts by how much its light does for what the eye gets
	let worth = vec3f( brightness( t.front ) * ( 1 - shine.taken ) / PI, brightness( t.through ) / PI, brightness( t.waxy ) );
	for ( var j = 0u; j < 8; j ++ ) {

		let i = askedBy( share, j );
		let toward = wides[ i ].toward.xyz;
		let v = ( bits >> ( j * 4 ) ) & 15;
		// (far off, where no map holds the low things, the probes tell how much they hide)
		let open = select( f32( v ) / 14, 1 - clamp( toldOf( &fields.hidden, toward ), 0, 1 ), v == 15 );
		let light = select( max( toldOf( &fields.bright, toward ), 0 ) * ( 2 * PI / f32( skies.directions ) ), brightness( wides[ i ].light.rgb ) * leftAfter( wayFrom( p, toward ) ), tree );
		let c = dot( n, toward );
		var much = worth.x * max( c, 0 ) + worth.y * max( - c, 0 );
		if ( keen ) { much += worth.z * glimpseShare( dot( d, toward ), shine ); }
		else if ( shine.sent > 0 ) { much += worth.z * glossToward( shine, toward, max( shine.alpha, NARROWEST ) ) * shine.more; }
		out.all += much * light;
		out.found += much * light * open;

	}
	return out;

}

/** How much of what lies below is the ground itself, with nothing before it; `into`: as for `hiding`. */
fn bareIn( under: vec4f, into: f32 ) -> f32 { return clamp( 1 - under.w / max( into, 1e-3 ), 0, 1 ); }

/** What things that take a part of the view (w) send to one who sees nothing else; `into`: how much light one gets of what is 1 all over. */
fn hiding( things: vec4f, into: f32 ) -> vec3f { return max( things.rgb, vec3f( 0 ) ) * ( into / max( things.w, 0.2 * max( into, 1e-3 ) ) ); }

/** How much a direction tells of what a very narrow reflection sees close by; `c`: the cosine between them. The nearest ones tell it. */
fn glimpseShare( c: f32, shine: Gloss ) -> f32 { return exp( 40 * ( c - 1 ) ) * shine.taken * ( 40 / ( 2 * PI ) ); }

/** What a smooth surface shows: one ray through the cells, as wide as the reflection is blurred, and the sky behind. */
fn mirrored( p: vec3f, g: vec3f, shine: Gloss ) -> vec3f {

	let d = reflect( - shine.v, shine.n );
	let level = min( levelOf( p ), widest() );
	let met = walk( p + g * volume.levels[ level ].w, d, level, max( 2 * shine.alpha, 0.02 ) );
	return met.all.rgb + select( vec3f( 0 ), skyToward( d, 2 * shine.alpha ), skies.directions > 0 ) * ( met.clear * ( 1 - met.all.w ) );

}

/** What a wet or polished surface shows: in each frame one ray, `d`, from one of its tiny mirrors, which faces `h`. The cells
 * tell what it meets, and what of the small things close by is in its way is known leaf by leaf (`around`, of which this tells the gloss). */
fn glimpsed( p: vec3f, g: vec3f, tree: bool, h: vec3f, d: vec3f, shine: Gloss, round: ptr<function, Round> ) {

	let level = min( levelOf( p ), widest() );
	let met = walk( p + g * volume.levels[ level ].w, d, level, max( 2 * shine.alpha, 0.02 ) );
	let much = mirrors( shine.eta, max( dot( shine.v, h ), 0 ) ) * leaves( shine.alpha, max( dot( shine.n, d ), 0.01 ) ) * shine.more;
	if ( d.y > 0 && skies.directions > 0 ) {

		let high = select( met.high, vec4f( 0 ), tree );
		( *round ).open.gloss = ( met.mist + high.rgb + skyToward( d, 2 * shine.alpha ) * ( met.clear * ( 1 - high.w ) ) ) * much;
		( *round ).shut.gloss *= much;

	} else {

		( *round ).round.gloss = met.all.rgb * much;
		( *round ).open.gloss = vec3f( 0 );
		( *round ).shut.gloss = vec3f( 0 );

	}

}

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( depth );
	if ( any( id.xy >= size ) ) { return; }
	let index = id.y * size.x + id.x;
	var out = vec4f( 0 );
	var more = vec3f( 0 );
	var share = 0u;
	let t = thingAt( id.xy );
	if ( t.there ) {

		var lit: Lit;
		let own = surface( t.rest.faces, t.kind );
		beamsFor( id.xy );
		// (neighbours ask different parts of a great moon, and each pixel others in the next frame)
		for ( var i = ( id.x + id.y * 2 + choice.turn ) % BEAM_TURNS; i < beamParts(); i += BEAM_TURNS ) {

			let toward = beamToward( i );
			let c = dot( t.normal, toward );
			if ( ( t.kind & BODY ) > 0 ) {

				lit.gloss += bodySends( t, toward, beamLight( i, t.rest.place, own, t.by ) * t.beam * f32( BEAM_TURNS ), beamWide(), false );
				continue;

			}
			if ( c <= 0 && ! any( t.through > vec3f( 0 ) ) ) { continue; }
			let light = beamLight( i, t.rest.place, own, t.by ) * t.beam * f32( BEAM_TURNS );
			lit.front += light * max( c, 0 );
			lit.back += light * max( - c, 0 );
			if ( t.shine.sent > 0 ) { lit.gloss += light * ( glossToward( t.shine, toward, max( t.shine.alpha, beamWide() ) ) * t.shine.more ); }

		}
		if ( ( t.kind & METAL ) > 0 && t.shine.sent > 0 ) { lit.gloss += mirrored( t.place, t.flat_, t.shine ); }
		else {

			let keen = t.shine.sent > 0 && t.shine.alpha < KEEN;
			var h = t.normal;
			if ( keen ) { h = tinyMirror( t.shine, chances( vec3u( id.xy, 21 ), choice.turn ).xy ); }
			var d = reflect( - t.shine.v, h );
			// (its relief is drawn, not there: a ray that would run into the thing itself runs along it)
			if ( keen ) { d = normalize( d + t.flat_ * max( 0.03 - dot( d, t.flat_ ), 0 ) ); }
			if ( skies.directions > 0 ) {

				var round = around( id.xy, t, d, keen );
				if ( keen ) { glimpsed( t.place, t.flat_, isTree( t.kind ), h, d, t.shine, &round ); }
				let shut = sent( t, round.shut ) * t.round;
				more = sent( t, round.open ) * t.round - shut;
				lit = Lit( lit.front + round.round.front * t.round, lit.back + round.round.back * t.round, lit.gloss + round.round.gloss * t.round );
				out = vec4f( shut, 0 );
				share = sharesAs( vec2f( round.found, round.all ) / max( brightness( max( more + shut, vec3f( 0 ) ) ), 1e-9 ), isTree( t.kind ) );

			}

		}
		out = vec4f( out.rgb + sent( t, lit ), 1 );

	}
	let left = leftOnTheWay( id.xy );
	out = vec4f( out.rgb * left, out.w );
	textureStore( told, id.xy, vec4f( more * left, 0 ) );
	textureStore( shares, id.xy, vec4u( share, 0, 0, 0 ) );
	sum[ index ] = select( sum[ index ], vec4f( 0 ), choice.first == 1 ) + out;

}
