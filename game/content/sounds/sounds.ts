// What the game's world sounds like: every sound, how loud it is and how many recordings there are of it ( packages/sound/Sound.ts says what the
// numbers mean ). A recording is public/sounds/<name>-<number>; until the game's own are there, or for who has none, a sound is silent.
import type { Sounds } from '../../../packages/sound/index.ts';

/** one foot on a ground */
const step = ( loud: number ): Sounds[ string ] => ( { group: 'sounds', loud, takes: 6, pitch: 1, uneven: 2.5, most: 12 } );
/** what an element does as long as it is held, and as it is let go */
const held = ( loud: number ): Sounds[ string ] => ( { group: 'sounds', loud, takes: 1, goes: true, matters: 6 } );
const gone = ( loud: number, wide = 1.5 ): Sounds[ string ] => ( { group: 'sounds', loud, wide, takes: 3, pitch: 1.5, uneven: 2, matters: 8, most: 6 } );

export const SOUNDS = {
	// the land by itself ( packages/world/heard/Surroundings.ts says what each is as loud as )
	wind: { group: 'ambience', loud: 36, takes: 1, goes: true },
	rush: { group: 'ambience', loud: 58, takes: 1, goes: true },
	leaves: { group: 'ambience', loud: 46, wide: 9, takes: 1, goes: true },
	rain: { group: 'ambience', loud: 66, takes: 1, goes: true },
	onLeaves: { group: 'ambience', loud: 62, wide: 9, takes: 1, goes: true },
	drips: { group: 'ambience', loud: 44, wide: 9, takes: 1, goes: true },
	river: { group: 'ambience', loud: 58, wide: 2, takes: 1, goes: true },
	surf: { group: 'ambience', loud: 68, wide: 8, takes: 1, goes: true },
	thunder: { group: 'ambience', loud: 112, wide: 900, takes: 3, pitch: 2, uneven: 3, most: 3 },

	// who lives in it
	songbird: { group: 'ambience', loud: 72, takes: 4, pitch: 2, uneven: 4, most: 6 },
	warbler: { group: 'ambience', loud: 66, takes: 4, pitch: 2, uneven: 4, most: 6 },
	owl: { group: 'ambience', loud: 72, takes: 2, pitch: 1, uneven: 3, most: 2 },
	cricket: { group: 'ambience', loud: 54, takes: 3, pitch: 1.5, uneven: 4, most: 10 },
	frog: { group: 'ambience', loud: 64, takes: 2, pitch: 3, uneven: 4, most: 5 },

	// feet
	onTurf: step( 44 ), onLitter: step( 50 ), onSand: step( 43 ), onWet: step( 47 ), onPebbles: step( 56 ), onStone: step( 50 ), inWater: step( 58 ),

	// what happens
	campfire: { group: 'sounds', loud: 52, takes: 1, goes: true },
	blade: { group: 'sounds', loud: 88, takes: 4, pitch: 1, uneven: 3, matters: 8, most: 4 },
	stoneLands: { group: 'sounds', loud: 84, takes: 2, pitch: 2, uneven: 2 },
	gathers: held( 80 ), fireHeld: held( 82 ), waterHeld: held( 80 ), windHeld: held( 82 ), iceHeld: held( 78 ), thunderHeld: held( 83 ),
	fireGone: gone( 94, 3 ), waterGone: gone( 90, 3 ), windGone: gone( 89, 3 ), iceGone: gone( 93 ), earthGone: gone( 96, 3 ), thunderGone: gone( 99, 3 ), metalGone: gone( 93 ),

	// who speaks, and what is said
	warns: { group: 'voices', loud: 82, takes: 3, matters: 20, clear: 66, most: 1 },

	// not in the world
	tap: { group: 'interface', loud: - 30, takes: 2, uneven: 1 },
	calmLow: { group: 'music', loud: - 30, takes: 1 }, calmHigh: { group: 'music', loud: - 29, takes: 1 },
	fightLow: { group: 'music', loud: - 25, takes: 1, loops: 19.2 }, fightHigh: { group: 'music', loud: - 24, takes: 1, loops: 19.2 }, fightMost: { group: 'music', loud: - 25, takes: 1, loops: 19.2 },
} as const satisfies Sounds;
export type SoundName = keyof typeof SOUNDS;

/** What a foot sounds like on each ground ( packages/world/heard/Surroundings.ts `Under` ). */
export const STEPS = { turf: 'onTurf', litter: 'onLitter', sand: 'onSand', wet: 'onWet', pebbles: 'onPebbles', stone: 'onStone', water: 'inWater' } as const satisfies Record<string, SoundName>;

/**
 * What an effect sounds like, by its name or by the element it is of ( packages/render/effects/ ): `held` for as long as its energy is there, as loud as there is
 * much of it; `gone` when that is let go; `after`: so many seconds after it began instead, for what falls or strikes by itself.
 */
export const HAPPENS: Readonly<Record<string, { held?: SoundName; gone?: SoundName; after?: number }>> = {
	campfire: { held: 'campfire' }, stoneFalls: { gone: 'stoneLands', after: 0.7 },
	fire: { held: 'fireHeld', gone: 'fireGone' }, blaze: { held: 'fireHeld', gone: 'fireGone' }, phoenix: { held: 'fireHeld', gone: 'fireGone' },
	water: { held: 'waterHeld', gone: 'waterGone' }, wind: { held: 'windHeld', gone: 'windGone' }, wood: { held: 'windHeld', gone: 'windGone' }, poison: { held: 'waterHeld', gone: 'windGone' },
	ice: { held: 'iceHeld', gone: 'iceGone' }, earth: { gone: 'earthGone' }, thunder: { held: 'thunderHeld', gone: 'thunderGone' },
	metal: { held: 'gathers', gone: 'metalGone' }, swords: { held: 'gathers', gone: 'metalGone' }, aura: { held: 'gathers', gone: 'windGone' }, gate: { held: 'gathers', gone: 'windGone' }, wyrm: { held: 'gathers', gone: 'fireGone' },
};
