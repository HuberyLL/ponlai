// needs: common.wgsl, breeze.wgsl
// The air, one for all that is light enough to go with it. A breeze blows through it (breeze.wgsl, the
// scene's own), and what happens stirs it: drives it away or draws it in, lets it rise, turns it round. So
// all that one event lets go moves together, each as far as its weight lets it (flight.wgsl).
struct Stir {
	at: vec3f,        // where it begins
	wide: f32,        // how far it reaches there, metres
	up: vec3f,        // the way the air rises, and round which it turns
	begins: f32,      // the second
	push: f32,        // how fast the air is driven away from the middle, metres a second; below 0: drawn in
	rise: f32,        // how fast it rises
	whirl: f32,       // how fast it turns
	rough: f32,       // what part of all that goes into eddies
	lasts: f32,       // how long until a third of it is left, seconds
	ends: f32,        // until which second it is kept up, as a fire keeps up its draught; not after `begins`: it is one blow
	spare: vec2f,
}

/** The eddies of a stir: five waves, each of which moves the air across its own way, so that it never gathers anywhere. */
struct Eddy { along: vec3f, fast: f32, moves: vec3f, begins: f32 }
const EDDYING = array<Eddy, 5>(
	Eddy( vec3f( 1.3, 0.7, 0.9 ), 1.1, vec3f( 0.53, 0, - 0.766 ), 0.3 ),
	Eddy( vec3f( - 1.1, 1.6, 0.8 ), 1.7, vec3f( 0.6, 0.41, 0 ), 2.4 ),
	Eddy( vec3f( 2.3, - 1.4, 2.1 ), 2.3, vec3f( 0, 0.5, 0.333 ), 5.2 ),
	Eddy( vec3f( - 3.1, 2.7, - 2.2 ), 3.7, vec3f( 0.23, 0, - 0.324 ), 1.1 ),
	Eddy( vec3f( 4.4, 4.1, - 3.8 ), 5.3, vec3f( 0.17, - 0.182, 0 ), 3.9 ),
);
/** Whether the eddies are left out: the air as it goes on the whole; and how often in a second they turn over what is in them, all that have been asked for together. */
var<private> calm: bool = false;
var<private> churns: f32 = 0;
fn eddying( q: vec3f, time: f32 ) -> vec3f {

	var by = vec3f( 0 );
	if ( calm ) { return by; }
	for ( var i = 0u; i < 5; i ++ ) { by += EDDYING[ i ].moves * sin( dot( EDDYING[ i ].along, q ) - EDDYING[ i ].fast * time + EDDYING[ i ].begins ); }
	return by;

}

/** The air that one stir moves at a place and a second, metres a second. */
fn stirredBy( s: Stir, p: vec3f, time: f32 ) -> vec3f {

	let since = time - s.begins;
	if ( since < 0 ) { return vec3f( 0 ); }
	if ( s.ends > s.begins ) {

		// kept up: a column, that widens as it draws air in from all round and slows as it does (Morton, Taylor and Turner, Turbulent Gravitational Convection from Maintained and Instantaneous Sources, 1956)
		let left = smoothstep( 0.0, s.lasts, since ) * exp( - max( time - s.ends, 0 ) / s.lasts );
		let q = p - s.at;
		let high = dot( q, s.up );
		let aside = q - s.up * high;
		let far = max( length( aside ), 1e-4 );
		let wide = s.wide + 0.13 * max( high, 0 );
		let begun = smoothstep( - 0.3 * s.wide, 0.6 * s.wide, high );
		let within = exp( - far * far / ( wide * wide ) );
		let fast = s.rise * begun * pow( s.wide / wide, 0.4 );
		let out = aside / far;
		var by = s.up * ( fast * within ) - out * ( 0.13 * fast * min( wide / far, 2 ) * ( 1 - within ) );
		by += out * ( s.push * begun * within * far / wide * 2.3 ) + cross( s.up, out ) * ( s.whirl * begun * far / wide * exp( 0.5 - 0.5 * far * far / ( wide * wide ) ) );
		let rough = s.rough * within * ( abs( fast ) + abs( s.push ) + abs( s.whirl ) );
		churns += left * rough * 1.6 / wide;
		// (the eddies go up with the air that they are in)
		return left * ( by + rough * eddying( ( q - s.up * ( 0.7 * s.rise * time ) ) * ( 1.6 / wide ), 0.8 * time ) );

	}
	// one blow: a ring of air that rolls away from where it was struck, grows and dies down (a vortex ring, its flow taken from the stream function r r exp( - q q ) / 2)
	let left = exp( - since / s.lasts );
	let gone = 0.5 * s.rise * s.lasts * ( 1 - left );
	let wide = s.wide + 0.3 * abs( gone ) + 0.35 * abs( s.push ) * s.lasts * ( 1 - left );
	let q = ( p - s.at - s.up * gone ) / wide;
	let within = exp( - dot( q, q ) );
	if ( within < 1e-3 ) { return vec3f( 0 ); }
	let high = dot( q, s.up );
	let aside = q - s.up * high;
	let slow = left * s.wide / wide;
	var by = s.up * ( s.rise * ( 1 - dot( aside, aside ) ) ) + aside * ( s.rise * high ) + q * ( 2.3 * s.push ) + cross( s.up, aside ) * ( 1.65 * s.whirl );
	let rough = s.rough * ( abs( s.rise ) + abs( s.push ) + abs( s.whirl ) );
	by += rough * eddying( ( p - s.at ) * ( 2.2 / s.wide ), 1.3 * since * length( vec3f( s.push, s.rise, s.whirl ) ) / s.wide );
	return by * ( within * slow );

}
