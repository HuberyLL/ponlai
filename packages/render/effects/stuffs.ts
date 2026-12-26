// What things are made of, for effects (Happening.ts `Stuff`).
import type { Vec } from '../light/Directions.ts';
import type { Stuff } from './Happening.ts';

/** Dry earth, from dust to clods. */
export const EARTH: Stuff = { dense: 1500, white: 'ground', ahead: 0.55, bounces: 0.3, shape: 'clods' };
/** Dry sand: it has no lumps, each grain is one crystal. */
export const SAND: Stuff = { dense: 2650, white: 'ground', ahead: 0.5, grain: 2e-3, bounces: 0.04 };
export const STONE: Stuff = { dense: 2600, white: 'ground', ahead: 0.5, bounces: 0.6, shape: 'stones' };
/** Splinters and bark. */
export const WOOD: Stuff = { dense: 550, white: [ 0.36, 0.25, 0.15 ], ahead: 0.5, bounces: 0.55, shape: 'splinters' };
/** Chips that an axe throws out of a living trunk: pale, and so flat that one weighs a tenth of the ball it turns in. */
export const CHIPS: Stuff = { dense: 45, white: [ 0.58, 0.43, 0.26 ], ahead: 0.5, bounces: 0.35, shape: 'flakes' };
export const BARK: Stuff = { dense: 350, white: [ 0.09, 0.065, 0.045 ], ahead: 0.5, bounces: 0.35, shape: 'splinters' };
/** Feathers of a bird's breast and wings: they weigh next to nothing and rock as they come down. */
export const FEATHER: Stuff = { dense: 1.8, white: [ 0.6, 0.58, 0.55 ], bounces: 0, sways: 0.16, shape: 'feathers' };
/** Leaves: so thin that each falls as if it were a ball hardly heavier than air. */
export const LEAVES: Stuff = { dense: 2.4, white: [ 0.3, 0.3, 0.1 ], bounces: 0, sways: 0.13, shape: 'leaves' };
/** The smoke of a wood fire: droplets of tar, a thousandth of a millimetre across. */
export const SMOKE: Stuff = { dense: 1100, white: [ 0.8, 0.81, 0.84 ], ahead: 0.65 };
export const STEAM: Stuff = { dense: 1000, white: [ 0.98, 0.98, 0.98 ], ahead: 0.8 };
export const WATER: Stuff = { grain: 1, dense: 1000, round: 1, white: [ 0.95, 0.97, 0.98 ], ahead: 0.75, bounces: 0, soft: 0.2 };
/** Fibres and what else floats in a room's or a wood's air; far smaller than a pixel, they are shown many times brighter than they are. */
export const LINT: Stuff = { grain: 1, dense: 4, white: [ 14, 14, 14 ], ahead: 0.75, soft: 0.4 };
/** Tufts that a willow lets go, white hairs every way round a grain, and one in four the parachute of a dandelion. */
export const DOWN: Stuff = { grain: 1, dense: 1.28, white: [ 0.95, 0.95, 0.95 ], ahead: 0.45, burr: 32 };

/** Bits of glowing charcoal; `light`: how bright they are at first. */
export const embers = ( light: Vec ): Stuff => ( { dense: 60, white: [ 0.03, 0.03, 0.03 ], hot: { kelvin: 1400, light, burns: 0.9, cools: 0.7 }, bounces: 0.15, soft: 0.3 } );
/** Drops of burning metal, as a grindstone or a swung wire throws them: so heavy that hardly any air holds them, they fly in long arcs, white at first and red at the end. */
export const sparks = ( light: Vec ): Stuff => ( { dense: 5000, round: 1, white: [ 0.03, 0.03, 0.03 ], hot: { kelvin: 2100, light, burns: 1.6, cools: 1.2 }, bounces: 1.6, soft: 0.3 } );
/** What shines without heat; as light as it is said to be: a little lighter than the air it floats up, much heavier it goes its own way. */
export const shining = ( glows: NonNullable<Stuff[ 'glows' ]>, more: Partial<Stuff> = {} ): Stuff => ( { dense: 0.36, white: [ 0, 0, 0 ], soft: 0.5, glows, ...more } );
