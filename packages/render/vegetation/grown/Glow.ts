// What a surface's own light (Surface.ts `Glow`) is to the things beside it.
//
// Close by, one sees where it shines: along a leaf's veins, at dots a millimetre wide. What stands
// beside it sees only how much comes from each small patch of it, and a light that is gathered from
// points on the surface further apart than its dots would flicker, now on one and now between two. So
// this gives the mean over a patch wide enough to hold many of them, for the same ages that a
// surface's colours are given for.
import { outline } from './Blade.ts';
import type { Painting } from './Paint.ts';
import { AGE_STOPS, type Ages, type Glow, type Rgb, type Surface } from './Surface.ts';

/** A point of light is full within the first of these distances from its middle and gone at the second, both as shares of the way from one place for a point to the next. */
export const POINT = [ 0.1, 0.34 ] as const, BEAD = [ 0.14, 0.4 ] as const;

/** The mean of such a point over its cell: scattered points are balls that the surface cuts, those of a row are flat. */
const ball = ( [ a, b ]: readonly [ number, number ] ) => Math.PI / 3 * ( a + b ) * ( a * a + b * b ), disc = ( [ a, b ]: readonly [ number, number ] ) => Math.PI / 3 * ( a * a + a * b + b * b );
/** Of the places that have a point, some are faint: the brightness runs up over the first half of `share`. */
const lit = ( share: number ) => 0.75 * share;

/** The colour of the light at one of the ages. */
export function glowAt( glow: Glow, k: number ): Rgb {

	return typeof glow.colour[ 0 ] === 'number' ? glow.colour as Rgb : ( glow.colour as Ages )[ k ];

}

/** What a small patch of the surface sends out on the mean at each of the ages, in all directions alike; `patches` is left to the place, which either has its light or not. */
export function meanGlow( surface: Surface, sheet: Painting ): Ages | undefined {

	const { glow } = surface;
	if ( ! glow ) return undefined;
	const { all = 0, veins = 0, points, strings, inside = 0 } = glow, { width, height, data } = sheet;
	let sum = 0, area = 0;
	for ( let y = 0; y < height; y ++ ) for ( let x = 0; x < width; x ++ ) {

		// (a blade's sheet is wider than the blade: only what lies within its outline counts, less what is eaten away)
		const k = ( y * width + x ) * 4, tiles = surface.kind === 'sheet' ? surface.paint.tiles ?? 1 : 1, off = Math.abs( ( x + 0.5 ) / width * tiles % 1 - 0.5 ) / 0.49;
		const on = surface.kind === 'rind' ? 1 : off < outline( surface.paint.outline, ( y + 0.5 ) / height ) ? data[ k + 3 ] : 0;
		sum += on * Math.max( 0, all + veins * data[ k + 1 ] );
		area += on;

	}
	// (seen from all sides, a light that lies inside loses a third of what it loses edge-on)
	const part = glow.strength * ( 1 - inside / 3 ), even = part * ( sum / Math.max( area, 1 ) + ( strings ? disc( BEAD ) * lit( strings.share ) : 0 ) ), dots = part * ( points ? ball( POINT ) * lit( points.share ) : 0 );
	return AGE_STOPS.map( ( _, k ) => {

		const own = glowAt( glow, k ), other = points?.other ?? own;
		return own.map( ( c, i ) => c * even + ( c + other[ i ] ) / 2 * dots ) as unknown as Rgb;

	} ) as unknown as Ages;

}
