import type { Sex } from './Ages.ts';

// What shows on an islander by the number of their look: hair, beard and skin, as names and ranks.
//
// An islander's look is a number (the game keeps it), and this says what it is made of: the hair of
// a man and of a woman, a beard and a skin, by the names of the kit's parts. The figure is dressed
// from it (looks.ts), and the game tells of a person by it before their name is known
// (game/brain/Reading.ts), so what is told is what is drawn. Data alone: it loads without three.js.
//
// The lists' lengths share no factor, and the skin steps on once more every round of the men's
// hair, so neighbours differ in each. The numbers go round after LOOKS of them.

/** how many looks there are before they come round again */
export const LOOKS = 24;
/** the age a man's beard is worn from (years) */
export const GROWN = 20;
export const MEN = [ 'Tail', 'Spiky', 'Short', 'Parted', 'Long', 'Swept' ] as const;
export const WOMEN = [ 'Bun', 'Long', 'Tail', 'Parted', 'Short' ] as const;
const BEARDS = [ null, null, 'Goatee', null, 'Moustache', null, 'Full' ] as const;
/** the skins by their place in looks.ts `SKINS`, each how light it is, from 0 the darkest */
export const LIGHTNESS = [ 2, 0, 3, 1 ] as const;

/** What a look's number stands for: a hair for each sex, a beard a grown man wears, a skin (its
 * place in looks.ts `SKINS`). */
export function partsOf( look: number ): { male: typeof MEN[ number ]; female: typeof WOMEN[ number ]; beard: Exclude<typeof BEARDS[ number ], null> | null; skin: number } {

	const n = look % LOOKS;
	return { male: MEN[ n % MEN.length ], female: WOMEN[ n % WOMEN.length ], beard: BEARDS[ n % BEARDS.length ], skin: ( n + Math.floor( n / MEN.length ) ) % LIGHTNESS.length };

}

/** What someone who sees a person sees of their look: the hair, the beard a grown man wears (null:
 * none), and how light the skin is (LIGHTNESS). */
export interface Features { hair: string; beard: string | null; light: number }

/** What shows of a look on a person of a sex and an age (years). */
export function featuresOf( look: number, sex: Sex, age: number ): Features {

	const parts = partsOf( look );
	return { hair: parts[ sex ], beard: sex === 'male' && age >= GROWN ? parts.beard : null, light: LIGHTNESS[ parts.skin ] };

}
