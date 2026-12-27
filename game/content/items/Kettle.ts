// A kettle beaten out of copper, for two litres and a half: its body in one with a collar, a spout soldered on, a domed
// lid that sits in the collar by its skirt, and a flat bail of brass that turns on two ears riveted to its shoulder. It has
// hung over a fire for years.
import type { Carved, Colour, HeldItem as Item, Limb, MadeVec as Vec, Point } from '../../../packages/render/making.ts';
import { BRASS, TONES, bright, plainSkin, sharp } from '../buildings/Making.ts';

const UP = Math.PI / 2, TOP = 0.158, PIN = 0.153, EAR = 0.0735;
/** Its wall, a millimetre and a half: how high and how far from the middle, up outside and down inside. */
const WALL: Point[] = [ [ 0, 0 ], [ 0.0006, 0.05 ], [ 0.0014, 0.081 ], [ 0.0065, 0.0888 ], [ 0.02, 0.0922 ], [ 0.07, 0.0915 ], [ 0.116, 0.0897 ], [ 0.129, 0.0865 ], [ 0.1365, 0.0785 ], [ 0.1425, 0.065 ], [ 0.146, 0.0572 ], [ 0.151, 0.0558 ], ...sharp( [ TOP, 0.0558 ] ), ...sharp( [ TOP, 0.0541 ] ), [ 0.1495, 0.0541 ], [ 0.144, 0.0563 ], [ 0.141, 0.0645 ], [ 0.135, 0.0775 ], [ 0.128, 0.085 ], [ 0.1155, 0.088 ], [ 0.07, 0.0899 ], [ 0.02, 0.0906 ], [ 0.0075, 0.0874 ], [ 0.003, 0.0805 ], [ 0.0022, 0.05 ], [ 0.0018, 0 ] ];
const LID: Point[] = [ [ 0.0443, 0 ], [ 0.0438, 0.0115 ], [ 0.0392, 0.0274 ], [ 0.0297, 0.0405 ], [ 0.018, 0.0492 ], [ 0.0115, 0.0515 ], [ 0.007, 0.0518 ], ...sharp( [ 0, 0.0518 ] ), ...sharp( [ 0, 0.0533 ] ), ...sharp( [ 0.0065, 0.0533 ] ), ...sharp( [ 0.0065, 0.0588 ] ), [ 0.0084, 0.0586 ], [ 0.0103, 0.0566 ], [ 0.0128, 0.0535 ], [ 0.019, 0.0508 ], [ 0.031, 0.0416 ], [ 0.0405, 0.0284 ], [ 0.0452, 0.012 ], [ 0.0458, 0 ] ];
const SPOUT: Limb[ 'line' ] = [ [ 0.08, 0.052, 0, 0.0275 ], [ 0.102, 0.062, 0, 0.0225 ], [ 0.1185, 0.081, 0, 0.0165 ], [ 0.1265, 0.103, 0, 0.0132 ], [ 0.135, 0.1235, 0, 0.0114 ], [ 0.149, 0.137, 0, 0.0103 ], [ 0.166, 0.142, 0, 0.0098 ] ];
const BORE: Limb[ 'line' ] = [ [ 0.062, 0.044, 0, 0.0245 ], ...SPOUT.map( ( [ x, y, z, r ] ) => [ x, y, z, r - 0.0015 ] as const ), [ 0.187, 0.1445, 0, 0.0094 ] ];

const brown: readonly [ Colour, Colour ] = [ [ 0.17, 0.075, 0.038 ], [ 0.1, 0.045, 0.026 ] ];
const COPPER: Omit<Carved, 'form'> = {
	...bright( [ ...TONES.copper ], { gone: 0.02, flake: 0.004, length: 0.05, rough: 0.3, rubbed: - 0.3, under: plainSkin( [ [ 0.1, 0.05, 0.03 ], [ 0.07, 0.036, 0.025 ] ], { roughness: [ 0.6, 0.3 ] } ), stains: [ { colour: brown, share: 0.5, cover: 0.72, length: 0.055, roughness: 0.38 }, { colour: [ [ 0.34, 0.2, 0.09 ], [ 0.27, 0.135, 0.06 ] ], share: 0.3, cover: 0.55, length: 0.022, roughness: 0.42 }, { colour: [ [ 0.06, 0.032, 0.022 ], [ 0.045, 0.027, 0.02 ] ], share: 0.05, cover: 0.7, length: 0.006, roughness: 0.6 } ] } ), surface: 'copper',
	face: { grain: { length: 0.014, high: 0.00005, fall: 0.7, least: 0.002 } }, torn: {}, marks: [], fresh: { colour: [ 0.3, 0.14, 0.08 ], share: 0 }, edge: 0.0004, wears: 0.02, warped: { length: 0.05, high: 0.0009 }, fine: 0.0008,
};
const SMALL: Omit<Carved, 'form'> = { ...COPPER, ...BRASS, warped: { length: 0.03, high: 0.0004 }, fine: 0.0006 };
/** the flat strip of the bail, one half of it: where its middle line runs, and how thick it is there */
const HALF = ( [ [ EAR + 0.0036, PIN - 0.0035, 0.002 ], [ EAR + 0.0037, PIN + 0.01, 0.0019 ], [ EAR + 0.0085, PIN + 0.034, 0.0018 ], [ EAR + 0.0125, PIN + 0.057, 0.0018 ], [ EAR + 0.0065, PIN + 0.077, 0.0018 ], [ 0.067, PIN + 0.094, 0.0018 ], [ 0.049, PIN + 0.1075, 0.0018 ], [ 0.025, PIN + 0.1145, 0.0019 ] ] as const ).map( ( [ x, y, r ] ) => [ x, y, 0, r ] as const );
const BAIL: Limb[ 'line' ] = [ ...HALF, ...[ ...HALF ].reverse().map( ( [ x, y, z, r ] ) => [ - x, y, z, r ] as const ) ];

export const kettle: Item = {
	pieces: {
		body: { by: 'forming', of: { ...COPPER, form: { kind: 'joined', soft: 0.0035, of: [ { form: { kind: 'turned', line: WALL, hollow: true }, turn: [ 0, 0, UP ] }, { form: { kind: 'limb', line: SPOUT } }, { form: { kind: 'limb', line: BORE }, less: true, soft: 0.0004 } ] } } },
		lid: { by: 'forming', moves: 'lid', of: { ...COPPER, form: { kind: 'turned', line: LID, hollow: true } }, at: [ 0, TOP - 0.0065, 0 ], turn: [ 0, 0, UP ] },
		knob: { by: 'forming', moves: 'lid', of: { ...SMALL, form: { kind: 'limb', flat: 1.7, line: [ [ - 0.0185, - 0.0015, 0, 0.0034 ], [ - 0.0185, 0.0035, 0, 0.0023 ], [ - 0.018, 0.0125, 0, 0.002 ], [ - 0.0125, 0.0195, 0, 0.002 ], [ 0, 0.0212, 0, 0.0021 ], [ 0.0125, 0.0195, 0, 0.002 ], [ 0.018, 0.0125, 0, 0.002 ], [ 0.0185, 0.0035, 0, 0.0023 ], [ 0.0185, - 0.0015, 0, 0.0034 ] ] } }, at: [ 0, TOP + 0.0355, 0 ] },
		// (a foot that follows the shoulder with two rivets through it, and the plate that stands on it)
		ears: { by: 'forming', of: { ...SMALL, form: { kind: 'joined', soft: 0.0014, of: [
			{ form: { kind: 'box', size: [ 0.019, 0.0024, 0.032 ] }, at: [ 0.002, - 0.0128, 0 ], turn: [ 0, 0, - 0.46 ] }, ...[ 1, - 1 ].map( ( z ) => ( { form: { kind: 'ball' as const, size: [ 0.0072, 0.0044, 0.0072 ] as Vec }, at: [ 0.0066, - 0.0135, z * 0.0098 ] as Vec, turn: [ 0, 0, - 0.46 ] as Vec, soft: 0.0003 } ) ),
			{ form: { kind: 'sawn', line: [ [ - 0.0125, - 0.014 ], [ 0.0125, - 0.014 ], [ 0.0095, - 0.004 ], [ 0.0082, 0.003 ], [ 0.005, 0.0078 ], [ 0, 0.0094 ], [ - 0.005, 0.0078 ], [ - 0.0082, 0.003 ], [ - 0.0095, - 0.004 ] ], thick: 0.0024 }, turn: [ 0, UP, 0 ] },
		] } }, times: [ { at: [ EAR, PIN, 0 ] }, { at: [ - EAR, PIN, 0 ], turn: [ 0, Math.PI, 0 ] } ] },
		pins: { by: 'forming', of: { ...SMALL, form: { kind: 'turned', line: [ [ - 0.0042, 0 ], [ - 0.004, 0.0024 ], [ - 0.0026, 0.0038 ], ...sharp( [ - 0.0012, 0.0038 ] ), ...sharp( [ - 0.0012, 0.0022 ] ), ...sharp( [ 0.0054, 0.0022 ] ), ...sharp( [ 0.0054, 0.0044 ] ), [ 0.0068, 0.0042 ], [ 0.0082, 0.0026 ], [ 0.0085, 0 ] ] } }, times: [ { at: [ EAR, PIN, 0 ] }, { at: [ - EAR, PIN, 0 ], turn: [ 0, Math.PI, 0 ] } ] },
		bail: { by: 'forming', moves: 'bail', of: { ...SMALL, form: { kind: 'limb', flat: 3.2, line: BAIL } } },
	},
	moves: { lid: { about: [ 0, 0, 0 ], way: [ 0, 1, 0 ], by: 0.1, slides: true }, bail: { about: [ 0, PIN, 0 ], way: [ 1, 0, 0 ], by: 1.32 } },
	grips: { bail: { from: [ - 0.026, PIN + 0.1152, 0 ], to: [ 0.026, PIN + 0.1152, 0 ], palm: [ 0, - 1, 0 ], worn: 0.3, part: 'bail' }, lid: { from: [ - 0.008, TOP + 0.0565, 0 ], to: [ 0.008, TOP + 0.0565, 0 ], palm: [ 0, - 1, 0 ], part: 'knob' } },
	uses: [ { as: 'sooted', from: [ 0, - 0.02, 0 ], reach: 0.075, fades: 0.06, much: 0.8 } ],
	holds: { of: 'water', room: 0.0025 },
};
