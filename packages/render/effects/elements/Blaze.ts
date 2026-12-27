// Blaze: not made yet. Until it is, beads stand in for it (Beads.ts).
import { element } from '../Energy.ts';
import { Beads, type Strung } from './Beads.ts';

export const blaze = element<Strung>( 'blaze', { many: 420, wide: 0.022, glass: 0.5, runs: 0.35 } );

export class Blaze extends Beads {}
