import { act } from './agent.ts';
import type { Agent, ToolCall } from './agent.ts';
import { EARSHOT } from './chat.ts';
import type { SimEvent } from './events.ts';
import { distance } from './maths.ts';
import { isAware } from './senses.ts';
import type { Sim } from './Sim.ts';
import type { EntityId, Member, MindReason, Recent, Villager } from './types.ts';

// Talks: words said open one, in which the minds of those present answer each other, a line at a time.
//
// Words said out loud are answered by the minds of those who heard them, with no step of the body in
// between, until nobody has anything more to say or they went to do something. An agent that takes
// part in talks has a question of its own for it (agent.ts Agent `talk`); without one, words said
// have the bodies decide, as everything else that happens does (senses.ts, chat.ts).
//
// - Who is in it. An islander's words open a talk between them and everyone who hears them, those
//   they were said to and those who only overhear (chat.ts `hearersOf`); words nobody but the player
//   hears open none. The player's words open one with the islanders they are said to: those who also
//   hear each other in one, the others each in their own. A line said in a talk brings in whoever
//   hears it and is in none; one who speaks where there is a talk within hearing joins it. One heard
//   by those of another talk is a line of that one too where it is said to them. An islander is in
//   one talk at a time.
// - A beat. Everyone in the talk is asked at once, from the same state of the world, to say a line,
//   to say nothing for now, or to stop talking and go; nothing is acted on until every answer is
//   there, so which came first is nothing. One line of them all is said: that of whom the last line
//   was said to; else of any of the others; else that of who spoke last, going on (one drawn, where
//   there are several). The lines of the others are lost: they never happened, and nobody remembers
//   them. One who wanted to say something and go, and was not the one, is still there, and is asked
//   again.
// - Its end. It ends when nobody says a line in a beat, when fewer than two are left (the player is
//   one of them once they spoke in it), and at LINES_MOST lines, which is a safeguard and not how a
//   talk is meant to end: how each ended is an event for whoever looks into it (`parted`), which no
//   islander knows of. Those left read who went (events.ts `left`).
// - Afterwards. Whoever is in a talk has had its mind called (Wake `mind`) as it joined, and is only
//   held back while the talk lasts. So however it leaves (it went, the talk ended, a saved game was
//   loaded), nothing has to be brought back: the mind thinks when its turn comes, with all that was
//   said among what happened to it, may write its plan, and the body then decides. One who answered in
//   the talk says nothing in that thought (`talked`: agent.ts, Sim.ts `think`): it had its say, and
//   words said now would open the next talk with the same people, before any of them did what they said
//   they would. A talk is therefore no part of the state and is not saved: a loaded game has none, and
//   everyone who was in it thinks.
// - The body meanwhile. It chooses nothing new. It stands where it is and finishes what is in its hands
//   there; a walk, and the next step of what it set out to do, wait (activities.ts). A line takes no
//   time of its own beyond what its answer took. Needs, health and warmth run on, and what comes over
//   the body (thirst, cold) reaches the mind at the next beat as what has just happened, so it can
//   choose to go.
// - Words that land while a beat is being answered (the player's, those of someone who comes up) make
//   its answers void, as they do a thought (Sim.ts `think`): everyone is asked again with them once
//   the answers are in. A beat waits while one of the talk is still thinking by itself, whose
//   words would do the same. One whose answer failed said nothing in that beat, and once out of the
//   talk its mind is asked after a while, as after a thought that failed.
// - One who went is not brought back by what they still overhear of the talk, only by speaking.
// - While the game is paused only the talks the player spoke in go on: the player's words are
//   answered in a pause (Session.ts), and the islanders' own talk is of the world that stands still.

/** the most lines a talk has, a safeguard (see the header; first value) */
export const LINES_MOST = 14;

/** Whether a mind is asked only because a talk it answered in is over: it says nothing then (see the
 * header). A thought asked for without a reason (from outside) is none of those. */
export const isTalkedOut = ( why: readonly MindReason[] ) => why.length > 0 && why.every( ( w ) => w === 'talked' );

/** What an agent is told of a talk beside what the islander perceives: whether it is asked in it for
 * the first time, and how many of the last things the islander remembers (Perception `recent`) are
 * new: at first those since the talk's first line that it heard, then those since it was last asked. */
export interface InTalk { first: boolean; since: number }

/** How a talk ended: nobody said a line, fewer than two were left, or LINES_MOST. */
export type TalkEnd = 'quiet' | 'left' | 'most';

/** The answers of a beat as they come, by islander (the line it would say, as the arguments of
 * `speak`, and whether it goes), how many are still to come, and whether words said since void them. */
interface Beat { answers: Map<EntityId, { line?: unknown; goes: boolean }>; waits: number; void: boolean }

interface Talk {
	/** the agent its minds are asked of */
	agent: Agent;
	/** those in it now, each with the first line of it they heard, the last thing they had read
	 * when they were last asked, and whether they answered yet */
	members: Map<EntityId, { heard: Recent; read?: Recent; answered?: true }>;
	/** those who went, and everyone who was ever in it */
	went: Set<EntityId>;
	all: Set<EntityId>;
	/** whether the player spoke in it */
	player: boolean;
	lines: number;
	last: { who: Member; to: readonly Member[] };
	/** the beat being answered */
	beat: Beat | null;
}

type Said = Extract<SimEvent, { kind: 'said' }>;

export class Talks {

	private readonly sim: Sim;
	private talks: Talk[] = [];

	constructor( sim: Sim ) {

		this.sim = sim;

	}

	/** Whether an islander is in a talk now. */
	has( id: EntityId ): boolean {

		return this.of( id ) !== undefined;

	}

	private of( id: EntityId ): Talk | undefined {

		return this.talks.find( ( talk ) => talk.members.has( id ) && talk.agent === this.sim.agent );

	}

	/** Words were said (chat.ts): a line of the talk they belong to, or the first of a new one. */
	said( e: Said ): void {

		const { sim } = this;
		if ( ! sim.agent?.talk || e.words === undefined ) return;
		const heard = e.heard.map( ( id ) => sim.villager( id )! );
		if ( e.who === 'player' ) return this.byPlayer( e, heard );
		if ( heard.length === 0 && ! this.has( e.who ) ) return;
		// (a talk the speaker is in, else one within hearing: of someone it speaks to before the others)
		const near = heard.filter( ( v ) => this.has( v.id ) ), to = near.find( ( v ) => e.to.includes( v.id ) ) ?? near[ 0 ];
		const talk = this.of( e.who ) ?? ( to ? this.of( to.id )! : this.open() );
		talk.went.delete( e.who );
		this.join( talk, sim.villager( e.who )!, e );
		for ( const v of heard ) if ( ! talk.went.has( v.id ) ) this.join( talk, v, e );
		this.line( talk, e );
		for ( const other of this.talks ) if ( other !== talk && e.to.some( ( id ) => other.members.has( id ) ) ) this.line( other, e );

	}

	// the player's words, to one or more islanders: a line of the talks they are in, and one of a
	// talk for each group of the others who hear each other
	private byPlayer( e: Said, heard: readonly Villager[] ): void {

		const to = new Set<Talk>(), opened: { talk: Talk; group: Villager[] }[] = [];
		for ( const v of heard ) {

			const talk = this.of( v.id );
			if ( talk ) {

				to.add( talk );
				continue;

			}
			let own = opened.find( ( { group } ) => group.every( ( o ) => distance( o.pos, v.pos ) <= EARSHOT ) );
			if ( ! own ) opened.push( own = { talk: this.open(), group: [] } );
			own.group.push( v );
			this.join( own.talk, v, e );
			to.add( own.talk );

		}
		for ( const talk of to ) {

			talk.player = true;
			this.line( talk, e );

		}

	}

	private open(): Talk {

		const talk: Talk = { agent: this.sim.agent!, members: new Map(), went: new Set(), all: new Set(), player: false, lines: 0, last: { who: 'player', to: [] }, beat: null };
		this.talks.push( talk );
		return talk;

	}

	// an islander comes into a talk with a line it said or heard; its mind is called, for once it is
	// out of it again (see the header)
	private join( talk: Talk, v: Villager, e: Said ): void {

		if ( this.has( v.id ) ) return;
		talk.members.set( v.id, { heard: v.recent[ v.recent.map( ( r ) => r.event ).lastIndexOf( e ) ] } );
		talk.all.add( v.id );
		if ( v.wake.mind.length === 0 ) this.sim.callMind( v, 'think' );

	}

	private line( talk: Talk, e: Said ): void {

		talk.lines ++;
		talk.last = { who: e.who, to: e.to };
		if ( talk.beat ) talk.beat.void = true;

	}

	/** Each tick and each paused frame, before the minds that think by themselves (Sim.ts
	 * `wakeMinds`): the next beat of each talk is put, where one is to be. */
	step(): void {

		const { sim } = this;
		// (an agent that took the other's place knows nothing of them)
		this.talks = this.talks.filter( ( talk ) => talk.agent === sim.agent );
		for ( const talk of [ ...this.talks ] ) {

			if ( talk.beat || ( sim.paused && ! talk.player ) ) continue;
			if ( this.few( talk ) ) this.end( talk, 'left' );
			else if ( ! [ ...talk.members.keys() ].some( ( id ) => sim.thinking( id ) ) ) this.beat( talk );

		}

	}

	// whether a talk has fewer than two in it, those who died or fell asleep out of it
	private few( talk: Talk ): boolean {

		for ( const id of [ ...talk.members.keys() ] ) {

			const v = this.sim.villager( id );
			if ( ! v || ! isAware( v ) ) talk.members.delete( id );

		}
		return talk.members.size + ( talk.player ? 1 : 0 ) < 2 || talk.members.size === 0;

	}

	private inOrder( talk: Talk ): Villager[] {

		return this.sim.state.villagers.filter( ( v ) => talk.members.has( v.id ) );

	}

	// everyone in the talk asked at once
	private beat( talk: Talk ): void {

		const { sim } = this, present = this.inOrder( talk ), beat: Beat = { answers: new Map(), waits: present.length, void: false };
		talk.beat = beat;
		for ( const v of present ) {

			const member = talk.members.get( v.id )!, { read } = member;
			const since = v.recent.length - ( read ? v.recent.lastIndexOf( read ) + 1 : v.recent.indexOf( member.heard ) );
			member.read = v.recent.at( - 1 );
			sim.askInTalk( v, talk.agent, { first: ! read, since }, ( calls ) => {

				if ( calls ) member.answered = true;
				const line = calls?.find( ( call ) => call?.tool === 'speak' );
				beat.answers.set( v.id, { ...line && { line: line.args }, goes: calls?.some( ( call ) => call?.tool === 'go' ) ?? false } );
				if ( -- beat.waits === 0 ) this.answered( talk, beat );

			} );

		}

	}

	// every answer of a beat is there: one line said, those who go gone (see the header)
	private answered( talk: Talk, beat: Beat ): void {

		const { sim } = this, { last } = talk;
		talk.beat = null;
		if ( beat.void || talk.agent !== sim.agent ) return;
		this.few( talk );
		const present = this.inOrder( talk ), wants = present.map( ( v ) => v.id ).filter( ( id ) => beat.answers.get( id )?.line !== undefined ), others = wants.filter( ( id ) => id !== last.who );
		const turns = [ ...this.drawn( others.filter( ( id ) => last.to.includes( id ) ) ), ...this.drawn( others.filter( ( id ) => ! last.to.includes( id ) ) ), ...wants.filter( ( id ) => id === last.who ) ];
		// (the first whose words can be said: they may name nobody who hears them)
		const unsaid = new Set<EntityId>();
		let speaker: EntityId | undefined;
		for ( const id of turns ) {

			if ( act( sim, id, [ { tool: 'speak', args: beat.answers.get( id )!.line } as ToolCall ], 'mind' )[ 0 ].ok ) {

				speaker = id;
				break;

			}
			unsaid.add( id );

		}
		const going = present.filter( ( { id } ) => beat.answers.get( id )?.goes && ( id === speaker || unsaid.has( id ) || ! wants.includes( id ) ) );
		for ( const { id } of going ) {

			this.over( talk, id );
			talk.went.add( id );

		}
		const stay = this.inOrder( talk ).map( ( v ) => v.id ), tick = sim.state.systems.clock.tick;
		for ( const { id } of going ) sim.emit( { kind: 'left', tick, who: id, heard: stay } );
		if ( this.few( talk ) ) this.end( talk, 'left' );
		else if ( speaker === undefined ) this.end( talk, 'quiet' );
		else if ( talk.lines >= LINES_MOST ) this.end( talk, 'most' );

	}

	// several in an order drawn
	private drawn( ids: readonly EntityId[] ): EntityId[] {

		return ids.length < 2 ? [ ...ids ] : ids.map( ( id ) => ( { id, at: this.sim.random() } ) ).sort( ( a, b ) => a.at - b.at ).map( ( { id } ) => id );

	}

	// an islander is out of a talk: its mind thinks what was said over (see the header)
	private over( talk: Talk, id: EntityId ): void {

		if ( talk.members.get( id )!.answered ) this.sim.villager( id )!.wake.mind = [ 'talked' ];
		talk.members.delete( id );

	}

	private end( talk: Talk, how: TalkEnd ): void {

		for ( const id of [ ...talk.members.keys() ] ) this.over( talk, id );
		this.talks.splice( this.talks.indexOf( talk ), 1 );
		this.sim.emit( { kind: 'parted', tick: this.sim.state.systems.clock.tick, of: [ ...talk.all ], lines: talk.lines, how } );

	}

}
