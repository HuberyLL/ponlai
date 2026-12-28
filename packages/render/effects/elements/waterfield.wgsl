// needs: common.wgsl, waterknots.wgsl, and `pieces`, all of them
// How far a place is from the water: from the nearest strand of it, and where strands come close to one another from the skin
// that they have together, for water runs into one. Negative inside. Places are told from the eye, so that they are exact.
struct Piece {
	a: vec3f, wideA: f32,         // the curve, a + b t + c t t from its beginning to its end, and how thick and how broad it is on the way
	b: vec3f, wideB: f32,
	c: vec3f, wideC: f32,
	middle: vec3f, far: f32,      // a ball that holds all of it, with what it may run together with
	broadA: f32, broadB: f32, beadsA: f32, beadsB: f32,
	onA: f32, onB: f32,           // how far along it is, as the water counts
	long: f32, parted: u32,       // how long it is; how far it has parted at both ends, half of how steep its small waves are, and which sort of water it is
	acrossA: u32, acrossB: u32,   // the way in which it lies flat at both (`foldedAs`)
	skin: u32, strand: u32,       // how much of its skin is foam, how much of a pixel it fills, how much air is in it, and what it is where it goes to its sides (`madeAs`); which strand it is of, and from the 16th bit on which of its own event's
}
/** What a piece is where it goes to its sides (waterknots.wgsl `made`), and which sort of water. */
fn madeAs( i: u32 ) -> u32 { return pieces[ i ].skin >> 24; }
fn sortAt( i: u32 ) -> u32 { return pieces[ i ].parted >> 24; }
/** Any number, its own. */
fn lotOf( i: u32 ) -> f32 { return f32( pieces[ i ].strand >> 16 ); }

/** The way in which a piece lies flat, so far along it, square to the way it goes there. */
fn acrossAt( i: u32, t: f32, goes: vec3f ) -> vec3f {

	let turned = mix( facesAs( pieces[ i ].acrossA ), facesAs( pieces[ i ].acrossB ), t );
	return normalize( turned - goes * dot( turned, goes ) + vec3f( 1e-9, 0, 0 ) );

}

/** How far off the skin is, and how thick the water is there. */
struct Near { off: f32, wide: f32 }

/** A smaller distance of two, rounded where they are alike over so far (cubic, so that a skin bends without a kink). */
fn joined( a: Near, b: Near ) -> Near {

	let over = max( JOINS * min( a.wide, b.wide ), 1e-6 );
	let both = max( over - abs( a.off - b.off ), 0 ) / over;
	return Near( min( a.off, b.off ) - both * both * both * over / 6, mix( a.wide, b.wide, smoothstep( - 0.5, 0.5, ( a.off - b.off ) / over ) ) );

}

/** How far along its curve a piece is nearest to a place: as on the straight line, and from there two steps. */
fn nearestOn( i: u32, p: vec3f ) -> f32 {

	let from_ = p - pieces[ i ].a;
	let b = pieces[ i ].b;
	let c = pieces[ i ].c;
	let chord = b + c;
	var t = clamp( dot( from_, chord ) / max( dot( chord, chord ), 1e-12 ), 0, 1 );
	for ( var k = 0; k < 2; k ++ ) {

		let off = ( c * t + b ) * t - from_;
		let goes = b + 2 * t * c;
		let steep = dot( goes, goes );
		t = clamp( t - dot( off, goes ) / max( steep + 2 * dot( off, c ), 0.3 * steep + 1e-12 ), 0, 1 );

	}
	return t;

}

/** One piece alone: what is told is never more than how far off it is. */
fn offPiece( i: u32, p: vec3f ) -> Near {

	let from_ = p - pieces[ i ].a;
	let ends = unpack4x8unorm( pieces[ i ].parted );
	if ( madeAs( i ) == LUMP ) {

		let far = max( length( from_ ), 1e-6 );
		let one = facesAs( pieces[ i ].acrossA );
		let two = facesAs( pieces[ i ].acrossB );
		let square = normalize( two - one * dot( one, two ) );
		let stands = bulged( from_ / far, one, square );
		let swings = dot( drawnOut( from_ / far, one, square ), vec2f( pieces[ i ].beadsA, pieces[ i ].beadsB ) );
		return Near( ( far - pieces[ i ].wideB - pieces[ i ].broadA * stands.x + pieces[ i ].broadB * stands.y - swings ) * 0.84, pieces[ i ].wideB );

	}
	let b = pieces[ i ].b;
	let c = pieces[ i ].c;
	let t = nearestOn( i, p );
	let off = from_ - ( c * t + b ) * t;
	let goes = normalize( b + 2 * t * c + vec3f( 0, 1e-9, 0 ) );
	let wide = max( mix( pieces[ i ].wideA, pieces[ i ].wideC, t ) + 2 * t * ( 1 - t ) * ( pieces[ i ].wideB - 0.5 * ( pieces[ i ].wideA + pieces[ i ].wideC ) ), 0 );
	let broad = mix( pieces[ i ].broadA, pieces[ i ].broadB, t );
	let z = dot( off, goes );
	let parted = mix( ends.x, ends.y, t );
	if ( parted > 0 ) {

		// beads on a thread that thins out between them until there is none
		let bead = mix( pieces[ i ].beadsA, pieces[ i ].beadsB, t );
		let apart = pieces[ i ].long / max( pieces[ i ].beadsB - pieces[ i ].beadsA, 1e-4 );
		// (no two of them are alike)
		let lot = fract( ( round( bead ) + 7.3 * lotOf( i ) ) * 0.618034 );
		let along = ( bead - round( bead ) + 0.3 * ( lot - 0.5 ) * parted ) * apart + z;
		let round_ = length( off - goes * z );
		let ball = wide * mix( 1.0, 1.2 + 1.0 * fract( 7.7 * lot ), parted );
		let longer = mix( clamp( 0.6 * apart, ball, 1.5 * ball ), ball, smoothstep( 0.0, 0.8, parted ) );
		let shrunk = vec2f( round_, along * ball / longer );
		let drop = Near( ( length( shrunk ) - ball ) * mix( 0.7, 1.0, parted ), ball );
		let thread = wide * ( 1 - 1.15 * smoothstep( 0.0, 0.9, parted ) );
		// (it is round at its ends too: a short piece of a thick one would else be a slab of it)
		return joined( Near( length( off ) - thread + select( 0.0, 0.02, thread <= 0 ), max( thread, 0 ) ), drop );

	}
	// a rope is not round but rounded: two ribs run along it, and three, and turn as it does, the higher the more it ripples. The farther it goes to its sides, the thinner
	// it is between them: a veil with a rim round it, never quite flat; or it is domed and lies on something
	let across = acrossAt( i, t, goes );
	let x = dot( off, across );
	let y = dot( off, cross( goes, across ) );
	let flat_ = smoothstep( 0.2, 2.5, broad / max( wide, 1e-6 ) );
	let r = max( length( vec2f( x, y ) ), 1e-6 );
	let ribs = ( 0.13 * ( x * x - y * y ) / ( r * r ) + 0.09 * x * ( x * x - 3 * y * y ) / ( r * r * r ) ) * ( ( 1 - flat_ ) * 2 * ends.z );
	let rim = select( 1.0, 0.0, madeAs( i ) == DOMED || madeAs( i ) == SMEARED );
	let bent = 0.3 * flat_ * rim * ( x * x / max( broad, 1e-5 ) - 0.33 * broad );
	let k = min( abs( x ) / max( broad, 1e-5 ), 1 );
	let thick = wide * ( 1 + ribs ) * ( 1 - flat_ * mix( 0.9 * k * k, 0.78 * smoothstep( 1.0, 0.5, k ), rim ) );
	if ( madeAs( i ) == PIERCED && flat_ > 0.6 ) {

		// (one hole in each stretch of it so long, metres, large or none)
		const STRETCH = 0.13;
		let on = mix( pieces[ i ].onA, pieces[ i ].onB, t ) + z;
		let cell = floor( on / STRETCH );
		let lot = fract( vec3f( 0.618034, 0.754878, 0.569840 ) * ( cell + 7.3 * lotOf( i ) ) );
		let round_ = broad * ( mix( - 0.5, 0.62, lot.x ) - 1.5 * ( 1 - flat_ ) );
		let off_ = length( vec2f( on - ( cell + 0.5 + 0.3 * ( lot.y - 0.5 ) ) * STRETCH, x - 0.7 * broad * ( 2 * lot.z - 1 ) ) ) - round_;
		let edge = 0.7 * wide;
		let rimmed = thick + 0.8 * edge * exp( - ( off_ - edge ) * ( off_ - edge ) / ( edge * edge ) ) * smoothstep( 0.0, 0.004, round_ );
		return Near( max( length( vec3f( max( abs( x ) - broad, 0 ), y - bent, z ) ) - rimmed, - off_ ) * 0.7, thick );

	}
	return Near( ( length( vec3f( max( abs( x ) - broad, 0 ), y - bent, z ) ) - thick ) * 0.86, thick );

}
