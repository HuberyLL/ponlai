// needs: common.wgsl, mist.wgsl
// How the block of cells lies in which the mist before the eye is worked out (shafts.wgsl) and read (hazed.wgsl):
// columns so many pixels wide, cut into slices that grow longer with the distance. It is counted from where the
// mist begins on each ray.
const WIDE_CELL = 8.0;
const FOREVER = 1e7;
/** How much longer the last slice is than the first: e to this. */
const GROWS = 4.0;

/** The ray through a spot of the picture, in pixels; its end lies one metre along the view. */
fn rayAt( eye: Eye, spot: vec2f ) -> vec3f {

	let q = spot / vec2f( eye.right.w, eye.up.w ) * 2 - 1;
	return eye.ahead.xyz + eye.right.xyz * ( q.x - eye.jitter.x ) + eye.up.xyz * ( - q.y - eye.jitter.y );

}

/** The longest way through the mist that is worked out, metres: to its far corner, or to where nothing comes through any more. */
fn longest() -> f32 { return min( 5.8 / mist.thick, 2.9 * mist.far ); }

/** How far along its way a part of all the slices goes, metres; and back. */
fn metresAt( part: f32 ) -> f32 { return longest() * ( exp( GROWS * part ) - 1 ) / ( exp( GROWS ) - 1 ); }
fn partAt( metres: f32 ) -> f32 { return min( log( 1 + metres / longest() * ( exp( GROWS ) - 1 ) ) / GROWS, 1 ); }
