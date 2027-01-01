// beyond.wgsl: what stands beyond the air, as the air lets it through to an eye near the sea: the great moon ( ball.wgsl ), the coloured
// light ( drapes.wgsl ), the Milky Way ( galaxy.wgsl ) and the stars. `view` puts a picture of it together, `view_past` only where nothing
// stands before the sky; `all_round` what of it lights the clouds and what the sea mirrors.
//!use common.wgsl
//!use ball.wgsl
//!use drapes.wgsl

struct Night {
	right: vec4f, up: vec4f, ahead: vec4f,	// half the picture's breadth and height at distance 1, and where it looks; up.w: how far the coloured light is from its one moment to the other; ahead.w: how strong it is
	size: vec2u,
	spot: f32,					// px: how wide a star is
	stars: f32,					// how bright they are
	to_stars: mat3x3f,			// from this world's ways to those of the star catalogue
	to_galaxy: mat3x3f,			// and to the galaxy's own: x to its middle, z to its north pole
	airglow: vec4f,				// the least that a night sky sends of itself; w: how bright the Milky Way is
	unit: f32,					// how much light counts as 1
	mirrored: f32,				// how many times brighter the sea mirrors the moon than it is shown
	many: u32,					// how many of the brightest are given
	falls: u32,					// how many shooting stars there are
	brightest: array<vec4f, 12>,	// their ways in the catalogue; w: their light
	falling: array<vec4f, 12>,	// three for each shooting star: where it begins, and how much of its way it has gone; where it ends, and s that its way takes; its light
};

@group( 0 ) @binding( 0 ) var<uniform> B: Night;
@group( 0 ) @binding( 3 ) var chart: texture_2d<f32>;				// the Milky Way
@group( 0 ) @binding( 4 ) var smooth_: sampler;						// goes round across
@group( 0 ) @binding( 5 ) var<storage, read> leaves: array<vec4f>;	// what the air leaves of light from beyond it, 256 colours by the square root of the sine of its height
@group( 0 ) @binding( 6 ) var<storage, read> first: array<u32>;		// for every cell of the sky ( `cell_of` ) where its stars begin in `near_`
@group( 0 ) @binding( 7 ) var<storage, read> near_: array<u32>;
@group( 0 ) @binding( 8 ) var<storage, read> stars: array<vec4f>;	// two for each: its way and its light; its colour
@group( 0 ) @binding( 9 ) var out: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 10 ) var mirror_out: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 11 ) var aglow: texture_2d<f32>;
@group( 0 ) @binding( 12 ) var<storage, read_write> lamps: array<vec4f>;

const SIDE = 64u;			// cells along each side of a cube round the eye ( Stars.ts )
const KEEPS = 0.22;			// Air reddens what stands low. The moon is to stay silver and the coloured light violet and blue, so only this share of the reddening is kept, and all of the dimming;
const PURE = 0.08;			// and this much for the coloured light
const REACH = 45.0;			// degrees that the chart goes to each side of the Milky Way

fn cleared( z: f32, keep: f32 ) -> vec3f {

	let u = sqrt( clamp( z, 0.0, 1.0 ) ) * 255.0;
	let i = min( u32( u ), 254u );
	let q = mix( leaves[ i ].xyz, leaves[ i + 1u ].xyz, u - f32( i ) );
	let y = dot( q, vec3f( 0.2126, 0.7152, 0.0722 ) );
	return y * pow( max( q, vec3f( 1e-6 ) ) / max( y, 1e-6 ), vec3f( keep ) );

}

// The coloured light as the air lets it through.
fn curtains( d: vec3f ) -> vec3f { if ( B.ahead.w <= 0.0 ) { return vec3f( 0.0 ); } return B.ahead.w * draped( d, B.up.w ) * cleared( d.z, PURE ); }

fn milky( d: vec3f ) -> vec3f {

	if ( B.airglow.w <= 0.0 ) { return vec3f( 0.0 ); }
	let g = B.to_galaxy * d;
	let v = 0.5 - degrees( asin( clamp( g.z, - 1.0, 1.0 ) ) ) / ( 2.0 * REACH );
	if ( v <= 0.0 || v >= 1.0 ) { return vec3f( 0.0 ); }
	return B.airglow.w * textureSampleLevel( chart, smooth_, vec2f( atan2( g.y, g.x ) / TAU + 0.5, v ), 0.0 ).xyz * smoothstep( 0.0, 0.12, min( v, 1.0 - v ) );

}

fn cell_of( d: vec3f ) -> u32 {

	let a = abs( d );
	var face = 0u;
	var q: vec2f;
	if ( a.x >= a.y && a.x >= a.z ) { face = select( 0u, 1u, d.x < 0.0 ); q = d.yz / a.x; }
	else if ( a.y >= a.z ) { face = select( 2u, 3u, d.y < 0.0 ); q = d.xz / a.y; }
	else { face = select( 4u, 5u, d.z < 0.0 ); q = d.xy / a.z; }
	let c = min( vec2u( ( q * 0.5 + 0.5 ) * f32( SIDE ) ), vec2u( SIDE - 1u ) );
	return ( face * SIDE + c.y ) * SIDE + c.x;

}

// Where a way stands in the picture, px, and how much of a star's light comes through there; nothing for one that is not in it.
fn lies( w: vec3f ) -> vec3f {

	let deep = dot( w, B.ahead.xyz );
	if ( deep < 0.05 || w.z < 0.01 ) { return vec3f( 0.0 ); }
	let q = vec2f( dot( w, B.right.xyz ) / dot( B.right.xyz, B.right.xyz ), - dot( w, B.up.xyz ) / dot( B.up.xyz, B.up.xyz ) ) / deep;
	return vec3f( ( q * 0.5 + 0.5 ) * vec2f( B.size ), exp( - 0.16 / max( w.z, 0.03 ) ) );

}

fn place( way: vec3f ) -> vec3f { return lies( way * B.to_stars ); }

// degrees, and how far each reaches, px of 960: a lens is never quite even
const SPIKES = array<vec2f, 8>( vec2f( - 12.0, 3.6 ), vec2f( 78.0, 2.9 ), vec2f( 168.0, 2.5 ), vec2f( 258.0, 3.3 ), vec2f( 33.0, 2.3 ), vec2f( 123.0, 2.1 ), vec2f( 213.0, 2.2 ), vec2f( 303.0, 2.6 ) );

// The stars at a place of the picture: each a small round spot; the very brightest make a disc, a blue glow and a few spikes in the lens.
fn starlight( at: vec2f, d: vec3f ) -> vec3f {

	var s = vec3f( 0.0 );
	if ( B.stars <= 0.0 || d.z < 0.0 ) { return s; }
	let c = cell_of( B.to_stars * d );

	for ( var k = first[ c ]; k < first[ c + 1u ]; k ++ ) {

		let star = stars[ 2u * near_[ k ] ];
		let p = place( star.xyz );
		let off = p.xy - at;
		if ( p.z <= 0.0 || any( abs( off ) > vec2f( 3.5 ) ) ) { continue; }
		s += exp( - dot( off, off ) / ( 2.0 * B.spot * B.spot ) ) * star.w * p.z * B.stars * stars[ 2u * near_[ k ] + 1u ].xyz;

	}

	let scale = f32( B.size.x ) / 960.0;
	for ( var k = 0u; k < B.many; k ++ ) {

		let p = place( B.brightest[ k ].xyz );
		let much = min( ( B.brightest[ k ].w * p.z * B.stars - 10.0 ) / 13.0, 1.4 );
		let q = vec2f( at.x - p.x, p.y - at.y ) / scale;
		if ( much <= 0.0 || any( abs( q ) > vec2f( 40.0 ) ) ) { continue; }
		let r = length( q );
		var g = 0.5 * exp( - r * r / 44.89 ) + 0.016 * exp( - r / 25.0 ) * clamp( ( 40.0 - r ) / 14.0, 0.0, 1.0 );
		for ( var j = 0u; j < 8u; j ++ ) {

			let a = cis( radians( SPIKES[ j ].x ) );
			let on = dot( q, a );
			let beside = q.y * a.x - q.x * a.y;
			if ( on > 0.0 ) { g += 2.6 * exp( - on / ( SPIKES[ j ].y * pow( much, 0.25 ) ) - beside * beside / 1.1025 ) * min( on / 3.0, 1.0 ); }

		}
		s += much * ( g * vec3f( 0.3, 0.6, 1.0 ) + 4.0 * exp( - r * r / 6.76 ) * vec3f( 0.9, 1.0, 1.0 ) );

	}

	return s;

}

// How bright a shooting star burns, by how much of its way it has gone: it kindles, brightens, and goes out in its last quarter.
fn burns( k: f32 ) -> f32 { return smoothstep( 0.0, 0.3, k ) * ( 1.0 - smoothstep( 0.78, 1.0, k ) ) * ( 0.45 + 0.85 * k ); }

const TRAIL = 0.16;			// s: so fast a trail goes out
const SHUTTER = 48.0;		// 1/s: a head runs on while a picture is taken, or it would hop

// The shooting stars: a small bright head and a thin trail.
fn shooting( at: vec2f, d: vec3f ) -> vec3f {

	var s = vec3f( 0.0 );
	let wide = max( 0.5 * f32( B.size.x ) / 960.0, 0.5 );

	for ( var j = 0u; j < B.falls; j ++ ) {

		let a = B.falling[ 3u * j ];
		let b = B.falling[ 3u * j + 1u ];
		let whole = acos( clamp( dot( a.xyz, b.xyz ), - 1.0, 1.0 ) );
		let side = normalize( b.xyz - a.xyz * cos( whole ) );
		let k = clamp( atan2( dot( d, side ), dot( d, a.xyz ) ) / whole, 0.0, min( a.w, 1.0 ) );
		let p = lies( a.xyz * cos( k * whole ) + side * sin( k * whole ) );
		if ( p.z <= 0.0 ) { continue; }
		let off = distance( p.xy, at );
		let r = off * off / ( 2.0 * wide * wide );
		let age = ( a.w - k ) * b.w;
		let light = B.falling[ 3u * j + 2u ].x * p.z * burns( k );
		s += light * TRAIL * exp( - age / TRAIL - r ) * vec3f( 0.85, 1.0, 1.1 );
		let ran = clamp( 1.0 - age * SHUTTER, 0.0, 1.0 );
		s += light * ran * ran * ( exp( - r / 1.5625 ) * vec3f( 0.95, 1.0, 0.98 ) + 0.05 * exp( - off / ( 5.0 * wide ) ) * clamp( 1.6 - off / ( 20.0 * wide ), 0.0, 1.0 ) * vec3f( 0.4, 0.75, 1.0 ) );

	}

	return s;

}

@compute @workgroup_size( 8, 8 )
fn view( @builtin( global_invocation_id ) g: vec3u ) { show( g.xy ); }

@group( 0 ) @binding( 16 ) var fronts: texture_depth_2d;			// 0 where nothing stands
@compute @workgroup_size( 8, 8 )
fn view_past( @builtin( global_invocation_id ) g: vec3u ) { if ( textureLoad( fronts, g.xy, 0 ) <= 0.0 ) { show( g.xy ); } else { textureStore( out, g.xy, vec4f( 0.0 ) ); } }

fn show( g: vec2u ) {

	if ( any( g >= B.size ) ) { return; }

	let at = vec2f( g ) + 0.5;
	let q = at / vec2f( B.size ) * 2.0 - 1.0;
	let d = normalize( B.ahead.xyz + q.x * B.right.xyz - q.y * B.up.xyz );
	let m = moon_in( g );
	let through = cleared( d.z, KEEPS );
	let l = m.xyz * through + ( curtains( d ) + ( B.airglow.xyz + milky( d ) ) * through + starlight( at, d ) + shooting( at, d ) ) * ( 1.0 - m.w );
	textureStore( out, g, vec4f( l / B.unit, 1.0 ) );

}

// The upper half of the whole round, in the order of lamp.wgsl's `dome_at`: across, from the west by north; down, from straight up to the horizon.
@compute @workgroup_size( 8, 8 )
fn all_round( @builtin( global_invocation_id ) g: vec3u ) {

	let n = textureDimensions( out );
	if ( any( g.xy >= n ) ) { return; }

	let e = ( 1.0 - ( f32( g.y ) + 0.5 ) / f32( n.y ) ) * 0.5 * PI;
	let d = vec3f( cos( e ) * cis( ( 0.5 - ( f32( g.x ) + 0.5 ) / f32( n.x ) ) * TAU ), sin( e ) );
	let through = cleared( d.z, KEEPS );
	let a = curtains( d ) + ( B.airglow.xyz + milky( d ) ) * through;
	textureStore( out, g.xy, vec4f( a / B.unit, 1.0 ) );
	textureStore( mirror_out, g.xy, vec4f( ( moon_in( g.xy ).xyz * B.mirrored * through + a ) / B.unit, 1.0 ) );

}

// Its light on level ground goes to that of the sky ( lay.wgsl ). One row for each of the workers, the first adds them up.
var<workgroup> rows: array<vec3f, 256>;

// ( a quarter of a row each )
@compute @workgroup_size( 256 )
fn on_ground( @builtin( local_invocation_index ) own: u32 ) {

	let n = textureDimensions( aglow );
	let k = own / 4u;
	let step = vec2u( 8u, n.y / 64u );
	let e = ( 1.0 - ( f32( k ) + 0.5 ) / 64.0 ) * 0.5 * PI;
	var s = vec3f( 0.0 );
	for ( var x = ( own % 4u ) * n.x / 4u; x < ( own % 4u + 1u ) * n.x / 4u; x += step.x ) { s += textureLoad( aglow, vec2u( x + step.x / 2u, k * step.y + step.y / 2u ), 0 ).xyz; }
	rows[ own ] = s * sin( e ) * cos( e ) * 0.5 * PI / 64.0 * TAU * f32( step.x ) / f32( n.x );
	workgroupBarrier();

	if ( own == 0u ) {

		var all_ = vec3f( 0.0 );
		for ( var i = 0u; i < 256u; i ++ ) { all_ += rows[ i ]; }
		lamps[ 16 ] += vec4f( all_, 0.0 );

	}

}

// A picture four times or eight times as small.
struct Less { by: u32 };
@group( 0 ) @binding( 13 ) var<uniform> Q: Less;
@group( 0 ) @binding( 14 ) var whole: texture_2d<f32>;
@group( 0 ) @binding( 15 ) var<storage, read_write> less: array<vec4f>;

@compute @workgroup_size( 8, 8 )
fn shrink( @builtin( global_invocation_id ) g: vec3u ) {

	let n = textureDimensions( whole ) / Q.by;
	if ( any( g.xy >= n ) ) { return; }
	var s = vec4f( 0.0 );
	for ( var j = 0u; j < Q.by; j ++ ) { for ( var i = 0u; i < Q.by; i ++ ) { s += textureLoad( whole, g.xy * Q.by + vec2u( i, j ), 0 ); } }
	less[ g.y * n.x + g.x ] = s / f32( Q.by * Q.by );

}
