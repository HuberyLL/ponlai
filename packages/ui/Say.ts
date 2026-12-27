// What an interface is written in: sentences between the world and the player.
//
// A sentence is what is said, when, and where: `say( amount( … ), low, over( someone ) )`. It names
// no colour, size, line or movement; a style (Style.ts) draws it and shows what happens to it. What
// can be said is a short list, because the world can only be asked so many things: how much, what, in
// whose words, which of them, where, which way, what a key does now, and where the player's own act
// would land. What happened just now is told once (Interface.ts `tell`).
//
// A sentence holds no copy of the world: it asks each frame.

export type Read<T> = T | ( () => T );
export const read = <T>( r: Read<T> ): T => typeof r === 'function' ? ( r as () => T )() : r;

/** What a thing is about, for a style to give it its colour or its way of being drawn. */
export type Sort = string;

/** A key as it is shown: what is written on it, or the picture of a mouse's; `round`: a pad's. */
export interface Key { text: string; picture?: string; round?: boolean }

/** How much there is of something. */
export interface Amount { is: 'amount'; name: string; now: Read<number>; most: Read<number>; /** the share at which it is dangerously low; the danger comes a while before that */ low: number; /** what it would come to if the player did what they are pointing at */ would?: Read<number>; /** what it is weighed against: which is more, and by how much */ against?: Read<number>; /** the player may set it, between nothing and `most` */ set?: ( to: number ) => void; /** by how much at least; a hundredth of the whole when it is not said */ step?: number; /** its place before anyone set it */ standard?: number; /** what its figure counts from: 0 when it is not said */ from?: number; /** what it is counted in */ unit?: string; picture?: string; sort: Sort }
/** A thing, and how many of it. `shown`: what the page is about now, laid before the reader. */
export interface Thing { is: 'thing'; name: Read<string>; picture: Read<string>; count?: Read<number>; /** how many are wanted */ of?: Read<number>; sort: Sort }
export interface Words { is: 'words'; text: Read<string>; /** `name`, `section`, `body`, `aside` or `speech` */ sort: Sort; by?: Read<string>; /** they are being thought of, and will come */ coming?: Read<boolean> }
/** Somewhere in the world: `foe`, or `lock` for the one that is held in the eye. */
export interface Place { is: 'place'; name: Read<string>; /** how far, metres */ far?: Read<number>; sort: Sort }
export interface Option {
	id: string; name: string; picture?: string;
	/** a word more: what it asks for, what it is worth */
	note?: Read<string>;
	/** the key that takes it at once */
	key?: Read<Key>; costs?: readonly Thing[];
	/** why it cannot be taken now */
	barred?: () => string | null;
	/** seconds it must be held down to be taken: for what cannot be taken back */
	slow?: number;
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
	/** a place of the player's own choosing on it, and setting one */
	flag?: () => readonly [ number, number ] | null; plant?: ( x: number, y: number ) => void;
}
/** One of several. What the options are says how they stand: places on the land lie on its map, places for things in a field, words stand under one another, pictures in a row. Its sort may say more: `pages` the pages of a book, `foot` what can be done on a page, `quick` what is at hand, `keys` the keys of an act, `act` the one thing a page is there to do. */
export interface Choice { is: 'choice'; /** what is being set by it: a word of its own, and what it is set to after it on one line */ name?: string; of: Read<readonly Option[]>; chosen: () => string | null; pick: ( id: string ) => void; /** puts what lies at one place at another, of this choice or of any other */ put?: ( to: string, from: string ) => void; /** what the options are places of */ land?: Land; /** the keys that go to the one before it and to the one after it */ turns?: readonly [ Read<Key>, Read<Key> ]; sort: Sort }
/** Where the player's next act lands on the ground, how much of it it takes, and whether it may. */
export interface Aim { is: 'aim'; /** units */ spread: Read<number>; fits: Read<boolean>; sort: Sort }
/** What a key does now: `on` what it does it to, `done` how far it has been held down, 0..1. */
export interface KeyAct { key: Read<Key>; name: Read<string>; on?: Read<string>; done?: Read<number> }
export interface Acts { is: 'acts'; of: Read<readonly KeyAct[]>; sort: Sort }
/** Something that lies that way: an angle from the north, to the right. */
export interface CompassMark { at: number; picture?: string; /** `goal`, or what it is */ sort: Sort }
/** Which way one looks, and what lies which way; `winds` are the names of the eight ways, the north's first. */
export interface Compass { is: 'compass'; facing: Read<number>; of: Read<readonly CompassMark[]>; winds: readonly string[]; sort: Sort }
/** A blow the player took: from where in the picture (0 the right, a quarter turn down), and how long ago, seconds. */
export interface Harm { is: 'harm'; from: Read<number>; since: Read<number>; sort: Sort }
/** What the player is writing. */
export interface Entry { is: 'entry'; text: Read<string>; /** where the hand is in it */ caret: Read<number>; /** what stands there before anything is written */ hint: string; sort: Sort }
export type Fact = Amount | Thing | Words | Place | Choice | Aim | Acts | Compass | Harm | Entry;

type Of<T, K extends string> = Partial<Omit<T, 'is' | K>>;
export const amount = ( name: string, now: Read<number>, o: Of<Amount, 'name' | 'now'> = {} ): Amount => ( { is: 'amount', name, now, most: 1, low: 0, sort: '', ...o } );
export const thing = ( name: Read<string>, picture: Read<string>, o: Of<Thing, 'name' | 'picture'> = {} ): Thing => ( { is: 'thing', name, picture, sort: '', ...o } );
export const words = ( text: Read<string>, sort: Sort = 'body', o: Of<Words, 'text' | 'sort'> = {} ): Words => ( { is: 'words', text, sort, ...o } );
export const place = ( name: Read<string>, sort: Sort, far?: Read<number> ): Place => ( { is: 'place', name, sort, far } );
export const choice = ( of: Read<readonly Option[]>, chosen: Choice[ 'chosen' ], pick: Choice[ 'pick' ], o: Of<Choice, 'of' | 'chosen' | 'pick'> = {} ): Choice => ( { is: 'choice', of, chosen, pick, sort: '', ...o } );
export const aim = ( spread: Read<number>, fits: Read<boolean> = true, sort: Sort = '' ): Aim => ( { is: 'aim', spread, fits, sort } );
export const acts = ( of: Read<readonly KeyAct[]>, sort: Sort = '' ): Acts => ( { is: 'acts', of, sort } );
export const compass = ( facing: Read<number>, winds: readonly string[], of: Read<readonly CompassMark[]> = [], sort: Sort = '' ): Compass => ( { is: 'compass', facing, of, winds, sort } );
export const harm = ( from: Read<number>, since: Read<number>, sort: Sort = '' ): Harm => ( { is: 'harm', from, since, sort } );
export const entry = ( text: Read<string>, caret: Read<number>, hint: string, sort: Sort = '' ): Entry => ( { is: 'entry', text, caret, hint, sort } );

// ---- where

/** Where something of the world is in the picture now, in units, and how large it looks. */
export interface PictureSpot { x: number; y: number; r: number; /** false behind the eye */ ahead: boolean }
export type Anchor = () => PictureSpot;
export type Side = 'top-left' | 'top' | 'top-right' | 'left' | 'right' | 'bottom-left' | 'bottom' | 'bottom-right';
/** A page's parts: a line at its top, three columns, and a line at its foot; or the whole of it, with the others laid over. */
export type Part = 'top' | 'left' | 'middle' | 'right' | 'foot' | 'whole';
export type Where = { at: 'edge' } | { at: 'page'; part: Part; /** the world stays in sight beside it */ beside: boolean } | { at: 'rim'; side: Side } | { at: 'over'; anchor: Anchor } | { at: 'on'; anchor: Anchor };

/** All round the picture, where it is felt more than it is read: only for the player's own body. */
export const edge: Where = { at: 'edge' };
export const rim = ( side: Side ): Where => ( { at: 'rim', side } );
/** Laid open to be read, while the world waits: as long as anything is said here, nothing else is. */
export const page = ( part: Part, beside = false ): Where => ( { at: 'page', part, beside } );
/** With something of the world, above it; when it leaves the picture, at the edge, pointing to it. */
export const over = ( anchor: Anchor ): Where => ( { at: 'over', anchor } );
/** On the thing itself, wherever it is. */
export const on = ( anchor: Anchor ): Where => ( { at: 'on', anchor } );

// ---- when

/** What a sentence can be asked about itself. */
export interface Asked { /** seconds since something in it changed */ since: number; /** danger has come into something of it */ low: boolean }
export type When = ( asked: Asked ) => boolean;

export const always: When = () => true;
export const when = ( test: () => boolean ): When => () => test();
export const low: When = ( a ) => a.low;
/** For so many seconds after it changed. */
export const changed = ( seconds: number ): When => ( a ) => a.since < seconds;
export const any = ( ...of: When[] ): When => ( a ) => of.some( ( w ) => w( a ) );
export const all = ( ...of: When[] ): When => ( a ) => of.every( ( w ) => w( a ) );
export const not = ( w: When ): When => ( a ) => ! w( a );

export interface Saying { what: readonly Fact[]; when: When; where: Where }

export const say = ( what: Fact | readonly Fact[], when: When, where: Where ): Saying => ( { what: Array.isArray( what ) ? what as readonly Fact[] : [ what as Fact ], when, where } );
