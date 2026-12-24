// needs: common.wgsl, volume.wgsl, levels.wgsl, floor.wgsl, mist.wgsl, walk.wgsl, sun.wgsl, sky.wgsl, gloss.wgsl, probes.wgsl
// The light of one picture: what each pixel's thing receives on its front and on its back, and what
// of that it sends to the camera. Every material goes through these same lines.

struct Choice {
	first: u32,        // 1: starts the sum anew
	way: u32,          // how the sky and the light of things are found: 0 the quick way; the slow exact ones to judge it by: 1 the sky alone, from many directions' maps a few each frame; 2 both, each direction walking the cells from the place itself
	share: f32,        // what part of the sky this frame's directions stand for, as a factor
	nearLevels: u32,   // how many levels the maps of the low things have
	glossOnly: u32,    // 1: the gloss alone
	backdrop: u32,     // 1: the sky is drawn where nothing stands
}

@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<uniform> choice: Choice;
@group( 0 ) @binding( 2 ) var depth: texture_depth_2d;
@group( 0 ) @binding( 3 ) var front: texture_2d<f32>;
@group( 0 ) @binding( 4 ) var through: texture_2d<f32>;
@group( 0 ) @binding( 5 ) var facing: texture_2d<f32>;
@group( 0 ) @binding( 6 ) var kind: texture_2d<u32>;             // what it is, and how much of it is glossy
@group( 0 ) @binding( 7 ) var nearMaps: texture_depth_2d_array;      // the sky's directions, low things alone
@group( 0 ) @binding( 8 ) var<storage, read> nears: array<Map>;
@group( 0 ) @binding( 9 ) var<storage, read_write> sum: array<vec4f>;

/** `gloss`: what the gloss sends to the eye. */
struct Lit { front: vec3f, back: vec3f, gloss: vec3f }

/** What one of the sky's directions sees past the low things over a place, 0 to 1; below 0 where no map reaches. */
fn pastLow( i: u32, p: vec3f, g: vec3f ) -> f32 {

	for ( var l = 0u; l < choice.nearLevels; l ++ ) {

		let k = l * skies.directions + i;
		let at = mapped( nears[ k ], p );
		if ( holds( at ) ) { return seen( nearMaps, taps, nears[ k ], k, at, g ); }

	}
	return - 1;

}

/** The slow exact sky: every direction has a map of everything. */
fn slowSky( p: vec3f, n: vec3f, g: vec3f ) -> Lit {

	var lit: Lit;
	for ( var i = 0u; i < skies.directions; i ++ ) {

		let c = dot( n, wides[ i ].toward.xyz );
		let light = wides[ i ].light.rgb * ( max( skySeen( i, p, g ), 0 ) * leftAfter( wayFrom( p, wides[ i ].toward.xyz ) ) );
		lit.front += light * max( c, 0 );
		lit.back += light * max( - c, 0 );

	}
	return Lit( lit.front * choice.share, lit.back * choice.share, vec3f( 0 ) );

}

/** The sky and the light of things without the probes: each direction walks the cells from the place itself. */
fn slowAround( p: vec3f, n: vec3f, g: vec3f, k: u32 ) -> Lit {

	var lit: Lit;
	let level = min( levelOf( p ), LEVELS - 1 );
	let start = p + g * select( volume.levels[ level ].w, 0.02, ( k & ( LEAF | GROUND ) ) > 0 );
	let piece = 2 * PI / f32( skies.directions );
	for ( var i = 0u; i < skies.directions; i ++ ) {

		let d = wides[ i ].toward.xyz;
		let c = dot( n, d );
		let v = skySeen( i, p, g );
		let up = walk( start, d, level, 0.16 );
		let down = walk( start, - d, level, 0.16 );
		let above = mix( up.all.rgb / max( up.all.w, 0.05 ) * piece, wides[ i ].light.rgb * leftAfter( wayFrom( p, d ) ), max( v, 0 ) );
		let below = down.all.rgb * piece;
		lit.front += above * max( c, 0 ) + below * max( - c, 0 );
		lit.back += above * max( - c, 0 ) + below * max( c, 0 );

	}
	return lit;

}

/** The narrowest reflection the sky's directions can draw. */
const NARROWEST = 0.3;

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
		if ( own.w >= wide && all( at > vec2f( 1 ) ) && all( at < vec2f( CELLS.xz ) - 1 ) ) { break; }

	}
	let own = volume.levels[ level ];
	if ( level == LEVELS - 1 ) { level += u32( clamp( ceil( log2( wide / own.w ) ), 0, f32( FLOORS - LEVELS ) ) ); }
	return textureSampleLevel( floorGlow, blend, ( q - own.xz ) / ( own.w * vec2f( CELLS.xz ) ), level, 0 ).rgb;

}

/** The sky and the light of other things.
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
 * wider one is weighed over them and set to the strength the gloss has. */
fn around( p: vec3f, n: vec3f, g: vec3f, k: u32, shine: Gloss ) -> Lit {

	var lit: Lit;
	var weights = 0.0;
	let wide = max( shine.alpha, NARROWEST );
	let tree = ( k & ( HIGH | SMALL ) ) == ( HIGH | SMALL );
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
		if ( tree ) {

			let v = skySeen( i, p, g );
			let clear = leftAfter( wayFrom( p, d ) );
			light = select( mix( blocked * piece, wides[ i ].light.rgb * clear, v ) + mistSending( fields.mist.rgb, fields.mist.w, d ) * ( ( 1 - clear ) * piece ), past.rgb * piece, v < 0 );

		} else {

			// (far off, where no map holds the low things, the probes tell how much they hide)
			let v = pastLow( i, p, g );
			light = mix( blocked, past.rgb, select( v, 1 - clamp( things.w, 0, 1 ), v < 0 ) ) * piece;

		}
		lit.front += light * max( c, 0 ) + below * ( piece * max( - c, 0 ) );
		lit.back += light * max( - c, 0 ) + below * ( piece * max( c, 0 ) );
		if ( shine.sent > 0 ) {

			let up = glossToward( shine, d, wide );
			let down = glossToward( shine, - d, wide );
			lit.gloss += light * up + below * ( piece * down );
			weights += ( up + down ) * piece;

		}

	}
	lit.gloss *= shine.sent / max( weights, 1e-6 );
	return Lit( max( lit.front, vec3f( 0 ) ), max( lit.back, vec3f( 0 ) ), max( lit.gloss, vec3f( 0 ) ) );

}

/** What a smooth surface shows: one ray through the cells, as wide as the reflection is blurred, and the sky behind. */
fn mirrored( p: vec3f, g: vec3f, shine: Gloss ) -> vec3f {

	let d = reflect( - shine.v, shine.n );
	let level = min( levelOf( p ), LEVELS - 1 );
	let met = walk( p + g * volume.levels[ level ].w, d, level, max( 2 * shine.alpha, 0.02 ) );
	return met.all.rgb + select( vec3f( 0 ), skyToward( d, 2 * shine.alpha ), skies.directions > 0 ) * ( met.clear * ( 1 - met.all.w ) );

}

/** Half the sun's own width: no reflection of it is narrower. */
const DISC = 0.0025;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( depth );
	if ( any( id.xy >= size ) ) { return; }
	let index = id.y * size.x + id.x;
	var out = vec4f( 0 );
	let shown = textureLoad( kind, id.xy, 0 );
	if ( shown.x > 0 ) {

		let k = shown.x - 1;
		let p = eye.at.xyz + rayOf( eye, id.xy ) * ( eye.at.w / textureLoad( depth, id.xy, 0 ) );
		let f = textureLoad( facing, id.xy, 0 );
		let n = unfolded( f.xy );
		let g = unfolded( f.zw );
		let own = textureLoad( front, id.xy, 0 );
		let past = textureLoad( through, id.xy, 0 );
		let metal = ( k & METAL ) > 0;
		var shine: Gloss;
		if ( past.w > 0 ) {

			shine = glossOf( n, normalize( eye.at.xyz - p ), own.w, past.w );
			if ( metal ) {

				shine.eta = 1000;
				shine.sent = 1;

			}

		}
		var lit: Lit;
		if ( sunny.directions > 0 ) {

			let toward = falls[ 0 ].toward.xyz;
			let c = dot( n, toward );
			let light = falls[ 0 ].light.rgb * ( sunSeen( p, g ) * beamAt( p ) );
			lit = Lit( light * max( c, 0 ), light * max( - c, 0 ), vec3f( 0 ) );
			if ( shine.sent > 0 ) { lit.gloss = light * ( glossToward( shine, toward, max( shine.alpha, DISC ) ) * shine.more ); }

		}
		if ( metal && shine.sent > 0 ) { lit.gloss += mirrored( p, g, shine ); }
		else if ( skies.directions > 0 ) {

			var more: Lit;
			switch ( choice.way ) {

				case 1: { more = slowSky( p, n, g ); }
				case 2: { more = slowAround( p, n, g, k ); }
				default: { more = around( p, n, g, k, shine ); }

			}
			lit = Lit( lit.front + more.front, lit.back + more.back, lit.gloss + more.gloss );

		}
		let plain = ( own.rgb * lit.front * ( 1 - shine.taken ) + past.rgb * lit.back ) / PI;
		let glossy = lit.gloss * select( vec3f( f32( shown.y ) / 255 ), own.rgb, metal );
		out = vec4f( select( plain, vec3f( 0 ), metal || choice.glossOnly == 1 ) + glossy, 1 );

	} else if ( choice.backdrop == 1 ) {

		let d = normalize( rayOf( eye, id.xy ) );
		out = vec4f( skyToward( d, 0 ), 0 );

	}
	// (the mist before it dims it: shafts.wgsl adds the mist's own light)
	let ray = rayOf( eye, id.xy );
	let span = spanInMist( eye.at.xyz, normalize( ray ), length( ray ) * eye.at.w / max( textureLoad( depth, id.xy, 0 ), 1e-9 ) );
	out = vec4f( out.rgb * exp( - mist.thick * ( span.y - span.x ) ), out.w );
	sum[ index ] = select( sum[ index ], vec4f( 0 ), choice.first == 1 ) + out;

}
