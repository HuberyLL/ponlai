// Checks that each colour-vision mode keeps the interface's state colours apart, with no browser.
//
// The colour-vision modes (the settings' 色盲模式) replace the state colours a dichromat would
// confuse (packages/game/ui/Palette.ts). For each mode it simulates that vision on the mode's
// palette and checks that every pair of state colours (Palette.ts `STATE_PAIRS`: danger against the
// grades' other colours and the need bars it turns, the bars against each other) stays at least
// `MIN_STATE_DIFFERENCE` apart in CIEDE2000, under the simulated vision and under normal vision, so a
// player who shares the screen still reads them. Normal vision's own palette ('off') is the art's and
// is not held to it. The grades told apart by lightness and form (`LIGHTNESS_PAIRS`: a death's ink, a
// feat's gold, the rest's white) stay `MIN_LIGHTNESS_DIFFERENCE` apart in CIELAB L* in every mode under
// every vision, normal vision's palette included.
// Run it after a change to the palette or a mode; it is part of `npm run check`.
//
// The simulation is Machado, Oliveira and Fernandes, "A Physiologically-based Model for Simulation
// of Color Vision Deficiency" (IEEE TVCG, 2009), at severity 1 (dichromacy, the hardest case),
// applied in linear sRGB. The difference is CIEDE2000 as Sharma, Wu and Dalal give it ("The
// CIEDE2000 Color-Difference Formula", Color Research and Application, 2005), on CIELAB under D65.
//
// Usage:
//   node tools/game/verify-palette.mjs [--table]
//
// Options:
//   --table   also print every mode's differences, pair by pair, under each vision
//
// Output: one line on stdout naming what passed and the count of assertions made (with `--table`,
// the table first); a failed assertion's message and stack on stderr.
//
// GPU lock and browser: neither. Cost: under a second, CPU only.
//
// Exit codes: 0 every check passes; 1 a check failed (the assertion is thrown).
import '../kit/help.mjs';
import { assert, assertions } from '../kit/assert-count.mjs';
import { COLOUR_VISION, LIGHTNESS_PAIRS, MIN_LIGHTNESS_DIFFERENCE, MIN_STATE_DIFFERENCE, STATE_PAIRS, palette } from '../../packages/game/ui/Palette.ts';

// Machado et al. 2009, severity 1.0, on linear sRGB
const SIMULATION = {
	off: null,
	protan: [ [ 0.152286, 1.052583, - 0.204868 ], [ 0.114503, 0.786281, 0.099216 ], [ - 0.003882, - 0.048116, 1.051998 ] ],
	deutan: [ [ 0.367322, 0.860646, - 0.227968 ], [ 0.280085, 0.672501, 0.047413 ], [ - 0.011820, 0.042940, 0.968881 ] ],
	tritan: [ [ 1.255528, - 0.076749, - 0.178779 ], [ - 0.078411, 0.930809, 0.147602 ], [ 0.004733, 0.691367, 0.303900 ] ],
};

const linear = ( c ) => ( c <= 0.04045 ? c / 12.92 : ( ( c + 0.055 ) / 1.055 ) ** 2.4 );

/** A hex colour's CIELAB (D65) as the vision sees it. */
function seen( hex, vision ) {

	const n = parseInt( hex.slice( 1 ), 16 );
	let rgb = [ ( n >> 16 ) & 255, ( n >> 8 ) & 255, n & 255 ].map( ( v ) => linear( v / 255 ) );
	const m = SIMULATION[ vision ];
	if ( m ) rgb = m.map( ( row ) => Math.min( Math.max( row[ 0 ] * rgb[ 0 ] + row[ 1 ] * rgb[ 1 ] + row[ 2 ] * rgb[ 2 ], 0 ), 1 ) );
	const [ r, g, b ] = rgb;
	const xyz = [ ( 0.4124 * r + 0.3576 * g + 0.1805 * b ) / 0.95047, 0.2126 * r + 0.7152 * g + 0.0722 * b, ( 0.0193 * r + 0.1192 * g + 0.9505 * b ) / 1.08883 ];
	const f = ( t ) => ( t > 216 / 24389 ? Math.cbrt( t ) : ( 24389 / 27 * t + 16 ) / 116 );
	const [ fx, fy, fz ] = xyz.map( f );
	return [ 116 * fy - 16, 500 * ( fx - fy ), 200 * ( fy - fz ) ];

}

/** CIEDE2000 between two CIELAB colours (kL = kC = kH = 1). */
function ciede2000( [ L1, a1, b1 ], [ L2, a2, b2 ] ) {

	const rad = Math.PI / 180, deg = ( y, x ) => ( x === 0 && y === 0 ? 0 : ( Math.atan2( y, x ) / rad + 360 ) % 360 );
	const Cm = ( Math.hypot( a1, b1 ) + Math.hypot( a2, b2 ) ) / 2;
	const G = 0.5 * ( 1 - Math.sqrt( Cm ** 7 / ( Cm ** 7 + 25 ** 7 ) ) );
	const A1 = a1 * ( 1 + G ), A2 = a2 * ( 1 + G );
	const C1 = Math.hypot( A1, b1 ), C2 = Math.hypot( A2, b2 );
	const h1 = deg( b1, A1 ), h2 = deg( b2, A2 );
	let dh = 0;
	if ( C1 * C2 !== 0 ) dh = h2 - h1 > 180 ? h2 - h1 - 360 : h2 - h1 < - 180 ? h2 - h1 + 360 : h2 - h1;
	const dL = L2 - L1, dC = C2 - C1, dH = 2 * Math.sqrt( C1 * C2 ) * Math.sin( dh * rad / 2 );
	const L = ( L1 + L2 ) / 2, C = ( C1 + C2 ) / 2;
	let h = h1 + h2;
	if ( C1 * C2 !== 0 ) h = Math.abs( h1 - h2 ) > 180 ? ( h1 + h2 + ( h1 + h2 < 360 ? 360 : - 360 ) ) / 2 : ( h1 + h2 ) / 2;
	const T = 1 - 0.17 * Math.cos( ( h - 30 ) * rad ) + 0.24 * Math.cos( 2 * h * rad ) + 0.32 * Math.cos( ( 3 * h + 6 ) * rad ) - 0.20 * Math.cos( ( 4 * h - 63 ) * rad );
	const dTheta = 30 * Math.exp( - ( ( ( h - 275 ) / 25 ) ** 2 ) );
	const RC = 2 * Math.sqrt( C ** 7 / ( C ** 7 + 25 ** 7 ) );
	const SL = 1 + 0.015 * ( L - 50 ) ** 2 / Math.sqrt( 20 + ( L - 50 ) ** 2 ), SC = 1 + 0.045 * C, SH = 1 + 0.015 * C * T;
	const RT = - Math.sin( 2 * dTheta * rad ) * RC;
	return Math.sqrt( ( dL / SL ) ** 2 + ( dC / SC ) ** 2 + ( dH / SH ) ** 2 + RT * ( dC / SC ) * ( dH / SH ) );

}

// the formula against Sharma et al.'s published test pairs (their table 1, pairs 1, 7, 17 and 25)
for ( const [ a, b, expected ] of [
	[ [ 50, 2.6772, - 79.7751 ], [ 50, 0, - 82.7485 ], 2.0425 ],
	[ [ 50, 0, 0 ], [ 50, - 1, 2 ], 2.3669 ],
	[ [ 50, 2.5, 0 ], [ 73, 25, - 18 ], 27.1492 ],
	[ [ 60.2574, - 34.0099, 36.2677 ], [ 60.4626, - 34.1751, 39.4387 ], 1.2644 ],
] ) assert.ok( Math.abs( ciede2000( a, b ) - expected ) < 1e-4, `CIEDE2000 gives ${ expected } for Sharma et al.'s pair` );

const table = [];
for ( const mode of COLOUR_VISION ) {

	const colours = palette( mode );
	for ( const vision of Object.keys( SIMULATION ) ) {

		const row = STATE_PAIRS.map( ( [ a, b ] ) => [ `${ a }-${ b }`, ciede2000( seen( colours[ a ], vision ), seen( colours[ b ], vision ) ) ] );
		const lit = LIGHTNESS_PAIRS.map( ( [ a, b ] ) => [ `${ a }-${ b } L*`, Math.abs( seen( colours[ a ], vision )[ 0 ] - seen( colours[ b ], vision )[ 0 ] ) ] );
		table.push( `${ mode.padEnd( 7 ) } seen ${ vision.padEnd( 7 ) } ${ [ ...row, ...lit ].map( ( [ pair, d ] ) => `${ pair } ${ d.toFixed( 1 ) }` ).join( '  ' ) }` );
		for ( const [ pair, d ] of lit ) assert.ok( d >= MIN_LIGHTNESS_DIFFERENCE, `${ mode }'s ${ pair } is ${ d.toFixed( 1 ) } apart under ${ vision } vision, under ${ MIN_LIGHTNESS_DIFFERENCE }` );
		if ( mode === 'off' || ( vision !== mode && vision !== 'off' ) ) continue;
		for ( const [ pair, d ] of row ) assert.ok( d >= MIN_STATE_DIFFERENCE, `${ mode }'s ${ pair } is ${ d.toFixed( 1 ) } apart under ${ vision } vision, under ${ MIN_STATE_DIFFERENCE }` );

	}

}
assert.equal( palette( 'none of these' ), palette( 'off' ), 'an unknown mode is normal vision' );
if ( process.argv.includes( '--table' ) ) console.log( table.join( '\n' ) );
console.log( `The colour-vision modes keep the state colours apart: ${ COLOUR_VISION.length - 1 } modes passed (${ assertions() } assertions).` );
