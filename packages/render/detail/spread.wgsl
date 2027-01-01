// The light on a surface whose ways of facing are spread: what a crown's stand-in, a bark's or a
// moss's turns back, when hundreds of ways to face are gathered in one.
//
// A gathered normal is as long as its members agree. It is read as a share that faces that way and a rest that
// faces all ways alike, which has the same length: both can be summed exactly, and one normal of length 1 is the plain rule.
// `v` to the eye, `l` to the light, both of length 1.

const TURN = 3.14159265;

/** The mean, over all ways to face, of the light a face gets and the eye sees of it, for so much between them. */
fn anyWay( c: f32 ) -> f32 {

	let g = acos( clamp( c, - 1, 1 ) );
	return ( sin( g ) + ( TURN - g ) * cos( g ) ) / ( 6 * TURN );

}

/** How strongly what the eye sees of a solid surface is lit. */
fn litSolid( n: vec3f, agree: f32, v: vec3f, l: vec3f ) -> f32 {

	let see = max( dot( n, v ), 1e-3 );
	return ( agree * see * max( dot( n, l ), 0 ) + ( 1 - agree ) * anyWay( dot( v, l ) ) ) / ( agree * see + ( 1 - agree ) * 0.25 );

}

/** The same of a sheet: x, its face lit and seen, y, its back lit and seen, z, one side lit and the other seen. */
fn litSheet( n: vec3f, agree: f32, v: vec3f, l: vec3f ) -> vec3f {

	let sees = dot( n, v );
	let see = max( abs( sees ), 1e-3 );
	let gets = dot( n, l );
	let c = dot( v, l );
	let any = ( 1 - agree ) * anyWay( c );
	let one = agree * see * max( select( - gets, gets, sees > 0 ), 0 );
	let other = agree * see * max( select( gets, - gets, sees > 0 ), 0 );
	return vec3f( select( 0, one, sees > 0 ) + any, select( one, 0, sees > 0 ) + any, other + 2 * ( 1 - agree ) * anyWay( - c ) ) / ( agree * see + ( 1 - agree ) * 0.5 );

}

/** The share of its face among what the eye sees of a sheet. */
fn faceSeen( n: vec3f, agree: f32, v: vec3f ) -> f32 {

	let sees = dot( n, v );
	return ( agree * max( sees, 0 ) + ( 1 - agree ) * 0.25 ) / max( agree * abs( sees ) + ( 1 - agree ) * 0.5, 1e-4 );

}

/** What part of what the eye sees of it faces that one way, and not all ways alike. */
fn sameSeen( n: vec3f, agree: f32, v: vec3f, sheet: bool ) -> f32 {

	let one = agree * max( select( dot( n, v ), abs( dot( n, v ) ), sheet ), 1e-3 );
	return one / ( one + ( 1 - agree ) * select( 0.25, 0.5, sheet ) );

}

/** Its gloss: a rough mirror's, blunter the less the faces agree, and at last one that mirrors all ways alike. */
fn gloss( n0: vec3f, agree: f32, v: vec3f, l: vec3f, rough: f32, strength: f32, sheet: bool ) -> f32 {

	let n = select( n0, - n0, sheet && dot( n0, v ) < 0 );
	let h = normalize( v + l );
	let bounced = strength + ( 1 - strength ) * pow( 1 - clamp( dot( v, h ), 0, 1 ), 5 );
	let a0 = rough * rough;
	// (Toksvig, Mipmapping Normal Maps, 2004)
	let power = 2 / ( a0 * a0 ) - 2;
	// ( both nothing where the ways do not agree at all and the surface is as rough as can be )
	let blunt = agree / max( agree + power * ( 1 - agree ), 1e-6 );
	let a2 = 2 / ( blunt * power + 2 );
	let nl = max( dot( n, l ), 0 );
	let nv = max( dot( n, v ), 0.08 );
	let nh = max( dot( n, h ), 0 );
	let d = a2 / ( TURN * pow( nh * nh * ( a2 - 1 ) + 1, 2 ) );
	let hides = 0.5 / ( nl * sqrt( nv * nv * ( 1 - a2 ) + a2 ) + nv * sqrt( nl * nl * ( 1 - a2 ) + a2 ) + 1e-5 );
	return bounced * mix( 1 / ( 4 * TURN ), d * hides * nl, sameSeen( n, agree, v, sheet ) );

}
