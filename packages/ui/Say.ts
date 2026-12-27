// What an interface is written in: sentences between the world and the player.
//
// A sentence is what is said, when, and where: `say( amount( … ), low(), over( someone ) )`. It names
// no colour, size, line or movement; a style (Style.ts) draws it and shows what happens to it. What
// can be said is a short list, because the world can only be asked so many things: how much, how far
// along, what, in whose words, which of them, where, and where the player's own act would land. What
// happened just now is told once (Interface.ts `tell`).
//
// A sentence holds no copy of the world: it asks each frame.

export type Read<T> = T | ( () => T );
export const read = <T>( r: Read<T> ): T => typeof r === 'function' ? ( r as () => T )() : r;

/** What a thing is about, for a style to give it its colour or its way of being drawn. */
export type Sort = string;

/** How much there is of something. */
export interface Amount { is: 'amount'; name: string; now: Read<number>; most: Read<number>; /** the share under which it is running out */ low: number; /** counted one by one */ pieces: boolean; /** what is left beside it to fill it from */ spare?: Read<number>; /** what it would come to if the player did what they are pointing at */ would?: Read<number>; /** what it is weighed against: which is more, and by how much */ against?: Read<number>; /** the player may set it, between nothing and `most` */ set?: ( to: number ) => void; /** by how much at least; a hundredth of the whole when it is not said */ step?: number; picture?: string; sort: Sort }
/** Something that goes on by itself, and how far along it is, 0..1. */
export interface Course { is: 'course'; name: string; done: Read<number>; /** seconds to its end */ left?: Read<number>; picture?: string; /** the key that uses it when it is ready */ key?: string; sort: Sort }
/** A thing, and how many of it. */
export interface Thing { is: 'thing'; /* `shown`: what the page is about now, laid before the reader */ name: Read<string>; picture: Read<string>; count?: Read<number>; /** how many are wanted */ of?: Read<number>; /** the count under which there are too few */ low: number; /** the key that uses it */ key?: string; sort: Sort }
export interface Words { is: 'words'; text: Read<string>; /** `name`, `title`, `body`, `aside` or `speech` */ sort: Sort; by?: Read<string> }
/** Somewhere in the world. */
export interface Place { is: 'place'; name: Read<string>; /** how far, metres */ far?: Read<number>; sort: Sort }
export interface Option {
	id: string; name: string; picture?: string;
	/** a word more: what it asks for, what it is worth */
	note?: Read<string>;
	/** the key that takes it at once */
	key?: string; costs?: readonly Thing[];
	/** why it cannot be taken now */
	barred?: () => string | null;
	/** seconds it must be held down to be taken: for what cannot be taken back */
	slow?: number;
	/** those that lead to it, by id: the choice is then a tree, grown from the ones nothing leads to */
	after?: readonly string[];
	/** the player has it already, for good */
	has?: () => boolean;
	/** it is a place where a thing lies, and this lies there now: a cell of a bag, a hand, a shelf */
	holds?: () => Thing | null;
	/** why what lies at the place `from` may not be put here; null when it may. Without it nothing may */
	takes?: ( from: string ) => string | null;
	/** where on the land it is, metres */
	at?: Read<readonly [ number, number ]>;
}
/** A piece of the world as it lies seen from above, metres, (0, 0) its upper left corner. A style makes a map of it. */
export interface Land {
	wide: number; high: number;
	/** how high the ground stands over the water; under it, less than 0 */
	ground: ( x: number, y: number ) => number;
	/** how thick trees stand, 0..1 */
	wood?: ( x: number, y: number ) => number;
	/** running water from its spring on, and the ways people walk, each x, y, x, y… */
	streams?: readonly ( readonly number[] )[]; paths?: readonly ( readonly number[] )[];
	/** how well the player knows it, 0..1: what they do not know is left empty */
	known?: ( x: number, y: number ) => number;
	/** where the player is, and which way they look: 0 to the right, a quarter turn down */
	here?: () => readonly [ number, number, number ];
	/** the way they are going to take */
	way?: () => readonly number[] | null;
}
/** One of several. What the options are says how they stand: places on the land lie on its map, places for things in a field, those that lead to one another grow as a tree, words stand under one another, pictures in a row. Those before come before the others where there is not room for all. The one thing a page is there to do is of the sort `act`. */
export interface Choice { is: 'choice'; /** what is being set by it: a word of its own, and the options after it on one line */ name?: string; of: Read<readonly Option[]>; chosen: () => string | null; pick: ( id: string ) => void; /** puts what lies at one place at another, of this choice or of any other */ put?: ( to: string, from: string ) => void; /** what the options are places of */ land?: Land; /** how much of the time to choose is left, 0..1; null while there is no hurry */ left?: Read<number | null>; sort: Sort }
/** Where the player's next act lands, how surely, and whether it may. */
export interface Aim { is: 'aim'; /** how far it may stray, units */ spread: Read<number>; fits: Read<boolean>; sort: Sort }
export type Fact = Amount | Course | Thing | Words | Place | Choice | Aim;

export const amount = ( name: string, now: Read<number>, o: Partial<Omit<Amount, 'is' | 'name' | 'now'>> = {} ): Amount => ( { is: 'amount', name, now, most: 1, low: 0, pieces: false, sort: '', ...o } );
export const course = ( name: string, done: Read<number>, o: Partial<Omit<Course, 'is' | 'name' | 'done'>> = {} ): Course => ( { is: 'course', name, done, sort: '', ...o } );
export const thing = ( name: Read<string>, picture: Read<string>, o: Partial<Omit<Thing, 'is' | 'name' | 'picture'>> = {} ): Thing => ( { is: 'thing', name, picture, low: 0, sort: '', ...o } );
export const words = ( text: Read<string>, sort: Sort = 'body', by?: Read<string> ): Words => ( { is: 'words', text, sort, by } );
export const place = ( name: Read<string>, sort: Sort, far?: Read<number> ): Place => ( { is: 'place', name, sort, far } );
export const choice = ( of: Read<readonly Option[]>, chosen: Choice[ 'chosen' ], pick: Choice[ 'pick' ], o: Partial<Pick<Choice, 'put' | 'sort' | 'name' | 'land' | 'left'>> = {} ): Choice => ( { is: 'choice', of, chosen, pick, sort: '', ...o } );
export const aim = ( spread: Read<number>, fits: Read<boolean> = true, sort: Sort = '' ): Aim => ( { is: 'aim', spread, fits, sort } );

// ---- where

/** Where something of the world is in the picture now, in units, and how large it looks. */
export interface Spot { x: number; y: number; r: number; /** false behind the eye */ ahead: boolean }
export type Anchor = () => Spot;
export type Side = 'top-left' | 'top' | 'top-right' | 'left' | 'right' | 'bottom-left' | 'bottom' | 'bottom-right';
/** A page's parts: its title before all, three columns, and a line at its foot; or the whole of it, with the others laid over. */
export type Part = 'head' | 'left' | 'middle' | 'right' | 'foot' | 'whole';
export type Where = { at: 'gaze' } | { at: 'page'; part: Part } | { at: 'rim'; side: Side } | { at: 'over'; anchor: Anchor } | { at: 'on'; anchor: Anchor };

/** Beside where the eye already is: only for what cannot wait for a look. */
export const gaze: Where = { at: 'gaze' };
export const rim = ( side: Side ): Where => ( { at: 'rim', side } );
/** Laid open to be read, while the world waits: as long as anything is said here, nothing else is. */
export const page = ( part: Part ): Where => ( { at: 'page', part } );
/** With something of the world, above it; when it leaves the picture, at the edge, pointing to it. */
export const over = ( anchor: Anchor ): Where => ( { at: 'over', anchor } );
/** On the thing itself, wherever it is. */
export const on = ( anchor: Anchor ): Where => ( { at: 'on', anchor } );

// ---- when

/** What a sentence can be asked about itself. */
export interface Asked { /** seconds since something in it changed */ since: number; /** something in it is running out */ low: boolean; /** the pointer is on it, or on this of the world */ pointed( anchor?: Anchor ): boolean }
export type When = ( asked: Asked ) => boolean;

export const always: When = () => true;
export const when = ( test: () => boolean ): When => () => test();
export const low: When = ( a ) => a.low;
/** For so many seconds after it changed. */
export const changed = ( seconds: number ): When => ( a ) => a.since < seconds;
export const pointed = ( anchor?: Anchor ): When => ( a ) => a.pointed( anchor );
export const any = ( ...of: When[] ): When => ( a ) => of.some( ( w ) => w( a ) );
export const all = ( ...of: When[] ): When => ( a ) => of.every( ( w ) => w( a ) );
export const not = ( w: When ): When => ( a ) => ! w( a );

export interface Saying { what: readonly Fact[]; when: When; where: Where; /** what the facts are about together: a style lays a person out otherwise than a store */ about: string }

export const say = ( what: Fact | readonly Fact[], when: When, where: Where, about = '' ): Saying => ( { what: Array.isArray( what ) ? what as readonly Fact[] : [ what as Fact ], when, where, about } );
