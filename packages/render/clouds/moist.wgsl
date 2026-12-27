// moist.wgsl: how much of the air's water is cloud. Two numbers ride with a parcel unchanged while it rises, cools and mixes: its
// liquid-water potential temperature (here less 300 K) and all its water, vapour and drops together (grams in a kilogram). What
// the air cannot hold as vapour at its height is cloud. So the flat base, all at one height, is not drawn: it is where rising air
// has cooled enough.
//!use common.wgsl

const LV = 2.5e6;		// heat that a kilogram of vapour gives off as it condenses
const CP = 1004.0;
const RV = 461.5;

// Grams of vapour that a kilogram of air can hold (Bolton 1980), from its temperature and pressure.
fn holds( t: f32, p: f32 ) -> f32 {

	let e = 611.2 * exp( 17.67 * ( t - 273.15 ) / ( t - 29.65 ) );
	return 622.0 * e / ( p - 0.378 * e );

}

// Grams of cloud in a kilogram; below zero, how far the air is from having any. The heat of condensing lets warmer air hold more,
// so the excess is shared between the two; two rounds are exact to a thousandth.
fn excess( h: f32, q: f32, p: f32, exner: f32 ) -> f32 {

	let t0 = ( h + 300.0 ) * exner;
	let warm = LV / CP * 0.001;
	var t = t0;
	var c = 0.0;

	for ( var k = 0u; k < 3u; k ++ ) {

		let s = holds( t, p );
		let slope = LV * s / ( RV * t * t );
		c = ( q - s + slope * ( t - t0 ) ) / ( 1.0 + slope * warm );
		t = t0 + warm * max( c, 0.0 );

	}

	return c;

}

// The potential temperature that decides whether air rises: vapour makes it lighter, drops heavier.
fn lightness( h: f32, q: f32, p: f32, exner: f32 ) -> f32 {

	let c = max( excess( h, q, p, exner ), 0.0 );
	let theta = h + 300.0 + LV / CP * 0.001 * c / exner;
	return theta * ( 1.0 + 0.000608 * ( q - c ) - 0.001 * c );

}
