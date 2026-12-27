// The elements that have a way of their own to be drawn (Drawer.ts), by the name an energy says it with (Energy.ts `of`).
// What says none is threads of light (Threads.ts).
import type { Makes } from '../Drawer.ts';
import type { Energy } from '../Energy.ts';
import { Beads, beads } from './Beads.ts';
import { Blaze, blaze } from './Blaze.ts';
import { Earth, earth } from './Earth.ts';
import { Ice, ice } from './Ice.ts';
import { Metal, metal } from './Metal.ts';
import { Poison, poison } from './Poison.ts';
import { Thunder, thunder } from './Thunder.ts';
import { Water, water } from './Water.ts';
import { Wind, wind } from './Wind.ts';
import { Wood, wood } from './Wood.ts';

export const WAYS: Readonly<Record<string, Makes>> = { beads: Beads, metal: Metal, wood: Wood, water: Water, earth: Earth, wind: Wind, thunder: Thunder, ice: Ice, poison: Poison, blaze: Blaze };

/** Each as it is where nothing else is said: an effect takes one and holds it by a shape (Happening.ts `Held`), or says what is other in it (Energy.ts `like`). */
export const ELEMENTS: Readonly<Record<string, Energy>> = { beads, metal, wood, water, earth, wind, thunder, ice, poison, blaze };
