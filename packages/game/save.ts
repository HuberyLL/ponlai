import type { RecordSave } from './Chronicle.ts';
import { SAVE_VERSION, type SimState } from './sim/types.ts';
import type { GameSettingsQuery } from './GameSettings.ts';
import { WORLD_GENERATOR, worldName, type WorldName } from '../island/land.ts';

// The game's save: one slot in localStorage holding the world's name, the simulation's state and the record.
//
// The game's save: one slot in this browser's storage (localStorage) holding the game as JSON with
// a version number: the world it is played on (its name, the seed's text and the size, and the
// version of the generator that made it: island/world/WorldSeed.ts), the simulation's state
// (sim/Sim.ts, where every change of the world is kept) and the record (沧海录, Chronicle.ts: its
// entries, each at its tick, and the skies of each day). The world itself is not saved: the app
// generates it again from its name before the game loads (app/WorldBoot.ts), which makes the same
// world while the generator's version is the same. Kept apart from Game.ts and plain TypeScript, so
// node's checks read saves (tools/game/verify-game.mjs).
//
// What is not saved: what the app holds rather than the game (the weather, the camera, which page
// of the record is open), an agent's thought in flight (the islander is asked again once it has
// nothing under way, and still holds what it noticed, which only an answer acted on takes) and the
// player's words no thought has taken yet. Events (sim/events.ts) are not saved: the session hands
// them on before it saves.
//
// The app keeps the slot itself (`keepsSave`): it resumes the saved game as it loads, and saves the
// player's game every few minutes while it runs and when the page is hidden or left (Game.ts). It
// does not in an automated browser, so a capture or a check neither resumes a game left in its
// profile nor leaves one there; the `autosave` URL option (on, off) decides anywhere. `load`
// resumes the save whatever that says, and `new` starts a new game, which replaces the save at
// once.
//
// Rules: a change to what is saved bumps SAVE_VERSION (sim/types.ts); a change to the generator
// that makes another world raises WORLD_GENERATOR.version. While the game is in development a save
// of another version of either is not carried over: `inspectSave` says why it cannot be read, the
// title says so to the player, and the app copies it to UNREAD_KEY before it saves over the slot,
// so it is never lost unseen.

/** the one save slot (localStorage) */
export const SAVE_KEY = 'ponlai.game';
/** where a save this build cannot read is kept when the app saves over the slot */
export const UNREAD_KEY = 'ponlai.game.unread';

/** the save's shape this build writes (kept with the simulation, sim/types.ts) */
export { SAVE_VERSION };

/** The world a save is played on: its name and the version of the generator that made it. */
export interface SavedWorld extends WorldName {
	generator: number;
}

export interface SaveFile {
	version: number;
	/** when it was written (ms since the epoch) */
	savedAt: number;
	world: SavedWorld;
	sim: SimState;
	record: RecordSave;
}

/** What the slot holds: nothing, a save this build reads, or one it cannot read and why (another
 * version of the save's shape or of the generator, or not a save at all). */
export type SlotState =
	| { kind: 'empty' }
	| { kind: 'readable'; save: SaveFile }
	| { kind: 'unreadable'; why: 'version' | 'generator' | 'broken' };

const isObject = ( value: unknown ): value is Record<string, unknown> => value !== null && typeof value === 'object' && ! Array.isArray( value );

/** What a slot's JSON holds (see SlotState). */
export function inspectSave( json: string | null ): SlotState {

	if ( json === null || json === '' ) return { kind: 'empty' };
	let save: unknown;
	try {

		save = JSON.parse( json );

	} catch {

		return { kind: 'unreadable', why: 'broken' };

	}
	if ( ! isObject( save ) ) return { kind: 'unreadable', why: 'broken' };
	// (a save of another version may be of any shape past its number)
	if ( typeof save.version === 'number' && save.version !== SAVE_VERSION ) return { kind: 'unreadable', why: 'version' };
	const { sim, record, world } = save;
	if ( save.version !== SAVE_VERSION || ! isObject( sim ) || sim.version !== SAVE_VERSION || ! isObject( record ) || ! Array.isArray( record.entries ) || ! isObject( world ) || worldName( world ) === null || typeof world.generator !== 'number' ) return { kind: 'unreadable', why: 'broken' };
	if ( world.generator !== WORLD_GENERATOR.version ) return { kind: 'unreadable', why: 'generator' };
	return { kind: 'readable', save: save as unknown as SaveFile };

}

/** The save in `json`; null when there is none or this build cannot read it (`inspectSave`). */
export function readSave( json: string | null ): SaveFile | null {

	const slot = inspectSave( json );
	return slot.kind === 'readable' ? slot.save : null;

}

/** A game on a world as a save's JSON, written now. */
export function writeSave( world: WorldName, sim: SimState, record: RecordSave ): string {

	// eslint-disable-next-line ponlai/scene-clock -- the save's time stamp, shown to the player; play does not read it
	const save: SaveFile = { version: SAVE_VERSION, savedAt: Date.now(), world: { seed: world.seed, size: world.size, generator: WORLD_GENERATOR.version }, sim, record };
	return JSON.stringify( save );

}

/** The slot's JSON; null when it is empty or storage is off (a private window, blocked site data). */
export function readSlot(): string | null {

	try {

		return localStorage.getItem( SAVE_KEY );

	} catch {

		return null;

	}

}

/** Whether the app keeps the slot itself: resumes it at load, and saves as the game runs. */
export function keepsSave( params: GameSettingsQuery ): boolean {

	const asked = params.get( 'autosave' );
	if ( asked === 'on' || asked === 'off' ) return asked === 'on';
	return ! ( typeof navigator !== 'undefined' && navigator.webdriver );

}

/** Whether a page with these URL options resumes the saved game (when there is one it can read). */
export function resumesSave( params: GameSettingsQuery ): boolean {

	return ! params.has( 'new' ) && ( params.has( 'load' ) || keepsSave( params ) );

}
