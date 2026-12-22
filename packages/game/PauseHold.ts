// The game's pause: the one the player wants, and the one the islanders' minds hold while down.
//
// The two are kept apart, so the game goes on as the player last had it once the minds are back.
// Whatever puts the player's pause back later (the pause menu, the record) reads `wanted`, never
// the simulation's own `paused`, which the minds' hold makes true.

export interface Pausable { paused: boolean }

export class PauseHold {

	private target: Pausable;
	private wish: boolean;
	private held = false;

	/** The simulation's own pause is the player's to begin with. */
	constructor( target: Pausable ) {

		this.target = target;
		this.wish = target.paused;

	}

	get wanted(): boolean {

		return this.wish;

	}

	get holding(): boolean {

		return this.held;

	}

	want( paused: boolean ): void {

		this.wish = paused;
		this.apply();

	}

	hold( on: boolean ): void {

		this.held = on;
		this.apply();

	}

	/** Another simulation (a new game, a load): its own pause is the player's, and the hold goes
	 * on. */
	install( target: Pausable ): void {

		this.target = target;
		this.wish = target.paused;
		this.apply();

	}

	private apply(): void {

		this.target.paused = this.wish || this.held;

	}

}
