// What fills an opening and lets the light through, and what hangs in it: paper on a lattice, panes of
// shell, coloured glass, a lantern of silk; and the walls of oyster shells of the southern coast.
//
// A pane of shell is 75 mm square and 1 mm thick, set in slim laths; the paper of a window is changed once a
// year and mended where a finger went through it.
import type { Carved, Colour, PartMaterial, Point, DrawnStroke as Stroke, Structure, ThinSheet, Timber, BuildingVec as Vec } from '../../../../packages/render/building.ts';
import { growPane, growSheet, laid, vine } from '../../../../packages/render/building.ts';
import { COMMON } from '../Common.ts';
import { coarseOf } from '../Drawn.ts';
import { type Line, type Plane, type Sample, X, Y, Z, bedded, carved, framed, jog, sheet, spot, standing, timber, way } from '../Laying.ts';
import { THIN, plainSkin } from '../Making.ts';
import { METALS } from './Metals.ts';
import { WOODS, stepped } from './Woods.ts';

type Mineral = Extract<PartMaterial, { kind: 'mineral' }>;
const { mortar, pane } = COMMON, lime = COMMON.materials.lime as Mineral, glass = COMMON.materials.glass as Extract<PartMaterial, { kind: 'glass' }>, NONE = { ...lime.weathering.lichen, share: 0 };
const thin = { ...lime, shine: 0.25, grain: { ...lime.grain, rough: { length: 0.004, high: 0.00004, fall: 0.8 }, grains: [ { size: 0.0007, high: 0.00003, differ: 0.12, share: 0.5 } ], pits: [], shade: 0.12, stain: 0.05 } } as const satisfies Mineral;
const stained = ( colour: Colour ): PartMaterial => ( { ...glass, stained: colour } );

const MATERIALS: Record<string, PartMaterial> = {
	...Object.fromEntries( [ 'pine', 'pineEnd', 'fir', 'firEnd' ].map( ( k ) => [ k, WOODS.materials[ k ] ] ) ), gilt: METALS.materials.gilt, lime,
	paper: { ...thin, through: { colour: [ 0.93, 0.82, 0.62 ], share: 0.5 }, weathering: { grime: { colour: [ 0.36, 0.26, 0.14 ], open: 0.18, low: 0.4 }, lichen: NONE, soaked: [ 0.6, 0.55, 0.46 ], slick: 0.2, moss: 0 } },
	silk: { ...thin, shine: 0.35, through: { colour: [ 0.9, 0.05, 0.018 ], share: 0.5 }, weathering: { grime: { colour: [ 0.14, 0.05, 0.03 ], open: 0.25, low: 0.6 }, lichen: NONE, soaked: [ 0.5, 0.4, 0.4 ], slick: 0.2, moss: 0 } },
	thread: { ...thin, shine: 0.4, weathering: { grime: { colour: [ 0.14, 0.09, 0.03 ], open: 0.2, low: 0.6 }, lichen: NONE, soaked: [ 0.5, 0.45, 0.4 ], slick: 0.2, moss: 0 } },
	// the flat valve of the window-pane oyster: it shimmers, and a grey light comes through it
	pearl: { ...thin, shine: 0.9, through: { colour: [ 0.86, 0.8, 0.64 ], share: 0.46 }, weathering: { grime: { colour: [ 0.3, 0.25, 0.17 ], open: 0.2, low: 0.55 }, lichen: NONE, soaked: [ 0.7, 0.66, 0.6 ], slick: 0.12, moss: 0 } },
	// what the sea and two hundred years of rain have left of an oyster
	oyster: { ...lime, shine: 0.32, grain: { ...lime.grain, rough: { length: 0.006, high: 0.0003, fall: 0.7 }, shade: 0.4, stain: 0.16 }, weathering: { ...lime.weathering, grime: { colour: [ 0.055, 0.052, 0.046 ], open: 0.42, low: 0.9 }, moss: 0.35 } },
	ruby: stained( [ 0.62, 0.02, 0.018 ] ), amber: stained( [ 0.88, 0.52, 0.05 ] ), leaf: stained( [ 0.09, 0.45, 0.13 ] ), sea: stained( [ 0.04, 0.2, 0.62 ] ), violet: stained( [ 0.36, 0.09, 0.46 ] ), clear: glass,
};

/** Mulberry paper pasted on the frame wet, so that it has dried as tight as a drum; long fibres in it, a stain where the rain came in. */
const PAPER: ThinSheet = { ...THIN, surface: 'paper', waves: [ { long: 0.16, wide: 0.12, high: 0.0011 }, { long: 0.035, wide: 0.05, high: 0.0004 } ], marks: [ { kind: 'drawn', on: [ 'top' ], apart: 0.0026, long: 0.05, high: 0.00005, grit: { per: 0, long: 0, deep: 0 } } ], skin: plainSkin( [ [ 0.8, 0.745, 0.61 ], [ 0.77, 0.71, 0.565 ], [ 0.825, 0.775, 0.655 ] ], { coats: [ { colour: [ [ 0.6, 0.47, 0.28 ], [ 0.68, 0.56, 0.38 ] ], share: 0.22, cover: 0.5, length: 0.12, roughness: 0.9 }, { colour: [ [ 0.86, 0.82, 0.71 ], [ 0.88, 0.85, 0.76 ] ], share: 0.3, cover: 0.4, length: 0.012, streak: 0.25, roughness: 0.86 } ] } ) };
const SHELL: ThinSheet = { ...THIN, surface: 'pearl', thick: 0.0009, waves: [ { long: 0.05, wide: 0.05, high: 0.0022 }, { long: 0.012, wide: 0.014, high: 0.0004 } ], skin: plainSkin( [ [ 0.6, 0.555, 0.47 ], [ 0.5, 0.485, 0.45 ], [ 0.66, 0.61, 0.54 ], [ 0.52, 0.53, 0.52 ] ], { differ: 0.2, drift: [ 0.03, 0.14 ], mottle: [ [ 0.009, 0.1 ], [ 0.0025, 0.06 ] ], coats: [ { colour: [ [ 0.4, 0.33, 0.21 ], [ 0.47, 0.4, 0.27 ] ], share: 0.32, cover: 0.45, length: 0.022, roughness: 0.4 }, { colour: [ [ 0.76, 0.73, 0.66 ], [ 0.8, 0.77, 0.72 ] ], share: 0.3, cover: 0.5, length: 0.018, sharp: 1.4, roughness: 0.16 } ], roughness: [ 0.2, 0.12 ] } ), fine: 0.0016 };

/** Windows of the south with panes of every colour: rectangles by their edges, each with its glass. */
const COLOURED: ReadonlyArray<readonly [ number, number, number, number, 'ruby' | 'amber' | 'leaf' | 'sea' | 'violet' | 'clear' ]> = ( () => {

	const a = [ 0.075, 0.15, 0.215, 0.27 ], out: Array<readonly [ number, number, number, number, 'ruby' | 'amber' | 'leaf' | 'sea' | 'violet' | 'clear' ]> = [ [ - a[ 0 ], a[ 0 ], - a[ 0 ], a[ 0 ], 'clear' ] ], turned = ( x0: number, x1: number, y0: number, y1: number, k: number ): [ number, number, number, number ] => [ [ x0, x1, y0, y1 ], [ - y1, - y0, x0, x1 ], [ - x1, - x0, - y1, - y0 ], [ y0, y1, - x1, - x0 ] ][ k ] as [ number, number, number, number ];
	for ( let k = 0; k < 4; k ++ ) out.push(
		[ ...turned( - a[ 0 ], a[ 0 ], a[ 0 ], a[ 1 ], k ), 'amber' ], [ ...turned( a[ 0 ], a[ 1 ], a[ 0 ], a[ 1 ], k ), 'ruby' ], [ ...turned( - a[ 1 ], 0, a[ 1 ], a[ 2 ], k ), 'leaf' ], [ ...turned( 0, a[ 1 ], a[ 1 ], a[ 2 ], k ), 'sea' ], [ ...turned( a[ 1 ], a[ 2 ], a[ 1 ], a[ 2 ], k ), 'amber' ],
		[ ...turned( - a[ 2 ], - a[ 0 ], a[ 2 ], a[ 3 ], k ), 'violet' ], [ ...turned( - a[ 0 ], a[ 0 ], a[ 2 ], a[ 3 ], k ), 'clear' ], [ ...turned( a[ 0 ], a[ 2 ], a[ 2 ], a[ 3 ], k ), 'violet' ], [ ...turned( a[ 2 ], a[ 3 ], a[ 2 ], a[ 3 ], k ), 'ruby' ],
	);
	return out;

} )();

/** A lantern: silk drawn over ribs of split wood, a cap and a foot of gilt openwork, a tassel. `r` across, `h` half its height. */
const LAMP = { r: 0.23, h: 0.155, ribs: 24 }, /** how long the cord is that it hangs by */ CORD = 0.3;
const swelling = ( t: number ) => LAMP.r * ( 0.42 + 0.58 * Math.cos( t * 1.25 ) ** 0.8 );
/** yellow silk, twisted */
const THREADS: Omit<Carved, 'form'> = { ...METALS.stud, surface: 'thread', layers: undefined, skin: plainSkin( [ [ 0.62, 0.33, 0.045 ], [ 0.56, 0.28, 0.035 ], [ 0.68, 0.39, 0.07 ] ], { roughness: [ 0.62, 0.2 ] } ), face: {}, fine: 0.0011, edge: 0.0006 };
const LANTERN = {
	silk: { ...THIN, surface: 'silk', waves: [ { long: 0.09, wide: 0.05, high: 0.0006 } ], marks: [ { kind: 'cloth', on: [ 'top' ], apart: 0.0014, high: 0.00006 } ], skin: plainSkin( [ [ 0.4, 0.013, 0.009 ], [ 0.36, 0.011, 0.008 ], [ 0.44, 0.018, 0.011 ] ], { grime: { colour: [ 0.2, 0.02, 0.015 ], most: 0.5, from: 0.15 }, coats: [ { colour: [ [ 0.47, 0.045, 0.026 ], [ 0.45, 0.07, 0.042 ] ], share: 0.3, cover: 0.5, length: 0.12, roughness: 0.7 } ], roughness: [ 0.6, 0.2 ] } ), fine: 0.003 } as ThinSheet,
	cap: { ...METALS.stud, fine: 0.0011, form: { kind: 'turned', hollow: true, line: [ [ 0, 0.1 ], [ 0, 0.1 ], [ 0.012, 0.106 ], [ 0.012, 0.106 ], [ 0.018, 0.1 ], [ 0.045, 0.098 ], [ 0.05, 0.106 ], [ 0.058, 0.107 ], [ 0.058, 0.107 ], [ 0.058, 0.098 ], [ 0.058, 0.098 ], [ 0.05, 0.092 ], [ 0.012, 0.092 ], [ 0.0, 0.092 ], [ 0, 0.092 ] ] }, carved: [ { on: 'round', times: 8, of: laid( vine( 0.0785, 0.021, { high: 0.0024, wide: 0.0013, bloom: true } ), { at: [ 0, 0.0315 ] } ) } ] } as Carved,
	// (a knob, a cord bound round; the threads hang one by one)
	tassel: { ...THREADS, form: { kind: 'joined', soft: 0.001, of: [ { form: { kind: 'turned', line: [ [ 0.15, 0 ], [ 0.15, 0.0135 ], [ 0.166, 0.0135 ], [ 0.176, 0.012 ], [ 0.182, 0 ] ], ribs: { count: 30, deep: 0.0012 } } }, { form: { kind: 'turned', line: [ [ 0.172, 0 ], [ 0.172, 0.0135 ], [ 0.182, 0.0145 ], [ 0.19, 0.0125 ], [ 0.196, 0.0135 ], [ 0.21, 0.0155 ], [ 0.225, 0.011 ], [ 0.231, 0 ] ] } }, { form: { kind: 'limb', line: [ [ 0.225, 0, 0, 0.0028 ], [ 0.27, 0.0015, 0, 0.0028 ], [ 0.32, 0, 0, 0.0028 ] ] } } ] } } as Carved,
	threads: Array.from( { length: 15 }, ( _, k ): Carved => {

		// (out from under the binding, then straight down; the outer ones stand off a little, and no two end at one height)
		const q = ( Math.floor( k / 3 ) + 0.6 ) / 5, wave = 0.0022 * Math.sin( 2.4 * k + 1 ), low = 0.006 + 0.013 * Math.abs( Math.sin( 7.7 * k + 2 ) );
		return { ...THREADS, wears: 0.01, fine: 0.0006, edge: 0.0002, form: { kind: 'limb', line: [ [ 0.166, 0.0112 * q, 0, 0.0009 ], [ 0.14, 0.0165 * q, 0.4 * wave, 0.0009 ], [ 0.085, 0.0205 * q, wave, 0.0009 ], [ 0.04, 0.0225 * q + 0.4 * wave, 0.2 * wave, 0.0009 ], [ low, 0.024 * q, - wave, 0.0008 ] ] } };

	} ),
	// (a short one hangs from the foot all round)
	fringe: Array.from( { length: 6 }, ( _, k ): Carved => ( { ...THREADS, wears: 0.01, fine: 0.0007, edge: 0.0002, form: { kind: 'limb', line: [ [ 0.075, 0, 0, 0.00115 ], [ 0.045, 0.0008 * Math.sin( 3 * k ), 0.0012 * Math.cos( 5 * k ), 0.0011 ], [ 0.004 + 0.006 * Math.abs( Math.sin( 4.1 * k ) ), 0.0022 * Math.sin( 2 * k + 1 ), 0.002 * Math.cos( 3 * k ), 0.001 ] ] } } ) ),
	// a braid of gold sewn along every fourth rib
	braid: { ...METALS.stud, wears: 0.01, fine: 0.0011, edge: 0.0004, form: { kind: 'box', size: [ 0.1, 0.0012, 0.0055 ] }, carved: [ { on: 'top', every: 0.006, of: [ { line: [ [ - 0.0022, - 0.0022 ], [ 0.0022, 0.0022 ] ], wide: 0.0007, high: 0.0006, cut: true } ] } ] } as Carved,
	cord: { ...THREADS, form: { kind: 'limb', line: [ [ - 0.05, 0, 0, 0.0034 ], [ 0.1, 0.002, 0.001, 0.0034 ], [ 0.25, 0, 0, 0.0034 ] ] } } as Carved,
	rib: { ...WOODS.stick, size: [ 0.1, 0.0024, 0.006 ], fine: [ 0.004, 0.0012 ] } as Timber,
};

const WEATHERED: Omit<Carved, 'form'> = {
	surface: 'oyster', edge: 0.0016, wears: 0.02, warped: { length: 0.03, high: 0.0034 }, chips: { per: 30, deep: [ 0.0006, 0.006 ], long: [ 2, 6 ] }, face: { sheets: [ { length: 0.05, piece: 0.018, high: 0.0011, share: 0.6, worn: 1, ragged: 1.4 } ], grain: { length: 0.02, high: 0.001, fall: 0.8, least: 0.0008 } }, torn: { grain: { length: 0.012, high: 0.0008, fall: 0.6, least: 0.001 } }, marks: [],
	skin: { beds: [ [ 0.6, 0.57, 0.5 ], [ 0.5, 0.475, 0.42 ], [ 0.7, 0.68, 0.62 ], [ 0.42, 0.39, 0.335 ] ], band: 0.004, differ: 0.2, drift: [ 0.05, 0.12 ], mottle: [ [ 0.012, 0.14 ], [ 0.003, 0.14 ] ], grime: { colour: [ 0.075, 0.07, 0.06 ], most: 0.9, from: 0.06 }, edge: 0.3, top: 0, coats: [ { colour: [ [ 0.1, 0.1, 0.092 ], [ 0.055, 0.056, 0.054 ] ], share: 0.42, cover: 0.85, length: 0.045, sharp: 1.3, up: 0.5, roughness: 0.95 }, { colour: [ [ 0.36, 0.33, 0.27 ], [ 0.29, 0.265, 0.215 ] ], share: 0.3, cover: 0.6, length: 0.02, roughness: 0.94 } ], roughness: [ 0.84, 0.4 ] },
	fresh: { colour: [ 0.74, 0.72, 0.68 ], share: 0.5 }, fine: 0.0012,
};
/** An oyster's shell as it shows in a wall: on edge, a pile of thin leaves bent like a hand, its rim worn to the bone. */
const oyster = ( own: number ): Carved => {

	const c = ( k: number ) => { const v = Math.sin( ( k + 1 ) * 91.7 + own * 47.3 ) * 24634.6345; return v - Math.floor( v ); }, tall = 0.105 + 0.02 * c( 0 ), bend = 0.022 + 0.014 * c( 1 ), thick = 0.0115 + 0.005 * c( 2 );
	const mid = ( t: number ): Point => [ bend * ( 1 - ( 2 * t - 1.05 ) ** 2 ) + 0.006 * Math.sin( 5 * t + 6 * c( 3 ) ), ( t - 0.5 ) * tall ], half = ( t: number ) => thick * ( 0.22 + 0.78 * Math.sin( Math.PI * Math.min( 1, 0.1 + 0.86 * t ) ) ** 0.7 ) * ( 0.85 + 0.3 * Math.sin( 9 * t + 6 * c( 4 ) ) );
	const T = Array.from( { length: 9 }, ( _, k ) => k / 8 ), outline: Point[] = [ ...T.map( ( t ): Point => [ mid( t )[ 0 ] + half( t ), mid( t )[ 1 ] ] ), ...[ ...T ].reverse().map( ( t ): Point => [ mid( t )[ 0 ] - half( t ), mid( t )[ 1 ] ] ) ];
	// (the leaves: grooves that follow the bend, no two of one length)
	const leaves = Array.from( { length: 6 }, ( _, i ): Stroke => { const at = ( i + 0.5 + 0.5 * ( c( 10 + i ) - 0.5 ) ) / 6 * 2 - 1, from = 0.03 + 0.35 * c( 20 + i ), to = 0.97 - 0.35 * c( 30 + i ); return { line: Array.from( { length: 7 }, ( _, k ): Point => { const t = from + ( to - from ) * k / 6, [ x, y ] = mid( t ); return [ x + at * half( t ), y ]; } ), wide: [ 0.0004, 0.0011, 0.0015, 0.0016, 0.0013, 0.0009, 0.0004 ], high: 0.005 + 0.006 * c( 40 + i ), cut: true, swell: 'crest' }; } );
	const proud = Array.from( { length: 3 }, ( _, i ): Stroke => { const at = 1.5 * ( c( 50 + i ) - 0.5 ), from = 0.05 + 0.3 * c( 60 + i ); return { line: Array.from( { length: 5 }, ( _, k ): Point => { const t = from + ( 0.92 - from ) * k / 4, [ x, y ] = mid( t ); return [ x + at * half( t ), y ]; } ), wide: 0.0026, high: 0.006 * c( 70 + i ), swell: 'flat', over: 0.0012 }; } );
	return { ...WEATHERED, form: { kind: 'sawn', line: outline, thick: 0.12 }, carved: [ { on: 'front', of: [ ...proud, ...leaves ] } ] };

};
const OYSTERS = Array.from( { length: 9 }, ( _, k ) => oyster( k ) );

export const PAPERS = { materials: MATERIALS, paper: PAPER, shell: SHELL, coloured: COLOURED, pane: { ...pane, thick: 0.0022, fine: 0.012 } as typeof pane, lantern: LANTERN, oysters: OYSTERS, mud: { ...mortar, surface: 'lime', size: [ 1, 1, 0.08 ], skin: { ...mortar.skin, beds: [ [ 0.17, 0.145, 0.11 ], [ 0.13, 0.11, 0.085 ] ] } } as typeof mortar, stile: { ...WOODS.stile, size: [ 1, 0.055, 0.06 ] } as Timber, stick: WOODS.stick, lath: { ...WOODS.stick, size: [ 1, 0.0085, 0.014 ], fine: [ 0.0026, 0.0009 ] } as Timber };

/** How far inside a tear a place lies: the hole a finger made, ripped on along the fibres. */
const torn = ( at: Point, long: number, wide: number, turn: number ) => ( u: number, v: number ) => {

	const x = ( u - at[ 0 ] ) * Math.cos( turn ) + ( v - at[ 1 ] ) * Math.sin( turn ), y = ( v - at[ 1 ] ) * Math.cos( turn ) - ( u - at[ 0 ] ) * Math.sin( turn ), t = Math.max( - 1, Math.min( 1, x / long ) );
	return wide * ( 1 - Math.abs( t ) ** 1.2 ) * ( 0.75 + 0.25 * Math.sin( 41 * x / long * 2.1 ) * Math.sin( 13 * t ) ) - Math.abs( y - 0.25 * wide * Math.sin( 4 * t ) ) - 0.6 * Math.max( 0, Math.abs( x ) - long );

};

/** A lantern that hangs from a place: the silk, its ribs and braids, and a tassel of so many threads as one can tell apart from there. */
export function hungLantern( s: Structure, [ x, top, z ]: Vec, { silk, cap, tassel, threads, fringe, braid, cord, rib }: typeof LANTERN = LANTERN ): void {

	const { r, h, ribs } = LAMP, round = 2 * Math.PI * r, tall = 2.36 * h, y = top - h - CORD, full = 1 / coarseOf( s ), put = ( kind: number, at: Vec, ...how: [ x: Vec, y: Vec, more?: { older?: number } ] ) => s.place( kind, [ x + at[ 0 ], y + at[ 1 ], z + at[ 2 ] ], ...how );
	// (between two ribs the silk is drawn in a little)
	put( sheet( s, 'silk', { ...silk, along: 0.0045 }, 1, [ round, tall ], ( u, v ) => { const t = v / tall * 2, a = - u / r, b = Math.abs( Math.sin( ribs * a / 2 ) ), R = swelling( t ) * ( 1 - 0.02 * b ); return [ R * Math.sin( a ), - h * Math.sin( t * Math.PI / 2 ) * ( 1 + 0.02 * t * t ), R * Math.cos( a ) ]; } ), [ 0, 0, 0 ], X, Y );
	for ( let k = 0; k < ribs; k ++ ) {

		// (what shows of a rib through the silk is its line: short straight pieces along the curve)
		const a = k / ribs * 2 * Math.PI;
		for ( let i = 0; i < 6; i ++ ) {

			const at = ( t: number ): Vec => [ ( swelling( t ) - 0.003 ) * Math.sin( a ), - h * Math.sin( t * Math.PI / 2 ), ( swelling( t ) - 0.003 ) * Math.cos( a ) ], A = at( i / 3 - 1 ), B = at( ( i + 1 ) / 3 - 1 ), l = Math.hypot( A[ 0 ] - B[ 0 ], A[ 1 ] - B[ 1 ], A[ 2 ] - B[ 2 ] );
			put( timber( s, 'rib', rib, 2, Math.round( ( l + 0.004 ) * 200 ) / 200 ), [ ( A[ 0 ] + B[ 0 ] ) / 2, ( A[ 1 ] + B[ 1 ] ) / 2, ( A[ 2 ] + B[ 2 ] ) / 2 ], [ B[ 0 ] - A[ 0 ], B[ 1 ] - A[ 1 ], B[ 2 ] - A[ 2 ] ], [ Math.cos( a ), 0, - Math.sin( a ) ] );

		}
		if ( k % 4 === 0 ) for ( let i = 0; i < 12; i ++ ) {

			const at = ( t: number ): Vec => [ ( swelling( t ) + 0.0009 ) * Math.sin( a ), - h * Math.sin( t * Math.PI / 2 ), ( swelling( t ) + 0.0009 ) * Math.cos( a ) ], A = at( i / 6 - 1 ), B = at( ( i + 1 ) / 6 - 1 ), l = Math.hypot( A[ 0 ] - B[ 0 ], A[ 1 ] - B[ 1 ], A[ 2 ] - B[ 2 ] ), long = Math.round( ( l + 0.002 ) * 500 ) / 500;
			put( carved( s, `braid ${ long }`, { ...braid, form: { kind: 'box', size: [ long, 0.0012, 0.0055 ] } }, 1 ), [ ( A[ 0 ] + B[ 0 ] ) / 2, ( A[ 1 ] + B[ 1 ] ) / 2, ( A[ 2 ] + B[ 2 ] ) / 2 ], [ B[ 0 ] - A[ 0 ], B[ 1 ] - A[ 1 ], B[ 2 ] - A[ 2 ] ], [ Math.sin( a ), 0.3 * ( i / 6 - 1 ) * - 1, Math.cos( a ) ] );

		}

	}
	put( carved( s, 'cap', cap, 1 ), [ 0, h - 0.004, 0 ], Y, Z );
	put( carved( s, 'cap', cap, 1 ), [ 0, - h + 0.004, 0 ], [ 0, - 1, 0 ], Z );
	put( carved( s, 'tassel', tassel, 1 ), [ 0, - h - 0.36, 0 ], Y, Z );
	for ( let k = 0; k < 420 * full; k ++ ) {

		const a = 2 * Math.PI * ( k + 0.8 * s.rng() ) / ( 420 * full ), one = Math.floor( fringe.length * s.rng() ), r = 0.0985 - 0.003 * s.rng();
		put( carved( s, `fringe ${ one }`, fringe[ one ], 1 ), [ r * Math.sin( a ), - h - 0.112 + jog( s, 0.002 ), r * Math.cos( a ) ], [ jog( s, 0.03 ), 1, jog( s, 0.03 ) ], [ Math.cos( a ), 0, - Math.sin( a ) ], { older: jog( s, 0.15 ) } );

	}
	// (the more of them the farther out: a ring is as full as the next)
	for ( let k = 0; k < 340 * full; k ++ ) {

		const ring = Math.min( 4, Math.floor( 5 * Math.sqrt( s.rng() ) ) ), one = 3 * ring + Math.floor( 3 * s.rng() ), a = 2 * Math.PI * s.rng();
		put( carved( s, `thread ${ one }`, threads[ one ], 1 ), [ 0, - h - 0.36 + jog( s, 0.003 ), 0 ], [ jog( s, 0.01 ), 1, jog( s, 0.01 ) ], [ Math.cos( a ), 0, Math.sin( a ) ], { older: jog( s, 0.1 ) } );

	}
	put( carved( s, 'cord', cord, 1 ), [ 0, h + 0.05, 0 ], Y, Z );


}

export const PAPER_SAMPLES: Readonly<Record<string, Sample<typeof PAPERS>>> = {
	paperwindow: ( build, { stile, stick, paper }, seed ) => {

		const s = build.structure( { age: 0.4, damp: 0.02 }, seed ), w = 0.27, h = 0.4;
		for ( const e of [ - 1, 1 ] ) {

			const p: Plane = { ...standing(), at: [ e * ( w + 0.059 ), h + 0.09, 0 ] }, holes = e < 0 ? [ torn( [ 0.09, 0.11 ], 0.034, 0.011, 0.5 ), torn( [ - 0.17, - 0.2 ], 0.018, 0.009, 2 ) ] : [ torn( [ - 0.1, - 0.24 ], 0.028, 0.012, 2.4 ) ];
			framed( s, p, w, h, stepped( w, h, 3, 0.072 ), { stile, stick } );
			// (its long way goes up; it lies on the back of the sticks)
			s.place( sheet( s, `paper ${ e }`, paper, 1, [ 2 * h + 0.03, 2 * w + 0.03 ], ( u, v ) => [ u, 0, v ], ( u, v ) => Math.max( ...holes.map( ( f ) => f( u, v ) ) ) ), spot( p, 0, 0, - 0.0335 ), way( p, 0, 1 ), way( p, 0, 0, 1 ) );
			// (and a patch over an old tear)
			if ( e > 0 ) s.place( sheet( s, 'patch', paper, 1, [ 0.075, 0.062 ], ( u, v ) => [ u, 0.0008 * Math.sin( 40 * u ), v ] ), spot( p, 0.1, 0.16, - 0.0345 ), way( p, 0.12, 1 ), way( p, 0, 0, 1 ), { older: - 0.35 } );

		}

	},
	shellwindow: ( build, { stile, lath, shell }, seed ) => {

		const s = build.structure( { age: 0.5, damp: 0.04 }, seed ), step = 0.077, w = 4 * step, h = 5 * step, p: Plane = { ...standing(), at: [ 0, h + 0.08, 0 ] }, lines: Line[] = [];
		for ( let i = - 3; i <= 3; i ++ ) lines.push( [ [ i * step, - h ], [ i * step, h ] ] );
		for ( let j = - 4; j <= 4; j ++ ) lines.push( [ [ - w, j * step ], [ w, j * step ] ] );
		framed( s, p, w, h, lines, { stile, stick: lath }, 0.4 );
		for ( let i = - 4; i < 4; i ++ ) for ( let j = - 5; j < 5; j ++ ) {

			// (no two were cut quite square, and one has slipped)
			const k = Math.floor( s.rng() * 12 ), cut = ( u: number, v: number ) => Math.hypot( Math.max( 0, Math.abs( u ) - 0.026 ), Math.max( 0, Math.abs( v ) - 0.0255 ) ) - 0.0135 - 0.0012 * Math.sin( 90 * u + k ) * Math.sin( 80 * v + 2 * k ), slipped = i === 2 && j === 1;
			s.place( s.kind( 'shell', [ k ], 1000, ( mesh, own ) => growSheet( mesh, shell, [ 0.084, 0.084 ], ( u, v ) => [ u, 0, v ], own, cut ) ), spot( p, ( i + 0.5 ) * step + jog( s, 0.001 ), ( j + 0.5 ) * step + jog( s, 0.001 ) - ( slipped ? 0.017 : 0 ), - 0.0255 + jog( s, 0.0012 ) ), way( p, jog( s, 0.03 ) + ( slipped ? 0.2 : 0 ), 1, jog( s, 0.02 ) ), way( p, jog( s, 0.03 ), jog( s, 0.03 ), 1 ), { older: jog( s, 0.3 ) } );

		}

	},
	colourglass: ( build, { stile, lath, coloured, pane: of }, seed ) => {

		const s = build.structure( { age: 0.3, damp: 0 }, seed ), w = 0.27, p: Plane = { ...standing(), at: [ 0, w + 0.09, 0 ] }, lines = new Map<string, Line>(), tidy = ( v: number ) => Math.round( v * 1e4 ) / 1e4;
		for ( const [ x0, x1, y0, y1, colour ] of coloured ) {

			for ( const [ a, b ] of [ [ [ x0, y0 ], [ x1, y0 ] ], [ [ x1, y0 ], [ x1, y1 ] ], [ [ x0, y1 ], [ x1, y1 ] ], [ [ x0, y0 ], [ x0, y1 ] ] ] as Line[] ) if ( ! [ a, b ].every( ( q ) => Math.abs( q[ 0 ] ) > w - 1e-4 ) && ! [ a, b ].every( ( q ) => Math.abs( q[ 1 ] ) > w - 1e-4 ) ) lines.set( [ ...a, ...b ].map( tidy ).join(), [ a, b ] );
			s.place( s.kind( `${ colour } pane`, [ tidy( x1 - x0 ), tidy( y1 - y0 ) ], 3, ( mesh, own ) => growPane( mesh, { ...of, surface: colour }, x1 - x0, y1 - y0, own ) ), spot( p, ( x0 + x1 ) / 2, ( y0 + y1 ) / 2, - 0.024 ), way( p, 1, jog( s, 0.002 ), jog( s, 0.006 ) ), way( p, 0, 0, 1 ) );

		}
		framed( s, p, w, w, [ ...lines.values() ], { stile, stick: { ...lath, size: [ 1, 0.013, 0.02 ] } }, 0.5 );

	},
	lantern: ( build, { lantern }, seed ) => hungLantern( build.structure( { age: 0.25, damp: 0 }, seed ), [ 0, 0.62 + LAMP.h + CORD, 0 ], lantern ),
	oyster: ( build, { oysters, mud }, seed ) => {

		const s = build.structure( { age: 0.7, damp: 0.25 }, seed ), wide = 1.5, high = 1.0, course = 0.088;
		bedded( s, standing(), mud, wide, high, 0.034 );
		for ( let j = 0; j * course < high - 0.05; j ++ ) for ( let x = - wide / 2; x < wide / 2; x += 0.0225 + 0.006 * s.rng() ) {

			const k = Math.floor( s.rng() * oysters.length ), lean = 0.34 + jog( s, 0.12 ), size = 0.94 + 0.16 * s.rng();
			s.place( carved( s, `oyster ${ k }`, oysters[ k ], 2 ), [ x, ( j + 0.55 ) * course + jog( s, 0.006 ), - 0.06 + jog( s, 0.009 ) ], [ Math.cos( lean ), - Math.sin( lean ), jog( s, 0.1 ) ], [ Math.sin( lean ), Math.cos( lean ), jog( s, 0.12 ) ], { size, older: jog( s, 0.3 ) } );

		}

	},
};
