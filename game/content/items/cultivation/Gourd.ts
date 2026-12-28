// A gourd that holds more than it should: 21 cm high, grown a little to one side as they do, scraped, dried and brown from
// hands. A scroll of peonies is burnt into its belly with a hot needle, and clouds round its upper half, over the signs
// of a verse; it has a silk cord round its waist, a mouth of old bronze and a stopper of jade.
import { type HeldItem as Item, type MadeVec as Vec, type Point, type Traced, brushed, laid, peony, vine, wisps } from '../../../../packages/render/making.ts';
import { plainSkin, sharp } from '../../buildings/Making.ts';
import { jade } from '../../buildings/cultivation/Looks.ts';
import { DYES, FLAT, HANDLED_BRONZE, outlined, silkCord, tassel } from '../Looks.ts';

const UP = Math.PI / 2, HIGH = 0.186;
const LINE: Point[] = [ [ 0, 0 ], [ 0.0008, 0.012 ], [ 0.004, 0.03 ], [ 0.018, 0.0505 ], [ 0.044, 0.0605 ], [ 0.07, 0.0565 ], [ 0.092, 0.041 ], [ 0.105, 0.0275 ], [ 0.112, 0.0245 ], [ 0.12, 0.0275 ], [ 0.134, 0.0365 ], [ 0.148, 0.038 ], [ 0.162, 0.0325 ], [ 0.173, 0.0215 ], [ 0.181, 0.0135 ], [ HIGH, 0.0115 ], [ HIGH, 0 ] ];
/** what a hot needle leaves: a brown line, and beside it the skin a little scorched */
const BURNT: Traced = { surface: 'gourd', colours: [ [ 0.045, 0.018, 0.009 ], [ 0.19, 0.07, 0.02 ] ], rough: 0.5, high: 0.00002, fine: 0.0012, ragged: 0.25, pools: 0.35 };
const about = ( count: number, up: number, start = 0 ) => Array.from( { length: count }, ( _, k ) => start + k / count * 2 * Math.PI ).map( ( a ): { at: Vec; turn: Vec } => ( { at: [ 0.1 * Math.sin( a ), up, 0.1 * Math.cos( a ) ], turn: [ 0, a, 0 ] } ) );
const FLOWERS = [ ...outlined( vine( 0.092, 0.024, { high: 0.0001, wide: 0.0006 } ), 0.00034 ), ...outlined( peony( 0.0168, 0.0001, 2 ), 0.00034 ) ];

export const gourd: Item = {
	pieces: {
		gourd: { by: 'forming', wall: 0.0032, along: [ [ 0, 0, 0 ], [ 0.0005, 0.05, 0 ], [ 0, 0.1, 0 ], [ - 0.0035, 0.145, 0 ], [ - 0.003, HIGH, 0 ] ], of: {
			surface: 'gourd', edge: 0.001, wears: 0.05, fine: 0.0014, warped: { length: 0.07, high: 0.0016 }, face: { grain: { length: 0.02, high: 0.00008, fall: 0.6, least: 0.002 } }, torn: {}, marks: [], fresh: { colour: [ 0.5, 0.35, 0.16 ], share: 0 },
			skin: plainSkin( [ [ 0.34, 0.145, 0.04 ], [ 0.29, 0.115, 0.032 ], [ 0.4, 0.185, 0.055 ] ], { differ: 0.06, drift: [ 0.08, 0.2 ], mottle: [ [ 0.03, 0.16 ], [ 0.007, 0.08 ] ], grime: { colour: [ 0.08, 0.03, 0.012 ], most: 0.5, from: 0.1 }, coats: [ { colour: [ [ 0.2, 0.07, 0.02 ], [ 0.15, 0.05, 0.016 ] ], share: 0.22, cover: 0.45, length: 0.03, roughness: 0.2 } ], roughness: [ 0.2, 0.1 ] } ),
			form: { kind: 'turned', line: LINE.map( ( [ x, r ] ): Point => [ x - HIGH / 2, r ] ) },
		} },
		mouth: { by: 'forming', turn: [ 0, 0, UP ], at: [ - 0.003, HIGH, 0 ], of: { ...HANDLED_BRONZE, fine: 0.0006, form: { kind: 'turned', hollow: true, line: [ [ - 0.007, 0.0135 ], [ - 0.0072, 0.0152 ], [ - 0.004, 0.0142 ], [ 0.0055, 0.0126 ], [ 0.008, 0.0142 ], [ 0.0105, 0.014 ], [ 0.0112, 0.0122 ], [ 0.0095, 0.0096 ], [ 0.001, 0.0094 ], [ - 0.004, 0.0098 ] ] } } },
		stopper: { by: 'forming', moves: 'stopper', turn: [ 0, 0, UP ], at: [ - 0.003, HIGH, 0 ], of: { ...jade( 'leaf' ), form: { kind: 'turned', line: [ [ - 0.002, 0 ], [ - 0.002, 0.0084 ], [ 0.0105, 0.0094 ], ...sharp( [ 0.0114, 0.0128 ] ), [ 0.0145, 0.0135 ], [ 0.0175, 0.0098 ], [ 0.02, 0.0072 ], [ 0.0235, 0.0085 ], [ 0.0275, 0.0082 ], [ 0.0312, 0.0045 ], [ 0.0322, 0 ] ] } } },
		flowers: { by: 'tracing', of: BURNT, onto: [ 'gourd' ], strokes: FLOWERS, times: about( 4, 0.047 ) },
		clouds: { by: 'tracing', of: BURNT, onto: [ 'gourd' ], strokes: wisps( { wide: 0.03, high: 0.011, up: 0.0001, line: 0.00045 }, 1 ), times: about( 8, 0.16 ) },
		verse: { by: 'tracing', of: { ...BURNT, fine: 0.0006 }, onto: [ 'gourd' ], strokes: [ 0, 1, 2 ].flatMap( ( k ) => laid( brushed( 520 + k, { size: [ 0.0072, 0.0082 ], weight: 0.05, look: FLAT } ), { at: [ 0, 0.0088 * ( 1 - k ) ] } ) ), times: about( 8, 0.139, 0.39 ) },
		cord: { by: 'winding', of: silkCord( DYES.crimson, 0.0034 ), on: [ 'gourd' ], round: { from: [ 0, 0.09, 0 ], to: [ 0, 0.135, 0 ], up: [ 0, 0, 1 ], passes: [ { at: 0.0185, step: 0.0034, turns: 3 } ] } },
		...tassel( 'tassel', { dye: DYES.crimson, thick: 0.0022, wide: 0.0064, bead: jade( 'fat' ), cord: [ [ 0.006, 0.112, 0.0262 ], [ 0.011, 0.109, 0.031 ], [ 0.016, 0.098, 0.0385 ], [ 0.021, 0.082, 0.049 ], [ 0.025, 0.064, 0.0565 ] ], ends: [ [ 0.0285, 0.042, 0.0605 ], [ 0.0305, 0.02, 0.061 ], [ 0.0315, 0.002, 0.0608 ] ] } ),
	},
	moves: { stopper: { about: [ 0, 0, 0 ], way: [ 0, 1, 0 ], by: 0.05, slides: true } },
	grips: { waist: { from: [ - 0.001, 0.104, 0 ], to: [ - 0.001, 0.124, 0 ], palm: [ 0, 0, - 1 ], worn: 0.2 }, stopper: { from: [ - 0.003, HIGH + 0.018, 0 ], to: [ - 0.003, HIGH + 0.028, 0 ], palm: [ 0, - 1, 0 ], part: 'stopper' } },
	holds: { of: 'water', room: 0.0006 },
};
