import type { WeatherName } from '../render/weather.ts';
import { timeOf } from './sim/clock.ts';
import { activityDef } from './sim/registry.ts';
import type { GameTime } from './sim/clock.ts';
import type { SimEvent } from './sim/events.ts';
import type { EntityId } from './sim/types.ts';

// The island's record (纪事): what happened, day by day, kept from the simulation's events.
//
// The island's record (纪事, docs/design/ui.md): what happened, day by day. Islanders landing and dying
// (and of what), the player's words and the islanders' (to whom, and who heard them), a reaction to
// them, what one islander handed another, buildings set out and finished, a need turning critical,
// and how long each sky held on each day; and each islander's own life: what each set out to do and
// did (or could not; rest aside, an activity kind's `idle`: sim/registry.ts), each intent its mind wrote, each diary entry and merge, each note and document
// it wrote and each change to its action pool. The interface reads it
// (packages/game/ui/Record.ts) and turns each entry into words and a mark by its kind's row
// (packages/game/ui/data/record.ts), so a new kind of entry is a new row there.
//
// Rules: it is the first listener of the simulation's events (sim/events.ts, Session.listen), and
// notes an entry for each event of the kinds above (`note`, RECORDED), with the tick the event
// happened at;
// it never reads or changes the simulation's state. So it keeps every line said, two in one frame
// included, and keeps no copy of what the simulation decides (a need's line is the simulation's:
// sim/needs.ts). The one entry it changes after noting it is a deed: the same deed done again by the
// same islander, with nothing of theirs noted between and on the same day, adds one to that entry's
// `count` rather than a new entry, so a day of the same work is one entry, not hundreds. An entry keeps its tick, and its day and time of day are derived from it
// (`timeOf`, sim/clock.ts), never stored beside it. It is part of the save (save.ts): `save` gives
// its entries and the skies of each day, and `restore` takes them back into a record just reset; a
// loaded game's simulation has emitted nothing yet, so the record notes nothing twice. A record
// restored and hearing the same events keeps the entries the original keeps
// (tools/game/verify-save.mjs). Entries are kept in the order they happened (the debug panel's
// placeholders aside: readers sort by tick). `version` counts the changes, so a reader redraws only
// when it moved.

/** who an entry is about: an islander, the player, or the island as a whole (a building finished) */
export type RecordWho = EntityId | 'player' | 'island';

export interface RecordEntry {
	/** its kind (packages/game/ui/data/record.ts): landed, died, said, reacted, gave, placed, built,
	 * need; planned, jotted, merged, noted, wrote, pooled, did */
	kind: string;
	/** the tick it happened at (its day and time: Chronicle.timeOf) */
	tick: number;
	who: RecordWho;
	/** whom words were said to (the islanders' ids, the player among them as `player`; the player
	 * alone; everyone: the player's to everyone, an islander's to everyone beside it), or whom
	 * something was given to */
	to?: EntityId[] | 'all' | 'player';
	/** who heard words said (the islanders' ids): an islander's, everyone in earshot, those it spoke
	 * to and those who overheard; the player's, those it spoke to who were awake */
	heard?: EntityId[];
	/** the words said; the item given; a building's kind; a need's id (sim/registry.ts);
	 * the age one died at; an intent or a diary entry as written; a reaction's kind; a document's
	 * key; what a note is of; a kind of activity (sim/activities.ts) */
	text?: string;
	/** how many were given; the last day a diary's merge took in; how many times in a row a deed was
	 * done (none: once) */
	count?: number;
	/** the building an entry is about (its id) */
	subject?: string;
	/** what one died of (sim/types.ts Departed) */
	cause?: string;
	/** an activity's arguments (sim/activities.ts); a change to the action pool: its rows */
	args?: Record<string, string>;
	rows?: string[];
	/** a change to the action pool enabled its rows (false: disabled them); a note was emptied; an
	 * activity could not be done */
	on?: boolean;
	cleared?: true;
	failed?: true;
}

/** The kinds of the simulation's events the record notes (`note`), each as an entry of the same
 * kind; a presentation that shows the others (tools/game/play-game.mjs) shows these through the record. */
export const RECORDED: ReadonlySet<SimEvent[ 'kind' ]> = new Set( [ 'landed', 'died', 'said', 'reacted', 'gave', 'placed', 'built', 'need', 'planned', 'jotted', 'merged', 'noted', 'wrote', 'pooled', 'finished' ] );

/** The record as a save holds it (plain JSON). */
export interface RecordSave {
	entries: RecordEntry[];
	/** game hours each sky held, by day */
	skies: Record<string, Partial<Record<WeatherName, number>>>;
}

export class Chronicle {

	readonly entries: RecordEntry[] = [];
	/** game hours each sky held, by day */
	readonly skies = new Map<number, Map<WeatherName, number>>();
	/** the tick each islander landed at, where the record has it */
	readonly landed = new Map<EntityId, number>();
	/** changes so far */
	version = 0;
	// the last entry about each islander (the player, the island), so the same deed again adds to it
	private readonly lastOf = new Map<RecordWho, RecordEntry>();
	// the game's start hour, which a tick's time of day counts from
	private startHour = 0;

	/** A new simulation is installed (start, load), starting at an hour: the record starts over. */
	reset( startHour: number ): void {

		this.entries.length = 0;
		this.skies.clear();
		this.landed.clear();
		this.lastOf.clear();
		this.startHour = startHour;
		this.version ++;

	}

	/** The day (from 1) and time of day of a tick. */
	timeOf( tick: number ): GameTime {

		return timeOf( tick, this.startHour );

	}

	/** The record for a save. */
	save(): RecordSave {

		const skies: RecordSave[ 'skies' ] = {};
		for ( const [ day, tally ] of this.skies ) skies[ day ] = Object.fromEntries( tally );
		return { entries: this.entries, skies };

	}

	/** Take a saved record back, into a record just reset. */
	restore( saved: RecordSave ): void {

		// (copies: a deed done again changes its entry, never the save's)
		for ( const e of saved.entries ) this.keep( { ...e } );
		for ( const [ day, tally ] of Object.entries( saved.skies ) ) this.skies.set( Number( day ), new Map( Object.entries( tally ) as [ WeatherName, number ][] ) );
		this.version ++;

	}

	/** An entry (the debug panel's placeholders; the events' through `note`). */
	add( entry: RecordEntry ): void {

		this.keep( entry );
		this.version ++;

	}

	/** An event of the simulation's: an entry for the kinds the record keeps. */
	note( e: SimEvent ): void {

		const tick = e.tick;
		switch ( e.kind ) {

			case 'landed': this.add( { kind: 'landed', tick, who: e.who } ); break;
			case 'died': this.add( { kind: 'died', tick, who: e.who, text: String( e.age ), cause: e.cause } ); break;
			case 'said': {

				// (a nudge has no words to keep)
				if ( e.words === undefined ) break;
				this.add( { kind: 'said', tick, who: e.who, to: e.all ? 'all' : e.to.length === 1 && e.to[ 0 ] === 'player' ? 'player' : e.to, text: e.words, heard: e.heard } );
				break;

			}
			case 'reacted': this.add( { kind: 'reacted', tick, who: e.who, to: e.to === 'player' ? 'player' : [ e.to ], text: e.reaction, heard: e.heard } ); break;
			case 'gave': this.add( { kind: 'gave', tick, who: e.who, to: [ e.to ], text: e.item, count: e.count } ); break;
			case 'placed': this.add( { kind: 'placed', tick, who: 'player', text: e.of, subject: e.building } ); break;
			case 'built': this.add( { kind: 'built', tick, who: 'island', text: e.of, subject: e.building } ); break;
			case 'need': this.add( { kind: 'need', tick, who: e.who, text: e.need } ); break;
			case 'planned': this.add( { kind: 'planned', tick, who: e.who, text: e.text } ); break;
			case 'jotted': this.add( { kind: 'jotted', tick, who: e.who, text: e.text } ); break;
			case 'merged': this.add( { kind: 'merged', tick, who: e.who, count: e.through } ); break;
			case 'noted': this.add( { kind: 'noted', tick, who: e.who, text: e.about, ...e.cleared && { cleared: true as const } } ); break;
			case 'wrote': this.add( { kind: 'wrote', tick, who: e.who, text: e.document } ); break;
			case 'pooled': this.add( { kind: 'pooled', tick, who: e.who, rows: e.rows, on: e.on } ); break;
			case 'finished': {

				// (what it set out to do and did, or could not: one left off for another is not a deed)
				// (nor is rest, which fills most of a day and says nothing of it)
				if ( e.outcome === 'interrupted' || activityDef( e.does )?.idle ) break;
				const last = this.lastOf.get( e.who ), failed = e.outcome === 'failed';
				if ( last?.kind === 'did' && last.text === e.does && ( last.failed === true ) === failed && JSON.stringify( last.args ) === JSON.stringify( e.args ) && this.timeOf( last.tick ).day === this.timeOf( tick ).day ) {

					last.count = ( last.count ?? 1 ) + 1;
					this.version ++;
					break;

				}
				this.add( { kind: 'did', tick, who: e.who, text: e.does, args: e.args, ...failed && { failed: true as const } } );
				break;

			}

		}

	}

	/** Note how long a sky held on a day (game hours). */
	addSky( day: number, sky: WeatherName, hours: number ): void {

		let tally = this.skies.get( day );
		if ( ! tally ) this.skies.set( day, tally = new Map() );
		tally.set( sky, ( tally.get( sky ) ?? 0 ) + hours );

	}

	private keep( e: RecordEntry ): void {

		this.entries.push( e );
		this.lastOf.set( e.who, e );
		if ( e.kind === 'landed' && ! this.landed.has( e.who ) ) this.landed.set( e.who, e.tick );

	}

}
