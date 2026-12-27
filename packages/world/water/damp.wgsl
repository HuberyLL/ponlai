// needs: soaked.wgsl ( render/sea )
// How dark ground and stones are that water has run over, or that lie in it.
const PORES_SAND = 2.0;
const PORES_ROCK = 1.35;

/** A colour with water in its pores, as an eye in the air sees it and as one sees it through the water: of what it sends up the water's face mirrors half back, and what gets out is spread over more of the air. */
fn dampOf( colour: vec3f, pores: f32 ) -> vec3f {

	let own = soaked( colour, pores );
	return own / ( 1.34 * 1.34 ) / ( 1 - 0.48 * own );

}
