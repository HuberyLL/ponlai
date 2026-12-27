// soaked.wgsl: how dark ground gets with water between its grains.

// The colour of ground whose pores are full of water, by its dry one. pores: how many times less a grain turns light aside in water than in
// air: 2 for sand, 1.35 for rock, which has few of them. (Kubelka and Munk's law for a thick layer.)
fn soaked( colour: vec3f, pores: f32 ) -> vec3f {

	let k = pores * ( 1.0 - colour ) * ( 1.0 - colour ) / max( 2.0 * colour, vec3f( 1e-4 ) );
	return 1.0 / ( 1.0 + k + sqrt( k * ( k + 2.0 ) ) );

}
