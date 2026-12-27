// Pictures in rows: bands one over the other, each filled from end to end with figures ( Figures.ts ) of one height
// that follow one another or meet in the middle, a line under their feet, signs in the space over them.
//
// The same rows are raised out of the face, sunk into it, or only painted on it; how far the weather has got with
// them is one number, which takes their height and their colour together.
import type { Paint, Point, Stroke } from '../../making/Drawing.ts';
import { laid } from '../../making/Drawing.ts';
import { type Figure, SIGN_COUNT, sign } from '../../making/Figures.ts';

/** `high`: its share of the picture's height; `of`: what stands in it, one after the other from its left end and again; `size`: how much of the row's height a figure takes; `apart`: how far from one to the next, a share of the row's height; `flip`: they go to the left, or from both ends toward the middle; `foot`, `head`: how thick the line under them and over them is, a share of the row's height; `signs`: how high a sign is in the columns between two of them, a share of the row's height; `boxed`: each sign in a block of its own. */
export interface Row { high: number; of: readonly Figure[]; size?: number; apart?: number; flip?: boolean | 'meet'; foot?: number; head?: number; signs?: number; boxed?: boolean; /** one that begins half a figure further on: it runs on from picture to picture */ shift?: number }
export interface Relieved {
	as: 'raised' | 'sunk' | 'painted';
	/** how far the highest place of it stands out, or how deep it is sunk, metres */
	deep: number;
	/** how much of it the weather has taken, 0 to 1 */
	worn?: number;
}
type Rgb = Paint[ 'colour' ];
/** The colours by what they are for: the ground, a body, light, dark and two more. */
export type Palette = readonly [ Rgb, Rgb, Rgb, Rgb, Rgb, Rgb ];

/** The strokes of a figure as high as the relief makes them. */
function cutAs( { as, deep, worn = 0 }: Relieved, strokes: readonly Stroke[], from: readonly Stroke[] ): Stroke[] {

	const left = deep * ( 1 - 0.7 * worn );
	return strokes.map( ( s, i ): Stroke => {

		const { high, cut } = from[ i ];
		if ( as === 'painted' ) return { ...s, high: 0 };
		if ( cut ) return { ...s, high: left * high };
		if ( as === 'raised' ) return { ...s, high: left * high, lift: 0.4 };
		// (each goes down as deep at its rim as the picture is sunk and rises from there, but never to the face itself)
		const top = - left * ( 1 - 0.8 * high );
		return { ...s, high: top, lift: left / - top };

	} );

}

/** A picture so wide and so high, its middle at 0. `next`: numbers of chance between 0 and 1, for the signs. */
export function registered( [ w, h ]: readonly [ number, number ], rows: readonly Row[], relief: Relieved, next: () => number ): Stroke[] {

	const all = rows.reduce( ( t, r ) => t + r.high, 0 ), out: Stroke[] = [];
	const put = ( { of }: Figure, at: Point, size: number, flip = false ) => { out.push( ...cutAs( relief, laid( of, { at, size, flip } ), of ) ); };
	const ruled = ( y: number, thick: number ) => { const of: Stroke[] = [ { line: [ [ - w / 2 - 0.1, y ], [ w / 2 + 0.1, y ] ], wide: thick / 2, high: 0.8, swell: 'flat', over: 0.4 * thick, paint: [ [ 3, 1 ] ] } ]; out.push( ...cutAs( relief, of, of ) ); };
	let y = h / 2;
	for ( const { high, of, size = 0.84, apart = 0.08, flip = false, foot = 0, head = 0, signs = 0, boxed = false, shift = 0 } of rows ) {

		const tall = high / all * h, low = y - tall, own = of.map( ( f ) => size * tall / f.high ), long = of.reduce( ( t, f, i ) => t + f.wide * own[ i ] + apart * tall, 0 ), times = Math.max( 1, Math.round( w / long ) ), stretch = w / ( times * long ), base = low + ( foot || ( 1 - size ) / 2 ) * tall;
		if ( foot ) ruled( low + 0.4 * foot * tall, 0.7 * foot * tall );
		if ( head ) ruled( y - 0.5 * head * tall, 0.7 * head * tall );
		let x = - w / 2 + shift * stretch * long / of.length;
		for ( let k = 0; k < times * of.length; k ++ ) {

			const i = k % of.length, wide = ( of[ i ].wide * own[ i ] + apart * tall ) * stretch, mid = x + wide / 2, back = flip === 'meet' ? mid > 0 : flip;
			put( of[ i ], [ mid, base ], own[ i ] * Math.min( 1, stretch ), back );
			// (a column of signs from the head down, in the space between this one and the next)
			if ( signs ) { const each = signs * tall, count = Math.floor( 0.52 * tall / each / 1.12 ), at = back ? x + 0.12 * wide : x + 0.88 * wide; for ( let j = 0; j < count; j ++ ) put( sign( Math.floor( next() * SIGN_COUNT ), boxed ), [ at, y - ( head || 0.05 ) * tall - ( j + 1 ) * 1.12 * each ], each ); }
			x += wide;

		}
		y = low;

	}
	return out;

}
/** Columns of signs side by side, a thin line between two: a face of writing that says nothing. */
export function signed( [ w, h ]: readonly [ number, number ], size: number, relief: Relieved, next: () => number, boxed = false ): Stroke[] {

	const across = Math.max( 1, Math.round( w / size / 1.3 ) ), up = Math.max( 1, Math.round( h / size / 1.1 ) ), out: Stroke[] = [], put = ( of: readonly Stroke[], strokes: readonly Stroke[] ) => { out.push( ...cutAs( relief, strokes, of ) ); };
	for ( let i = 0; i < across; i ++ ) { const x = ( ( i + 0.5 ) / across - 0.5 ) * w; for ( let k = 0; k < up; k ++ ) { const { of } = sign( Math.floor( next() * SIGN_COUNT ), boxed ); put( of, laid( of, { at: [ x, ( k / up - 0.5 ) * h + 0.05 * size ], size: Math.min( size, 0.95 * w / across ), flip: next() < 0.2 } ) ); } if ( i && ! boxed ) { const rule: Stroke[] = [ { line: [ [ x - w / across / 2, - 0.49 * h ], [ x - w / across / 2, 0.49 * h ] ], wide: 0.025 * size, high: 0.5, paint: [ [ 3, 1 ] ] } ]; put( rule, rule ); } }
	return out;

}
/** The joints between the blocks or the bricks a picture is cut across, as shallow grooves: courses so high, pieces so long, every other one half a piece on. */
export function jointed( [ w, h ]: readonly [ number, number ], [ high, long ]: readonly [ number, number ], wide: number, deep: number, tone?: number ): Stroke[] {

	const n = Math.max( 1, Math.round( h / high ) ), m = Math.max( 1, Math.round( w / long ) ), out: Stroke[] = [], cut = ( line: Point[] ) => { out.push( { line, wide, high: deep, cut: true, swell: 'flat', ...tone !== undefined && { paint: [ [ tone, 1 ] ] } } ); };
	for ( let k = 0; k <= n; k ++ ) { const y = ( k / n - 0.5 ) * h; if ( k && k < n ) cut( [ [ - w / 2, y ], [ w / 2, y ] ] ); if ( k < n ) for ( let i = 0; i <= m; i ++ ) { const x = ( ( i + ( k % 2 ) / 2 ) / m - 0.5 ) * w; if ( Math.abs( x ) < w / 2 - wide ) cut( [ [ x, y ], [ x, y + h / n ] ] ); } }
	return out;

}
/** The colours of a picture after so many summers: each goes to the ground's. */
export const faded = ( palette: Palette, worn = 0 ): Paint[] => palette.map( ( c ) => ( { colour: c.map( ( v, e ) => v + ( palette[ 0 ][ e ] - v ) * 0.85 * worn ) as unknown as Rgb } ) );
/** Strokes bent round a circle under them, so far below their middle: a border over an arch. */
export const bent = ( strokes: readonly Stroke[], radius: number ): Stroke[] => strokes.map( ( s ) => ( { ...s, line: s.line.map( ( [ x, y ] ): Point => [ ( radius + y ) * Math.sin( x / radius ), ( radius + y ) * Math.cos( x / radius ) - radius ] ) } ) );
