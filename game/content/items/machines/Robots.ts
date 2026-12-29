// Robots, by the same making as the puppets ( makings/Machine.ts ): other stuffs, other covers, the same frames.
import { type HeldItem as Item, beast, man } from '../../../../packages/render/making.ts';
import { plainSkin } from '../../buildings/Making.ts';
import { ALLOY, COLOURS, RUBBER, about } from '../../buildings/Finishes.ts';
import type { Stuff } from '../makings/Kit.ts';
import { type Shell, machineOf } from '../makings/Machine.ts';
import { STUFFS } from '../cultivation/Stuffs.ts';

const cast = ( look: Pick<Stuff[ 'look' ], 'surface' | 'skin'> & Partial<Stuff[ 'look' ]>, more: Partial<Stuff[ 'look' ]> = {} ): Stuff => ( { look: { edge: 0.0007, wears: 0.05, fine: 0.001, face: { grain: { length: 0.02, high: 0.00001, fall: 0.8, least: 0.002 } }, torn: {}, marks: [], fresh: { colour: [ 0.3, 0.3, 0.3 ], share: 0 }, ...look, ...more }, up: 0.0006, line: 0.0006, ink: STUFFS.blackIron.ink } );
/** Cases sprayed one colour, half matt; what carries them, cast and anodised; the rubber it stands and holds with. */
const coat = ( c: Parameters<typeof about>[ 0 ], rough: number ) => cast( { surface: 'coilCoat', skin: plainSkin( about( c, 0.012 ), { differ: 0.01, drift: [ 0.3, 0.02 ], mottle: [], grime: { colour: [ 0.2, 0.18, 0.15 ], most: 0.3, from: 0.12 }, roughness: [ rough, 0.08 ] } ) } );
const SHELL = coat( [ 0.7, 0.7, 0.685 ], 0.36 ), FRAME = coat( [ 0.055, 0.057, 0.062 ], 0.46 ), SIGNAL = coat( COLOURS.orange, 0.38 ), METAL = cast( ALLOY ), GRIP = cast( RUBBER ), GLASS = cast( { surface: 'coilCoat', skin: plainSkin( [ [ 0.006, 0.007, 0.009 ] ], { differ: 0, mottle: [], roughness: [ 0.06, 0.02 ] } ) } );

const rod = ( from: number, to: number, off = - 0.4 ): Shell => ( { stuff: FRAME, from, to, off, ends: 0.006 } ), shell = ( from: number, to: number, more: Partial<Shell> = {} ): Shell => ( { stuff: SHELL, from, to, wall: 0.004, square: 2.5, off: 0.04, ...more } );
export const ROBOTS = {
	/** one of a man's size: white cases over a dark frame, a drum of a motor in every joint */
	robot: machineOf( {
		frame: man( { high: 1.74, legs: 1.05, wide: 1.06, armGirth: 1.12, legGirth: 1.08, neck: 1.1, head: 0.96 } ), coarse: 1.6, weighs: 'plastic',
		covers: {
			hips: [ { stuff: FRAME, from: - 0.3, to: 0.55, square: 3, off: - 0.12, ends: 0.012 }, shell( - 0.18, 0.62, { round: [ 0, 0.4 ], square: 3 } ), shell( - 0.18, 0.62, { round: [ 0.5, 0.42 ], square: 3 } ) ], spine: [ rod( - 0.6, 1.2 ), { stuff: GRIP, from: - 0.35, to: 0.95, off: - 0.2, plates: 9, lap: - 0.2, ends: 0.006 } ],
			chest: [ { stuff: FRAME, from: - 0.5, to: 0.98, square: 2.8, off: - 0.08, ends: 0.015 }, { stuff: SHELL, from: - 0.42, to: 0.92, square: 2.8, off: 0.03, round: [ 0, 0.56 ], wall: 0.006, lines: [ [ 0.3, 0.0016, 0.004 ] ] }, { stuff: SHELL, from: - 0.3, to: 0.92, square: 2.8, off: 0.06, round: [ 0.5, 0.36 ], wall: 0.006, lines: [ [ 0.22, 0.0016, 0.004 ], [ 0.62, 0.0016, 0.004 ] ] } ],
			neck: [ { stuff: GRIP, from: - 0.1, to: 0.95, off: - 0.15, plates: 5, lap: - 0.25, ends: 0.003 } ], shoulder: null, skirt: null, pad: [ shell( 0.02, 0.4, { capped: 0.72, round: [ 0.25, 0.7 ], off: 0.22, square: 2.2 } ) ],
			upperArm: [ rod( 0, 1 ), shell( 0.28, 0.84, { round: [ 0.2, 0.78 ] } ) ], lowerArm: [ rod( 0, 1 ), shell( 0.16, 0.9, { round: [ 0.25, 0.84 ], lines: [ [ 0.82, 0.0014, 0.003 ] ] } ), { stuff: SIGNAL, from: 0.84, to: 0.88, off: 0.055, wall: 0.004, square: 2.5 } ],
			hand: [ { stuff: FRAME, from: 0.06, to: 0.98, square: 3, off: - 0.1 }, shell( 0.12, 0.92, { round: [ 0, 0.44 ], square: 3 } ) ], finger: [ { stuff: FRAME, from: 0.1, to: 0.95, square: 3, off: - 0.08, ends: 0.002 }, { stuff: GRIP, from: 0.18, to: 0.92, square: 3, off: 0.04, round: [ 0.5, 0.5 ], wall: 0.0016 } ],
			upperLeg: [ rod( 0, 1 ), shell( 0.14, 0.86, { round: [ 0, 0.62 ], lines: [ [ 0.12, 0.0016, 0.004 ] ] } ), shell( 0.2, 0.8, { round: [ 0.5, 0.3 ] } ) ], lowerLeg: [ rod( 0, 1 ), shell( 0.14, 0.92, { round: [ 0, 0.56 ] } ), shell( 0.16, 0.7, { round: [ 0.5, 0.34 ] } ), { stuff: SIGNAL, from: 0.86, to: 0.885, off: 0.055, wall: 0.004, square: 2.5, round: [ 0, 0.56 ] } ],
			foot: [ { stuff: GRIP, from: - 0.36, to: 1, square: 4, off: 0.02}, shell( - 0.2, 0.96, { round: [ 0, 0.5 ], square: 3.2, off: 0.07 } ) ], toes: [ { stuff: GRIP, from: 0.02, to: 1, square: 3.4 } ],
		},
		joints: {
			trunk: null, neck: null, head: { as: 'ball', r: 0.9, stuff: METAL }, plate: null, upperArm: { as: 'ball', r: 1.12, stuff: FRAME }, upperLeg: { as: 'hinge', r: 0.92, half: 1.0, cheeks: { r: 1, thick: 0.008, bolts: 8 }, stuff: FRAME, pins: METAL }, limb: { as: 'hinge', r: 1.02, half: 1.12, cheeks: { r: 0.96, thick: 0.006, bolts: 8, ringed: true }, stuff: FRAME, pins: METAL },
			hand: { as: 'ball', r: 0.85, stuff: METAL }, finger: { as: 'hinge', r: 0.86, half: 0.9, stuff: METAL }, foot: { as: 'hinge', r: 0.95, half: 1.15, cheeks: { r: 0.95, thick: 0.005, bolts: 6 }, stuff: FRAME, pins: METAL }, toes: null,
		},
		head: { of: { as: 'visor' }, skull: FRAME, face: SHELL, trim: METAL, glass: GLASS },
		pistons: [ 'left', 'right' ].map( ( s ) => ( { from: [ `${ s }UpperLeg`, 0.42, 0.5, 0.55 ], to: [ `${ s }LowerLeg`, 0.3, 0.5, 0.85 ], r: 0.0095, tube: FRAME, rod: METAL } as const ) ),
	} ),
	/** one on four legs that carries loads: a long box between its hips */
	robotDog: machineOf( {
		frame: beast( { high: 0.72, long: 1.02, neck: 0.34, necks: 1, legs: 1.08, girth: 1.12, legGirth: 1.12, head: 0.62, paws: 0.8, tail: 0.1, tails: 1, proud: 0.02 } ), coarse: 1.5, weighs: 'plastic',
		covers: {
			hips: [ { stuff: SIGNAL, from: - 0.4, to: 0.7, square: 5, ends: 0.016 } ], spine: [ { stuff: FRAME, from: - 0.3, to: 1.3, square: 5, off: - 0.06, ends: 0.01 }, { stuff: SIGNAL, from: - 0.12, to: 1.12, square: 5, off: 0.0, round: [ 0, 0.44 ], wall: 0.006, lines: [ [ 0.33, 0.0015, 0.004 ], [ 0.66, 0.0015, 0.004 ] ] } ], chest: [ { stuff: SIGNAL, from: 0.2, to: 1.1, square: 5, ends: 0.016 } ],
			neck: [ rod( 0, 1, - 0.2 ) ], head: null, jaw: null, tail: null, plate: [ { stuff: SIGNAL, from: - 0.1, to: 0.96, square: 4, off: - 0.05, ends: 0.01 } ], limb: [ rod( 0, 1, - 0.36 ), { stuff: SIGNAL, from: 0.14, to: 0.9, square: 3, off: 0.05, round: [ 0.25, 0.6 ], wall: 0.004 } ], foreLower: [ rod( 0, 1, - 0.1 ) ], hindLower: [ rod( 0, 1, - 0.1 ) ], foot: [ rod( 0, 1, - 0.05 ) ], toes: [ { stuff: GRIP, from: - 0.3, to: 0.6, ends: 0.012, off: 0.1 } ],
		},
		joints: { trunk: null, neck: null, head: null, jaw: null, tail: null, plate: null, hindUpper: { as: 'hinge', r: 0.98, half: 1.12, cheeks: { r: 0.94, thick: 0.007, bolts: 8, ringed: true }, stuff: FRAME, pins: METAL }, limb: { as: 'hinge', r: 1.05, half: 0.98, cheeks: { r: 0.94, thick: 0.006, bolts: 8, ringed: true }, stuff: FRAME, pins: METAL }, foot: { as: 'hinge', r: 1.1, half: 1.1, stuff: FRAME, pins: METAL }, toes: null },
		head: { of: { as: 'eyes' }, skull: FRAME, trim: METAL, glass: GLASS },
	} ),
} satisfies Record<string, Item>;
