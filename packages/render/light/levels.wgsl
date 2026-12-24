// needs: common.wgsl, volume.wgsl
// Where the volume's levels stand. Declares its binding itself, beside the probes'.
@group( 3 ) @binding( 0 ) var<uniform> volume: Volume;

/** How far inside a level a place lies, in its cells: below 0 it is out of the probes' reach. */
fn inside( level: u32, p: vec3f ) -> f32 {

	let q = ( p - volume.levels[ level ].xyz ) / volume.levels[ level ].w;
	let d = min( q, vec3f( CELLS ) - q );
	return min( d.x, min( d.y, d.z ) ) - 1;

}

/** The finest level a place lies in; LEVELS if none. */
fn levelOf( p: vec3f ) -> u32 {

	var l = 0u;
	while ( l < LEVELS && inside( l, p ) < 0 ) { l ++; }
	return l;

}
