// What stands on a tower's storeys again and again, cut from one stone each: the tower itself made small, a house with
// a round roof, a gable like a horseshoe, a ribbed cushion with its vase, a bell. Each is drawn as large as it stands
// on the first storey and laid at any size ( render/building/plan/Towers.ts ), so a tower of thousands of places grows
// from a dozen of these.
//
// Each stands on y = 0 with its middle over 0 and looks toward + z.
import type { Colour, Placed, Point, DrawnStroke as Stroke, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type SteppedPlan, dyed, pileLine, steppedSection, tapered } from '../../../../packages/render/building.ts';

const box = ( size: Vec, at: Vec, soft = 0, turn?: Vec ): Placed => ( { form: { kind: 'box', size }, at, soft, turn } ), ball = ( size: Vec, at: Vec, soft = 0.01 ): Placed => ( { form: { kind: 'ball', size }, at, soft } );
/** Something turned that stands upright: its line gives heights with their radii. */
export const upright = ( line: readonly Point[], at: Vec = [ 0, 0, 0 ], more: Partial<Extract<Placed[ 'form' ], { kind: 'turned' }>> = {} ): Placed => ( { form: { kind: 'turned', line, ...more }, at, turn: [ 0, 0, Math.PI / 2 ] } );
/** A turned line that begins and ends on its axis, with corners where it has them. */
const shut = ( line: readonly Point[] ): Point[] => [ [ line[ 0 ][ 0 ], 0 ], ...line, [ line[ line.length - 1 ][ 0 ], 0 ] ];
/** A round body of a roll between two edges. */
const roll = ( y: number, high: number, r: number, n = 7 ): Point[] => Array.from( { length: n }, ( _, k ): Point => { const a = - Math.PI / 2 + Math.PI * k / ( n - 1 ); return [ y + high / 2 + high / 2 * Math.sin( a ), r - high * 0.42 * ( 1 - Math.cos( a ) ) ]; } );

/** A cushion of stone with ribs all round, wider than what carries it. */
export const cushion = ( r: number, high: number, y: number, ribs = 26 ): Placed => upright( shut( roll( y, high, r ) ), [ 0, 0, 0 ], { straight: true, ribs: { count: ribs, deep: 0.17 * r } } );
/** A vase with a bud on it, the last thing on a tower: 1 high for a radius of a quarter. */
export const vase = ( high: number, y: number ): Placed => upright( [ [ y, 0 ], ...( [ [ 0, 0.15 ], [ 0.06, 0.16 ], [ 0.1, 0.09 ], [ 0.15, 0.17 ], [ 0.28, 0.235 ], [ 0.42, 0.2 ], [ 0.5, 0.1 ], [ 0.54, 0.09 ], [ 0.57, 0.15 ], [ 0.61, 0.13 ], [ 0.66, 0.1 ], [ 0.76, 0.075 ], [ 0.88, 0.035 ], [ 1, 0.006 ] ] as Point[] ).map( ( [ t, r ] ): Point => [ y + t * high, r * high ] ), [ y + high, 0 ] ] );

// ---- the towers of the north
/** The plan a spire of the north has at every size: its half breadth 1. */
export const SPIRE_PLAN: SteppedPlan = { half: [ 1, 1 ], steps: [ [ 0.7, 0.11 ], [ 0.42, 0.22 ] ] };
/** How such a spire draws in: hardly at first, then faster, its shoulder a third as wide as its foot. */
export const SPIRE_CURVE: readonly Point[] = [ [ 0, 1 ], [ 0.2, 0.94 ], [ 0.4, 0.85 ], [ 0.6, 0.725 ], [ 0.8, 0.57 ], [ 0.92, 0.45 ], [ 1, 0.36 ] ];
/** One course of it: a flat slab, a groove, a thinner slab, a groove. */
const SPIRE_STOREY: readonly Point[] = [ [ 0, 0 ], [ 0.46, 0 ], [ 0.5, - 0.05 ], [ 0.6, - 0.05 ], [ 0.64, - 0.012 ], [ 0.9, - 0.012 ], [ 0.93, - 0.05 ], [ 1, - 0.05 ] ];
/** A horseshoe of two bands with a hollow in it, as it is drawn on a face: `r`: its half breadth. */
const horseshoe = ( x: number, y: number, r: number, high: number ): Stroke[] => { const round = ( k: number ): Point[] => Array.from( { length: 13 }, ( _, i ): Point => { const a = - 0.75 + ( Math.PI + 1.5 ) * i / 12; return [ x + k * r * Math.cos( a ), y + k * r * Math.sin( a ) ]; } ); return [ { line: round( 0.86 ), wide: 0.17 * r, high, swell: 'round' }, { line: [ [ x, y + 0.9 * r ], [ x, y + 1.4 * r ] ], wide: [ 0.2 * r, 0.03 * r ], high, swell: 'round' }, { line: round( 0.6 ), filled: true, high: 0.9 * high, cut: true } ]; };
/** The net of small horseshoes that lies on the middle of a spire's faces and thins out upward with them. */
export function archNet( half: number, high: number, foot: number, { rows, deep }: { rows: number; deep: number } ): Stroke[] {

	const { widths, high: h } = tapered( rows, high, SPIRE_CURVE ), out: Stroke[] = [];
	let y = foot;
	for ( const [ k, w ] of widths.entries() ) { const r = 0.2 * half * w; for ( const x of k % 2 ? [ - 0.5, 0.5 ] : [ - 1, 0, 1 ] ) out.push( ...horseshoe( x * 0.42 * half * w, y + 0.42 * h * w, r, deep * w ) ); y += h * w; }
	return out;

}
/** A spire of the north, whole: a foot like a shrine's wall, the body with every edge of its plan running up it, a neck, the ribbed cushion, a smaller one and the vase. `half`: half its foot; `high`: all of it. */
export function spire( { half, high, courses = 11, foot = 0.17, plan = SPIRE_PLAN, ribs = 22 }: { half: number; high: number; courses?: number; foot?: number; plan?: SteppedPlan; ribs?: number } ): Placed[] {

	const F = foot * high, B = high * ( 0.8 - foot ), section = steppedSection( plan ), pile = tapered( courses, B, SPIRE_CURVE ), top = F + B, r = half * 0.36, body = pileLine( { ...pile, half }, SPIRE_STOREY.map( ( [ t, o ] ): Point => [ t, o * half ] ) ).map( ( [ y, w ] ): Point => [ y + F, w ] );
	const wall: Point[] = F ? ( [ [ 0, 0.05 ], [ 0.1, 0.05 ], [ 0.13, 0.1 ], [ 0.22, 0.1 ], [ 0.27, 0.01 ], [ 0.33, 0 ], [ 0.36, 0.05 ], [ 0.42, 0.05 ], [ 0.45, - 0.04 ], [ 0.72, - 0.04 ], [ 0.75, 0.07 ], [ 0.84, 0.09 ], [ 0.86, - 0.02 ], [ 0.9, - 0.02 ], [ 0.92, 0.08 ], [ 1, 0.06 ] ] as Point[] ).map( ( [ t, o ] ): Point => [ t * F, half * ( 1 + o ) ] ) : [];
	return [ upright( shut( [ ...wall, ...body ] ), [ 0, 0, 0 ], { straight: true, section } ), upright( shut( [ [ top - 0.01 * high, r * 0.95 ], [ top, r * 0.98 ], [ top + 0.02 * high, r * 0.72 ], [ top + 0.045 * high, r * 0.74 ] ] ), [ 0, 0, 0 ], { straight: true } ), cushion( 1.42 * r, 0.072 * high, top + 0.032 * high, ribs ), upright( shut( [ [ top + 0.1 * high, 0.7 * r ], [ top + 0.112 * high, 0.78 * r ], [ top + 0.122 * high, 0.5 * r ] ] ) ), cushion( 0.62 * r, 0.024 * high, top + 0.118 * high, 16 ), vase( 0.075 * high, top + 0.137 * high ) ];

}

// ---- the towers of the south
/** The colours of a painted one, whose walls have the colour of what it is cut from: its ledges and posts, its roof, its horseshoes and what is dark in them, what stands on it. */
export interface Dyes { trim?: Colour; roof?: Colour; arch?: Colour; deep?: Colour; tip?: Colour }
/** A dome on four sides or eight that curls out a little over its neck, a horseshoe on each side, a vase: a shrine at a storey's corner. 1 wide, 1.45 high. */
export const cornerShrine = ( { trim, roof, tip, ...arch }: Dyes = {} ): Placed[] => {

	const plan: SteppedPlan = { half: [ 0.42, 0.42 ], steps: [ [ 0.6, 0.045 ] ] }, section = steppedSection( plan );
	return [
		upright( shut( [ [ 0, 0.43 ], [ 0.05, 0.43 ], [ 0.07, 0.39 ], [ 0.4, 0.39 ], [ 0.42, 0.43 ], [ 0.46, 0.5 ], [ 0.52, 0.52 ], [ 0.56, 0.46 ], [ 0.58, 0.36 ], [ 0.62, 0.36 ] ] ), [ 0, 0, 0 ], { straight: true, section } ), ...dyed( trim, upright( shut( [ [ 0.6, 0.31 ], [ 0.76, 0.31 ] ] ), [ 0, 0, 0 ], { straight: true, section } ) ),
		...dyed( roof, upright( [ [ 0.74, 0 ], [ 0.74, 0.44 ], [ 0.79, 0.45 ], [ 0.86, 0.4 ], [ 0.98, 0.35 ], [ 1.08, 0.24 ], [ 1.14, 0.1 ], [ 1.15, 0 ] ], [ 0, 0, 0 ], { section } ) ), ...dyed( tip, vase( 0.34, 1.12 ) ),
		...gablets( 0.4, 0.86, 0.17, 0.12, { tip, ...arch } ),
	];

};
/** A horseshoe as a thing of its own, that stands up at a roof's side: `r`: its half breadth. */
export const gablet = ( r: number, thick: number, at: Vec, turn?: Vec, { arch, deep, tip }: Dyes = {} ): Placed => ( { hue: arch, form: { kind: 'joined', soft: 0.004, of: [ { form: { kind: 'sawn', thick, line: [ [ - 0.8 * r, - 0.7 * r ], [ 0.8 * r, - 0.7 * r ], [ r, 0 ], [ 0.72 * r, 0.7 * r ], [ 0.2 * r, 1 * r ], [ 0, 1.45 * r ], [ - 0.2 * r, 1 * r ], [ - 0.72 * r, 0.7 * r ], [ - r, 0 ] ] } }, { form: { kind: 'turned', line: [ [ 0, 0 ], [ 0, 0.58 * r ], [ 0.9 * thick, 0.52 * r ], [ 0.9 * thick, 0 ] ] }, at: [ 0, - 0.02 * r, 0.02 * thick ], turn: [ 0, - Math.PI / 2, 0 ], less: true, hue: deep }, ...dyed( tip, ball( [ 0.62 * r, 0.7 * r, 1.3 * thick ], [ 0, - 0.1 * r, 0 ], 0.006 ) ) ] }, at, turn } );
/** The same on all four sides of something, so far from its middle. */
const gablets = ( out: number, y: number, r: number, thick: number, dyes?: Dyes ): Placed[] => [ 0, 1, 2, 3 ].map( ( k ) => gablet( r, thick, [ Math.round( Math.sin( k * Math.PI / 2 ) ) * out, y, Math.round( Math.cos( k * Math.PI / 2 ) ) * out ], [ 0, k * Math.PI / 2, 0 ], dyes ) );
/** A house with a round roof like an upturned boat, horseshoes at its two ends and one in its front, a row of vases on its ridge: the shrine at the middle of a storey's side. `long`: 2.2 for a height of 1.55. */
export const longShrine = ( long = 2.2, vases = 3, dyes: Dyes = {} ): Placed[] => {

	const { trim, roof, tip } = dyes, h = long / 2, bow: Point[] = [ [ - 0.42, 0.78 ], [ 0.42, 0.78 ], [ 0.46, 0.84 ], [ 0.4, 0.95 ], [ 0.36, 1.08 ], [ 0.24, 1.22 ], [ 0, 1.3 ], [ - 0.24, 1.22 ], [ - 0.36, 1.08 ], [ - 0.4, 0.95 ], [ - 0.46, 0.84 ] ];
	return [
		...dyed( trim, box( [ long - 0.1, 0.07, 0.86 ], [ 0, 0.035, 0 ] ) ), box( [ long - 0.2, 0.42, 0.76 ], [ 0, 0.24, 0 ] ), ...dyed( trim, { form: { kind: 'run', long: long + 0.04, line: [ [ - 0.4, 0.42 ], [ 0.4, 0.42 ], [ 0.5, 0.47 ], [ 0.52, 0.53 ], [ 0.42, 0.6 ], [ - 0.42, 0.6 ], [ - 0.52, 0.53 ], [ - 0.5, 0.47 ] ] } } ), box( [ long - 0.32, 0.24, 0.62 ], [ 0, 0.7, 0 ] ), ...dyed( roof, { form: { kind: 'run', long: long - 0.06, line: bow } } ),
		...[ - 1, 1 ].flatMap( ( e ): Placed[] => [ gablet( 0.42, 0.1, [ e * ( h - 0.03 ), 1.02, 0 ], [ 0, e * Math.PI / 2, 0 ], dyes ), ...dyed( trim, ...[ 0.2, 0.72 ].map( ( t ) => box( [ 0.07, 0.36, 0.05 ], [ e * t * h, 0.25, 0.39 ] ) ) ) ] ), gablet( 0.27, 0.16, [ 0, 0.94, 0.42 ], undefined, dyes ), ...dyed( tip, ...Array.from( { length: vases }, ( _, k ): Placed => ( { ...vase( 0.3, 1.27 ), at: [ ( k - ( vases - 1 ) / 2 ) * 0.62 * long / vases, 0, 0 ] } ) ) ),
	];

};
/** A niche between two of those: two posts and a large horseshoe over them. 0.8 wide, 1.2 high. */
export const nicheShrine = ( dyes: Dyes = {} ): Placed[] => [ box( [ 0.66, 0.5, 0.5 ], [ 0, 0.25, - 0.06 ] ), ...dyed( dyes.roof, box( [ 0.3, 0.36, 0.12 ], [ 0, 0.22, 0.2 ] ) ), ...dyed( dyes.trim, ...[ - 0.27, 0.27 ].map( ( x ) => upright( shut( [ [ 0, 0.05 ], [ 0.05, 0.05 ], [ 0.07, 0.036 ], [ 0.36, 0.036 ], [ 0.4, 0.06 ], [ 0.44, 0.06 ] ] ), [ x, 0, 0.22 ] ) ) ), ...dyed( dyes.trim, { form: { kind: 'run', long: 0.78, line: [ [ - 0.3, 0.44 ], [ 0.24, 0.44 ], [ 0.33, 0.49 ], [ 0.34, 0.54 ], [ 0.24, 0.6 ], [ - 0.3, 0.6 ] ] } } ), gablet( 0.36, 0.3, [ 0, 0.8, 0.02 ], undefined, dyes ) ];

// ---- the towers of the east
/** The edge of a gable of flames: two snakes that swing up to a leaf, tongues standing on their backs, their hoods at the foot. A field with a figure within. `wide` 1, 0.95 high, its foot at 0. */
export const fronton = ( figure: readonly Placed[] = [] ): Placed[] => {

	const half: Point[] = [ [ 0.47, 0.03 ], [ 0.45, 0.2 ], [ 0.33, 0.33 ], [ 0.3, 0.5 ], [ 0.14, 0.62 ], [ 0, 0.8 ] ], whole: Point[] = [ [ - 0.47, 0 ], [ 0.47, 0 ], ...half, ...half.slice( 0, - 1 ).reverse().map( ( [ x, y ] ): Point => [ - x, y ] ) ];
	const back = [ 1, - 1 ].flatMap( ( e ): Placed[] => [
		{ form: { kind: 'limb', line: half.map( ( [ x, y ], k ) => [ e * x, y, 0.1, 0.045 - 0.003 * k ] as const ) }, soft: 0.01 }, { form: { kind: 'limb', line: [ [ e * 0.47, 0.06, 0.1, 0.05 ], [ e * 0.55, 0.05, 0.11, 0.045 ], [ e * 0.58, 0.16, 0.11, 0.05 ], [ e * 0.54, 0.24, 0.11, 0.02 ] ] }, soft: 0.01 },
		...half.flatMap( ( [ x, y ], k ): Placed[] => k === half.length - 1 ? [] : [ 0, 0.5 ].map( ( t ): Placed => { const [ u, v ] = half[ k + 1 ], X = x + ( u - x ) * t, Y = y + ( v - y ) * t, o = 0.09 + 0.02 * k; return { form: { kind: 'limb', line: [ [ e * X, Y, 0.09, 0.034 ], [ e * ( X + 0.55 * o ), Y + 0.7 * o, 0.09, 0.028 ], [ e * ( X + 0.45 * o ), Y + 1.25 * o, 0.09, 0.008 ] ] }, soft: 0.006 }; } ) ),
	] );
	return [ { form: { kind: 'sawn', line: whole, thick: 0.14 }, at: [ 0, 0, 0 ] }, ...back, { form: { kind: 'limb', line: [ [ 0, 0.78, 0.09, 0.05 ], [ 0, 0.92, 0.09, 0.036 ], [ 0, 1.05, 0.09, 0.006 ] ] }, soft: 0.01 }, ...figure ];

};
/** A small tower like a bud, flat at its back, that stands at every corner of a storey and leans in with the tower: 0.6 wide, 1.2 high. */
export const bud = (): Placed[] => {

	const section = steppedSection( { half: [ 1, 1 ], steps: [ [ 0.66, 0.12 ], [ 0.36, 0.24 ] ] } ), pile = tapered( 5, 0.78, [ [ 0, 1 ], [ 0.35, 0.96 ], [ 0.7, 0.72 ], [ 1, 0.3 ] ] );
	return [ upright( shut( [ [ 0, 0.26 ], [ 0.05, 0.26 ], [ 0.08, 0.2 ], [ 0.27, 0.2 ], [ 0.29, 0.25 ], [ 0.33, 0.26 ], ...pileLine( { ...pile, half: 0.235 }, [ [ 0, 0 ], [ 0.3, 0.012 ], [ 0.55, 0 ], [ 0.62, - 0.03 ], [ 1, - 0.035 ] ] ).map( ( [ y, r ] ): Point => [ y + 0.34, r ] ) ] ), [ 0, 0, 0 ], { straight: true, section } ), upright( [ [ 1.1, 0 ], [ 1.1, 0.085 ], [ 1.14, 0.09 ], [ 1.18, 0.05 ], [ 1.27, 0.008 ], [ 1.27, 0 ] ] ) ];

};
/** The head of such a tower: rings of lotus leaves one in the other and a bud. 1 in radius, 1.9 high. */
export const lotusHead = ( leaves = 16 ): Placed[] => [ ...[ [ 0, 1, 0.52 ], [ 0.42, 0.78, 0.46 ], [ 0.8, 0.56, 0.38 ], [ 1.12, 0.36, 0.3 ] ].map( ( [ y, r, h ] ): Placed => upright( [ [ y, 0 ], [ y, 0.8 * r ], [ y + 0.2 * h, 0.97 * r ], [ y + 0.55 * h, r ], [ y + 0.85 * h, 0.86 * r ], [ y + h, 0.7 * r ], [ y + h, 0 ] ], [ 0, 0, 0 ], { ribs: { count: Math.max( 8, Math.round( leaves * ( 0.5 + 0.5 * r ) ) ), deep: 0.12 * r } } ) ), upright( [ [ 1.35, 0 ], [ 1.35, 0.24 ], [ 1.5, 0.25 ], [ 1.66, 0.15 ], [ 1.9, 0.01 ], [ 1.9, 0 ] ] ) ];
/** A ribbed bell on a square foot with a pin on it, as they stand in rows on the temples of the island: 1 wide, 1.75 high. `ribs` 0: a smooth one. */
export const jewel = ( ribs = 16 ): Placed[] => [
	upright( shut( [ [ 0, 0.5 ], [ 0.1, 0.5 ], [ 0.12, 0.42 ], [ 0.24, 0.4 ], [ 0.26, 0.47 ], [ 0.34, 0.47 ], [ 0.36, 0.38 ], [ 0.42, 0.38 ] ] ), [ 0, 0, 0 ], { straight: true, section: steppedSection( { half: [ 1, 1 ], steps: [ [ 0.62, 0.08 ] ] } ) } ), upright( shut( [ [ 0.42, 0.4 ], [ 0.47, 0.42 ], [ 0.52, 0.36 ] ] ) ),
	upright( [ [ 0.5, 0 ], [ 0.5, 0.4 ], [ 0.58, 0.43 ], [ 0.72, 0.415 ], [ 0.9, 0.39 ], [ 1.05, 0.29 ], [ 1.13, 0.14 ], [ 1.14, 0 ] ], [ 0, 0, 0 ], ribs ? { ribs: { count: ribs, deep: 0.075 } } : {} ), box( [ 0.26, 0.1, 0.26 ], [ 0, 1.17, 0 ] ), upright( [ [ 1.2, 0 ], [ 1.2, 0.09 ], [ 1.3, 0.085 ], [ 1.45, 0.06 ], [ 1.75, 0.02 ], [ 1.75, 0 ] ] ),
];
/** A bell of stone through whose wall one looks: holes like squares on a corner in rows, a square block and a pin on it. `r`: its radius at the foot. */
export function openBell( { r, high, rows = 4, holes = 16, square = true }: { r: number; high: number; rows?: number; holes?: number; square?: boolean } ): Placed[] {

	const B = 0.58 * high, y0 = 0.13 * high, wall: Point[] = [ [ 0, 1 ], [ 0.18, 0.985 ], [ 0.4, 0.94 ], [ 0.62, 0.84 ], [ 0.8, 0.66 ], [ 0.93, 0.42 ], [ 1, 0.2 ] ], at = ( t: number ) => { let i = 1; while ( i < wall.length - 1 && wall[ i ][ 0 ] < t ) i ++; const [ [ a, p ], [ b, q ] ] = [ wall[ i - 1 ], wall[ i ] ]; return p + ( q - p ) * ( t - a ) / ( b - a ); }, each = 0.74 * B / rows, side = Math.min( 0.56 * each, 0.9 * r * 2 * Math.PI / holes / 1.7 );
	return [
		upright( [ ...wall.map( ( [ t, w ] ): Point => [ y0 + t * B, r * w ] ), ...[ ...wall ].reverse().map( ( [ t, w ] ): Point => [ y0 + t * B * 0.93, Math.max( 0.02, r * w - 0.17 * r ) ] ) ], [ 0, 0, 0 ], { hollow: true } ),
		...Array.from( { length: rows * holes }, ( _, i ): Placed => { const k = Math.floor( i / holes ), a = 2 * Math.PI * ( i % holes + ( k % 2 ) / 2 ) / holes, t = 0.1 + 0.74 * ( k + 0.5 ) / rows, w = r * ( at( t ) - 0.08 ), s = side * ( 0.5 + 0.5 * at( t ) ); return { form: { kind: 'sawn', straight: true, thick: 0.6 * r, line: [ [ 0, - 0.72 * s ], [ 0.6 * s, 0 ], [ 0, 0.72 * s ], [ - 0.6 * s, 0 ] ] }, at: [ w * Math.sin( a ), y0 + t * B, w * Math.cos( a ) ], turn: [ 0, a, 0 ], less: true }; } ),
		upright( shut( [ ...roll( 0, 0.055 * high, 1.16 * r ), ...roll( 0.055 * high, 0.05 * high, 1.1 * r ), [ 0.11 * high, 1.03 * r ], [ y0 + 0.004, 1.03 * r ] ] ), [ 0, 0, 0 ], { straight: true, ribs: { count: 28, deep: 0.03 * r } } ),
		square ? box( [ 0.5 * r, 0.12 * high, 0.5 * r ], [ 0, y0 + B + 0.04 * high, 0 ] ) : upright( shut( [ [ y0 + 0.97 * B, 0.29 * r ], [ y0 + B + 0.1 * high, 0.27 * r ] ] ), [ 0, 0, 0 ], { straight: true, section: steppedSection( { half: [ 1, 1 ], steps: [ [ 0.5, 0.2 ] ] } ) } ), upright( [ [ y0 + B + 0.09 * high, 0 ], [ y0 + B + 0.09 * high, 0.2 * r ], [ y0 + B + 0.14 * high, 0.17 * r ], [ high, 0.05 * r ], [ high, 0 ] ] ),
	];

}

/** The two halves of a wall's band of lotus leaves, turned up or down: one leaf, `wide` 1 of itself and `high`, that curls out at its tip. */
export const leaf = ( high = 0.9, down = false ): Placed[] => { const e = down ? - 1 : 1, y = down ? high : 0; return [ { form: { kind: 'limb', flat: 0.4, line: [ [ 0, y, 0.02, 0.42 ], [ 0, y + e * 0.45 * high, 0.1, 0.44 ], [ 0, y + e * 0.85 * high, 0.2, 0.22 ] ] }, soft: 0.02 }, { form: { kind: 'limb', line: [ [ 0, y + e * 0.05 * high, 0.19, 0.05 ], [ 0, y + e * 0.5 * high, 0.285, 0.045 ], [ 0, y + e * 0.95 * high, 0.27, 0.05 ] ] }, soft: 0.02 }, box( [ 1, high, 0.06 ], [ 0, high / 2, 0 ] ) ]; };
