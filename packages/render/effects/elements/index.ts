// The elements that have a way of their own to be drawn (Drawer.ts), by the name an energy says it with (Energy.ts `of`).
// What says none is threads of light (Threads.ts).
import type { Makes } from '../Drawer.ts';
import type { Energy } from '../Energy.ts';
import type { Fits } from '../trials.ts';
import { Beads, beads } from './Beads.ts';
import { Blaze, blaze, blazeOn } from './Blaze.ts';
import { Earth, earth, earthOn } from './Earth.ts';
import { Ice, ice, iceOn } from './Ice.ts';
import { Metal, metal, metalOn } from './Metal.ts';
import { Poison, poison, poisonOn } from './Poison.ts';
import { Thunder, thunder, thunderOn } from './Thunder.ts';
import { Water, water, waterOn } from './Water.ts';
import { Wind, wind, windOn } from './Wind.ts';
import { Wood, wood, woodOn } from './Wood.ts';

export const WAYS: Readonly<Record<string, Makes>> = { beads: Beads, metal: Metal, wood: Wood, water: Water, earth: Earth, wind: Wind, thunder: Thunder, ice: Ice, poison: Poison, blaze: Blaze };

/** Each as it is where nothing else is said: an effect takes one and holds it by a shape (Happening.ts `Held`), or says what is other in it (Energy.ts `like`). */
export const ELEMENTS: Readonly<Record<string, Energy>> = { beads, metal, wood, water, earth, wind, thunder, ice, poison, blaze };

/** And what is other in each on the shapes that all are tried on. */
export const FITS: Readonly<Record<string, Fits>> = { metal: metalOn, wood: woodOn, water: waterOn, earth: earthOn, wind: windOn, thunder: thunderOn, ice: iceOn, poison: poisonOn, blaze: blazeOn };
