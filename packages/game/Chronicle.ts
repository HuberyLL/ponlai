import type { WeatherName } from '../render/weather.ts';
import { timeOf } from './sim/clock.ts';
import { activityDef } from './sim/registry.ts';
import type { GameTime } from './sim/clock.ts';
import type { SimEvent } from './sim/events.ts';
import type { EntityId } from './sim/types.ts';

// The island's record (日志): what happened, day by day, kept from the simulation's events.
//
// The interface turns each entry into words and a mark by its kind's row
// (packages/game/ui/data/record.ts), so a new kind of entry is a new row there.
//
// It is the first listener of the simulation's events (Session.ts); it never reads or changes the
// simulation's state. An entry keeps its tick, and its day and time of day are derived from it,
// never stored beside it. A loaded game's simulation has emitted nothing yet, so a restored record
// notes nothing twice. Entries are kept in the order they happened, the debug panel's placeholders
// aside: readers sort by tick.

/** `island`: the island as a whole (a building finished) */
export type RecordWho = EntityId | 'player' | 'island';

export interface RecordEntry {
	kind: string;
	tick: number;
	who: RecordWho;
	/** whom words were said to (the player among the islanders' ids as `player`; the player alone;
	 * everyone: the player's to everyone, an islander's to everyone beside it), or whom something
	 * was given to */
	to?: EntityId[] | 'all' | 'player';
	/** who heard words said: an islander's, everyone in earshot, those it spoke to and those who
	 * overheard; the player's, those it spoke to who were awake */
	heard?: EntityId[];
	/** the words said; the item given; a building's kind; a need's id; the age one died at; a plan,
	 * or a sentence one wrote of oneself, as written (empty: struck out); a kind of activity
	 * (sim/activities.ts) */
	text?: string;
	/** how many were given; how many times in a row a deed was done (none: once) */
	count?: number;
	subject?: string;
	/** sim/types.ts Departed */
	cause?: string;
	/** an activity's arguments */
	args?: Record<string, string>;
	/** what a sentence one wrote is of: how one sees oneself, or one's dream; `old`, the sentence
	 * it took the place of */
	of?: 'self' | 'dream';
	old?: string;
	/** an activity could not be done */
	failed?: true;
}

/** The kinds of events the record notes; a presentation that shows the others
 * (tools/game/play-game.mjs) shows these through the record. */
export const RECORDED: ReadonlySet<SimEvent[ 'kind' ]> = new Set( [ 'landed', 'died', 'said', 'gave', 'placed', 'built', 'need', 'planned', 'wrote', 'finished' ] );

export interface RecordSave {
	entries: RecordEntry[];
	/** game hours each sky held, by day */
	skies: Record<string, Partial<Record<WeatherName, number>>>;
}

export class Chronicle {

	readonly entries: RecordEntry[] = [];
	/** game hours each sky held, by day */
	readonly skies = new Map<number, Map<WeatherName, number>>();
	/** where the record has it */
	readonly landed = new Map<EntityId, number>();
	/** counts the changes, so a reader redraws only when it moved */
	version = 0;
	// so the same deed again adds to it
	private readonly lastOf = new Map<RecordWho, RecordEntry>();
	private startHour = 0;

	/** A new simulation is installed (start, load): the record starts over. */
	reset( startHour: number ): void {

		this.entries.length = 0;
		this.skies.clear();
		this.landed.clear();
		this.lastOf.clear();
		this.startHour = startHour;
		this.version ++;

	}

	timeOf( tick: number ): GameTime {

		return timeOf( tick, this.startHour );

	}

	save(): RecordSave {

		const skies: RecordSave[ 'skies' ] = {};
		for ( const [ day, tally ] of this.skies ) skies[ day ] = Object.fromEntries( tally );
		return { entries: this.entries, skies };

	}

	/** Into a record just reset. */
	restore( saved: RecordSave ): void {

		// copies: a deed done again changes its entry, never the save's
		for ( const e of saved.entries ) this.keep( { ...e } );
		for ( const [ day, tally ] of Object.entries( saved.skies ) ) this.skies.set( Number( day ), new Map( Object.entries( tally ) as [ WeatherName, number ][] ) );
		this.version ++;

	}

	add( entry: RecordEntry ): void {

		this.keep( entry );
		this.version ++;

	}

	note( e: SimEvent ): void {

		const tick = e.tick;
		switch ( e.kind ) {

			case 'landed': this.add( { kind: 'landed', tick, who: e.who } ); break;
			case 'died': this.add( { kind: 'died', tick, who: e.who, text: String( e.age ), cause: e.cause } ); break;
			case 'said': {

				// a nudge has no words to keep
				if ( e.words === undefined ) break;
				this.add( { kind: 'said', tick, who: e.who, to: e.all ? 'all' : e.to.length === 1 && e.to[ 0 ] === 'player' ? 'player' : e.to, text: e.words, heard: e.heard } );
				break;

			}
			case 'gave': this.add( { kind: 'gave', tick, who: e.who, to: [ e.to ], text: e.item, count: e.count } ); break;
			case 'placed': this.add( { kind: 'placed', tick, who: 'player', text: e.of, subject: e.building } ); break;
			case 'built': this.add( { kind: 'built', tick, who: 'island', text: e.of, subject: e.building } ); break;
			case 'need': this.add( { kind: 'need', tick, who: e.who, text: e.need } ); break;
			case 'planned': this.add( { kind: 'planned', tick, who: e.who, text: e.text } ); break;
			case 'wrote': this.add( { kind: 'wrote', tick, who: e.who, text: e.text, of: e.what, ...e.old !== undefined && { old: e.old } } ); break;
			case 'finished': {

				// one left off for another is not a deed, nor is rest, which fills most of a day
				// and says nothing of it. The same deed done again on the same day, with nothing of
				// theirs noted between, adds to the entry's `count`, so a day of the same work is
				// one entry, not hundreds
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
