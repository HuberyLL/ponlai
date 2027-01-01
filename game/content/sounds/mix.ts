// How the game's sounds stand to one another: who makes way for whom, and what the time asks for. Loudness by itself needs no word here: what is soft goes
// under what is loud, and comes back ( packages/sound/Hearing.ts ).
import type { Mood, Yields } from '../../../packages/sound/index.ts';

export const YIELDS: readonly Yields[] = [
	// ( a word that is not understood is the worst that can happen )
	{ to: 'voices', by: { music: 9, ambience: 7, sounds: 5 }, comes: 0.12, goes: 1 },
];

export const MOODS = {
	calm: { comes: 3 },
	// ( the birds have flown, and a foot matters less than a blade )
	fight: { lifts: { ambience: - 7, music: 2 }, comes: 1.2 },
	// a page lies over the game: the world is behind a wall
	page: { lifts: { ambience: - 8, sounds: - 12, voices: - 12, music: - 4 }, dull: 900, comes: 0.5 },
	under: { lifts: { music: - 6 }, dull: 420, comes: 0.25 },
} as const satisfies Readonly<Record<string, Mood>>;
