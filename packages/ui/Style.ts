// What a style is: how each kind of sentence is drawn, and what is seen of what happens to it.
//
// A style gets a group of facts said together, each with its life (what has just happened to it,
// eased), and gives back a block: how large it is, and how to draw it from its corner. Where the
// block goes, whether it is said at all, what is under it and whom it would cover are the system's.
import { read, type Amount, type Choice, type Fact, type Option, type Spot, type Thing, type Where } from './Say.ts';
import type { Box, Colour, Pen } from './Pen.ts';
import type { View } from './View.ts';

/** What has happened to something said, each 0..1 and eased unless it says otherwise. A style reads these and keeps nothing. */
export class Life {

	/** it is being said: rises as it comes, falls as it goes */
	here = 0;
	/** seconds it has been said, and seconds since it changed */
	age = 0;
	since = 99;
	/** seconds its words have been written for: those that come before the last were read stand whole at once */
	written = 99;
	/** the pointer is on it; it is the one chosen */
	pointed = 0;
	chosen = 0;
	/** 1 as it is refused, then dying away; and why it was */
	refused = 0;
	why = '';
	/** how far it has been held down, for what is slow to take; and it is the player's, coming true over a second */
	press = 0;
	had = 0;
	/** the thing here is being carried; what is carried may be put here, or may not */
	held = 0;
	open = 0;
	shut = 0;
	/** 1 as it falls or rises, then dying away */
	fell = 0;
	rose = 0;
	/** running out; and it is the most urgent of all, the one that may call */
	low = 0;
	calls = 0;
	/** what there is now, and what there was a moment ago, following it down: numbers, not eased 0..1 */
	now = NaN;
	was = NaN;
	/** for what is weighed against something: 1 when it is all on this side, -1 when all is on the other */
	tips = 0;
	/** what it would come to, following what is pointed at; `now` when nothing would change it */
	would = NaN;
	/** what is said now, for words; what leaves keeps what it said last */
	text = '';
	last = '';
	/** the picture of a thing, likewise */
	picture = '';
	/** what a choice offers, kept likewise; and each one's own life, by id */
	options: readonly Option[] = [];
	readonly of = new Map<string, Life>();

}

export interface Group { facts: readonly Fact[]; lives: readonly Life[]; life: Life; where: Where; about: string; /** what it goes with, where it is in the picture now */ spot: Spot | null; /** out of the picture, and which way: an angle */ away: number | null; /** what is seen of what is larger than its place */ view: View; /** the name under which the pointer finds an option of a choice */ take: ( fact: Choice, id: string ) => string; /** and an amount that may be set, drawn from `x` on, so long */ slide: ( fact: Amount, x: number, long: number ) => string }
export interface Block { w: number; h: number; /** draws it from its upper left corner */ draw( x: number, y: number ): void; /** the point of it that stands on what it goes with, from its corner; above it otherwise */ pin?: readonly [ number, number ]; /** other points that would do as well, when others stand in the way */ pins?: readonly ( readonly [ number, number ] )[]; /** it lets others stand on it */ open?: boolean }

/** Told once: what happened just now. */
export interface Told { text: string; /** `plain`, `good`, `bad`; `hit` for the player's own blow */ sort: string; /** seconds since, and how long it stays */ age: number; stays: number; picture?: string; /** where, for what is told in the world */ spot?: Spot }

export interface Style {
	name: string;
	/** how far from the picture's edges the groups on the rim stand, units */
	rim: readonly [ number, number ];
	/** the space between groups on one side */
	gap: number;
	block( pen: Pen, group: Group, clock: number ): Block;
	/** a list of what was told lately, the newest last */
	told( pen: Pen, told: readonly Told[] ): Block;
	/** what is told in the world or at the eye */
	blow( pen: Pen, told: Told, x: number, y: number ): void;
	/** the world while a page lies open: the colour it goes to, and how far */
	still: Colour;
	/** beside a window: there is more than it shows, and this share of it from here on is seen; `on` when the pointer is on it */
	more( pen: Pen, window: Box, from: number, share: number, on: number ): void;
	/** what is being carried, at the pointer */
	carried( pen: Pen, thing: Thing, x: number, y: number, clock: number ): void;
	/** the pointer itself */
	pointer( pen: Pen, x: number, y: number, on: number, clock: number ): void;
}

const NOTHING: Block = { w: 0, h: 0, draw: () => {} };
/** One under another. `align`: 0 to the left, 0.5 in the middle, 1 to the right. */
export function column( blocks: readonly ( Block | null )[], gap = 6, align = 0 ): Block {

	const of = blocks.filter( ( b ): b is Block => !! b && b.h > 0 ), w = Math.max( 0, ...of.map( ( b ) => b.w ) ), h = of.reduce( ( s, b ) => s + b.h + gap, - gap );
	return of.length ? { w, h, draw: ( x, y ) => { for ( const b of of ) { b.draw( x + ( w - b.w ) * align, y ); y += b.h + gap; } } } : NOTHING;

}
/** One beside another. `align`: 0 at the top, 0.5 in the middle, 1 at the foot. */
export function row( blocks: readonly ( Block | null )[], gap = 10, align = 0.5 ): Block {

	const of = blocks.filter( ( b ): b is Block => !! b && b.w > 0 ), h = Math.max( 0, ...of.map( ( b ) => b.h ) ), w = of.reduce( ( s, b ) => s + b.w + gap, - gap );
	return of.length ? { w, h, draw: ( x, y ) => { for ( const b of of ) { b.draw( x, y + ( h - b.h ) * align ); x += b.w + gap; } } } : NOTHING;

}
/** An amount in figures; a share of one has none, its bar says it. */
export function figures( f: Amount, l: Life ): string {

	const most = read( f.most );
	return most === 1 ? '' : String( Math.round( l.now * most ) );

}
/** Where each of a tree stands, in places: how many steps from its root, how far across, and how many ends it carries. What comes after several stands over the first of them. */
export function tree( of: readonly Option[] ): { at: ReadonlyMap<string, { deep: number; across: number; load: number }>; deep: number; wide: number } {

	const at = new Map<string, { deep: number; across: number; load: number }>(), by = new Map( of.map( ( o ) => [ o.id, o ] ) );
	const deep = ( id: string ): number => Math.max( - 1, ...( by.get( id )?.after ?? [] ).map( deep ) ) + 1;
	let ends = 0;
	const stand = ( o: Option ): { across: number; load: number } => {

		const over = of.filter( ( q ) => q.after?.[ 0 ] === o.id ).map( stand );
		const here = over.length ? { across: over.reduce( ( t, q ) => t + q.across, 0 ) / over.length, load: over.reduce( ( t, q ) => t + q.load, 0 ) } : { across: ends ++, load: 1 };
		at.set( o.id, { ...here, deep: deep( o.id ) } );
		return here;

	};
	of.filter( ( o ) => ! o.after?.length ).forEach( stand );
	return { at, deep: Math.max( 0, ...[ ...at.values() ].map( ( p ) => p.deep + 1 ) ), wide: ends };

}
export const space = ( w: number, h: number ): Block => ( { w, h, draw: () => {} } );

export const clamp = ( x: number, a = 0, b = 1 ): number => Math.min( b, Math.max( a, x ) );
export const ease = ( a: number, b: number, x: number ): number => { const t = clamp( ( x - a ) / ( b - a ) ); return t * t * ( 3 - 2 * t ); };
