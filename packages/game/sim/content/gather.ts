import { register } from '../registry.ts';
import { SECONDS_PER_GAME_DAY } from '../types.ts';

// Gathering by hand: loose stones from an outcrop's pieces, and dry branches from the shrubs.
//
// Two ways of taking from the land's resources (registry.ts YieldDef; how taking works:
// resources.ts), both `gather` at the resource, both the islanders' own (taken unmarked: they harm
// nothing that stays), and the two items they give:
//
// - stone: STONE_WEIGHT, a stone about 22 cm across (some 3.8 litres of rock at 2.65 t/m3), a
//   hearth's or a wall's stone lifted with two hands. From an outcrop's `left`, its pieces only
//   (parts of at most one unit: `most` 1): its blocks stay, for a tool later. A piece gives
//   STONES_PER_PIECE: the island lays pieces 0.25 to 0.5 m across and 0.4 to 0.75 of that thick
//   (world/Outcrops.ts), so a piece of the mean size is about 0.011 m3, some 28 kg of rock, taken as
//   three such stones. Prying them loose takes PIECE_WORK of strength work. A piece weathers out of
//   the outcrop again in PIECE_REGROW, one piece at a time.
// - branch: BRANCH_WEIGHT, a dry fallen branch about 1.5 m long and 4 cm thick (1.9 litres of dry
//   wood at about 500 kg/m3). From what a shrub `bears`: at most BRANCHES_PER_SHRUB of dead wood in
//   and under it, as a shrub of a metre or two drops and holds half a dozen dead sticks, each picked
//   out in BRANCH_WORK of fine (dexterity) work, and one more falls every BRANCH_REGROW, so a shrub
//   picked bare is whole again in six days. It burns (supply.ts), giving BRANCH_FUEL of fuel: the
//   unit of fuel is what a kilogram of dry wood gives.
//
// The loads: an ordinary adult at their peak carries 30 kg (abilities.ts LOAD_AT_PEAK): three
// stones, a piece's worth, or thirty branches, more than a chest's twenty (chest.ts). A weaker
// islander takes two of a piece's stones and leaves the third lying by the outcrop (resources.ts);
// a trip for stones is a piece, a trip for a chest's branches four shrubs. A stone is heavy and a
// branch light (work.ts HEAVY): stones stay in piles by the outcrop, branches go to a chest.

/** a stone's weight (kg) */
export const STONE_WEIGHT = 10;
/** the stones a piece of an outcrop gives */
export const STONES_PER_PIECE = 3;
/** the work of taking a piece's stones (game seconds of an ordinary adult's) */
export const PIECE_WORK = 5 * 60;
/** the game seconds a piece takes to come back */
export const PIECE_REGROW = 3 * SECONDS_PER_GAME_DAY;
/** a dry branch's weight (kg) */
export const BRANCH_WEIGHT = 1;
/** the fuel a dry branch gives when burnt (supply.ts) */
export const BRANCH_FUEL = 1;
/** the dry branches a whole shrub bears */
export const BRANCHES_PER_SHRUB = 6;
/** the work of picking out a branch (game seconds of an ordinary adult's) */
export const BRANCH_WORK = 60;
/** the game seconds a shrub takes to bear another branch */
export const BRANCH_REGROW = SECONDS_PER_GAME_DAY;

register( {
	items: [
		{ id: 'stone', weight: STONE_WEIGHT, uses: {} },
		{ id: 'branch', weight: BRANCH_WEIGHT, uses: {}, supplies: { fuel: BRANCH_FUEL } },
	],
	yields: [
		{ id: 'gather', of: 'stone', motion: 'crouch', item: 'stone', each: STONES_PER_PIECE, work: PIECE_WORK, ability: 'strength', own: true, from: 'left', most: 1, regrow: PIECE_REGROW },
		{ id: 'gather', of: 'shrub', motion: 'crouch', item: 'branch', each: 1, work: BRANCH_WORK, ability: 'dexterity', own: true, from: 'bears', most: BRANCHES_PER_SHRUB, regrow: BRANCH_REGROW },
	],
} );
