import type { Tool } from './actions.ts';
import type { Perception } from './agent.ts';
import { timeOf } from './clock.ts';
import type { Sim } from './Sim.ts';
import type { Documents, EntityId, Mind, Villager } from './types.ts';

// What an islander's mind keeps: its documents, its intent, its action pool, its diary and notes, and the tools that change them.
//
// What an islander's mind keeps (types.ts Mind), saved with it:
//
// - Three documents it writes about itself, each a question it answers as it likes: who it is
//   (`self`), where it comes from (`origin`), where it is going (`aim`). They start empty; nobody
//   else writes them, the player included, who may read them. That an agent keeps files of its
//   own writing and reads them at each waking is after OpenLife (Masumori et al. 2026,
//   arXiv 2606.31046).
// - What it means to do now (`intent`): words of its own, which the body reads at each decision
//   (brain/Reading.ts). Nothing counts or checks them: the body picks each step itself.
// - The rows of its action pool it has disabled (`disabled`): a row is a content with a kind of
//   action of it, or a whole content; what is disabled is not among the body's options
//   (activities.ts) until it is enabled again.
// - Its diary (`diary`): entries of a few lines (`diary`), each stamped with the tick it was written
//   at, whose day the mind reads beside it; and one account of earlier days (`earlier`), which only
//   the mind makes, by merging the entries of the days up to one it names into it (`merge`): the
//   account it writes replaces the old one and those entries. The diary holds DIARY_MOST
//   characters, the account and the entries together: an entry that does not fit is refused, told
//   with the room left and its own length, and given back word for word unless it is longer than a
//   whole diary (`overran`); nothing merges for it. The mind reads the whole diary at every waking.
// - Its notes (`notes`): a line or two of its own of one content each (a person by id, the player,
//   or a place or thing by its key in the action pool: activities.ts `poolRows`), NOTE_MOST
//   characters each; one written again replaces the old, one written empty is gone, whether or not
//   what it is of is still there; a new one of what is no longer there (the dead, a note's content
//   since gone) is refused as such. The mind reads a note only while what it is of is at hand
//   (`notesNow`).
// - The language model it thinks with, by name; empty, the game's default. Nothing here reads it.
//
// Nothing here chooses what it keeps or when: it writes what it likes, and what it did not write
// down goes with its recent events (senses.ts).
//
// The tools are the mind's (actions.ts Tool `mind`): they run beside whatever the body does and
// take nothing from it. `intend` replaces the intent, `write` one whole document; each has a limit
// of length, which is what makes a mind choose what to keep, and one over it is refused whole, the
// old text kept. A change is an event (events.ts `planned`, `wrote`, `pooled`, `jotted`, `merged`,
// `noted`), and so is one that did not fit (`overran`) or named no row of the pool or nothing to
// note (`misnamed`, `unnoted`), so the islander knows that it did not.

/** the documents, in the order they are read */
export const DOCUMENTS: readonly ( keyof Documents )[] = [ 'self', 'origin', 'aim' ];
/** the most characters a document and an intent hold (first values) */
export const DOCUMENT_MOST = 2000, INTENT_MOST = 600;
/** the most characters the diary holds, its account of earlier days and its entries together, and
 * a note of one content (first values) */
export const DIARY_MOST = 1200, NOTE_MOST = 100;
/** the most characters of notes read at once (first value): see `notesNow` */
export const NOTES_READ_MOST = 400;
/** the content of the player, whom a note may be of */
export const PLAYER = 'player';

/** A new islander's mind: nothing written yet. */
export function newMind(): Mind {

	return { model: '', documents: { self: '', origin: '', aim: '' }, intent: '', disabled: [], diary: { earlier: '', entries: [] }, notes: {} };

}

const length = ( text: string ) => Array.from( text ).length;

/** How many characters a diary holds now, its account and entries together. */
export function diaryLength( diary: Mind[ 'diary' ] ): number {

	return diary.entries.reduce( ( n, e ) => n + length( e.text ), length( diary.earlier ) );

}

// what a mind wrote was too long to keep
function overran( sim: Sim, who: EntityId, reason: string, more: { document?: keyof Documents; memory?: 'diary' | 'merge' | 'note'; about?: string; text?: string; room?: number; size?: number } = {} ): { ok: false; reason: string } {

	sim.emit( { kind: 'overran', tick: sim.state.systems.clock.tick, who, ...more } );
	return { ok: false, reason };

}

const WRITE = { document: { type: 'text' }, text: { type: 'prose' } } as const;

/** `write( { document, text } )`: one of the documents replaced whole. */
export const write: Tool<typeof WRITE> = {
	args: WRITE,
	mind: true,
	start: ( sim, body, { document, text } ) => {

		const which = DOCUMENTS.find( ( id ) => id === document );
		if ( ! which ) return { ok: false, reason: `there is no document called ${ document } (${ DOCUMENTS.join( ', ' ) })` };
		if ( length( text ) > DOCUMENT_MOST ) return overran( sim, body.id, `a document holds ${ DOCUMENT_MOST } characters, and this has ${ length( text ) }`, { document: which } );
		body.mind.documents[ which ] = text;
		sim.emit( { kind: 'wrote', tick: sim.state.systems.clock.tick, who: body.id, document: which } );
		return { ok: true, value: `wrote ${ which }` };

	},
};

const INTEND = { text: { type: 'prose' } } as const;

/** `intend( { text } )`: what the mind tells the body it means to do now, replaced whole (the body
 * reads it at each decision, as the mind's own words: brain/Reading.ts). A change is an event
 * (`planned`); one too long is refused whole (`overran`). */
export const intend: Tool<typeof INTEND> = {
	args: INTEND,
	mind: true,
	start: ( sim, body, { text } ) => {

		if ( length( text ) > INTENT_MOST ) return overran( sim, body.id, `an intent holds ${ INTENT_MOST } characters, and this has ${ length( text ) }` );
		body.mind.intent = text;
		sim.emit( { kind: 'planned', tick: sim.state.systems.clock.tick, who: body.id, text } );
		return { ok: true, value: 'intended' };

	},
};

const DIARY = { text: { type: 'text' } } as const;

/** `diary( { text } )`: an entry added to the diary, stamped with the tick (`jotted`); one the diary
 * has no room for is refused whole, with the room left and its length, and given back unless it is
 * longer than a whole diary (`overran`). */
export const diary: Tool<typeof DIARY> = {
	args: DIARY,
	mind: true,
	start: ( sim, body, { text } ) => {

		const has = diaryLength( body.mind.diary ), size = length( text );
		if ( has + size > DIARY_MOST ) return overran( sim, body.id, `the diary holds ${ DIARY_MOST } characters, has ${ has } and this has ${ size }`, { memory: 'diary', room: DIARY_MOST - has, size, ...size <= DIARY_MOST ? { text } : {} } );
		const tick = sim.state.systems.clock.tick;
		body.mind.diary.entries.push( { tick, text } );
		sim.emit( { kind: 'jotted', tick, who: body.id, text } );
		return { ok: true, value: 'written in the diary' };

	},
};

const MERGE = { through: { type: 'count' }, text: { type: 'prose' } } as const;

/** `merge( { through, text } )`: the diary's entries of the days up to `through` (counted from 1, as
 * the clock's days are; one past today is today) and its account of earlier days replaced by the
 * account given (`merged`); one that leaves the diary over its length changes nothing (`overran`). */
export const merge: Tool<typeof MERGE> = {
	args: MERGE,
	mind: true,
	start: ( sim, body, { through, text } ) => {

		const { tick, startHour } = sim.state.systems.clock, day = Math.min( through, timeOf( tick, startHour ).day );
		const kept = body.mind.diary.entries.filter( ( e ) => timeOf( e.tick, startHour ).day > day );
		const after = diaryLength( { earlier: text, entries: kept } );
		if ( after > DIARY_MOST ) return overran( sim, body.id, `the diary holds ${ DIARY_MOST } characters, and merged it would have ${ after }`, { memory: 'merge' } );
		body.mind.diary = { earlier: text, merged: tick, entries: kept };
		sim.emit( { kind: 'merged', tick, who: body.id, through: day } );
		return { ok: true, value: `merged the diary through day ${ day }` };

	},
};

const NOTE = { about: { type: 'text' }, text: { type: 'prose' } } as const;

/** The contents an islander may write a note of (see the header): the player, and every content of
 * its action pool but itself (activities.ts `poolRows`: the keys without an action). */
export type NotableOf = ( sim: Sim, body: Villager ) => ReadonlySet<string>;

/** `note( { about, text } )`, given what may be noted: the note of one content replaced (`noted`),
 * or removed when the text is empty, a note it has whether or not its content is still there; one
 * of nothing it may note is refused (`unnoted`, `gone` for the dead and a note's content since
 * gone), one too long refused whole (`overran`). */
export function note( notable: NotableOf ): Tool<typeof NOTE> {

	return {
		args: NOTE,
		mind: true,
		start: ( sim, body, { about, text } ) => {

			const tick = sim.state.systems.clock.tick, had = Object.hasOwn( body.mind.notes, about );
			if ( ! notable( sim, body ).has( about ) && ! ( had && text === '' ) ) {

				const gone = had || sim.state.systems.life.dead.some( ( d ) => d.id === about );
				sim.emit( gone ? { kind: 'unnoted', tick, who: body.id, about, gone: true } : { kind: 'unnoted', tick, who: body.id, about } );
				return { ok: false, reason: gone ? `${ about } is no longer there` : `there is nothing called ${ about } to note` };

			}
			if ( length( text ) > NOTE_MOST ) return overran( sim, body.id, `a note holds ${ NOTE_MOST } characters, and this has ${ length( text ) }`, { memory: 'note', about } );
			if ( text === '' ) delete body.mind.notes[ about ];
			else body.mind.notes[ about ] = { text, tick };
			sim.emit( text === '' ? { kind: 'noted', tick, who: body.id, about, cleared: true } : { kind: 'noted', tick, who: body.id, about } );
			return { ok: true, value: `noted ${ about }` };

		},
	};

}

/** The notes an islander reads now, from what it perceives and the contents of what it can do where
 * it stands (`here`): those of what is at hand, nearest first and, as near, the latest written
 * first; then of whoever is in what it has still to read, the latest message first; as many whole
 * notes as NOTES_READ_MOST characters hold. At hand is a thing it carries (nearest of all), a place
 * it stands at (by its own key, and a resource of the land by its kind's too) and what else it can
 * do something with there (as near as the nearest place it stands at), and a person in sight, each as
 * near as it is (`seen` is nearest first); in what it has to read, whoever wrote a message it has
 * not read, and whoever such a message names. */
export function notesNow( p: Perception, here: readonly string[] ): { about: string; text: string; tick: number }[] {

	const me = p.self.id, near = new Map<string, number>(), put = ( key: string, d: number ) => near.set( key, Math.min( d, near.get( key ) ?? Infinity ) );
	const index = ( place: string ) => Math.max( 0, p.seen.findIndex( ( s ) => s.place === place ) );
	for ( const item of Object.keys( p.body.bag ) ) put( item, - 1 );
	for ( const { place } of p.atHand ) {

		const s = p.seen.find( ( one ) => one.place === place );
		put( place, index( place ) );
		if ( s && s.kind !== 'pile' && s.kind !== 'person' ) put( s.kind, index( place ) );

	}
	const standing = Math.min( ...p.atHand.map( ( { place } ) => index( place ) ) );
	p.seen.forEach( ( s, i ) => s.kind === 'person' && ! s.far && put( s.place, i ) );
	// (a person is as near as it is seen, whatever can be done with it)
	for ( const key of here ) if ( ! near.has( key ) && ! Object.hasOwn( p.names, key ) ) put( key, standing );
	const order = [ ...near.keys() ].filter( ( key ) => p.mind.notes[ key ] ).sort( ( a, b ) => near.get( a )! - near.get( b )! || p.mind.notes[ b ].tick - p.mind.notes[ a ].tick );
	const add = ( key: string ) => ! order.includes( key ) && order.push( key );
	const unread = p.chat.flatMap( ( c ) => c.shown.filter( ( m ) => m.n > c.read && m.from !== me && m.reaction === undefined ) ).sort( ( a, b ) => b.tick - a.tick || b.n - a.n );
	for ( const m of unread ) {

		if ( m.from !== 'island' ) add( m.from );
		if ( Array.isArray( m.at ) ) for ( const who of m.at ) if ( who !== me ) add( who );

	}
	const out: { about: string; text: string; tick: number }[] = [];
	let read = 0;
	for ( const about of order ) {

		const n = p.mind.notes[ about ];
		if ( ! n ) continue;
		if ( read + length( n.text ) > NOTES_READ_MOST ) break;
		read += length( n.text );
		out.push( { about, ...n } );

	}
	return out;

}

const POOL = { rows: { type: 'list' } } as const;

/** The rows of an islander's action pool as it perceives them now (activities.ts `poolRows`). */
export type PoolOf = ( sim: Sim, body: Villager ) => ReadonlySet<string>;

/** `disable( { rows } )` and `enable( { rows } )`, given how to read an islander's pool: rows of its
 * action pool, each a content's key alone (all it offers) or with a kind of action of it
 * ('chest1 deposit'), taken out of what its body may choose from, or put back (activities.ts).
 * Only rows the pool has are taken: one it does not have is refused, and that is an event
 * (`misnamed`) the mind reads with the names it could have meant; the rest are changed, an event
 * (`pooled`). A whole content enabled has its rows disabled one by one enabled with it. */
export function pooled( on: boolean, poolOf: PoolOf ): Tool<typeof POOL> {

	return {
		args: POOL,
		mind: true,
		start: ( sim, body, { rows } ) => {

			const named = [ ...new Set( rows.map( ( row ) => row.trim() ).filter( Boolean ) ) ];
			if ( named.length === 0 ) return { ok: false, reason: 'no row of the pool is named' };
			const pool = poolOf( sim, body ), given = named.filter( ( row ) => pool.has( row ) ), wrong = named.filter( ( row ) => ! pool.has( row ) );
			const tick = sim.state.systems.clock.tick;
			if ( wrong.length > 0 ) sim.emit( { kind: 'misnamed', tick, who: body.id, rows: wrong, on } );
			if ( given.length === 0 ) return { ok: false, reason: `the pool has no row ${ wrong.join( ', ' ) }` };
			// (a content enabled whole: its rows with it)
			const kept = body.mind.disabled.filter( ( row ) => ! given.includes( row ) && ! ( on && given.some( ( content ) => row.startsWith( `${ content } ` ) ) ) );
			body.mind.disabled = on ? kept : [ ...kept, ...given ];
			sim.emit( { kind: 'pooled', tick, who: body.id, rows: given, on } );
			return wrong.length > 0 ? { ok: false, reason: `${ on ? 'enabled' : 'disabled' } ${ given.join( ', ' ) }; the pool has no row ${ wrong.join( ', ' ) }` } : { ok: true, value: `${ on ? 'enabled' : 'disabled' } ${ given.join( ', ' ) }` };

		},
	};

}
