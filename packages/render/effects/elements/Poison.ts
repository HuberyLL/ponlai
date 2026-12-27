// Poison: not made yet. Until it is, beads stand in for it (Beads.ts).
import { element } from '../Energy.ts';
import type { Fits } from '../trials.ts';
import { Beads, type Strung } from './Beads.ts';

export const poison = element<Strung>( 'poison', { many: 420, wide: 0.022, glass: 0.5, runs: 0.35 } );

/** What of it is other on the shapes it is tried on (trials.ts), where it has to be. */
export const poisonOn: Fits<typeof poison> = {};

export class Poison extends Beads {}
