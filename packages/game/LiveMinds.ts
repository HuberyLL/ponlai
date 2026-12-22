import type { GameSettingsQuery } from './GameSettings.ts';
import { Brain } from './brain/Brain.ts';
import type { Told } from './brain/Brain.ts';
import { JEV, type Decide } from './brain/Jev.ts';
import { ModelError } from './brain/ModelError.ts';
import { wordsReading } from './brain/Reading.ts';
import { remoteMinds } from './brain/Remote.ts';
import type { Offered, RemoteMinds } from './brain/Remote.ts';
import { MODELS, PAID_MODELS, defaultChoice, type Write } from './brain/Waking.ts';
import type { EntityId } from './sim/types.ts';

// The islanders' real body and brain in the page, over the development server, and when they are down.
//
// The models are asked by the development server (brain/Remote.ts), which holds the keys. This runs
// in node as well, given a network, so tools/game/verify-live-minds.mjs plays it: nothing here
// reads the browser.
//
// The minds are down (`down`) when either model has failed OUTAGE_AFTER times in a row, or at once
// when the server refuses for its spending limit. The game stops and the interface says why. The
// stand-in never takes over: an islander without their mind would be someone else.

/** failures in a row of one model after which the minds are down, counted for each model apart: the
 * body asks far more often than the mind, so a language model that no longer answers while the
 * decision model does is down too */
export const OUTAGE_AFTER = 4;
/** ms, while they are down */
const CHECK_EVERY = 5000;

/** The `minds` URL option where it is given, else in a player's page alone: the test mode and an
 * automated browser (a capture, a check, a timing run) play with the stand-in, and so cost nothing
 * and draw the same frames as ever. */
export function livesMinds( params: GameSettingsQuery, page: { automated: boolean; testMode: boolean } ): boolean {

	const asked = params.get( 'minds' );
	if ( asked === 'live' || asked === 'standin' ) return asked === 'live';
	return ! page.testMode && ! page.automated;

}

/** `limit` in US dollars. */
export type MindsDown = { why: 'unreachable' } | { why: 'limit'; limit: number };

/** What an islander's body and brain last read and answered, for the developer's panel
 * (MindsPanel.ts), and what they cost so far. */
export interface MindsTold { choice?: Told; mind?: Told; retell?: Told; talk?: Told; dollars: number }

export interface LiveMindsOptions {
	/** the server's minds address (ending in a slash) and the page's network */
	base: string;
	fetch: typeof globalThis.fetch;
	/** by its id (brain/Waking.ts MODELS) */
	chosen(): string;
	/** whether a paid tier's models are offered (PAID_MODELS) */
	paid: boolean;
	/** the minds went down, came back up (null), or are down for another reason */
	changed( down: MindsDown | null ): void;
	/** ms */
	checkEvery?: number;
}

export class LiveMinds {

	readonly brain: Brain;
	readonly decide: Decide;
	readonly write: Write;
	down: MindsDown | null = null;
	/** null: not yet, or no server answered */
	offered: Offered | null = null;
	readonly told = new Map<EntityId, MindsTold>();
	/** US dollars, since the page loaded */
	dollars = 0;
	private readonly remote: RemoteMinds;
	private readonly options: LiveMindsOptions;
	private readonly failures = new Map<string, number>();
	// the game the questions are asked for (a new game or a load is the next), and each question's,
	// by what the brain is told it read
	private era = 0;
	private readonly asked = new Map<unknown, number>();

	constructor( options: LiveMindsOptions ) {

		this.options = options;
		const remote = this.remote = remoteMinds( options );
		const counted = <R, A>( ask: ( request: R ) => Promise<A>, model: ( request: R ) => string, read: ( request: R ) => unknown ) => async ( request: R ): Promise<A> => {

			this.asked.set( read( request ), this.era );
			try {

				const answer = await ask( request );
				this.failures.delete( model( request ) );
				return answer;

			} catch ( error ) {

				this.asked.delete( read( request ) );
				this.failed( model( request ), error );
				throw error;

			}

		};
		// what the brain is told it read: the decision's request itself, the thought's prompt
		this.decide = counted( remote.decide, () => JEV, ( request ) => request );
		this.write = counted( remote.write, ( request ) => request.model, ( request ) => request.prompt );
		this.brain = new Brain( {
			decide: this.decide, write: this.write,
			reading: wordsReading,
			model: () => this.model(),
			asked: ( who, line, told ) => {

				const key = line === 'choice' ? told.read : ( told.read as { prompt: string } ).prompt, era = this.asked.get( key );
				this.asked.delete( key );
				this.dollars += told.dollars ?? 0;
				if ( era !== this.era ) return;
				const kept = this.told.get( who ) ?? { dollars: 0 };
				kept[ line ] = told;
				kept.dollars += told.dollars ?? 0;
				this.told.set( who, kept );

			},
		} );
		remote.offered().then( ( offered ) => {

			this.offered = offered;

		} );

	}

	/** The id of the model the island thinks with: the player's choice, where it is offered and the
	 * server has a key for it (or has not said yet), else the game's own. */
	choice(): string {

		const id = this.options.chosen(), can = ( one: string ) => ! this.offered || this.offered.models.includes( MODELS[ one ] );
		return Object.hasOwn( MODELS, id ) && ( this.options.paid || ! PAID_MODELS.includes( id ) ) && can( id ) ? id : defaultChoice( can );

	}

	model(): string {

		return MODELS[ this.choice() ];

	}

	/** The ids the player may choose that the server has a key for; null until the server says. */
	choices(): string[] | null {

		const offered = this.offered;
		return offered && Object.keys( MODELS ).filter( ( id ) => offered.models.includes( MODELS[ id ] ) && ( this.options.paid || ! PAID_MODELS.includes( id ) ) );

	}

	/** A new game or a load: what the islanders of the game before read and answered goes, and an
	 * answer to it that comes later is not kept. */
	forget(): void {

		this.era ++;
		this.told.clear();

	}

	private failed( model: string, error: unknown ): void {

		const limit = error instanceof ModelError ? error.limit : null;
		if ( limit !== null ) return this.goDown( { why: 'limit', limit } );
		const n = ( this.failures.get( model ) ?? 0 ) + 1;
		this.failures.set( model, n );
		if ( n >= OUTAGE_AFTER ) this.goDown( { why: 'unreachable' } );

	}

	private goDown( down: MindsDown ): void {

		const was = this.down;
		if ( was?.why === down.why ) return;
		this.down = down;
		this.options.changed( down );
		if ( was === null ) this.check();

	}

	private check(): void {

		setTimeout( () => {

			// what it has keys for first: which model is asked goes by it
			this.remote.offered().then( ( offered ) => {

				this.offered = offered ?? this.offered;
				return this.remote.check( this.model() );

			} ).then( () => {

				this.failures.clear();
				this.down = null;
				this.options.changed( null );

			}, ( error ) => {

				// the server may refuse for its limit now, or answer again but not yet for its
				// limit
				const limit = error instanceof ModelError ? error.limit : null;
				const down: MindsDown = limit !== null ? { why: 'limit', limit } : this.down ?? { why: 'unreachable' };
				if ( down.why !== this.down?.why ) {

					this.down = down;
					this.options.changed( down );

				}
				this.check();

			} );

		}, this.options.checkEvery ?? CHECK_EVERY );

	}

}
