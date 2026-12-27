// What the sun sees at each pixel of a square: how deep alone.
@group( 0 ) @binding( 7 ) var<storage, read_write> nearest: array<atomic<u32>>;
fn keep( pixel: u32, deep: f32, id: u32 ) { atomicMax( &nearest[ pixel ], bitcast<u32>( max( deep, 0 ) ) ); }
