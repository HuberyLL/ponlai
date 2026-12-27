// aloft.wgsl: the light in the air of a box, for what flies there: how much of it goes each of six ways through every cell of it (whoever knows the light of the
// place fills it). A drop of water sends most of what it gets on along its way, bent a little, and in a crowd of drops the light goes from one to the next until it
// comes from everywhere: such a crowd is far brighter than its drops would be one by one, most on the side that the light comes from.

struct Aloft {
	corner: vec3f,			// the box
	cell: f32,
	cells: vec3f,
	slack: f32,
	toward: vec4f,			// to the sun
	sunlight: vec4f,		// the free sun's, on a face turned to it
	breath_corner: vec4f,	// where the crowds are told of; how thick a fall is, metres
	breath_size: vec4f,		// 0: nowhere
};

@group( 0 ) @binding( 9 ) var<uniform> O: Aloft;
@group( 0 ) @binding( 10 ) var aloft: texture_3d<f32>;		// six times as wide as the box: what a white face turned east, west, north, south, up, down sends back of all the light but the sun's; the first's last number: whether there is air, the second's: the share of the sun that comes
@group( 0 ) @binding( 11 ) var breath: texture_3d<f32>;		// what part of a beam a metre of the air stops: by its mist; by the drops that fall through it (breath.wgsl), which has cells of its own
@group( 0 ) @binding( 6 ) var smooth_round: sampler;

fn light_from( p: vec3f, face: f32 ) -> vec4f {

	let q = clamp( ( p - O.corner ) / O.cell, vec3f( 0.5 ), O.cells - 0.5 );
	return textureSampleLevel( aloft, smooth_round, ( q + vec3f( face * O.cells.x, 0.0, 0.0 ) ) / ( O.cells * vec3f( 6.0, 1.0, 1.0 ) ), 0.0 );

}

// Henyey and Greenstein's law, of mean 1 over all ways.
fn thrown_on( c: f32, g: f32 ) -> f32 {

	return ( 1.0 - g * g ) / pow( 1.0 + g * g - 2.0 * g * c, 1.5 );

}

// How much of a crowd falls at a place: 0 a drop by itself, 1 so many that no light gets through.
fn crowded( p: vec3f ) -> f32 {

	if ( O.breath_size.x <= 0.0 ) { return 0.45; }
	let q = ( p - O.breath_corner.xyz ) / O.breath_size.xyz;
	return 1.0 - exp( - 0.6 * O.breath_corner.w * textureSampleLevel( breath, smooth_round, q, 0.0 ).g );

}

// The light that drops at a place send on along d. alone: 1 for one by itself, 0 deep in a crowd.
fn from_drops( p: vec3f, d: vec3f, alone: f32 ) -> vec3f {

	let east = light_from( p, 0.0 );
	let west = light_from( p, 1.0 );
	let clear = max( east.a, 1e-3 );
	let push = 1.0 * alone;
	var sum = east.rgb * ( 1.0 - push * d.x ) + west.rgb * ( 1.0 + push * d.x );
	sum += light_from( p, 2.0 ).rgb * ( 1.0 - push * d.y ) + light_from( p, 3.0 ).rgb * ( 1.0 + push * d.y );
	sum += light_from( p, 4.0 ).rgb * ( 1.0 - push * d.z ) + light_from( p, 5.0 ).rgb * ( 1.0 + push * d.z );
	let sun = O.sunlight.rgb * west.a / ( 4.0 * PI ) * mix( 2.2 + 1.2 * dot( d, O.toward.xyz ), mix( 1.0, thrown_on( dot( d, - O.toward.xyz ), 0.7 ), 0.65 ), alone );
	return ( sum / 6.0 + sun ) / clear;

}
