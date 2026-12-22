import { register } from '../registry.ts';
import { SECONDS_PER_GAME_DAY } from '../types.ts';

// Felling: the pines and the bamboo felled by hand for logs and culms.
//
// Neither way is the islanders' own: a tree or a clump is felled only where the player marked it
// (marks.ts). No tool is needed yet: the game has none, and the bed needs logs; a way of taking may
// name one once there are tools. Both items are heavy (work.ts): they stay in a pile where they
// were felled until a site needs them.
//
// - log: a two-metre length of trunk 12 cm across, of green pine at about 700 kg/m3 (0.023 m3); an
//   ordinary adult carries one at a time. A pine of scale 1 is 18 m tall
//   (island/things/pine/Place.ts) and gives logs by its volume, the cube of its scale. This is a
//   game's abstraction of a tree: the trunk of a pine of scale 1 holds some 2 m3 of wood, a hundred
//   such logs; the logs are what the islanders cut from it and use, and the rest is not kept.
// - culm: a length of bamboo culm 10 cm across with walls a centimetre thick, green (about 800
//   kg/m3; 0.011 m3). A clump is felled culm by culm from what it has left, each giving as many
//   lengths as the clump's mean height holds (about three in a grove).
//
// Growing back, at the game's pace: a game day is a year of an islander's life (types.ts
// SECONDS_PER_YEAR). A pine is grown for timber in about thirty years (plantation pines are felled
// at 25 to 40), so a pine felled comes back over thirty game days: a sapling a fifth of its height
// after the first PINE_REGROW (a seven-year pine stands three or four metres), grown after four. A
// bamboo clump whose culms are cut puts up new shoots from its roots, which reach their full height
// within a season; a clump of a few culms adds some three a year, so a clump cut down is whole
// again in a few days.

export const LOG_WEIGHT = 16;
/** burnt (supply.ts): a unit of fuel a kilogram of wood, as a dry branch's (gather.ts) */
export const LOG_FUEL = 16, CULM_FUEL = 9;
/** the logs a pine of scale 1 gives */
export const LOGS_AT_SCALE_ONE = 8;
/** game seconds of an ordinary adult's heavy work a log, some four hours for the largest pine */
export const FELL_WORK_PER_LOG = 30 * 60;
/** the sizes (shares of grown) a felled pine comes back through, a step each PINE_REGROW */
export const PINE_SIZES = [ 0.2, 0.5, 0.75 ] as const;
/** game seconds to a sapling, and for each step of size after */
export const PINE_REGROW = 7.5 * SECONDS_PER_GAME_DAY;
/** kg, and m */
export const CULM_WEIGHT = 9;
export const CULM_LENGTH = 4;
/** game seconds of an ordinary adult's heavy work a standing culm, cut into lengths */
export const CULM_WORK = 10 * 60;
/** game seconds a culm: a third of a year */
export const CULM_REGROW = SECONDS_PER_GAME_DAY / 3;

export const logsOf = ( scale: number ) => Math.max( 1, Math.round( LOGS_AT_SCALE_ONE * scale * scale * scale ) );
export const lengthsOf = ( height: number ) => Math.max( 1, Math.floor( height / CULM_LENGTH ) );

register( {
	items: [
		{ id: 'log', weight: LOG_WEIGHT, uses: {}, supplies: { fuel: LOG_FUEL } },
		{ id: 'culm', weight: CULM_WEIGHT, uses: {}, supplies: { fuel: CULM_FUEL } },
	],
	yields: [
		{ id: 'fell', of: 'pine', motion: 'crouch', item: 'log', each: logsOf, work: ( scale ) => logsOf( scale ) * FELL_WORK_PER_LOG, ability: 'strength', own: false, from: 'left', most: 1, regrow: PINE_REGROW, sizes: PINE_SIZES },
		{ id: 'fell', of: 'bamboo', motion: 'crouch', item: 'culm', each: lengthsOf, work: CULM_WORK, ability: 'strength', own: false, from: 'left', most: 1, regrow: CULM_REGROW },
	],
} );
