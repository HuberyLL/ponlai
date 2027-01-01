// needs: frame.wgsl, liquids.wgsl, and `lot2` and `uneven` of sea.wgsl
// Water that falls ( Falls.ts ): a curtain from the lip of a cliff to its foot. A place in it is told by how long ago its water went over the
// lip. What the curtain is like goes by that second alone, so all of it falls as a stone does: slowly at the lip, faster and faster under it, and
// a strand is drawn out as it goes. The farther down, the more air has come in between, and in the end most of it is spray. What is sluggish comes
// down slower, and holds together.
struct Row { at: vec4f, way: vec4f }                                     // where its middle is, half as wide as it is; which way it leaps, how many seconds since the lip, how fast it falls
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 61 ) var<storage, read> rows: array<Row>;          // from one to the next is a stretch of a curtain, where the list says so
@group( 0 ) @binding( 62 ) var<storage, read> stretches: array<u32>;     // those that are seen

const COLUMNS = 8u;
/** how fast water runs over a lip, metres a second ( Falls.ts ) */
const LEAPS = 2.0;
/** how far the curtain stands out in places, metres */
const BULGES = 1.6;

struct Out {
	@builtin( position ) clip: vec4f, @location( 0 ) at: vec3f, @location( 1 ) across: vec2f,       // metres from its middle, and to its edge
	@location( 2 ) told: vec4f,                                          // the way it leaps, seconds since the lip, how fast it falls
	@location( 3 ) @interpolate( flat ) little: f32,                     // 1: hardly any water, a spill; 0: a great fall
	@location( 4 ) @interpolate( flat ) stiff: f32,
}

/** how fast it goes, as a share of how fast water does */
fn paceOf( stiff: f32 ) -> f32 { return mix( 1.0, 0.2, stiff ); }
fn strand( x: f32, second: f32, wide: f32, long: f32, k: i32 ) -> f32 { return uneven( vec2f( x / wide, second / long ), k ); }

@vertex fn fall( @builtin( vertex_index ) vertex: u32, @builtin( instance_index ) k: u32 ) -> Out {

	let corner = array<vec2u, 6>( vec2u( 0, 0 ), vec2u( 1, 0 ), vec2u( 1, 1 ), vec2u( 0, 0 ), vec2u( 1, 1 ), vec2u( 0, 1 ) )[ vertex % 6 ];
	let row = rows[ stretches[ k ] + corner.y ];
	let e = f32( vertex / 6 + corner.x ) / f32( COLUMNS ) * 2 - 1;
	let way = row.way.xy;
	// ( as wide as its water spreads, and room beside it for the drops that leave it )
	let wide = row.at.w * ( 1 + 0.03 * row.way.z );
	let x = e * ( wide + 0.6 * looseAt( row.way.z ) );
	let stiff = liquidFace( row.at.xz, true ).stiff;
	let out = ( strand( x + row.at.x, row.way.z - paceOf( stiff ) * frame.eye.w, 5.0, 1.3, 3 ) - 0.25 ) * min( BULGES, 0.05 * row.way.w ) * ( 1 - e * e )
		// ( its sides hang back, no farther than it has leapt: so it is no sheet that is gone when seen from beside )
		- e * e * min( 0.35 * row.at.w, 0.7 * LEAPS * row.way.z );
	var o: Out;
	o.at = row.at.xyz + vec3f( -way.y, 0, way.x ) * x + vec3f( way.x, 0, way.y ) * out;
	o.across = vec2f( x, wide - abs( x ) );
	o.told = row.way;
	o.stiff = stiff;
	o.little = 1 - smoothstep( 1.0, 7.0, row.at.w );
	o.clip = frame.toClip * vec4f( o.at, 1 );
	return o;

}

/** How much water there is at a place of the curtain, 0 to 1 and a half of it on the whole. What is finer than a pixel, `wide` metres, is only its mean. */
fn bodyOf( x: f32, second: f32, wide: f32 ) -> f32 {

	let left = 1 - smoothstep( vec4f( 0.25 ), vec4f( 0.8 ), wide / vec4f( 7.0, 2.2, 0.7, 0.22 ) );
	var sum = 0.5;
	if ( left.x > 0 ) { sum += left.x * 0.42 * ( strand( x, second, 7.0, 1.1, 11 ) - 0.5 ); }
	if ( left.y > 0 ) { sum += left.y * 0.4 * ( strand( x, second, 2.2, 0.6, 12 ) - 0.5 ); }
	if ( left.z > 0 ) { sum += left.z * 0.34 * ( strand( x, second, 0.7, 0.28, 13 ) - 0.5 ); }
	if ( left.w > 0 ) { sum += left.w * 0.26 * ( strand( x, second, 0.22, 0.12, 14 ) - 0.5 ); }
	return sum;

}

/** so far from its sides a curtain is loose, metres, so many seconds after the lip */
fn looseAt( since: f32 ) -> f32 { return 0.25 + 0.35 * since; }
/** Water at a place of the curtain: how much of a pixel it covers, how thick it is there, 0 to 1, and how its strands lean. */
struct Water { much: f32, thick: f32, leans: f32 }
/**
 * It gathers in strands, finer ones in broader ones, and they break up into clots that are drawn out as they fall; between them hang drops too fine to be seen one by one, and one sees the rock,
 * as where it falls in the glade ( demos/scenes/glade ). `x`: metres to the side, upright all the way down, for water falls straight; `side`: how far from the curtain's side it is, metres, less than 0 where only drops fly.
 */
fn waterAt( x_: f32, since: f32, second: f32, side: f32, little: f32, wide: f32 ) -> Water {

	// ( little water gathers in narrower strands )
	let x = x_ * mix( 1.0, 2.2, little );
	// ( what is finer than a pixel is only its mean )
	let left = 1 - smoothstep( vec4f( 0.25 ), vec4f( 0.8 ), wide * mix( 1.0, 2.2, little ) / vec4f( 1.9, 0.62, 0.24, 0.1 ) );
	let falls = smoothstep( 0.2, 1.4, since );
	let sways = 0.35 * ( strand( x / 6, second, 1.0, 0.7, 18 ) - 0.5 ) * smoothstep( 0.1, 1.2, since );
	let broad = left.x * ( strand( x + sways, second, 1.9, 0.9, 11 ) - 0.5 );
	let strands = left.y * ( strand( x + sways, second, 0.62, 0.42, 12 ) - 0.5 );
	let fine = left.z * ( strand( x + 1.6 * sways, second, 0.24, 0.2, 13 ) - 0.5 );
	var finest = 0.0;
	if ( left.w > 0 ) { finest = left.w * ( strand( x + 1.6 * sways, second, 0.1, 0.085, 14 ) - 0.5 ); }
	let clots = falls * left.y * ( strand( x, second, 0.9, 0.13, 19 ) - 0.5 );
	var drops = 0.0;
	if ( left.z > 0 ) { drops = falls * left.z * ( strand( x, second, 0.3, 0.05, 20 ) - 0.5 ); }
	let there = 0.5 + 0.26 * broad + 0.4 * strands + 0.42 * fine + 0.3 * finest + 0.3 * clots + 0.3 * drops;
	let edge = side / looseAt( since );
	let much = mix( 0.9, 0.6, smoothstep( 0.0, 2.6, since ) ) * mix( 1.0, 0.97, little );
	let needs = 1 - much + 0.42 * ( 1 - smoothstep( 0.0, 1.6, edge ) ) + 0.45 * ( 1 - smoothstep( -0.6, 0.0, edge ) );
	let thick = ( there - needs ) / 0.5 + 0.5;
	let veil = 0.3 * smoothstep( 0.0, 1.2, edge ) * smoothstep( 0.0, 0.5, thick + 0.3 );
	let lit = clamp( 0.5 + 1.3 * fine + 1.1 * finest + 0.9 * strands + 0.5 * broad + 0.6 * drops, 0.0, 1.0 );
	return Water( max( smoothstep( 0.12, 0.8, thick ), veil ), clamp( 0.2 * smoothstep( 0.1, 1.1, thick ) + 0.8 * lit, 0.0, 1.0 ), 2.2 * fine + 1.4 * strands );

}

struct Told { @location( 0 ) face: vec4f, @location( 1 ) moved: vec4f }     // surface.wgsl `Told`; w of the first: 5 and how thick it is, for water that falls, and z: how much of the pixel it covers
@fragment fn falling( i: Out ) -> Told {

	let way = normalize( i.told.xy );
	let since = i.told.z;
	let falls = i.told.w;
	let wide = max( length( dpdx( i.at ) ), length( dpdy( i.at ) ) );
	let pace = paceOf( i.stiff );
	let second = since - pace * frame.eye.w;
	let right = vec3f( -way.y, 0, way.x );
	var much = 0.0;
	var thick = 0.0;
	var leans = 0.0;
	if ( i.stiff < 0.3 ) {

		let water = waterAt( dot( i.at, right ), since, second, i.across.y, i.little, wide );
		much = water.much;
		thick = water.thick;
		leans = water.leans;

	} else {

		// what is sluggish stays one sheet that tears at its edges, and has a clear edge itself
		let x = i.across.x + 17.0 * way.x + 31.0 * way.y;
		let body = bodyOf( x, second, wide );
		let edge = smoothstep( 0.0, 1.0, i.across.y / ( 0.5 + 0.25 * since ) + ( body - 0.5 ) * 2.2 );
		much = clamp( ( body - 1 + mix( 1.25, 0.6, smoothstep( 0.2, 7.0, since ) ) + 0.8 * i.stiff ) * 2.6 + 0.35, 0.0, 1.0 ) * edge;
		much = mix( much, smoothstep( 0.25, 0.75, much ), smoothstep( 1.6, 0.4, wide ) );
		// ( where it is whole it has its strands all the same )
		thick = much * mix( 0.35, 1.0, smoothstep( 0.3, 0.7, body ) );
		let e = max( 0.12, wide );
		leans = ( bodyOf( x + e, second, wide ) - body ) / e;

	}
	// ( how much of a pixel it covers is told, and the rock behind it shows through as much: some pixels with it and some without would be a sieve, for it carries them along with it )
	if ( much < 0.02 ) { discard; }
	// it faces away from the rock and up; its strands stand out one beside the other
	var n = normalize( normalize( vec3f( way.x * falls, LEAPS, way.y * falls ) ) - right * clamp( leans, -1.2, 1.2 ) * 0.8 );
	let v = normalize( frame.eye.xyz - i.at );
	if ( dot( n, v ) < 0.02 ) { n = normalize( n + v * ( 0.02 - dot( n, v ) ) ); }
	let gone = vec3f( way.x * LEAPS, -falls, way.y * LEAPS ) * ( pace * ( frame.eye.w - frame.was.x ) );
	return Told( vec4f( flat8( n ), much, 5 + thick ), vec4f( gone * step( 0.4, much ), 0 ) );

}
