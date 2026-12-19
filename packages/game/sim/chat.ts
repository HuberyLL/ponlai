import type { Tool } from './actions.ts';
import type { SimEvent, SimEventKind } from './events.ts';
import { buildingOf } from './buildings.ts';
import { itemKind, reactionKind } from './registry.ts';
import { isAware, placeNames } from './senses.ts';
import type { Sim } from './Sim.ts';
import type { Attachment, ChatGroup, ChatMessage, EntityId, Member, SimSystems, Vec2, Villager } from './types.ts';

// The chats: the one way words pass, written and read, between the player and the islanders.
//
// Words are written in chats, never said aloud, and reach whoever is in the chat wherever they are
// (the design: the player and the islanders talk in a group chat, 传音). There is one chat of
// everyone (ISLAND: the player and every islander, named after the island: SimSystems.names), and
// one of the player with each islander (`directId`), made by its first message. A chat is its
// members and its messages, so more of them (islanders' own, smaller groups) are more entries of the
// same shape.
//
// - A message (types.ts ChatMessage) is numbered, every chat's together, and once posted it stays as
//   it is: what is posted later comes after it. Its words, whom it mentions (islanders, and the
//   player in an islander's message; `all`: every member) and a thing of the world it carries
//   (`with`: a person, a kind of item, a place, named as it was told apart then: `names`). A
//   mention without words is a nudge. A reaction is a message of its own on an earlier one (its kind
//   a registered one: registry.ts ReactionDef; the core knows none by name), so a chat only ever
//   grows at its end, and every islander reads it alike (brain/Reading.ts, brain/Models.ts).
// - What happened on the island that everyone is to know is posted by the island itself
//   (ISLAND_POSTS: the player's marks and blueprints, a building built, a fire gone out, a death),
//   with the event by value.
// - Each islander keeps how far it has read each chat (types.ts ChatReader): the number of the last
//   message it read. Its mind reads all of it when it thinks (Sim.ts `think`), and what others
//   wrote since is unread (`unreadOf`). Someone asleep reads nothing: what comes
//   meanwhile waits, unread.
// - Who knows of a message, and when (`reach`): an islander asleep, none; one the player wrote to (a
//   message in their own chat, one that mentions them or everyone, a nudge) has its mind asked at
//   once (Wake `mind`, `spoken-to`), with the others the same message calls in the order drawn; any
//   other message, an islander's that mentions them included, has its body decide (Wake `due`),
//   which perceives how many it has not read, from whom and whether one mentions it (agent.ts
//   Perception `chat`), never their words, and may choose to think. A reaction reaches nobody: it
//   is read with the chat. Who writes when, one at a time, is Sim.ts `wakeMinds`; only someone's
//   message voids a thought under way (Sim.ts `think`), not what the island posts nor a reaction.
// - The player's words are held while the player is writing (`typing`, which the page tells) and
//   until QUIET game seconds have passed since the last of them, then delivered together
//   (`stepChat`), so words written in a row are read in one go. An islander's message is posted
//   the moment its mind's answer is acted on.
// - Past KEEP_MOST messages a chat drops its oldest, down to where reading starts, so a save does
//   not grow without end; what is read is the last READ_MOST at most, from a point that moves on
//   READ_CUT at a time (`shownOf`), so what was read before reads the same until it moves.

/** the chat of everyone */
export const ISLAND = 'island';
/** the game seconds the player's words wait after the last of them before they are delivered (three
 * seconds on screen: a pause between messages written in a row; first value) */
export const QUIET = 180;
/** the most messages of a chat read at once, and the step the first of them moves by (first values) */
export const READ_MOST = 160, READ_CUT = 80;
/** the most characters a message holds (first value) */
export const MESSAGE_MOST = 500;
/** the most messages a chat keeps */
const KEEP_MOST = 2 * READ_MOST;
/** what happened on the island that the island itself posts in the chat of everyone */
export const ISLAND_POSTS: ReadonlySet<SimEventKind> = new Set( [ 'placed', 'marked', 'unmarked', 'built', 'stopped', 'died' ] );
/** A new game's chats: the chat of everyone, empty. */
export function newChats(): SimSystems[ 'chat' ] {

	return { count: 0, groups: [ { id: ISLAND, members: 'all', messages: [], dropped: 0 } ], held: [], quiet: 0 };

}

/** The id of the chat of the player with an islander. */
export const directId = ( who: EntityId ): string => `player:${ who }`;

/** The islander a chat is the player's own with, or null. */
export const directWith = ( group: string ): EntityId | null => group.startsWith( 'player:' ) ? group.slice( 7 ) : null;

/** A chat by its id: an islander's own with the player whether or not it was written in yet (made
 * once it is: `post`); undefined for none. */
export function chatOf( sim: Sim, id: string ): ChatGroup | undefined {

	const found = sim.state.systems.chat.groups.find( ( g ) => g.id === id );
	if ( found ) return found;
	const who = directWith( id );
	return who !== null && sim.villager( who ) ? { id, members: [ 'player', who ], messages: [], dropped: 0 } : undefined;

}

/** Whether someone is in a chat. */
export function isMember( sim: Sim, group: ChatGroup, who: Member ): boolean {

	return group.members === 'all' ? who === 'player' || sim.villager( who ) !== undefined : group.members.includes( who );

}

/** The chats an islander is in, the chat of everyone first, each of its own with the player
 * whether or not written in yet. */
export function chatsOf( sim: Sim, v: Villager ): ChatGroup[] {

	const all = sim.state.systems.chat.groups.filter( ( g ) => isMember( sim, g, v.id ) ), own = chatOf( sim, directId( v.id ) );
	// (none for one who died: an answer that comes for them after finds no chat of theirs)
	if ( own && ! all.includes( own ) ) all.push( own );
	return all;

}

/** The ids of the chats an islander is in that another islander is in too: those it waits its turn
 * to write in (Sim.ts `wakeMinds`). */
export function sharedChats( sim: Sim, v: Villager ): string[] {

	return chatsOf( sim, v ).filter( ( g ) => sim.state.villagers.some( ( o ) => o !== v && isMember( sim, g, o.id ) ) ).map( ( g ) => g.id );

}

/** The number of a chat's last message (0: none). */
export const lastOf = ( group: ChatGroup ): number => group.messages.at( - 1 )?.n ?? 0;

/** A chat's messages that are read, the last READ_MOST at most, from a point that moves READ_CUT at
 * a time (see the header). */
export function shownOf( group: ChatGroup ): ChatMessage[] {

	const total = group.dropped + group.messages.length;
	const start = total <= READ_MOST ? 0 : Math.ceil( ( total - READ_MOST ) / READ_CUT ) * READ_CUT;
	return group.messages.slice( Math.max( 0, start - group.dropped ) );

}

/** What an islander has not read of a chat: the messages others posted since the last it read
 * (reactions are read with the chat, never counted). */
export function unreadOf( v: Villager, group: ChatGroup ): ChatMessage[] {

	const read = v.chat.read[ group.id ] ?? 0;
	return group.messages.filter( ( m ) => m.n > read && m.from !== v.id && m.reaction === undefined );

}

/** Whether a message is the player's to an islander: in their own chat, mentioning them or everyone,
 * or a nudge. */
export function callsOn( m: ChatMessage, who: EntityId ): boolean {

	return m.from === 'player' && m.reaction === undefined && ( m.group === directId( who ) || m.at === 'all' || ( m.at?.includes( who ) ?? false ) );

}

/** The islanders who have read a message, in the order of the roll (for the interface). */
export function readBy( sim: Sim, m: ChatMessage ): EntityId[] {

	const group = chatOf( sim, m.group );
	return group ? sim.state.villagers.filter( ( v ) => v.id !== m.from && isMember( sim, group, v.id ) && ( v.chat.read[ m.group ] ?? 0 ) >= m.n ).map( ( v ) => v.id ) : [];

}

/** What a message carries of the world, from an id: an islander, a kind of item or a place (a
 * building, a resource of the land, a pile); null for none of those. */
export function attachmentOf( sim: Sim, id: string ): Attachment | null {

	if ( sim.villager( id ) ) return { kind: 'person', id };
	if ( itemKind( id ) ) return { kind: 'item', id };
	return whereIs( sim, { kind: 'place', id } ) ? { kind: 'place', id } : null;

}

/** Where on the island what a message carries is now (for the interface: a person, a place); null
 * for a kind of item, or a person or place no longer there. */
export function whereIs( sim: Sim, a: Attachment ): Vec2 | null {

	if ( a.kind === 'person' ) {

		const v = sim.villager( a.id );
		return v ? { ...v.pos } : null;

	}
	if ( a.kind === 'item' ) return null;
	const b = buildingOf( sim.state, a.id ) ?? sim.state.piles.find( ( p ) => p.id === a.id ), r = b ? undefined : sim.resources.get( a.id );
	return b ? { x: b.x, z: b.z } : r ? { x: r.x, z: r.z } : null;

}

/** Where on the island a message is about: what it carries, else for an island's message the
 * building, resource or one who died it tells of (for the interface: a mark has its place). */
export function placeOfMessage( sim: Sim, m: ChatMessage ): Vec2 | null {

	if ( m.with ) return whereIs( sim, m.with );
	const e = m.event;
	if ( ! e ) return null;
	if ( e.kind === 'died' ) return { ...e.at };
	if ( 'building' in e ) return whereIs( sim, { kind: 'place', id: e.building } );
	if ( 'place' in e ) return whereIs( sim, { kind: 'place', id: e.place } );
	return null;

}

/** The words of a message, checked: whom it mentions are members of its chat other than the writer,
 * and a message has words or mentions someone; why not, else null. */
function refusal( sim: Sim, group: ChatGroup | undefined, from: Member, words: string | undefined, at: EntityId[] | 'all' | undefined ): string | null {

	if ( ! group ) return 'there is no such chat';
	if ( ! isMember( sim, group, from ) ) return `${ from } is not in ${ group.id }`;
	if ( Array.isArray( at ) ) for ( const id of at ) if ( id === from || ( id !== 'player' && ! sim.villager( id ) ) || ! isMember( sim, group, id ) ) return `${ id } is nobody in ${ group.id } to mention`;
	if ( ( words ?? '' ) === '' && at === undefined ) return 'a message has words, or mentions someone';
	return null;

}

/** What a message holds beside its number, its chat and its writer: words, mentions, what it
 * carries. */
export interface Writing { words?: string; at?: Member[] | 'all'; with?: string }

// a message of someone's, before it is numbered
function draft( sim: Sim, group: string, from: Member, w: Writing ): Omit<ChatMessage, 'n'> | string {

	const chat = chatOf( sim, group ), words = w.words?.trim();
	if ( words !== undefined && Array.from( words ).length > MESSAGE_MOST ) return `a message holds ${ MESSAGE_MOST } characters, and this has ${ Array.from( words ).length }`;
	const refused = refusal( sim, chat, from, words, w.at );
	if ( refused ) return refused;
	const carried = w.with === undefined ? null : attachmentOf( sim, w.with );
	if ( w.with !== undefined && ! carried ) return `there is nothing called ${ w.with } to show`;
	const m: Omit<ChatMessage, 'n'> = { group, tick: sim.state.systems.clock.tick, from };
	if ( words ) m.words = words;
	if ( w.at !== undefined ) m.at = w.at;
	if ( carried ) m.with = carried;
	return m;

}

/** The player writes in a chat (the one of everyone, or theirs with an islander): held until the
 * player is quiet (see the header). Null when written, else why not. */
export function writeAsPlayer( sim: Sim, group: string, w: Writing ): string | null {

	const m = draft( sim, group, 'player', w );
	if ( typeof m === 'string' ) return m;
	const chat = sim.state.systems.chat;
	chat.held.push( { n: 0, ...m } );
	chat.quiet = QUIET;
	return null;

}

/** An islander writes in a chat it is in: posted at once. The message, else why not. */
export function writeAsIslander( sim: Sim, v: Villager, group: string, w: Writing ): ChatMessage | string {

	const m = draft( sim, group, v.id, w );
	return typeof m === 'string' ? m : post( sim, m );

}

/** An islander reacts to a message of a chat it is in, with a registered kind of reaction: posted
 * at once. The reaction, else why not. */
export function react( sim: Sim, v: Villager, to: number, kind: string ): ChatMessage | string {

	if ( ! reactionKind( kind ) ) return `there is no reaction called ${ kind }`;
	const group = chatsOf( sim, v ).find( ( g ) => g.messages.some( ( m ) => m.n === to && m.reaction === undefined ) );
	if ( ! group ) return `there is no message ${ to } in a chat ${ v.id } is in`;
	return post( sim, { group: group.id, tick: sim.state.systems.clock.tick, from: v.id, reaction: { to, kind } } );

}

/** A message posted: numbered, at the end of its chat (made by its first message), told (events.ts
 * `said`, `reacted`; none for the island's own: its event was told), and reaching those in the chat
 * (`reach`). */
export function post( sim: Sim, m: Omit<ChatMessage, 'n'> ): ChatMessage {

	const chat = sim.state.systems.chat, systems = chat.groups;
	let group = systems.find( ( g ) => g.id === m.group );
	if ( ! group ) systems.push( group = chatOf( sim, m.group )! );
	const message: ChatMessage = { n: ++ chat.count, ...m };
	// (a place it carries is named as it was told apart as it was written: events.ts Named)
	const names = m.with?.kind === 'place' ? placeNames( sim, [ m.with.id ] ) : undefined;
	if ( names ) message.names = names;
	group.messages.push( message );
	if ( group.messages.length > KEEP_MOST ) {

		const keep = shownOf( group ), gone = group.messages.length - keep.length;
		group.messages = keep;
		group.dropped += gone;

	}
	const { tick } = message;
	if ( message.reaction ) sim.emit( { kind: 'reacted', tick, who: m.from as Member, group: group.id, n: message.n, to: message.reaction.to, reaction: message.reaction.kind } );
	else if ( m.from !== 'island' ) sim.emit( { kind: 'said', tick, who: m.from, group: group.id, n: message.n, ...m.words !== undefined && { words: m.words }, ...m.at !== undefined && { at: m.at }, ...m.with !== undefined && { with: m.with } } );
	reach( sim, group, message );
	return message;

}

// who knows of a message posted (see the header)
function reach( sim: Sim, group: ChatGroup, m: ChatMessage ): void {

	if ( m.reaction ) return;
	const called: Villager[] = [];
	for ( const v of sim.state.villagers ) {

		if ( v.id === m.from || ! isMember( sim, group, v.id ) || ! isAware( v ) ) continue;
		if ( callsOn( m, v.id ) && sim.agent?.think ) called.push( v );
		else v.wake.due = true;

	}
	// (those one message calls on together wait in an order drawn, so no one always writes first)
	const draws = called.map( ( v ) => ( { v, at: sim.random() } ) ).sort( ( a, b ) => a.at - b.at ), tick = sim.state.systems.clock.tick;
	for ( const [ k, { v } ] of draws.entries() ) sim.callMind( v, 'spoken-to', tick + ( k + 1 ) / ( draws.length + 1 ) );

}

/** Something that happened that everyone is to know, posted by the island in the chat of everyone
 * (ISLAND_POSTS). */
export function postHappening( sim: Sim, e: SimEvent ): void {

	if ( ISLAND_POSTS.has( e.kind ) ) post( sim, { group: ISLAND, tick: e.tick, from: 'island', event: e } );

}

/** Each tick, and for the time a paused frame stands for (`seconds`): the player's words held are
 * delivered once the player is quiet (see the header). */
export function stepChat( sim: Sim, seconds = 1 ): void {

	const chat = sim.state.systems.chat;
	if ( chat.held.length === 0 ) return;
	chat.quiet = sim.typing ? QUIET : chat.quiet - seconds;
	if ( chat.quiet > 0 ) return;
	const held = chat.held;
	chat.held = [];
	chat.quiet = 0;
	// (words for someone who has died since are no longer anyone's to read, nor is a mention of them)
	for ( const { n: _, ...m } of held ) {

		if ( ! chatOf( sim, m.group ) ) continue;
		if ( Array.isArray( m.at ) ) m.at = m.at.filter( ( id ) => sim.villager( id ) );
		if ( m.at?.length === 0 ) delete m.at;
		if ( m.words !== undefined || m.at !== undefined ) post( sim, m );

	}

}

/** A new islander's: everything posted before it came counts as read. */
export function newReader( sim: Sim ): Villager[ 'chat' ] {

	return { read: Object.fromEntries( sim.state.systems.chat.groups.filter( ( g ) => g.members === 'all' ).map( ( g ) => [ g.id, lastOf( g ) ] ) ) };

}

const SEND = { chat: { type: 'text' }, words: { type: 'text', optional: true }, at: { type: 'audience', optional: true }, with: { type: 'text', optional: true } } as const;

/** `send( { chat, words?, at?, with? } )`: the mind writes a message in a chat it is in, posted at
 * once (`writeAsIslander`). */
export const send: Tool<typeof SEND> = {
	args: SEND,
	mind: true,
	start: ( sim, body, { chat, ...w } ) => {

		const m = writeAsIslander( sim, body, chat, w );
		return typeof m === 'string' ? { ok: false, reason: m } : { ok: true, value: `posted ${ m.n }` };

	},
};

const REACT = { message: { type: 'count' }, reaction: { type: 'text' } } as const;

/** `react( { message, reaction } )`: the mind puts a reaction on a message of a chat it is in. */
export const reaction: Tool<typeof REACT> = {
	args: REACT,
	mind: true,
	start: ( sim, body, { message, reaction: kind } ) => {

		const m = react( sim, body, message, kind );
		return typeof m === 'string' ? { ok: false, reason: m } : { ok: true, value: `reacted ${ m.n }` };

	},
};
