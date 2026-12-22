import { register } from '../registry.ts';
import { SECONDS_PER_GAME_DAY } from '../types.ts';

// Felling: the pines and the bamboo felled by hand for logs and culms.
//
// Two items and two ways of taking from the land's resources (registry.ts YieldDef; how taking
// works: resources.ts), both `fell` at the resource, neither the islanders' own: a tree or a clump
// is felled only where the player marked it (marks.ts). No tool is needed yet: the game has none,
// and the bed needs logs; a way of taking may name one once there are tools.
//
// - log: LOG_WEIGHT, a two-metre length of trunk 12 cm across, of green pine at about 700 kg/m3
//   (0.023 m3), heavy: it stays in a pile where it was felled until a site needs it, and an
//   ordinary adult carries one at a time. A pine gives LOGS_AT_SCALE_ONE at its full size (the
//   island's pines are 18 m tall at scale 1, island/world/Pine.ts), by its volume, the cube of its
//   scale, at least one. This is a game's abstraction of a tree: the trunk of a pine of scale 1
//   holds some 2 m3 of wood, a hundred such logs; the logs are what the islanders cut from it and
//   use, and the rest is not kept. Felling and cutting it up takes FELL_WORK_PER_LOG of
//   heavy (strength) work a log, some four hours for the largest pine.
// - culm: CULM_WEIGHT, a CULM_LENGTH length of bamboo culm 10 cm across with walls a centimetre
//   thick, green (about 800 kg/m3; 0.011 m3), heavy too. A clump is felled culm by culm from what
//   it has left (`left`, its culms), each standing culm giving as many lengths as the clump's mean
//   height holds (about three in a grove), in CULM_WORK of heavy work. The mark means all of it.
// - Both burn (supply.ts): a log gives LOG_FUEL of fuel and a culm CULM_FUEL, a unit of fuel a
//   kilogram of wood, as a dry branch's (gather.ts).
//
// Growing back, at the game's pace: a game day is a year of an islander's life (types.ts
// SECONDS_PER_YEAR). A pine is grown for timber in about thirty years (plantation pines are felled
// at 25 to 40), so a pine felled comes back over thirty game days, in PINE_SIZES: a sapling a fifth
// of its height after PINE_REGROW (a seven-year pine stands three or four metres), half after twice
// that, three quarters after three times, and grown after four. It cannot be felled until grown. A
// bamboo clump whose culms are cut puts up new shoots from its roots, which reach their full height
// within a season; a clump of a few culms adds some three a year, so a culm comes back every
// CULM_REGROW, a clump cut down whole again in a few days. Both stand again only on clear ground
// (resources.ts).

/** a log's weight (kg) */
export const LOG_WEIGHT = 16;
/** the fuel a log and a culm give when burnt (supply.ts): a unit a kilogram */
export const LOG_FUEL = 16, CULM_FUEL = 9;
/** the logs a pine of scale 1 gives */
export const LOGS_AT_SCALE_ONE = 8;
/** the work of felling and cutting a log from a pine (game seconds of an ordinary adult's) */
export const FELL_WORK_PER_LOG = 30 * 60;
/** the sizes (shares of grown) a felled pine comes back through, a step each PINE_REGROW */
export const PINE_SIZES = [ 0.2, 0.5, 0.75 ] as const;
/** the game seconds a felled pine takes to come back as a sapling, and for each step of size after */
export const PINE_REGROW = 7.5 * SECONDS_PER_GAME_DAY;
/** a culm length's weight (kg) and length (m) */
export const CULM_WEIGHT = 9;
export const CULM_LENGTH = 4;
/** the work of felling a culm and cutting it into lengths (game seconds of an ordinary adult's) */
export const CULM_WORK = 10 * 60;
/** the game seconds a clump takes to put up another culm: a third of a year */
export const CULM_REGROW = SECONDS_PER_GAME_DAY / 3;

/** The logs a pine of a scale gives. */
export const logsOf = ( scale: number ) => Math.max( 1, Math.round( LOGS_AT_SCALE_ONE * scale * scale * scale ) );
/** The lengths a culm of a height (m) gives. */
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
