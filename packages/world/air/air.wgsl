// The air of the world: how much light it lets through, and how much of it it sends on to the eye.
//
// After Hillaire, A Scalable and Production Ready Sky and Atmosphere Rendering Technique (2020): one small table says
// what is left of light that crosses the air, one what comes back after many turns in it, and one, for where the eye
// is, how bright the sky is each way. All lengths here are kilometres.
const GROUND = 6360.0;
const EDGE = 6460.0;
// ( both at 615, 540 and 450 nm, where a screen's own three colours lie: with the usual 680 nm for red, where ozone takes in
// almost nothing, the sky after sunset is purple )
const BLUE = vec3f( 7.4, 14.6, 29.5 ) * 1e-3;         // what clean air scatters, a km at the ground
const DUST = 3.996e-3;                                    // what haze scatters, and what it takes in
const DUST_TAKES = 0.44e-3;
const OZONE = vec3f( 2.5, 1.75, 0.2 ) * 1e-3;
const G = 0.8;

struct Air { scatter: vec3f, dust: f32, takes: vec3f }
fn airAt( height: f32, haze: f32 ) -> Air {

	let h = max( height, 0.0 );
	let r = exp( -h / 8.0 );
	let m = haze * exp( -h / 1.2 );
	let o = max( 0.0, 1 - abs( h - 25 ) / 15 );
	var a: Air;
	a.scatter = BLUE * r;
	a.dust = DUST * m;
	a.takes = a.scatter + a.dust + DUST_TAKES * m + OZONE * o;
	return a;

}
fn phaseAir( c: f32 ) -> f32 { return 3.0 / ( 16.0 * 3.14159265 ) * ( 1 + c * c ); }
fn phaseDust( c: f32 ) -> f32 {

	// ( Cornette and Shanks 1992 )
	let k = 3.0 / ( 8.0 * 3.14159265 ) * ( 1 - G * G ) / ( 2 + G * G );
	return k * ( 1 + c * c ) / pow( 1 + G * G - 2 * G * c, 1.5 );

}

/** how far it is from a height, looking up so much ( the cosine ), to a sphere; less than nothing where it is not met */
fn toSphere( r: f32, mu: f32, sphere: f32 ) -> f32 {

	// ( written so that a few metres still count among thousands of kilometres )
	let d = r * r * mu * mu + ( sphere - r ) * ( sphere + r );
	if ( d < 0 ) { return -1; }
	let near = -r * mu - sqrt( d );
	let far = -r * mu + sqrt( d );
	return select( select( far, -1.0, far < 0 ), near, near > 0 );

}

// the table of what is let through ( Bruneton and Neyret 2008 )
fn throughAt( r: f32, mu: f32 ) -> vec2f {

	let h = sqrt( EDGE * EDGE - GROUND * GROUND );
	let rho = sqrt( max( 0.0, ( r - GROUND ) * ( r + GROUND ) ) );
	let d = max( 0.0, -r * mu + sqrt( max( 0.0, r * r * mu * mu + ( EDGE - r ) * ( EDGE + r ) ) ) );
	return vec2f( ( d - EDGE + r ) / ( rho + h - EDGE + r ), rho / h );

}
fn throughFrom( uv: vec2f ) -> vec2f {

	let h = sqrt( EDGE * EDGE - GROUND * GROUND );
	let rho = h * uv.y;
	let r = sqrt( rho * rho + GROUND * GROUND );
	let d = EDGE - r + uv.x * ( rho + h - EDGE + r );
	return vec2f( r, select( ( h * h - rho * rho - d * d ) / ( 2 * r * d ), 1.0, d == 0 ) );

}

// the table of the sky as it is seen from the eye: around from the sun, and up with more room at the horizon
fn skyAt( way: vec3f, sun: vec3f, r: f32 ) -> vec2f {

	let level = -asin( clamp( sqrt( max( 0.0, ( r - GROUND ) * ( r + GROUND ) ) ) / r, 0.0, 1.0 ) );      // the horizon lies so far under the eye's level
	let up = asin( clamp( way.y, -1.0, 1.0 ) ) - level;
	let part = select( 1.5707963 + level, 1.5707963 - level, up > 0 );
	// ( the row next to the horizon blends with none beyond it )
	let v = 0.5 + 0.5 * sign( up ) * max( sqrt( clamp( abs( up ) / part, 0.0, 1.0 ) ), 1.0 / 160 );
	let a = normalize( way.xz + vec2f( 1e-6, 0 ) );
	let b = normalize( sun.xz + vec2f( 1e-6, 0 ) );
	let turn = acos( clamp( dot( a, b ), -1.0, 1.0 ) ) / 3.14159265;
	return vec2f( sqrt( turn ), v );

}
fn skyFrom( uv: vec2f, sun: vec3f, r: f32 ) -> vec3f {

	let level = -asin( clamp( sqrt( max( 0.0, ( r - GROUND ) * ( r + GROUND ) ) ) / r, 0.0, 1.0 ) );
	let c = 2 * uv.y - 1;
	let up = level + sign( c ) * c * c * select( 1.5707963 + level, 1.5707963 - level, c > 0 );
	let turn = uv.x * uv.x * 3.14159265;
	let b = normalize( sun.xz + vec2f( 1e-6, 0 ) );
	let side = vec2f( -b.y, b.x );
	let d = b * cos( turn ) + side * sin( turn );
	return vec3f( d.x * cos( up ), sin( up ), d.y * cos( up ) );

}
