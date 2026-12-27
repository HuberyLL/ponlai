// before.wgsl: the clear air on a look's way: what it leaves of the light of a place, what it adds, and how the clouds' shade dims that ( veil.wgsl ).
//!use lamp.wgsl

const REACH = 150000.0;		// m, as far as a look goes
const SLICES = 32u;			// of a way, each a little longer than the one before
const PART = 8u;			// texels of a picture, each way, that share one way through the air

// How far a line goes till it is over a height.
fn rises_to( o: vec3f, d: vec3f, high: f32 ) -> f32 {

	let a = dot( d.xy, d.xy ) * BEND;
	let b = d.z + 2.0 * dot( o.xy, d.xy ) * BEND;
	let c = high - o.z - dot( o.xy, o.xy ) * BEND;
	if ( c <= 0.0 ) { return 0.0; }
	let q = sqrt( b * b + 4.0 * a * c );
	return select( ( q - b ) / max( 2.0 * a, 1e-12 ), 2.0 * c / max( q + b, 1e-12 ), b > 0.0 );

}

struct Before { left: vec3f, light: vec3f };
// What the air before a place leaves of its light, and what it adds.
fn before( d: vec3f, r: f32 ) -> Before {

	let u = air_at( d, r );
	return Before( textureSampleLevel( air_left, smooth_, u, 0.0 ).xyz, textureSampleLevel( air_light, smooth_, u, 0.0 ).xyz );

}

// How far off a slice ends.
fn ends_at( k: u32 ) -> f32 { let u = f32( k + 1u ) / f32( SLICES ); return REACH * u * u; }

// The clouds' shade in that air up to a distance: the share of its own light that is left, and the grey light under the clouds that comes in the
// place of the rest. ( A share, not how much is lost: under a storm hardly a hundredth is left, and a small difference of large numbers tells nothing. )
struct Dimmed { keeps: vec3f, grey: vec3f };

// For a texel of the picture. round_: whether that goes all the way round. The table holds the shares in its first half, the grey light in the other.
fn dimmed( veil: texture_3d<f32>, q: vec2f, r: f32, round_: bool ) -> Dimmed {

	let n = vec3f( textureDimensions( veil ) );
	let u = column( q, n.xy, round_ );
	let k = slice_at( r );
	// ( a slice tells of its end; before the first one's there is as much less grey light as the way is shorter )
	let z = max( k, 1.0 ) - 0.5;
	return Dimmed( textureSampleLevel( veil, smooth_, vec3f( u, z / n.z ), 0.0 ).xyz, textureSampleLevel( veil, smooth_, vec3f( u, ( z + f32( SLICES ) ) / n.z ), 0.0 ).xyz * min( k * k, 1.0 ) );

}
fn slice_at( r: f32 ) -> f32 { return sqrt( clamp( r / REACH, 0.0, 1.0 ) ) * f32( SLICES ); }

// Where a texel's way stands in the table; only what goes all the way round has something beyond its sides.
fn column( q: vec2f, n: vec2f, round_: bool ) -> vec2f {

	let u = q / ( n * f32( PART ) );
	return vec2f( select( clamp( u.x, 0.5 / n.x, 1.0 - 0.5 / n.x ), u.x, round_ ), u.y );

}
