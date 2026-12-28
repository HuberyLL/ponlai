// Light by itself in the air: what shuts a gate, stands over a garden or holds up a floor where those who cultivate live.
import type { PartMaterial } from '../../../packages/render/making.ts';
import type { Materials } from './Weather.ts';

type Lit = Extract<PartMaterial, { kind: 'light' }>;
const lit = ( as: Lit[ 'as' ], glows: number, every: number, share: number, runs: number, hides: number ): Lit => ( { kind: 'light', as, glows, threads: { every, share, runs }, hides } );

export const LIGHTS = {
	/** what falls in a doorway like water down a wall; the same, thin, before something one is to see */
	lightFall: lit( 'fall', 1.15, 0.05, 0.62, 0.9, 0.55 ),
	thinFall: lit( 'fall', 0.8, 0.09, 0.8, 0.5, 0.2 ),
	/** the skin of a shell over a place */
	lightVeil: lit( 'veil', 0.75, 1.6, 0.72, 0.25, 0.28 ),
	/** a line of light in the air */
	lightCord: lit( 'cord', 5, 0.4, 0.3, 1.4, 0.5 ),
} as const satisfies Materials;
