// A stone axe: a blade of green stone, pecked and ground, through a hole in its haft, and bound there. The hole weakens
// the wood just where the blow goes, so cord is wound above and below it, and crosswise over the head.
import type { ToolBlade as Blade, Form, HeldItem as Item } from '../../../packages/render/making.ts';
import { GROUND_STONE, cord, joined } from './Looks.ts';

/** 15 cm long, its butt narrower than its edge; `more`: the hole is so much thicker than the stone. */
const stone = ( more = 0 ): Blade => ( {
	kind: 'blade', line: [ [ - 0.056, - 0.012 ], [ - 0.058, 0.004 ], [ - 0.05, 0.016 ], [ - 0.01, 0.0225 ], [ 0.045, 0.0275 ], [ 0.08, 0.0315 ], [ 0.09, 0.0225 ], [ 0.0955, 0 ], [ 0.091, - 0.0215 ], [ 0.082, - 0.0305 ], [ 0.045, - 0.0275 ], [ - 0.01, - 0.0225 ], [ - 0.048, - 0.018 ] ],
	thick: 0.033 + more, edge: { line: [ [ 0.08, 0.0315 ], [ 0.09, 0.0225 ], [ 0.0955, 0 ], [ 0.091, - 0.0215 ], [ 0.082, - 0.0305 ] ], wide: 0.062, as: 'round', keen: 0.0009 }, round: 0.02,
} );
/** where along the haft the stone goes through */
const HEAD = 0.232, THROUGH = { at: [ HEAD, 0, 0 ], turn: [ 0, 0, - Math.PI / 2 ] } as const;
const HAFT: Form = { kind: 'joined', of: [
	{ form: { kind: 'limb', line: [ [ - 0.335, - 0.003, 0, 0.0165 ], [ - 0.31, - 0.002, 0, 0.0185 ], [ - 0.24, 0.001, 0, 0.016 ], [ - 0.08, 0.003, 0.001, 0.0148 ], [ 0.08, 0.001, 0, 0.0158 ], [ 0.155, 0, 0, 0.02 ], [ 0.205, 0, 0, 0.0265 ], [ 0.25, 0, 0, 0.0275 ], [ 0.29, 0.001, 0, 0.0235 ], [ 0.312, 0.001, 0, 0.019 ] ], flat: 0.92 } },
	{ form: stone( 0.0012 ), at: [ ...THROUGH.at ], turn: [ ...THROUGH.turn ], less: true },
] };
const CORD = cord( 0.0036, { age: 0.35, frayed: 0, fuzz: { per: 500, length: [ 0.0012, 0.0036 ], thick: 0.00005 } } );

export const axe: Item = {
	pieces: {
		haft: { by: 'joinery', old: 0.3, of: joined( 'oak', { form: HAFT, size: [ 0.65, 0.055, 0.05 ], broad: { kind: 'hewn', long: 0.03, wide: 0.014, deep: 0.00035, torn: 0.1 }, narrow: { kind: 'hewn', long: 0.03, wide: 0.014, deep: 0.00035, torn: 0.1 }, edge: [ 0.001, 0.003 ] } ) },
		stone: { by: 'forming', at: [ ...THROUGH.at ], turn: [ ...THROUGH.turn ], of: { ...GROUND_STONE, form: stone(), ground: { wide: 0.052, fades: 0.007, ragged: 0.006 }, flakes: { count: 16, long: [ 0.006, 0.026 ], wide: [ 0.5, 0.9 ], deep: [ 0.05, 0.09 ] } } },
		binding: { by: 'winding', of: CORD, on: [ 'haft', 'stone' ], round: { from: [ 0.1, 0, 0 ], to: [ 0.34, 0, 0 ], up: [ 0, 1, 0 ], passes: [ { at: 0.052, step: 0.0037, turns: 7 }, { at: 0.1285, step: 0.0036, turns: 3, lean: 0.0455 }, { at: 0.1355, step: - 0.0036, turns: 3.5, lean: - 0.0455 }, { at: 0.184, step: 0.0037, turns: 4 } ], tucked: 0.012 } },
	},
	// (one hand near the end, where it swells so that it does not slip out, the other further up)
	grips: { hand: { from: [ - 0.3, 0, 0 ], to: [ - 0.2, 0, 0 ], palm: [ 0, 0, 1 ], worn: 0.7 }, other: { from: [ - 0.05, 0.002, 0 ], to: [ 0.05, 0.002, 0 ], palm: [ 0, 0, - 1 ], worn: 0.35 } },
	uses: [ { as: 'knocked', size: 0.012, colour: [ 0.3, 0.3, 0.27 ], much: 0.25 } ],
	down: [ 0, 0, - 1 ],
};
