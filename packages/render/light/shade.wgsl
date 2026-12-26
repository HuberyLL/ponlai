// needs: common.wgsl, volume.wgsl, levels.wgsl, floor.wgsl, mist.wgsl, walk.wgsl, sun.wgsl, sky.wgsl, gloss.wgsl, probes.wgsl, still.wgsl, thing.wgsl
// The light of one picture: what each pixel's thing receives on its front and on its back from the sun
// or the moon, from the sky and from everything round it (fires and lamps: lamplit.wgsl; what is seen of the
// sky and of what glows: unlit.wgsl).

@group( 0 ) @binding( 7 ) var nearMaps: texture_depth_2d_array;      // the sky's directions, low things alone
@group( 0 ) @binding( 8 ) var<storage, read> nears: array<Map>;
@group( 0 ) @binding( 9 ) var<storage, read_write> sum: array<vec4f>;

/** What one of the sky's directions sees past the low things over a place, 0 to 1; below 0 where no map reaches. */
fn pastLow( i: u32, p: vec3f, g: vec4f ) -> f32 {

	for ( var l = 0u; l < choice.nearLevels; l ++ ) {

		let k = l * skies.directions + i;
		let at = mapped( nears[ k ], p );
		if ( holds( at ) ) { return seen( nearMaps, taps, nears[ k ], k, at, g ); }

	}
	return - 1;

}

/** The narrowest reflection the sky's directions can draw; and one so narrow that it is not drawn with them any
 * more: a single ray of it in each frame shows more. Water makes such reflections. */
const NARROWEST = 0.3;
const KEEN = 0.05;

/** `at`: where the probes stand that tell it. */
struct Fields { sky: array<vec4f, 9>, low: array<vec4f, 9>, high: array<vec4f, 9>, below: array<vec4f, 9>, mist: vec4f, at: vec3f }

/** What the probes know at a place, blended into the next level near the edge of one. */
fn fieldsAt( p: vec3f, off: vec3f ) -> Fields {

	var out: Fields;
	let first = min( levelOf( p ), LEVELS - 1 );
	let own = select( clamp( inside( first, p ) / 8, 0, 1 ), 1, first == LEVELS - 1 );
	for ( var i = 0u; i < 2; i ++ ) {

		let share = select( own, 1 - own, i == 1 );
		if ( share == 0 ) { continue; }
		let level = first + i;
		let cell = volume.levels[ level ].w;
		var at = p + off * cell;
		// (not from under the ground: the probes there know nothing)
		at.y = max( at.y, floorAt( at ) + cell );
		out.at += standing( level, at ) * share;
		let w = share / max( freeAt( level, at ), 0.02 );
		let sky = fieldAt( level, SKY, at );
		let low = fieldAt( level, LOW, at );
		let high = fieldAt( level, HIGH_, at );
		let below = fieldAt( level, BELOW, at );
		if ( mist.thick > 0 ) { out.mist += vec4f( firstAt( level, ALL, at ).rgb * 0.282095, firstAt( level, WHOLE, at ).w ) * w; }
		for ( var k = 0u; k < 9; k ++ ) {

			out.sky[ k ] += sky[ k ] * w;
			out.low[ k ] += low[ k ] * w;
			out.high[ k ] += high[ k ] * w;
			out.below[ k ] += below[ k ] * w;

		}

	}
	return out;

}

/** The ground under a place, as the plane it is there. */
struct Under { over: f32, faces: vec3f }

fn underAt( p: vec3f ) -> Under {

	let over = max( p.y - floorAt( p ), 0 );
	return Under( over, floorNormal( p, clamp( over, 0.2, 8 ) ) );

}

/** What the ground sends to a place from where a direction meets it that goes down: a mean over as much
 * of it as one of the sky's directions stands for. */
fn groundFrom( p: vec3f, u: Under, d: vec3f ) -> vec3f {

	let t = u.over * u.faces.y / max( - dot( d, u.faces ), 0.02 );
	let q = p.xz + d.xz * t;
	let wide = 0.2 * t;
	var level = 0u;
	for ( ; level < LEVELS - 1; level ++ ) {

		let own = volume.levels[ level ];
		let at = ( q - own.xz ) / own.w;
		if ( own.w >= wide && all( at > volume.begins[ level ].xz + 1 ) && all( at < volume.ends[ level ].xz - 1 ) ) { break; }

	}
	let own = volume.levels[ level ];
	if ( level == LEVELS - 1 ) { level += u32( clamp( ceil( log2( wide / own.w ) ), 0, f32( FLOORS - LEVELS ) ) ); }
	// (it is kept by its place in the world: levels.wgsl)
	let wide_ = vec2f( CELLS.xz );
	return textureSampleLevel( floorGlow, blend, ( clamp( ( q - own.xz ) / own.w, vec2f( 0.5 ), wide_ - 0.5 ) + vec2f( volume.turns[ min( level, LEVELS - 1 ) ].xz ) ) / wide_, level, 0 ).rgb;

}

/** The light from everywhere on a thing; and what lies in one direction: how much of that is open past the small things
 * close by, leaf by leaf, and what those send that are in the way. */
struct Round { lit: Lit, open: f32, blocked: vec3f }

/** The sky and the light of other things. `glimpse`: the one direction, if one is asked for.
 *
 * Upward, each direction is asked of the sky's maps. A tree's leaf or twig sees the sky or another part
 * of the tree. Anything else, its trunk too, sees past the low things what the probes know of the crowns
 * and the sky behind them: crowns are far from it, and a few hard directions through them would print
 * their leaves on it.
 * Where something low is in the way it sends what the probes know of the low things there.
 *
 * Downward the probes know the light too, but as it is where they stand, a step away. Under a stone that
 * is the lit ground beside it and not the shade right there. So the ground as it is seen from the place
 * itself takes the place of the ground as it is seen from there.
 *
 * The gloss is asked with the same directions. They are too few to draw a narrow reflection, so a
 * wider one is weighed over them and set to the strength the gloss has; a very narrow one is left out here
 * (`glimpsed`). */
fn around( p: vec3f, n: vec3f, g: vec3f, k: u32, shine: Gloss, glimpse: vec3f ) -> Round {

	var lit: Lit;
	var weights = 0.0;
	var there = vec4f( 0 );
	var beside = 0.0;
	let wide = max( shine.alpha, NARROWEST );
	let tree = ( k & ( HIGH | SMALL ) ) == ( HIGH | SMALL );
	let own = surface( g, k );
	let fields = fieldsAt( p, select( g, vec3f( 0 ), ( k & LEAF ) > 0 ) );
	let ground = underAt( p );
	let theirs = underAt( fields.at );
	let piece = 2 * PI / f32( skies.directions );
	for ( var i = 0u; i < skies.directions; i ++ ) {

		let d = nears[ i ].toward.xyz;
		let c = dot( n, d );
		let terms = termsOf( d );
		var past = vec4f( 0 );       // what lies behind the low things
		var things = vec4f( 0 );     // what nearer things send, and how much of the view they take
		var under = vec4f( 0 );      // the same for the opposite direction
		for ( var t = 0u; t < 9; t ++ ) {

			let high = fields.high[ t ] * terms[ t ];
			past += fields.sky[ t ] * terms[ t ] + high;
			things += select( fields.low[ t ] * terms[ t ], high, tree );
			under += fields.below[ t ] * terms[ t ];

		}
		let below = under.rgb + clamp( 1 - under.w, 0, 1 ) * ( groundFrom( p, ground, - d ) - groundFrom( fields.at, theirs, - d ) );
		let blocked = max( things.rgb, vec3f( 0 ) ) / max( things.w, 0.2 );
		var light: vec3f;
		var open = 1 - clamp( things.w, 0, 1 );
		if ( tree ) {

			let v = skySeen( i, p, own );
			open = select( v, open, v < 0 );
			let clear = leftAfter( wayFrom( p, d ) );
			light = select( mix( blocked * piece, wides[ i ].light.rgb * clear, v ) + mistSending( fields.mist.rgb, fields.mist.w, d ) * ( ( 1 - clear ) * piece ), past.rgb * piece, v < 0 );

		} else {

			// (far off, where no map holds the low things, the probes tell how much they hide)
			let v = pastLow( i, p, own );
			open = select( v, open, v < 0 );
			light = mix( blocked, past.rgb, open ) * piece;

		}
		let near = exp( 40 * ( dot( d, glimpse ) - 1 ) );
		there += vec4f( blocked, open ) * near;
		beside += near;
		lit.front += light * max( c, 0 ) + below * ( piece * max( - c, 0 ) );
		lit.back += light * max( - c, 0 ) + below * ( piece * max( c, 0 ) );
		if ( shine.sent > 0 && shine.alpha >= KEEN ) {

			let up = glossToward( shine, d, wide );
			let down = glossToward( shine, - d, wide );
			lit.gloss += light * up + below * ( piece * down );
			weights += ( up + down ) * piece;

		}

	}
	lit.gloss *= shine.sent / max( weights, 1e-6 );
	there /= max( beside, 1e-30 );
	return Round( Lit( max( lit.front, vec3f( 0 ) ), max( lit.back, vec3f( 0 ) ), max( lit.gloss, vec3f( 0 ) ) ), there.w, there.rgb );

}

/** What a smooth surface shows: one ray through the cells, as wide as the reflection is blurred, and the sky behind. */
fn mirrored( p: vec3f, g: vec3f, shine: Gloss ) -> vec3f {

	let d = reflect( - shine.v, shine.n );
	let level = min( levelOf( p ), LEVELS - 1 );
	let met = walk( p + g * volume.levels[ level ].w, d, level, max( 2 * shine.alpha, 0.02 ) );
	return met.all.rgb + select( vec3f( 0 ), skyToward( d, 2 * shine.alpha ), skies.directions > 0 ) * ( met.clear * ( 1 - met.all.w ) );

}

/** What a wet or polished surface shows: in each frame one ray, `d`, from one of its tiny mirrors, which faces `h`. The cells
 * tell what it meets, and what of the small things close by is in its way is known leaf by leaf (`around`). */
fn glimpsed( p: vec3f, g: vec3f, tree: bool, h: vec3f, d: vec3f, shine: Gloss, round: Round ) -> vec3f {

	let level = min( levelOf( p ), LEVELS - 1 );
	let met = walk( p + g * volume.levels[ level ].w, d, level, max( 2 * shine.alpha, 0.02 ) );
	var light = met.all.rgb;
	if ( d.y > 0 && skies.directions > 0 ) {

		let high = select( met.high, vec4f( 0 ), tree );
		light = mix( round.blocked, met.mist + high.rgb + skyToward( d, 2 * shine.alpha ) * ( met.clear * ( 1 - high.w ) ), round.open );

	}
	return light * ( mirrors( shine.eta, max( dot( shine.v, h ), 0 ) ) * leaves( shine.alpha, max( dot( shine.n, d ), 0.01 ) ) * shine.more );

}

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( depth );
	if ( any( id.xy >= size ) ) { return; }
	let index = id.y * size.x + id.x;
	var out = vec4f( 0 );
	let t = thingAt( id.xy );
	if ( t.there ) {

		var lit: Lit;
		let own = surface( t.rest.faces, t.kind );
		let by = stirred( t.rest.place, t.kind );
		// (neighbours ask different parts of a great moon, and each pixel others in the next frame)
		for ( var i = ( id.x + id.y * 2 + choice.turn ) % BEAM_TURNS; i < beamParts(); i += BEAM_TURNS ) {

			let toward = beamToward( i );
			let c = dot( t.normal, toward );
			let light = beamLight( i, t.rest.place, own, by ) * f32( BEAM_TURNS );
			lit.front += light * max( c, 0 );
			lit.back += light * max( - c, 0 );
			if ( t.shine.sent > 0 ) { lit.gloss += light * ( glossToward( t.shine, toward, max( t.shine.alpha, beamWide() ) ) * t.shine.more ); }

		}
		if ( ( t.kind & METAL ) > 0 && t.shine.sent > 0 ) { lit.gloss += mirrored( t.place, t.flat_, t.shine ); }
		else {

			let keen = t.shine.sent > 0 && t.shine.alpha < KEEN;
			var h = t.normal;
			var d = h;
			if ( keen ) {

				h = tinyMirror( t.shine, chances( vec3u( id.xy, 21 ), choice.turn ).xy );
				d = reflect( - t.shine.v, h );
				// (its relief is drawn, not there: a ray that would run into the thing itself runs along it)
				d = normalize( d + t.flat_ * max( 0.03 - dot( d, t.flat_ ), 0 ) );

			}
			let more = around( t.rest.place, t.normal, t.rest.faces, t.kind, t.shine, d );
			lit = Lit( lit.front + more.lit.front, lit.back + more.lit.back, lit.gloss + more.lit.gloss );
			if ( keen ) { lit.gloss += glimpsed( t.place, t.flat_, ( t.kind & ( HIGH | SMALL ) ) == ( HIGH | SMALL ), h, d, t.shine, more ); }

		}
		out = vec4f( sent( t, lit ), 1 );

	}
	out = vec4f( out.rgb * leftOnTheWay( id.xy ), out.w );
	sum[ index ] = select( sum[ index ], vec4f( 0 ), choice.first == 1 ) + out;

}
