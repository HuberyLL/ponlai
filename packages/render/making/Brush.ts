// The invented script as a hand writes it. Script.ts builds a sign of lines on a grid; here it is built of the strokes a
// pointed brush makes, each with its own beginning, middle and end: a level one that rises a little and is set down
// heavily at its end, an upright one, one that sweeps out to the left and thins to nothing, one that swells to the right
// and is lifted off, dots, hooks. Three or four small groups of them stand beside, over or within one another. Which
// they are, and how the hand strayed, comes from the sign's number.
//
// `sealOf` is the older form of the same script, as it is cut in seals and cast in bronze: lines of one width, bent
// round, the same on both sides of an upright.
//
// `charmOf` is what is written in one breath on a strip of paper: ticks, a sign under a roof, a line that winds down in
// loops, and long sweeps round it all.
import { mulberry32, type Rng } from '../util/noise.ts';
import { type Point, type Stroke, laid } from './Drawing.ts';

type Look = Omit<Stroke, 'line' | 'wide' | 'filled' | 'straight'>;
/** a stroke in a box of 1 by 1, y up: its places, and at each how hard the brush is pressed */
interface Press { at: Point[]; by: number[] }

const level = ( x: number, y: number, to: number, heavy = 1 ): Press => { const l = to - x, up = 0.055 * l; return { at: [ [ x, y + 0.012 ], [ x + 0.05 * l, y ], [ x + 0.3 * l, y + 0.4 * up ], [ x + 0.72 * l, y + 0.86 * up ], [ to - 0.05 * l, y + 1.15 * up ], [ to, y + 0.72 * up - 0.012 ] ], by: [ 0.55, 0.86, 0.52, 0.55, 1.02 * heavy, 0.5 ] }; };
const upright = ( x: number, y: number, to: number, end: 'needle' | 'drop' | 'hook' = 'drop' ): Press => { const l = y - to; return { at: [ [ x - 0.02, y + 0.012 ], [ x + 0.008, y - 0.05 * l ], [ x, y - 0.4 * l ], [ x + 0.004, to + 0.12 * l ], [ x, to ], ...end === 'hook' ? [ [ x - 0.045, to + 0.012 ], [ x - 0.12, to + 0.075 ] ] as Point[] : [] ], by: [ 0.6, 1.12, 0.84, 0.88, end === 'needle' ? 0.1 : 1, ...end === 'hook' ? [ 0.8, 0.08 ] : [] ] }; };
const left = ( x: number, y: number, [ a, b ]: Point, bow = 0.14 ): Press => { const l = Math.hypot( a - x, b - y ), m = ( t: number ): Point => { const s = bow * l * Math.sin( Math.PI * t ); return [ x + ( a - x ) * t + s * 0.72, y + ( b - y ) * t - s * 0.42 ]; }; return { at: [ m( 0 ), m( 0.07 ), m( 0.35 ), m( 0.7 ), m( 1 ) ], by: [ 0.6, 1.12, 0.9, 0.6, 0.06 ] }; };
const right = ( x: number, y: number, [ a, b ]: Point ): Press => ( { at: [ [ x, y ], [ x + 0.3 * ( a - x ), y + 0.42 * ( b - y ) ], [ x + 0.66 * ( a - x ), y + 0.83 * ( b - y ) ], [ x + 0.8 * ( a - x ), y + 0.965 * ( b - y ) ], [ a, b + 0.02 ] ], by: [ 0.28, 0.66, 1.2, 1.36, 0.06 ] } );
const dot = ( x: number, y: number, way: 1 | - 1 = 1, long = 0.12 ): Press => ( { at: [ [ x, y ], [ x + way * 0.45 * long, y - 0.5 * long ], [ x + way * 0.62 * long, y - long ] ], by: [ 0.15, 0.95, 0.7 ] } );
const corner = ( x: number, y: number, to: number, down: number, hook = false ): Press => ( { at: [ [ x, y ], [ x + 0.4 * ( to - x ), y + 0.018 ], [ to - 0.03, y + 0.034 ], [ to + 0.012, y - 0.012 ], [ to - 0.004, y - 0.1 ], [ to - 0.016, down ], ...hook ? [ [ to - 0.06, down + 0.01 ], [ to - 0.13, down + 0.07 ] ] as Point[] : [] ], by: [ 0.62, 0.5, 0.78, 1.18, 0.9, hook ? 0.95 : 0.86, ...hook ? [ 0.75, 0.06 ] : [] ] } );
const swing = ( x: number, y: number, low: number, to: number ): Press => ( { at: [ [ x, y ], [ x - 0.004, y - 0.5 * ( y - low ) ], [ x + 0.02, low + 0.06 ], [ x + 0.11, low ], [ to - 0.1, low + 0.004 ], [ to - 0.01, low + 0.04 ], [ to, low + 0.17 ] ], by: [ 0.95, 0.8, 0.86, 0.9, 0.96, 1.08, 0.05 ] } );

/** Small groups of strokes a sign is put together from, each in a box of its own; `tall` ones stand beside, `flat` ones over or under, whole ones anywhere. */
const TALL: ReadonlyArray<( r: Rng ) => Press[]> = [
	( r ) => [ left( 0.72, 0.98, [ 0.12, 0.62 ] ), upright( 0.5, 0.74, 0.02, 'needle' ), dot( 0.62, 0.6 ), level( 0.16, 0.42 + 0.06 * r(), 0.86 ), level( 0.22, 0.2, 0.8 ) ],
	( r ) => [ level( 0.1, 0.78, 0.92 ), upright( 0.54, 0.98, 0.03, 'hook' ), left( 0.5, 0.56, [ 0.06, 0.26 + 0.1 * r() ] ), dot( 0.64, 0.5, 1, 0.16 ) ],
	() => [ dot( 0.3, 0.97, 1, 0.16 ), dot( 0.12, 0.7, 1, 0.15 ), left( 0.72, 0.62, [ 0.08, 0.02 ], - 0.12 ), dot( 0.62, 0.34, 1, 0.17 ), level( 0.36, 0.86, 0.9 ) ],
	() => [ upright( 0.2, 0.9, 0.1 ), corner( 0.22, 0.88, 0.84, 0.06, true ), level( 0.26, 0.6, 0.76 ), level( 0.26, 0.34, 0.76 ) ],
	( r ) => [ left( 0.6, 0.98, [ 0.1, 0.52 ] ), left( 0.74, 0.72, [ 0.06, 0.18 + 0.1 * r() ] ), left( 0.86, 0.46, [ 0.2, - 0.02 ] ) ],
	() => [ level( 0.08, 0.84, 0.88 ), left( 0.5, 0.84, [ 0.1, 0.36 ] ), corner( 0.24, 0.5, 0.86, 0.12 ), level( 0.3, 0.14, 0.82 ), upright( 0.28, 0.5, 0.08 ) ],
];
const FLAT: ReadonlyArray<( r: Rng ) => Press[]> = [
	() => [ dot( 0.46, 1.06, 1, 0.22 ), dot( 0.14, 0.72, - 1, 0.26 ), { at: [ [ 0.12, 0.6 ], [ 0.5, 0.64 ], [ 0.9, 0.7 ], [ 0.93, 0.62 ], [ 0.8, 0.36 ] ], by: [ 0.6, 0.5, 1.05, 1.1, 0.06 ] } ],
	() => [ level( 0.06, 0.62, 0.95, 1.1 ), dot( 0.24, 1, 1, 0.3 ), upright( 0.5, 1.04, 0.12, 'needle' ), left( 0.82, 1, [ 0.68, 0.72 ], 0 ), level( 0.26, 0.26, 0.74 ) ],
	( r ) => [ upright( 0.2, 0.92, 0.1 ), corner( 0.22, 0.86, 0.8, 0.1 ), level( 0.26, 0.5, 0.74 ), level( 0.24, 0.12, 0.78 ), ...r() < 0.5 ? [ upright( 0.5, 0.86, 0.14 ) ] : [] ],
	() => [ dot( 0.16, 0.6, - 1, 0.4 ), swing( 0.34, 0.72, 0.1, 0.78 ), dot( 0.5, 0.9, 1, 0.26 ), dot( 0.84, 0.66, 1, 0.34 ) ],
	() => [ dot( 0.12, 0.66, - 1, 0.44 ), dot( 0.36, 0.62, 1, 0.38 ), dot( 0.6, 0.62, 1, 0.4 ), dot( 0.82, 0.68, 1, 0.5 ) ],
	() => [ left( 0.5, 1.04, [ 0.02, 0.2 ] ), right( 0.48, 0.9, [ 1, 0.16 ] ), level( 0.3, 0.36, 0.72 ) ],
];
const WHOLE: ReadonlyArray<( r: Rng ) => Press[]> = [
	() => [ level( 0.1, 0.8, 0.9 ), left( 0.54, 0.98, [ 0.04, 0.06 ], 0.1 ), right( 0.5, 0.56, [ 0.98, 0.04 ] ), dot( 0.7, 0.98, 1, 0.13 ), level( 0.3, 0.46, 0.7 ) ],
	() => [ level( 0.18, 0.88, 0.82 ), level( 0.24, 0.64, 0.76 ), upright( 0.5, 0.88, 0.3 ), level( 0.04, 0.4, 0.96, 1.15 ), left( 0.44, 0.38, [ 0.12, 0.02 ] ), swing( 0.62, 0.36, 0.05, 0.96 ) ],
	() => [ left( 0.4, 1, [ 0.08, 0.66 ] ), corner( 0.3, 0.8, 0.86, 0.14, true ), level( 0.2, 0.54, 0.7 ), left( 0.56, 0.78, [ 0.12, 0.04 ], 0.1 ), dot( 0.46, 0.36, 1, 0.15 ) ],
	() => [ dot( 0.3, 1, 1, 0.13 ), dot( 0.72, 1, - 1, 0.13 ), level( 0.12, 0.8, 0.88 ), level( 0.22, 0.6, 0.78 ), left( 0.52, 0.82, [ 0.06, 0.02 ], 0.08 ), right( 0.52, 0.46, [ 0.98, 0.02 ] ) ],
	() => [ upright( 0.5, 1, 0.02, 'hook' ), corner( 0.16, 0.84, 0.82, 0.52 ), level( 0.2, 0.55, 0.8 ), dot( 0.2, 0.34, - 1, 0.16 ), dot( 0.74, 0.36, 1, 0.18 ), upright( 0.18, 0.86, 0.5 ) ],
];

/** A number's own chances; `own` keeps the kinds of writing apart. */
const chances = ( number: number, own: number ): Rng => mulberry32( ( Math.imul( number + 1, 2654435761 ) >>> 0 ) ^ own );
const pick = <T>( from: readonly T[], r: Rng ): T => from[ Math.floor( r() * from.length ) ];

function pressed( number: number, r: Rng ): Press[] {

	const put = ( of: Press[], x: number, y: number, w: number, h: number ): Press[] => of.map( ( { at, by } ) => ( { at: at.map( ( [ a, b ] ): Point => [ x + a * w, y + b * h ] ), by: by.map( ( v ) => v * ( Math.min( w, h ) < 0.5 ? 0.86 : 1 ) ) } ) );
	const way = number % 4;
	if ( way === 0 ) return [ ...put( pick( TALL, r )( r ), 0, 0.02, 0.4, 0.96 ), ...put( pick( FLAT, r )( r ), 0.42, 0.56, 0.58, 0.44 ), ...put( pick( WHOLE, r )( r ), 0.42, 0, 0.58, 0.58 ) ];
	if ( way === 1 ) return [ ...put( pick( FLAT, r )( r ), 0.1, 0.66, 0.8, 0.36 ), ...put( pick( WHOLE, r )( r ), 0.02, 0, 0.96, 0.68 ) ];
	if ( way === 2 ) return [ ...put( pick( TALL, r )( r ), 0, 0, 0.42, 1 ), ...put( pick( WHOLE, r )( r ), 0.4, 0, 0.6, 1 ) ];
	return [ ...put( pick( FLAT, r )( r ), 0.12, 0.72, 0.76, 0.3 ), ...put( pick( TALL, r )( r ), 0.02, 0.28, 0.44, 0.46 ), ...put( pick( TALL, r )( r ), 0.52, 0.28, 0.46, 0.46 ), ...put( pick( FLAT, r )( r ), 0.06, 0, 0.88, 0.3 ) ];

}

export interface Penned {
	size: Point;
	/** half the width of a stroke where the brush is pressed as usual, a share of the sign's height ( 0.042 ) */
	weight?: number;
	/** how far the hand strays from the sign as it ought to be, a share of its height ( 0.012 ) */
	strays?: number;
	look: Look;
}

/** The sign of a number, written with a brush; its middle at the middle of the drawing. */
export function brushed( number: number, { size: [ w, h ], weight = 0.042, strays = 0.012, look }: Penned ): Stroke[] {

	const r = chances( number, 0x3b1d ), lean = ( r() - 0.4 ) * 0.05, stray = () => ( r() - 0.5 ) * 2 * strays;
	return pressed( number, r ).map( ( { at, by } ): Stroke => {

		const [ dx, dy ] = [ stray(), stray() ], hard = 0.9 + 0.22 * r();
		return { ...look, line: at.map( ( [ x, y ] ): Point => [ ( x - 0.5 + dx + lean * ( y - 0.5 ) + 0.3 * stray() ) * w, ( y - 0.5 + dy + 0.3 * stray() ) * h ] ), wide: by.map( ( b ) => Math.max( 0.004 * h, b * hard * weight * h ) ) };

	} );

}

/** Signs one under another as they stand in a column, no two quite as large. */
export function column( numbers: readonly number[], n: Penned, every: number ): Stroke[] {

	return numbers.flatMap( ( number, k ) => { const r = chances( number, 0x77 ), s = 0.92 + 0.16 * r(); return laid( brushed( number, { ...n, size: [ n.size[ 0 ] * s, n.size[ 1 ] * s ] } ), { at: [ ( r() - 0.5 ) * 0.08 * n.size[ 0 ], ( ( numbers.length - 1 ) / 2 - k ) * every ] } ); } );

}

/** The sign of a number in its old form, for a seal, a mirror, a bell. `wide`: half the width of its lines, metres. */
export function sealOf( number: number, { size: [ w, h ], wide, look }: { size: Point; wide: number; look: Look } ): Stroke[] {

	const r = chances( number, 0x5ea1 ), out: Point[][] = [], both = ( ...line: Point[] ) => { out.push( line, line.map( ( [ x, y ] ): Point => [ - x, y ] ) ); };
	const rows = 3, top = 0.5;
	for ( let k = 0; k < rows; k ++ ) {

		const y1 = top - k / rows, y0 = y1 - 1 / rows, m = ( y0 + y1 ) / 2, a = 0.46 - 0.04 * r(), kind = ( Math.floor( r() * 6 ) + k * 2 ) % 6;
		const Y = ( t: number ) => y0 + ( y1 - y0 ) * t;
		if ( kind === 0 ) both( [ 0, Y( 0.9 ) ], [ 0.22, Y( 0.86 ) ], [ a, Y( 0.62 ) ], [ a, Y( 0.1 ) ] );
		else if ( kind === 1 ) both( [ a, Y( 0.94 ) ], [ a, Y( 0.4 ) ], [ 0.24, Y( 0.14 ) ], [ 0, Y( 0.12 ) ] );
		else if ( kind === 2 ) { out.push( [ [ - a, Y( 0.78 ) ], [ 0, Y( 0.78 ) ], [ a, Y( 0.78 ) ] ], [ [ - a, Y( 0.2 ) ], [ 0, Y( 0.2 ) ], [ a, Y( 0.2 ) ] ] ); }
		else if ( kind === 3 ) both( [ 0.14, Y( 0.92 ) ], [ 0.14, Y( 0.5 ) ], [ 0.24, Y( 0.22 ) ], [ a, Y( 0.22 ) ], [ a, Y( 0.7 ) ] );
		else if ( kind === 4 ) out.push( Array.from( { length: 17 }, ( _, i ): Point => { const t = i / 16 * 2 * Math.PI; return [ 0.8 * a * Math.sign( Math.cos( t ) ) * Math.abs( Math.cos( t ) ) ** 0.6, m + 0.4 / rows * Math.sign( Math.sin( t ) ) * Math.abs( Math.sin( t ) ) ** 0.6 ]; } ), [ [ - 0.6 * a, m ], [ 0, m ], [ 0.6 * a, m ] ] );
		else both( [ 0.05, Y( 0.5 ) ], [ 0.2, Y( 0.86 ) ], [ a, Y( 0.86 ) ] ), both( [ 0.05, Y( 0.5 ) ], [ 0.2, Y( 0.12 ) ], [ a, Y( 0.12 ) ] );

	}
	if ( r() < 0.75 ) out.push( [ [ 0, 0.5 ], [ 0, 0 ], [ 0, r() < 0.5 ? - 0.5 : - 0.14 ] ] );
	return out.map( ( line ): Stroke => ( { ...look, line: line.map( ( [ x, y ] ): Point => [ x * ( w - 2 * wide ), y * ( h - 2 * wide ) ] ), wide } ) );

}

/** What is written on a charm, in a box so wide and high. `weight`: half the width of its strokes, metres. */
export function charmOf( number: number, { size: [ w, h ], weight, look }: { size: Point; weight: number; look: Look } ): Stroke[] {

	const r = chances( number, 0xc4a2 ), out: Stroke[] = [], put = ( line: Point[], by: number[] ) => out.push( { ...look, line: line.map( ( [ x, y ] ): Point => [ x * w / 2, y * h / 2 ] ), wide: by.map( ( b ) => b * weight ) } );
	// three ticks, each a drop and a flick
	for ( const x of [ - 0.4, 0, 0.4 ] ) put( [ [ x - 0.09, 0.96 + ( x ? 0 : 0.03 ) ], [ x - 0.02, 0.9 + ( x ? 0 : 0.03 ) ], [ x + 0.03, 0.905 + ( x ? 0 : 0.03 ) ], [ x + 0.15, 0.975 + ( x ? 0 : 0.03 ) ] ], [ 0.7, 1.35, 1.1, 0.1 ] );
	// a roof, its ends drawn down on both sides of the rest
	put( [ [ - 0.62, 0.8 ], [ - 0.56, 0.82 ], [ 0, 0.845 ], [ 0.56, 0.85 ], [ 0.7, 0.82 ], [ 0.72, 0.7 ], [ 0.66, 0.58 ] ], [ 0.7, 1.2, 0.8, 0.9, 1.5, 1.1, 0.1 ] );
	put( [ [ - 0.62, 0.8 ], [ - 0.68, 0.68 ], [ - 0.72, 0.56 ] ], [ 1.1, 1.2, 0.15 ] );
	const flat = w / h;
	out.push( ...laid( brushed( number * 4 + 1, { size: [ 0.5 * w, 0.17 * h ], weight: weight / ( 0.17 * h ), look } ), { at: [ 0, 0.31 * h ] } ) );
	// the line that winds down: loops that swing from side to side, wide and narrow by turns
	const loops = 4 + Math.floor( 2 * r() ), wind: Point[] = [ [ 0.02, 0.44 ] ], by: number[] = [ 1.2 ], first = r() < 0.5 ? 1 : - 1;
	for ( let k = 0; k < loops; k ++ ) {

		const s = k % 2 ? - first : first, y = 0.38 - k * 0.72 / loops, a = 0.42 * ( 1 - 0.3 * ( k % 3 === 1 ? 1 : 0 ) ) * ( 0.85 + 0.3 * r() ), d = 0.72 / loops;
		wind.push( [ s * a, y ], [ s * 1.08 * a, y - 0.3 * d ], [ s * 0.45 * a, y - 0.5 * d ], [ - s * 0.12 * a, y - 0.24 * d ], [ s * 0.02, y - 0.02 * d ], [ s * 0.24 * a, y - 0.34 * d ], [ - s * 0.1 * a, y - 0.8 * d ] );
		by.push( 0.95, 1.2, 0.85, 0.75, 0.7, 0.8, 1.15 );

	}
	put( wind, by );
	// sweeps round it from the roof to the foot
	put( [ [ - 0.66, 0.42 ], [ - 0.78, 0.2 ], [ - 0.74, - 0.14 ], [ - 0.6, - 0.38 ], [ - 0.76, - 0.56 ] ], [ 0.9, 1.35, 1, 0.8, 0.08 ] );
	put( [ [ 0.6, 0.46 ], [ 0.76, 0.24 ], [ 0.78, - 0.1 ], [ 0.62, - 0.36 ], [ 0.5, - 0.34 ], [ 0.56, - 0.24 ] ], [ 0.9, 1.35, 1.05, 0.9, 0.7, 0.1 ] );
	// the foot: a line across, a knot under it and the tail the brush is lifted off with
	put( [ [ - 0.5, - 0.45 ], [ - 0.1, - 0.435 ], [ 0.34, - 0.42 ], [ 0.42, - 0.45 ] ], [ 1.1, 0.75, 1.2, 0.5 ] );
	put( [ [ - 0.02, - 0.42 ], [ - 0.04, - 0.6 ], [ - 0.3, - 0.68 ], [ - 0.42, - 0.6 ], [ - 0.24, - 0.54 ], [ 0.12, - 0.6 ], [ 0.42, - 0.66 ], [ 0.4, - 0.76 ], [ 0.12, - 0.76 ], [ - 0.02, - 0.7 ], [ - 0.02, - 0.86 ], [ 0.02, - 1 ] ], [ 1.1, 1, 0.9, 0.8, 0.8, 0.9, 1.2, 1.1, 0.8, 0.8, 1.1, 0.06 ] );
	for ( const s of [ - 1, 1 ] ) put( [ [ s * 0.6, - 0.62 - 0.02 * flat ], [ s * 0.68, - 0.7 ], [ s * 0.62, - 0.78 ] ], [ 0.2, 1.3, 0.8 ] );
	return out;

}
