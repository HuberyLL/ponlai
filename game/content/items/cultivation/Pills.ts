// What pills are kept in: a small bottle of white porcelain, 11 cm high, painted in blue under its glaze as they were
// painted for a palace: a scroll of peonies round its belly, leaves like clouds on its shoulder, blades at its foot and
// a fret at its neck. Its stopper is wrapped in red silk and tied down.
import { type HeldItem as Item, type Point, type Traced, type DrawnStroke as Stroke, type MadeVec as Vec, doubled, laid, peony, petal, scroll, vine } from '../../../../packages/render/making.ts';
import { sharp } from '../../buildings/Making.ts';
import { DYES, FLAT, PORCELAIN, lacquered, outlined, silkCord } from '../Looks.ts';

const UP = Math.PI / 2, STAND: Vec = [ 0, 0, UP ];
/** cobalt as it comes out of the fire: dark where the brush stood, and a wash of the same thinned with water */
const BLUE: Traced = { surface: 'whiteGlaze', colours: [ [ 0.018, 0.036, 0.17 ], [ 0.13, 0.215, 0.44 ] ], rough: 0.09, high: 0.00002, fine: 0.00075, ragged: 0.22, pools: 0.4 };
const WALL: Point[] = [ [ 0.0022, 0 ], [ 0.0022, 0.0142 ], ...sharp( [ 0, 0.016 ], [ 0, 0.0192 ] ), [ 0.0042, 0.0203 ], [ 0.016, 0.0246 ], [ 0.034, 0.0308 ], [ 0.052, 0.0338 ], [ 0.066, 0.0315 ], [ 0.076, 0.0232 ], [ 0.082, 0.0142 ], [ 0.087, 0.0108 ], [ 0.094, 0.0102 ], [ 0.0985, 0.0118 ], [ 0.1015, 0.0144 ], [ 0.103, 0.0134 ], [ 0.0995, 0.0098 ], [ 0.094, 0.0079 ], [ 0.086, 0.0084 ], [ 0.08, 0.0116 ], [ 0.074, 0.0205 ], [ 0.065, 0.0285 ], [ 0.052, 0.0309 ], [ 0.034, 0.028 ], [ 0.017, 0.022 ], [ 0.0075, 0.0172 ], [ 0.005, 0.01 ], [ 0.005, 0 ] ];
/** thrown on it from so many sides, so high up */
const about = ( count: number, up: number ) => Array.from( { length: count }, ( _, k ) => k / count * 2 * Math.PI ).map( ( a ): { at: Vec; turn: Vec } => ( { at: [ 0.06 * Math.sin( a ), up, 0.06 * Math.cos( a ) ], turn: [ 0, a, 0 ] } ) );
const line = ( y: number, half: number, wide: number ): Stroke => ( { ...FLAT, line: [ [ - half, y ], [ 0, y ], [ half, y ] ], wide } );
const BELLY = 0.0345, STEM = vine( BELLY * 2, 0.0112, { high: 0.0001, wide: 0.00034 } );
const FLOWERS = [ ...outlined( STEM, 0.00021 ), ...laid( outlined( peony( 0.0078, 0.0001, 3 ), 0.0002 ), { at: [ 0, 0 ] } ) ].filter( ( s ) => s.line.every( ( [ x ] ) => Math.abs( x ) < 0.0215 ) );
/** a leaf like the head of a cloud, that hangs from the neck over the shoulder */
const HOOD: Stroke[] = [ ...doubled( [ { ...FLAT, line: [ [ 0.0086, 0.0062 ], [ 0.0098, - 0.0005 ], [ 0.0068, - 0.0042 ], [ 0.0034, - 0.003 ], [ 0.0012, - 0.0064 ], [ 0, - 0.0088 ] ], wide: [ 0.0003, 0.0005, 0.00042, 0.0003, 0.00034, 0.00022 ] }, { ...FLAT, line: [ [ 0.0066, 0.0062 ], [ 0.0076, 0.0004 ], [ 0.0058, - 0.0021 ], [ 0.0026, - 0.0012 ], [ 0.0007, - 0.004 ], [ 0, - 0.0056 ] ], wide: 0.00016 }, { ...FLAT, line: scroll( 0.0035, 0.0018, 0.0017, 0.0004, 2.6, - 1.2 ), wide: 0.0003 } ] ), { ...FLAT, line: petal( - 0.0012, 0.0048, 0.0011, 0.8 ), filled: true, paint: [ [ 1, 1 ] ] } ];
const BLADE = [ petal( - 0.0058, 0.0062, 0.0052, 0.35, 0.95 ), petal( - 0.0058, 0.0044, 0.0036, 0.35, 0.95 ) ], FOOT: Stroke[] = [ { ...FLAT, line: BLADE[ 1 ], filled: true, paint: [ [ 1, 1 ] ] }, { ...FLAT, line: BLADE[ 0 ], wide: 0.00034 }, { ...FLAT, line: [ [ 0, - 0.0042 ], [ 0, 0.0028 ] ], wide: [ 0.00042, 0.0001 ] } ];
const FRET: Stroke[] = [ { ...FLAT, line: ( [ [ - 0.0019, - 0.0014 ], [ 0.0016, - 0.0014 ], [ 0.0016, 0.0014 ], [ - 0.0009, 0.0014 ], [ - 0.0009, - 0.0004 ], [ 0.0005, - 0.0004 ], [ 0.0005, 0.0005 ] ] ), straight: true, wide: 0.00019 } ];

export const pillBottle: Item = {
	pieces: {
		bottle: { by: 'forming', turn: STAND, of: { ...PORCELAIN, form: { kind: 'turned', line: WALL, hollow: true } } },
		flowers: { by: 'tracing', of: BLUE, onto: [ 'bottle' ], strokes: FLOWERS, times: about( 5, 0.0475 ) },
		hoods: { by: 'tracing', of: BLUE, onto: [ 'bottle' ], strokes: HOOD, times: about( 8, 0.0705 ) },
		blades: { by: 'tracing', of: BLUE, onto: [ 'bottle' ], strokes: FOOT, times: about( 14, 0.0162 ) },
		fret: { by: 'tracing', of: BLUE, onto: [ 'bottle' ], strokes: FRET, times: about( 16, 0.0905 ) },
		lines: { by: 'tracing', of: { ...BLUE, ragged: 0.08 }, onto: [ 'bottle' ], strokes: [ line( 0.0092, 0.0102, 0.00022 ), line( 0.0246, 0.0132, 0.00026 ), line( 0.0258, 0.0135, 0.00012 ), line( 0.0628, 0.0156, 0.00022 ), line( 0.0869, 0.0052, 0.0003 ), line( 0.0938, 0.005, 0.0002 ), line( 0.0025, 0.0092, 0.0002 ) ], times: about( 7, 0 ) },
		stopper: { by: 'forming', moves: 'stopper', turn: STAND, at: [ 0, 0.1, 0 ], of: { ...lacquered( DYES.crimson ), surface: 'dyedSilk', layers: undefined, skin: { ...lacquered( DYES.crimson ).skin, beds: [ DYES.crimson ], roughness: [ 0.62, 0.1 ] }, warped: { length: 0.006, high: 0.0007 }, form: { kind: 'turned', ribs: { count: 14, deep: 0.0008 }, line: [ [ - 0.012, 0 ], [ - 0.0115, 0.0066 ], [ 0, 0.0074 ], [ 0.003, 0.0118 ], [ 0.0065, 0.0128 ], [ 0.0105, 0.0105 ], [ 0.013, 0.005 ], [ 0.0136, 0 ] ] } } },
		tie: { by: 'winding', of: silkCord( DYES.amber, 0.0012 ), on: [ 'bottle' ], round: { from: [ 0, 0.078, 0 ], to: [ 0, 0.1, 0 ], up: [ 0, 0, 1 ], passes: [ { at: 0.0184, step: 0.0012, turns: 2 } ] } },
	},
	moves: { stopper: { about: [ 0, 0, 0 ], way: [ 0, 1, 0 ], by: 0.04, slides: true } },
	grips: { body: { from: [ 0, 0.035, 0 ], to: [ 0, 0.058, 0 ], palm: [ 0, 0, - 1 ], between: true }, stopper: { from: [ 0, 0.105, 0 ], to: [ 0, 0.111, 0 ], palm: [ 0, - 1, 0 ], part: 'stopper' } },
	holds: { of: 'water', room: 0.00012 },
};
