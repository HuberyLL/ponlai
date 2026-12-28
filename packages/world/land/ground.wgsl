// needs: frame.wgsl, shares.wgsl, damp.wgsl and washed.wgsl ( of the water ), rained.wgsl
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

struct Surface { colour: vec3f, rough: f32, faces: vec3f, open: f32, through: f32, pool: f32 }     // the last: how deep rain stands there, metres
struct Taken { colour: vec3f, high: f32, slope: vec2f, rough: f32, open: f32 }

fn takeOne( layer: u32, uv: vec2f, dx: vec2f, dy: vec2f, turn: f32 ) -> Taken {

	let c = cos( turn );
	let s = sin( turn );
	let m = mat2x2f( c, s, -s, c );
	let p = m * uv;
	let colour = textureSampleGrad( layerColours, repeating, p, layer, m * dx, m * dy );
	let shape = textureSampleGrad( layerShapes, repeating, p, layer, m * dx, m * dy );
	let n = shape.xy * 2 - 1;
	let up = sqrt( max( 0.04, 1 - dot( n, n ) ) );
	return Taken( colour.rgb * colour.rgb, colour.a, ( -n / up ) * m, shape.z, shape.w );

}
/** One surface where it is laid at `at`, metres. */
fn takeLayer( layer: u32, at: vec2f, dx: vec2f, dy: vec2f ) -> Taken {

	let l = layers[ layer ];
	let uv = at / l.wide;
	let du = dx / l.wide;
	let dv = dy / l.wide;
	// ( where a pixel is as wide as a quarter of the square, one look at it is all of it; it goes over into that little by little )
	let whole = smoothstep( 0.03, 0.0625, max( dot( du, du ), dot( dv, dv ) ) );
	var all: Taken;
	if ( whole > 0 ) { all = takeOne( layer, uv, du, dv, 0 ); if ( whole >= 1 ) { return all; } }
	// ( the three pieces that meet here )
	let k = uv * 1.6;
	let skew = vec2f( k.x - k.y * 0.57735027, k.y * 1.15470054 );
	let base = floor( skew );
	let f = skew - base;
	let upper = f.x + f.y > 1;
	let bary = select( vec3f( 1 - f.x - f.y, f.x, f.y ), vec3f( f.x + f.y - 1, 1 - f.y, 1 - f.x ), upper );
	let a = vec2i( base ) + select( vec2i( 0 ), vec2i( 1 ), upper );
	let b = vec2i( base ) + select( vec2i( 1, 0 ), vec2i( 1, 0 ), upper );
	let c = vec2i( base ) + vec2i( 0, 1 );
	let la = lots( a );
	let lb = lots( b );
	let lc = lots( c );
	var ta = takeOne( layer, uv + la.xy, du, dv, la.z * 6.2831853 * l.sheer );
	var w = pow( bary, vec3f( 5 ) );
	w /= w.x + w.y + w.z;
	var tb = ta;
	var tc = ta;
	if ( w.y > 0.02 ) { tb = takeOne( layer, uv + lb.xy, du, dv, lb.z * 6.2831853 * l.sheer ); }
	if ( w.z > 0.02 ) { tc = takeOne( layer, uv + lc.xy, du, dv, lc.z * 6.2831853 * l.sheer ); }
	if ( w.x <= 0.02 ) { ta = tb; }
	// ( what is higher there is seen the more )
	w *= vec3f( ta.high, tb.high, tc.high ) + 0.12;
	w /= w.x + w.y + w.z;
	let own = Taken( ta.colour * w.x + tb.colour * w.y + tc.colour * w.z, ta.high * w.x + tb.high * w.y + tc.high * w.z, ta.slope * w.x + tb.slope * w.y + tc.slope * w.z, ta.rough * w.x + tb.rough * w.y + tc.rough * w.z, ta.open * w.x + tb.open * w.y + tc.open * w.z );
	if ( whole == 0 ) { return own; }
	return Taken( mix( own.colour, all.colour, whole ), mix( own.high, all.high, whole ), mix( own.slope, all.slope, whole ), mix( own.rough, all.rough, whole ), mix( own.open, all.open, whole ) );

}
/** The finest relief of it, for the nearest: its slope and its tone. */
fn grainOf( layer: u32, at: vec2f, dx: vec2f, dy: vec2f ) -> vec3f {

	let g = 1 / layers[ layer ].grain;
	let t = textureSampleGrad( layerGrains, repeating, at * g, layer, dx * g, dy * g );
	let n = t.xy * 2 - 1;
	return vec3f( -n / sqrt( max( 0.05, 1 - dot( n, n ) ) ), t.z * 2 );

}

fn groundAt( at: vec3f, n: vec3f, what: vec4f, dx: vec3f, dy: vec3f, far: f32, pixel: vec2f ) -> Surface {

	let near = 1 - smoothstep( 9.0, 22.0, far );
	let wide = max( length( dx ), length( dy ) );
	let lies = sharesAt( at, n, what, wide );
	var share = lies.share;
	let bare = lies.bare;
	let seen = lies.seen;
	let close = lies.close;
	let small = lies.small;
	let soaked = lies.soaked;
	let over = at.y - frame.lens.w;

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
	var got: array<Taken, 3>;
	var which: array<u32, 3>;
	var stands: array<f32, 3>;
	var many = 0u;
	if ( bare < 0.995 ) {

		// ( the three there is most of )
		for ( var k = 0u; k < 3; k ++ ) {

			var best = 0.03;
			var one = LAYERS;
			for ( var i = 0u; i < LAYERS; i ++ ) { if ( share[ i ] > best ) { best = share[ i ]; one = i; } }
			if ( one == LAYERS ) { break; }
			share[ one ] = 0;
			which[ k ] = one;
			got[ k ] = takeLayer( one, laid, lx, ly );
			// ( as high as it lies in metres, and lifted by how much of it there is )
			stands[ k ] = ( got[ k ].high - layers[ one ].middle ) * min( layers[ one ].high, 0.12 ) + ( best - 1 ) * 0.16;
			most = max( most, stands[ k ] );
			many ++;

		}
		var sum = 0.0;
		for ( var k = 0u; k < many; k ++ ) {

			// ( sand passes into the sand of the sea's floor without an edge )
			let w = max( stands[ k ] - most + select( 0.022, 0.2, over < 0.3 ), 0.0 );
			if ( w <= 0 ) { continue; }
			var t = got[ k ];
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

	}
	var bump = select( vec3f( slope.x, 0, slope.y ), select( vec3f( slope, 0 ), vec3f( 0, slope.y, slope.x ), along ), aside );

	// ---- bare rock, seen from the side it shows
	if ( bare > 0.005 ) {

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
		let ledge = takeLayer( layer, side / LARGE + 0.37, sx / LARGE, sy / LARGE );
		let wall = 1 - w.y;
		rc *= mix( 1.0, clamp( 0.45 + 1.15 * ledge.high, 0.45, 1.4 ), wall );
		rs = rs * mix( 1.0, 0.8, wall ) + wall * 0.75 * select( vec3f( ledge.slope, 0 ), vec3f( 0, ledge.slope.y, ledge.slope.x ), w.x > w.z );
		ro *= mix( 1.0, 0.55 + 0.45 * ledge.open, wall );
		// each bed has a colour of its own; rain has drawn dark streaks down it, and what is level on it is green
		let bedded = mix( vec3f( 0.86, 0.84, 0.82 ), vec3f( 1.16, 1.08, 0.96 ), what.y ) * mix( 0.9, 1.12, what.x );
		let streaks = wanderSeen( vec2f( ( at.x + at.z ) * 0.9, at.y * 0.07 ), 3.0, wide );
		rc *= bedded * ( 1 - 0.32 * smoothstep( 0.1, 0.7, streaks + 0.25 * close ) );
		// ( green holds in the gaps and on what is level, in patches, and leaves the open faces grey )
		let mossy = smoothstep( 0.48, 0.95, n.y + 0.75 * ( 0.42 - rh ) + 0.3 * close + 0.22 * small + 0.35 * ( seen.z - 0.3 ) );
		rc = mix( rc, vec3f( 0.062, 0.078, 0.022 ) * ( 0.7 + 0.6 * rh ), mossy * 0.8 );
		// ( where it dips under the loose ground it does so by its height )
		let k = clamp( ( bare * 1.5 - 0.25 ) + ( rh - 0.5 ) * 0.9 * ( 1 - bare ) - top * 2, 0.0, 1.0 );
		let e = smoothstep( 0.35, 0.65, k );
		colour = mix( colour, rc, e );
		bump = mix( bump, rs, e );
		rough = mix( rough, rr, e );
		open = mix( open, ro, e );
		through *= 1 - e;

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
	return Surface( colour, rough, faces, open, through, pool );

}
