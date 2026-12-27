// What hangs on the outside of a modern house: the outdoor half of an air conditioner on its brackets, a weather
// louvre, a neon sign, an electricity meter in its cabinet.
//
// Each is one machine-made thing fixed to a wall by hand. Its case is even; what is not even is the pipe wound with
// tape, the hose that somebody led away as it came, the guard that a ladder has dented, and the wall below, where
// water has carried rust and dust down for years.
//
// The neon sign is dark: what burns in its tubes belongs to the light, not to the parts.
import type { Carved, Colour, PartMaterial, TouchedPlace as Place, Placed, Point, Run, DrawnStroke as Stroke, ThinSheet, BuildingVec as Vec } from '../../../../packages/render/building.ts';
import { arc, bentAt, drawnIn, growCarved, growPipe, growSheet, limp, runsAt, touched, wayOf } from '../../../../packages/render/building.ts';
import { noise3, smoothstep } from '../../../../packages/render/data.ts';
import { COMMON } from '../Common.ts';
import { type Sample, X, Y } from '../Laying.ts';
import { type Mineral, RUST, TONES, box, bright, enamelled, outward, sharp } from '../Making.ts';
import { type Mesh, type Sides, CITY_GLASS, EVEN, RUBBER, SHARED, alone, bell, DUST, clamped, dusted, growBar, growFrame, growLight, growStrands, growWall, milled, oblong, plastic, rendered, rimmed, rusted, shaded, sheeted, threads, tinted, uneven } from './Glass.ts';

const clay = COMMON.materials.clay as Mineral;
const MATERIALS: Record<string, PartMaterial> = {
	...SHARED, bare: CITY_GLASS.materials.bare, clear: CITY_GLASS.materials.clear,
	brick: { ...clay, weathering: { ...clay.weathering, grime: { colour: [ 0.075, 0.068, 0.058 ], open: 0.14, low: 0.5 }, lichen: { ...clay.weathering.lichen, share: 0 }, moss: 0.3 } },
	// a glass tube, white from the powder that lines it
	tube: { ...( SHARED.plastic as Mineral ), shine: 0.5, finish: { shine: 0.62, grain: 0 } },
};

// ---- the numbers

const Z: Vec = [ 0, 0, 1 ];
const IVORY = enamelled( [ [ 0.66, 0.635, 0.56 ], [ 0.645, 0.62, 0.545 ] ], { gone: 0, rough: 0.38 } ), CHIPPED = enamelled( [ [ 0.6, 0.59, 0.55 ], [ 0.58, 0.57, 0.53 ] ], { gone: 0.03, flake: 0.004, length: 0.07, rubbed: 0.9, rough: 0.45 } );
const ZINC = bright( [ [ 0.36, 0.37, 0.375 ], [ 0.32, 0.33, 0.335 ] ], { gone: 0.06, flake: 0.004, length: 0.05, rubbed: 0.4, rough: 0.48 } );
const hexagon = ( across: number ): Point[] => Array.from( { length: 6 }, ( _, k ): Point => { const a = ( k + 0.5 ) * Math.PI / 3, r = across / Math.sqrt( 3 ); return [ r * Math.cos( a ), r * Math.sin( a ) ]; } );
/** The nut and the end of an anchor that stands out of a wall. */
const ANCHOR = milled( { kind: 'joined', of: [ outward( sharp( [ - 0.001, 0 ], [ - 0.001, 0.0105 ], [ 0.0015, 0.0105 ], [ 0.0015, 0 ] ) ), { form: { kind: 'sawn', straight: true, line: hexagon( 0.013 ), thick: 0.007 }, at: [ 0, 0, 0.005 ] }, outward( [ [ 0.006, 0 ], ...Array.from( { length: 16 }, ( _, k ): Point => [ 0.006 + 0.0007 * k, k % 2 ? 0.004 : 0.0035 ] ), [ 0.0175, 0.003 ], [ 0.0175, 0 ] ] ) ] }, ZINC, { fine: 0.0006, edge: 0.0004 } );
const SCREW = milled( { kind: 'joined', of: [ outward( [ [ - 0.001, 0 ], ...sharp( [ - 0.001, 0.0045 ] ), [ 0.0012, 0.0043 ], [ 0.0022, 0.0028 ], ...sharp( [ 0.0026, 0 ] ) ] ), ...[ 0.4, 1.97 ].map( ( a ): Placed => ( { ...box( [ 0.0055, 0.001, 0.0024 ], [ 0, 0, 0.0028 ], true ), turn: [ 0, 0, a ] } ) ) ] }, ZINC, { fine: 0.0005, edge: 0.0003 } );

const HOLE = { x: - 0.088, y: - 0.004, r: 0.216 };
const UNIT = {
	size: [ 0.8, 0.548, 0.3 ] as Vec, at: [ 0, 0.71, 0.27 ] as Vec, hole: HOLE,
	body: milled( { kind: 'joined', of: [
		{ form: { kind: 'box', size: [ 0.8, 0.53, 0.3 ] }, at: [ 0, - 0.009, 0 ] },
		{ form: { kind: 'turned', hollow: true, line: [ ...sharp( [ 0.14, 0.21 ], [ 0.1495, 0.243 ] ), [ 0.154, 0.24 ], [ 0.1585, 0.229 ], ...sharp( [ 0.1585, 0.21 ] ) ] }, at: [ HOLE.x, HOLE.y, 0 ], turn: [ 0, - Math.PI / 2, 0 ] },
		outward( sharp( [ - 0.09, 0 ], [ - 0.09, HOLE.r ], [ 0.2, HOLE.r ], [ 0.2, 0 ] ), [ HOLE.x, HOLE.y, 0 ], { less: true } ),
		// the coil lies open on this side; on the other is a hollow for the hand
		box( [ 0.1, 0.45, 0.225 ], [ - 0.4, 0, - 0.012 ], true ), { form: { kind: 'sawn', line: [ [ - 0.05, - 0.016 ], [ 0.05, - 0.016 ], [ 0.056, 0 ], [ 0.05, 0.016 ], [ - 0.05, 0.016 ], [ - 0.056, 0 ] ], thick: 0.05 }, at: [ 0.4, 0.15, 0 ], turn: [ 0, Math.PI / 2, 0 ], less: true },
	] }, IVORY, { fine: 0.0019, edge: 0.0035, carved: [ { on: 'front', of: [ { line: [ [ 0.262, - 0.3 ], [ 0.262, 0.3 ] ], wide: 0.0012, high: 0.003, cut: true, swell: 'flat' }, { line: [ [ 0.3, - 0.18 ], [ 0.365, - 0.18 ] ], wide: 0.0016, high: 0.001 }, { line: [ [ 0.3, - 0.19 ], [ 0.365, - 0.19 ] ], wide: 0.0016, high: 0.001 }, { line: [ [ 0.3, - 0.2 ], [ 0.365, - 0.2 ] ], wide: 0.0016, high: 0.001 } ] } ] } ),
	lid: milled( { kind: 'box', size: [ 0.808, 0.02, 0.308 ] }, IVORY, { fine: 0.0022, edge: 0.004, warped: { length: 0.3, high: 0.0012 } } ),
	foot: milled( { kind: 'run', straight: true, long: 0.37, line: [ [ - 0.022, 0 ], [ 0.022, 0 ], [ 0.022, 0.003 ], [ 0.012, 0.003 ], [ 0.012, 0.024 ], [ - 0.012, 0.024 ], [ - 0.012, 0.003 ], [ - 0.022, 0.003 ] ] }, CHIPPED, { fine: 0.0016 } ),
	pad: milled( { kind: 'turned', line: [ [ - 0.011, 0 ], ...sharp( [ - 0.011, 0.02 ] ), [ 0, 0.0165 ], ...sharp( [ 0.011, 0.02 ] ), [ 0.011, 0 ] ] }, RUBBER, { fine: 0.0014 } ),
	wire: sheeted( enamelled( [ [ 0.62, 0.6, 0.53 ], [ 0.6, 0.58, 0.51 ] ], { gone: 0, rough: 0.42 } ), { fine: 0.0011, along: 0.0035 } ), ring: { from: 0.034, step: 0.0125, count: 15, thick: 0.0015 }, dent: { x: - 0.118, y: 0.06, deep: 0.036 },
	boss: milled( { kind: 'turned', line: [ [ 0, 0 ], ...sharp( [ 0, 0.036 ] ), [ 0.003, 0.0365 ], [ 0.0065, 0.03 ], [ 0.0078, 0.015 ], [ 0.008, 0 ] ] }, plastic( [ [ 0.6, 0.58, 0.52 ] ] ), { fine: 0.0012 } ),
	blade: sheeted( plastic( [ [ 0.075, 0.078, 0.08 ], [ 0.07, 0.073, 0.075 ] ], 0.45 ), { thick: 0.003, fine: 0.0025, along: 0.0025 } ), hub: milled( { kind: 'turned', line: [ [ - 0.05, 0 ], ...sharp( [ - 0.05, 0.052 ] ), [ 0.018, 0.05 ], [ 0.026, 0.043 ], [ 0.028, 0.012 ], [ 0.028, 0 ] ] }, plastic( [ [ 0.075, 0.078, 0.08 ] ], 0.45 ), { fine: 0.0018 } ),
	cover: milled( { kind: 'joined', of: [ box( [ 0.034, 0.21, 0.17 ], [ 0, 0, 0 ] ) ] }, IVORY, { fine: 0.0018, edge: 0.006 } ),
	tape: { ...sheeted( plastic( [ [ 0.62, 0.59, 0.5 ], [ 0.6, 0.57, 0.48 ] ], 0.44 ) ), thick: 0, fine: 0.0014, along: 0.0014, waves: [ { long: 0.03, wide: 0.03, high: 0.0012 }, { long: 0.008, wide: 0.03, high: 0.0003 } ] } as ThinSheet,
	hose: sheeted( plastic( [ [ 0.42, 0.42, 0.39 ], [ 0.4, 0.4, 0.37 ] ], 0.5 ), { fine: 0.0014, along: 0.0007 } ), cable: sheeted( RUBBER, { fine: 0.0012, along: 0.003 } ),
	putty: milled( { kind: 'ball', size: [ 0.066, 0.062, 0.026 ] }, plastic( [ [ 0.56, 0.54, 0.47 ], [ 0.5, 0.48, 0.42 ] ], 0.7 ), { fine: 0.0014, warped: { length: 0.018, high: 0.0055 } } ),
	angle: { ...EVEN, thick: 0, fine: 0.0011, along: 0.003, waves: [], ...CHIPPED } as ThinSheet, anchor: ANCHOR,
	plate: milled( { kind: 'box', size: [ 0.074, 0.05, 0.0013 ] }, enamelled( [ [ 0.6, 0.6, 0.59 ] ], { gone: 0, rough: 0.35 } ), { fine: 0.0005, edge: 0.0003, carved: [ { on: 'front', paints: [ { colour: [ 0.6, 0.6, 0.59 ] }, { colour: [ 0.05, 0.05, 0.055 ] } ], ground: 0, of: [ [ 0.018, 0.03 ], [ 0.011, 0.024 ], [ 0.005, 0.028 ], [ - 0.001, 0.018 ], [ - 0.007, 0.03 ], [ - 0.013, 0.022 ], [ - 0.019, 0.026 ] ].map( ( [ y, l ], k ): Stroke => ( { line: [ [ - 0.031, y ], [ - 0.031 + 2 * l, y ] ], wide: k ? 0.0008 : 0.0015, high: 0.00001, straight: true, paint: [ [ 1, 1 ] ] } ) ) } ] } ),
	wall: rendered( [ [ 0.62, 0.605, 0.56 ], [ 0.6, 0.585, 0.54 ], [ 0.64, 0.625, 0.58 ] ] ),
};

/** Bricks of a machine laid in stretchers, as one face: how far a place lies back, and which brick it is. */
const BRICKS = { long: 0.215, tall: 0.065, joint: 0.01, back: 0.0032 };
const bricked = ( x: number, y: number ): { back: number; which: number; u: number; v: number } => {

	const { long, tall, joint, back } = BRICKS, row = Math.floor( y / ( tall + joint ) ), off = row % 2 ? 0.5 * ( long + joint ) : 0, col = Math.floor( ( x + off + 9 ) / ( long + joint ) ), h = Math.sin( col * 127.1 + row * 311.7 ) * 43758.5453, which = h - Math.floor( h );
	const u = x + off + 9 - ( col + 0.5 ) * ( long + joint ), v = y - ( row + 0.5 ) * ( tall + joint ), rag = 0.0005 * noise3( x / 0.008, y / 0.008, 3 ) + 0.0006 * noise3( x / 0.03, y / 0.03, col ), grain = 0.0003 * noise3( x / 0.012 + 7 * which, y / 0.005, 5 ) + 0.00016 * noise3( x / 0.0045, y / 0.0045, 8 ), out = Math.max( Math.abs( u + 0.0012 * ( which - 0.5 ) ) - long / 2, Math.abs( v + 0.0014 * ( ( 7 * which ) % 1 - 0.5 ) ) - tall / 2 ) + rag;
	// (the joint is pressed hollow with a round iron)
	return { back: back * smoothstep( - 0.0016, 0.0016, out ) + 0.001 * smoothstep( 0.001, 0.0048, out ) + 0.0014 * ( which - 0.5 ) * smoothstep( 0.0016, - 0.0016, out ) + grain, which: out > - 0.0001 ? - 1 : which, u, v };

};
const BRICKWORK: ThinSheet = { ...rendered( [ [ 0.32, 0.12, 0.075 ] ] ), surface: 'brick', thick: 0, fine: 0.0014, along: 0.0014, waves: [ { long: 0.5, wide: 0.5, high: 0.0016 } ], face: {} };
/** What stands behind that face, which is only a skin: the wall's own depth, seen at its ends. */
const core = ( wide: number, high: number, hole?: Sides ): Carved => milled( { kind: 'joined', of: [ box( [ wide - 0.001, high - 0.001, 0.1 ], [ 0, high / 2, - 0.0555 ] ), ...hole ? [ box( [ hole[ 1 ] - hole[ 0 ], hole[ 3 ] - hole[ 2 ], 0.2 ], [ ( hole[ 0 ] + hole[ 1 ] ) / 2, ( hole[ 2 ] + hole[ 3 ] ) / 2, - 0.05 ], true ) ] : [] ] }, { surface: 'brick', skin: rendered( [ [ 0.25, 0.11, 0.075 ], [ 0.22, 0.095, 0.066 ] ] ).skin }, { fine: 0.004, edge: 0.002 } );
const FIRED: readonly Colour[] = [ [ 0.3, 0.115, 0.073 ], [ 0.27, 0.098, 0.064 ], [ 0.33, 0.14, 0.088 ], [ 0.24, 0.09, 0.066 ], [ 0.31, 0.122, 0.072 ], [ 0.185, 0.08, 0.066 ] ];
/** The colours of the bricks and their mortar, given to a face that `bricked` has shaped. */
function coursed( p: Place, own: number ): void {

	const { which } = bricked( p.x, p.y ), f = p.g / 0.12;
	if ( which < 0 ) { const k = f * ( 0.95 + 0.15 * noise3( p.x / 0.03 + own, p.y / 0.03, 2 ) ); [ p.r, p.g, p.b ] = [ 0.36 * k, 0.335 * k, 0.285 * k ]; p.rough = 0.94; return; }
	const c = FIRED[ Math.floor( which * FIRED.length ) ], k = f * ( 0.88 + 0.24 * ( ( 13 * which ) % 1 ) + 0.12 * noise3( p.x / 0.05, p.y / 0.03 + own, 11 * which ) );
	[ p.r, p.g, p.b ] = [ c[ 0 ] * k, c[ 1 ] * k, c[ 2 ] * k ];
	// (a kiss of the fire, a bloom of salt)
	tinted( p, [ 0.12, 0.06, 0.055 ], 0.5 * smoothstep( 0.2, 0.7, noise3( p.x / 0.09 + own, p.y / 0.05, 5 * which ) + 0.4 * which - 0.1 ), 0.85 );
	tinted( p, [ 0.5, 0.46, 0.4 ], 0.3 * smoothstep( 0.25, 0.8, uneven( p.x / 0.12, p.y / 0.08, own ) ), 0.95 );

}
const growBricks = ( mesh: Mesh, n: ThinSheet, wide: number, high: number, own: number, touch: ( p: Place ) => void, hole?: Sides ): void => {

	growSheet( mesh, n, [ wide, high ], ( u, v ) => [ u, high / 2 - v, - bricked( u, high / 2 - v ).back ], own, hole && ( ( u, v ) => Math.min( u - hole[ 0 ], hole[ 1 ] - u, high / 2 - v - hole[ 2 ], hole[ 3 ] - high / 2 + v ) ) );
	touched( mesh, 'brick', ( p ) => { coursed( p, own % 30 ); touch( p ); } );
	growCarved( mesh, core( wide, high, hole ), own );

};

const DULL = bright( [ [ 0.5, 0.505, 0.51 ], [ 0.47, 0.475, 0.48 ] ], { gone: 0, rough: 0.46 } );
const LOUVRE = {
	sides: [ - 0.36, 0.36, 0.33, 0.956 ] as Sides, flange: 0.032, pitch: 0.05, wall: BRICKWORK, size: [ 1.36, 1.2 ] as const,
	bar: sheeted( DULL, { fine: 0.0009, along: 0.003, waves: [ { long: 0.35, wide: 0.05, high: 0.0006 } ] } ), blade: sheeted( DULL, { fine: 0.0009, along: 0.003, waves: [ { long: 0.4, wide: 0.05, high: 0.0011 }, { long: 0.1, wide: 0.04, high: 0.0003 } ] } ),
	dark: sheeted( enamelled( [ [ 0.02, 0.019, 0.018 ] ], { gone: 0, rough: 0.8 } ), { fine: 0.01, along: 0.02 } ), putty: sheeted( plastic( [ [ 0.36, 0.355, 0.34 ], [ 0.32, 0.315, 0.3 ] ], 0.55 ), { fine: 0.0012, along: 0.003, waves: [ { long: 0.03, wide: 0.02, high: 0.0012 }, { long: 0.12, wide: 0.02, high: 0.0008 } ] } ), screw: SCREW,
};

const SIGN = {
	size: [ 1.12, 0.54, 0.09 ] as Vec, at: [ 0, 0.62, 0.045 ] as Vec, off: 0.036, tube: 0.006, high: 0.225, word: - 0.055, arrow: - 0.18,
	box: milled( { kind: 'joined', of: [ { form: { kind: 'box', size: [ 1.12, 0.54, 0.09 ] } }, box( [ 1.096, 0.516, 0.02 ], [ 0, 0, 0.0505 ], true ) ] }, enamelled( [ [ 0.022, 0.05, 0.072 ], [ 0.02, 0.046, 0.067 ], [ 0.025, 0.055, 0.077 ] ], { gone: 0, rough: 0.42 } ), { fine: 0.0021, edge: 0.0016, warped: { length: 0.3, high: 0.0016 } } ),
	glass: sheeted( { ...plastic( [ [ 0.7, 0.685, 0.65 ], [ 0.69, 0.675, 0.64 ] ], 0.07 ), surface: 'tube' }, { fine: 0.0011, along: 0.0014 } ), open: { ...sheeted( { ...plastic( [ [ 0.5, 0.5, 0.5 ] ] ), surface: 'clear' } ), thick: 0.0011, fine: 0.0011, along: 0.002 } as ThinSheet,
	post: milled( { kind: 'turned', line: [ [ - 0.036, 0 ], ...sharp( [ - 0.036, 0.0066 ] ), [ - 0.032, 0.0064 ], [ - 0.028, 0.0036 ], [ - 0.014, 0.0031 ], [ - 0.0095, 0.0048 ], ...sharp( [ - 0.0062, 0.0072 ], [ - 0.0052, 0.0066 ] ), [ - 0.0066, 0 ] ] }, { ...plastic( [ [ 0.5, 0.5, 0.5 ] ] ), surface: 'clear' }, { fine: 0.0006 } ), clip: milled( { kind: 'joined', of: [ outward( sharp( [ - 0.0368, 0 ], [ - 0.0368, 0.0105 ], [ - 0.0358, 0.0105 ], [ - 0.0358, 0 ] ) ), { form: { kind: 'turned', hollow: true, straight: true, line: [ [ - 0.0358, 0.0068 ], [ - 0.0315, 0.0068 ], [ - 0.0315, 0.0076 ], [ - 0.0358, 0.0076 ] ] }, turn: [ 0, - Math.PI / 2, 0 ] } ] }, ZINC, { fine: 0.0006, edge: 0.0003 } ),
	bush: milled( { kind: 'turned', line: [ [ - 0.004, 0 ], ...sharp( [ - 0.004, 0.0165 ] ), [ 0.0015, 0.016 ], [ 0.003, 0.0125 ], [ 0.0105, 0.0115 ], [ 0.0125, 0.0092 ], [ 0.0125, 0 ] ] }, { ...plastic( [ [ 0.66, 0.65, 0.61 ] ], 0.14 ), surface: 'tube' }, { fine: 0.0007 } ),
	metal: sheeted( bright( TONES.steel, { gone: 0.1, flake: 0.003, rough: 0.4 } ), { fine: 0.0008, along: 0.002 } ), copper: sheeted( bright( TONES.copper, { gone: 0.3, flake: 0.002, length: 0.01, rough: 0.4 } ), { fine: 0.0005, along: 0.001 } ), cable: sheeted( RUBBER, { fine: 0.0012, along: 0.003 } ), screw: SCREW, wall: BRICKWORK,
};

const COVERED = enamelled( [ [ 0.36, 0.375, 0.37 ], [ 0.345, 0.36, 0.355 ], [ 0.375, 0.39, 0.385 ] ], { gone: 0, rough: 0.42 } );
const CABINET = { w: 0.52, h: 0.66, d: 0.17, door: [ - 0.238, 0.238, - 0.306, 0.306 ] as Sides, window: [ - 0.11, 0.09, 0.03, 0.235 ] as Sides };
const PLATE: Colour = [ 0.62, 0.615, 0.59 ], INK: Colour = [ 0.03, 0.03, 0.032 ], RED: Colour = [ 0.42, 0.03, 0.022 ], YELLOW: Colour = [ 0.72, 0.45, 0.02 ];
/** Figures as a counter shows them, one wide by one and a half high. */
const FIGURES: Readonly<Record<number, readonly Point[]>> = {
	0: [ [ 0.5, 0 ], [ 0.15, 0.3 ], [ 0.1, 0.75 ], [ 0.15, 1.2 ], [ 0.5, 1.5 ], [ 0.85, 1.2 ], [ 0.9, 0.75 ], [ 0.85, 0.3 ], [ 0.5, 0 ] ], 1: [ [ 0.3, 1.2 ], [ 0.3, 1.2 ], [ 0.55, 1.5 ], [ 0.55, 1.5 ], [ 0.55, 0 ] ], 3: [ [ 0.15, 1.35 ], [ 0.5, 1.5 ], [ 0.82, 1.15 ], [ 0.45, 0.8 ], [ 0.45, 0.8 ], [ 0.88, 0.4 ], [ 0.5, 0 ], [ 0.12, 0.15 ] ],
	4: [ [ 0.7, 0 ], [ 0.7, 0 ], [ 0.7, 1.5 ], [ 0.7, 1.5 ], [ 0.1, 0.45 ], [ 0.1, 0.45 ], [ 0.95, 0.45 ] ], 7: [ [ 0.1, 1.5 ], [ 0.1, 1.5 ], [ 0.9, 1.5 ], [ 0.9, 1.5 ], [ 0.4, 0 ] ], 8: [ [ 0.5, 0.8 ], [ 0.17, 1.12 ], [ 0.5, 1.5 ], [ 0.83, 1.12 ], [ 0.5, 0.8 ], [ 0.1, 0.38 ], [ 0.5, 0 ], [ 0.9, 0.38 ], [ 0.5, 0.8 ] ],
};
const rect = ( x0: number, x1: number, y0: number, y1: number, colour: number, high = 0.00001 ): Stroke => ( { line: [ [ x0, y0 ], [ x1, y0 ], [ x1, y1 ], [ x0, y1 ], [ x0, y0 ] ], straight: true, filled: true, high, over: 0.0004, paint: [ [ colour, 1 ] ] } );
const METER = {
	cabinet: CABINET,
	body: milled( { kind: 'joined', of: [ { form: { kind: 'box', size: [ CABINET.w, CABINET.h, CABINET.d ] } }, box( [ 0.44, 0.58, 0.2 ], [ 0, 0, 0.03 ], true ), { form: { kind: 'sawn', straight: true, thick: 0.54, line: [ [ - 0.085, 0.328 ], [ 0.1, 0.328 ], [ 0.112, 0.322 ], [ 0.112, 0.326 ], [ 0.1, 0.333 ], [ - 0.085, 0.338 ] ] }, turn: [ 0, - Math.PI / 2, 0 ] } ] }, COVERED, { fine: 0.0019, edge: 0.0024 } ),
	door: milled( { kind: 'joined', of: [ { form: { kind: 'box', size: [ 0.476, 0.612, 0.0125 ] } }, { form: { kind: 'sawn', line: [ [ CABINET.window[ 0 ], CABINET.window[ 2 ] ], [ CABINET.window[ 1 ], CABINET.window[ 2 ] ], [ CABINET.window[ 1 ], CABINET.window[ 3 ] ], [ CABINET.window[ 0 ], CABINET.window[ 3 ] ] ].flatMap( ( [ x, y ], k ): Point[] => { const r = 0.012, sx = k === 0 || k === 3 ? 1 : - 1, sy = k < 2 ? 1 : - 1, a = [ Math.PI, 1.5 * Math.PI, 0, Math.PI / 2 ][ k ]; return arc( x + sx * r, y + sy * r, r, a, a + Math.PI / 2, 4 ); } ), thick: 0.05 }, less: true } ] }, COVERED, { fine: 0.0018, edge: 0.003, warped: { length: 0.35, high: 0.0014 } } ),
	black: sheeted( RUBBER, { fine: 0.0009, along: 0.003 } ), hinge: milled( { kind: 'turned', line: sharp( [ - 0.032, 0 ], [ - 0.032, 0.0058 ], [ - 0.0008, 0.0058 ], [ - 0.0008, 0.0046 ], [ 0.0008, 0.0046 ], [ 0.0008, 0.0058 ], [ 0.032, 0.0058 ], [ 0.032, 0 ] ) }, COVERED, { fine: 0.0009 } ),
	// a round lock with a three-cornered key, and its bent lug for a padlock
	lock: milled( { kind: 'joined', soft: 0.0006, of: [ outward( [ [ - 0.002, 0 ], ...sharp( [ - 0.002, 0.0145 ] ), [ 0.0032, 0.0138 ], ...sharp( [ 0.0045, 0.0112 ] ), ...sharp( [ 0.0022, 0.0104 ] ), [ 0.0022, 0 ] ] ), { form: { kind: 'sawn', thick: 0.0045, line: [ [ - 0.0052, - 0.003 ], [ 0.0052, - 0.003 ], [ 0, 0.006 ] ] }, at: [ 0, 0, 0.003 ] } ] }, bright( TONES.steel, { gone: 0, rough: 0.34 } ), { fine: 0.0006, edge: 0.0006 } ),
	warning: milled( { kind: 'sawn', thick: 0.0013, straight: true, line: [ [ - 0.05, - 0.0295 ], [ - 0.0485, - 0.0305 ], [ 0.0485, - 0.0305 ], [ 0.05, - 0.0295 ], [ 0.0012, 0.0558 ], [ - 0.0012, 0.0558 ] ] }, enamelled( [ YELLOW ], { gone: 0.02, flake: 0.003, length: 0.03, rubbed: 0.2, rough: 0.4, under: COVERED.layers![ 0 ].skin } ), { fine: 0.0005, edge: 0.0002, carved: [ { on: 'front', paints: [ { colour: YELLOW }, { colour: INK } ], ground: 0, of: [ { line: [ [ - 0.0415, - 0.0245 ], [ 0, 0.0475 ], [ 0.0415, - 0.0245 ], [ - 0.0415, - 0.0245 ] ], straight: true, wide: 0.0022, high: 0.00001, paint: [ [ 1, 1 ] ] }, { line: [ [ 0.0045, 0.03 ], [ - 0.0075, 0.0045 ], [ 0.0002, 0.0065 ], [ - 0.0035, - 0.0115 ], [ - 0.0065, - 0.0095 ], [ - 0.0015, - 0.0195 ], [ 0.0035, - 0.0085 ], [ 0.0002, - 0.0095 ], [ 0.0085, 0.0125 ], [ 0.0012, 0.0105 ], [ 0.0092, 0.029 ], [ 0.0045, 0.03 ] ], straight: true, filled: true, over: 0.001, high: 0.00001, paint: [ [ 1, 1 ] ] } ] } ] } ),
	notice: milled( { kind: 'box', size: [ 0.12, 0.085, 0.0014 ] }, enamelled( [ PLATE ], { gone: 0.03, flake: 0.004, length: 0.03, rubbed: 0.2, rough: 0.45, under: COVERED.layers![ 0 ].skin } ), { fine: 0.0006, edge: 0.0002, carved: [ { on: 'front', paints: [ { colour: PLATE }, { colour: INK }, { colour: RED } ], ground: 0, of: [ rect( - 0.056, 0.056, 0.02, 0.0385, 2 ), ...[ [ 0.01, 0.05 ], [ 0.001, 0.044 ], [ - 0.008, 0.052 ], [ - 0.017, 0.03 ], [ - 0.029, 0.047 ] ].map( ( [ y, l ], k ): Stroke => ( { line: Array.from( { length: 15 }, ( _, i ): Point => [ - 0.052 + 2 * l * i / 14, y ] ), wide: Array.from( { length: 15 }, ( _, i ) => ( 5 * i + 3 * k ) % 7 === 0 ? 0.0002 : 0.0013 ), straight: true, high: 0.00001, paint: [ [ 1, 1 ] ] } ) ) ] } ] } ),
	meter: milled( { kind: 'joined', soft: 0.002, of: [ box( [ 0.135, 0.185, 0.05 ], [ 0, - 0.01, 0 ] ), box( [ 0.12, 0.045, 0.062 ], [ 0, - 0.088, 0 ] ) ] }, plastic( [ [ 0.045, 0.045, 0.047 ] ], 0.4 ), { fine: 0.0014, edge: 0.004 } ),
	face: milled( { kind: 'box', size: [ 0.112, 0.112, 0.0016 ] }, enamelled( [ PLATE ], { gone: 0, rough: 0.5 } ), { fine: 0.0005, edge: 0.0002, carved: [ { on: 'front', paints: [ { colour: PLATE }, { colour: INK }, { colour: RED } ], ground: 0, of: [
		rect( - 0.046, 0.046, 0.012, 0.034, 1, - 0.0002 ), rect( 0.0315, 0.0455, 0.0125, 0.0335, 2 ), ...[ 0, 4, 7, 3, 1, 8 ].map( ( n, k ): Stroke => ( { line: FIGURES[ n ].map( ( [ x, y ] ): Point => [ - 0.0435 + 0.0152 * k + 0.0082 * x, 0.0162 + 0.0084 * y + ( k === 5 ? 0.0012 : 0 ) ] ), wide: 0.00075, high: 0.00001, paint: [ [ 0, 1 ] ] } ) ),
		rect( - 0.03, 0.03, - 0.0145, - 0.0075, 1 ), ...[ [ 0.045, 0.03 ], [ 0.003, 0.018 ], [ - 0.023, 0.034 ], [ - 0.029, 0.026 ], [ - 0.035, 0.031 ] ].map( ( [ y, l ] ): Stroke => ( { line: [ [ - l, y ], [ l, y ] ], straight: true, wide: 0.0007, high: 0.00001, paint: [ [ 1, 1 ] ] } ) ), ...Array.from( { length: 17 }, ( _, k ) => rect( - 0.034 + 0.004 * k, - 0.0325 + 0.004 * k + 0.0007 * ( k % 3 ), - 0.05, - 0.041, 1 ) ),
	] } ] } ),
	disc: milled( { kind: 'turned', line: sharp( [ - 0.0009, 0 ], [ - 0.0009, 0.034 ], [ 0.0009, 0.034 ], [ 0.0009, 0 ] ) }, bright( TONES.aluminium, { gone: 0, rough: 0.3 } ), { fine: 0.0009, edge: 0.0003 } ),
	pipe: sheeted( plastic( [ [ 0.36, 0.365, 0.36 ], [ 0.34, 0.345, 0.34 ] ], 0.44 ), { fine: 0.0012, along: 0.002, waves: [ { long: 0.3, wide: 0.1, high: 0.0004 } ] } ), nut: milled( { kind: 'joined', of: [ outward( sharp( [ 0, 0 ], [ 0, 0.0225 ], [ 0.004, 0.0225 ], [ 0.004, 0 ] ) ), { form: { kind: 'sawn', line: Array.from( { length: 24 }, ( _, k ): Point => { const r = k % 3 === 0 ? 0.0238 : 0.0215, a = k / 24 * 6.2832; return [ r * Math.cos( a ), r * Math.sin( a ) ]; } ), thick: 0.008 }, at: [ 0, 0, 0.007 ] }, outward( sharp( [ 0.01, 0 ], [ 0.01, 0.019 ], [ 0.03, 0.0185 ], [ 0.03, 0 ] ) ) ] }, plastic( [ [ 0.3, 0.305, 0.3 ] ], 0.45 ), { fine: 0.0009 } ),
	saddle: milled( { kind: 'joined', soft: 0.001, of: [ { form: { kind: 'turned', hollow: true, straight: true, line: [ [ - 0.01, 0.0162 ], [ 0.01, 0.0162 ], [ 0.01, 0.0178 ], [ - 0.01, 0.0178 ] ] }, at: [ 0, 0, 0.018 ] }, box( [ 0.02, 0.074, 0.0022 ], [ 0, 0, 0.0012 ] ), box( [ 0.04, 0.031, 0.05 ], [ 0, 0, - 0.0245 ], true ) ] }, ZINC, { fine: 0.0009, edge: 0.0005 } ), screw: SCREW,
	wall: rendered( [ [ 0.55, 0.42, 0.33 ], [ 0.53, 0.4, 0.31 ], [ 0.57, 0.44, 0.35 ] ] ),
};

export const CITY_UNITS = { materials: MATERIALS, unit: UNIT, louvre: LOUVRE, sign: SIGN, meter: METER, rust: RUST };

/** Dirt of the street on a painted case: thin threads, smears, a grey foot. */
function grubby( p: Place, own: number, much = 1 ): void {

	tinted( p, [ 0.17, 0.155, 0.12 ], much * clamped( 0.2 * threads( p.x + 0.6 * p.z, p.y, own, 0.012 ) * ( 1 - Math.abs( p.ny ) ) + 0.18 * smoothstep( 0.2, 0.9, uneven( p.x / 0.09 + own, p.y / 0.15, p.z / 0.09 ) ) ), 0.75 );

}

export const CITY_UNIT_SAMPLES: Readonly<Record<string, Sample<typeof CITY_UNITS>>> = {
	airconditioner: ( build, { unit: n }, seed ) => {

		const s = build.structure( { age: 0.45, damp: 0.04 }, seed ), { at: C, hole, ring, dent } = n, o = seed % 23, front = 0.15;
		s.place( s.kind( 'body', [], 1, ( mesh, own ) => {

			growCarved( mesh, n.body, own );
			touched( mesh, 'enamel', ( p ) => {

				const r = Math.hypot( p.x - hole.x, p.y - hole.y ), inside = r < hole.r + 0.001 && p.z < front - 0.004 || p.x < - 0.352 && Math.abs( p.y ) < 0.226 && p.x > - 0.396 && Math.abs( p.z + 0.012 ) < 0.114;
				if ( inside ) { tinted( p, [ 0.03, 0.03, 0.03 ], smoothstep( front - 0.002, front - 0.02, p.z ), 0.8 ); return; }
				grubby( p, o );
				rusted( p, 0.5 * smoothstep( 0.02, 0, p.y + 0.274 ) * clamped( 0.5 + noise3( p.x / 0.07 + o, p.z / 0.07, 2 ) ) + 0.45 * bell( ( p.x - 0.262 ) / 0.006, ( p.y + 0.25 ) / 0.02 ), o );
				tinted( p, [ 0.22, 0.2, 0.155 ], 0.35 * smoothstep( - 0.05, - 0.27, p.y + 0.08 * uneven( p.x / 0.1, 1, p.z / 0.1 ) ), 0.8 );

			} );

		} ), C, X, Y );
		s.place( s.kind( 'lid', [], 1, ( mesh, own ) => { growCarved( mesh, n.lid, own ); touched( mesh, 'enamel', ( p ) => { dusted( p, 0.7, o, [ 0.27, 0.245, 0.19 ] ); grubby( p, o + 3 ); rusted( p, 0.55 * smoothstep( - 0.004, - 0.01, p.y ) * smoothstep( 0.25, 0.6, noise3( p.x / 0.06 + o, 1, p.z / 0.06 ) ), o ); } ); } ), [ C[ 0 ], C[ 1 ] + 0.2665, C[ 2 ] ], X, Y );
		// the fan, and the guard before it
		s.place( s.kind( 'fan', [], 1, ( mesh, own ) => {

			for ( let k = 0; k < 3; k ++ ) { const a0 = 0.5 + k * 2.0944; growSheet( mesh, n.blade, [ 0.158, 0.15 ], ( u, v ) => { const q = u / 0.158 + 0.5, r = 0.046 + 0.158 * q, t = v / 0.15, a = a0 + 0.75 * q ** 1.4 + t * ( 1.5 - 0.35 * q ) * ( 1 - 0.18 * q ** 6 ); return [ r * Math.cos( a ), r * Math.sin( a ), 0.03 - 0.075 * t + 0.012 * q ]; }, own + k ); }
			touched( mesh, 'plastic', ( p ) => { const q = uneven( p.x / 0.03 + o, p.y / 0.03, 2 ); tinted( p, [ 0.2, 0.185, 0.155 ], clamped( 0.25 + 0.3 * q + 0.4 * smoothstep( 0.1, 0.2, Math.hypot( p.x, p.y ) ) * clamped( q ) ), 0.85 ); } );

		} ), [ C[ 0 ] + hole.x, C[ 1 ] + hole.y, C[ 2 ] + 0.045 ], X, Y );
		s.place( s.kind( 'hub', [], 1, ( mesh, own ) => { growCarved( mesh, n.hub, own ); touched( mesh, 'plastic', ( p ) => tinted( p, [ 0.2, 0.185, 0.155 ], 0.35, 0.85 ) ); } ), [ C[ 0 ] + hole.x, C[ 1 ] + hole.y, C[ 2 ] + 0.06 ], Z, Y );
		/** Where a wire of the guard runs: a shallow dome, pushed in at one place by the foot of a ladder. */
		const dome = ( r: number, a: number, under = 0 ): Vec => { const x = r * Math.cos( a ), y = r * Math.sin( a ), d = bell( ( x - dent.x ) / 0.062, ( y - dent.y ) / 0.05 ); return [ x + 0.5 * d * ( x - dent.x ), y - 0.012 * d + 0.35 * d * ( y - dent.y ), front + 0.0085 + 0.013 * ( 1 - ( r / 0.23 ) ** 2 ) - dent.deep * d - under ]; };
		s.place( s.kind( 'guard', [], 1, ( mesh, own ) => {

			for ( let k = 0; k < ring.count; k ++ ) { const r = ring.from + k * ring.step + ( k === ring.count - 1 ? 0.006 : 0 ), m = Math.max( 24, Math.round( r * 6.2832 / 0.006 ) ); growPipe( mesh, n.wire, wayOf( Array.from( { length: m + 1 }, ( _, i ) => dome( r, 1.2 + i / m * 6.2832 ) ), [ 0.001, 0.002, - 1 ] ), k === ring.count - 1 ? 0.0024 : ring.thick, own + k ); }
			for ( let k = 0; k < 12; k ++ ) growPipe( mesh, n.wire, wayOf( Array.from( { length: 13 }, ( _, i ) => dome( 0.026 + ( 0.226 - 0.026 ) * i / 12, 0.26 + k * 0.5236, 0.0027 ) ), [ 0.001, 0.002, - 1 ] ), 0.0017, own + 40 + k );
			touched( mesh, 'enamel', ( p ) => { dusted( p, 0.75, o ); tinted( p, [ 0.2, 0.185, 0.14 ], 0.3 * clamped( 0.4 + uneven( p.x / 0.05 + o, p.y / 0.05, 1 ) ), 0.8 ); rusted( p, 0.62 * bell( ( p.x - dent.x ) / 0.05, ( p.y - dent.y ) / 0.045 ) * clamped( 0.6 + 0.8 * noise3( p.x / 0.012, p.y / 0.012, 4 ) ) + 0.35 * smoothstep( 0.215, 0.232, Math.hypot( p.x, p.y ) ) * smoothstep( 0, - 0.2, p.y ), o ); } );

		} ), [ C[ 0 ] + hole.x, C[ 1 ] + hole.y, C[ 2 ] ], X, Y );
		s.place( s.kind( 'boss', [], 1, ( mesh, own ) => growCarved( mesh, n.boss, own ) ), [ C[ 0 ] + hole.x, C[ 1 ] + hole.y, C[ 2 ] + front + 0.0205 ], Z, Y );
		// the fins of the coil at its side, thin as foil: here and there a row has been knocked flat
		s.place( s.kind( 'fins', [], 1, ( mesh ) => {

			const out = mesh.surface( 'steel' ), rows = 90, across = [ 0, 0.006, 0.026 ];
			for ( let k = 0; k < 138; k ++ ) {

				const z0 = - 0.121 + 0.0016 * k, first = out.count;
				for ( let j = 0; j <= rows; j ++ ) { const y = - 0.224 + 0.448 * j / rows, hit = smoothstep( 0.35, 0.55, noise3( y / 0.035 + o, z0 / 0.05, 7 ) ), dust = clamped( 0.35 + 0.6 * uneven( y / 0.05, z0 / 0.05 + o, 2 ) ); across.forEach( ( x, i ) => { const outer = 1 - i / 2, d = 0.0006 * noise3( y / 0.05, z0 / 0.01, o ) + 0.0021 * hit * outer; out.vertex( [ - 0.392 + 0.004 * hit * outer + x, y, z0 + d ], [ 0, 0, 1 ], 0.5, dust * outer, [ 0.55 - 0.33 * dust * outer, 0.55 - 0.35 * dust * outer, 0.55 - 0.39 * dust * outer, 0.4 + 0.5 * dust * outer ], 0, 0, 0 ); } ); }
				out.grid( first, rows, 2 );

			}

		} ), C, X, Y );
		s.place( s.kind( 'side guard', [], 1, ( mesh ) => { const lines: Vec[][] = []; for ( let k = 0; k < 11; k ++ ) lines.push( [ [ - 0.4, - 0.2 + 0.04 * k, - 0.126 ], [ - 0.4015, - 0.2 + 0.04 * k + 0.002 * Math.sin( 3 * k ), 0 ], [ - 0.4, - 0.2 + 0.04 * k, 0.102 ] ] ); for ( let k = 0; k < 5; k ++ ) lines.push( [ [ - 0.4015, - 0.226, - 0.1 + 0.044 * k ], [ - 0.4015, 0.226, - 0.1 + 0.044 * k ] ] ); growStrands( mesh, 'plastic', lines, 0.0011, [ 0.55, 0.53, 0.46 ], 0.45, 7 ); } ), C, X, Y );
		s.place( s.kind( 'cover', [], 1, ( mesh, own ) => { growCarved( mesh, n.cover, own ); touched( mesh, 'enamel', ( p ) => { dusted( p, 0.6, o ); grubby( p, o + 9 ); } ); } ), [ C[ 0 ] + 0.416, C[ 1 ] - 0.13, C[ 2 ] - 0.05 ], X, Y );
		s.place( s.kind( 'plate', [], 1, ( mesh, own ) => growCarved( mesh, n.plate, own ) ), [ C[ 0 ] + 0.332, C[ 1 ] - 0.06, C[ 2 ] + front - 0.0003 ], X, Y );
		const screw = s.kind( 'screw', [], 2, ( mesh, own ) => { growCarved( mesh, SCREW, own ); touched( mesh, 'steel', ( p ) => rusted( p, 0.5, own % 30 ) ); } );
		for ( const [ x, y ] of [ [ - 0.385, 0.245 ], [ - 0.385, - 0.255 ], [ 0.385, 0.245 ], [ 0.385, - 0.255 ], [ 0.245, - 0.255 ], [ 0.245, 0.245 ] ] ) s.place( screw, [ C[ 0 ] + x, C[ 1 ] + y, C[ 2 ] + front - 0.0004 ], X, Y );
		// what it stands on: two angles from the wall, each held up by a strut
		const under = C[ 1 ] - 0.274, level = under - 0.024 - 0.022;
		for ( const e of [ - 1, 1 ] ) {

			const x = e * 0.255;
			s.place( s.kind( 'foot', [], 2, ( mesh, own ) => { growCarved( mesh, n.foot, own ); touched( mesh, 'enamel', ( p ) => rusted( p, 0.35, own % 30 ) ); } ), [ x, under - 0.024, C[ 2 ] ], Z, Y );
			for ( const z of [ C[ 2 ] - 0.15, C[ 2 ] + 0.15 ] ) s.place( s.kind( 'pad', [], 1, ( mesh, own ) => { growCarved( mesh, n.pad, own ); touched( mesh, 'plastic', ( p ) => dusted( p, 0.5, 2, DUST, p.nx ) ); } ), [ x, level + 0.011, z ], Y, X );
			alone( s, `bracket ${ e }`, ( mesh, own ) => {

				const t = 0.0035, w = 0.04, L = ( sx: number ): Point[] => [ [ 0, 0 ], [ sx * w, 0 ], [ sx * w, t ], [ sx * t, t ], [ sx * t, w ], [ 0, w ] ];
				growBar( mesh, n.angle, L( - e ).map( ( [ a, b ] ): Point => [ a + e * w / 2, - b ] ), { from: [ x, level, 0.004 ], to: [ x, level, 0.475 ], a: X, b: Y }, own, 0.0012 );
				growBar( mesh, n.angle, L( - e ).map( ( [ a, b ] ): Point => [ a + e * ( w / 2 + 0.0002 ), b + 0.0002 ] ), { from: [ x, 0.09, 0 ], to: [ x, level + 0.03, 0 ], a: X, b: Z }, own + 1, 0.0012 );
				growBar( mesh, n.angle, oblong( - 0.0018, 0.0018, - 0.0125, 0.0125 ).map( ( [ a, b ] ): Point => [ a + e * ( w / 2 - t - 0.003 ), b ] ), { from: [ x, 0.125, 0.022 ], to: [ x, level - 0.018, 0.36 ], a: X, b: [ 0, 0.77, - 0.64 ] }, own + 2, 0.0008 );
				touched( mesh, 'enamel', ( p ) => { rusted( p, 0.42 * smoothstep( 0.03, 0, Math.min( p.y - 0.09, 0.475 - p.z ) ) + 0.5 * bell( ( p.y - 0.13 ) / 0.035, p.z / 0.02 ) + 0.5 * bell( ( p.y - 0.34 ) / 0.035, p.z / 0.02 ) + 0.4 * bell( ( p.y - level ) / 0.02, ( p.z - 0.35 ) / 0.03 ) + 0.2 * clamped( noise3( p.x / 0.05 + o, p.y / 0.07, p.z / 0.07 ) ), o + e ); dusted( p, 0.6, o ); } );

			} );
			for ( const y of [ 0.13, 0.34 ] ) s.place( s.kind( 'anchor', [], 2, ( mesh, own ) => { growCarved( mesh, n.anchor, own ); touched( mesh, 'steel', ( p ) => rusted( p, 0.6, own % 30 ) ); } ), [ x - e * 0.004, y, 0.0042 ], X, Y );

		}
		// the pipes, wound together with tape, up into the wall; the hose and the cable leave them on the way
		const X1 = C[ 0 ] + 0.418, run = limp( [ [ X1, 0.5, C[ 2 ] - 0.06 ], [ X1 + 0.002, 0.45, C[ 2 ] - 0.062 ], [ X1 + 0.03, 0.395, C[ 2 ] - 0.085 ], [ X1 + 0.085, 0.4, C[ 2 ] - 0.13 ], [ X1 + 0.112, 0.49, C[ 2 ] - 0.175 ], [ X1 + 0.118, 0.66, C[ 2 ] - 0.212 ], [ X1 + 0.112, 0.85, C[ 2 ] - 0.222 ], [ X1 + 0.112, 0.935, C[ 2 ] - 0.24 ], [ X1 + 0.112, 0.96, C[ 2 ] - 0.3 ] ], 12 );
		alone( s, 'pipes', ( mesh, own ) => {

			growPipe( mesh, n.tape, wayOf( run ), 0.0225, own, ( q, a ) => 0.021 * ( 1 + 0.05 * Math.cos( 2 * a + 3 * q ) ) + 0.0013 * ( ( q / 0.026 + a / 6.2832 + 9 ) % 1 ) ** 1.5 );
			touched( mesh, 'plastic', ( p ) => { const k = smoothstep( - 0.3, 0.8, p.nz ); p.g *= 1 - 0.07 * k; p.b *= 1 - 0.24 * k; grubby( p, o, 1.4 ); dusted( p, 0.7, o ); } );

		} );
		s.place( s.kind( 'putty', [], 1, ( mesh, own ) => { growCarved( mesh, n.putty, own ); touched( mesh, 'plastic', ( p ) => { grubby( p, 3, 1.5 ); dusted( p, 0.6, 2 ); } ); } ), [ X1 + 0.112, 0.948, 0.004 ], X, Y );
		alone( s, 'hose', ( mesh, own ) => {

			growPipe( mesh, n.hose, wayOf( limp( [ [ X1 + 0.06, 0.408, C[ 2 ] - 0.105 ], [ X1 + 0.075, 0.37, C[ 2 ] - 0.12 ], [ X1 + 0.07, 0.3, C[ 2 ] - 0.18 ], [ X1 + 0.05, 0.22, C[ 2 ] - 0.235 ], [ X1 + 0.055, 0.14, C[ 2 ] - 0.245 ], [ X1 + 0.045, 0.085, C[ 2 ] - 0.215 ] ], 14 ) ), 0.0085, own, ( q ) => 0.0083 + 0.0011 * Math.sin( q / 0.0036 * 6.2832 ) );
			touched( mesh, 'plastic', ( p ) => { grubby( p, o, 1.5 ); tinted( p, [ 0.09, 0.1, 0.05 ], 0.5 * smoothstep( 0.2, 0.08, p.y ), 0.7 ); dusted( p, 0.4, 2 ); } );

		} );
		alone( s, 'cable', ( mesh, own ) => { const line = limp( [ [ X1 + 0.004, 0.5, C[ 2 ] + 0.01 ], [ X1 + 0.012, 0.42, C[ 2 ] + 0.005 ], [ X1 + 0.06, 0.352, C[ 2 ] - 0.06 ], [ X1 + 0.13, 0.4, C[ 2 ] - 0.13 ], [ X1 + 0.142, 0.52, C[ 2 ] - 0.19 ], [ X1 + 0.146, 0.7, C[ 2 ] - 0.218 ], [ X1 + 0.136, 0.88, C[ 2 ] - 0.23 ], [ X1 + 0.122, 0.95, C[ 2 ] - 0.265 ], [ X1 + 0.12, 0.955, C[ 2 ] - 0.3 ] ], 12 ); growPipe( mesh, n.cable, wayOf( line ), 0.0042, own ); touched( mesh, 'plastic', ( p ) => { dusted( p, 0.7, 2 ); tinted( p, [ 0.13, 0.13, 0.125 ], 0.3, 0.7 ); } ); } );
		alone( s, 'wall', ( mesh, own ) => growWall( mesh, n.wall, 1.56, 1.24, own, ( p ) => {

			const wet = runsAt( [ { at: [ X1 + 0.045, 0.1 ], long: 0.3, wide: 0.05, much: 1 }, { at: [ X1 + 0.052, 0.24 ], long: 0.3, wide: 0.024, much: 0.7 } ], p.x, p.y, o ), rust = runsAt( [ - 1, 1 ].flatMap( ( e ): Run[] => [ { at: [ e * 0.255, 0.092 ], long: 0.14, wide: 0.019, much: 1 }, { at: [ e * 0.236, 0.33 ], long: 0.09, wide: 0.011, much: 0.7 }, { at: [ e * 0.276, 0.3 ], long: 0.16, wide: 0.009, much: 0.55 } ] ), p.x, p.y, o + 5 );
			tinted( p, [ 0.075, 0.085, 0.045 ], 0.85 * wet, 0.85 );
			tinted( p, [ 0.33, 0.165, 0.065 ], 0.85 * rust, 0.9 );
			// (the hot breath of the machine has left soot on the wall behind it)
			tinted( p, [ 0.2, 0.19, 0.16 ], 0.28 * smoothstep( 0.52, 0.2, Math.hypot( p.x * 0.9, p.y - 0.75 ) + 0.1 * uneven( p.x / 0.1, p.y / 0.1, o ) ), 0.92 );
			tinted( p, [ 0.16, 0.15, 0.12 ], 0.55 * runsAt( [ { at: [ X1 + 0.112, 0.925 ], long: 0.18, wide: 0.02, much: 1 } ], p.x, p.y, 3 ), 0.92 );

		} ) );

	},
	louvre: ( build, { louvre: n }, seed ) => {

		const s = build.structure( { age: 0.5, damp: 0.04 }, seed ), { sides, flange, pitch, size } = n, [ x0, x1, y0, y1 ] = sides, a = x0 + flange, b = x1 - flange, foot = y0 + flange, head = y1 - flange, o = seed % 17;
		alone( s, 'wall', ( mesh, own ) => growBricks( mesh, n.wall, size[ 0 ], size[ 1 ], own, ( p ) => {

			const soot = runsAt( [ { at: [ x0 + 0.012, y0 - 0.002 ], long: 0.17, wide: 0.021, much: 1 }, { at: [ x1 - 0.012, y0 - 0.002 ], long: 0.14, wide: 0.024, much: 0.95 }, ...Array.from( { length: 9 }, ( _, k ): Run => ( { at: [ x0 + 0.06 + 0.073 * k + 0.02 * Math.sin( 4 * k ), y0 - 0.002 ], long: 0.05 + 0.05 * Math.abs( Math.sin( 3.3 * k ) ), wide: 0.026, much: 0.42 } ) ) ], p.x, p.y, o );
			tinted( p, [ 0.05, 0.046, 0.04 ], 0.85 * soot, 0.92 );

		}, [ a - 0.006, b + 0.006, foot - 0.006, head + 0.006 ] ) );
		alone( s, 'dark', ( mesh, own ) => { growFrame( mesh, n.dark, oblong( - 0.2, - 0.06, - 0.01, 0.004 ), [ a, b, foot, head ], 0, own ); growBar( mesh, n.dark, oblong( - 0.21, - 0.2, foot - 0.02, head + 0.02 ), { from: [ a - 0.02, 0, 0 ], to: [ b + 0.02, 0, 0 ], a: Z, b: Y }, own ); } );
		const aged = ( p: Place ): void => {

			const veil = clamped( 0.35 + 0.6 * uneven( p.x / 0.08 + o, p.y / 0.05, p.z / 0.03 ) );
			tinted( p, [ 0.33, 0.325, 0.31 ], 0.4 * veil, 0.75 );
			p.gone = Math.max( p.gone, 0.45 * veil );

		};
		alone( s, 'frame', ( mesh, own ) => {

			growFrame( mesh, n.bar, [ [ 0.0005, 0 ], [ 0.0023, 0 ], [ 0.0023, flange + 0.0018 ], [ - 0.055, flange + 0.0018 ], [ - 0.055, flange ], [ 0.0005, flange ] ], sides, 0, own );
			touched( mesh, 'steel', ( p ) => { aged( p ); dusted( p, 0.85, o, [ 0.14, 0.128, 0.105 ] ); const t = 0.45 * threads( p.x, p.y, o, 0.008 ) * smoothstep( 0.6, 1, p.nz ); tinted( p, [ 0.13, 0.12, 0.1 ], t, 0.8 ); p.gone = Math.max( p.gone, t ); } );

		} );
		alone( s, 'blades', ( mesh, own ) => {

			const line: Point[] = [ [ 0.0165, - 0.0075 ], [ 0.0181, - 0.0075 ], [ 0.0181, 0.0012 ], [ - 0.0279, 0.0472 ], [ - 0.0279, 0.056 ], [ - 0.0295, 0.056 ], [ - 0.0295, 0.0465 ], [ 0.0165, 0.0005 ] ];
			for ( let k = 0; foot + k * pitch < head - 0.058; k ++ ) { const y = foot + 0.004 + k * pitch + 0.0009 * Math.sin( 5 * k ), tilt = 0.0014 * Math.sin( 3.7 * k + o ); growBar( mesh, n.blade, line.map( ( [ p, q ] ): Point => [ p - 0.02, q ] ), { from: [ a + 0.0004, y - tilt, 0 ], to: [ b - 0.0004, y + tilt, 0 ], a: Z, b: Y }, own + k, 0.0006 ); }
			touched( mesh, 'steel', ( p ) => {

				// (somebody's elbow: one blade is bent down and in)
				const d = bell( ( p.x - 0.14 ) / 0.045, ( p.y - ( foot + 3.3 * pitch ) ) / 0.022 );
				if ( d > 0.02 ) { shaded( p, 1 - 0.12 * d ); p.ny += 0.35 * d * ( p.x - 0.14 ) / 0.045 * 0.4; }
				aged( p );
				dusted( p, 1.15, o, [ 0.15, 0.137, 0.112 ] );
				const edge = 0.5 * smoothstep( - 0.004, 0, p.z ) * clamped( uneven( p.x / 0.03 + o, p.y / 0.02, 3 ) + 0.2 );
				tinted( p, [ 0.14, 0.13, 0.11 ], edge, 0.8 );
				p.gone = Math.max( p.gone, edge );

			} );

		} );
		// a net behind it against birds
		alone( s, 'net', ( mesh ) => { const lines: Vec[][] = []; for ( let x = a; x < b; x += 0.0127 ) lines.push( [ [ x, foot, - 0.056 ], [ x, head, - 0.056 ] ] ); for ( let y = foot; y < head; y += 0.0127 ) lines.push( [ [ a, y, - 0.0555 ], [ b, y, - 0.0555 ] ] ); growStrands( mesh, 'steel', lines, 0.00055, [ 0.2, 0.2, 0.19 ], 0.6, 5 ); } );
		alone( s, 'putty', ( mesh, own ) => { growFrame( mesh, n.putty, [ [ - 0.006, - 0.007 ], [ 0.0004, - 0.007 ], [ 0.002, - 0.002 ], [ 0.0024, 0.0005 ], [ - 0.006, 0.001 ] ], sides, 0, own, 0.002 ); touched( mesh, 'plastic', ( p ) => { dusted( p, 0.8, 2, [ 0.14, 0.13, 0.1 ] ); grubby( p, o, 1.5 ); } ); } );
		const screw = s.kind( 'screw', [], 3, ( mesh, own ) => { growCarved( mesh, n.screw, own ); touched( mesh, 'steel', ( p ) => rusted( p, 0.34, own % 30 ) ); } );
		for ( const x of [ x0 + 0.014, 0, x1 - 0.014 ] ) for ( const y of [ y0 + 0.014, ( y0 + y1 ) / 2, y1 - 0.014 ] ) if ( x !== 0 || y !== ( y0 + y1 ) / 2 ) s.place( screw, [ x, y, 0.0022 ], X, Y );

	},
	neon: ( build, { sign: n }, seed ) => {

		const s = build.structure( { age: 0.35, damp: 0.02 }, seed ), { at: C, size, off, tube, high: H, word, arrow } = n, face = 0.0405, z = face + off, o = seed % 13, back = z - 0.021;
		s.place( s.kind( 'box', [], 1, ( mesh, own ) => { growCarved( mesh, n.box, own ); touched( mesh, 'enamel', ( p ) => { tinted( p, [ 0.13, 0.14, 0.14 ], 0.3 * clamped( 0.3 + uneven( p.x / 0.2 + o, p.y / 0.2, 2 ) ), 0.7 ); dusted( p, 0.75, o ); grubby( p, o, 0.7 ); rusted( p, 0.55 * smoothstep( 0.03, 0, p.y + size[ 1 ] / 2 ) * clamped( 0.35 + noise3( p.x / 0.06, 1, o ) ) + 0.55 * Math.max( ...[ - 0.535, 0, 0.535 ].map( ( x ) => bell( ( p.x - x ) / 0.011, ( Math.abs( p.y ) - 0.245 ) / 0.013 ) ), bell( ( p.x + 0.31 ) / 0.02, ( p.y - 0.17 ) / 0.012 ), bell( ( p.x - 0.09 ) / 0.013, ( p.y + 0.085 ) / 0.017 ) ), o ); tinted( p, [ 0.28, 0.15, 0.07 ], 0.4 * runsAt( [ { at: [ - 0.31, 0.165 ], long: 0.07, wide: 0.007, much: 1 }, { at: [ 0.09, - 0.095 ], long: 0.05, wide: 0.006, much: 1 } ], p.x, p.y, o ), 0.7 ); } ); } ), C, X, Y );
		/** a letter: the line its tube takes, where the stretches run that are painted black, and where it is held */
		const W = 0.15, gap = 0.235, letters: ReadonlyArray<{ x: number; line: Vec[]; bend: number; held: readonly Point[] }> = [
			{ x: - 1.5 * gap - 0.082, bend: 0, held: [ [ 0, 0.5 ], [ 1, 0.5 ] ], line: ( () => { const m = 56, ring = Array.from( { length: m + 1 }, ( _, k ): Vec => { const a = - Math.PI / 2 - 0.13 - k / m * ( 2 * Math.PI - 0.26 ); return [ W / 2 + W / 2 * Math.cos( a ), H / 2 + H / 2 * Math.sin( a ), z ]; } ); return [ [ ring[ 0 ][ 0 ], ring[ 0 ][ 1 ], face - 0.01 ] as Vec, ...ring, [ ring[ m ][ 0 ], ring[ m ][ 1 ], face - 0.01 ] as Vec ]; } )() },
			{ x: - 0.5 * gap - 0.065, bend: 0.014, held: [ [ 0, 0.28 ], [ 0.42, 1 ] ], line: [ [ 0, 0, face - 0.01 ], [ 0, 0, z ], [ 0, H, z ], ...arc( 0.075, H - 0.06, 0.06, Math.PI / 2, - Math.PI / 2, 12 ).map( ( [ x, y ] ): Vec => [ x, y, z ] ), [ 0.021, H - 0.12, z ], [ 0.021, H - 0.12, face - 0.01 ] ] },
			{ x: 0.5 * gap - 0.065, bend: 0.0125, held: [ [ 0, 0.25 ], [ 0, 0.78 ] ], line: [ [ 0.13, H, face - 0.01 ], [ 0.13, H, z ], [ 0, H, z ], [ 0, H / 2 + 0.001, z ], [ 0.105, H / 2 + 0.001, z ], [ 0.108, H / 2 - 0.001, back ], [ 0.012, H / 2 - 0.004, back ], [ 0, H / 2 - 0.012, z - 0.001 ], [ 0, 0, z ], [ 0.13, 0, z ], [ 0.13, 0, face - 0.01 ] ] },
			{ x: 1.5 * gap - 0.065, bend: 0.013, held: [ [ 0, 0.4 ], [ 0.95, 0.6 ] ], line: [ [ 0, 0, face - 0.01 ], [ 0, 0, z ], [ 0, H, z ], [ 0.14, 0, z ], [ 0.14, H, z ], [ 0.14, H, face - 0.01 ] ] },
		];
		const post = s.kind( 'post', [], 1, ( mesh, own ) => { growCarved( mesh, n.post, own ); touched( mesh, 'clear', ( p ) => { p.r = 0.12; } ); } ), clip = s.kind( 'clip', [], 1, ( mesh, own ) => growCarved( mesh, n.clip, own ) ), bush = s.kind( 'bush', [], 1, ( mesh, own ) => { growCarved( mesh, n.bush, own ); touched( mesh, 'tube', ( p ) => tinted( p, [ 0.2, 0.185, 0.15 ], 0.25 * clamped( 0.4 + uneven( p.x / 0.01, p.y / 0.01, p.z / 0.01 ) ), 0.4 ) ); } );
		const stand = ( x: number, y: number ): void => { s.place( post, [ C[ 0 ] + x, C[ 1 ] + y, C[ 2 ] + z ], Z, X ); s.place( clip, [ C[ 0 ] + x, C[ 1 ] + y, C[ 2 ] + z ], X, Y ); }, enters = ( x: number, y: number ) => s.place( bush, [ C[ 0 ] + x, C[ 1 ] + y, C[ 2 ] + face ], Z, X );
		letters.forEach( ( { x, line, bend, held }, k ) => {

			const y = word + 0.02, moved = ( bend ? bentAt( line, bend, 10 ) : bentAt( [ line[ 0 ], line[ 1 ], line[ 2 ] ], 0.0045, 6 ).slice( 0, - 1 ).concat( line.slice( 3, - 3 ), bentAt( line.slice( - 3 ), 0.0045, 6 ).slice( 1 ) ) ).map( ( [ a, b, c ] ): Vec => [ x + a, y + b, c ] );
			s.place( s.kind( 'tube', [ k ], 1, ( mesh, own ) => {

				// (where it was bent in the flame the wall has drawn thin and the bore is a hair wider or narrower)
				growPipe( mesh, n.glass, wayOf( moved, [ 0.002, 0.001, - 1 ] ), tube, own, ( q ) => tube * ( 1 + 0.03 * noise3( q / 0.02, k, o ) ) );
				touched( mesh, 'tube', ( p ) => {

					// (black paint on every stretch that is not to be read)
					const rag = 0.0016 * noise3( p.x / 0.005, p.y / 0.005, p.z / 0.005 ), hid = smoothstep( z - 0.0035, z - 0.005, p.z + rag );
					tinted( p, [ 0.016, 0.016, 0.017 ], hid, 0.34 );
					tinted( p, [ 0.32, 0.3, 0.25 ], ( 1 - hid ) * clamped( 0.55 * smoothstep( 0.2, 1, p.ny ) + 0.12 + 0.14 * uneven( p.x / 0.03, p.y / 0.03, o ) ), 0.3 );

				} );

			} ), C, X, Y );
			enters( x + line[ 0 ][ 0 ], y + line[ 0 ][ 1 ] );
			enters( x + line[ line.length - 1 ][ 0 ], y + line[ line.length - 1 ][ 1 ] );
			for ( const [ u, v ] of held ) { const px = u * ( k === 0 ? W : 0.14 ), py = v * H; stand( x + px, y + py ); alone( s, `tie ${ k } ${ u } ${ v }`, ( mesh, own ) => { const upright = ! ( k === 1 && v === 1 ), q = Array.from( { length: 19 }, ( _, i ): Vec => { const a = i / 18 * 5.4 + 0.45 - Math.PI / 2 + Math.PI; return upright ? [ C[ 0 ] + x + px + 0.0067 * Math.cos( a ), C[ 1 ] + y + py + 0.0012 * Math.sin( 2 * a ), C[ 2 ] + z + 0.0067 * Math.sin( a + 1.57 ) ] : [ C[ 0 ] + x + px + 0.0012 * Math.sin( 2 * a ), C[ 1 ] + y + py + 0.0067 * Math.cos( a ), C[ 2 ] + z + 0.0067 * Math.sin( a + 1.57 ) ]; } ); growPipe( mesh, n.copper, wayOf( q ), 0.0005, own ); touched( mesh, 'steel', ( p ) => tinted( p, [ 0.12, 0.08, 0.045 ], 0.5, 0.6 ) ); } ); }

		} );
		// an arrow under the word, of clear glass: one sees through it to the metal of its electrodes
		const line = [ [ - 0.44, arrow, face - 0.01 ], [ - 0.44, arrow, z ], [ 0.36, arrow, z ], [ 0.36, arrow, face - 0.01 ] ] as Vec[], tip = [ [ 0.335, arrow + 0.055, face - 0.01 ], [ 0.335, arrow + 0.055, z ], [ 0.42, arrow, z ], [ 0.335, arrow - 0.055, z ], [ 0.335, arrow - 0.055, face - 0.01 ] ] as Vec[];
		[ line, tip ].forEach( ( l, k ) => {

			s.place( s.kind( 'arrow', [ k ], 1, ( mesh, own ) => { growPipe( mesh, n.open, wayOf( bentAt( l, 0.012, 10 ), [ 0.002, 0.001, - 1 ] ), tube, own ); touched( mesh, 'clear', ( p ) => { p.r = clamped( 0.75 * smoothstep( 0.1, 1, p.ny ) + 0.25 + 0.2 * noise3( p.x / 0.02, p.y / 0.02, o ) ); } ); for ( const e of [ 0, l.length - 1 ] ) { const [ x, y ] = l[ e ]; growPipe( mesh, n.metal, wayOf( [ [ x, y, face + 0.001 ], [ x, y, face + 0.01 ], [ x, y, face + 0.02 ] ] ), 0.0035, own + e, drawnIn( 0.0035, 0.019, 0.001 ) ); } } ), C, X, Y );
			for ( const e of [ 0, l.length - 1 ] ) enters( l[ e ][ 0 ], l[ e ][ 1 ] );

		} );
		for ( const x of [ - 0.3, 0, 0.26 ] ) stand( x, arrow );
		const screw = s.kind( 'screw', [], 3, ( mesh, own ) => { growCarved( mesh, n.screw, own ); touched( mesh, 'steel', ( p ) => rusted( p, 0.42, own % 30 ) ); } );
		for ( const x of [ - 0.535, 0, 0.535 ] ) for ( const y of [ - 0.245, 0.245 ] ) s.place( screw, [ C[ 0 ] + x, C[ 1 ] + y, C[ 2 ] + face - 0.0003 ], X, Y );
		alone( s, 'cable', ( mesh, own ) => { growPipe( mesh, n.cable, wayOf( limp( [ [ 0.5, 0.36, 0.045 ], [ 0.502, 0.31, 0.045 ], [ 0.52, 0.262, 0.03 ], [ 0.56, 0.24, 0.012 ], [ 0.62, 0.236, 0.01 ], [ 0.7, 0.24, 0.0095 ] ], 12 ) ), 0.0055, own ); touched( mesh, 'plastic', ( p ) => { dusted( p, 0.7, 2 ); tinted( p, [ 0.13, 0.13, 0.12 ], 0.3, 0.7 ); } ); } );
		alone( s, 'wall', ( mesh, own ) => growBricks( mesh, n.wall, 1.4, 1.16, own, ( p ) => tinted( p, [ 0.06, 0.052, 0.045 ], 0.7 * runsAt( [ { at: [ - 0.55, 0.35 ], long: 0.14, wide: 0.02, much: 1 }, { at: [ 0.55, 0.35 ], long: 0.1, wide: 0.02, much: 0.8 }, { at: [ 0.1, 0.35 ], long: 0.07, wide: 0.05, much: 0.5 } ], p.x, p.y, o ), 0.92 ) ) );

	},
	meterbox: ( build, { meter: n }, seed ) => {

		const s = build.structure( { age: 0.42, damp: 0.03 }, seed ), { cabinet: { w, h, d, door, window: win } } = n, C: Vec = [ 0, 0.66, d / 2 + 0.004 ], front = C[ 2 ] + d / 2, o = seed % 19, put = ( name: string, of: Carved, at: Vec, touch: ( p: Place ) => void, x: Vec = X, y: Vec = Y ) => s.place( s.kind( name, [], 1, ( mesh, own ) => { growCarved( mesh, of, own ); touched( mesh, of.surface, touch ); } ), at, x, y );
		put( 'body', n.body, C, ( p ) => { grubby( p, o ); dusted( p, 0.8, o, [ 0.2, 0.18, 0.14 ] ); rusted( p, 0.52 * smoothstep( 0.03, 0, p.y + h / 2 ) * clamped( 0.45 + noise3( p.x / 0.05, p.z / 0.05, o ) ), o ); if ( Math.abs( p.x ) < 0.222 && Math.abs( p.y ) < 0.292 && p.z < d / 2 - 0.004 ) tinted( p, [ 0.12, 0.12, 0.115 ], 0.75, 0.8 ); } );
		const hung = [ 0.2, - 0.2 ];
		put( 'door', n.door, [ 0, C[ 1 ], front + 0.0085 ], ( p ) => {

			grubby( p, o + 2 );
			// (hands by the lock; rust along the foot, at the hinges and below the window's rubber)
			tinted( p, [ 0.13, 0.125, 0.105 ], 0.35 * bell( ( p.x - 0.19 ) / 0.05, ( p.y + 0.02 ) / 0.08 ), 0.5 );
			rusted( p, 0.66 * smoothstep( 0.022, 0, p.y - door[ 2 ] ) * clamped( 0.5 + noise3( p.x / 0.05 + o, 1, 2 ) ) + 0.62 * Math.max( ...hung.map( ( y ) => bell( ( p.x - door[ 0 ] ) / 0.009, ( p.y - y + 0.01 ) / 0.035 ) ) ), o );
			tinted( p, [ 0.3, 0.17, 0.08 ], 0.45 * runsAt( hung.map( ( y ): Run => ( { at: [ door[ 0 ] + 0.006, y - 0.03 ], long: 0.07, wide: 0.007, much: 1 } ) ), p.x, p.y, o ), 0.8 );
			tinted( p, [ 0.14, 0.13, 0.1 ], 0.5 * runsAt( [ { at: [ win[ 0 ] - 0.004, win[ 2 ] - 0.006 ], long: 0.06, wide: 0.012, much: 1 }, { at: [ win[ 1 ] + 0.004, win[ 2 ] - 0.006 ], long: 0.08, wide: 0.012, much: 1 } ], p.x, p.y, o ), 0.7 );

		} );
		alone( s, 'window', ( mesh, own ) => {

			const at: Sides = [ win[ 0 ], win[ 1 ], win[ 2 ] + C[ 1 ], win[ 3 ] + C[ 1 ] ], z = front + 0.0148, glass: Sides = [ at[ 0 ] + 0.002, at[ 1 ] - 0.002, at[ 2 ] + 0.002, at[ 3 ] - 0.002 ], edge = rimmed( [ at[ 0 ] + 0.007, at[ 1 ] - 0.007, at[ 2 ] + 0.007, at[ 3 ] - 0.007 ], o, 0.022, 0.01 );
			growFrame( mesh, n.black, [ [ - 0.004, - 0.007 ], [ 0.0012, - 0.007 ], [ 0.0036, - 0.003 ], [ 0.0036, 0.003 ], [ 0.0012, 0.007 ], [ - 0.004, 0.007 ] ], at, z, own, 0.0012 );
			touched( mesh, 'plastic', ( p ) => { dusted( p, 0.8, o ); tinted( p, [ 0.12, 0.12, 0.115 ], 0.35, 0.8 ); } );
			growLight( mesh, { surface: 'bare', thick: 0.003, fine: [ 0.003, 0.003 ], bow: ( x, y ) => 0.00012 * noise3( x / 0.06, y / 0.06, o ), dust: ( x, y ) => clamped( edge( x, y ) + 0.3 * threads( x, y, o, 0.01 ) ) }, glass, z - 0.001, o );

		} );
		for ( const y of hung ) put( `hinge ${ y }`, n.hinge, [ door[ 0 ] - 0.0055, C[ 1 ] + y, front + 0.0075 ], ( p ) => rusted( p, 0.5 * clamped( 0.6 + noise3( p.x / 0.01, p.y / 0.01, y ) ), o ), Y, Z );
		put( 'lock', n.lock, [ 0.205, C[ 1 ] - 0.02, front + 0.015 ], ( p ) => { rusted( p, 0.06 + 0.3 * noise3( p.x / 0.008, p.y / 0.008, o ), o ); dusted( p, 0.5, 2 ); } );
		put( 'warning', n.warning, [ - 0.02, C[ 1 ] - 0.105, front + 0.0145 ], ( p ) => { p.r *= 0.96; tinted( p, [ 0.72, 0.6, 0.3 ], 0.25 * clamped( 0.4 + uneven( p.x / 0.03, p.y / 0.03, o ) ) ); grubby( p, o, 0.8 ); }, [ 1, 0.012, 0 ] );
		put( 'notice', n.notice, [ - 0.022, C[ 1 ] - 0.215, front + 0.01445 ], ( p ) => { p.b *= 0.86; grubby( p, o + 1, 1.1 ); }, [ 1, - 0.018, 0 ] );
		// the meter stands on the back of the cabinet
		const M: Vec = [ - 0.012, C[ 1 ] + 0.128, C[ 2 ] + 0.02 ];
		put( 'meter', n.meter, M, ( p ) => dusted( p, 0.6, 2 ) );
		put( 'face', n.face, [ M[ 0 ], M[ 1 ] + 0.018, M[ 2 ] + 0.0256 ], () => {} );
		put( 'disc', n.disc, [ M[ 0 ], M[ 1 ] + 0.0072, M[ 2 ] - 0.0055 ], () => {}, Y, X );
		alone( s, 'meter glass', ( mesh ) => growLight( mesh, { surface: 'clear', thick: 0.002, fine: [ 0.02, 0.02 ] }, [ M[ 0 ] - 0.06, M[ 0 ] + 0.06, M[ 1 ] - 0.042, M[ 1 ] + 0.078 ], M[ 2 ] + 0.036, 3 ) );
		// pipes in at the foot and out at the head
		const low = C[ 1 ] - h / 2, high = C[ 1 ] + h / 2, pipes: ReadonlyArray<{ line: Vec[]; nut: Vec; down: boolean }> = [
			{ line: [ [ - 0.14, low - 0.012, 0.075 ], [ - 0.14, low - 0.1, 0.075 ], [ - 0.14, low - 0.17, 0.018 ], [ - 0.14, 0, 0.018 ] ], nut: [ - 0.14, low, 0.075 ], down: true }, { line: [ [ - 0.06, low - 0.012, 0.075 ], [ - 0.06, low - 0.1, 0.075 ], [ - 0.06, low - 0.17, 0.018 ], [ - 0.06, 0, 0.018 ] ], nut: [ - 0.06, low, 0.075 ], down: true },
			{ line: [ [ 0.15, high + 0.02, 0.075 ], [ 0.15, high + 0.085, 0.075 ], [ 0.15, high + 0.14, 0.018 ], [ 0.15, 1.24, 0.018 ] ], nut: [ 0.15, high + 0.0085, 0.075 ], down: false },
		];
		pipes.forEach( ( { line, nut, down }, k ) => {

			alone( s, `pipe ${ k }`, ( mesh, own ) => { growPipe( mesh, n.pipe, wayOf( bentAt( line, 0.075, 12 ) ), 0.016, own ); touched( mesh, 'plastic', ( p ) => { grubby( p, o + k, 1.2 ); dusted( p, 0.7, 2 ); const q = smoothstep( - 0.3, 0.8, p.nz ); tinted( p, [ 0.5, 0.49, 0.44 ], 0.3 * q, 0.65 ); } ); } );
			put( `nut ${ k }`, n.nut, nut, ( p ) => grubby( p, k, 1 ), X, down ? [ 0, 0, 1 ] : [ 0, 0, - 1 ] );
			const y = down ? 0.075 : 1.19;
			put( `saddle ${ k }`, n.saddle, [ line[ 0 ][ 0 ], y, 0 ], ( p ) => { rusted( p, 0.4, k + 3 ); }, Y, [ - 1, 0, 0 ] );

		} );
		alone( s, 'wall', ( mesh, own ) => growWall( mesh, n.wall, 1.1, 1.24, own, ( p ) => {

			tinted( p, [ 0.14, 0.12, 0.09 ], 0.7 * runsAt( [ { at: [ - w / 2 + 0.01, low ], long: 0.14, wide: 0.017, much: 1 }, { at: [ w / 2 - 0.01, low ], long: 0.19, wide: 0.02, much: 0.95 }, { at: [ 0.06, low ], long: 0.08, wide: 0.05, much: 0.45 } ], p.x, p.y, o ), 0.92 );
			tinted( p, [ 0.38, 0.2, 0.09 ], 0.5 * runsAt( [ { at: [ w / 2 - 0.05, low ], long: 0.12, wide: 0.01, much: 1 } ], p.x, p.y, o ), 0.9 );
			// (plaster made good round the box when it was put up)
			const x = Math.max( Math.abs( p.x ) - w / 2, Math.abs( p.y - C[ 1 ] ) - h / 2 ) + 0.018 * uneven( p.x / 0.08, p.y / 0.08, o );
			tinted( p, [ 0.52, 0.49, 0.43 ], 0.55 * smoothstep( 0.045, 0.038, x ), 0.93 );

		} ) );

	},
};
