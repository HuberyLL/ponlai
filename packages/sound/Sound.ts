// What a sound is, told as data. A game writes a list of them ( `Sounds` ); nothing here knows one by its name.
//
// Loudness is told as a meter in the open would show it, in decibels: a whisper 30, talk 60, a shout 85, a sword on a sword 95, thunder
// near by 110. How much of that comes to an ear ( air.ts ) and how loud a speaker then plays it ( Hearing.ts ) is worked out, never told.
// What is not in the world, music and the interface, has no place, and is told in decibels under the loudest that a speaker can give.

export type Vec = readonly [ x: number, y: number, z: number ];

/** Which of the player's volumes it follows. */
export type Group = 'music' | 'ambience' | 'sounds' | 'voices' | 'interface';
export const GROUPS: readonly Group[] = [ 'music', 'ambience', 'sounds', 'voices', 'interface' ];
/** Whether it is in the world: it has a place there, and the ear gets used to it. */
export const inWorld = ( group: Group ): boolean => group !== 'music' && group !== 'interface';

export interface Sound {
	group: Group;
	/** how loud it is at its edge, decibels ( see above ) */
	loud: number;
	/** how large what sounds is, metres: 1 a mouth or a blade, 30 a fall of water. So near to it one is in the midst of it, and nothing is louder than at its edge; 1 if it is not said */
	wide?: number;
	/** how many recordings there are of it, which take turns: an ear knows one again that comes twice */
	takes: number;
	/** it goes on for as long as it is kept, by pieces of its recordings that run into one another; without, each is played once */
	goes?: boolean;
	/** it goes round, and is exactly so long, seconds: music */
	loops?: number;
	/** by how much one differs from the next: in pitch, semitones, and in loudness, decibels */
	pitch?: number;
	uneven?: number;
	/** so many decibels more than it is loud does it count, where there are more sounds than can be heard: a blow that is meant for the player */
	matters?: number;
	/** for what has to be understood: it is played as if the ear were used to no more than this, decibels, whatever else goes off. From far away it is soft all the same */
	clear?: number;
	/** so many of it at once at the most */
	most?: number;
}
export type Sounds = Readonly<Record<string, Sound>>;

/** The name of a recording of a sound. */
export const takeOf = ( name: string, k: number ): string => `${ name }-${ k + 1 }`;

/** One of many places that a sound comes from, and how much of it, 1 as much as the sound is loud. */
export interface Place { at: Vec; much: number }

/** The ear: where it is and how the head is held, the three ways at right angles to each other. */
export interface Ear { at: Vec; ahead: Vec; right: Vec; up: Vec }

/** What an ear asks of the world it is in. */
export interface Air {
	/** By how many metres the way round what stands between two places is longer than the straight one; 0: nothing stands there. */
	detour?( from: Vec, to: Vec ): number;
	/** What the land throws back of a sound, 0 to 1: `near` what stands close by, trunks, walls; `far` what stands round about, the sides of a valley. */
	readonly echoes?: { near: number; far: number };
}

/** What the time asks for: how much louder or softer each group is then, decibels, above which pitch the world is taken away, hertz, and how long it takes to come, seconds. */
export interface Mood { lifts?: Partial<Record<Group, number>>; dull?: number; comes?: number }

/** While one group is heard others make way for it, by so many decibels, and how fast that comes and goes, seconds. */
export interface Yields { to: Group; by: Partial<Record<Group, number>>; comes: number; goes: number }

/** dB of a power, and the power of dB. */
export const decibels = ( power: number ): number => 10 * Math.log10( Math.max( power, 1e-20 ) );
export const powerOf = ( db: number ): number => 10 ** ( db / 10 );
export const gainOf = ( db: number ): number => 10 ** ( db / 20 );
