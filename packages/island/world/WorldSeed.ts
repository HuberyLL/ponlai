// A world's name: its seed's text and its size, how the text becomes the generator's seed, and the generator's version.
//
// A world is named by its seed's text and its size (`WorldName`): the player's create page, a
// save and the `seed` and `size` URL options all name one this way, and the same name always
// makes the same world (docs/design/game-design.md, The island).
//
// - The text is read as the player sees it (`seedText`): compatibility-normalised (NFKC, so a
//   full-width ０-９ or Ａ typed through a Chinese input method is the same seed as 0-9 or A),
//   trimmed of white space at both ends and cut to SEED_LENGTH UTF-16 code units, never inside a
//   surrogate pair. Case and the spaces inside it count. The create page's field holds
//   SEED_LENGTH units too, so every seed a world shows can be typed back.
// - The generator's seed (`seedOf`): a whole number of up to nine digits, with an optional minus,
//   is itself (`007` is 7); any other text is its FNV-1a hash over the UTF-16 code units. An empty
//   text is not a seed: the create page draws a random one (`randomSeed`, nine digits, which shows
//   as itself) and the URL option takes its default.
// - The generator's version (`WORLD_GENERATOR.version`) is what a save records of the generator
//   that made its island: a change to the generator that makes another world of some name raises
//   it. A save keeps its island (IslandRecord.ts) and is built from it, whatever the version; the
//   version decides only whether a save from before the island was kept, which holds its world's
//   name alone, is read (game/save.ts). `WORLD_GENERATOR.sources` pins the generator's sources (the files the
//   chunk worker imports, hashed as tools/repo/vite-world-generator.mjs hashes them), so a change to
//   them fails tools/island/verify-world-seed.mjs until the version is raised or the change is
//   recorded as one that makes the same worlds.
//
// Plain TypeScript with no three.js: the headless game and the node checks read it. The chunk
// worker never imports it (the pin would hash itself).
import { isWorldSize, type WorldSize } from './IslandShape.ts';

/** The generator's version, which a save records, and the hash of its sources this version was
 * recorded at (see the header). */
export const WORLD_GENERATOR = { version: 28, sources: '672674ea40df6551252f32049874dede' } as const;

/** The longest seed text (UTF-16 code units). */
export const SEED_LENGTH = 64;

/** A world: its seed's text (as `seedText` reads it) and its size. */
export interface WorldName { seed: string; size: WorldSize }

/** The world a page shows when nothing names another: the URL options' defaults. */
export const DEFAULT_WORLD: WorldName = { seed: '1', size: 'medium' };

/** The seed's text as the world reads it: NFKC, trimmed, at most SEED_LENGTH code units. */
export function seedText( raw: string ): string {

	const t = raw.normalize( 'NFKC' ).trim();
	if ( t.length <= SEED_LENGTH ) return t;
	const high = t.charCodeAt( SEED_LENGTH - 1 );
	return t.slice( 0, high >= 0xd800 && high <= 0xdbff ? SEED_LENGTH - 1 : SEED_LENGTH ).trimEnd();

}

/** The generator's seed for a seed's text (read by `seedText` first). */
export function seedOf( raw: string ): number {

	const t = seedText( raw );
	if ( /^-?\d{1,9}$/.test( t ) ) return Number( t ) | 0;
	let h = 0x811c9dc5;
	for ( let i = 0; i < t.length; i ++ ) h = Math.imul( h ^ t.charCodeAt( i ), 0x01000193 );
	return h | 0;

}

/** A random seed's text: a whole number of nine digits at most, from `random` (in [0, 1)). */
export function randomSeed( random: () => number ): string {

	return String( 1 + Math.floor( random() * 999999999 ) );

}

/** A world's name from what may be one (a save's, an address's); null when it is not. */
export function worldName( value: unknown ): WorldName | null {

	if ( value === null || typeof value !== 'object' ) return null;
	const { seed, size } = value as Record<string, unknown>;
	if ( typeof seed !== 'string' || ! isWorldSize( size ) ) return null;
	const text = seedText( seed );
	return text === '' || text !== seed ? null : { seed, size };

}

/** Whether two names make the same world (the same generator's seed and size). */
export function sameWorld( a: WorldName, b: WorldName ): boolean {

	return a.size === b.size && seedOf( a.seed ) === seedOf( b.seed );

}
