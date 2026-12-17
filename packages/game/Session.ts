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
import { StandInAgent } from './sim/standin.ts';
import { dayOf } from './sim/clock.ts';
import { weatherIn } from './sim/weather.ts';
import { SECONDS_PER_GAME_DAY } from './sim/types.ts';
import type { EntityId, IslandInput } from './sim/types.ts';
import { WORLD_GENERATOR, type IslandRecord, type WorldName } from '../island/land.ts';

// The game around its simulation, without the browser: the record, agent, commands and save.
//
// The game around its simulation, without the browser: the simulation installed (sim/Sim.ts) and
// its record (Chronicle.ts), the agent in the islanders' slot, the stream of what happened handed to
// its listeners, the player's commands checked at the entrance, the leader's words as each
// listener hears them, and the save of the simulation with its record (save.ts). The app's game (Game.ts) hosts it beside the view, the
// interface, the scene events and the autosave; tools/game/play-game.mjs hosts it headless, so a run in
// node plays the game the app plays, with nothing copied. No three.js or DOM: node runs it by
// stripping types, as it runs sim/.
//
// What happened is one stream (sim/events.ts): the rules emit events at the tick they happen, and
// the session takes them from the simulation and hands each, in order, to its listeners (`listen`):
// the record first (Chronicle.note), then the app's interface and the play tool. It hands them on
// after every call that can make them (`install`, `advance`, `look`, `speak`, `act`, `place`,
// `mark`, `unmark`, `save`), so a listener hears what a call did before the call returns; a late
// agent's answer (Sim.think) comes between calls, and its events go with the next one, as do those
// of a host's own calls on the simulation (the debug panel's: an islander added, a walk, a need
// set). Events carry their own tick, so when they are handed on changes nothing they say.
//
// A frame: `advance` runs the simulation's ticks (Sim.advance); the host shows the frame (in the
// app the day clock steps by the seconds `advance` returns and the sky shows the rules' weather),
// and then `look` notes in the record the sky the weather shows (sim/weather.ts `shown`) over the
// frame's ticks. What the host does between frames comes in through the session's calls: the
// leader's words (`speak`), a blueprint placed (`place`), a resource marked to be taken or the mark
// cleared (`mark`, `unmark`).
//
// The player's commands are outside input, checked once at the entrance as an agent's calls are
// (sim/schema.ts; sim/agent.ts `act`): `speak`, `place`, `mark` and `unmark` refuse what does not
// match, with the reason, before any rule runs.
//
// Installing a simulation (`install`: a new game, a load) hands it the agent; the record starts over (or takes a saved one back), the words no thought
// has taken are forgotten, and what the simulation emitted before it was installed is handed on: a
// new game's islanders landing at its start (a loaded one has emitted nothing). So a host adds the
// islanders a game starts with before installing it.
//
// The leader's words (`speak`) are an event as the player's; for an agent that hears
// (Agent.hears) each listener keeps them until a thought takes them (`takeHeard`, `hasHeard`), and
// is asked for one at once (Sim.think: not while one is in flight; the words then wait for the next).
//
// A session stands on one world, named by its seed and size (`SessionIsland.world`), and on its
// island's record (`island`: the island's world/IslandRecord.ts, which the simulation's ground and
// roster are read from: sim/grid.ts `recordInput`): its saves keep both, and it reads back only a
// save of the same world and island (save.ts `playsOn`), so a game is never loaded on another
// island than the one it was played on.
//
// Rules: nothing here reads the browser or the wall clock: all of it is a function of the host's
// calls, so a headless run with an agent that answers at once is reproducible byte for byte, its
// saves included.

// the player's commands' arguments (sim/schema.ts)
const SPEAK = { words: { type: 'text' }, to: { type: 'audience' } } as const;
const PLACE = { kind: { type: 'text' }, x: { type: 'number' }, z: { type: 'number' } } as const;
const MARK = { place: { type: 'text' }, action: { type: 'text', optional: true } } as const;

/** The island a session stands on: what the simulation reads of it, the world's name, the record
 * its saves keep of the island and the version of the generator that made it (`version`: by
 * default this build's; a saved island's, the save's `world.land`). */
export interface SessionIsland extends IslandInput {
	world: WorldName;
	island: IslandRecord;
	version?: number;
}

export class Session {

	/** the simulation installed (set by the first `install`) */
	sim!: Sim;
	/** the island's record (沧海录): what happened since the simulation was installed (Chronicle.ts) */
	readonly record = new Chronicle();
	// who hears the simulation's events, in order: the record first
	private readonly listeners: ( ( event: SimEvent ) => void )[] = [];
	// the agent in the islanders' slot, kept across an install (setAgent)
	private agent: Agent | null;
	// the leader's words each islander has heard and no thought has taken yet (takeHeard)
	private readonly heard = new Map<EntityId, string[]>();
	// the island, which every simulation installed stands on
	private readonly input: SessionIsland;
	// the ticks run since the record's last look, which it notes the sky shown over
	private ticks = 0;

	/** A session on an island (the world generator's land), with an agent (the stand-in by default). */
	constructor( input: SessionIsland, agent: Agent | null = new StandInAgent() ) {

		this.input = input;
		this.agent = agent;
		this.listen( ( event ) => this.record.note( event ) );

	}

	/** Hear the simulation's events (sim/events.ts), in order, after the record, for as long as the
	 * session lives, across installs; returns the call that stops it. */
	listen( listener: ( event: SimEvent ) => void ): () => void {

		this.listeners.push( listener );
		return () => {

			const i = this.listeners.indexOf( listener );
			if ( i >= 0 ) this.listeners.splice( i, 1 );

		};

	}

	// what the simulation emitted since, to the listeners
	private dispatch(): void {

		for ( const event of this.sim.take() ) for ( const listener of this.listeners ) listener( event );

	}

	/** The island: a new game or a load stands on it. */
	get island(): SessionIsland {

		return this.input;

	}

	/** Install a simulation (a new game, a load), and its record for a saved game: its agent, the
	 * record started over or taken back, the words no thought has taken forgotten, and what it
	 * emitted before (a new game's landings) handed on. */
	install( sim: Sim, record?: RecordSave ): void {

		sim.agent = this.agent;
		this.sim = sim;
		this.record.reset( sim.state.systems.clock.startHour );
		if ( record ) this.record.restore( record );
		this.heard.clear();
		this.ticks = 0;
		this.dispatch();

	}

	/** A frame: the simulation runs forward by real seconds at the day clock's rate (Sim.advance:
	 * nothing while paused). Returns the ticks run, whose events the listeners have heard; the
	 * record notes the sky over them once the host has shown them (`look`). */
	advance( realSeconds: number, secondsPerDay: number ): number {

		const ticks = this.sim.advance( realSeconds, secondsPerDay );
		this.ticks += ticks;
		this.dispatch();
		return ticks;

	}

	/** Once a frame, after the host has shown the frame's ticks: what happened since is handed on,
	 * and the record notes the sky the weather shows now (sim/weather.ts) over the ticks since the
	 * last look. */
	look(): void {

		this.dispatch();
		this.noteSkies( this.sim.state.systems.clock.tick - this.ticks, this.sim.state.systems.clock.tick );
		this.ticks = 0;

	}

	// the record notes the skies shown from tick `start` to `end`, split at the days' starts and where
	// a front's shown sky changes (its middle); before the first front the weather holds, its sky
	// is the one that front left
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

	/** Whether the agent hears the leader's words (sim/agent.ts Agent.hears). */
	hears(): boolean {

		return this.agent?.hears ?? false;

	}

	/** The agent that thinks for the islanders (sim/agent.ts Agent; null: none), kept across an
	 * install; the words no thought has taken are forgotten. */
	setAgent( agent: Agent | null ): void {

		this.agent = agent;
		this.heard.clear();
		this.sim.agent = agent;

	}

	/** The leader speaks: words to some islanders (their ids, each on the island) or to everyone.
	 * They are an event; for an agent that hears, each listener keeps them until a thought takes
	 * them (takeHeard), and is asked for one now. Null when they are said, else why not. */
	speak( words: unknown, to: unknown ): string | null {

		const checked = checkArgs( 'speak', SPEAK, { words, to } );
		if ( ! checked.ok ) return checked.reason;
		const sim = this.sim, text = checked.args.words, audience = checked.args.to;
		if ( audience !== 'all' ) for ( const id of audience ) if ( ! sim.villager( id ) ) return `${ id } is not on the island`;
		sim.emit( { kind: 'said', tick: sim.state.systems.clock.tick, who: 'player', words: text, to: audience } );
		this.dispatch();
		if ( ! this.agent?.hears ) return null;
		const listeners = audience === 'all' ? sim.state.villagers.map( ( v ) => v.id ) : audience;
		for ( const id of listeners ) {

			let lines = this.heard.get( id );
			if ( ! lines ) this.heard.set( id, lines = [] );
			lines.push( text );

		}
		// (Sim.think: not while a thought is in flight; the words then wait for the next)
		for ( const id of listeners ) sim.think( id );
		// an agent that answers at once acts within the call
		this.dispatch();
		return null;

	}

	/** Tool calls for an islander, from outside a thought (the debug panel's, the console's), through
	 * the entrance an agent's answer takes (sim/agent.ts `act`); what they did is handed on. */
	act( who: EntityId, calls: unknown ): ToolResult[] {

		const results = act( this.sim, who, calls );
		this.dispatch();
		return results;

	}

	/** The player places a building of a kind (sim/buildings.ts) at a point of the ground (world
	 * metres): null when it stands there, else why not (Sim.placeBlueprint). */
	place( kind: unknown, x: unknown, z: unknown ): string | null {

		const checked = checkArgs( 'place', PLACE, { kind, x, z } );
		if ( ! checked.ok ) return checked.reason;
		const refused = this.sim.placeBlueprint( checked.args.kind, checked.args.x, checked.args.z );
		this.dispatch();
		return refused;

	}

	/** The player marks a resource of the land (by its id) to be taken by a way of taking (its kind's
	 * first when none is named: sim/marks.ts): null when marked, else why not. */
	mark( place: unknown, action?: unknown ): string | null {

		const checked = checkArgs( 'mark', MARK, action === undefined ? { place } : { place, action } );
		if ( ! checked.ok ) return checked.reason;
		const refused = mark( this.sim, checked.args.place, checked.args.action );
		this.dispatch();
		return refused;

	}

	/** The player clears a mark (every way the resource is marked for when none is named): null when
	 * cleared, else why not. */
	unmark( place: unknown, action?: unknown ): string | null {

		const checked = checkArgs( 'unmark', MARK, action === undefined ? { place } : { place, action } );
		if ( ! checked.ok ) return checked.reason;
		const refused = unmark( this.sim, checked.args.place, checked.args.action );
		this.dispatch();
		return refused;

	}

	/** The leader's words an islander has heard since the last call for it, oldest first (for a
	 * agent that hears: hearing the leader is designed with the language model). */
	takeHeard( id: EntityId ): string[] {

		const lines = this.heard.get( id ) ?? [];
		this.heard.delete( id );
		return lines;

	}

	/** Whether the leader's words wait for an islander's next thought. */
	hasHeard( id: EntityId ): boolean {

		return ( this.heard.get( id )?.length ?? 0 ) > 0;

	}

	/** The game as a save's JSON (save.ts), written by the game's version `game` (the host's:
	 * package.json): the simulation's state and the record, once the record has heard what happened
	 * since the last call and noted the sky shown (a save comes between frames). */
	save( game: string ): string {

		this.look();
		return writeSave( this.input.world, this.input.island, this.input.version ?? WORLD_GENERATOR.version, this.sim.saved(), this.record.save(), game );

	}

	/** A saved game in a save's JSON, on the island shown, to install: null when there is none, it
	 * is not one this build reads (save.ts inspectSave, given the kinds of thing it knows) or it was
	 * played on another world or island; throws when its simulation cannot be loaded. The text is parsed here,
	 * so the game shares no object with any other reading of it. */
	read( json: string | null ): { sim: Sim; record: RecordSave } | null {

		const save = readSave( json, { knows: knowsThing } );
		return save && playsOn( save, this.input.world, this.input.island ) ? { sim: loadGame( save, this.input ), record: save.record } : null;

	}

}
