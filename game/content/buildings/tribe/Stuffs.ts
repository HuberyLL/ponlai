// What the first builders had at hand, as numbers: wood as it grew, rods, bark, rope and rattan, and what they
// carried up from the shore. Nothing here has been sawn, cast or pulled straight.
//
// Lengths are metres, colours linear reflectances measured against photographs of real houses.
import type { Cane, LaidRope, Lashing, Log } from '../../../../packages/render/building.ts';
import { TRIBE } from '../Tribe.ts';
import { EUROPE_ROUGH } from '../europe/Rough.ts';
import { EUROPE_ROOFS } from '../europe/Roofs.ts';
import type { Wood } from './Sticks.ts';
import type { TieKit } from './Ties.ts';

// ---- wood
/** A stem with its bark off, crooked as it grew; every other thickness is made from it. */
const STEM: Log = { ...EUROPE_ROUGH.trunk, crooked: 0.045, skin: { share: 0.3, wide: 0.04, long: 0.5, thick: 0.0022 }, fine: [ 0.0022, 0.006 ] };
const BARKED: Log = { ...STEM, skin: { share: 0.85, wide: 0.09, long: 1.1, thick: 0.004 }, age: 0.8 };
const POLE: Log = { ...EUROPE_ROUGH.pole, fine: [ 0.0022, 0.007 ] };
/** A green rod, no thicker than a wrist, bent as one likes. */
const ROD: Cane = { ...EUROPE_ROOFS.straw.hazel };
export const STEMS: Wood = { stem: STEM, rod: ROD }, BARKED_STEMS: Wood = { stem: BARKED, rod: ROD }, POLES: Wood = { stem: POLE, rod: ROD };

// ---- ties
const twisted = ( thick: number, age = TRIBE.rope.age ): LaidRope => ( { ...TRIBE.rope, thick, strands: 2, pitch: 4.2, fine: Math.max( 0.006, 0.75 * thick ), whole: 4, age } );
const lashing = ( thick: number, turns: number, round: number, ends = 0.09 ): Lashing => ( { rope: twisted( thick ), turns, round, ends, spread: 1.6 * thick } );
/** Bast rope: for trunks four turns each way, for poles three, for laths one and a half. */
export const TIES: TieKit = { ropes: [ { from: 0.065, of: lashing( 0.016, 4, 2 ) }, { from: 0.028, of: lashing( 0.011, 3, 1 ) }, { from: 0.007, of: lashing( 0.006, 2, 0, 0.03 ) } ] };
