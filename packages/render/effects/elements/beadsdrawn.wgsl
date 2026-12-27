// needs: common.wgsl, volume.wgsl, writes.wgsl, castmap.wgsl, castown.wgsl
// A ball for each bead: as the eye sees it, metal among the scene's things and glass on a layer, and as the sun does.
struct Bead_ { at: vec3f, wide: f32, glow: vec3f, glass: f32 }
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<storage, read> beads: array<Bead_>;
override GLASS: f32 = 0;      // 1: those of glass are drawn, 0: those of metal

const AROUND = 28u;
const UP = 16u;

/** A corner of the ball that is 1 wide each way from its middle: two triangles to each of its squares. */
fn onBall( v: u32 ) -> vec3f {

	let k = v % 6;
	let square = v / 6;
	let x = square % AROUND + select( 0u, 1u, k == 1 || k == 2 || k == 4 );
	let y = square / AROUND + select( 0u, 1u, k == 2 || k == 4 || k == 5 );
	let a = 2 * PI * f32( x ) / f32( AROUND );
	let b = PI * f32( y ) / f32( UP );
	return vec3f( sin( b ) * cos( a ), cos( b ), sin( b ) * sin( a ) );

}

struct Corner { @builtin( position ) clip: vec4f, @location( 0 ) at: vec3f, @location( 1 ) @interpolate( flat ) which: u32 }

@vertex fn vs( @builtin( vertex_index ) v: u32, @builtin( instance_index ) which: u32 ) -> Corner {

	let b = beads[ which ];
	// (one that is not drawn is nowhere)
	if ( b.wide <= 0 || b.glass != GLASS ) { return Corner( vec4f( 0, 0, 2, 1 ), vec3f( 0 ), 0 ); }
	let at = b.at + onBall( v ) * b.wide;
	let clip = eye.toClip * vec4f( at, 1 );
	return Corner( clip + vec4f( eye.jitter.xy * clip.w, 0, 0 ), at, which );

}

@fragment fn fs( i: Corner ) -> Thing {

	let b = beads[ i.which ];
	let n = normalize( i.at - b.at );
	let wide = clamp( u32( round( 4000 * b.wide ) ), 1, 255 ) << 8;       // (across, in halves of a millimetre: common.wgsl `wideOf`)
	if ( GLASS == 1 ) { return stands( Solid( vec3f( 0.93, 0.98, 0.96 ), 0.04, vec3f( 0 ), 0.6, n, n, FIRM | wide, 1, vec3f( 0 ) ) ); }
	return stands( Solid( vec3f( 0.95, 0.83, 0.62 ), 0.12, vec3f( 0 ), 1, n, n, METAL | FIRM | wide, 1, b.glow ) );

}

@vertex fn sunward( @builtin( vertex_index ) v: u32, @builtin( instance_index ) which: u32 ) -> @builtin( position ) vec4f {

	let b = beads[ which ];
	if ( b.wide <= 0 || b.glass != GLASS ) { return vec4f( 0, 0, 2, 1 ); }
	return castAt( b.at + onBall( v ) * b.wide );

}
