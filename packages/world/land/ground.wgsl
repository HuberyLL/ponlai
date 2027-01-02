// needs: frame.wgsl, shares.wgsl, ways.wgsl, worked.wgsl, damp.wgsl and washed.wgsl ( of the water ), rained.wgsl
// What the ground is at a place: the surfaces that lie there, by how steep and wet it is, what grows over it and how near the
// sea is, laid into each other by their height, so that sand fills the gaps between stones and turf stands over both.
//
// Each surface is a square of real ground a few metres wide ( tools/world/surfaces.mjs ). It is laid in six-sided pieces, each
// moved and the flat ones turned by a lot of its own, so that nothing is seen to repeat ( Mikkelsen, Practical Real-Time
// Hex-Tiling, JCGT 2022 ). Slopes are added up as gradients, not as directions ( Mikkelsen, Surface Gradient Based Bump
// Mapping Framework, JCGT 2020 ).
struct Layer { wide: f32, high: f32, middle: f32, grain: f32, mean: vec3f, sheer: f32 }
@group( 0 ) @binding( 5 ) var<uniform> layers: array<Layer, LAYERS>;
@group( 0 ) @binding( 6 ) var layerColours: texture_2d_array<f32>;
@group( 0 ) @binding( 7 ) var layerShapes: texture_2d_array<f32>;
@group( 0 ) @binding( 8 ) var layerGrains: texture_2d_array<f32>;
@group( 0 ) @binding( 10 ) var repeating: sampler;

/** What fire has left of the colours of loose ground and of rock: black glass and slag, and ash in drifts, as grey as it lies thick. */
const BLACK = vec3f( 0.2, 0.185, 0.19 );
const ASH = vec3f( 0.62, 0.58, 0.58 );

struct Surface { colour: vec3f, rough: f32, faces: vec3f, open: f32, through: f32, pool: f32, worked: f32 }     // the last two: how deep rain stands there, metres; and how much of it people have made
struct Taken { colour: vec3f, high: f32, slope: vec2f, rough: f32, open: f32 }
/** How one surface lies at a place: the three pieces that meet there, each moved by x and y and turned by z, and how much of each is seen; and how much of what one look at the whole square tells takes their place; and how wide that look is, in doublings of the square. */
struct Laid { at: array<vec3f, 3>, w: vec3f, whole: f32, wide: f32 }

fn laidAt( layer: u32, uv: vec2f, du: vec2f, dv: vec2f ) -> Laid {

	var out: Laid;
	// ( where a pixel is as wide as a quarter of the square, one look at it is all of it; it goes over into that little by little )
	let long = max( dot( du, du ), dot( dv, dv ) );
	out.whole = smoothstep( 0.03, 0.0625, long );
	let over = du.x * dv.y - du.y * dv.x;
	// ( as the sampler takes it: no more than eight times as long as it is broad )
	out.wide = log2( WIDELY * sqrt( max( long / 64, over * over / max( long, 1e-12 ) ) ) + 1e-9 );
	if ( out.whole >= 1 ) { return out; }
	let k = uv * 1.6;
	let skew = vec2f( k.x - k.y * 0.57735027, k.y * 1.15470054 );
	let base = floor( skew );
	let f = skew - base;
	let upper = f.x + f.y > 1;
	let bary = select( vec3f( 1 - f.x - f.y, f.x, f.y ), vec3f( f.x + f.y - 1, 1 - f.y, 1 - f.x ), upper );
	let a = vec2i( base );
	let sheer = vec3f( 1, 1, 6.2831853 * layers[ layer ].sheer );
	out.at[ 0 ] = lots( a + select( vec2i( 0 ), vec2i( 1 ), upper ) ) * sheer;
	out.at[ 1 ] = lots( a + vec2i( 1, 0 ) ) * sheer;
	out.at[ 2 ] = lots( a + vec2i( 0, 1 ) ) * sheer;
	let w = pow( bary, vec3f( 5 ) );
	out.w = w / ( w.x + w.y + w.z );
	return out;

}
fn turning( turn: f32 ) -> mat2x2f {

	let c = cos( turn );
	let s = sin( turn );
	return mat2x2f( c, s, -s, c );

}
/** From so wide a look on the smallest two copies of the square tell it all, and it need not be drawn out: that took up to eight looks at the same few dots. */
const ALL_OF_IT = -1.0;
/** So little of a piece is not looked at. */
const HARDLY = 0.02;
/** How much wider than a pixel the one look at the whole square is: what is left of its lights and darks there would come again in rows and columns. */
const WIDELY = 4.0;
/** What the years make of the grains and the stones of a desert: iron coats them, and they are golden where those of a shore are pale. */
fn rustOf( layer: u32 ) -> vec3f {

	if ( layer == SAND ) { return vec3f( 0.67, 0.45, 0.27 ); }
	// ( the same sand under water, whose pictures are darker by themselves )
	return select( vec3f( 1.45, 1.0, 0.66 ), vec3f( 0.95, 0.68, 0.45 ), layer == WET || layer == SEABED );

}

/** The colour of one surface where it is laid, and how high it stands; of `l` it leaves how much each piece is seen: what is higher there is seen the more. */
fn colourOf( layer: u32, uv: vec2f, du: vec2f, dv: vec2f, l: ptr<function, Laid> ) -> vec4f {

	var all = vec4f( 0 );
	if ( ( *l ).whole > 0 ) {

		var c: vec4f;
		if ( ( *l ).wide > ALL_OF_IT ) { c = textureSampleLevel( layerColours, repeating, uv, layer, f32( textureNumLevels( layerColours ) ) - 1 + ( *l ).wide ); } else { c = textureSampleGrad( layerColours, repeating, uv, layer, WIDELY * du, WIDELY * dv ); }
		all = vec4f( c.rgb * c.rgb, c.a );
		if ( ( *l ).whole >= 1 ) { return all; }

	}
	var sum = vec4f( 0 );
	var counts = vec3f( 0 );
	for ( var k = 0; k < 3; k ++ ) {

		if ( ( *l ).w[ k ] <= HARDLY ) { continue; }
		let m = turning( ( *l ).at[ k ].z );
		let c = textureSampleGrad( layerColours, repeating, m * ( uv + ( *l ).at[ k ].xy ), layer, m * du, m * dv );
		counts[ k ] = ( *l ).w[ k ] * ( c.a + 0.12 );
		sum += vec4f( c.rgb * c.rgb, c.a ) * counts[ k ];

	}
	let much = counts.x + counts.y + counts.z;
	( *l ).w = counts / much;
	return mix( sum / much, all, ( *l ).whole );

}
/** Its relief there: its slope, how rough it is and how open to the light. */
fn reliefOf( layer: u32, uv: vec2f, du: vec2f, dv: vec2f, l: Laid ) -> vec4f {

	var all = vec4f( 0 );
	if ( l.whole > 0 ) {

		if ( l.wide > ALL_OF_IT ) { all = slopeIn( textureSampleLevel( layerShapes, repeating, uv, layer, f32( textureNumLevels( layerShapes ) ) - 1 + l.wide ) ); } else { all = reliefOne( layer, uv, WIDELY * du, WIDELY * dv, 0 ); }
		if ( l.whole >= 1 ) { return all; }

	}
	var sum = vec4f( 0 );
	var much = 0.0;
	for ( var k = 0; k < 3; k ++ ) {

		if ( l.w[ k ] <= HARDLY ) { continue; }
		sum += reliefOne( layer, uv + l.at[ k ].xy, du, dv, l.at[ k ].z ) * l.w[ k ];
		much += l.w[ k ];

	}
	return mix( sum / much, all, l.whole );

}
fn reliefOne( layer: u32, uv: vec2f, du: vec2f, dv: vec2f, turn: f32 ) -> vec4f {

	let m = turning( turn );
	let shape = slopeIn( textureSampleGrad( layerShapes, repeating, m * uv, layer, m * du, m * dv ) );
	return vec4f( shape.xy * m, shape.zw );

}
fn slopeIn( shape: vec4f ) -> vec4f {

	let n = shape.xy * 2 - 1;
	return vec4f( -n / sqrt( max( 0.04, 1 - dot( n, n ) ) ), shape.zw );

}
/** One surface where it is laid at `at`, metres. */
fn takeLayer( layer: u32, at: vec2f, dx: vec2f, dy: vec2f ) -> Taken {

	let g = 1 / layers[ layer ].wide;
	var l = laidAt( layer, at * g, dx * g, dy * g );
	let colour = colourOf( layer, at * g, dx * g, dy * g, &l );
	let relief = reliefOf( layer, at * g, dx * g, dy * g, l );
	return Taken( colour.rgb, colour.a, relief.xy, relief.z, relief.w );

}
/** The finest relief of it, for the nearest: its slope and its tone. */
fn grainOf( layer: u32, at: vec2f, dx: vec2f, dy: vec2f ) -> vec3f {

	let g = 1 / layers[ layer ].grain;
	let t = textureSampleGrad( layerGrains, repeating, at * g, layer, dx * g, dy * g );
	let n = t.xy * 2 - 1;
	return vec3f( -n / sqrt( max( 0.05, 1 - dot( n, n ) ) ), t.z * 2 );

}

/** How much of a place snow covers. It begins in patches where the ground is level and holds on ever steeper the higher it is, but for sheer rock; what lies deep in a face, `high` 0 to 1, keeps it longest. */
fn snowOn( at: vec3f, n: vec3f, climate: f32, high: f32, wide: f32 ) -> f32 {

	let up = at.y - snowsFrom( climate );
	if ( up < -400 ) { return 0; }
	let drifts = 170 * wanderSeen( at.xz, 700, wide ) + 90 * wanderSeen( at.xz + 91, 60, wide );
	let much = ( up + drifts ) / 1500;
	let holds = mix( 0.9, 0.5, clamp( much, 0.0, 1.0 ) );
	// ( what the sea washes stays bare )
	return smoothstep( -0.04, 0.08, much ) * smoothstep( 0.6, 3.0, at.y - frame.lens.w + drifts * 0.01 ) * smoothstep( holds - 0.07, holds + 0.05, n.y + 0.16 * ( 0.5 - high ) );

}

/** From where on a wall is told by its cracks and no more by its stone, by how much of it a pixel sees, metres. */
const CRACKED = vec2f( 0.12, 0.45 );
/** How a wall is broken that is seen from so far off: how deep a place lies in a crack or under a ledge, 0 to 1, and how its face rises along it and upwards. A
 * square of stone that is laid over and over shows its blocks there as bricks, and a mountain looks like a garden wall. Here cracks as wide as a house
 * are broken by finer ones and those again, down to what a pixel sees, so that the eye finds no size at which the wall ends. They are cut
 * into the rock from above, by where a place lies on the map, and so go round every corner. */
fn cracksAt( at: vec3f, along: vec2f, wide: f32 ) -> vec3f {

	const E = 0.09;
	var out = vec3f( 0 );
	var long = 74.0;
	for ( var k = 0; k < 5; k ++ ) {

		let seen = 1 - smoothstep( 0.14, 0.42, wide / long );
		if ( seen <= 0 ) { break; }
		let own = f32( k ) * 7.31;
		// ( none runs on for ever: each is deep in one place and gone in the next, and so no line can be followed over the wall )
		let round = at.xz + 2.6 * long * vec2f( mess( vec2f( at.y / ( 2.3 * long ), own + 11.9 ) ), mess( vec2f( at.y / ( 1.9 * long ), own + 23.3 ) ) );
		let holds = smoothstep( vec2f( 0.3, 0.52 ), vec2f( 0.72, 0.85 ), vec2f( mess( round / ( 1.9 * long ) + own + 5.7 ), mess( round.yx / ( 1.3 * long ) + own + 31.1 ) ) );
		if ( all( holds <= vec2f( 0 ) ) ) { long /= 2.7; continue; }
		// ( they lean and wander a little as they go down, and the beds of the rock dip )
		let about = at.xz / ( 3.1 * long );
		let lean = vec2f( mess( about + own ), mess( about.yx + own + 19.7 ) );
		let p = at.xz / long + 0.9 * vec2f( mess( vec2f( at.y / ( 5.3 * long ) + 2 * lean.x, own ) ), mess( vec2f( at.y / ( 5.3 * long ) + 2 * lean.y, own + 3.5 ) ) );
		let q = vec2f( at.y / ( 1.7 * long ) + 0.9 * lean.x, own + 2.5 + 0.8 * lean.y );
		let here = abs( vec2f( mess( p ), mess( q ) ) * 2 - 1 );
		let there = abs( vec2f( mess( p + E * along ), mess( q + vec2f( E, 0 ) ) ) * 2 - 1 );
		// ( faces that lean together in a crease, more than lines on a flat wall )
		let deep = ( 1 - here ) * ( 1 - here );
		let next = ( 1 - there ) * ( 1 - there );
		let much = seen * holds * vec2f( 0.46, 0.3 );
		out.x += dot( deep * deep, much );
		out += vec3f( 0, ( deep - next ) * much * vec2f( 1, 1.2 ) / E * 0.42 );
		long /= 2.7;

	}
	return out;

}

/** Crowns that stand here and there or close together, by how much of the place they are to cover: how high one is there, 0 between them; a lot of its own; and its slope. `at` in crowns. */
fn crownsAt( at: vec2f, covers: f32 ) -> vec4f {

	var out = vec4f( 0 );
	// ( no crown is a ball: its edge goes in and out by the branch )
	let ragged = 0.45 + 1.5 * mess( at * 5.3 );
	let base = vec2i( floor( at - 0.5 ) );
	for ( var k = 0; k < 4; k ++ ) {

		let cell = base + vec2i( k & 1, k >> 1 );
		let lot = lots( cell );
		if ( fract( lot.z * 61.7 ) > covers ) { continue; }
		let size = 0.24 + 0.5 * lot.z * lot.z + 0.12 * lot.y;
		let off = ( at - vec2f( cell ) - 0.5 - 0.6 * ( lot.xy - 0.5 ) ) / size;
		let high = 1 - dot( off, off ) * ragged;
		if ( high > out.x ) { out = vec4f( high, lot.x, -2 * off * size ); }

	}
	return out;

}

/** 1 in a world whose woods stand on the map alone ( format.ts `crowned` ) */
override CROWNED: f32 = 0;
/** 1 where trees are sown round the eye, and the painted ones have to go over into them */
override SOWN: f32 = 0;
/** how much of its trees stand there as pictures of themselves ( things/sown.wgsl ): whoever asks for the ground says so, and nobody has where it is all painted */
var<private> treesStand: f32 = 0;
/** from where on the ground of a wood is seen as its crowns, metres */
const CROWNS = vec2f( 250, 700 );
/** How wide a crown is and how high it stands out, metres. */
const CROWN = 8.5;

/** Turf is as dark between its blades as the ground of anything that grows close. Near by they stand there themselves and hide that; over so many metres they give way to the turf that is
 * painted, and then it stands for their tips, which is what is seen of a meadow from afar: so open to the sky as those are. Else a slope in the shade of a mountain is black. */
const THINS = vec2f( 8, 60 );
const TIPS = 0.85;

fn groundAt( at: vec3f, n: vec3f, what: vec4f, dx: vec3f, dy: vec3f, far: f32, pixel: vec2f ) -> Surface {

	let near = 1 - smoothstep( 9.0, 22.0, far );
	let blades = smoothstep( THINS.x, THINS.y, far );
	let wide = max( length( dx ), length( dy ) );
	let lies = sharesAt( at, n, what, wide );
	var share = lies.share;
	let bare = lies.bare;
	let seen = lies.seen;
	let close = lies.close;
	let small = lies.small;
	let soaked = lies.soaked;
	let over = at.y - frame.lens.w;
	// ( what people have made of it. Where that is all there is, nothing under it is looked at )
	var lain = workedAt( at, n, dx, dy, wide, near, far, ( 1 - lies.dry ) * ( 1 - lies.snows ) );
	lain.cover *= smoothstep( -0.5, 0.1, over );
	let hidden = lain.cover > 0.995;

	// ---- the loose ground, seen from above, and from its side where a step in it stands steep: laid from above it would be
	// drawn out into stripes there. ( The step is told by the triangle: the way it faces is smoothed over the edge of a step. )
	let true_ = abs( cross( dx, dy ) );
	let aside = true_.y < 0.55 * length( true_ );
	let along = aside && true_.x > true_.z;
	var laid = at.xz;
	var lx = dx.xz;
	var ly = dy.xz;
	if ( aside ) {

		laid = select( at.xy, at.zy, along );
		lx = select( dx.xy, dx.zy, along );
		ly = select( dy.xy, dy.zy, along );

	}
	var colour = vec3f( 0 );
	var slope = vec2f( 0 );
	var rough = 0.0;
	var open = 0.0;
	var through = 0.0;
	var most = -1e9;
	var top = 0.0;
	var got: array<vec4f, 3>;
	var laids: array<Laid, 3>;
	var which: array<u32, 3>;
	var stands: array<f32, 3>;
	var many = 0u;
	// ( what closed snow lies over from so far off that its own small rises are finer than a pixel is not asked for: nothing of it is left below )
	let buried = lain.cover <= 0 && bare <= 0.005 && wide > 0.6 && snowOn( at, n, seen.w, 1.0, wide ) >= 1;
	if ( bare < 0.995 && ! buried && ! hidden ) {

		// ( sand passes into the sand of the sea's floor without an edge )
		let blends = select( 0.022, 0.2, over < 0.3 );
		// ( the three there is most of )
		for ( var k = 0u; k < 3; k ++ ) {

			var best = 0.03;
			var one = LAYERS;
			for ( var i = 0u; i < LAYERS; i ++ ) { if ( share[ i ] > best ) { best = share[ i ]; one = i; } }
			if ( one == LAYERS ) { break; }
			share[ one ] = 0;
			// ( as high as it lies in metres, and lifted by how much of it there is: what lies under the others with its highest stones is not looked at )
			let own = layers[ one ];
			let lifted = ( best - 1 ) * 0.16 - own.middle * min( own.high, 0.12 );
			if ( lifted + min( own.high, 0.12 ) <= most - blends ) { continue; }
			let g = 1 / own.wide;
			laids[ many ] = laidAt( one, laid * g, lx * g, ly * g );
			got[ many ] = colourOf( one, laid * g, lx * g, ly * g, &laids[ many ] );
			which[ many ] = one;
			stands[ many ] = lifted + got[ many ].a * min( own.high, 0.12 );
			most = max( most, stands[ many ] );
			many ++;

		}
		var sum = 0.0;
		for ( var k = 0u; k < many; k ++ ) {

			let w = max( stands[ k ] - most + blends, 0.0 );
			if ( w <= 0 ) { continue; }
			let g = 1 / layers[ which[ k ] ].wide;
			let relief = reliefOf( which[ k ], laid * g, lx * g, ly * g, laids[ k ] );
			var t = Taken( got[ k ].rgb * mix( vec3f( 1 ), rustOf( which[ k ] ), lies.dry * ( 1 - lies.burnt ) ), got[ k ].a, relief.xy, relief.z, relief.w );
			if ( which[ k ] == TURF ) { t.open = mix( t.open, TIPS, blades ); }
			if ( near > 0 ) {

				let g = grainOf( which[ k ], laid, lx, ly );
				let much = near * select( 1.0, 0.25, which[ k ] == TURF );
				t.slope += g.xy * much;
				t.colour *= mix( 1, g.z, much );

			}
			colour += w * t.colour;
			slope += w * t.slope;
			rough += w * t.rough;
			open += w * t.open;
			through += w * select( 0.0, 0.5, which[ k ] == TURF );
			sum += w;

		}
		sum = max( sum, 1e-5 );
		colour /= sum;
		slope /= sum;
		rough /= sum;
		open /= sum;
		through /= sum;
		top = most;
		colour *= mix( vec3f( 1 ), greenOf( lies.broad, close, seen.z ), through * 2 );
		// ( moss on the floor of a damp wood, where nothing has fallen lately )
		let moss = lies.share[ WOOD ] * smoothstep( -0.1, 0.75, 0.6 * lies.broad + 0.5 * close + 0.4 * small + 1.2 * ( seen.z - 0.3 ) ) * smoothstep( -0.01, 0.02, top );
		colour = mix( colour * mix( vec3f( 1 ), vec3f( 0.84, 0.95, 1.05 ), lies.share[ WOOD ] ), vec3f( 0.042, 0.062, 0.016 ), 0.7 * moss );
		colour *= 1 + 0.14 * close + 0.1 * small;
		if ( lies.burnt > 0 ) { colour *= mix( vec3f( 1 ), mix( BLACK, ASH, smoothstep( 0.15, 0.75, lies.broad + 0.35 * close + 0.3 * ( n.y - 0.9 ) ) ), lies.burnt ); }

	}
	var bump = select( vec3f( slope.x, 0, slope.y ), select( vec3f( slope, 0 ), vec3f( 0, slope.y, slope.x ), along ), aside );

	// ---- bare rock, seen from the side it shows
	var face = 0.5;
	var cracks = vec3f( 0 );
	if ( bare > 0.005 && ! hidden ) {

		let hard = smoothstep( 0.4, 0.6, what.x );
		let layer = select( LIME, CLIFF, hard > 0.5 );
		let l = layers[ layer ];
		var w = abs( n );
		// ( one side is nearly always all there is: two laid through each other are a blur )
		w = max( w - 0.25, vec3f( 0 ) );
		w.y *= 0.8;
		w = w * w * w;
		w /= w.x + w.y + w.z;
		var rc = vec3f( 0 );
		var rs = vec3f( 0 );
		var rr = 0.0;
		var ro = 0.0;
		var rh = 0.0;
		if ( w.x > 0.02 ) {

			let t = takeLayer( layer, at.zy, dx.zy, dy.zy );
			rc += w.x * t.colour; rs += w.x * vec3f( 0, t.slope.y, t.slope.x ); rr += w.x * t.rough; ro += w.x * t.open; rh += w.x * t.high;
			if ( near > 0 ) { let g = grainOf( layer, at.zy, dx.zy, dy.zy ); rs += near * w.x * vec3f( 0, g.y, g.x ); rc *= mix( 1, g.z, near * w.x ); }

		}
		if ( w.z > 0.02 ) {

			let t = takeLayer( layer, at.xy, dx.xy, dy.xy );
			rc += w.z * t.colour; rs += w.z * vec3f( t.slope, 0 ); rr += w.z * t.rough; ro += w.z * t.open; rh += w.z * t.high;
			if ( near > 0 ) { let g = grainOf( layer, at.xy, dx.xy, dy.xy ); rs += near * w.z * vec3f( g.xy, 0 ); rc *= mix( 1, g.z, near * w.z ); }

		}
		if ( w.y > 0.02 ) {

			let t = takeLayer( layer, at.xz, dx.xz, dy.xz );
			rc += w.y * t.colour; rs += w.y * vec3f( t.slope.x, 0, t.slope.y ); rr += w.y * t.rough; ro += w.y * t.open; rh += w.y * t.high;
			if ( near > 0 ) { let g = grainOf( layer, at.xz, dx.xz, dy.xz ); rs += near * w.y * vec3f( g.x, 0, g.y ); rc *= mix( 1, g.z, near * w.y ); }

		}
		// ( a wall is no heap of small stones: the same rock five times as large gives it its ledges and its hollows )
		const LARGE = 5.3;
		let side = select( vec2f( at.x, at.y ), vec2f( at.z, at.y ), w.x > w.z );
		let sx = select( vec2f( dx.x, dx.y ), vec2f( dx.z, dx.y ), w.x > w.z );
		let sy = select( vec2f( dy.x, dy.y ), vec2f( dy.z, dy.y ), w.x > w.z );
		let wall = 1 - w.y;
		let cracked = smoothstep( CRACKED.x, CRACKED.y, wide );
		if ( cracked < 1 ) {

			let ledge = takeLayer( layer, side / LARGE + 0.37, sx / LARGE, sy / LARGE );
			let much = wall * ( 1 - cracked );
			rc *= mix( 1.0, clamp( 0.45 + 1.15 * ledge.high, 0.45, 1.4 ), much );
			rs = rs * mix( 1.0, 0.8, much ) + much * 0.75 * select( vec3f( ledge.slope, 0 ), vec3f( 0, ledge.slope.y, ledge.slope.x ), w.x > w.z );
			ro *= mix( 1.0, 0.55 + 0.45 * ledge.open, much );

		}
		if ( cracked > 0 ) {

			let along = normalize( vec2f( -n.z, n.x ) + vec2f( 1e-4, 0 ) );
			cracks = cracksAt( at, along, wide ) * cracked * mix( 0.45, 1.0, wall );
			rc *= mix( 1.0, 1.22 * exp( -1.9 * cracks.x ), cracked );
			rs = rs * ( 1 - 0.6 * cracked ) + vec3f( along.x * cracks.y, cracks.z * wall, along.y * cracks.y );
			ro *= exp( -1.1 * cracks.x );

		}
		// each bed has a colour of its own; rain has drawn dark streaks down it, and what is level on it is green
		let bedded = mix( vec3f( 0.86, 0.84, 0.82 ), vec3f( 1.16, 1.08, 0.96 ), what.y ) * mix( 0.9, 1.12, what.x );
		let streaks = wanderSeen( vec2f( ( at.x + at.z ) * 0.9, at.y * 0.07 ), 3.0, wide );
		// ( and what is seen of a wall from there: water has drawn broad bands down it, pale and dark, grey and brown )
		let bands = wanderSeen( vec2f( at.x + 0.6 * at.z, 0.16 * at.y ), 130, wide ) + 0.6 * wanderSeen( vec2f( at.z - 0.6 * at.x, 0.2 * at.y ), 37, wide );
		rc *= mix( vec3f( 1 ), mix( vec3f( 0.6, 0.66, 0.72 ), vec3f( 1.18, 1.13, 1.06 ), clamp( 0.5 + 1.1 * bands, 0.0, 1.0 ) ), smoothstep( 0.25, 1.2, wide ) * ( 1 - 0.5 * lies.dry ) );
		rc *= bedded * mix( mix( vec3f( 1 ), vec3f( 1.32, 0.98, 0.7 ), lies.dry ), BLACK * mix( 0.75, 1.5, what.y ), lies.burnt ) * ( 1 - 0.32 * smoothstep( 0.1, 0.7, streaks + 0.25 * close ) );
		// ( green holds in the gaps and on what is level, in patches, and leaves the open faces grey )
		let mossy = smoothstep( 0.48, 0.95, n.y + 0.75 * ( 0.42 - rh ) + 0.3 * close + 0.22 * small + 0.35 * ( seen.z - 0.3 ) );
		rc = mix( rc, vec3f( 0.062, 0.078, 0.022 ) * ( 0.7 + 0.6 * rh ), mossy * 0.8 * ( 1 - max( lies.dry, lies.snows ) ) );
		// ( where it dips under the loose ground it does so by its height )
		face = rh;
		let k = clamp( ( bare * 1.5 - 0.25 ) + ( rh - 0.5 ) * 0.9 * ( 1 - bare ) - top * 2, 0.0, 1.0 );
		let e = smoothstep( 0.35, 0.65, k );
		colour = mix( colour, rc, e );
		bump = mix( bump, rs, e );
		rough = mix( rough, rr, e );
		open = mix( open, ro, e );
		through *= 1 - e;

	}

	// ---- from afar the crowns of a wood, and of the trees that hold on where a wall has ledges
	if ( CROWNED > 0 && far > CROWNS.x ) {

		let climbs = 1 - smoothstep( 0.5, 0.78, ( at.y + 260 * lies.broad ) / max( snowsFrom( seen.w ), 1.0 ) );
		// ( on a wall they hold on in its cracks and on its ledges, in clumps, wherever it is not too dry )
		let holds = bare * climbs * ( 1 - lies.dry ) * smoothstep( 3.0, 9.0, over ) * smoothstep( 0.05, 0.75, 0.9 * n.y + 0.42 * lies.broad + 0.3 * close + 0.5 * cracks.x + 0.35 * ( seen.z - 0.3 ) );
		// ( and in open grass one stands by itself here and there, and a few together in the hollows: without them nobody can tell a slope of a kilometre from a lawn )
		let strays = lies.share[ TURF ] * ( 1 - bare ) * climbs * ( 1 - lies.dry ) * ( 0.05 + 0.5 * smoothstep( 0.12, 0.5, wanderSeen( at.xz + 911, 270, wide ) + 0.5 * ( seen.z - 0.3 ) ) );
		// ( where the earth is thin trees root in the cracks of the rock, and only on a wall they do not, as they are sown near by: things/growth.ts )
		let rooted = 1 - mix( bare, max( smoothstep( 0.72, 0.6, n.y ), 0.3 * bare ), SOWN );
		// ( beside trees that stand there those of a wall are told from real ones a long way off; and what grows under them, which has no pictures so far off, is half as many crowns )
		// ( whoever looks along the ground sees that they lie flat on it, and is shown them only from farther off )
		let down = smoothstep( 0.1, 0.45, abs( dot( n, normalize( frame.eye.xyz - at ) ) ) );
		let covers = smoothstep( CROWNS.x, CROWNS.y, far * mix( 0.36, 1.0, down ) ) * max( max( 1.25 * lies.share[ WOOD ] * rooted, strays ) * ( 1 - treesStand * mix( 1.0, 0.5, smoothstep( 1000.0, 2400.0, far ) ) ), 0.85 * holds * mix( 1.0, smoothstep( 600.0, 1600.0, far ), treesStand ) );
		if ( covers > 0.01 ) {

			let upright = n.y < 0.5;
			let one = crownsAt( select( at.xz, select( at.xy, at.zy, abs( n.x ) > abs( n.z ) ), upright ) / CROWN, covers );
			let fine = 1 - smoothstep( 0.35, 1.0, wide / CROWN );
			let high = mix( 0.5, one.x, fine );
			let kinds = wanderSeen( at.zx, 640, wide );
			let tone = clamp( 0.24 + 0.7 * kinds + 0.45 * lies.broad + 0.25 * close + 0.3 * ( one.y - 0.4 ) * fine, 0.0, 1.0 );
			// ( what is left between them lies in their shade )
			let shaded = mix( 1.0, 0.45, min( covers, 1.0 ) * fine );
			// ( and a wood that stands is half in its own shade, which a slope that is only painted is not )
			let green = mix( vec3f( 0.014, 0.031, 0.013 ), vec3f( 0.042, 0.066, 0.018 ), tone ) * mix( 0.35, 1.25, high ) * mix( 1.0, 0.5, SOWN * smoothstep( 0.35, 1.0, wide / CROWN ) );
			let e = mix( min( covers, 1.0 ) * 0.9, smoothstep( 0.0, 0.3 + 1.5 * wide / CROWN, one.x ), fine );
			colour = mix( colour * shaded, green, e );
			let steps = 0.75 * fine * one.zw;
			bump = mix( bump, select( vec3f( steps.x, 0, steps.y ), select( vec3f( steps, 0 ), vec3f( 0, steps.y, steps.x ), abs( n.x ) > abs( n.z ) ), upright ), e );
			rough = mix( rough, 0.92, e );
			open = mix( open * mix( 1.0, 0.7, min( covers, 1.0 ) ), mix( 0.45, 1.0, high ), e );
			through = mix( through, 0.35, e );

		}

	}

	// ---- the ways and what is worked lie over all of that
	if ( lain.cover > 0 ) {

		colour = mix( colour, lain.colour, lain.cover );
		bump = mix( bump, vec3f( lain.bump.x, 0, lain.bump.y ), lain.cover );
		// ( as flat as water lies )
		bump = mix( bump, vec3f( 0, -1 / max( n.y, 0.3 ), 0 ), lain.cover * lain.level );
		rough = mix( rough, lain.rough, lain.cover );
		open = mix( open, lain.open, lain.cover );
		through = mix( through, lain.through, lain.cover );

	}

	// ---- and snow over both: it fills what is uneven, and light comes a little way through it
	// ( where people go it does not stay whole )
	let snow = snowOn( at, n, seen.w, mix( 0.5, face, bare ), wide ) * ( 1 - 0.5 * lain.cover );
	if ( snow > 0 ) {

		colour = mix( colour, vec3f( 0.8, 0.84, 0.88 ), snow );
		bump *= 1 - 0.75 * snow;
		rough = mix( rough, 0.75, snow );
		open = mix( open, 1.0, snow );
		through *= 1 - snow;

	}

	// what is wet is darker, and where the last wave has just run off it still shines: there water fills what is uneven
	var wet = washedAt( at, 0 );
	wet = vec2f( wet.x * smoothstep( 0.6, 0.9, n.y ), clamp( max( max( wet.y, soaked ), smoothstep( 0.62, 0.95, what.w ) ), 0.0, 1.0 ) );
	// ( rain soaks into all of it; on rock and on trodden earth it stands as a film, sand lets it through. Where the ground lies level it gathers in the hollows )
	var pool = 0.0;
	let rained = rainedOn( at, n, pixel );
	if ( rained > 0 ) {

		let sandy = lies.share[ SAND ] + lies.share[ WET ] + lies.share[ SEABED ];
		let holds = mix( mix( 0.6, 0.12, clamp( sandy, 0.0, 1.0 ) ), 1.0, bare );
		wet = max( wet, vec2f( filmOf( rained ) * holds, soakOf( rained ) ) );
		let gathers = smoothstep( 0.45, 0.95, frame.rain.y ) * smoothstep( 0.988, 0.997, n.y ) * smoothstep( 0.25, 0.5, rained );
		if ( gathers > 0 ) {

			let kept = clamp( lies.share[ SOIL ] + 0.75 * lies.share[ WOOD ] + 0.5 * lies.share[ TURF ], 0.0, 1.0 ) * ( 1 - bare ) + 0.7 * bare;
			// ( its face lies so high over the middle of the ground's own small rises )
			let level = ( 0.55 * close + 0.75 * small - mix( 0.9, 0.18, kept * gathers ) ) * 0.12;
			let rises = select( most + ( 1 - lies.share[ which[ 0 ] ] ) * 0.16, 0.0, many == 0 );
			pool = max( 0.0, level - rises * ( 1 - bare ) );
			// ( earth that the rain has stirred up hangs in it )
			colour *= exp( -vec3f( 5.0, 8.0, 13.0 ) * pool );
			if ( pool > 0.001 ) { wet = vec2f( 0, 1 ); } else { pool = 0; }

		}

	}
	colour = mix( colour, dampOf( colour, mix( PORES_SAND, PORES_ROCK, bare ) ), wet.y * ( 1 - 0.7 * through ) );
	rough = roughOf( rough, wet );
	bump *= 1 - 0.8 * wet.x;
	let faces = normalize( n - ( bump - n * dot( n, bump ) ) );
	return Surface( colour, rough, faces, open, through, pool, lain.cover );

}
