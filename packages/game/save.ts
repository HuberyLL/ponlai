import type { RecordSave } from './Chronicle.ts';
import type { SavedThing, SimSave, SimSystems } from './sim/types.ts';
import type { GameSettingsQuery } from './GameSettings.ts';
import { WORLD_GENERATOR, worldName, type WorldName } from '../island/land.ts';

// The game's save: one slot in localStorage holding the game as JSON under a format number.
//
// The game's save: one slot in this browser's storage (localStorage) holding the game as JSON,
// these keys in this order (SaveFile):
// - `format`: the number of the file's shape (SAVE_FORMAT), the one thing a reader decides by.
// - `game`: the version of the game that wrote it (package.json), for people; no code reads it.
// - `world`: the world it is played on: its name (the seed's text and the size) and `land`, the
//   version of the generator that made its land (island/world/WorldSeed.ts).
// - `mods`: the mods the game was played with; always empty, as the game loads none.
// - `systems`: each system's own state, by the system's name (sim/types.ts SimSystems): the clock,
//   the seeded generator, the list of the dead, the buildings' count.
// - `things`: each thing there is, `{ id, kind, state }`: the islanders (kind `person`), then the
//   buildings (kind: the building's kind), in their order (sim/Sim.ts `save`).
// - `record`: the record (沧海录, Chronicle.ts: its entries, each at its tick, and the skies of
//   each day).
// The world itself is not saved: the app generates it again from its name before the game loads
// (app/WorldBoot.ts), which makes the same world while the generator's version is the same. Kept
// apart from Game.ts and plain TypeScript, so node's checks read saves (tools/game/verify-save.mjs).
//
// The text is a function of the game alone: the same game saves to the same bytes. So the file
// holds no time it was written (the app keeps that beside it: Game.ts `savedAt`), and the keys are
// never sorted: their order is part of the state (the order of a bag's items is the order they are
// perceived in), and JSON keeps it both ways.
//
// What this build does not know stays as it was read: a key of `systems` no system here claims, a
// key of a thing's state no rule reads. Nothing reads it, and the next save writes it back. The top
// level is closed: a key there that this format does not have makes the save unreadable. So is a
// thing of a kind this build does not know (sim/Sim.ts `loadGame` throws, and Game.ts holds such a
// save unreadable) and a save played with mods.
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
// A key a save lacks gets its default as the game loads, so adding one needs no new format: today a
// need registered since the save was written (sim/needs.ts `fillNeeds`). Defaults are filled at the
// level of a key only. A change inside a key that is already saved (its value's shape, its meaning)
// is a change of the save's shape.
//
// Rules: a change to the shape of what is saved raises SAVE_FORMAT; a change to the generator that
// makes another world raises WORLD_GENERATOR.version. While the game is in development a save of
// another format or of another generator is not carried over: `inspectSave` says why it cannot be
// read, the title says so to the player, and the app copies it to UNREAD_KEY before it saves over
// the slot, so it is never lost unseen. A save is checked here once, as outside input, and parsed
// anew for each use: `inspectSave` gives the title what the slot holds, and the session loading a
// game parses the text itself (Session.ts `read`), so the game it runs shares no object with
// anything else.

/** the one save slot (localStorage) */
export const SAVE_KEY = 'ponlai.game';
/** where a save this build cannot read is kept when the app saves over the slot */
export const UNREAD_KEY = 'ponlai.game.unread';

/** the number of the save's shape this build writes and reads */
export const SAVE_FORMAT = 26;

/** The world a save is played on: its name and the version of the generator that made its land. */
export interface SavedWorld extends WorldName {
	land: number;
}

export interface SaveFile extends SimSave {
	format: number;
	/** the version of the game that wrote it (package.json) */
	game: string;
	world: SavedWorld;
	/** the mods it was played with: none */
	mods: unknown[];
	record: RecordSave;
}

// the file's keys, in the order written
const KEYS = [ 'format', 'game', 'world', 'mods', 'systems', 'things', 'record' ];

/** What the slot holds: nothing, a save this build reads, or one it cannot read and why (another
 * format or generator, or not a save this build can read at all). */
export type SlotState =
	| { kind: 'empty' }
	| { kind: 'readable'; save: SaveFile }
	| { kind: 'unreadable'; why: 'version' | 'generator' | 'broken' };

const isObject = ( value: unknown ): value is Record<string, unknown> => value !== null && typeof value === 'object' && ! Array.isArray( value );
const areNumbers = ( value: unknown, keys: readonly string[] ): boolean => isObject( value ) && keys.every( ( k ) => typeof value[ k ] === 'number' );

// whether the systems hold the core's own, of their shape
function coreSystems( systems: unknown ): systems is SimSystems {

	if ( ! isObject( systems ) ) return false;
	const { clock, rng, life, buildings } = systems;
	return areNumbers( clock, [ 'tick', 'startHour' ] ) && areNumbers( rng, [ 'seed', 'state' ] ) && isObject( life ) && Array.isArray( life.dead ) && isObject( buildings ) && isObject( buildings.placed );

}

// whether the things are things: an id each, never twice, a kind and a state that holds neither
// (the game puts the id and the kind back beside the state: sim/Sim.ts loadGame)
function areThings( things: unknown ): things is SavedThing[] {

	if ( ! Array.isArray( things ) ) return false;
	const ids = new Set<unknown>();
	for ( const t of things ) {

		if ( ! isObject( t ) || typeof t.id !== 'string' || typeof t.kind !== 'string' || ! isObject( t.state ) || 'id' in t.state || 'kind' in t.state || ids.has( t.id ) ) return false;
		ids.add( t.id );

	}
	return true;

}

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
	// (a save of another format may be of any shape past its number; one from before the formats
	// has a `version` instead)
	const { format } = save;
	if ( typeof format === 'number' ? format !== SAVE_FORMAT : typeof save.version === 'number' ) return { kind: 'unreadable', why: 'version' };
	const { game, world, mods, systems, things, record } = save;
	if ( format !== SAVE_FORMAT || Object.keys( save ).some( ( k ) => ! KEYS.includes( k ) ) || typeof game !== 'string' ||
		! isObject( world ) || worldName( world ) === null || typeof world.land !== 'number' || ! Array.isArray( mods ) || mods.length > 0 ||
		! coreSystems( systems ) || ! areThings( things ) || ! isObject( record ) || ! Array.isArray( record.entries ) ) return { kind: 'unreadable', why: 'broken' };
	if ( world.land !== WORLD_GENERATOR.version ) return { kind: 'unreadable', why: 'generator' };
	return { kind: 'readable', save: save as unknown as SaveFile };

}

/** The save in `json`; null when there is none or this build cannot read it (`inspectSave`). */
export function readSave( json: string | null ): SaveFile | null {

	const slot = inspectSave( json );
	return slot.kind === 'readable' ? slot.save : null;

}

/** A game as a save's JSON: the world it is played on, the simulation's part (Sim.saved), the
 * record, and the version of the game writing it (the host's: package.json). */
export function writeSave( world: WorldName, { systems, things }: SimSave, record: RecordSave, game: string ): string {

	const save: SaveFile = { format: SAVE_FORMAT, game, world: { seed: world.seed, size: world.size, land: WORLD_GENERATOR.version }, mods: [], systems, things, record };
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
