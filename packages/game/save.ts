import type { RecordSave } from './Chronicle.ts';
import { SECONDS_PER_GAME_DAY, type SavedThing, type SimSave, type SimSystems } from './sim/types.ts';
import type { GameSettingsQuery } from './GameSettings.ts';
import { MIGRATIONS, migrate, type Migrations } from './migrations.ts';
import { WORLD_GENERATOR, readIsland, sameWorld, worldName, type IslandRecord, type WorldName } from '../island/land.ts';

// The game's save: one slot in localStorage holding the game as JSON under a format number.
//
// The game's save: one slot in this browser's storage (localStorage) holding the game as JSON,
// these keys in this order (SaveFile):
// - `format`: the number of the file's shape (SAVE_FORMAT), the one thing a reader decides by.
// - `game`: the version of the game that wrote it (package.json), for people; the game does not
//   read it (a sample save is named by it: tools/game/saves/).
// - `world`: the world it is played on: its name (the seed's text and the size), `land`, the
//   version of the generator that made its land (island/world/WorldSeed.ts), and `island`, the
//   record of the island itself (island/world/IslandRecord.ts: the land, what its terrain is built
//   from, the walkable ground, the start, the resources' placement and roster).
// - `mods`: the mods the game was played with; always empty, as the game loads none.
// - `systems`: each system's own state, by the system's name (sim/types.ts SimSystems): the clock,
//   the seeded generator, the weather (its fronts, its next turn and its chain's streams:
//   sim/weather.ts), the list of the dead (each with what they died of), the buildings' count,
//   the piles', the amounts of the land's resources that are not whole (a felled tree's size as it
//   grows back among them), the player's marks (sim/resources.ts, sim/marks.ts), the language
//   the islanders think in and what they call the player and themselves.
// - `things`: each thing there is, `{ id, kind, state }`: the islanders (kind `person`), then the
//   buildings (kind: the building's kind), then the piles on the ground (kind `pile`), in their
//   order (sim/Sim.ts `save`).
// - `record`: the record (沧海录, Chronicle.ts: its entries, each at its tick, and the skies of
//   each day).
// The island is saved, so a change to the generator never changes a saved game's island: the app
// builds the world of a save from its record (app/WorldBoot.ts, island/world/WorldLand.ts
// `recordedLand`) and the rules stand on the record (sim/grid.ts `recordInput`); what is only drawn
// (the meshes, the grass, the other plants, the sea) is today's generator's. A save without its
// island (one from before format 30, ISLAND_FORMAT; from it on, a save without one is broken) is
// read where its `land` is the generator's version: the app then generates its world from its
// name, which makes the island it was played on, and the next save writes the island in. A save
// holding an island is read whatever its `land`; a session plays it only on that island
// (`playsOn`). The island takes 0.15 to 0.9 million characters as measured, which localStorage
// holds with room. Kept apart from Game.ts and plain TypeScript, so
// node's checks read saves (tools/game/verify-save.mjs).
//
// The text is a function of the game alone: the same game saves to the same bytes. So the file
// holds no time it was written (the app keeps that in memory: Game.ts `savedAt`), and the keys are
// never sorted: their order is part of the state (the order of a bag's items is the order they are
// perceived in), and JSON keeps it both ways.
//
// What this build does not know stays as it was read: a key of `systems` no system here claims, a
// key of a thing's state no rule reads. Nothing reads it, and the next save writes it back. The
// rest is closed, and a key there that this format does not have makes the save unreadable: the
// top level, a thing's own keys (id, kind, state), the world and the record. So does a save played
// with mods, and one holding a thing of a kind this build does not know: the game's `inspectSave`
// is given the kinds it knows (sim/Sim.ts `knowsThing`), which the headless entry point, loading no
// content, cannot be (its callers only read the save's world).
//
// What is not saved: what the app holds rather than the game (the camera, which page of the record
// is open) and an agent's answer still on its way: that the question was put is saved with the
// islander (sim/types.ts Wake), with what it was about, so a loaded game puts it again. Events (sim/events.ts) are not saved: the session hands
// them on before it saves.
//
// A save moves to another browser as a file (Game.ts `exportSave`, `importSave`): the slot's text
// as it is, named by `exportName`. The island travels in it, so the rules read the same island
// there; what is drawn is built again (a browser's sine may differ in its last bit, never where the
// rules read). A file read in is checked as any slot (`inspectSave`, at most IMPORT_LIMIT long)
// before it replaces the slot, whose save is kept aside first (REPLACED_KEY).
//
// The app keeps the slot itself (`keepsSave`): it resumes the saved game as it loads, and saves the
// player's game every few minutes while it runs and when the page is hidden or left (Game.ts). It
// does not in an automated browser, so a capture or a check neither resumes a game left in its
// profile nor leaves one there; the `autosave` URL option (on, off) decides anywhere. `load`
// resumes the save whatever that says, and `new` starts a new game, which replaces the save at
// once.
//
// A key a save lacks is filled as the game loads only where the loader fills it, and then adding
// one needs no new format: a key of an islander's body declared with how it is filled (sim/body.ts,
// a need registered since the save was written among them; tools/game/verify-save.mjs asserts each
// declaration's filling). Any other new key (on a building or a system) is a change of the save's
// shape, unless it comes with its own filling in sim/Sim.ts `loadGame` and an assertion beside the
// body's. Defaults are filled at the level of a key
// only: a change inside a key already saved (its value's shape, its meaning) is a change of shape,
// and so is removing a kind of building a save may hold (from the first public version with a step
// of the chain that says where its buildings go: migrations.ts).
//
// A save of an older format is carried to the current one through the upgrade chain
// (migrations.ts) before its shape is checked; `inspectSave` says which format it came from. The
// first save over it copies the text as it was read aside first (`backupKey`), as it does a save
// this build cannot read, so neither is ever lost unseen. The slot keeps one such copy, the latest:
// a save holds its island, so a copy weighs as much as the save, and copies piling up would fill
// the storage (`writeSlot`). The save comes first: a copy that does not fit is let go (and the older
// copies with it) rather than the save not written, and a failed write says why (full, or storage
// refused), which the game keeps for the interface (Game.ts `saveState`).
//
// Rules: a change to the shape of what is saved raises SAVE_FORMAT (migrations.ts says when it
// comes with a step of the chain); a change to the generator that makes another world raises
// WORLD_GENERATOR.version. A save of a format the chain does not reach, of another generator or of
// another build's kinds is not read: `inspectSave` says why, and the title says so to the player.
// A save is checked here once, as outside input, and parsed anew for each use: `inspectSave` gives
// the title what the slot holds, and the session loading a game parses the text itself
// (Session.ts `read`), so the game it runs shares no object with anything else.

/** the one save slot (localStorage) */
export const SAVE_KEY = 'ponlai.game';
/** where a save this build cannot read is kept when the app saves over the slot */
export const UNREAD_KEY = 'ponlai.game.unread';
/** where a save carried from an older format is kept, as it was, when the app first saves over it
 * (this, then the format it came from: ponlai.game.format25) */
export const OLDER_KEY = 'ponlai.game.format';
/** where the slot's save is kept when a save read from a file replaces it (Game.ts `importSave`) */
export const REPLACED_KEY = 'ponlai.game.replaced';
/** the keys a slot's save is kept under before a save over it; the slot keeps one (`writeSlot`) */
export function isBackupKey( key: string ): boolean {

	return key === UNREAD_KEY || key === REPLACED_KEY || key.startsWith( OLDER_KEY );

}
/** the longest file read as a save (characters): about five times the largest island's save */
export const IMPORT_LIMIT = 5_000_000;

/** the number of the save's shape this build writes and reads */
export const SAVE_FORMAT = 40;
/** the first format that keeps its island (`world.island`): a save of an older one is read without */
export const ISLAND_FORMAT = 30;

/** The world a save is played on: its name, the version of the generator that made its land and
 * the record of its island (absent in a save from before format 30, filled as the game loads). */
export interface SavedWorld extends WorldName {
	land: number;
	island?: IslandRecord;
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

// the file's keys, in the order written, and those of its closed parts
const KEYS = [ 'format', 'game', 'world', 'mods', 'systems', 'things', 'record' ];
const THING_KEYS = [ 'id', 'kind', 'state' ], WORLD_KEYS = [ 'seed', 'size', 'land', 'island' ], RECORD_KEYS = [ 'entries', 'skies' ];

/** What the slot holds: nothing, a save this build reads (carried from the format `from` when that
 * is older than SAVE_FORMAT), or one it cannot read and why (a format the upgrade chain does not
 * reach or another generator, or not a save this build can read at all). */
export type SlotState =
	| { kind: 'empty' }
	| { kind: 'readable'; save: SaveFile; from: number }
	| { kind: 'unreadable'; why: 'version' | 'generator' | 'broken' };

const isObject = ( value: unknown ): value is Record<string, unknown> => value !== null && typeof value === 'object' && ! Array.isArray( value );
const areNumbers = ( value: unknown, keys: readonly string[] ): boolean => isObject( value ) && keys.every( ( k ) => typeof value[ k ] === 'number' );

// whether a message of a chat is of its shape (sim/types.ts ChatMessage)
const isMessage = ( m: unknown ): boolean => isObject( m ) && typeof m.n === 'number' && typeof m.group === 'string' && typeof m.tick === 'number' && typeof m.from === 'string' &&
	( m.words === undefined || typeof m.words === 'string' ) && ( m.thought === undefined || typeof m.thought === 'string' ) &&
	( m.at === undefined || m.at === 'all' || ( Array.isArray( m.at ) && m.at.every( ( id ) => typeof id === 'string' ) ) ) &&
	( m.with === undefined || ( isObject( m.with ) && typeof m.with.kind === 'string' && typeof m.with.id === 'string' ) ) &&
	( m.event === undefined || ( isObject( m.event ) && typeof m.event.kind === 'string' && typeof m.event.tick === 'number' ) ) &&
	( m.reaction === undefined || ( isObject( m.reaction ) && typeof m.reaction.to === 'number' && typeof m.reaction.kind === 'string' ) ) &&
	( m.names === undefined || isObject( m.names ) );

// whether the systems hold the core's own, of their shape
function coreSystems( systems: unknown ): systems is SimSystems {

	if ( ! isObject( systems ) ) return false;
	const { clock, rng, weather, life, buildings, piles, resources, marks, language, names, chat } = systems;
	return areNumbers( clock, [ 'tick', 'startHour' ] ) && areNumbers( rng, [ 'seed', 'state' ] ) &&
		isObject( weather ) && Array.isArray( weather.fronts ) && weather.fronts.length > 0 && typeof weather.next === 'number' && areNumbers( weather.streams, [ 'sky', 'wind' ] ) &&
		isObject( life ) && Array.isArray( life.dead ) && isObject( buildings ) && isObject( buildings.placed ) && areNumbers( piles, [ 'made' ] ) &&
		isObject( resources ) && isObject( resources.amounts ) && Object.values( resources.amounts ).every( ( a ) => isObject( a ) && typeof a.left === 'number' && isObject( a.bears ) && isObject( a.next ) && ( a.size === undefined || typeof a.size === 'number' ) ) &&
		isObject( marks ) && Array.isArray( marks.list ) && marks.list.every( ( m ) => isObject( m ) && typeof m.place === 'string' && typeof m.action === 'string' && typeof m.tick === 'number' && ( m.left === undefined || ( Array.isArray( m.left ) && m.left.every( ( id ) => typeof id === 'string' ) ) ) ) &&
		isObject( language ) && typeof language.tag === 'string' && isObject( names ) && typeof names.player === 'string' && typeof names.people === 'string' && typeof names.island === 'string' &&
		isObject( chat ) && typeof chat.count === 'number' && typeof chat.quiet === 'number' && Array.isArray( chat.held ) && chat.held.every( isMessage ) &&
		Array.isArray( chat.groups ) && chat.groups.every( ( g ) => isObject( g ) && typeof g.id === 'string' && ( g.members === 'all' || ( Array.isArray( g.members ) && g.members.every( ( m ) => typeof m === 'string' ) ) ) && typeof g.dropped === 'number' && Array.isArray( g.messages ) && g.messages.every( isMessage ) );

}

// whether an object holds these keys and no others
const closed = ( value: Record<string, unknown>, keys: readonly string[] ): boolean => Object.keys( value ).every( ( k ) => keys.includes( k ) );

// whether the things are things: an id each, never twice, a kind and a state that holds neither
// (the game puts the id and the kind back beside the state: sim/Sim.ts loadGame), and nothing else
function areThings( things: unknown ): things is SavedThing[] {

	if ( ! Array.isArray( things ) ) return false;
	const ids = new Set<unknown>();
	for ( const t of things ) {

		if ( ! isObject( t ) || ! closed( t, THING_KEYS ) || typeof t.id !== 'string' || typeof t.kind !== 'string' || ! isObject( t.state ) || 'id' in t.state || 'kind' in t.state || ids.has( t.id ) ) return false;
		ids.add( t.id );

	}
	return true;

}

/** How a save is read: `knows`, the kinds of thing the game can load (the game's: sim/Sim.ts
 * `knowsThing`; without it any kind passes, for a caller that reads only the world), and `chain`,
 * the upgrade chain (migrations.ts; a check passes one of its own). */
export interface ReadOptions {
	knows?: ( kind: string ) => boolean;
	chain?: Migrations;
}

/** What a slot's JSON holds (see SlotState), a save of an older format carried through the upgrade
 * chain (ReadOptions). A thing of a kind the game does not know makes it another build's save. */
export function inspectSave( json: string | null, { knows, chain = MIGRATIONS }: ReadOptions = {} ): SlotState {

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
	const from = save.format;
	if ( typeof from !== 'number' ) return { kind: 'unreadable', why: typeof save.version === 'number' ? 'version' : 'broken' };
	if ( ! Number.isInteger( from ) || from < 1 ) return { kind: 'unreadable', why: 'broken' };
	if ( from > SAVE_FORMAT ) return { kind: 'unreadable', why: 'version' };
	const carried = migrate( save, from, SAVE_FORMAT, chain );
	if ( ! carried ) return { kind: 'unreadable', why: 'version' };
	const { format, game, world, mods, systems, things, record } = carried;
	if ( format !== SAVE_FORMAT || ! closed( carried, KEYS ) || typeof game !== 'string' ||
		! isObject( world ) || ! closed( world, WORLD_KEYS ) || worldName( world ) === null || typeof world.land !== 'number' || ! Array.isArray( mods ) || mods.length > 0 ||
		! coreSystems( systems ) || ! areThings( things ) || ! isObject( record ) || ! closed( record, RECORD_KEYS ) || ! Array.isArray( record.entries ) || ! isObject( record.skies ) ) return { kind: 'unreadable', why: 'broken' };
	// (a saved island is read whatever generator made it; a save from before the island was saved
	// holds none, and its island is the one the generator makes of the world's name, which is the one
	// played on only where the generator is the same)
	if ( world.island !== undefined ? readIsland( world.island ) === null : from >= ISLAND_FORMAT ) return { kind: 'unreadable', why: 'broken' };
	if ( world.island === undefined && world.land !== WORLD_GENERATOR.version ) return { kind: 'unreadable', why: 'generator' };
	if ( knows && things.some( ( t ) => ! knows( t.kind ) ) ) return { kind: 'unreadable', why: 'version' };
	return { kind: 'readable', save: carried as unknown as SaveFile, from };

}

/** Where the slot's text is kept before a save over it: a save this build cannot read
 * (UNREAD_KEY) or one carried from an older format (OLDER_KEY and that format); null for a save of
 * the current format, which a save over it replaces, and an empty slot. */
export function backupKey( slot: SlotState ): string | null {

	if ( slot.kind === 'unreadable' ) return UNREAD_KEY;
	return slot.kind === 'readable' && slot.from !== SAVE_FORMAT ? `${ OLDER_KEY }${ slot.from }` : null;

}

/** The storage the slot is kept in: localStorage's calls the slot makes (a stand-in in node). */
export interface SlotStorage {
	readonly length: number;
	key( index: number ): string | null;
	getItem( key: string ): string | null;
	setItem( key: string, value: string ): void;
	removeItem( key: string ): void;
}

/** Why a save was not written: the storage is full, or it refuses this page (a private window,
 * blocked site data). */
export type SaveFailure = 'full' | 'refused';

/** How a write of the slot went: written, and the copy kept aside (null: none, or it did not fit),
 * or not, and why. */
export type SlotWrite = { saved: true; kept: string | null } | { saved: false; why: SaveFailure };

// why a storage call threw: full (each browser names it its own way), else refused
const failure = ( error: unknown ): SaveFailure => {

	const { name, code } = ( error ?? {} ) as { name?: string; code?: number };
	return name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED' || code === 22 || code === 1014 ? 'full' : 'refused';

};

// the backups in `storage` but `except`, removed
function dropBackups( storage: SlotStorage, except: string | null = null ): void {

	const keys: string[] = [];
	for ( let k = 0; k < storage.length; k ++ ) {

		const key = storage.key( k );
		if ( key !== null && key !== except && isBackupKey( key ) ) keys.push( key );

	}
	for ( const key of keys ) storage.removeItem( key );

}

/** Writes the save `json` into the slot of `storage`, the slot's old text kept first under
 * `aside.key` (`backupKey`) as the one backup: the others are removed. The save comes first: a
 * backup that does not fit is let go, and where the save then does not fit either, every backup
 * goes and it is written again; a save that still does not fit leaves the slot as it was. With
 * `asideFirst` (a save read from a file over the slot's) nothing is written unless the backup is. */
export function writeSlot( storage: SlotStorage | null, json: string, aside: { key: string; text: string } | null = null, { asideFirst = false } = {} ): SlotWrite {

	if ( storage === null ) return { saved: false, why: 'refused' };
	let kept: string | null = null;
	try {

		if ( aside ) {

			dropBackups( storage, aside.key );
			try {

				storage.setItem( aside.key, aside.text );
				kept = aside.key;

			} catch ( error ) {

				storage.removeItem( aside.key );
				if ( asideFirst ) return { saved: false, why: failure( error ) };

			}

		}
		try {

			storage.setItem( SAVE_KEY, json );

		} catch ( error ) {

			// (a save read from a file keeps the slot's beside it, or is not written)
			if ( failure( error ) !== 'full' || asideFirst ) throw error;
			dropBackups( storage );
			kept = null;
			storage.setItem( SAVE_KEY, json );

		}
		return { saved: true, kept };

	} catch ( error ) {

		return { saved: false, why: failure( error ) };

	}

}

/** The save in `json`; null when there is none or this build cannot read it (`inspectSave`). */
export function readSave( json: string | null, options: ReadOptions = {} ): SaveFile | null {

	const slot = inspectSave( json, options );
	return slot.kind === 'readable' ? slot.save : null;

}

/** A game as a save's JSON: the world it is played on and its island's record, the simulation's
 * part (Sim.saved), the record (沧海录), and the version of the game writing it (the host's:
 * package.json). `land` is the version of the generator that made the island: the save's, for a
 * game loaded from one (`islandVersion`), else this build's. */
export function writeSave( world: WorldName, island: IslandRecord, land: number, { systems, things }: SimSave, record: RecordSave, game: string ): string {

	const save: SaveFile = { format: SAVE_FORMAT, game, world: { seed: world.seed, size: world.size, land, island }, mods: [], systems, things, record };
	return JSON.stringify( save );

}

/** The name of a save's file (Game.ts `exportSave`): the world's name and the game's day, in
 * characters a file name keeps on every system. */
export function exportName( save: SaveFile ): string {

	const seed = save.world.seed.replace( /[^0-9A-Za-z_-]+/g, '-' ).slice( 0, 24 ) || 'world';
	return `ponlai-${ seed }-${ save.world.size }-day${ Math.floor( save.systems.clock.tick / SECONDS_PER_GAME_DAY ) + 1 }.json`;

}

/** Whether a save is played on the world `world` and its island `island`: the same name, and the
 * same island (a save without its island is the generator's of its name: `inspectSave` reads it
 * only where that is today's). */
export function playsOn( save: SaveFile, world: WorldName, island: IslandRecord ): boolean {

	return sameWorld( save.world, world ) && ( save.world.island === undefined || JSON.stringify( save.world.island ) === JSON.stringify( island ) );

}

/** The browser's storage the slot is kept in; null when the page may not use it (blocked site
 * data: reading `localStorage` throws then). */
export function slotStorage(): SlotStorage | null {

	try {

		return localStorage;

	} catch {

		return null;

	}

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
