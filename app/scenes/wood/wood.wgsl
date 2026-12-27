// needs: common.wgsl, still.wgsl, volume.wgsl, rain.wgsl, weather.wgsl, worn.wgsl, straight.wgsl
// The wood's things say what they are and nothing of the light on them: where, which way they face, the
// colour they turn back, the colour they let through, how rough they are, and what they give of themselves.

@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<storage, read> materials: array<Material>;
@group( 0 ) @binding( 2 ) var<storage, read> skins: array<Skin>;
@group( 0 ) @binding( 3 ) var sheets: texture_2d_array<f32>;      // for each leaf and stem its relief, veins, spots and cover, from its foot up; the first is dust, two noises
@group( 0 ) @binding( 4 ) var grains: texture_2d_array<f32>;      // for soil and stone the height of its grain, metres, and its tone
@group( 0 ) @binding( 5 ) var weave: sampler;
@group( 0 ) @binding( 6 ) var<uniform> worn: array<vec4f, 8>;      // of the things that wear away: the light an edge gives where it does, and what part has gone

/** What a painted surface is made of, in the plants' and the ground's own numbers (Surface.ts; wood.py says where each comes
 * from). The colours by age hold one more each: what it is, 0 plain; how high its relief is, metres; how far spots
 * push its age; the layer of its picture; how pale its back is; what part of the light it lets through. */
struct Skin {
	ages: array<vec4f, 6>,
	through: vec4f,      // w: how much less light its veins let through
	vein: vec4f,         // w: how much of the dust's picture lies along a leaf
	rough: vec4f,        // its face, its back; how strongly it mirrors; 1: eaten through where its cover says so
	sides: vec4f,        // how wide a grain's picture is, metres: of the soil, and of the soil where it is trodden; how much of the dots' picture lies along a leaf
	glow: array<vec4f, 6>,      // the light it gives of itself, by age. One more each: how much of it all over, how much along the veins; the picture of where it shines, if it has one; how far inside it lies, seen less aslant; how strongly this thing of its kind shines
	dots: vec4f,         // the light of every other dot
}
const LEAFY = 1u;
const STEM = 2u;
const SOIL = 3u;
const STONE = 4u;
const DOTS = 1i;      // the picture of the dots, one for all leaves
const STOPS = array<f32, 6>( 0, 0.25, 0.5, 0.75, 0.88, 1 );

struct Corner {
	@builtin( position ) clip: vec4f,
	@location( 0 ) place: vec3f,
	@location( 1 ) normal: vec3f,
	@location( 2 ) @interpolate( flat ) material: u32,
	@location( 3 ) glow: vec3f,
	@location( 4 ) @interpolate( flat ) copy: u32,
	@location( 5 ) uv: vec2f,
	@location( 6 ) tone: vec4f,
	@location( 7 ) @interpolate( flat ) whole: f32,      // a number of this one copy's own, 0 to 1
	@location( 8 ) shows: f32,      // how strongly what glows does so now
	@location( 9 ) rest: vec3f,     // where it lies when nothing moves it
	@location( 10 ) own: vec3f,     // and where in its own room
}

@vertex fn vs( @location( 0 ) p: vec3f, @location( 1 ) n: vec3f, @location( 2 ) a: vec4f, @location( 3 ) b: vec4f, @location( 4 ) c: vec4f, @location( 5 ) material: u32, @location( 6 ) glow: vec3f, @location( 7 ) shows: vec3f, @location( 8 ) uv: vec2f, @location( 9 ) tone: vec4f ) -> Corner {

	let at = vec4f( p, 1 );
	let kind = materials[ material ].kind;
	let rest = vec3f( dot( a, at ), dot( b, at ), dot( c, at ) );
	let now = swayed( rest, vec3f( dot( a.xyz, n ), dot( b.xyz, n ), dot( c.xyz, n ) ), kind );
	var o: Corner;
	o.place = now.place;
	o.clip = shownAt( o.place );
	o.clip += vec4f( eye.jitter.xy * o.clip.w, 0, 0 );
	o.normal = now.faces;
	o.material = material;
	o.glow = glow * shows * waxing( rest, kind );
	o.copy = glowingAs( kind, copyAt( a.w, c.w ) );
	o.uv = uv;
	o.tone = tone;
	o.whole = f32( copyAt( a.w, c.w ) ) / 65536;
	o.shows = shows.x * waxing( rest, kind );
	o.rest = rest;
	o.own = p;
	return o;

}

fn folded( n: vec3f ) -> vec2f {

	let p = n.xy / ( abs( n.x ) + abs( n.y ) + abs( n.z ) );
	return select( ( 1 - abs( p.yx ) ) * select( vec2f( - 1 ), vec2f( 1 ), p >= vec2f( 0 ) ), p, n.z >= 0 );

}

struct Thing {
	@location( 0 ) front: vec4f,      // w: how rough
	@location( 1 ) through: vec4f,    // w: its shine
	@location( 2 ) facing: vec4f,     // the smooth normal and the triangle's own, folded
	@location( 3 ) kind: vec4u,       // what it is, how much of it is glossy, how wide it is, which one of the things that glow (thing.wgsl)
	@location( 4 ) glow: u32,         // the light it gives of itself (volume.wgsl `squeezed`)
}

/** What the paint of one pixel is, before any light. */
struct Paint { front: vec3f, through: vec3f, rough: f32, shine: f32, waxy: f32, normal: vec3f, glow: vec3f }

/** How a place and its picture change from this pixel to the next, across and up. */
struct Steps { place: mat2x3f, uv: mat2x2f }

fn rising( x: f32, a: f32, b: f32 ) -> f32 { return clamp( ( x - a ) / ( b - a ), 0, 1 ); }

fn aged( skin: u32, age: f32 ) -> vec3f {

	var c = skins[ skin ].ages[ 0 ].rgb;
	for ( var k = 1u; k < 6; k ++ ) { c = mix( c, skins[ skin ].ages[ k ].rgb, rising( age, STOPS[ k - 1 ], STOPS[ k ] ) ); }
	return c;

}

/** The way a surface faces with its relief on it: `rise` is how much higher that is one pixel across and one up, metres
 * (Mikkelsen, Bump Mapping Unparametrized Surfaces on the GPU, 2010; the offline renderer has the same lines). */
fn tilted( n: vec3f, step: mat2x3f, rise: vec2f ) -> vec3f {

	let a = cross( step[ 1 ], n );
	let b = cross( n, step[ 0 ] );
	let across = dot( step[ 0 ], a );
	return normalize( abs( across ) * n - sign( across ) * ( rise.x * a + rise.y * b ) );

}

/** The light a leaf or a stem gives of itself: by its age, along its veins, in dots of two colours. */
fn shining( skin: u32, i: Corner, n: vec3f, age: f32, veins: f32, step: Steps ) -> vec3f {

	let s = skins[ skin ];
	var c = s.glow[ 0 ].rgb;
	for ( var k = 1u; k < 6; k ++ ) { c = mix( c, s.glow[ k ].rgb, rising( age, STOPS[ k - 1 ], STOPS[ k ] ) ); }
	var light = c * max( s.glow[ 0 ].w + s.glow[ 1 ].w * veins, 0 );
	if ( s.glow[ 2 ].w > 0 ) {

		// (dots lie elsewhere on each leaf, veins where its own picture has them)
		let much = s.sides.zw;
		let layer = i32( s.glow[ 2 ].w );
		let dots = textureSampleGrad( sheets, weave, i.uv * much + select( 0, i.tone.w, layer == DOTS ) * vec2f( 5.1, 8.9 ), layer, step.uv[ 0 ] * much, step.uv[ 1 ] * much );
		light += c * dots.x + s.dots.rgb * dots.y;

	}
	let aslant = 1 - abs( dot( n, normalize( eye.at.xyz - i.place ) ) );
	return light * ( ( 0.7 + 0.6 * i.tone.w ) * ( 1 - s.glow[ 3 ].w * aslant ) * s.glow[ 4 ].w * i.shows );

}

/** A leaf or a stem: its colour by its age, older and younger in spots, paler or darker veins, dust on it. */
fn painted( skin: u32, i: Corner, n: vec3f, face: bool, step: Steps ) -> Paint {

	let s = skins[ skin ];
	let layer = i32( s.ages[ 3 ].w );
	let own = textureSampleGrad( sheets, weave, i.uv, layer, step.uv[ 0 ], step.uv[ 1 ] );
	let rise = vec2f( textureSampleGrad( sheets, weave, i.uv + step.uv[ 0 ], layer, step.uv[ 0 ], step.uv[ 1 ] ).x, textureSampleGrad( sheets, weave, i.uv + step.uv[ 1 ], layer, step.uv[ 0 ], step.uv[ 1 ] ).x ) - own.x;
	let much = s.vein.w;
	let dust = textureSampleGrad( sheets, weave, i.uv * much + i.tone.w * vec2f( 7.3, 3.7 ), 0, step.uv[ 0 ] * much, step.uv[ 1 ] * much );
	let age = i.tone.x;
	let a = clamp( age + ( 2 * ( own.z - 0.5 ) + 0.9 * ( dust.x - 0.5 ) ) * s.ages[ 2 ].w, 0, 1 );
	let warm = i.tone.z * 2 - 1 + 0.5 * ( i.whole - 0.5 );
	var colour = aged( skin, a ) * ( i.tone.y * 2 * mix( 0.88, 1.14, fract( i.whole * 7.31 ) ) ) * ( 1 + warm * vec3f( 0.3, 0.04, - 0.22 ) );
	var o: Paint;
	o.normal = tilted( n, step.place, rise * s.ages[ 1 ].w );
	if ( s.glow[ 4 ].w > 0 && i.shows > 0 ) { o.glow = shining( skin, i, n, a, own.y, step ); }
	if ( u32( s.ages[ 0 ].w ) == STEM ) {

		o.front = colour * mix( vec3f( 1 ), vec3f( 0.45, 0.42, 0.4 ), own.y );
		o.rough = clamp( s.rough.x + 0.35 * rising( age, 0.6, 1 ), 0.12, 1 );
		o.shine = s.rough.z * mix( 1, 0.3, rising( age, 0.5, 0.95 ) );
		o.waxy = 1;
		return o;

	}
	if ( s.rough.w > 0 && own.w < 0.5 ) { discard; }
	colour *= mix( vec3f( 1 ), s.vein.rgb, own.y );
	let share = s.ages[ 5 ].w * mix( 1, 0.35, rising( a, 0.72, 0.95 ) );
	o.front = select( mix( colour * s.ages[ 4 ].w, vec3f( 0.12, 0.15, 0.1 ), 0.18 ), colour, face ) * ( 1 - share );
	o.through = colour * s.through.rgb * mix( vec3f( 1 ), s.through.w * vec3f( 1.1, 1, 0.9 ), own.y ) * share;
	o.rough = clamp( select( s.rough.y, s.rough.x, face ) + 0.3 * rising( age, 0.7, 1 ) + 0.25 * ( own.z - 0.5 ) + 0.7 * ( dust.y - 0.5 ), 0.12, 1 );
	o.shine = s.rough.z * mix( 1.35, 0.5, rising( dust.y, 0.36, 0.64 ) );
	o.waxy = 1 - share;
	return o;

}

/** The height and the tone of a grain at a place, and how much higher it is one pixel across and one up: laid on from three sides at once, or, on ground that is no steep bank, from above. */
fn grainAt( layer: i32, side: f32, p: vec3f, n: vec3f, step: mat2x3f, level: bool ) -> vec4f {

	var w = n * n * n * n;
	w = mix( w / ( w.x + w.y + w.z ), vec3f( 0, 1, 0 ), select( 0, smoothstep( 0.6, 0.85, n.y ), level ) );
	var out = vec4f( 0 );
	for ( var k = 0u; k < 3; k ++ ) {

		if ( w[ k ] < 0.01 ) { continue; }
		// (seen from the east or the west, from above, from the south or the north)
		let u = select( 0u, 2u, k == 0 );
		let v = select( 1u, 2u, k == 1 );
		let q = vec2f( p[ u ], p[ v ] ) / side;
		let x = vec2f( step[ 0 ][ u ], step[ 0 ][ v ] ) / side;
		let y = vec2f( step[ 1 ][ u ], step[ 1 ][ v ] ) / side;
		let here = textureSampleGrad( grains, weave, q, layer, x, y ).xy;
		out += w[ k ] * vec4f( here, textureSampleGrad( grains, weave, q + x, layer, x, y ).x - here.x, textureSampleGrad( grains, weave, q + y, layer, x, y ).x - here.x );

	}
	return out;

}

/** Soil and stone: the colour and the roughness each of its corners has, under the grain. */
fn grainy( skin: u32, i: Corner, n: vec3f, step: Steps ) -> Paint {

	let s = skins[ skin ];
	let layer = i32( s.ages[ 3 ].w );
	let level = u32( s.ages[ 0 ].w ) == SOIL;
	var g = grainAt( layer, s.sides.x, i.place, n, step.place, level );
	if ( level && i.uv.x > 0.01 ) { g = mix( g, grainAt( layer + 1, s.sides.y, i.place, n, step.place, true ), i.uv.x ); }
	var o: Paint;
	o.front = i.tone.rgb * i.tone.rgb * g.y;
	o.rough = i.tone.w;
	o.shine = s.rough.z;
	o.waxy = 1;
	o.normal = tilted( n, step.place, g.zw );
	return o;

}

/** How wet a place is that faces this way. What looks up gets the rain first, what hangs over least; under a crown
 * or a leaf less comes down. What stands right beside still water drinks it and grows dark, but wears no film of it: that takes
 * water that runs, splashes or rains over it. */
fn wetAt( p: vec3f, n: vec3f, pixel: vec2f ) -> f32 {

	if ( weather.wet == 0 ) { return 0; }
	const TAPS = 6u;
	let chance = chances( vec3u( vec2u( pixel ), 17 ), u32( weather.turn ) );
	var open = 0.0;
	for ( var k = 0u; k < TAPS; k ++ ) {

		// (drops splash and run: no shelter ends sharply)
		let turn = 2.39996 * f32( k ) + 2 * PI * chance.x;
		let q = p + vec3f( 0, 0.04, 0 ) + n * 0.03 + vec3f( cos( turn ), 0, sin( turn ) ) * ( 0.16 * sqrt( ( f32( k ) + chance.y ) / f32( TAPS ) ) );
		open += ( 1 - 0.6 * smoothstep( 0.0, 1.5, underHigh( q ) ) ) * ( 1 - smoothstep( 0.02, 0.2, underLow( q ) ) ) / f32( TAPS );

	}
	let got = mix( 1 - weather.shelter, 1, open ) * mix( 0.2, 1, smoothstep( - 0.4, 0.3, n.y ) );
	let over = p.y - waterAt( p );
	return max( max( weather.wet * got, splashedAt( p ) ), select( 0.5 * ( 1 - smoothstep( 0.0, 0.06, over ) ), 1, over < 0 ) );

}

/** How much of its light a thing loses when it is soaked, and how much of it can wear a film of water. */
struct Takes { soaks: f32, holds: f32 }

/** Leaves shed water, and the dead ones and moss drink it; so do bark, soil and stone. */
fn takesOf( m: Material, what: u32, age: f32 ) -> Takes {

	if ( what == SOIL ) { return Takes( 0.55, 0.7 ); }
	if ( ( m.kind & LEAF ) == 0 ) { return Takes( 0.5, select( 0.6, 1, what == STONE ) ); }
	let moss = 1 - rising( wideOf( m.kind ), 0.0055, 0.0075 );
	let dead = select( 0, rising( age, 0.7, 0.92 ), what == LEAFY );
	return Takes( mix( mix( 0.1, 0.5, dead ), 0.35, moss ), mix( 0.85, 0.5, moss ) );

}

/** What water does to a surface (the ground's own rule: ground/Skin.ts). What takes it in grows darker and its colour deeper;
 * what can take in no more wears it as a film, smooth over all that is rough under it. `n`: the way it faces without its relief. */
fn wetted( dry: Paint, n: vec3f, much: f32, takes: Takes ) -> Paint {

	var o = dry;
	let soak = min( much / 0.6, 1 );
	let film = smoothstep( 0.5, 0.95, much ) * takes.holds;
	let most = max( max( o.front.r, max( o.front.g, o.front.b ) ), 1e-4 );
	let dark = 1 - takes.soaks * soak;
	o.front *= dark * pow( max( o.front / most, vec3f( 1e-3 ) ), vec3f( 0.73 * takes.soaks * soak ) );
	o.through *= mix( 1, dark, 0.5 );
	o.rough = mix( o.rough, FILM_ROUGH, film );
	o.shine = mix( o.shine, FILM_SHINE, film );
	o.waxy = mix( o.waxy, 1, film );
	o.normal = normalize( mix( o.normal, n, 0.6 * film ) );
	return o;

}
/** Drops that stand on a leaf: which way their face looks at a place, and how much of it is theirs. A cell of the room holds
 * one ball at the most, and where a leaf cuts through it stands a drop as wide as the cut; `q` is the place as it rests,
 * `pixel` how wide a pixel is there. Those smaller than a pixel are not told apart: they are the film. */
fn beaded( q: vec3f, n: vec3f, pixel: f32, much: f32 ) -> vec4f {

	const CELLS_ = array<f32, 2>( 0.011, 0.0046 );
	var out = vec4f( n, 0 );
	for ( var s = 0u; s < 2; s ++ ) {

		let cell = CELLS_[ s ];
		let at = q / cell;
		let i = vec3u( vec3i( floor( at ) ) + 65536 );
		let own = chances( i, s );
		if ( own.x > 0.75 * much ) { continue; }
		let ball = 0.38 * mix( 0.45, 1, own.y );
		let v = fract( at ) - ( ball + 0.02 + ( 1 - 2 * ball - 0.04 ) * chances( i, s + 7 ) );
		let off = dot( v, n );
		let wide = sqrt( max( ball * ball - off * off, 0 ) );
		let across = v - n * off;
		let far = length( across ) / max( wide, 1e-4 );
		let shown = smoothstep( 0.8, 1.8, wide * cell / pixel ) * step( 0.06, wide );
		if ( far < 1 && shown > out.w ) { out = vec4f( normalize( n * sqrt( 1 - 0.85 * far * far ) + across / wide * 0.92 ), shown ); }

	}
	return out;

}
const FILM_ROUGH = 0.17;
const FILM_SHINE = 0.3;       // water's: an index of 1.33

@fragment fn fs( i: Corner, @builtin( front_facing ) front: bool ) -> Thing {

	if ( leftOut( i.place ) ) { discard; }
	// (a camera on its head sees every triangle turned the other way round)
	let upright = dot( cross( eye.right.xyz, eye.up.xyz ), eye.ahead.xyz ) < 0;
	return painting( i, front == upright, cross( dpdy( i.place ), dpdx( i.place ) ), Steps( mat2x3f( dpdx( i.place ), dpdy( i.place ) ) * eye.jitter.z, mat2x2f( dpdx( i.uv ), dpdy( i.uv ) ) * eye.jitter.z ) );

}

/** What a pixel shows of a thing. `front`: it sees its face; `plane`: across its triangle, to either side; `step`: from this pixel to the next. */
fn painting( i: Corner, front: bool, plane: vec3f, step: Steps ) -> Thing {

	let m = materials[ i.material ];
	// (a thin leaf is seen from both sides: it faces whoever looks at it)
	let side = select( - 1.0, 1.0, front );
	var flat_ = normalize( plane );
	flat_ *= select( - 1.0, 1.0, dot( flat_, eye.at.xyz - i.place ) > 0 );
	// (what wears away is thin and dark, or glows, along the edge of what is left)
	let wears = worn[ ( m.kind >> 16 ) & 7 ];
	var edge = 0.0;
	if ( wears.w > 0 ) {

		let left = wornAt( i.own ) - wears.w;
		if ( left < 0 || wears.w >= 1 ) { discard; }
		edge = smoothstep( 0.06, 0.0, left );

	}
	var paint = Paint( m.front, m.through, select( m.matt, m.gloss, front ), m.shine, m.waxy, normalize( i.normal ) * side, vec3f( 0 ) );
	let what = u32( skins[ i.material ].ages[ 0 ].w );
	if ( what == LEAFY || what == STEM ) { paint = painted( i.material, i, paint.normal, front, step ); }
	else if ( what > 0 ) { paint = grainy( i.material, i, paint.normal, step ); }
	let n = normalize( i.normal ) * side;
	let much = wetAt( i.place, n, i.clip.xy );
	if ( much > 0 ) {

		var takes = takesOf( m, what, i.tone.x );
		// (whether a face stands in the water, what stands before it tells: where a pool runs over its brink, the brink's outer face hangs in the air, though the pool stands higher.
		// Such a face need not be upright: there is lower water a few steps out. Which way is out, the triangle tells: across a sharp edge the corners' normals do not)
		let out_ = vec3f( flat_.x, 0, flat_.z );
		var level = waterAt( i.place + out_ * 0.06 );
		for ( var k = 1; k < 4 && i.place.y < level; k ++ ) {

			let out = levelAt( i.place + out_ * ( 0.06 + 0.1 * f32( k ) ) );
			if ( out > NO_WATER && out < level - 0.15 ) { level = out; }

		}
		let under = i.place.y < level;
		if ( under ) { takes.holds = 0; }
		paint = wetted( paint, n, much, takes );
		if ( under ) {

			// (water wets it on all sides: hardly anything mirrors between the two. Its face throws a little of the light back that comes down, and what stains it takes light both on the way down and on the way back)
			paint.shine *= 0.1;
			let murk = murkAt( level - i.place.y );
			paint.front *= murk;
			paint.through *= murk;

		} else if ( what == LEAFY && much > 0.5 && n.y > 0 && wideOf( m.kind ) > 0.0075 ) {

			let bead = beaded( i.rest, n, max( length( step.place[ 0 ] ), length( step.place[ 1 ] ) ), much );
			paint.normal = normalize( mix( paint.normal, bead.xyz, bead.w ) );
			paint.rough = mix( paint.rough, 0.12, bead.w );
			paint.shine = mix( paint.shine, FILM_SHINE, bead.w );
			paint.waxy = mix( paint.waxy, 1, bead.w );
			paint.front *= 1 - 0.2 * bead.w;

		}

	}
	var o: Thing;
	o.front = vec4f( paint.front, paint.rough );
	o.through = vec4f( paint.through, paint.shine );
	o.facing = vec4f( folded( paint.normal ), folded( flat_ ) );
	o.kind = vec4u( ( m.kind & 255 ) + 1, u32( round( paint.waxy * 255 ) ), ( m.kind >> 8 ) & 255, i.copy );
	o.front = vec4f( o.front.rgb * ( 1 - 0.85 * edge ), o.front.w );
	o.glow = squeezed( i.glow + paint.glow + wears.rgb * edge * edge );
	return o;

}
