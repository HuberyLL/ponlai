// The adepts' motion: a body that walks, flies, stands on a sword, sits, lets spells go and is struck, as a player's keys or an NPC's
// mind tell it to.
//
// Its entry point, and all of it runs headless. README.md says how the parts fit.
export { Adept, STEP } from './Adept.ts';
export type { Ease, Release } from './Adept.ts';
export { newCommand } from './Command.ts';
export type { Command, Move, Spell } from './Command.ts';
export type { MoveName } from './Moves.ts';
export type { Solids } from './Flight.ts';
export { ACTS } from './Poses.ts';
export type { ActName, CastName, DrawName } from './Poses.ts';
export { MAN } from './Poses.ts';
export { WOMAN } from './Women.ts';
