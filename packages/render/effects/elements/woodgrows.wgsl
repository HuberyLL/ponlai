// needs: common.wgsl, shape.wgsl, breeze.wgsl, wood.wgsl
// Where all of the wood is at a second: the nodes of its stems, its tendrils, its leaves and its flowers.
@group( 0 ) @binding( 0 ) var<uniform> now: vec4f;                    // x: the second
@group( 0 ) @binding( 1 ) var<storage, read> stems: array<Stem>;
@group( 0 ) @binding( 2 ) var<storage, read> whose: array<u32>;       // which stem each node is of; or of each tendril and leaf that, and which one it is on it
@group( 0 ) @binding( 3 ) var<storage, read_write> nodes: array<Node>;
@group( 0 ) @binding( 4 ) var<storage, read_write> leaves_: array<Leaf>;
@group( 0 ) @binding( 5 ) var<storage, read> trodden: array<vec4f>;   // the ways found beforehand, two rows to a point (WoodWays.ts)

/** A point of a way found beforehand, in the shape's own room: beside the point of the shape's lines that it was nearest to. */
fn troddenAt( f: Form, n: u32, moment: u32 ) -> Bead {

	let a = trodden[ n * 2 ];
	let b = trodden[ n * 2 + 1 ];
	let k = f.points + moment * f.lines * f.long + u32( a.x );
	let one = beadOf( k );
	let along = normalize( beadOf( k + 1 ).at - one.at );
	let up = square( one.off, along );
	let side = cross( along, up );
	return Bead( one.at + along * a.y + up * a.z + side * a.w, along * b.x + up * b.y + side * b.z );

}

/** How far below its place on such a way a stem still is, over the length of the shape's own metre: an arch of a root lies under the ground until the tip has passed, and then heaves out of it, a little higher than it stays. */
fn lowAt( s: Stem, x: f32, second: f32 ) -> f32 {

	let over = overAt( s, x );
	let since = max( second - laidAt( s, x ), 0 );
	return select( 0.0, ( over - min( over, - 0.1 ) ) * exp( - 13 * since ) * cos( 11 * since ), over < 10 );

}

/** The place on such a way, so far from its beginning. */
fn trodAt( s: Stem, f: Form, x: f32, second: f32 ) -> Spot {

	let now = standing( f, s.copy, second );
	let k = clamp( x * s.along, 0, s.treads - 0.001 );
	let i = u32( k );
	let t = k - f32( i );
	let from_ = s.trod - 1;
	let m = clamp( ( second - f.from_ ) / max( f.moment, 1e-6 ), 0, f32( f.moments - 1 ) );
	var p: array<Bead, 4>;
	for ( var j = 0u; j < 4; j ++ ) {

		let n = from_ + clamp( i + j, 1u, u32( s.treads ) + 1 ) - 1;
		p[ j ] = troddenAt( f, n, u32( m ) );
		if ( fract( m ) > 0 && u32( m ) + 1 < f.moments ) { let q = troddenAt( f, n, u32( m ) + 1 ); p[ j ] = Bead( mix( p[ j ].at, q.at, fract( m ) ), mix( p[ j ].off, q.off, fract( m ) ) ); }

	}
	// (a curve through the points, so that it has no corners)
	let u = 0.5 * ( p[ 2 ].at - p[ 0 ].at );
	let v = 0.5 * ( p[ 3 ].at - p[ 1 ].at );
	let d = p[ 2 ].at - p[ 1 ].at;
	let at = p[ 1 ].at + t * ( u + t * ( ( 3 * d - 2 * u - v ) + t * ( u + v - 2 * d ) ) ) - vec3f( 0, lowAt( s, x, second ), 0 );
	let along = u + t * ( 2 * ( 3 * d - 2 * u - v ) + t * 3 * ( u + v - 2 * d ) );
	return Spot( vec4f( at, 1 ) * now, normalize( vec4f( mix( p[ 1 ].off, p[ 2 ].off, t ), 0 ) * now ), normalize( vec4f( along, 0 ) * now ), at );

}

/** How high over the ground a stem is, so far from its foot, if it goes through that; else a lot. */
fn overAt( s: Stem, x: f32 ) -> f32 {

	if ( s.trod == 0 ) { return 100.0; }
	let k = clamp( x * s.along, 0, s.treads - 0.001 );
	let n = s.trod - 1 + u32( k );
	return mix( trodden[ n * 2 + 1 ].w, trodden[ n * 2 + 3 ].w, fract( k ) );

}

/** The place of the shape that holds a stem so far from its foot: on a way of its own, on one of the shape's lines, or between two of them where it winds round. */
fn heldAt( s: Stem, f: Form, x: f32, second: f32 ) -> Spot {

	let far = max( x, 0 );
	if ( s.trod > 0 ) { return trodAt( s, f, far, second ); }
	if ( s.winds == 0 ) { return spotOf( f, s.line_, s.sets, far * s.along, s.copy, second ); }
	let l = f32( s.line_ ) + ( s.winds * far ) % f32( f.lines ) + f32( f.lines );
	let i = floor( l );
	let a = spotOf( f, u32( i ) % f.lines, s.sets, far * s.along, s.copy, second );
	let b = spotOf( f, ( u32( i ) + 1 ) % f.lines, s.sets, far * s.along, s.copy, second );
	let t = l - i;
	return Spot( mix( a.at, b.at, t ), normalize( mix( a.off, b.off, t ) ), normalize( mix( a.along, b.along, t ) ), a.own );

}

/** The way a stem takes: where it is so far from its foot, and which way is off the shape and along it there. */
struct Way_ { at: vec3f, off: vec3f, along: vec3f }
fn wayAt( s: Stem, f: Form, x: f32, tip: f32, time: f32 ) -> Way_ {

	let p = heldAt( s, f, x, min( time, laidAt( s, x ) + s.clings ) - s.lags );
	let side = cross( p.along, p.off );
	let who = vec2u( s.own, 7 );
	let wide = wavering( x * 2.3, who );
	let near = wavering( x * 9.1 + 0.4, who + 1 );
	let turn = s.phase + s.turns * x + 0.7 * wide.z;
	// (those that end in a bud together come together there)
	let round = s.round * ( 1 + 0.45 * wide.x + 0.15 * near.z ) * ( 1 - 0.9 * ( 1 - min( s.rolls, 1 ) ) * smoothstep( 0.4, 1.0, x / s.reaches ) );
	let by = s.strays * ( wide.xy + 0.22 * near.xy );
	// (the tip has nothing to hold on to yet: it lifts itself off and goes round in search of something)
	let free = 1 - clamp( ( tip - x ) / ( 3.2 * s.crook ), 0, 1 );
	let lot = chances( vec3u( who, 1 ), 0 );
	let seeks = min( s.rolls, 1 ) * s.crook * free * free * vec2f( 0.85 + 0.3 * cos( 2.6 * time + 6.28 * lot.x ), 0.5 * sin( 2.6 * time + 6.28 * lot.x ) );
	let ends = s.lifts * s.ends * pow( smoothstep( 0.45, 1.0, x / s.reaches ), 2.0 );
	return Way_( p.at + p.off * ( s.high + round * cos( turn ) + by.x + seeks.x + ends ) + side * ( round * sin( turn ) + by.y + seeks.y ), p.off, p.along );

}

/** The same with the way it really goes there, and what is square to that and nearest to off the shape. */
fn placeAt( s: Stem, f: Form, x: f32, tip: f32, time: f32 ) -> Way_ {

	let h = 0.5 * s.gap;
	let p = wayAt( s, f, x, tip, time );
	let a = wayAt( s, f, max( x - h, 0 ), tip, time );
	let b = wayAt( s, f, x + h, tip, time );
	let goes = normalize( b.at - a.at + p.along * 1e-6 );
	return Way_( p.at, square( p.off, goes ), goes );

}

@compute @workgroup_size( 64 ) fn stand( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= u32( now.y ) ) { return; }
	let which = whose[ id.x ];
	let s = stems[ which ];
	let f = formOf( s.form );
	let time = now.x;
	let i = id.x - s.first;
	let tip = grownBy( s, time );
	let last = s.many - TIP - 1;                       // the last before the rolled tip
	let foot = f32( s.begin + last ) * s.gap;
	let k = min( i, last );
	let x = f32( s.begin + k ) * s.gap;
	let p = placeAt( s, f, x, tip, time );
	var n = Node( p.at, 0, p.off, 0, p.along, 0, x, 0, which, 0 );
	if ( i > last ) {

		// the tip is rolled up as a fern's is, the tighter the nearer its end, and unrolls as it goes on
		let lot = chances( vec3u( s.own, 11, s.form ), 0 );
		let part = f32( i - last ) / f32( TIP );
		let rests = max( time - s.begins - s.takes, 0 );
		let rolls = s.rolls * mix( 0.9 + 6 * lot.x * lot.x, 8.5 + 3 * lot.y, exp( - rests / 0.8 ) );
		let aside = turned( p.off, p.along, ( 2 * lot.z - 1 ) * 1.1 );
		let about = cross( p.along, aside );
		let step_ = max( tip - foot, 1e-4 ) / f32( 2 * TIP );
		var a = 0.0;
		for ( var j = 0u; j < 2 * ( i - last ); j ++ ) {

			a = rolls * pow( ( f32( j ) + 0.5 ) / f32( 2 * TIP ), 2.1 );
			n.at += step_ * ( p.along * cos( a ) + aside * sin( a ) );

		}
		a = rolls * pow( part, 2.1 );
		n.goes = p.along * cos( a ) + aside * sin( a );
		n.off = turned( p.off, about, a );
		n.far = mix( foot, tip, part );
		n.tip = part;

	}
	n.age = max( time - laidAt( s, n.far ), 0 );
	n.gone = goneAt( s, n.far, time );
	n.sap = sapAt( s, n.far, time ) * ( 1 - n.gone );
	// (green it is a third as thick as it will be, and stays so toward its end; it is drawn out thin at its foot, and ends in a bud)
	let bud = mix( 1 - 0.96 * n.tip * n.tip, 1 - 0.5 * n.tip + 0.55 * exp( - pow( ( n.tip - 0.93 ) / 0.05, 2.0 ) ), min( s.rolls, 1 ) );
	let slim = max( n.tip, s.tapers * s.ends * smoothstep( 0.55, 1.0, n.far / s.reaches ) );
	n.wide = s.thick * mix( 0.3, 1, smoothstep( 0.0, 1.3 * s.opens, n.age ) * ( 1 - 0.85 * slim ) ) * bud * smoothstep( 0.0, 1.0, ( n.far + 0.004 ) / ( mix( 5, 14, min( s.rolls, 1 ) ) * s.thick ) ) * ( 1 - 0.45 * n.gone ) * select( 1.0, 0.25, i == s.many - 1 );
	// (a root is thickest where it goes into the ground, and has pushed up soil round itself there)
	let over = overAt( s, n.far ) - lowAt( s, n.far, time );
	if ( over < 10 && s.thick > 0.01 ) {

		let soil = exp( - over * over / 0.002 ) * smoothstep( 0.0, 0.15, n.age );
		n.wide *= mix( 1.45, 0.8, smoothstep( 0.0, 0.2, over ) ) + 0.9 * soil;
		if ( soil > 0.02 ) { n.sap = - soil; }

	}
	nodes[ id.x ] = n;

}

/** So many nodes tell a tendril. */
const CURL = 40u;
/** The stem of a leaf is told with this if that is a flower, and the stem of a tendril if that is a clod of soil. */
const FLOWER = 65536u;

/** A clod of soil that flies where a root heaves out of the ground, falls back, lies there and crumbles. It is told as a tendril is: a short thick one, with soil all round. */
fn throws( i: u32, which: u32, s: Stem, f: Form, j: u32, time: f32 ) {

	let who = vec3u( j, 31, s.own );
	let a = chances( who, 0 );
	let b = chances( who, 1 );
	let c = chances( who, 2 );
	let x = mix( 0.4, 0.92, a.x ) * s.reaches;
	let high = overAt( s, x );
	let since = time - laidAt( s, x ) - 0.015;
	let p = heldAt( s, f, x, time );
	let up = mix( 2.2, 4.2, a.y ) * sqrt( clamp( high / 0.5, 0, 1.2 ) );
	let lands = up / 4.9;
	let flies = clamp( since, 0, lands );
	let turn = 6.28 * b.x;
	let wide = mix( 0.018, 0.05, a.z * a.z ) * smoothstep( 0.0, 0.04, since ) * smoothstep( lands + 1.0, lands + 0.4, since ) * step( 0.12, high );
	let middle = p.at + vec3f( cos( turn ), 0, sin( turn ) ) * ( mix( 0.3, 1.2, b.y ) * flies ) + vec3f( 0, lowAt( s, x, time ) - high + up * flies - 4.9 * flies * flies + 0.3 * wide, 0 );
	let about = normalize( c - 0.5 + vec3f( 0, 0, 1e-3 ) );
	let goes = turned( square( vec3f( 0.3, 1, 0.2 ), about ), about, ( 6 + 9 * b.z ) * flies );
	for ( var k = 0u; k < CURL; k ++ ) {

		let part = f32( k ) / f32( CURL - 1 );
		let along = 2 * part - 1;
		nodes[ i * CURL + k ] = Node( middle + goes * ( 1.25 * wide * along ), wide * sqrt( max( 1 - along * along, 0 ) ) * ( 1 + 0.3 * wavering( along * 2.3, who.xz ).x ), about, 1, goes, 0, 0.06 * along, select( 0.0, 1.0, k == CURL - 1 ), which, - 1 );

	}

}

@compute @workgroup_size( 16 ) fn curl( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= u32( now.z ) ) { return; }
	let which = whose[ id.x * 2 ] & ( FLOWER - 1 );
	let j = whose[ id.x * 2 + 1 ];
	let s = stems[ which ];
	let f = formOf( s.form );
	let time = now.x;
	if ( whose[ id.x * 2 ] >= FLOWER ) { throws( id.x, which, s, f, j, time ); return; }
	let who = vec3u( j, 13, s.own );
	let a = chances( who, 0 );
	let b = chances( who, 1 );
	let x = ( f32( j ) + 0.25 + 0.5 * a.x ) * s.leafs;
	let tip = grownBy( s, time );
	let age = time - laidAt( s, x + s.crook );
	let gone = goneAt( s, x, time );
	let p = placeAt( s, f, x, tip, time );
	// it shoots out, then rolls up from its end, and halfway along it turns the other way, as it must once both its ends are held
	let long = mix( 0.9, 2.1, a.y ) * s.long * smoothstep( 0.0, 0.45, age );
	let rolled = smoothstep( 0.35, 1.3, age );
	let step_ = long / f32( CURL - 1 );
	let side = cross( p.along, p.off );
	// (slowly it goes on feeling its way)
	let feels = 0.5 * vec2f( sin( 1.3 * time + 6.28 * b.y ), sin( 0.9 * time + 6.28 * b.z ) );
	let out = normalize( p.off * ( 0.5 + b.x + feels.x ) + side * ( select( - 1.0, 1.0, b.y < 0.5 ) * ( 0.4 + b.z ) + feels.y ) + p.along * 0.8 );
	var goes = normalize( p.along + 0.4 * out );
	var up = square( out, goes );
	var at = p.at;
	let tight = 1 / mix( 0.0032, 0.006, a.z );
	for ( var k = 0u; k < CURL; k ++ ) {

		let part = f32( k ) / f32( CURL - 1 );
		var n = Node( at, 0, up, age, goes, gone, x, 0.4 + 0.6 * part, which, 0.4 * sapAt( s, x + part * long, time ) * ( 1 - gone ) );
		n.wide = 0.0015 * mix( 1, 0.5, part ) * smoothstep( 0.0, 0.1, age ) * ( 1 - 0.5 * gone );
		nodes[ id.x * CURL + k ] = n;
		let wound = rolled * smoothstep( 0.25, 0.42, part ) * select( 1.0, - 1.0, part > 0.66 );
		let bends = mix( 6 * ( 1 - 2 * part ), tight * mix( 0.7, 1.25, part ), abs( wound ) );
		let about = cross( goes, up );
		let next = normalize( turned( goes, - about, - bends * step_ ) );
		up = square( turned( turned( up, - about, - bends * step_ ), next, 0.24 * wound ), next );
		goes = next;
		at += goes * step_;

	}

}

/** How a leaf comes down once it is loose: where to, and by how much it is turned. */
fn falls( since: f32, lot: vec3f, at: vec3f, time: f32 ) -> vec4f {

	let down = 1.1 * ( since - 0.25 * ( 1 - exp( - since / 0.25 ) ) );
	let a = 6.28 * lot.x;
	let swings = 0.12 * ( 1 - cos( ( 3.2 + 1.5 * lot.y ) * since ) );
	return vec4f( vec3f( cos( a ) * swings, - down, sin( a ) * swings ) + breezeAt( at, time ) * ( 0.6 * since ), ( 1.4 + 2.5 * lot.z ) * since );

}

@compute @workgroup_size( 64 ) fn unfold( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= u32( now.w ) ) { return; }
	let which = whose[ id.x * 2 ];
	let s = stems[ which & ( FLOWER - 1 ) ];
	let flower = which >= FLOWER;
	let j = whose[ id.x * 2 + 1 ];
	let f = formOf( s.form );
	let time = now.x;
	let who = vec3u( j, select( 17u, 19u, flower ), s.own );
	let a = chances( who, 0 );
	let b = chances( who, 1 );
	let c = chances( who, 2 );
	let x = ( f32( j ) + 0.25 + 0.5 * a.x ) * s.leafs;
	// it leaves when its bit of the stem begins to dry, or now and then sooner
	let laid = laidAt( s, x );
	let sooner = select( 1.0, mix( 0.35, 1, a.y * 8 ), a.y < 0.125 );
	let loose = min( laid + s.lives * sooner, s.dies + 0.3 * s.withers * a.z ) + 0.35 * s.withers * b.x;
	let fell = max( time - loose, 0 );
	let then_ = min( time, loose );
	let tip = grownBy( s, then_ );
	let p = placeAt( s, f, x, tip, then_ );
	let age = ( time - laidAt( s, x + s.crook ) ) / s.opens - 0.12 * b.y - select( 0.0, 2.5 * c.z * c.z, flower );
	// (on the back of a root they come up in a row, as shoots that are not open yet)
	let shoots = overAt( s, x ) < 10;
	let tall = s.great > 0 && ! flower;
	let opens = smoothstep( 0.0, 1.0, age / mix( 0.75, 1.2, b.z ) ) * select( 1.0, mix( 0.35, 0.8, c.y ), shoots );
	let grows = smoothstep( - 0.1, 1.0, age / 1.1 );
	let dry = clamp( fell / 1.1 + 0.6 * smoothstep( loose - 0.5 * s.withers, loose, time ), 0, 1 );
	// round the stem by the golden angle, but none into the shape; or to both sides, where they are to lie on it
	let turn = select( 2.39996 * f32( j ), 0.0, shoots ) + 0.5 * ( c.x - 0.5 );
	let side = cross( p.along, p.off );
	let free = p.off * cos( turn ) + side * sin( turn );
	let out = normalize( mix( normalize( free + p.off * ( 0.45 + max( - cos( turn ), 0 ) ) ), side * select( - 1.0, 1.0, ( j & 1 ) == 0 ), s.lies ) + 1e-4 );
	let slant = mix( 0.3, mix( 0.75, 1.25, c.y ), opens ) * mix( 1, 0.4, s.lies );
	var goes = normalize( p.along * cos( slant ) + out * sin( slant ) - vec3f( 0, 0.28 * opens * ( 1 - s.lies ) * c.z, 0 ) );
	if ( tall ) { goes = normalize( vec3f( 0.7 * ( c.x - 0.5 ), 1, 0.7 * ( c.z - 0.5 ) ) + 0.35 * out ); }
	var face = square( mix( p.off * 0.8 + vec3f( 0, 0.7, 0 ) + 0.5 * ( c - 0.5 ), p.off + 0.35 * ( c - 0.5 ), s.lies ) - 0.3 * p.along + goes * 1e-3, goes );
	if ( flower ) {

		goes = normalize( p.off + 0.5 * out + vec3f( 0, 0.25, 0 ) );
		face = square( p.along + 1e-3 * side, goes );

	}
	var at = p.at + out * ( 0.5 * s.thick );
	// the wind takes hold of its blade and turns it about its stalk
	let blows = breezeAt( at, time );
	let shakes = sin( ( 9 + 5 * c.x ) * time + 6.28 * c.y ) * min( 0.3 + length( blows ), 1.5 );
	goes = normalize( goes + ( 0.35 * blows + face * ( 0.09 * shakes ) ) * opens );
	face = square( face + cross( goes, face ) * ( 0.22 * shakes * opens ), goes );
	if ( fell > 0 ) {

		let way = falls( fell, c, at, time );
		at += way.xyz;
		let about = normalize( vec3f( b.x - 0.5, 0.3, b.y - 0.5 ) );
		goes = turned( goes, about, way.w );
		face = turned( face, about, way.w );
		at.y = max( at.y, s.ground + 0.01 );

	}
	let size = mix( 0.36, 1, pow( a.y * 7.77 % 1, 1.3 ) ) * mix( 1, 0.55, smoothstep( 0.7, 1.0, x / s.reaches ) * s.ends );
	let there = smoothstep( 0.0, 0.08, age ) * smoothstep( 1.5, 0.9, fell );
	leaves_[ id.x ] = Leaf( at, s.long * size * mix( 0.22, 1, grows ) * there * select( 1.0, 0.5, flower ), goes, opens, face, dry, f32( s.form ) + min( b.z, 0.999 ), s.sap * sapAt( s, x, time ) * ( 1 - dry ), select( age, - age - 1, tall ), mix( 0.25, 0.34, c.z ) * mix( 1, 0.68, s.lies * s.lies ) );

}
