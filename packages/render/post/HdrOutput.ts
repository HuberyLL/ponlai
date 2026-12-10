import { Fn, max, mix, pow, step, vec3, exp, float } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import { settings } from '../Settings.ts';
type V3 = THREE.Node<'vec3'>;

// The HDR output: highlights shown past SDR white on a display that can show them.
//
// A float canvas the display shows past SDR white, and the display chain's highlights extended
// into it.
//
// `hdr=on` (a load setting: the canvas's format is chosen once, as the renderer is made; the game
// sets it from the player's display settings on a display that reports a high dynamic range) makes
// the canvas rgba16float with the browser's extended tone mapping (three's `outputType`, which
// configures WebGPU's `toneMapping: { mode: 'extended' }`): values over 1 show brighter than SDR
// white, up to what the display can. The canvas's colour space stays sRGB, extended: a value is an
// sRGB code, 1 SDR white, and over 1 the sRGB curve goes on (its power segment, unbounded).
//
// A browser that does not know the extended mode drops it and shows values over 1 as 1: the
// pipeline reads back the canvas's configuration (Pipeline.ts `hdr`), and such a load takes the
// shoulder into SDR white with the paper white at 1, and offers no HDR in the menu.
//
// The display chain (PipelineDisplay.ts) builds its HDR grade only on such a load. An SDR load builds
// the chain as it was but for the brightness calibration's branch, which a uniform keeps off, so an
// SDR frame is the same to the byte. Under HDR:
// - The tone curve (ToneCurve.ts) is the same below an exposed input of 1 (its value there is
//   ToneCurve.ts ONE, two thirds of white): shadows and mid tones as SDR draws them. Over 1 it rises
//   into the peak instead of the shoulder into white: y = y1 + ( P - y1 )( 1 - e^( -s ( x - 1 ) /
//   ( P - y1 ) ) ), y1 and s the SDR curve's value and slope at 1, so the join has no kink, and P the
//   peak in the curve's units (`gradedPeak`). It is the usual HDR display mapping: the SDR curve below
//   a knee, an exponential shoulder over it.
// - The grade's tables (GradeLut.ts) take values to 1: a colour over 1 is scaled down by its largest
//   channel, graded and scaled back, so the grade's hue and saturation hold in the highlights. The
//   peak is reached where the tables keep white at white; a grade that dims or tints white lowers
//   it by as much.
// - The BT.709 code is no longer clamped at 1. The canvas shows it as sRGB, as under SDR; the paper
//   white scales what the display shows (sRGB decoded, scaled, encoded again), 1 the system's SDR
//   white. The player's brightness bends the codes under 1 only. No dither: a float canvas has no
//   8-bit steps. The upscale's sharpening (FSR.ts `rcas`) limits its lobe at the cross's largest
//   value instead of 1.
// - The peak and the paper white are the player's (Pipeline.ts `setHdr`), as multiples of SDR white,
//   and act at once; the paper white is at most the peak.
// Under the test mode the canvas is SDR: tools' pages do not read the player's settings, so the
// option is off unless the address names it.

/** Whether this load draws to an HDR canvas (`hdr=on`). */
export const HDR = settings.get( 'hdr' ) === 'on';

/** The sRGB EOTF, extended over 1 (codes are non-negative here). */
export const srgbDecode = Fn( ( [ c ]: [ V3 ] ) => {

	return mix( c.div( 12.92 ), pow( max( c, vec3( 0.04045 ) ).add( 0.055 ).div( 1.055 ), vec3( 2.4 ) ), step( vec3( 0.04045 ), c ) );

} ).setLayout( { name: 'srgbDecode', type: 'vec3', inputs: [ { name: 'c', type: 'vec3' } ] } );

/** The sRGB OETF, extended over 1. */
export const srgbEncode = Fn( ( [ l ]: [ V3 ] ) => {

	return mix( l.mul( 12.92 ), pow( max( l, vec3( 0.0031308 ) ), vec3( 1 / 2.4 ) ).mul( 1.055 ).sub( 0.055 ), step( vec3( 0.0031308 ), l ) );

} ).setLayout( { name: 'srgbEncode', type: 'vec3', inputs: [ { name: 'l', type: 'vec3' } ] } );

/** The HDR shoulder over an exposed input of 1, per channel: `x` the curve's input, `y` the SDR
 * curve's value (unclamped), `knee` ( y1, s, P ): the SDR curve's value and slope at 1 and the peak. */
export const hdrShoulder = Fn( ( [ x, y, knee ]: [ V3, V3, V3 ] ) => {

	const room = max( knee.z.sub( knee.x ), float( 1e-3 ) );
	const over = vec3( knee.x ).add( vec3( room ).mul( vec3( 1 ).sub( exp( x.sub( 1 ).mul( knee.y ).div( room ).negate() ) ) ) );
	return mix( y, over, step( vec3( 1 ), x ) );

} ).setLayout( { name: 'hdrShoulder', type: 'vec3', inputs: [ { name: 'x', type: 'vec3' }, { name: 'y', type: 'vec3' }, { name: 'knee', type: 'vec3' } ] } );

/** The SDR tone curve's value and slope at an input of 1, from its coefficients [ a, b, c, d, e, f ]
 * (ToneCurve.ts). */
export function kneeOf( k: readonly number[] ): { y1: number; slope: number } {

	const [ a, b, c, d, e, f ] = k;
	const n = a + b + c, dn = 3 * a + 2 * b + c;
	const den = d + e + f + 1, dd = 3 * d + 2 * e + f;
	return { y1: n / den, slope: ( dn * den - n * dd ) / ( den * den ) };

}

/** The peak in the grade's linear units (what the tone curve rises to) for a peak `peak` the display
 * shows, a multiple of the paper white: the display's sRGB decoding and the BT.709 encoding undone. */
export function gradedPeak( peak: number ): number {

	const code = peak <= 0.0031308 ? peak * 12.92 : 1.055 * peak ** ( 1 / 2.4 ) - 0.055;
	return code < 0.081 ? code / 4.5 : ( ( code + 0.099 ) / 1.099 ) ** ( 1 / 0.45 );

}
