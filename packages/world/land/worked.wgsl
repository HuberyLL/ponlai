// needs: frame.wgsl, shares.wgsl, ways.wgsl, ground.wgsl
// What ways and worked ground look like: earth, stones, furrows, water for rice, and what grows there as it is seen from where no blade of it is drawn.
struct Lain { cover: f32, colour: vec3f, bump: vec2f, rough: f32, open: f32, through: f32, level: f32 }      // bump: how its height rises to the east and the south; level: how far it lies as flat as water
/** what a pixel sees of the ground: one step to the right and one down, and how wide it is; near by; how far off; and how well grass does there */
struct Foot { at: vec2f, dx: vec2f, dy: vec2f, wide: f32, near: f32, far: f32, lives: f32 }
/** How far a crop is blades there ( lawn/ ), which the ground need not show: of young ones few are left some way off. */
fn bladesOf( f: Foot, crop: u32 ) -> f32 { let young = crop == SEEDLINGS || crop == SPROUTS; return 1 - smoothstep( select( 70.0, 12.0, young ), select( 180.0, 45.0, young ), f.far ); }
fn footOn( f: Foot, way: vec2f ) -> f32 { return clamp( 0.85 * ( abs( dot( f.dx, way ) ) + abs( dot( f.dy, way ) ) ), 0.003, WIDEST ); }

fn layOver( over: Lain, under: Lain ) -> Lain {

	let all = over.cover + under.cover * ( 1 - over.cover );
	if ( all <= 0 ) { return under; }
	let k = over.cover / all;
	return Lain( all, mix( under.colour, over.colour, k ), mix( under.bump, over.bump, k ), mix( under.rough, over.rough, k ), mix( under.open, over.open, k ), mix( under.through, over.through, k ), mix( under.level, over.level, k ) );

}

/** Earth that feet and wheels have beaten: `loose` 0 as hard as a floor, 1 as the plough leaves it. */
fn earthAt( f: Foot, loose: f32 ) -> Lain {

	let t = takeLayer( SOIL, f.at, f.dx, f.dy );
	let mean = layers[ SOIL ].mean;
	// ( and whoever works it picks the stones out )
	var out = Lain( 1, mix( mean, min( t.colour, mean * mix( 1.6, 1.35, loose ) ), 0.55 + 0.45 * loose ), t.slope * mix( 0.4, 1.0, loose ), mix( 0.82, 0.95, t.rough ), mix( 1.0, t.open, 0.5 + 0.5 * loose ), 0, 0 );
	if ( f.near > 0 ) { let g = grainOf( SOIL, f.at, f.dx, f.dy ); out.bump += 0.6 * f.near * g.xy; out.colour *= mix( 1.0, g.z, 0.7 * f.near ); }
	// ( dust on it, pale; and small stones that are trodden in )
	out.colour *= mix( vec3f( 0.72, 0.68, 0.64 ), vec3f( 1.1, 1.05, 0.97 ), 1 - loose ) * ( 1 + 0.2 * wanderSeen( f.at, 5.1, f.wide ) + 0.12 * wanderSeen( f.at + 9, 0.9, f.wide ) );
	return out;

}

/** Grass that is kept: round fields, on their banks and where nothing is let stand. `f.lives`: how well it does. */
fn keptAt( f: Foot ) -> Lain {

	let t = takeLayer( TURF, f.at, f.dx, f.dy );
	// ( as damp as the land is there: it is the same green as the grass beside it that nobody keeps )
	let wet = textureSampleLevel( maps, smoothly, f.at / ( 2 * frame.world.x ) + 0.5, 0 ).z;
	let close = wanderSeen( f.at + 300, 11, f.wide );
	return Lain( f.lives, t.colour * greenOf( wanderSeen( f.at, 90, f.wide ), close, wet ) * ( 1 + 0.14 * close + 0.1 * wanderSeen( f.at.yx + 71, 2.3, f.wide ) ), t.slope, t.rough, t.open, 0.5, 0 );

}

/** One slab of stone in a row of them. `at`: across the rows and along them, metres; `size`: how large one is; `loose`: how unlike each other they are; `wide`: what a pixel sees of the ground that way and the other. */
struct Slab { joint: f32, lot: vec3f, tilt: vec2f, left: f32 }
fn slabAt( at: vec2f, size: vec2f, loose: f32, seam: f32, wide: vec2f, seed: i32 ) -> Slab {

	let row = pieceOf( at.y / size.y, seed, 0.5 * loose );
	let one = pieceOf( at.x / size.x + 0.5 * f32( i32( row.x ) & 1 ) + loose * lots( vec2i( i32( row.x ), seed + 5 ) ).y, seed + 17 + i32( row.x ) * 31, 1.1 * loose );
	var o: Slab;
	o.lot = lots( vec2i( i32( one.x ) * 7 + seed, i32( row.x ) * 13 + 3 ) );
	o.left = min( staysOf( size.x, wide.x ), staysOf( size.y, wide.y ) );
	// ( how far to the nearest joint; corners are worn round )
	let to = vec2f( min( one.y, one.z ) * size.x, min( row.y, row.z ) * size.y );
	let worn = 0.05 * ( 0.4 + loose ) * o.lot.y;
	let edge = min( min( to.x, to.y ), ( to.x + to.y - worn ) * 0.7 ) + 0.012 * loose * ( mess( at * 7.3 ) - 0.5 ) * 2;
	let sees = max( select( wide.y, wide.x, to.x < to.y ), 0.004 );
	o.joint = mix( seam * ( 1 / size.x + 1 / size.y ), within( edge - 0.5 * seam, sees ), o.left );
	o.tilt = ( o.lot.xz - 0.5 ) * 0.05 * ( 0.3 + loose ) * o.left;
	// ( their edges are rounded off )
	let round = smoothstep( 0.06, 0.0, edge ) * ( 1 - smoothstep( 0.02, 0.07, sees ) ) * 0.35;
	o.tilt += select( vec2f( 0, select( 1.0, -1.0, row.y > row.z ) ), vec2f( select( 1.0, -1.0, one.y > one.z ), 0 ), to.x < to.y ) * round;
	return o;

}
/** Stones laid side by side. `along`, `across`: which ways their rows and they themselves run in the world. */
fn stonesAt( f: Foot, at: vec2f, across: vec2f, along: vec2f, size: vec2f, loose: f32, seam: f32, tone: vec3f, seed: i32 ) -> Lain {

	let s = slabAt( at, size, loose, seam, vec2f( footOn( f, across ), footOn( f, along ) ), seed );
	let old = wanderSeen( f.at + 33, 3.7, f.wide );
	var c = tone * ( 1 + ( 0.5 * ( s.lot.x - 0.5 ) + 0.1 * ( s.lot.y - 0.5 ) ) * s.left * ( 0.5 + loose ) );
	c = mix( c, c * vec3f( 1.1, 1.0, 0.86 ), s.lot.z * s.left );
	c *= 1 + 0.16 * old + 0.12 * wanderSeen( f.at, 0.5, f.wide );
	var bump = across * s.tilt.x + along * s.tilt.y;
	if ( f.near > 0 ) { let g = grainOf( LIME, f.at, f.dx, f.dy ); bump += 0.4 * f.near * g.xy; c *= mix( 1.0, g.z, 0.55 * f.near ); }
	// ( earth in the joints, and moss where nobody treads )
	let moss = f.lives * smoothstep( 0.1, 0.6, old + 0.2 * loose );
	let filled = mix( vec3f( 0.085, 0.07, 0.05 ), vec3f( 0.06, 0.085, 0.022 ), moss );
	c = mix( c, filled, s.joint * 0.9 );
	c = mix( c, c * vec3f( 0.78, 0.92, 0.62 ), 0.55 * moss * loose );
	return Lain( 1, c, bump, mix( mix( 0.62, 0.5, s.lot.y ), 0.95, s.joint ), 1 - 0.45 * s.joint, 0.15 * moss * s.joint, 0 );

}

const WORN_STONE = vec3f( 0.215, 0.202, 0.175 );
fn wayAt( f: Foot, kind: u32, k: u32 ) -> Lain {

	let r = onWay( k, f.at );
	let wide = footOn( f, r.out );
	let ragged = EATS * wanderSeen( f.at, 1.3, f.wide );
	let seed = i32( r.lot * 50000 );
	if ( kind <= ROAD ) {

		// ( a narrow one is not eaten away as far )
		let eaten = ragged * clamp( 0.3 + 0.35 * r.half, 0.0, 1.0 );
		let cover = within( r.far + eaten + 0.05, max( wide, 0.09 ) );
		if ( cover <= 0 ) { return Lain(); }
		var out = earthAt( f, 0.12 );
		// ( trodden deepest in the middle; at its edge the earth has been pushed up )
		let rim = smoothstep( -0.42, -0.12, r.far + eaten ) * staysOf( 0.5, wide );
		out.bump += r.out * 0.34 * rim;
		out.colour *= 1 - 0.22 * rim;
		out.cover = cover;
		if ( kind == ROAD ) {

			let sees = footOn( f, vec2f( -r.way.y, r.way.x ) );
			let x = cartAt( r );
			let ruts = between( abs( x ), WHEELS - 0.5 * RUT, WHEELS + 0.5 * RUT, max( sees, 0.1 ) );
			let side = ( abs( x ) - WHEELS ) / ( 0.5 * RUT );
			out.bump += vec2f( -r.way.y, r.way.x ) * sign( r.right ) * sign( x ) * clamp( side, -1.0, 1.0 ) * 0.42 * ruts * staysOf( RUT, sees );
			// ( low places hold the rain: the earth there is dark, and nearly as smooth as water )
			let low = ruts * smoothstep( 0.12, 0.42, wanderSeen( f.at + 400, 7.7, f.wide ) );
			out.colour *= mix( vec3f( 1 ), vec3f( 0.8, 0.77, 0.73 ), ruts );
			out.colour *= mix( vec3f( 1 ), vec3f( 0.5, 0.46, 0.42 ), low );
			out.rough = mix( out.rough, 0.22, low );
			out.level = 0.8 * low * staysOf( RUT, sees );
			out.cover *= 1 - 0.85 * greenOn( r, f.at, max( sees, 0.1 ) );

		}
		return out;

	}
	let across = vec2f( -r.way.y, r.way.x );
	let at = vec2f( r.right, r.along );
	if ( kind == PAVED ) {

		// ( each row ends where its last stone does, and here and there one has gone )
		const LOOSE = 0.55; const DEEP = 0.78;
		let row = lots( vec2i( i32( pieceOf( r.along / DEEP, seed, 0.5 * LOOSE ).x ), seed + 9 ) );
		let left = staysOf( 0.9, f.wide );
		let gone = ( 0.1 + 0.28 * ( row.x - 0.5 ) + step( 0.9, row.y ) * 0.35 ) * left + 0.3 * ragged;
		let cover = within( r.far + gone, wide );
		// ( beside them goes a strip of trodden earth )
		var beside = Lain();
		let trodden = within( r.far + 1.4 * ragged - 0.35, max( wide, 0.1 ) );
		if ( trodden > 0 && cover < 1 ) { beside = earthAt( f, 0.3 ); beside.cover = trodden; }
		if ( cover <= 0 ) { return beside; }
		var out = stonesAt( f, at, across, r.way, vec2f( 1.25, DEEP ), LOOSE, 0.035, WORN_STONE, seed );
		out.cover = cover;
		// ( polished where everybody walks )
		out.rough -= 0.12 * smoothstep( 0.8, 0.1, abs( r.right ) / r.half ) * ( 1 - f32( out.rough > 0.9 ) );
		return layOver( out, beside );

	}
	// a city's avenue: a raised strip in the middle, the two ways of the carts, gutters, and where people walk at its sides
	let sees = footOn( f, across );
	let x = abs( r.right );
	let middle = clamp( 0.2 * r.half, 1.2, 4.0 );
	let walks = r.half - clamp( 0.16 * r.half, 1.0, 2.6 );
	const CURB = 0.26; const GUTTER = 0.4;
	var tone = WORN_STONE * 0.8;
	var size = vec2f( 1.1, 0.6 );
	if ( x < middle ) { tone = WORN_STONE * vec3f( 1.3, 1.26, 1.2 ); size = vec2f( 2 * middle / max( 1.0, round( 2 * middle / 1.5 ) ), 1.05 ); }
	else if ( x > walks ) { tone = WORN_STONE * 1.06; size = vec2f( 0.62, 0.62 ); }
	var out = stonesAt( f, at + vec2f( select( 0.0, 0.5 * size.x, x < middle ), 0 ), across, r.way, size, 0.1, 0.022, tone, seed );
	// ( the pixel may see more than one of them )
	let inner = between( x, 0.0, middle, sees );
	let outer = between( x, walks, 1e3, sees );
	let mean = WORN_STONE * ( 0.8 + 0.46 * inner + 0.26 * outer );
	out.colour *= mix( vec3f( 1 ), mean / tone, smoothstep( 0.3, 1.2, sees ) );
	// ( wheels have worn two darker, smoother bands into each side )
	let lane = 0.5 * ( middle + walks );
	let worn = between( abs( x - lane ), WHEELS - 0.25, WHEELS + 0.25, max( sees, 0.2 ) );
	out.colour *= 1 - 0.16 * worn;
	out.rough -= 0.1 * worn;
	let curbs = between( x, middle - 0.5 * CURB, middle + 0.5 * CURB, sees ) + between( x, walks - 0.5 * CURB, walks + 0.5 * CURB, sees );
	let ends = linesIn( r.along, 1.3, 0.02, footOn( f, r.way ) );
	out.colour = mix( out.colour, WORN_STONE * 1.45 * ( 1 - 0.6 * ends ), min( curbs, 1.0 ) );
	// ( the side of a curb looks at the carts )
	let steps = between( x, middle + 0.25 * CURB, middle + 0.5 * CURB, max( sees, 0.03 ) ) * -1.0 + between( x, walks - 0.5 * CURB, walks - 0.25 * CURB, max( sees, 0.03 ) );
	out.bump += across * sign( r.right ) * steps * 1.3;
	let gutter = between( x, walks - 0.5 * CURB - GUTTER, walks - 0.5 * CURB, sees ) + 0.5 * between( x, middle + 0.5 * CURB, middle + 0.5 * CURB + 0.2, sees );
	out.colour *= 1 - 0.55 * gutter;
	out.open *= 1 - 0.35 * gutter;
	out.cover = within( r.far, wide );
	return out;

}

/** how much of its ground a crop hides */
fn hidesOf( crop: u32 ) -> f32 { var all = array<f32, 9>( 0.0, 0.34, 0.92, 0.95, 0.4, 0.8, 0.95, 0.95, 0.7 ); return all[ crop ]; }

fn plotAt( f: Foot, k: u32 ) -> Lain {

	let q = inPlot( k, f.at );
	let kind = u32( shapes[ 2 * k + 1 ].z );
	let wide = footOn( f, q.out );
	let ragged = EATS * wanderSeen( f.at, 1.3, f.wide );
	let right = outOf( vec2f( 1, 0 ), q.turn );
	let front = outOf( vec2f( 0, 1 ), q.turn );
	if ( kind == CLEAR ) {

		// ( nobody has laid anything here, trees are only kept off: it is painted as far as its blades are seen, so that no brown floor of a wood lies under them,
		// and past that the land is what it is, or every clearing would be a green patch with a rim )
		let cover = smoothstep( 0.6, -3.5, q.far + 4 * ragged + 2.4 * wanderSeen( f.at, 7.0, f.wide ) ) * ( 1 - smoothstep( 60.0, 190.0, f.far ) );
		if ( cover <= 0 ) { return Lain(); }
		var out = keptAt( f );
		out.cover *= cover;
		return out;

	}
	if ( kind == YARD ) {

		let cover = within( q.far + 1.5 * ragged, max( wide, 0.12 ) );
		if ( cover <= 0 ) { return Lain(); }
		var out = earthAt( f, 0.05 );
		out.cover = cover * ( 1 - 0.6 * smoothstep( 0.2, 0.5, wanderSeen( f.at + 55, 3.1, f.wide ) ) );
		return out;

	}
	if ( kind == PAVING ) {

		var out = stonesAt( f, q.at, right, front, vec2f( 0.72, 0.72 ), 0.06, 0.02, WORN_STONE * 1.05, i32( q.lot * 50000 ) );
		// ( a border of long stones goes round it )
		let border = within( -q.far - 0.38, wide );
		let line = between( -q.far, 0.37, 0.4, wide );
		out.colour = mix( out.colour, WORN_STONE * 1.25, 0.75 * border ) * ( 1 - 0.5 * line );
		out.cover = within( q.far, wide );
		return out;

	}
	if ( kind == HERBS ) {

		let cover = within( q.far + ragged, max( wide, 0.1 ) );
		if ( cover <= 0 ) { return Lain(); }
		let b = bedOf( q );
		let turned = q.half.x > q.half.y;
		let sees = vec2f( footOn( f, select( right, front, turned ) ), footOn( f, select( front, right, turned ) ) );
		let bed = within( abs( b.x ) - 0.5 * BED, sees.x ) * within( abs( b.y ) - 0.5 * LONG, sees.y );
		let inside = within( abs( b.x ) - 0.5 * BED + 0.06, sees.x ) * within( abs( b.y ) - 0.5 * LONG + 0.06, sees.y );
		let share = BED * LONG / ( BEDS * LONGS );
		let left = staysOf( BEDS, sees.x );
		let own = lots( vec2i( b.zw ) + vec2i( i32( q.lot * 9999 ), 3 ) );
		var out = earthAt( f, 0.15 );
		let soil = vec3f( 0.085, 0.062, 0.042 ) * ( 1 + 0.5 * wanderSeen( f.at, 0.35, f.wide ) );
		var green = herbColour( own.x );
		let grown = ( 1 - 0.8 * bladesOf( f, HERB ) ) * ( 0.5 + 0.4 * own.y ) * mix( 1.0, 0.4 + 1.2 * mess( f.at / 0.16 ), staysOf( 0.25, f.wide ) );
		let fine = 1 - smoothstep( 0.02, 0.12, f.wide );
		if ( fine > 0 ) { let t = takeLayer( TURF, f.at, f.dx, f.dy ); green *= mix( vec3f( 1 ), clamp( t.colour / layers[ TURF ].mean, vec3f( 0.25 ), vec3f( 2.2 ) ), 0.85 * fine ); out.bump = mix( out.bump, 0.8 * t.slope, inside * fine ); }
		let held = mix( soil, green, clamp( grown, 0.0, 1.0 ) );
		let boards = mix( vec3f( 0.2, 0.145, 0.095 ), vec3f( 0.26, 0.22, 0.17 ), own.z );
		let bedded = mix( held, boards, clamp( bed - inside, 0.0, 1.0 ) );
		out.colour = mix( out.colour, bedded, mix( share, bed, left ) );
		out.through = 0.4 * clamp( grown, 0.0, 1.0 ) * bed;
		out.open *= 1 - 0.35 * between( abs( b.x ), 0.5 * BED, 0.5 * BED + 0.12, sees.x );
		out.cover = cover;
		return out;

	}
	let c = fieldOf( q, kind, f.at );
	let sees = footOn( f, c.out );
	let row = select( right, front, c.turned );
	let along = select( front, right, c.turned );
	let apart = rowsOf( c.crop );
	let over = footOn( f, row );
	let left = staysOf( apart, over );
	let wave = -cos( 6.2831853 * c.at.x / apart );
	let rise = sin( 6.2831853 * c.at.x / apart );
	let hides = hidesOf( c.crop );
	// ( no field is as good in every place )
	let well = 1 + 0.2 * wanderSeen( f.at + 77, 19.0, f.wide ) + 0.12 * wanderSeen( f.at, 2.7, f.wide );
	var leaves = cropColour( c.crop, c.lot.y ) * well;
	// ( near by it is made of leaves, as turf is )
	let fine = 1 - smoothstep( 0.02, 0.12, f.wide );
	if ( fine > 0 && c.crop != 0 ) { let t = takeLayer( TURF, f.at, f.dx, f.dy ); leaves *= mix( vec3f( 1 ), clamp( t.colour / layers[ TURF ].mean, vec3f( 0.3 ), vec3f( 2 ) ), 0.75 * fine ); }
	let tufts = staysOf( 0.24, f.wide );
	if ( kind == PADDY ) {

		// a low bank of earth with grass on it, and water up to its foot
		const BANK = 0.38;
		let bank = within( c.edge - BANK, max( sees, 0.05 ) );
		let inPlotNow = within( q.far, max( wide, 0.1 ) );
		// ( the sky lies in the water; where it is shallow its mud is seen )
		let murk = 0.5 + 0.5 * wanderSeen( f.at, 6.1, f.wide );
		var out = Lain( 1, mix( vec3f( 0.05, 0.044, 0.03 ), vec3f( 0.1, 0.085, 0.052 ), murk ), vec2f( 0 ), 0.055, 1, 0, 1 );
		if ( c.crop != 0 ) {

			var plants = hides;
			if ( c.crop == SEEDLINGS ) {

				// ( each tuft by itself, set out in rows )
				let g = abs( fract( c.at / vec2f( apart, 0.24 ) ) - 0.5 ) * vec2f( apart, 0.24 );
				plants = mix( hides, within( length( g ) - 0.055 - 0.03 * c.lot.z, max( f.wide, 0.03 ) ), min( tufts, left ) );

			} else { plants = hides * mix( 1.0, 0.75 + 0.45 * ( 0.5 + 0.5 * wave ), left ); }
			plants = min( plants, 1.0 ) * ( 1 - 0.85 * bladesOf( f, c.crop ) );
			out.colour = mix( out.colour, leaves, plants );
			out.rough = mix( out.rough, 0.7, sqrt( plants ) );
			out.through = 0.5 * plants;
			out.level = mix( 1.0, 0.6, plants );
			out.open = 1 - 0.4 * plants * left * ( 0.5 - 0.5 * wave );

		}
		var banked = earthAt( f, 0.4 );
		// ( most of a bank is grass )
		var grass = keptAt( f );
		grass.cover *= 0.45 + 0.3 * smoothstep( -0.2, 0.3, wanderSeen( f.at, 1.7, f.wide ) );
		banked = layOver( grass, banked );
		banked.bump += c.out * 0.6 * smoothstep( BANK + 0.12, BANK - 0.18, c.edge ) * smoothstep( 0.05, 0.25, c.edge ) * staysOf( 0.6, sees );
		out.cover = ( 1 - bank ) * inPlotNow;
		banked.cover *= bank * inPlotNow;
		// ( the wet edge of the mud )
		out.colour *= 1 - 0.3 * between( c.edge, BANK, BANK + 0.16, max( sees, 0.05 ) );
		return layOver( out, banked );

	}
	// ---- ploughed
	let cover = within( 0.5 + 0.7 * ragged - c.edge, max( sees, 0.1 ) );
	// ( round it a strip of grass is left )
	var round = Lain();
	if ( cover < 1 ) { round = keptAt( f ); round.cover *= within( q.far, max( wide, 0.15 ) ); }
	if ( cover <= 0 ) { return round; }
	var out = earthAt( f, 1.0 );
	out.bump += row * rise * 0.5 * left * ( 1 - 0.6 * hides );
	out.colour *= 1 + 0.28 * wave * left;
	out.open *= 1 - 0.25 * ( 0.5 - 0.5 * wave ) * left;
	if ( c.crop != 0 ) {

		// ( they stand on the ridges )
		let filled = mix( hides, smoothstep( 0.0, 0.5, hides - 0.5 + 0.5 * wave + ( 0.5 * ( mess( f.at / 0.14 ) - 0.5 ) + 0.3 * ( mess( f.at / 0.43 ) - 0.5 ) ) * tufts ), left ) * ( 1 - 0.75 * bladesOf( f, c.crop ) );
		out.colour = mix( out.colour, leaves * mix( 1.0, 0.8 + 0.28 * wave, left ), filled );
		out.rough = mix( out.rough, 0.75, filled );
		out.through = 0.45 * filled;
		out.bump = mix( out.bump, row * rise * 0.35 * left, filled );

	}
	out.cover = cover;
	return layOver( out, round );

}

/** What people have made of a place: the plots, and the ways over them. No cover: nothing. */
fn workedAt( at: vec3f, n: vec3f, dx: vec3f, dy: vec3f, wide: f32, near: f32, far: f32, lives: f32 ) -> Lain {

	var out = Lain();
	let f = foundAt( at.xz, EATS + 0.25 + 0.5 * min( wide, WIDEST ) );
	if ( ! f.any ) { return out; }
	let foot = Foot( at.xz, dx.xz, dy.xz, wide, near, far, lives );
	var high = NOWHERE;
	for ( var w = 0u; w < 4; w ++ ) { if ( f.ways[ w ] != NOWHERE && f.far[ w ] < -EATS - 0.5 * wide - 0.1 && w >= PAVED ) { high = w; } }
	if ( high == NOWHERE ) {

		if ( f.under != NOWHERE ) { out = plotAt( foot, f.under ); }
		if ( f.top != NOWHERE ) { out = layOver( plotAt( foot, f.top ), out ); }
		// ( nobody works a wall )
		out.cover *= workable( n.y );
		high = 0;

	}
	for ( var w = high; w < 4; w ++ ) { if ( f.ways[ w ] != NOWHERE ) { out = layOver( wayAt( foot, w, f.ways[ w ] ), out ); } }
	return out;

}
