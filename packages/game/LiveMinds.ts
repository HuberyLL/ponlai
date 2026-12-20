import { TEST_MODE } from '../render/index.ts';
import type { GameSettingsQuery } from './GameSettings.ts';
import { Brain } from './brain/Brain.ts';
import type { Told } from './brain/Brain.ts';
import { wordsReading } from './brain/Reading.ts';
import { remoteMinds } from './brain/Remote.ts';
import type { Offered, RemoteMinds } from './brain/Remote.ts';
import { DEFAULT_MODEL, MODELS } from './brain/Waking.ts';
import type { EntityId } from './sim/types.ts';

// The islanders' real body and brain in the page, over the development server, and when they are down.
//
// The page's islanders think with the body and brain (brain/Brain.ts) where the `minds` URL option
// says so (`livesMinds`): by default in a player's page, never in the test mode or an automated
// browser (a capture, a check, a timing run), which play with the stand-in of plain rules
// (sim/standin.ts) and so cost nothing and draw the same frames as ever. The models are asked by the
// development server (brain/Remote.ts; tools/game/minds-server.mjs), which holds the keys.
//
// - The language model of an islander without one of their own is the player's choice for the
//   whole island (the `model` setting, settings/PlayerSettings.ts; brain/Waking.ts MODELS), where
//   the server has a key for it, else the game's DEFAULT_MODEL.
// - When they cannot be reached (OUTAGE_AFTER failures in a row, of either model: each one already
//   waited for and asked again, brain/Brain.ts and sim/Sim.ts), the minds are down: the game stops
//   (Game.ts holds its pause) and the interface says so (ui/MindsDown.ts). The stand-in never takes
//   over: an islander without their mind would be someone else. While down, the server is asked
//   every CHECK_EVERY ms to ask both models the cheapest question there is; once both answer, the
//   minds are up again and the game goes on as the player had it.
// - What each islander's body and brain last read and answered, and what they cost, is kept for the
//   developer's panel (MindsPanel.ts): the last decision, the last thought, the dollars, by islander.

/** failures in a row, of either model, after which the minds are down */
const OUTAGE_AFTER = 4;
/** how often a server is asked whether the models answer again, while they are down (ms) */
const CHECK_EVERY = 5000;

/** Whether the page's islanders think with the real body and brain: the `minds` URL option where it
 * is given, else in a player's page alone (neither the test mode nor an automated browser). */
export function livesMinds( params: GameSettingsQuery ): boolean {

	const asked = params.get( 'minds' );
	if ( asked === 'live' || asked === 'standin' ) return asked === 'live';
	return ! TEST_MODE && ! ( typeof navigator !== 'undefined' && navigator.webdriver );

}

/** What an islander's body and brain last read and answered, and what they cost so far. */
export interface MindsTold { choice?: Told; mind?: Told; dollars: number }

export interface LiveMindsOptions {
	/** the server's minds address (ending in a slash) and the page's network */
	base: string;
	fetch: typeof globalThis.fetch;
	/** the player's choice of model for the island, by its id (brain/Waking.ts MODELS) */
	chosen(): string;
	/** the minds went down, or came back up */
	changed( down: boolean ): void;
}

export class LiveMinds {

	/** the islanders' agent */
	readonly brain: Brain;
	/** whether the models cannot be reached now */
	down = false;
	/** what the server has keys for, once it said (null: not yet, or no server answered) */
	offered: Offered | null = null;
	/** what each islander's body and brain last read and answered, and the dollars, by islander */
	readonly told = new Map<EntityId, MindsTold>();
	/** what the models have cost since the page loaded (US dollars) */
	dollars = 0;
	private readonly remote: RemoteMinds;
	private readonly options: LiveMindsOptions;
	private failures = 0;

	constructor( options: LiveMindsOptions ) {

		this.options = options;
		const remote = this.remote = remoteMinds( options );
		// (each answer and each failure counted as it comes, before the brain waits on a failure)
		const counted = <R, A>( ask: ( request: R ) => Promise<A> ) => async ( request: R ): Promise<A> => {

			try {

				const answer = await ask( request );
				this.failures = 0;
				return answer;

			} catch ( error ) {

				if ( ++ this.failures >= OUTAGE_AFTER && ! this.down ) this.goDown();
				throw error;

			}

		};
		this.brain = new Brain( {
			decide: counted( remote.decide ), write: counted( remote.write ), reading: wordsReading,
			model: () => this.model(),
			asked: ( who, line, told ) => {

				const kept = this.told.get( who ) ?? { dollars: 0 };
				kept[ line ] = told;
				kept.dollars += told.dollars ?? 0;
				this.dollars += told.dollars ?? 0;
				this.told.set( who, kept );

			},
		} );
		remote.offered().then( ( offered ) => {

			this.offered = offered;

		} );

	}

	/** The language model of an islander without one of their own: the player's choice, where the
	 * server has a key for it (or has not said yet), else the game's. */
	model(): string {

		const chosen = MODELS[ this.options.chosen() ] ?? DEFAULT_MODEL;
		return ! this.offered || this.offered.models.includes( chosen ) ? chosen : DEFAULT_MODEL;

	}

	/** The ids of the models the player may choose (brain/Waking.ts MODELS) that the server has a
	 * key for; null until it says. */
	choices(): string[] | null {

		const offered = this.offered;
		return offered && Object.keys( MODELS ).filter( ( id ) => offered.models.includes( MODELS[ id ] ) );

	}

	private goDown(): void {

		this.down = true;
		this.options.changed( true );
		this.check();

	}

	// the server asked whether the models answer, again and again until they do
	private check(): void {

		setTimeout( () => {

			this.remote.check( this.model() ).then( () => {

				this.failures = 0;
				this.down = false;
				this.options.changed( false );
				this.remote.offered().then( ( offered ) => {

					this.offered = offered ?? this.offered;

				} );

			}, () => this.check() );

		}, CHECK_EVERY );

	}

}
