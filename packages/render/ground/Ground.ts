// A kind of stone or ground is these numbers and nothing else: the body it weathers back to, the rock's
// cracks, losses, wear and relief, its skin and finest grain, and what grows on it.
import type { BodyNumbers } from './Body.ts';
import type { GrainNumbers } from './Grain.ts';
import type { RockNumbers } from './Rock.ts';
import type { ShellNumbers } from './Shell.ts';
import type { SkinNumbers } from './Skin.ts';
import type { WeedNumbers } from './Weed.ts';

export interface GroundNumbers {
	name: string;
	body: BodyNumbers;
	/** the piece shown: low and high along x, y and z, metres */
	box: readonly [ number, number, number, number, number, number ];
	rock: RockNumbers;
	skin: SkinNumbers;
	grain: GrainNumbers;
	weed?: WeedNumbers;
	shells?: readonly ShellNumbers[];
}
