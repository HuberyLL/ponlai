// lamp.wgsl: what lights the clouds, how they turn it, and what of it comes through them to a place.
//!use common.wgsl
//!use nets.wgsl

struct Lit {
	sun: vec4f,			// where the lamp stands; w: half its breadth, radians, if it is wide, as a great moon is
	eye: vec4f,			// w: 1 where a path may end in the light that is known already
	ground: vec4f,		// the share of its light that the sea sends back; w: how many paths from every grain are known
	thick: f32,			// 1/m for a gram of cloud in a cubic metre
	wide: f32,			// the share of light turned by more than a degree or two
	soften: f32,		// the share left when any turn is as likely
	bounces: u32,		// how often a path is turned at most
	pass_: u32,
	spp: u32,
	flashes: u32,		// how many pieces a stroke of lightning has, 0 for none
	from_: u32,			// the first layer of cells to do
	flash: vec4f,		// its light; w: how closed the sky is, 0 to 1: under a closed one the light in the clear air is followed too
	bolt: array<vec4f, 24>,	// the ends of its pieces, each as long as the next; w: how strongly the piece after it shines
	glows: f32,			// how much light a 1 stands for in what is known inside the clouds; 0: what the lamp and the sky give at the time
	beside: f32,		// 1 where weathers stand side by side: a storm may stand between a place and the lamp and yet far from being over it
};
struct Lamps { lit: array<vec4f, 16>, on: vec4f };	// the lamp's light at heights from the sea up to HIGHEST; the light of the sky on level ground

@group( 0 ) @binding( 13 ) var<uniform> V: Lit;
@group( 0 ) @binding( 14 ) var<uniform> L: Lamps;
@group( 0 ) @binding( 15 ) var bend: texture_2d<f32>;		// how light is turned ( Drops.ts ): across, 0 to 1; row by row the kinds; x: the cosine that so many shares of the light turn by, y: how strongly it is turned by an angle of PI times the square
@group( 0 ) @binding( 16 ) var shade: texture_3d<f32>;		// g/m2 of cloud between a place and the lamp
@group( 0 ) @binding( 17 ) var glow: texture_3d<f32>;		// for every grain the light that its cloud sends to the eye after it was turned more than once, times w: how much of that is known
@group( 0 ) @binding( 18 ) var air_light: texture_3d<f32>;	// the clear sky's tables ( clear.wgsl )
@group( 0 ) @binding( 19 ) var air_left: texture_3d<f32>;
@group( 0 ) @binding( 20 ) var world: texture_2d<f32>;
@group( 0 ) @binding( 21 ) var aglow: texture_2d<f32>;		// the light that comes from beyond the air, but for the moon's ( `dome_at` )
@group( 0 ) @binding( 22 ) var smooth_: sampler;			// goes round across, and ends at the other edges

const TABLE = 4096.0;
const HIGHEST = 15000.0;
const FAR_AIR = 200000.0;	// m, as far as the air's tables go
var<private> state: u32;

fn rnd() -> f32 {

	state = state * 747796405u + 2891336453u;
	let w = ( ( state >> ( ( state >> 28u ) + 4u ) ) ^ state ) * 277803737u;
	return f32( ( ( w >> 22u ) ^ w ) >> 8u ) / 16777216.0;

}

// The lamp's light at a height over the sea.
fn sunlight( h: f32 ) -> vec3f {

	let u = clamp( h / HIGHEST, 0.0, 1.0 ) * 15.0;
	let i = u32( u );
	return mix( L.lit[ i ].xyz, L.lit[ min( i + 1u, 15u ) ].xyz, fract( u ) );

}

fn row( part: u32, u: f32 ) -> vec2f {

	let x = u * ( TABLE - 1.0 );
	let i = i32( x );
	return mix( textureLoad( bend, vec2i( i, i32( part ) ), 0 ).xy, textureLoad( bend, vec2i( min( i + 1, i32( TABLE ) - 1 ), i32( part ) ), 0 ).xy, fract( x ) );

}

// Four kinds: drops, drops without the light that goes nearly straight on, ice, ice without that; the fifth and sixth are drops and ice under a wide lamp.
fn phase( c: f32, part: u32 ) -> f32 { return row( part, sqrt( clamp( acos( clamp( c, - 1.0, 1.0 ) ) / PI, 0.0, 1.0 ) ) ).y; }

fn icy( h: f32 ) -> f32 { return smoothstep( 6000.0, 7500.0, h ); }

fn turned( d: vec3f, c: f32 ) -> vec3f {

	let s = sqrt( max( 1.0 - c * c, 0.0 ) );
	let a = cis( TAU * rnd() );
	let o = select( vec3f( 1.0, 0.0, 0.0 ), vec3f( 0.0, 0.0, 1.0 ), abs( d.z ) < 0.9 );
	let x = normalize( cross( o, d ) );
	return normalize( d * c + s * ( x * a.x + cross( d, x ) * a.y ) );

}

fn scattered( d: vec3f, part: u32 ) -> vec3f { return turned( d, row( part, rnd() ).x ); }

// A wide lamp is a different place in it each time.
fn lamp() -> vec3f {

	if ( V.sun.w <= 0.0 ) { return V.sun.xyz; }
	return turned( V.sun.xyz, 1.0 - rnd() * ( 1.0 - cos( V.sun.w ) ) );

}

// How much cloud stands between a place and the lamp, as an optical depth.
fn deep_at( w: vec3f ) -> f32 {

	let k = net_of( vec3f( w.xy, max( w.z, 0.0 ) ) );
	if ( k == NETS ) { return 0.0; }
	return V.thick * in_nets( shade, k, w ).x;

}

// How much light a 1 stands for in what is known inside the clouds.
fn glowing() -> f32 { return select( dot( 0.8 * L.lit[ 5 ].xyz + L.on.xyz, vec3f( 0.1 ) ) + 1e-12, V.glows, V.glows > 0.0 ); }

// The light inside the clouds; w: 1 where it is known.
fn glow_at( w: vec3f ) -> vec4f {

	for ( var k = net_of( w ); k < NETS; k ++ ) {

		let v = in_nets( glow, k, w );
		if ( v.w > 1e-5 ) { return vec4f( glowing() * v.xyz / v.w, 1.0 ); }

	}
	return vec4f( 0.0 );

}

// The share of the lamp's light that comes through the clouds to a place: straight on ( 0 ), or any way ( 1 ): a thick cloud lets through
// what it does not throw back, and that goes by how thick it is from top to foot, however low the lamp stands.
fn through_clouds( w: vec3f, spread: f32 ) -> f32 {

	let tau = deep_at( w );
	return mix( exp( - tau * V.wide ), 1.0 / ( 1.0 + 0.092 * tau * max( V.sun.z, 0.02 ) ), spread );

}

// About how much it is where none is known: what comes down on a flat cloud goes through it as heat goes through a wall that loses a little
// of it on the way, and is the less the nearer to the wall's far side. How thick that wall is past the place: what hides the lamp from the
// sea, where its light would meet that.
const LOSES = 0.082;	// by the 1 / 800 of its light that a drop keeps ( glow.wgsl )
fn glow_guessed( w: vec3f ) -> vec3f {

	let up = 0.092 * max( V.sun.z, 0.02 );
	let over = up * deep_at( w );
	let under = max( up * deep_at( vec3f( w.xy - V.sun.xy * ( max( w.z, 0.0 ) / max( V.sun.z, 0.2 ) ), 5.0 ) ) - over, 0.0 );
	let a = LOSES * min( 0.5 + under, 500.0 );
	let b = LOSES * min( 1.0 + over + under, 500.0 );
	return ( L.on.xyz + L.lit[ 0 ].xyz * max( V.sun.z, 0.0 ) ) / PI * exp( a - b ) * ( 1.0 - exp( - 2.0 * a ) ) / ( 1.0 - exp( - 2.0 * b ) );

}

const OVERHEAD = 0.55;		// a drop in the clear air sees the clouds over it and the dark sea under it: it sends on so much of what comes down

// The share of the sky's light that comes through. What stands on the way to a lamp overhead tells how thick the clouds over a place are, `dull`; but a low
// lamp may be behind a storm a day's walk away, and the sky over the place is open. So of what stands farther on that way than OVER_ONE counts no more than
// a common cover of cloud: without it all the air in a storm's long shadow was black at dusk.
const OVER_ONE = 8000.0;	// m
const COMMON = 6.0;		// as an optical depth, straight up
fn open_over( w: vec3f, dull: f32 ) -> f32 {

	if ( V.beside <= 0.0 || V.sun.z >= 0.5 || dull > 0.95 ) { return dull; }
	let far = deep_at( w + V.sun.xyz * ( OVER_ONE / max( length( V.sun.xy ), 0.5 ) ) ) * ( 1.0 - smoothstep( 0.3, 0.5, V.sun.z ) );
	let up = max( V.sun.z, 0.02 );
	return 1.0 / max( 1.0 / max( dull, 1e-4 ) - 0.092 * max( far * up - COMMON, 0.0 ), 1.0 );

}

// The light that comes down on a level place from all round, each through the clouds: the sky's, and the lamp's that they turned. Under a
// closed sky the paths know it better than any rule.
fn round_light( w: vec3f ) -> vec3f {

	let dull = through_clouds( w, 1.0 );
	let plain = L.on.xyz * open_over( w, dull ) + L.lit[ 0 ].xyz * max( V.sun.z, 0.0 ) * max( dull - through_clouds( w, 0.0 ), 0.0 );
	if ( V.flash.w <= 0.0 ) { return plain; }
	let v = glow_at( vec3f( w.xy, max( w.z, 5.0 ) ) );
	return mix( plain, v.xyz * PI / OVERHEAD, V.flash.w * v.w );

}

// All the light that comes down on a level place.
fn daylight( w: vec3f ) -> vec3f { return round_light( w ) + L.lit[ 0 ].xyz * max( V.sun.z, 0.0 ) * through_clouds( w, 0.0 ); }

fn round_at( d: vec3f ) -> vec2f {

	let e = asin( clamp( d.z, - 1.0, 1.0 ) ) / ( 0.5 * PI );
	return vec2f( atan2( d.y, d.x ) / TAU, 0.5 + 0.5 * sign( e ) * sqrt( abs( e ) ) );

}

// The upper half of the round, evenly by the height.
fn dome_at( d: vec3f ) -> vec2f { return vec2f( 0.5 - atan2( d.y, d.x ) / TAU, 1.0 - asin( clamp( d.z, 0.0, 1.0 ) ) / ( 0.5 * PI ) ); }

// The clear sky by the way it is looked at; light that goes down finds the sea.
fn sky( o: vec3f, d: vec3f ) -> vec3f {

	let w = risen( o );
	if ( d.z < - 0.015 ) { return V.ground.xyz / PI * daylight( risen( o - d * ( w.z / d.z ) ) ); }
	return textureSampleLevel( world, smooth_, round_at( vec3f( d.xy, max( d.z, 0.0005 ) ) ), 0.0 ).xyz + textureSampleLevel( aglow, smooth_, dome_at( d ), 0.0 ).xyz;

}

// The place of the air's tables for a way and a distance: all the way round from the lamp's, the height ( finest at the horizon ), the distance.
fn air_at( d: vec3f, far: f32 ) -> vec3f {

	let n = vec3f( textureDimensions( air_light ) );
	let a = atan2( V.sun.x * d.y - V.sun.y * d.x, d.x * V.sun.x + d.y * V.sun.y ) / TAU;
	let e = asin( clamp( d.z, - 1.0, 1.0 ) ) / ( 0.5 * PI );
	let q = vec2f( 0.5 + 0.5 * sign( e ) * sqrt( abs( e ) ), sqrt( clamp( far / FAR_AIR, 0.0, 1.0 ) ) );
	return vec3f( a + 0.5 / n.x, ( q * ( n.yz - 1.0 ) + 0.5 ) / n.yz );

}
