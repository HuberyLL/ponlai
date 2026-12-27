// What painters lay on beams, as drawings in metres: the whorl flowers and the dragons of the Qing, the
// shaded scrolls of the Song, and the signs on a board over a door.
//
// A beam is drawn from its end inward: a band round the end, a square with a picture in it, a second band,
// a field of flowers or a dragon between zigzag lines, and the tip of the long field in the middle. Blue and
// green change places from one to the next. Lines of gold are laid over a raised bead of paste, two side by
// side 10 mm broad, each 4 to 5 mm.
import { type Point, type DrawnStroke as Stroke, cloud, disc, laid, petal, ringed, scroll } from '../../../../packages/render/building.ts';
import { dragon, dyed, pearl } from './Dragon.ts';

/** The colours by number, the same for every painting: ground colours, their paler tones, and lines. */
export const DYES = { blue: 0, green: 1, paleBlue: 2, paleGreen: 3, white: 4, ink: 5, gold: 6, red: 7, paleRed: 8, ochre: 9, deepGreen: 10, deepBlue: 11 } as const;
const { blue, green, paleBlue, paleGreen, white, ink, gold, red, paleRed, ochre, deepGreen, deepBlue } = DYES;
type Dye = number;

const flat = { high: 0, filled: true } as const, box = ( x0: number, x1: number, y0: number, y1: number ): Point[] => [ [ x0, y0 ], [ x1, y0 ], [ x1, y1 ], [ x0, y1 ] ];
/** A shape filled with bands of colour, from its rim inward. */
const filled = ( line: Point[], paint: Array<[ Dye, number ]>, straight = true ): Stroke => ( { line, straight, paint, ...flat } );
/** A raised bead with gold on it, and a hair of white beside it. */
const bead = ( line: Point[], wide = 0.0024, straight = true ): Stroke => ( { line, straight, wide, high: 0.0022, paint: [ [ gold, 1 ] ] } );
const line = ( points: Point[], wide: number, dye: Dye, straight = true ): Stroke => ( { line: points, straight, wide, high: 0, paint: [ [ dye, 1 ] ] } );
const other = ( dye: Dye ): Dye => dye === blue ? green : blue, pale = ( dye: Dye ): Dye => dye === blue ? paleBlue : paleGreen;

/** A flower of whorls: three rings of round petals, each of which winds into itself, round an eye of gold. */
function whorls( r: number, dye: Dye ): Stroke[] {

	const out: Stroke[] = [ disc( 0, 0, r, { ...flat, paint: [ [ ink, 0.012 * r ], [ white, 0.02 * r ], [ other( dye ), 1 ] ] } ) ];
	for ( const [ count, at, size, own ] of [ [ 12, 0.79, 0.215, dye ], [ 10, 0.52, 0.17, other( dye ) ], [ 8, 0.305, 0.125, dye ] ] as const ) {

		for ( let k = 0; k < count; k ++ ) {

			const a = k / count * 2 * Math.PI, x = at * r * Math.cos( a ), y = at * r * Math.sin( a ), q = size * r;
			out.push( disc( x, y, q, { ...flat, paint: [ [ ink, 0.075 * q ], [ white, 0.15 * q ], [ pale( own ), 0.2 * q ], [ own, 1 ] ] } ), { ...line( scroll( x, y, 0.62 * q, 0.1 * q, a + 2.2, 1.1 ), 0.05 * q, ink, false ) } );

		}

	}
	return [ ...out, disc( 0, 0, 0.2 * r, { ...flat, paint: [ [ ink, 0.02 * r ], [ white, 0.03 * r ], [ red, 1 ] ] } ), disc( 0, 0, 0.125 * r, { high: 0.0016, paint: [ [ gold, 1 ] ] } ) ];

}
/** A quarter flower in a corner: round petals round a golden eye. */
const corner = ( r: number, dye: Dye ): Stroke[] => [ disc( 0, 0, r, { ...flat, paint: [ [ ink, 0.02 * r ], [ white, 0.05 * r ], [ pale( dye ), 0.12 * r ], [ dye, 1 ] ] } ), ...Array.from( { length: 6 }, ( _, k ) => disc( 0.6 * r * Math.cos( k * Math.PI / 3 + 0.26 ), 0.6 * r * Math.sin( k * Math.PI / 3 + 0.26 ), 0.25 * r, { ...flat, paint: [ [ ink, 0.02 * r ], [ white, 0.045 * r ], [ other( dye ), 1 ] ] } ) ), disc( 0, 0, 0.2 * r, { high: 0.0016, paint: [ [ gold, 1 ] ] } ) ];
/** A band round the beam: one colour, paler at both rims, a hair of white, gold at its borders. */
const band = ( x0: number, x1: number, h: number, dye: Dye ): Stroke[] => {

	const m = ( x0 + x1 ) / 2, w = ( x1 - x0 ) / 2;
	return [ filled( box( x0, x1, - h, h ), [ [ dye, 1 ] ] ), ...[ - 1, 1 ].flatMap( ( e ) => [ line( [ [ m + e * 0.72 * w, - h ], [ m + e * 0.72 * w, h ] ], 0.2 * w, pale( dye ) ), line( [ [ m + e * 0.86 * w, - h ], [ m + e * 0.86 * w, h ] ], 0.0022, white ), bead( [ [ m + e * w, - h ], [ m + e * w, h ] ] ) ] ), line( [ [ m, - h ], [ m, h ] ], 0.0016, ink ) ];

};

/** Where the long field in the middle of a beam begins: two arcs that meet in a tip, `by` further out each time it is drawn. */
const tipped = ( x: number, h: number, by: number, end: number ): Point[] => [ [ end, h - by ], [ end, h - by ], [ x + 0.21 - 1.6 * by, h - by ], [ x + 0.21 - 1.6 * by, h - by ], [ x + 0.13 - 1.4 * by, 0.74 * h - by ], [ x + 0.045 - 1.25 * by, 0.36 * h ], [ x - 1.15 * by, 0 ], [ x - 1.15 * by, 0 ], [ x + 0.045 - 1.25 * by, - 0.36 * h ], [ x + 0.13 - 1.4 * by, - 0.74 * h + by ], [ x + 0.21 - 1.6 * by, - h + by ], [ x + 0.21 - 1.6 * by, - h + by ], [ end, - h + by ], [ end, - h + by ] ];

/** The end of a beam painted with whorls: one whole flower and two halves, and a bare field with one stroke of ink in it. `long` by `tall`, its middle at 0. */
export function whorlBeam( long: number, tall: number ): Stroke[] {

	const h = tall / 2, a = - long / 2, w = 0.3 * tall, b1 = a + w, c1 = b1 + tall, b2 = c1 + w, r = 0.97 * h, x = b2 + h + 0.004, x2 = x + 1.76 * h, out: Stroke[] = [];
	out.push( filled( box( b2, long, - h, h ), [ [ green, 1 ] ] ) );
	// the square: a flower in the middle, a quarter of one in every corner
	out.push( filled( box( b1, c1, - h, h ), [ [ green, 1 ] ] ), ...laid( whorls( 0.72 * h, blue ), { at: [ ( b1 + c1 ) / 2, 0 ] } ), ...[ b1, c1 ].flatMap( ( e ) => [ - h, h ].flatMap( ( f ) => laid( corner( 0.42 * h, blue ), { at: [ e, f ] } ) ) ) );
	// the field: what lies between the flowers is drawn first, then the halves, then the whole one
	out.push( ...[ - h, h ].flatMap( ( f ) => laid( corner( 0.4 * h, blue ), { at: [ b2, f ] } ) ) );
	for ( const e of [ - 1, 1 ] ) out.push( ...laid( whorls( r, blue ), { at: [ x2, e * h ], turn: e } ) );
	out.push( ...laid( whorls( r, blue ), { at: [ x, 0 ], turn: 0.2 } ) );
	// the tip of the long field: a line of gold, white, green, blue
	const tip = x + 1.32 * h;
	out.push( filled( tipped( tip, h, - 0.004, long ), [ [ gold, 0.004 ], [ white, 0.0045 ], [ paleBlue, 0.014 ], [ blue, 1 ] ], false ), bead( tipped( tip, h, - 0.004, long ), 0.0024, false ), filled( tipped( tip + 0.05, h, 0.042, long ), [ [ gold, 0.004 ], [ white, 0.0045 ], [ paleGreen, 0.014 ], [ green, 1 ] ], false ), bead( tipped( tip + 0.05, h, 0.042, long ), 0.0024, false ) );
	out.push( line( [ [ tip + 0.3, 0 ], [ long, 0 ] ], 0.017, white ), line( [ [ tip + 0.305, 0 ], [ long, 0 ] ], 0.013, ink ) );
	return [ ...out, ...band( a, b1, h, blue ), ...band( c1, b2, h, blue ) ];

}

/** A border in the form of a 3 turned over: two points out, a notch between them. */
const zigzag = ( x: number, h: number, way: 1 | - 1, d = 0.07 ): Point[] => [ [ x + way * d, h ], [ x, 0.52 * h ], [ x + way * 0.62 * d, 0 ], [ x, - 0.52 * h ], [ x + way * d, - h ] ];
/** Two beads of gold along it, the paler tone and a hair of white within them. */
const borders = ( x: number, h: number, way: 1 | - 1, dye: Dye ): Stroke[] => [ line( zigzag( x + way * 0.02, h, way ), 0.0075, pale( dye ) ), line( zigzag( x + way * 0.0125, h, way ), 0.0022, white ), bead( zigzag( x, h, way ) ), bead( zigzag( x + way * 0.0075, h, way ) ) ];
const GILT = { body: gold, fin: gold, mane: gold, eye: gold }, sky = ( places: ReadonlyArray<readonly [ number, number, number ]> ): Stroke[] => places.flatMap( ( [ x, y, size ], k ) => laid( dyed( cloud( 0.02, 0.0016 / size, 0.6 ), gold ), { at: [ x, y ], size, flip: k % 2 > 0 } ) );

/** The end of a palace's beam: golden dragons in fields of blue and green, zigzag lines between them. */
export function dragonBeam( long: number, tall: number ): Stroke[] {

	const h = tall / 2, a = - long / 2, w = 0.27 * tall, b1 = a + w, c1 = b1 + 1.02 * tall, b2 = c1 + w, f = b2 + 0.5, end = long / 2 + 0.1, out: Stroke[] = [], m = ( b1 + c1 ) / 2, look = { high: 0.0046, head: 4.9, claws: 5, paints: GILT, scales: true };
	out.push( filled( box( b1, c1, - h, h ), [ [ green, 1 ] ] ), filled( box( b2, end, - h, h ), [ [ green, 1 ] ] ), filled( [ ...zigzag( f, h, 1 ), [ end, - h ], [ end, h ] ], [ [ blue, 1 ] ] ) );
	// (coiled in the square, climbing in the short field, running after its pearl in the long one)
	out.push( ...laid( dragon( [ [ 0.02, 0.05 ], [ - 0.05, 0.095 ], [ - 0.105, 0.05 ], [ - 0.1, - 0.045 ], [ - 0.02, - 0.1 ], [ 0.07, - 0.085 ], [ 0.112, - 0.015 ], [ 0.085, 0.05 ] ], { ...look, thick: 0.0145, back: 1, legs: [ [ 0.16, - 1.0, 0.75 ], [ 0.27, 1.1, 0.7 ], [ 0.55, - 1.2, 0.7 ], [ 0.66, 1.2, 0.65 ] ] } ), { at: [ m, 0 ], size: tall / 0.34 } ) );
	out.push( ...laid( dragon( [ [ - 0.05, 0.065 ], [ - 0.12, 0.03 ], [ - 0.1, - 0.06 ], [ - 0.01, - 0.085 ], [ 0.05, - 0.02 ], [ 0.11, 0.035 ], [ 0.17, - 0.01 ], [ 0.19, - 0.07 ] ], { ...look, thick: 0.0142, back: - 1, legs: [ [ 0.15, 1.1, 0.75 ], [ 0.26, - 1.1, 0.75 ], [ 0.56, 1.1, 0.7 ], [ 0.66, - 1.1, 0.7 ] ] } ), { at: [ b2 + 0.235, 0 ], size: tall / 0.34 } ), ...laid( dyed( pearl( 0.012, 0.004 ), gold ), { at: [ b2 + 0.37, 0.1 * tall / 0.34 ] } ) );
	const q = f + 0.13;
	out.push( ...dragon( [ [ q + 0.17, 0.02 ], [ q + 0.1, 0.085 ], [ q + 0.03, 0.03 ], [ q + 0.07, - 0.055 ], [ q + 0.17, - 0.085 ], [ q + 0.27, - 0.045 ], [ q + 0.35, 0.02 ], [ q + 0.43, 0.01 ], [ q + 0.5, - 0.05 ] ], { ...look, thick: 0.0155, back: 1, legs: [ [ 0.15, - 1.1, 0.8 ], [ 0.25, 1.1, 0.8 ], [ 0.55, - 1.1, 0.75 ], [ 0.66, 1.1, 0.75 ] ] } ), ...sky( [ [ q + 0.33, 0.105, 0.07 ], [ q + 0.0, - 0.1, 0.06 ], [ q + 0.4, - 0.11, 0.06 ] ] ) );
	out.push( ...sky( [ [ m - 0.12, - 0.13, 0.05 ], [ m + 0.12, 0.13, 0.05 ], [ m - 0.125, 0.125, 0.045 ], [ m + 0.125, - 0.125, 0.045 ], [ b2 + 0.05, 0.12, 0.05 ], [ b2 + 0.33, - 0.12, 0.05 ] ] ) );
	return [ ...out, ...borders( f, h, 1, blue ), ...borders( f - 0.035, h, 1, green ).slice( 0, 1 ), ...borders( b2 + 0.012, h, 1, green ), ...band( a, b1, h, blue ), ...band( c1, b2, h, blue ), ...[ - 1, 1 ].map( ( e ) => bead( [ [ a, e * ( h - 0.006 ) ], [ end, e * ( h - 0.006 ) ] ] ) ) ];

}

/** A colour in steps, as the Song painters shaded: white at the rim, then paler, plain and deep. */
const steps = ( kind: 'blue' | 'green' | 'red', w: number ): Array<[ Dye, number ]> => ( { blue: [ white, paleBlue, blue, deepBlue ], green: [ white, paleGreen, green, deepGreen ], red: [ white, paleRed, red, red ] } as const )[ kind ].map( ( d, k ) => [ d, k === 0 ? 0.5 * w : w ] );
/** A leaf of a scroll, 1 long along x from ( 0, 0 ): three lobes to either side that curl back. */
const LEAF: Point[] = [ [ 0, 0 ], [ 0, 0 ], [ 0.12, 0.2 ], [ 0.02, 0.34 ], [ 0.2, 0.4 ], [ 0.36, 0.26 ], [ 0.36, 0.26 ], [ 0.34, 0.42 ], [ 0.52, 0.42 ], [ 0.62, 0.22 ], [ 0.62, 0.22 ], [ 0.66, 0.32 ], [ 0.82, 0.24 ], [ 1, - 0.02 ], [ 1, - 0.02 ], [ 0.8, - 0.12 ], [ 0.66, - 0.05 ], [ 0.66, - 0.05 ], [ 0.6, - 0.24 ], [ 0.42, - 0.22 ], [ 0.36, - 0.08 ], [ 0.36, - 0.08 ], [ 0.22, - 0.2 ], [ 0.1, - 0.14 ] ];
/** A petal with a cusp in its middle. */
const cusped = ( from: number, to: number, half: number ): Point[] => { const l = to - from, side = ( s: number ): Point[] => [ [ s * 0.3 * half, from ], [ s * 0.8 * half, from + 0.3 * l ], [ s * half, from + 0.62 * l ], [ s * 0.62 * half, from + 0.95 * l ], [ s * 0.24 * half, from + 0.9 * l ] ]; return [ ...side( 1 ), [ 0, to ], [ 0, to ], ...side( - 1 ).reverse() ]; };
const precious = ( r: number, outer: 'blue' | 'green' ): Stroke[] => laid( [
	...ringed( [ filled( cusped( 0.45, 1, 0.42 ), steps( outer, 0.055 ), false ) ], 8 ), ...ringed( [ filled( cusped( 0.3, 0.7, 0.3 ), steps( 'red', 0.045 ), false ) ], 8, Math.PI / 8 ), ...ringed( [ filled( petal( 0.12, 0.45, 0.17, 0.2 ), steps( outer === 'blue' ? 'green' : 'blue', 0.035 ), false ) ], 8 ),
	disc( 0, 0, 0.2, { ...flat, paint: [ [ white, 0.03 ], [ ochre, 1 ] ] } ), ...Array.from( { length: 7 }, ( _, k ) => disc( k ? 0.11 * Math.cos( k * 1.0472 ) : 0, k ? 0.11 * Math.sin( k * 1.0472 ) : 0, 0.035, { ...flat, paint: [ [ red, 1 ] ] } ) ),
], { size: r } );

/** A beam of the Song: a red field full of shaded flowers on a winding stem, a shaded border round it. */
export function flowerBeam( long: number, tall: number ): Stroke[] {

	const h = tall / 2, w = 0.032, q = h - w, l = 1.25 * tall, out: Stroke[] = [ filled( box( - long, long, - h, h ), [ [ red, 1 ] ] ) ], from = Math.floor( - long / 2 / l ) - 1, to = - from;
	const stem: Point[] = [];
	for ( let k = 12 * from; k <= 12 * to; k ++ ) stem.push( [ k / 12 * l, 0.42 * q * Math.sin( k / 12 * Math.PI ) ] );
	out.push( line( stem, 0.0075, white, false ), line( stem, 0.0055, green, false ) );
	for ( let k = from; k < to; k ++ ) {

		// (a flower in every bend, leaves that fill what is left)
		const x = ( k + 0.5 ) * l, e = k % 2 ? 1 : - 1, put = ( dx: number, y: number, turn: number, size: number, dye: 'blue' | 'green' ) => out.push( ...laid( [ filled( LEAF, steps( dye, 0.05 ), false ), line( [ [ 0.05, 0.05 ], [ 0.4, 0.1 ], [ 0.9, 0.02 ] ], 0.014, white, false ) ], { at: [ x + dx * l, e * y * q ], turn: e > 0 ? turn : - turn, size: size * tall, flip: e < 0 } ) );
		put( - 0.42, - 0.1, - 1.15, 0.42, 'blue' );
		put( 0.42, - 0.1, 4.3, 0.42, 'blue' );
		put( - 0.3, 0.55, 2.3, 0.33, 'green' );
		put( 0.3, 0.55, 0.85, 0.33, 'green' );
		put( - 0.1, - 0.5, - 2.6, 0.36, 'green' );
		put( 0.1, - 0.5, - 0.55, 0.36, 'green' );
		out.push( ...laid( precious( 0.33 * tall, k % 2 ? 'blue' : 'green' ), { at: [ x, 0.12 * e * q ], turn: 0.2 * k } ) );

	}
	for ( const e of [ - 1, 1 ] ) out.push( filled( box( - long, long, e > 0 ? q : - h, e > 0 ? h : - q ), steps( 'green', 0.0065 ) ), line( [ [ - long, e * q ], [ long, e * q ] ], 0.003, white ), line( [ [ - long, e * ( q - 0.005 ) ], [ long, e * ( q - 0.005 ) ] ], 0.0022, ink ) );
	return out;

}

/** One stroke of a brush: where it goes and half its breadth at each place. */
type Dash = readonly [ Point[], number[] ];
/** Four signs in a square of 1, as a broad brush writes them: heaven, one, bears, water. */
const SIGNS: readonly ( readonly Dash[] )[] = [
	[ [ [ [ 0.17, 0.81 ], [ 0.24, 0.83 ], [ 0.52, 0.86 ], [ 0.76, 0.875 ], [ 0.83, 0.85 ] ], [ 0.02, 0.036, 0.029, 0.04, 0.02 ] ], [ [ [ 0.05, 0.53 ], [ 0.13, 0.55 ], [ 0.5, 0.59 ], [ 0.86, 0.615 ], [ 0.95, 0.585 ] ], [ 0.02, 0.04, 0.031, 0.047, 0.02 ] ], [ [ [ 0.5, 0.85 ], [ 0.485, 0.56 ], [ 0.36, 0.26 ], [ 0.05, 0.03 ] ], [ 0.05, 0.05, 0.043, 0.006 ] ], [ [ [ 0.5, 0.55 ], [ 0.6, 0.35 ], [ 0.77, 0.15 ], [ 0.98, 0.075 ] ], [ 0.012, 0.034, 0.072, 0.008 ] ] ],
	[ [ [ [ 0.03, 0.44 ], [ 0.12, 0.475 ], [ 0.48, 0.505 ], [ 0.86, 0.525 ], [ 0.97, 0.48 ] ], [ 0.022, 0.055, 0.038, 0.062, 0.022 ] ] ],
	[ [ [ [ 0.31, 0.93 ], [ 0.23, 0.73 ], [ 0.06, 0.54 ] ], [ 0.046, 0.036, 0.006 ] ], [ [ [ 0.23, 0.71 ], [ 0.5, 0.735 ], [ 0.79, 0.755 ], [ 0.86, 0.73 ] ], [ 0.024, 0.029, 0.041, 0.018 ] ], [ [ [ 0.17, 0.42 ], [ 0.25, 0.44 ], [ 0.52, 0.46 ], [ 0.79, 0.475 ], [ 0.86, 0.45 ] ], [ 0.018, 0.034, 0.028, 0.04, 0.018 ] ], [ [ [ 0.5, 0.97 ], [ 0.5, 0.55 ], [ 0.5, 0.1 ] ], [ 0.05, 0.042, 0.046 ] ], [ [ [ 0.02, 0.07 ], [ 0.11, 0.095 ], [ 0.5, 0.115 ], [ 0.88, 0.13 ], [ 0.98, 0.09 ] ], [ 0.02, 0.045, 0.034, 0.055, 0.02 ] ] ],
	[ [ [ [ 0.5, 0.96 ], [ 0.505, 0.5 ], [ 0.495, 0.1 ], [ 0.495, 0.1 ], [ 0.36, 0.19 ] ], [ 0.05, 0.046, 0.05, 0.04, 0.004 ] ], [ [ [ 0.06, 0.66 ], [ 0.35, 0.69 ], [ 0.35, 0.69 ], [ 0.27, 0.42 ], [ 0.03, 0.15 ] ], [ 0.03, 0.036, 0.046, 0.036, 0.006 ] ], [ [ [ 0.86, 0.84 ], [ 0.74, 0.68 ], [ 0.55, 0.55 ] ], [ 0.046, 0.03, 0.006 ] ], [ [ [ 0.55, 0.6 ], [ 0.66, 0.42 ], [ 0.82, 0.2 ], [ 0.99, 0.12 ] ], [ 0.012, 0.034, 0.072, 0.008 ] ] ],
];
/** They are read from the right to the left. */
export const signs = ( size: number, apart: number, high: number ): Stroke[] => SIGNS.flatMap( ( sign, k ) => laid( sign.map( ( [ points, wide ] ): Stroke => ( { line: points, wide, high: high / size, over: 0.03, swell: 'flat', paint: [ [ gold, 1 ] ] } ) ), { at: [ ( ( SIGNS.length - 1 ) / 2 - k ) * apart - size / 2, - size / 2 ], size } ) );

/** A field of a coffered ceiling, `size` square: green, a blue round in it with a dragon or a lotus of gold, a cloud in every corner. */
export function ceilingField( size: number, dragons: boolean ): Stroke[] {

	const h = size / 2, r = 0.39 * size, out: Stroke[] = [ filled( box( - h, h, - h, h ), [ [ green, 1 ] ] ), ...[ 0.985, 0.955 ].map( ( k ) => bead( box( - k * h, k * h, - k * h, k * h ).flatMap( ( p, i, all ) => i === all.length - 1 ? [ p, all[ 0 ] ] : [ p ] ) ) ) ];
	out.push( filled( Array.from( { length: 40 }, ( _, k ): Point => [ r * Math.cos( k * Math.PI / 20 ), r * Math.sin( k * Math.PI / 20 ) ] ), [ [ white, 0.004 ], [ paleBlue, 0.012 ], [ blue, 1 ] ], false ), bead( Array.from( { length: 41 }, ( _, k ): Point => [ ( r + 0.004 ) * Math.cos( k * Math.PI / 20 ), ( r + 0.004 ) * Math.sin( k * Math.PI / 20 ) ] ), 0.0026, false ) );
	if ( dragons ) out.push( ...laid( dragon( [ [ 0.02, 0.05 ], [ - 0.05, 0.1 ], [ - 0.118, 0.05 ], [ - 0.11, - 0.05 ], [ - 0.02, - 0.115 ], [ 0.08, - 0.095 ], [ 0.125, - 0.015 ], [ 0.092, 0.058 ] ], { high: 0.0044, thick: 0.0145, head: 4.9, claws: 5, back: 1, paints: GILT, scales: true, legs: [ [ 0.16, - 1, 0.75 ], [ 0.27, 1.1, 0.7 ], [ 0.55, - 1.2, 0.7 ], [ 0.66, 1.2, 0.65 ] ] } ), { size: r / 0.165 } ), ...sky( [ [ - 0.02, 0.8 * r, 0.05 ], [ 0.03, - 0.86 * r, 0.05 ] ] ) );
	else out.push( ...laid( [ ...ringed( [ filled( cusped( 0.74, 1, 0.2 ), steps( 'green', 0.03 ), false ) ], 16 ), ...precious( 0.8, 'green' ) ], { size: 0.93 * r } ) );
	for ( let k = 0; k < 4; k ++ ) out.push( ...laid( [ filled( petal( - 0.6, 0.75, 0.75, 0.3 ), [ [ white, 0.05 ], [ paleRed, 0.1 ], [ red, 1 ] ], false ), ...dyed( cloud( 0.3, 0.09, 0 ), k % 2 ? paleBlue : gold ), ...[ - 1, 1 ].flatMap( ( e ) => laid( dyed( cloud( 0.3, 0.08, 0.7 ), k % 2 ? gold : paleBlue ), { at: [ e * 1.15, - 0.15 ], turn: - 0.6 * e, size: 0.72, flip: e < 0 } ) ) ], { at: [ 0.385 * size * Math.SQRT2 * Math.cos( ( k + 0.5 ) * Math.PI / 2 ), 0.385 * size * Math.SQRT2 * Math.sin( ( k + 0.5 ) * Math.PI / 2 ) ], turn: ( k + 0.5 ) * Math.PI / 2 - Math.PI / 2, size: 0.062 * size / 0.5 } ) );
	return out;

}
/** The bar between two fields: green, a line of gold on either side, and at its ends, where four of them meet, a wheel of gold with red and blue tails. */
export function ceilingBar( long: number, wide: number ): Stroke[] {

	const h = wide / 2, out: Stroke[] = [ filled( box( - long, long, - h, h ), [ [ green, 1 ] ] ), ...[ - 0.8, 0.8 ].map( ( k ) => bead( [ [ - long, k * h ], [ long, k * h ] ], 0.0019 ) ) ];
	for ( const e of [ - 1, 1 ] ) out.push( ...laid( [ filled( [ [ 0, - 0.62 ], [ 1.5, - 0.62 ], [ 2.9, - 0.5 ], [ 2.3, 0 ], [ 2.9, 0.5 ], [ 1.5, 0.62 ], [ 0, 0.62 ] ], [ [ gold, 0.055 ], [ white, 0.05 ], [ paleRed, 0.09 ], [ red, 1 ] ] ), filled( [ [ 0, - 0.4 ], [ 1.1, - 0.4 ], [ 1.85, - 0.3 ], [ 1.45, 0 ], [ 1.85, 0.3 ], [ 1.1, 0.4 ], [ 0, 0.4 ] ], [ [ gold, 0.045 ], [ paleBlue, 0.08 ], [ blue, 1 ] ] ), disc( 0, 0, 0.66, { ...flat, paint: [ [ gold, 0.09 ], [ paleGreen, 0.12 ], [ green, 1 ] ] } ), ...ringed( [ disc( 0.36, 0, 0.13, { high: 0.04, paint: [ [ gold, 1 ] ] } ) ], 6 ), disc( 0, 0, 0.16, { high: 0.05, paint: [ [ gold, 1 ] ] } ) ], { at: [ e * long / 2, 0 ], turn: e > 0 ? Math.PI : 0, size: h } ) );
	return out;

}
