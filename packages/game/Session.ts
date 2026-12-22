import { Chronicle } from './Chronicle.ts';
import type { RecordSave } from './Chronicle.ts';
import { playsOn, readSave, writeSave } from './save.ts';
import { knowsThing, loadGame } from './sim/Sim.ts';
import type { Sim } from './sim/Sim.ts';
import { act } from './sim/agent.ts';
import type { Agent, ToolResult } from './sim/agent.ts';
import type { SimEvent } from './sim/events.ts';
import { checkArgs } from './sim/schema.ts';
import { mark, unmark } from './sim/marks.ts';
import { TYPING_HOLD, stepChat, writeAsPlayer } from './sim/chat.ts';
import { isAware } from './sim/senses.ts';
import { dayOf } from './sim/clock.ts';
import { weatherIn } from './sim/weather.ts';
import { SECONDS_PER_GAME_DAY } from './sim/types.ts';
import type { EntityId, HeldWords, IslandInput } from './sim/types.ts';
import { WORLD_GENERATOR, type IslandRecord, type WorldName } from '../island/land.ts';

// The game around its simulation, without the browser: the record, agent, commands and save.
//
// The app's game (Game.ts) hosts it beside the view and the interface; tools/game/play-game.mjs
// hosts it headless, so a run in node plays the game the app plays, with nothing copied. No
// three.js or DOM: node runs it by stripping types, as it runs sim/.
//
// What happened is one stream (sim/events.ts), handed in order to the listeners after every call
// that can make events, so a listener hears what a call did before the call returns. A late agent's
// answer comes between calls, and its events go with the next one, as do those of a host's own
// calls on the simulation (the debug panel's). Events carry their own tick, so when they are handed
// on changes nothing they say.
//
// A frame: `advance` runs the simulation's ticks, the host shows the frame, and then `look` notes
// the sky shown in the record.
//
// The player's commands are outside input, checked once at the entrance (sim/schema.ts) before any
// rule runs.
//
// Nothing here reads the browser or the wall clock: all of it is a function of the host's calls, so
// a headless run with an agent that answers at once is reproducible byte for byte, its saves
// included.

const SPEAK = { words: { type: 'text' }, to: { type: 'audience' } } as const;
const NUDGE = { to: { type: 'audience' } } as const;
const PLACE = { kind: { type: 'text' }, x: { type: 'number' }, z: { type: 'number' } } as const;
const MARK = { place: { type: 'text' }, action: { type: 'text', optional: true } } as const;

/** The island a session stands on: `version` is that of the generator that made it (by default this
 * build's; a saved island's, the save's `world.land`). */
export interface SessionIsland extends IslandInput {
	world: WorldName;
	island: IslandRecord;
	version?: number;
}

export class Session {

	/** set by the first `install` */
	sim!: Sim;
	readonly record = new Chronicle();
	// the record first
	private readonly listeners: ( ( event: SimEvent ) => void )[] = [];
	// kept across an install; null: none
	private agent: Agent | null;
	// every simulation installed stands on it
	private readonly input: SessionIsland;
	// the ticks run since the record's last look, which it notes the sky shown over
	private ticks = 0;

	/** On the world generator's land, or a save's. */
	constructor( input: SessionIsland, agent: Agent | null ) {

		this.input = input;
		this.agent = agent;
		this.listen( ( event ) => this.record.note( event ) );

	}

	/** For as long as the session lives, across installs, after the record; returns the call that
	 * stops it. */
	listen( listener: ( event: SimEvent ) => void ): () => void {

		this.listeners.push( listener );
		return () => {

			const i = this.listeners.indexOf( listener );
			if ( i >= 0 ) this.listeners.splice( i, 1 );

		};

	}

	private dispatch(): void {

		for ( const event of this.sim.take() ) for ( const listener of this.listeners ) listener( event );

	}

	get island(): SessionIsland {

		return this.input;

	}

	/** Install a simulation (a new game, a load), and its record for a saved game. What it emitted
	 * before is handed on (a new game's islanders landing), so a host adds the islanders a game
	 * starts with before installing it. */
	install( sim: Sim, record?: RecordSave ): void {

		sim.agent = this.agent;
		this.sim = sim;
		this.record.reset( sim.state.systems.clock.startHour );
		if ( record ) this.record.restore( record );
		this.ticks = 0;
		this.dispatch();

	}

	/** A frame: the simulation runs forward by real seconds at the day clock's rate (nothing while
	 * paused). Returns the ticks run. A paused frame still counts the player's quiet at the day
	 * clock's rate (sim/chat.ts `stepChat`) and puts the minds' questions that are due: words
	 * written in a pause, while a mind was at the ones before them. */
	advance( realSeconds: number, secondsPerDay: number ): number {

		const ticks = this.sim.advance( realSeconds, secondsPerDay );
		if ( ticks === 0 ) {

			if ( this.sim.paused ) stepChat( this.sim, realSeconds * SECONDS_PER_GAME_DAY / secondsPerDay );
			this.sim.wakeMinds();

		}
		this.ticks += ticks;
		this.dispatch();
		return ticks;

	}

	/** Once a frame, after the host has shown the frame's ticks. */
	look(): void {

		this.dispatch();
		this.noteSkies( this.sim.state.systems.clock.tick - this.ticks, this.sim.state.systems.clock.tick );
		this.ticks = 0;

	}

	// the record notes the skies shown from tick `start` to `end`, split at the days' starts and
	// where a front's shown sky changes (its middle); before the first front the weather holds, its
	// sky is the one that front left
	private noteSkies( start: number, end: number ): void {

		const { weather, clock } = this.sim.state.systems, fronts = weather.fronts;
		const midnight = - Math.round( clock.startHour * 3600 );
		const cuts = [ start, end ];
		for ( let d = Math.ceil( ( start - midnight ) / SECONDS_PER_GAME_DAY ) * SECONDS_PER_GAME_DAY + midnight; d < end; d += SECONDS_PER_GAME_DAY ) cuts.push( d );
		for ( const f of fronts ) cuts.push( ( f.start + f.end ) / 2 );
		const at = [ ...new Set( cuts.filter( ( t ) => t >= start && t <= end ) ) ].sort( ( a, b ) => a - b );
		for ( let i = 1; i < at.length; i ++ ) {

			const a = at[ i - 1 ], b = at[ i ];
			if ( b <= a ) continue;
			const sky = weatherIn( fronts, ( a + b ) / 2 ).shown;
			this.record.addSky( dayOf( { tick: Math.floor( a ), startHour: clock.startHour } ) + 1, sky, ( b - a ) / 3600 );

		}

	}

	/** Whether the player's words would have an islander's mind think now: one asleep does not hear
	 * them, then or on waking. */
	hears( id: EntityId ): boolean {

		const v = this.sim.villager( id );
		return this.agent?.think !== undefined && v !== undefined && isAware( v );

	}

	/** What the interface shows of the talk beside the words said (the `said` events): who is
	 * thinking now, who waits for a turn to think, in the order they will have it, who is asleep
	 * and hears nothing, and the player's words not said yet. */
	talkStatus(): { thinking: EntityId[]; waiting: EntityId[]; asleep: EntityId[]; held: readonly HeldWords[] } {

		const sim = this.sim, ids = ( list: readonly { id: EntityId }[] ) => list.map( ( v ) => v.id );
		return { thinking: ids( sim.state.villagers.filter( ( v ) => sim.thinking( v.id ) ) ), waiting: ids( sim.waiting() ), asleep: ids( sim.state.villagers.filter( ( v ) => ! isAware( v ) ) ), held: sim.state.systems.chat.held };

	}

	/** Kept across an install; null: none. What the agent before it was asked is asked of this
	 * one. */
	setAgent( agent: Agent | null ): void {

		this.agent = agent;
		this.sim.agent = agent;

	}

	/** The player nudges islanders (none named, or `all`, is everyone): words without words, held
	 * as words are. Null when held, else why not. */
	nudge( to: unknown = 'all' ): string | null {

		const checked = checkArgs( 'nudge', NUDGE, { to: Array.isArray( to ) && to.length === 0 ? 'all' : to } );
		if ( ! checked.ok ) return checked.reason;
		const refused = writeAsPlayer( this.sim, checked.args.to );
		this.dispatch();
		return refused;

	}

	/** The page says the player is writing words (each time they write), or that they stopped:
	 * words held wait while they write (sim/chat.ts). */
	typing( on: boolean ): void {

		this.sim.typing = on ? TYPING_HOLD : 0;

	}

	/** The player speaks to one or more islanders (none named, or `all`, is everyone), held until
	 * the player is quiet (sim/chat.ts). Null when held, else why not. */
	speak( words: unknown, to: unknown = 'all' ): string | null {

		const checked = checkArgs( 'speak', SPEAK, { words, to: Array.isArray( to ) && to.length === 0 ? 'all' : to } );
		if ( ! checked.ok ) return checked.reason;
		const refused = writeAsPlayer( this.sim, checked.args.to, checked.args.words );
		this.dispatch();
		return refused;

	}

	/** From outside a thought (the debug panel's, the console's), through the entrance an agent's
	 * answer takes. */
	act( who: EntityId, calls: unknown ): ToolResult[] {

		const results = act( this.sim, who, calls );
		this.dispatch();
		return results;

	}

	/** At a point of the ground (world metres): null when it stands there, else why not. */
	place( kind: unknown, x: unknown, z: unknown ): string | null {

		const checked = checkArgs( 'place', PLACE, { kind, x, z } );
		if ( ! checked.ok ) return checked.reason;
		const refused = this.sim.placeBlueprint( checked.args.kind, checked.args.x, checked.args.z );
		this.dispatch();
		return refused;

	}

	/** The way of taking is its kind's first when none is named; null when marked, else why not. */
	mark( place: unknown, action?: unknown ): string | null {

		const checked = checkArgs( 'mark', MARK, action === undefined ? { place } : { place, action } );
		if ( ! checked.ok ) return checked.reason;
		const refused = mark( this.sim, checked.args.place, checked.args.action );
		this.dispatch();
		return refused;

	}

	/** Every way the resource is marked for when none is named; null when cleared, else why not. */
	unmark( place: unknown, action?: unknown ): string | null {

		const checked = checkArgs( 'unmark', MARK, action === undefined ? { place } : { place, action } );
		if ( ! checked.ok ) return checked.reason;
		const refused = unmark( this.sim, checked.args.place, checked.args.action );
		this.dispatch();
		return refused;

	}

	/** `game`: the version of the game writing it. A save comes between frames, so the record first
	 * hears what happened since the last call and notes the sky shown. */
	save( game: string ): string {

		this.look();
		return writeSave( this.input.world, this.input.island, this.input.version ?? WORLD_GENERATOR.version, this.sim.saved(), this.record.save(), game );

	}

	/** To install: null when there is none, it is not one this build reads or it was played on
	 * another world or island; throws when its simulation cannot be loaded. */
	read( json: string | null ): { sim: Sim; record: RecordSave } | null {

		const save = readSave( json, { knows: knowsThing } );
		return save && playsOn( save, this.input.world, this.input.island ) ? { sim: loadGame( save, this.input ), record: save.record } : null;

	}

}
