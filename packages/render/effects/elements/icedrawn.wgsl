// needs: common.wgsl, volume.wgsl, writes.wgsl, castmap.wgsl, castown.wgsl, lumps.wgsl, ice.wgsl, iceinner.wgsl
// Crystals as the eye sees them, the white ones among the scene's things and the clear ones on a layer, and as the sun does.
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<storage, read> ice: array<Crystal>;
override GLASS: u32 = 0;      // 1: the clear ones are drawn, 0: the white ones

struct Corner { @builtin( position ) clip: vec4f, @location( 0 ) at: vec3f, @location( 1 ) @interpolate( flat ) which: u32, @location( 2 ) @interpolate( flat ) face: u32 }

@vertex fn vs( @builtin( vertex_index ) v: u32, @builtin( instance_index ) which: u32 ) -> Corner {

	// (one that is not drawn is nowhere)
	if ( ice[ which ].wide <= 0 || ice[ which ].glass != GLASS ) { return Corner( vec4f( 0, 0, 2, 1 ), vec3f( 0 ), 0, 0 ); }
	let at = ice[ which ].corners[ cornerOf( v ) ].xyz;
	let clip = eye.toClip * vec4f( at, 1 );
	return Corner( clip + vec4f( eye.jitter.xy * clip.w, 0, 0 ), at, which, faceOf( v ) );

}

/** How the skin of a crystal lies at a place on one of its faces: steps that it grew by, and edges that are not quite sharp. `worn`: how near an edge is, 0 to 1; `turns`: how much of the turn from one face to the next a pixel holds there; `holds`: what part of the pixel the edge covers. */
struct Skin { n: vec3f, worn: f32, turns: f32, holds: f32 }
fn skinAt( which: u32, face: u32, p: vec3f, off: f32 ) -> Skin {

	let own = ice[ which ].faces[ face ];
	let wide = ice[ which ].wide;
	let q = within( which, p );
	let lot = chances( vec3u( ice[ which ].seed, face, 17 ), 0 );
	// (an edge is drawn over two pixels at least, and as much fainter: one line of pixels, bright here and shared by two there, shows as a row of dots)
	let real = clamp( 0.05 * wide, 0.0004, 0.0016 );
	let edge = min( max( real, 2.2 * off ), 0.4 * wide );
	var n = own.xyz;
	var worn = 0.0;
	for ( var k = 0u; k < 12; k ++ ) {

		if ( k == face ) { continue; }
		let f = ice[ which ].faces[ k ];
		// (faces that hardly differ have no edge between them)
		let bends = length( cross( f.xyz, own.xyz ) );
		let near = smoothstep( 0.2, 0.5, bends ) * ( 1 - smoothstep( 0.0, edge, ( f.w - dot( f.xyz, p ) ) / max( bends, 0.05 ) ) );
		n += f.xyz * ( 0.8 * near );
		worn = max( worn, near );

	}
	// (a face grows sheet upon sheet: steps across it, close together here and far apart there)
	let lumps = lumpsAt( q * 9 + lot );
	let close = 260 * mix( 0.6, 1.4, lot.x );
	let steps = q.z * close + 5 * lumps.x;
	let step_ = pow( abs( fract( steps ) * 2 - 1 ), 8 ) * smoothstep( - 0.05, 0.3, lumps.y );
	// (none where the eye can not tell one from the next: they would show as rows of dots)
	let fades = 1 - smoothstep( 0.12, 0.3, off * close );
	n += ice[ which ].axis * ( 0.16 * step_ * fades * select( 0.35, 1.0, face < 6 ) );
	n += lumpsAt( q * 17 + lot.yzx ).xyz * ( 0.035 * ( 1 - 0.8 * worn ) ) + ( lot - 0.5 ) * 0.05;
	return Skin( normalize( n ), worn, smoothstep( 0.0, 0.06, worn ) * min( 2.2 * off / edge, 1 ), min( 1.6 * real / edge, 1 ) );

}

/** What one sees where light does not come through: more ice behind this, as deep as it goes. */
const DEEP = vec3f( 0.05, 0.19, 0.22 );
const SNOW = vec3f( 0.88, 0.91, 0.92 );
/** Ice turns back about a quarter of what wax does of the light that falls straight on it (gloss.wgsl `STRAIGHT_ON`). */
const SHINE = 0.27;

/** How much of what lies behind the last crystal that was asked for is hidden by what lies on its skin, 0 to 1. */
var<private> hidden: f32;

/** What a crystal is seen as, before any light: `past`: what is seen where light does not come through. */
fn iced( i: Corner, past: vec3f ) -> Solid {

	let which = i.which;
	let flat_ = ice[ which ].faces[ i.face ].xyz;
	let ray = i.at - eye.at.xyz;
	let far = length( ray );
	let d = ray / far;
	let pixel = far * 2 * length( eye.up.xyz ) / eye.up.w;
	let skin = skinAt( which, i.face, i.at, pixel );
	var n = skin.n;
	if ( dot( n, d ) > - 0.02 ) { n = normalize( n - d * ( dot( n, d ) + 0.02 ) ); }
	let clear = ice[ which ].clear;
	let within_ = inner( which, i.at, n, d, 0.5 );
	// frost lies on its foot, on its edges and where it looks up
	let q = within( which, i.at );
	let grain = lumpsAt( q * 23 + 0.3 );
	let rime = ice[ which ].rime * smoothstep( 0.35, 0.75, 0.55 * ( 1 - q.z / max( ice[ which ].long, 1e-3 ) ) + 0.22 * flat_.y + 0.3 * skin.worn + 0.55 * grain.x + 0.2 * grain.z ) * mix( 1.0, 0.45, clear );
	// (an edge is a little rough: it sends light every way, and draws the crystal's outline)
	// (and so do those of the sheets on very thick ice: cracks run between them)
	// (a blade that was drawn out thin ends in white edges)
	let edged = ( select( 0.0, 0.45, ice[ which ].seam > 0 ) + 0.65 * skin.holds ) * skin.worn * mix( 0.2, 1.0, max( standsOf( which ), 0.7 * smoothstep( 0.12, 0.2, ice[ which ].deep ) ) );
	// (an edge that is finer than a pixel turns its light over all of that: a line then, not a row of dots. A face is as smooth as it grew: one flashes as a mirror does, another over a broad part of a turn)
	// (and one that is hardly broader than a pixel turns over with its neighbours in there: their flashes are one glint, broader and as much fainter)
	let polished = mix( mix( 0.1, 0.24, chances( vec3u( ice[ which ].seed, i.face, 23 ), 0 ).x ), 0.45, smoothstep( 0.08, 0.3, pixel / ice[ which ].wide ) );
	// (others stand round its foot and take light from it)
	let open = ice[ which ].open * mix( 0.45, 1.0, smoothstep( 0.0, 0.5, q.z / max( ice[ which ].long, 1e-3 ) ) );
	let colour = mix( mix( ( within_.milk + within_.left * past ) * open, SNOW, edged ), SNOW * open, rime );
	hidden = 1 - ( 1 - edged ) * ( 1 - rime );
	let wide = clamp( u32( round( 4000 * ice[ which ].wide ) ), 1, 255 ) << 8;
	return Solid( colour * mix( 0.55, 0.75, edged ), mix( mix( polished, mix( 0.16, 0.45, skin.turns ), max( skin.worn, skin.turns ) ), 0.62, rime ), colour * 0.32, SHINE, n, flat_, LEAF | FIRM | wide, 1, within_.milk * COLD * shinesAt( which, q.z ) );

}

@fragment fn fs( i: Corner ) -> Thing { return written( iced( i, DEEP ) ); }

@vertex fn sunward( @builtin( vertex_index ) v: u32, @builtin( instance_index ) which: u32 ) -> @builtin( position ) vec4f {

	if ( ice[ which ].wide <= 0 || ice[ which ].glass != GLASS ) { return vec4f( 0, 0, 2, 1 ); }
	return castAt( ice[ which ].corners[ cornerOf( v ) ].xyz );

}
