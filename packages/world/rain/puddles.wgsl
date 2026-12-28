// needs: frame.wgsl, rings.wgsl
// Water that stands in the hollows of level ground, laid over it as the face of a river is: whatever lights that lights this too. Where it stands the ground has told ( land/ground.wgsl ).
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var depths: texture_depth_2d;
@group( 0 ) @binding( 2 ) var colours: texture_2d<f32>;

/** so high over the ground lies its face, metres */
const OVER = 0.012;
struct Told { @location( 0 ) face: vec4f, @builtin( frag_depth ) deep: f32 }

@vertex fn vs( @builtin( vertex_index ) k: u32 ) -> @builtin( position ) vec4f { return vec4f( f32( k & 1 ) * 4 - 1, f32( k >> 1 ) * 4 - 1, 0, 1 ); }
@fragment fn fs( @builtin( position ) at: vec4f ) -> Told {

	let pixel = vec2u( at.xy );
	// ( no ground is as smooth as that )
	if ( textureLoad( colours, pixel, 0 ).a > 0.001 ) { discard; }
	let depth = textureLoad( depths, pixel, 0 );
	if ( depth <= 0 ) { discard; }
	let p = placeOf( &frame, at.xy * frame.size.zw, depth );
	let clip = frame.toClip * vec4f( p + vec3f( 0, OVER, 0 ), 1 );
	let ring = ringsAt( p.xz, distance( p, frame.eye.xyz ) / frame.lens.y );
	let n = normalize( vec3f( -ring.x, 1, -ring.y ) );
	return Told( vec4f( flat8( n ), ring.z, 2 ), clip.z / clip.w );

}
