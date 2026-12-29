// What flowers are made of: soft petals, stamens with their pollen, and what stands round a middle.
import type { Blade, Rind, Ring, Sheet, Turned } from '../../../packages/render/plants.ts';
import { stalk } from './Stalk.ts';

/** a soft petal: colours by age, and what its outline is */
export const petal = ( ages: Sheet[ 'ages' ], through: Sheet[ 'through' ], outline: Blade[ 'outline' ], aspect: number, own: Partial<Sheet> = {} ): Sheet => ( {
	kind: 'sheet', ages, through, share: 0.46, gloss: 0.5, shine: 0.3, matt: 0.62, pale: 1.08, paint: { veins: 'fan', outline, aspect, pairs: 9, spots: 1, size: 256 }, relief: 0.0002, mottle: 0.12, vein: [ 0.72, 0.6, 0.6 ], ...own,
} );
export const POLLEN: Rind = { kind: 'rind', ages: [ [ 0.6, 0.42, 0.06 ], [ 0.56, 0.36, 0.045 ], [ 0.48, 0.28, 0.035 ], [ 0.34, 0.18, 0.03 ], [ 0.2, 0.1, 0.03 ], [ 0.09, 0.05, 0.025 ] ], gloss: 0.8, shine: 0.15, paint: { fibres: 8, long: 2, rough: 0.4, pits: 0.8, size: 128 }, relief: 0.0002, mottle: 0.1 };
export const ANTHER: Turned = { kind: 'turned', surface: 'pollen', length: 0.0042, radius: 0.0011, section: [ [ 0, 0.5 ], [ 0.2, 1 ], [ 0.8, 0.95 ], [ 1, 0 ] ], rows: 1, sides: 5, vary: 0.3 };
/** stamens round a middle: so many, so long, leaning so far */
export const stamens = ( count: Ring[ 'count' ], length: number, rise: Ring[ 'rise' ], surface: string ): Ring => ( { kind: 'ring', count, member: stalk( { length, radius: [ 0.0005, 0.00035 ], surface, sides: 3, steps: 6, bend: { arc: 0.4, wander: 0.14 }, terminal: ANTHER, vary: 0.2 } ), rise, radius: [ 0.0006, 0.0026 ], size: [ 1.05, 0.85 ], age: [ 0.1, 0.4 ], vary: 0.2 } );
