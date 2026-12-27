// What the water is made of: a clear coast's, by the numbers of the pipeline's sea ( packages/render/sea, demos/scenes/cove ), and a river's, by those of its brooks ( demos/scenes/glade ).
/** what a metre of it takes of light; how soon its own light fills one, and that light as a share of what a white card sends back */
const TAKES = vec3f( 0.18, 0.0738, 0.038 );
const FILLS = vec3f( 0.6, 0.3, 0.35 );
const OWN = vec3f( 0.0, 0.0748, 0.0959 );
// ( clear water from a wood: it takes a little more than pure water does, what leaves have left in it most of all of the blue, and hardly anything
// hangs in it that would send light back. So a bed two metres down is still seen, only greener )
const RIVER_TAKES = vec3f( 0.32, 0.075, 0.07 );
const RIVER_FILLS = vec3f( 0.8, 0.3, 0.3 );
const RIVER_OWN = vec3f( 0.0063, 0.025, 0.0219 );
/** foam that lies thin, which lets the water's own light through, and thick */
const THIN_FOAM = vec3f( 0.64, 0.77, 0.8 );
const THICK_FOAM = vec3f( 0.86, 0.88, 0.89 );

/** How deep something lies in the water, told with which water it is, and what a metre of that takes. */
fn deepTold( deep: f32, river: bool ) -> f32 { return select( deep, -deep - 1e-3, river ); }
fn takesAt( told: f32 ) -> vec3f { return select( TAKES, RIVER_TAKES, told < 0 ); }
