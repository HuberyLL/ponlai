// What the interface asks of the game each frame, and what it tells the game to do.
//
// The rules are the game's. The interface never knows why a thing may not lie somewhere, what a trader
// takes for a sword or where a wall may stand: it asks, shows the answer and passes on what the player
// did. Whatever has these fields can be played with it, the game or a stand-in for one (demos/ui/).
import type { Land, PictureSpot } from '../../packages/ui/sentences.ts';
import type { Action } from './keys.ts';

/** What a body has and wants, each a share of the whole, 0..1. */
export type Need = 'food' | 'water' | 'warmth';
export type Body = Readonly<Record<'health' | 'stamina' | Need, number>>;
/** What wearing, wielding or eating a thing changes. */
export type Gain = 'harm' | 'guard' | 'health' | 'food';

export interface Item { name: string; picture: string; /** what it is, in a word */ kind: string; count: number; /** all of them, kilograms */ weight: number; about: string; /** what one of it is worth to who is traded with */ worth?: number }
/** Where things lie, by the ids of the places: what is worn, the bag, and what is at hand. */
export interface Places { worn: readonly { id: string; name: string }[]; pack: readonly string[]; quick: readonly string[] }

/** `spot`: where it is in the picture now. */
export interface Foe { id: string; name: string; /** 0..1 */ health: number; at: readonly [ number, number ]; spot: () => PictureSpot }
export interface Near { name: string; spot: () => PictureSpot; acts: readonly { action: Action; does: string; /** it is held down for: how far, 0..1 */ held?: number }[] }
/** A place on the map, metres. */
export interface Site { id: string; name: string; picture: string; kind: string; about: string; at: readonly [ number, number ] }

export interface Talk { by: string; says: string; /** the answer is being thought of */ thinks: boolean; offers: readonly { id: string; says: string; note?: string; barred?: string }[]; answer( id: string ): void; /** the player's own words */ say( text: string ): void; leave(): void }
export interface Trade { by: string; /** what they think of it as it lies now */ thinks: string; theirs: readonly string[]; give: readonly string[]; take: readonly string[]; given: number; asked: number; /** why not yet */ barred: string | null; deal(): void; leave(): void }
export interface Building {
	kinds: readonly { id: string; name: string }[]; kind: string; setKind( id: string ): void;
	parts: readonly { id: string; name: string; picture: string; costs: readonly { name: string; picture: string; of: number; have: number }[] }[]; part: string; setPart( id: string ): void;
	/** where it would stand, how much ground it takes there, units, and why it may not */
	spot: () => PictureSpot; spread: number; barred: string | null;
	leave(): void;
}

export interface Play {
	readonly body: Body;
	/** a blow just taken: from where in the picture (0 the right, a quarter turn down), and how long ago, seconds */
	readonly hurt: { from: number; since: number } | null;
	readonly fighting: boolean;
	readonly foes: readonly Foe[];
	/** the foe that is held in the eye */
	readonly locked: string | null;
	readonly near: Near | null;

	/** where one stands on the land, metres, and which way one looks, from the north to the right */
	readonly at: readonly [ number, number ];
	readonly facing: number;
	readonly land: Land;
	readonly sites: readonly Site[];
	/** where one is going: a site by its id, or a place of one's own */
	readonly goal: { id: string | null; at: readonly [ number, number ]; spot: () => PictureSpot } | null;
	setGoal( to: string | readonly [ number, number ] | null ): void;

	readonly places: Places;
	readonly quick: string;
	setQuick( place: string ): void;
	lies( place: string ): Item | null;
	/** why what lies at one place may not be put at the other; null when it may */
	closed( from: string, to: string ): string | null;
	move( from: string, to: string ): void;
	/** what using it is called: worn, eaten, or nothing */
	useOf( place: string ): 'use' | 'wear' | 'unwear' | null;
	use( place: string ): void;
	drop( place: string ): void;
	readonly burden: { now: number; most: number };
	/** what there is of it, and what there would be if what lies there were used */
	gain( of: Gain, from: string | null ): number;

	readonly talk: Talk | null;
	readonly trade: Trade | null;
	readonly building: Building | null;

	/** a key of the player's went down or up: what it does is the world's */
	act( action: Action, down: boolean ): void;
}

/** What only the page the game runs in can do. */
export interface Host {
	/** the size of the picture on the screen, device pixels, and how often it is drawn anew, a second */
	readonly output: { wide: number; high: number; rate: number };
	fullscreen: boolean;
	/** how fast the pictures come, in a line; `all`: how long one takes and how large it is too */
	stats( all: boolean ): string;
	/** what the player types goes to `to`, whatever their language writes with, until it is called with null */
	write( to: { change( text: string, caret: number ): void } | null ): void;
}
