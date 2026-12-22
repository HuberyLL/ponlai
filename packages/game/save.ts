import type { RecordSave } from './Chronicle.ts';
import { SECONDS_PER_GAME_DAY, type SavedThing, type SimSave, type SimSystems } from './sim/types.ts';
import type { GameSettingsQuery } from './GameSettings.ts';
import { MIGRATIONS, migrate, type Migrations } from './migrations.ts';
import { WORLD_GENERATOR, readIsland, sameWorld, worldName, type IslandRecord, type WorldName } from '../island/land.ts';

// The game's save: one slot in localStorage holding the game as JSON under a format number.
//
// The island is saved with the game (`world.island`), so a change to the generator never changes a
// saved game's island: the app builds the world of a save from its record (app/WorldBoot.ts) and
// the rules stand on the record; what is only drawn (the meshes, the grass, the other plants, the
// sea) is today's generator's. The island takes 0.15 to 0.9 million characters as measured, which
// localStorage holds with room. This file is kept apart from Game.ts and plain TypeScript, so
// node's checks read saves (tools/game/verify-save.mjs).
//
// The text is a function of the game alone: the same game saves to the same bytes. So the file
// holds no time it was written, and the keys are never sorted: their order is part of the state
// (the order of a bag's items is the order they are perceived in), and JSON keeps it both ways.
//
// What this build does not know stays as it was read: a key of `systems` no system here claims, a
// key of a thing's state no rule reads. The next save writes it back. The rest is closed, and a key
// there that this format does not have makes the save unreadable: the top level, a thing's own
// keys, the world and the record. So does a save played with mods, and one holding a thing of a
// kind this build does not know.
//
// What is not saved: what the app holds rather than the game (the camera, which page of the record
// is open), events (the session hands them on before it saves) and an agent's answer still on its
// way: that the question was put is saved with the islander (sim/types.ts Wake), so a loaded game
// puts it again.
//
// A save moves to another browser as a file (Game.ts `exportSave`, `importSave`), the slot's text
// as it is. The rules read the same island there; what is drawn is built again (a browser's sine
// may differ in its last bit, never where the rules read).
//
// When to raise SAVE_FORMAT (migrations.ts says when that comes with a step of the chain): for any
// change to the shape of what is saved, removing a kind of building a save may hold, or a kind of
// record entry, included. No new format is needed for:
//
// - a new key of an islander's body declared with how it is filled (sim/body.ts, a new need among
//   them; tools/game/verify-save.mjs asserts each declaration's filling), or a new key on a
//   building or a system that comes with its own filling in sim/Sim.ts `loadGame` and an assertion
//   beside the body's. Defaults are filled at the level of a key only: a change inside a key
//   already saved (its value's shape, its meaning) is a change of shape;
// - a new kind of record entry, or a new optional field of one (Chronicle.ts RecordEntry): an older
//   save's entries stay what they were.
//
// A change to the generator that makes another world raises WORLD_GENERATOR.version.

export const SAVE_KEY = 'ponlai.game';
/** a save this build cannot read, kept when the app saves over the slot */
export const UNREAD_KEY = 'ponlai.game.unread';
/** a save carried from an older format, kept as it was when the app first saves over it (this, then
 * the format it came from: ponlai.game.format25) */
export const OLDER_KEY = 'ponlai.game.format';
/** the slot's save, kept when a save read from a file replaces it (Game.ts `importSave`) */
export const REPLACED_KEY = 'ponlai.game.replaced';
export function isBackupKey( key: string ): boolean {

	return key === UNREAD_KEY || key === REPLACED_KEY || key.startsWith( OLDER_KEY );

}
/** the longest file read as a save (characters): about five times the largest island's save */
export const IMPORT_LIMIT = 5_000_000;

export const SAVE_FORMAT = 46;
/** the first format that keeps its island: a save of an older one is read without */
export const ISLAND_FORMAT = 30;

export interface SavedWorld extends WorldName {
	land: number;
	island?: IslandRecord;
}

export interface SaveFile extends SimSave {
	format: number;
	/** the version of the game that wrote it (package.json), for people: the game does not read
	 * it */
	game: string;
	world: SavedWorld;
	/** always empty: the game loads none */
	mods: unknown[];
	record: RecordSave;
}

const KEYS = [ 'format', 'game', 'world', 'mods', 'systems', 'things', 'record' ];
const THING_KEYS = [ 'id', 'kind', 'state' ], WORLD_KEYS = [ 'seed', 'size', 'land', 'island' ], RECORD_KEYS = [ 'entries', 'skies' ];

/** What the slot holds. `from`: the format the save was carried from; `version`: a format the
 * upgrade chain does not reach, or another build's kinds; `generator`: another generator; `broken`:
 * not a save. */
export type SlotState =
	| { kind: 'empty' }
	| { kind: 'readable'; save: SaveFile; from: number }
	| { kind: 'unreadable'; why: 'version' | 'generator' | 'broken' };

const isObject = ( value: unknown ): value is Record<string, unknown> => value !== null && typeof value === 'object' && ! Array.isArray( value );
const areNumbers = ( value: unknown, keys: readonly string[] ): boolean => isObject( value ) && keys.every( ( k ) => typeof value[ k ] === 'number' );

const isHeld = ( m: unknown ): boolean => isObject( m ) && typeof m.tick === 'number' && ( m.words === undefined || typeof m.words === 'string' ) &&
	( m.to === 'all' || ( Array.isArray( m.to ) && m.to.every( ( id ) => typeof id === 'string' ) ) );

function coreSystems( systems: unknown ): systems is SimSystems {

	if ( ! isObject( systems ) ) return false;
	const { clock, rng, weather, life, buildings, piles, resources, marks, language, names, chat } = systems;
	return areNumbers( clock, [ 'tick', 'startHour' ] ) && areNumbers( rng, [ 'seed', 'state' ] ) &&
		isObject( weather ) && Array.isArray( weather.fronts ) && weather.fronts.length > 0 && typeof weather.next === 'number' && areNumbers( weather.streams, [ 'sky', 'wind' ] ) &&
		isObject( life ) && Array.isArray( life.dead ) && isObject( buildings ) && isObject( buildings.placed ) && areNumbers( piles, [ 'made' ] ) &&
		isObject( resources ) && isObject( resources.amounts ) && Object.values( resources.amounts ).every( ( a ) => isObject( a ) && typeof a.left === 'number' && isObject( a.bears ) && isObject( a.next ) && ( a.size === undefined || typeof a.size === 'number' ) ) &&
		isObject( marks ) && Array.isArray( marks.list ) && marks.list.every( ( m ) => isObject( m ) && typeof m.place === 'string' && typeof m.action === 'string' && typeof m.tick === 'number' && ( m.left === undefined || ( Array.isArray( m.left ) && m.left.every( ( id ) => typeof id === 'string' ) ) ) ) &&
		isObject( language ) && typeof language.tag === 'string' && isObject( names ) && typeof names.player === 'string' && typeof names.people === 'string' && typeof names.island === 'string' &&
		isObject( chat ) && typeof chat.count === 'number' && typeof chat.quiet === 'number' && Array.isArray( chat.held ) && chat.held.every( isHeld );

}

const closed = ( value: Record<string, unknown>, keys: readonly string[] ): boolean => Object.keys( value ).every( ( k ) => keys.includes( k ) );

// whether each has an id, never twice, a kind and a state that holds neither (the game puts the id
// and the kind back beside the state: sim/Sim.ts `loadGame`), and nothing else
function areThings( things: unknown ): things is SavedThing[] {

	if ( ! Array.isArray( things ) ) return false;
	const ids = new Set<unknown>();
	for ( const t of things ) {

		if ( ! isObject( t ) || ! closed( t, THING_KEYS ) || typeof t.id !== 'string' || typeof t.kind !== 'string' || ! isObject( t.state ) || 'id' in t.state || 'kind' in t.state || ids.has( t.id ) ) return false;
		ids.add( t.id );

	}
	return true;

}

/** `knows`: the kinds of thing the game can load (sim/Sim.ts `knowsThing`); without it any kind
 * passes, for a caller that loads no content and reads only the world. `chain`: a check passes one
 * of its own. */
export interface ReadOptions {
	knows?: ( kind: string ) => boolean;
	chain?: Migrations;
}

/** A save is checked here once, as outside input, and parsed anew for each use, so the game a
 * session runs shares no object with anything else. */
export function inspectSave( json: string | null, { knows, chain = MIGRATIONS }: ReadOptions = {} ): SlotState {

	if ( json === null || json === '' ) return { kind: 'empty' };
	let save: unknown;
	try {

		save = JSON.parse( json );

	} catch {

		return { kind: 'unreadable', why: 'broken' };

	}
	if ( ! isObject( save ) ) return { kind: 'unreadable', why: 'broken' };
	// a save of another format may be of any shape past its number; one from before the formats has
	// a `version` instead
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
	// a saved island is read whatever generator made it; a save from before the island was saved
	// holds none, and its island is the one the generator makes of the world's name, which is the
	// one played on only where the generator is the same
	if ( world.island !== undefined ? readIsland( world.island ) === null : from >= ISLAND_FORMAT ) return { kind: 'unreadable', why: 'broken' };
	if ( world.island === undefined && world.land !== WORLD_GENERATOR.version ) return { kind: 'unreadable', why: 'generator' };
	if ( knows && things.some( ( t ) => ! knows( t.kind ) ) ) return { kind: 'unreadable', why: 'version' };
	return { kind: 'readable', save: carried as unknown as SaveFile, from };

}

/** Where the slot's text is kept before a save over it, so that no save this build cannot read, or
 * one carried from an older format, is lost unseen; null for a save of the current format and an
 * empty slot. */
export function backupKey( slot: SlotState ): string | null {

	if ( slot.kind === 'unreadable' ) return UNREAD_KEY;
	return slot.kind === 'readable' && slot.from !== SAVE_FORMAT ? `${ OLDER_KEY }${ slot.from }` : null;

}

/** The calls of localStorage the slot makes (a stand-in in node). */
export interface SlotStorage {
	readonly length: number;
	key( index: number ): string | null;
	getItem( key: string ): string | null;
	setItem( key: string, value: string ): void;
	removeItem( key: string ): void;
}

/** `refused`: a private window, or blocked site data. */
export type SaveFailure = 'full' | 'refused';

/** `kept`: the copy kept aside (null: none, or it did not fit). */
export type SlotWrite = { saved: true; kept: string | null } | { saved: false; why: SaveFailure };

// each browser names a full storage its own way
const failure = ( error: unknown ): SaveFailure => {

	const { name, code } = ( error ?? {} ) as { name?: string; code?: number };
	return name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED' || code === 22 || code === 1014 ? 'full' : 'refused';

};

function dropBackups( storage: SlotStorage, except: string | null = null ): void {

	const keys: string[] = [];
	for ( let k = 0; k < storage.length; k ++ ) {

		const key = storage.key( k );
		if ( key !== null && key !== except && isBackupKey( key ) ) keys.push( key );

	}
	for ( const key of keys ) storage.removeItem( key );

}

/** Writes the save into the slot, the slot's old text kept first under `aside.key` as the one
 * backup: a save holds its island, so a copy weighs as much as the save, and copies piling up would
 * fill the storage. The save comes first: a backup that does not fit is let go, and where the save
 * then does not fit either, every backup goes and it is written again; a save that still does not
 * fit leaves the slot as it was. With `asideFirst` (a save read from a file over the slot's)
 * nothing is written unless the backup is. */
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

export function readSave( json: string | null, options: ReadOptions = {} ): SaveFile | null {

	const slot = inspectSave( json, options );
	return slot.kind === 'readable' ? slot.save : null;

}

/** `land`: the version of the generator that made the island: the save's, for a game loaded from
 * one, else this build's. `game`: the version of the game writing it. */
export function writeSave( world: WorldName, island: IslandRecord, land: number, { systems, things }: SimSave, record: RecordSave, game: string ): string {

	const save: SaveFile = { format: SAVE_FORMAT, game, world: { seed: world.seed, size: world.size, land, island }, mods: [], systems, things, record };
	return JSON.stringify( save );

}

/** The name of a save's file: the world's name and the game's day, in characters a file name keeps
 * on every system. */
export function exportName( save: SaveFile ): string {

	const seed = save.world.seed.replace( /[^0-9A-Za-z_-]+/g, '-' ).slice( 0, 24 ) || 'world';
	return `ponlai-${ seed }-${ save.world.size }-day${ Math.floor( save.systems.clock.tick / SECONDS_PER_GAME_DAY ) + 1 }.json`;

}

/** The same name, and the same island (a save without its island is the generator's of its name:
 * `inspectSave` reads it only where that is today's). */
export function playsOn( save: SaveFile, world: WorldName, island: IslandRecord ): boolean {

	return sameWorld( save.world, world ) && ( save.world.island === undefined || JSON.stringify( save.world.island ) === JSON.stringify( island ) );

}

/** Null when the page may not use it (blocked site data: reading `localStorage` throws then). */
export function slotStorage(): SlotStorage | null {

	try {

		return localStorage;

	} catch {

		return null;

	}

}

/** Null when it is empty or storage is off. */
export function readSlot(): string | null {

	try {

		return localStorage.getItem( SAVE_KEY );

	} catch {

		return null;

	}

}

export function keepsSave( params: GameSettingsQuery ): boolean {

	const asked = params.get( 'autosave' );
	if ( asked === 'on' || asked === 'off' ) return asked === 'on';
	return ! ( typeof navigator !== 'undefined' && navigator.webdriver );

}

/** When there is one it can read. */
export function resumesSave( params: GameSettingsQuery ): boolean {

	return ! params.has( 'new' ) && ( params.has( 'load' ) || keepsSave( params ) );

}
