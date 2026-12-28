// needs: what Light.ts `looking` has
// How brightly a blaze is to be drawn where it is as bright round about as it is there. The picture is exposed for what stands round the
// fire: the fire of a night, drawn as it is, is but a tint by day, while the eye, which sees far more of light and dark than a picture
// holds, still sees it shine. So it is given more light the more there is about it: by the eighth root, or so, as little as will do.
@group( 0 ) @binding( 0 ) var<storage, read_write> around: array<f32>;

/** What a level card in the open gets of the sky and of a great moon in a clear night, over pi: there a blaze is as bright as it says. */
const NIGHT = 0.0023;

@compute @workgroup_size( 1 ) fn main() {

	let lit = skyToward( vec3f( 0, 1, 0 ), 1.5 ) + mist.light * ( max( mist.toward.y, 0 ) / PI );
	around[ 0 ] = clamp( pow( max( dot( lit, vec3f( 0.2126, 0.7152, 0.0722 ) ), 1e-6 ) / NIGHT, 0.12 ), 0.8, 2 );

}
