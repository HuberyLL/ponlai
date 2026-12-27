enable atomic_vec2u_min_max;
// What the eye sees at each pixel: how deep, and of what. The two are kept in one step, so that the nearest wins whoever comes first.
@group( 0 ) @binding( 7 ) var<storage, read_write> nearest: array<atomic<vec2u>>;
fn keep( pixel: u32, deep: f32, id: u32 ) { atomicStoreMax( &nearest[ pixel ], vec2u( id, bitcast<u32>( max( deep, 0 ) ) ) ); }
