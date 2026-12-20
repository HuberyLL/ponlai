// The game's pause: the one the player wants, and the one the islanders' minds hold while down.
//
// The simulation stands still while the player has paused it (Space, a menu, the record) or while
// the islanders' minds cannot be asked (LiveMinds.ts `down`); the two are kept apart, so the game
// goes on as the player last had it once the minds are back. Whatever reads the player's pause to
// put it back later (the pause menu's, the record's) reads `wanted`, never the simulation's own
// `paused`, which the minds' hold makes true. It runs in node: tools/game/verify-live-minds.mjs
// plays it.

/** What the pause stops: the simulation's `paused`. */
export interface Pausable { paused: boolean }

export class PauseHold {

	private target: Pausable;
	private wish: boolean;
	private held = false;

	/** Over a simulation, whose own pause is the player's to begin with. */
	constructor( target: Pausable ) {

		this.target = target;
		this.wish = target.paused;

	}

	/** the pause the player wants */
	get wanted(): boolean {

		return this.wish;

	}

	/** whether the minds hold the game stopped */
	get holding(): boolean {

		return this.held;

	}

	/** The player pauses or resumes; while the minds hold it, it stays stopped and goes on as this
	 * says once they let go. */
	want( paused: boolean ): void {

		this.wish = paused;
		this.apply();

	}

	/** The minds hold the game stopped, or let it go. */
	hold( on: boolean ): void {

		this.held = on;
		this.apply();

	}

	/** Another simulation (a new game, a load): its own pause is the player's, and the hold goes on. */
	install( target: Pausable ): void {

		this.target = target;
		this.wish = target.paused;
		this.apply();

	}

	private apply(): void {

		this.target.paused = this.wish || this.held;

	}

}
