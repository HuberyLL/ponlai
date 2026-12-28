// needs: common.wgsl
// Four smooth uneven fields of their own (uneven.wgsl), read from a block that is worked out once: cheaper than noise that is
// reckoned where it is asked, and the same everywhere.
@group( 0 ) @binding( 18 ) var uneven: texture_3d<f32>;
@group( 0 ) @binding( 19 ) var repeats: sampler;

/** All four at a place, each about 0 on the whole and from - 1 to 1; the block goes on without a seam after each whole number, and its largest lumps are a quarter of that wide. */
fn lumpsAt( q: vec3f ) -> vec4f { return ( textureSampleLevel( uneven, repeats, q, 0 ) - 0.5 ) * 2; }
