// What herbs are made of: leaves and stems by their colours, a leaf like a hand, a bunch at a joint, berries.
import type { Blade, PlantNumbers, Rind, Ring, Sheet, Shoot, Turned } from '../../../packages/render/plants.ts';
import { ROUND_LEAF } from './Ground.ts';
import { stalk } from './Stalk.ts';

/** a herb's leaf: colours by age, what its outline is, and what else is its own */
export const herb = ( ages: Sheet[ 'ages' ], outline: Blade[ 'outline' ], aspect: number, paint: Partial<Sheet[ 'paint' ]> = {}, own: Partial<Sheet> = {} ): Sheet => {

	const { paint: usual, ...sheet } = ROUND_LEAF.surfaces.herb as Sheet;
	return { ...sheet, ages, paint: { ...usual, outline, aspect, size: 1024, ...paint }, ...own };

};
/** a herb's stem: its colours by age */
export const stem = ( ages: Rind[ 'ages' ], own: Partial<Rind> = {} ): Rind => ( { ...ROUND_LEAF.surfaces.stalk as Rind, ages, ...own } );
/** a leaf like a hand: a stalk, and at its end leaflets in pairs, the hindmost the smallest, with one in front */
export const hand = ( leaflet: Blade, petiole: number, pairs: number, own: Partial<Shoot> = {} ): Shoot => ( {
	kind: 'shoot', length: petiole, radius: [ petiole * 0.019, petiole * 0.014 ], surface: 'stalk', sides: 7, steps: 12, bend: { arc: 0.35, wander: 0.08 }, bare: 0.965, rank: 'pairs', count: pairs, crowd: 1,
	outline: { widest: 0.95, base: 0.7, tip: 0.3, foot: 0.42, end: 0.95 }, angle: [ 1.85, 0.82 ], member: leaflet, terminal: true, vary: 0.1, ...own,
} );
/** one of something, straight on from what bears it */
export const one = ( member: Ring[ 'member' ], own: Partial<Ring> = {} ): Ring => ( { kind: 'ring', count: [ 1, 1 ], member, rise: [ 1.5, 1.5 ], radius: [ 0, 0 ], size: [ 1, 1 ], age: [ 0.4, 0.4 ], vary: 0.1, ...own } );
/** what stands together at one place along a line, a joint's whorl or a bunch: on a stub that goes under in the line */
export const bunch = ( rings: Ring[], surface = 'stalk' ): Shoot => stalk( { length: 0.0015, radius: [ 0.0007, 0.0007 ], surface, sides: 4, steps: 1, vary: 0.05, terminal: { kind: 'cluster', rings } } );
/** a herb that comes up in so many stems */
export const clump = ( name: string, rings: Ring[], surfaces: PlantNumbers[ 'surfaces' ], own: { crowns?: [ number, number ]; spread?: number; vary?: number; perched?: boolean } = {} ): PlantNumbers => ( { name, habit: 'clump', crowns: [ 1, 1 ], spread: 0, vary: 0.12, ...own, rings, surfaces } );

export const GREEN: Sheet[ 'ages' ] = [ [ 0.2, 0.3, 0.06 ], [ 0.105, 0.18, 0.04 ], [ 0.05, 0.105, 0.028 ], [ 0.16, 0.155, 0.04 ], [ 0.24, 0.14, 0.045 ], [ 0.1, 0.06, 0.032 ] ];
export const GREEN_STEM: Rind[ 'ages' ] = [ [ 0.2, 0.27, 0.075 ], [ 0.16, 0.22, 0.06 ], [ 0.14, 0.17, 0.055 ], [ 0.17, 0.13, 0.055 ], [ 0.13, 0.085, 0.045 ], [ 0.065, 0.045, 0.03 ] ];
/** a berry's skin, full of juice: colours by age */
export const berry = ( ages: Rind[ 'ages' ], tint: [ number, number, number ], own: Partial<Rind> = {} ): Rind => ( {
	kind: 'rind', ages, gloss: 0.2, shine: 0.6, paint: { fibres: 10, long: 2, rough: 0.15, pits: 0.3, size: 128 }, relief: 0.00006, mottle: 0.2, flesh: { share: 0.5, deep: 0.003, tint }, ...own,
} );
export const BERRY: Turned = { kind: 'turned', surface: 'berry', length: 0.0085, radius: 0.0046, section: [ [ 0, 0.2 ], [ 0.06, 0.6 ], [ 0.3, 0.98 ], [ 0.65, 0.96 ], [ 0.92, 0.55 ], [ 1, 0.12 ], [ 0.97, 0 ] ], rows: 2, sides: 16, vary: 0.16 };
