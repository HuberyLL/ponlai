// brisk.wgsl: how much cloud one cloud brings to a place, as `held` of shape.wgsl has it, without what a step is too long to show.
//!use shape.wgsl

override CUTS: u32 = 31u;		// what is left out where it does not show: 1 the finer look at the eddies, 2 the finer ones that fray an edge, 4 heads far inside, 8 half of what tells which way they push, 16 heads too small to see

const FINER = 0.05;				// the finer look moves an edge by about so much of the eddies' side, times how rough it is
const SHOWN = 0.15;				// of a step: what moves an edge by less does not show
const SMALL = 5.0;				// of the block of eddies' coarser copies: from this on one shows nothing any more
const CORE = 0.6;				// g/m3: so far inside no light is left to show what heads do

fn left_out( cut: u32 ) -> bool { return ( CUTS & cut ) != 0u; }

fn stirred( q: vec3f, side: f32, cell: f32, moves: f32 ) -> vec4f {

	let texel = side / f32( textureDimensions( eddies ).x );
	var a = textureSampleLevel( eddies, around, q / side, log2( max( cell / texel, 1.0 ) ) );
	if ( ! left_out( 1u ) || FINER * side * moves > SHOWN * cell ) {

		let r = vec3f( 0.8 * q.x - 0.6 * q.y, 0.6 * q.x + 0.8 * q.y, q.z ) * 16.0 / side;
		a += 0.1575 * textureSampleLevel( eddies, around, r, log2( max( cell * 16.0 / texel, 1.0 ) ) );

	}
	return a * side;

}

fn fraying( q: vec3f, side: f32, cell: f32 ) -> f32 {

	let texel = side / f32( textureDimensions( eddies ).x );
	var p = q;
	var part = 1.0;
	var wide = 1.0;
	var s = 0.0;

	for ( var k = 0u; k < 4u; k ++ ) {

		let level = log2( max( cell * wide / texel, 1.0 ) );
		if ( left_out( 2u ) && level >= SMALL ) { break; }
		s += part * textureSampleLevel( eddies, around, p / side, level )[ k % 3u ];
		p = vec3f( 0.8 * p.x - 0.6 * p.y, 0.6 * p.x + 0.8 * p.y, p.z ) * 4.0;
		wide *= 4.0;
		part *= 0.63;

	}

	return 4.2 * s;

}

// A look at a page whose numbers are at hand.
fn leaf_of( p: Page, q: vec3f ) -> f32 {

	let g = ( q - p.lo ) / vec3f( p.cell, p.cell, p.tall ) + 0.5;
	if ( any( g < vec3f( 0.0 ) ) || any( g >= vec3f( p.n + 1u ) ) ) { return LOW; }
	return within( p, g );

}

fn holds( c: Cloud, w: vec3f, cell: f32 ) -> f32 { return full( holds_by( c, pages[ c.page ], pages[ c.next ], w, cell ) ); }

// What is at a place by its shape, and how many times that it holds.
fn full( v: vec2f ) -> f32 { return select( v.x, v.x * v.y, v.x > 0.0 ); }

const SURE = 0.03;				// g/m3: how a cloud thickens behind its edge is told from here on

// The same in two numbers, with both its pages' at hand: how much cloud its shape has there, below zero how far from having any; and how many
// times that it holds, which goes by how its edge thickens and how much of its water is left, and changes slowly from place to place.
fn holds_by( c: Cloud, p: Page, o: Page, w: vec3f, cell: f32 ) -> vec2f {

	var q = w - c.at;
	q = vec3f( ( c.turn.x * q.x + c.turn.y * q.y ) * c.flip / c.wide, ( c.turn.x * q.y - c.turn.y * q.x ) / c.wide, q.z / c.tall );

	let size = vec3f( p.n ) * vec3f( p.cell, p.cell, p.tall );
	let room = 0.4 * c.eddy * c.rough + 2.0 * p.cell;
	if ( any( q < p.lo - room ) || any( q > p.lo + size + room ) ) { return vec2f( FAR, 1.0 ); }

	let ice = smoothstep( ICE.x, ICE.y, w.z );
	let along = vec3f( mix( 1.0, 0.2, ice ), 1.0, 1.0 );
	let e = stirred( q * along + vec3f( 0.37, 0.71, 0.13 ) * c.seed * c.eddy - vec3f( 0.0, 0.0, c.rise ), c.eddy, cell, max( c.rough, c.knob ) );
	let r = q + e.xyz * c.rough;

	let two = c.next != c.page;
	let a = leaf_of( p, r );
	var b = a;
	var firm = c.firm;
	if ( two ) {

		b = leaf_of( o, r );
		firm = smoothstep( GAINS.x, GAINS.y, b - a );

	}
	firm *= 1.0 - c.loose;
	var v = mix( a, b, c.mix_ ) + c.wet;
	if ( max( a, b ) + c.wet + c.torn < BARE ) { return vec2f( v, 1.0 ); }

	let knob = c.knob * firm * ( 1.0 - ice );
	let far = abs( e.w ) * knob;
	if ( far > select( 0.0, SHOWN * cell, left_out( 16u ) ) && ( ! left_out( 4u ) || v < CORE ) ) {

		let h = 2.0 * p.cell;
		let x = r + vec3f( h, 0.0, 0.0 );
		let y = r + vec3f( 0.0, h, 0.0 );
		let z = r + vec3f( 0.0, 0.0, h );
		var s: vec3f;
		if ( left_out( 8u ) ) {

			// ( the page that has the more say tells which way is outward )
			if ( two && c.mix_ > 0.5 ) { s = vec3f( leaf_of( o, x ), leaf_of( o, y ), leaf_of( o, z ) ) - b; } else { s = vec3f( leaf_of( p, x ), leaf_of( p, y ), leaf_of( p, z ) ) - a; }

		} else {

			s = vec3f( leaf_of( p, x ), leaf_of( p, y ), leaf_of( p, z ) );
			if ( two ) { s = mix( s, vec3f( leaf_of( o, x ), leaf_of( o, y ), leaf_of( o, z ) ), c.mix_ ); }
			s += c.wet - v;

		}
		let at = r + s / max( length( s ), 1e-3 ) * e.w * knob;
		v = leaf_of( p, at );
		if ( two ) { v = mix( v, leaf_of( o, at ), c.mix_ ); }
		v += c.wet;

	}

	if ( c.torn > 0.0 && firm < 1.0 && ice < 1.0 ) { v += c.torn * ( 1.0 - firm ) * ( 1.0 - ice ) * rim_of( v ) * fraying( q + vec3f( 0.71, 0.13, 0.37 ) * c.seed * c.eddy - vec3f( 0.0, 0.0, c.rise ), 4.0 * c.eddy, cell ); }
	let x = max( v, SURE );
	let y = x * x / ( x + THIN * c.torn * ( 1.0 - firm ) + 1e-6 );
	return vec2f( v, rimmed( y, c.crisp * firm * ( 1.0 - ice ) * smoothstep( 0.0, min( 350.0, 0.3 * size.z ), q.z - p.lo.z - 4.0 * p.tall ), 4.0 ) * c.faint / x );

}
