import { register } from '../registry.ts';
import { SECONDS_PER_GAME_DAY } from '../types.ts';

// Gathering by hand: loose stones from an outcrop's pieces, and dry branches from the shrubs.
//
// Both ways are the islanders' own: taken unmarked, as they harm nothing that stays.
//
// - stone: about 22 cm across (some 3.8 litres of rock at 2.65 t/m3), a hearth's or a wall's stone
//   lifted with two hands. Only an outcrop's pieces are taken (parts of at most one unit: `most`
//   1): its blocks stay, for a tool later. The island lays pieces 0.25 to 0.5 m across and 0.4 to
//   0.75 of that thick (the island's things/outcrop/Place.ts), so a piece of the mean size is about 0.011 m3, some 28
//   kg of rock, taken as three such stones.
// - branch: a dry fallen branch about 1.5 m long and 4 cm thick (1.9 litres of dry wood at about
//   500 kg/m3). A shrub of a metre or two drops and holds half a dozen dead sticks.
//
// The loads: an ordinary adult at their peak carries 30 kg (abilities.ts LOAD_AT_PEAK): three
// stones, a piece's worth, or thirty branches, more than a chest's twenty (chest.ts). A weaker
// islander takes two of a piece's stones and leaves the third lying by the outcrop (resources.ts).
// A stone is heavy and a branch light (work.ts HEAVY): stones stay in piles by the outcrop,
// branches go to a chest.

export const STONE_WEIGHT = 10;
export const STONES_PER_PIECE = 3;
/** game seconds of an ordinary adult's strength work a piece, prying its stones loose */
export const PIECE_WORK = 5 * 60;
/** game seconds until a piece weathers out of the outcrop again, one at a time */
export const PIECE_REGROW = 3 * SECONDS_PER_GAME_DAY;
/** kg */
export const BRANCH_WEIGHT = 1;
/** burnt (supply.ts): the unit of fuel is what a kilogram of dry wood gives */
export const BRANCH_FUEL = 1;
export const BRANCHES_PER_SHRUB = 6;
/** game seconds of an ordinary adult's fine work a branch */
export const BRANCH_WORK = 60;
/** game seconds until a shrub bears another */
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
