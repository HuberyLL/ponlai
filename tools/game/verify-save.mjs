// Checks the game's save: its round trips, its shape, its defaults, its upgrade chain and the sample saves.
//
// It plays the simulation headless in node on the island of tools/game/game-fixture.mjs, saves it
// and asserts what the save promises. Run it after a change to what is saved or how
// (packages/game/save.ts, migrations.ts, Session.ts, Chronicle.ts, sim/Sim.ts's state) and after
// a sample save is added to tools/game/saves/ (its README says when); it is part of
// `npm run check`. The rules themselves are tools/game/verify-game.mjs, which also saves in the
// middle of what it plays (a game with its dead, a follow, content of its own).
//
// Usage:
//   node tools/game/verify-save.mjs
//
// Options: none.
//
// What it asserts, in order:
// - Saving and loading the simulation: a loaded game saves back the same bytes, rebuilds the same
//   ground, goes on as the original mid-walk and draws the same numbers next; a thing of a kind
//   this build does not know is refused.
// - A save taken mid-action (picking coconuts, walking): loaded back, it plays on for two days as
//   the original.
// - The save file (packages/game/save.ts): the simulation and its record read back as written, a
//   record restored from a save that keeps the entries the original keeps, a game resumed at its
//   start included; a save of this format without the record's newer kinds of entry and optional
//   fields read back as written and played on; the world the save names (seed, size, the version of the generator that made its
//   land) and its island's record, read back as written and read only by a session on that world
//   and island, which keeps a saved island's generator version; the file's name; a save from before
//   the island was saved (format 29) read where its generator is this build's, a saved island
//   whatever generator made it; and what the slot holds (`inspectSave`): empty, readable, or
//   unreadable and why (another format, from before the formats included; another generator, for
//   a save without its island; broken: not JSON, a key of the top level this format does not have,
//   mods, a core system missing or of another shape, things that are not things, ids twice, an
//   island missing from format 30 or not an island).
// - The file's shape: its keys in their order, the systems as the simulation keeps them, the
//   islanders then the buildings as things; the same game saves to the same bytes, and nothing in
//   the state or the record is a value JSON does not keep (-0, NaN, an infinity, undefined). What
//   this build does not know stays: a system of another build's, a key on an islander's and a
//   building's state read and saved again in place, the text the same on the next round. A thing
//   of a kind the game does not know makes the save another build's to the game (kept aside before
//   a save over it), not loaded; the closed parts (a thing's own keys, the world, the record) refuse
//   a key they do not have.
// - A need registered after a save was written (the check registers its own): a loaded body gets it
//   at its start after the needs it has, which keep their levels, and it falls with them; a need
//   missing from one body is filled alike; taken away, the need stays in the bodies of a save and
//   saves back unchanged, nothing reading it.
// - Every key declared on an islander's body (packages/game/sim/body.ts, the core's and one the check
//   registers): a body whose save lacks it loads with what a new body gets, the others keeping
//   theirs, and a save that holds them loads them as they were.
// - The upgrade chain (packages/game/migrations.ts), with a chain of the check's own over a save
//   made two formats older by hand (the clock under another name, a thing of a kind since removed):
//   each step runs once, in order, carrying it to the save it was made from with the record's entry
//   the step adds; a save of the current format runs none; a chain that lacks a step, a step that
//   throws and a format past the current one read as another format's, and a format that is not a
//   whole number as broken; the game's own chain, whose steps are not the check's, does not read
//   the older save. The game's own step from 28 (`weatherStep`): a save from before the weather was
//   the rules' takes a new game's weather from its tick, its streams the game's seed's, and loads
//   and plays on. Its step from 30: every resource whole and nothing marked; a chest begun holds
//   the branches it is made of and is finished as the game plays on, one built and one only placed
//   as they were. Its step from 31: nothing changes (no tree could be felled), and a pine growing
//   back keeps its size through a save, a load and a day of play, while a size that is not a number
//   reads as broken. Its step from 32, on a save of 32 made by hand (fish and an axe in a bag, a
//   chest's site and piles, fish handed over, an islander fishing at the shore, a broken axe and a
//   fish given in the record): it comes out as the save it was made from, without them, the
//   islander standing, the piles of nothing else gone, and loads and plays on; planted faults fail
//   it (a chain without the step, a step that keeps everything, one that drops too much). Its step
//   from 33: the words an islander had heard and the gifts it had noticed are recent events, the
//   game's language is named, and the rest of what decides for it is filled in as a new islander's;
//   it loads and plays on, and planted faults fail it. Its step from 34: the player and the
//   islanders together are called what a new game calls them. Its step from 35: what a plan put
//   first is what it sets out to do, in that order and not begun, and what it set aside is gone.
//   Its step from 36: a thing to do until so many are in its place keeps so many there, for good,
//   what it had come to kept and its number of pieces dropped; each step alone, and the chain from
//   each on to today's format, which plays on. Its step from 37: the plan goes and today's starts
//   blank; what an islander was doing goes on only where it is one of the body's actions, with what
//   it carried as its start, and what it could not do is kept for those alone; the reasons its mind
//   is asked are the player's words and its own wish; its own words in its recent events are what
//   it meant to say; it loads and plays on, and a chain without the step is caught. Its step from
//   38: the chat of everyone starts empty, named as a new game names the island; the lines being
//   said and the words heard and meant are gone, an intent planned gets blank words, the minds wait
//   in the order of the roll, the rest as it was; it loads and plays on, and a step that changes
//   nothing is caught. Its steps from 39 and from 41: what a mind wrote of itself is sentences, its
//   aim its dream, its intent its plan; a diary and notes become its days
//   grown old, one text with the days they are of (its step from 42); what the tools that are gone
//   left goes from what an islander remembers and from the record; it loads and plays on, and a step that changes nothing is caught. Its step from 40: the chats and
//   how far each islander read them go, the count of lines goes on, the player's words held are
//   kept to those they were for, the messages of an islander's chat with the player become words
//   said between the two and a reaction there goes; it loads and plays on, and a step that changes
//   nothing is caught. A campfire's fuel (its `stored`) is kept through a save and a load and burns
//   alike after. What a save over the slot keeps aside first (`backupKey`): a save carried from an
//   older format and one this build cannot read; never one of the current format.
//   Its step from 43: the work done on each building is shared between heavy and fine as its kind's
//   is, one built still built, one half built finished as it plays on, and planted faults fail it.
//   Its step from 44: everyone knows everyone's name, the dead's too, who keep the look they had, and
//   nobody that of someone who comes after; it loads and plays on, and planted faults fail it.
// - The slot's writes (`writeSlot`, on a storage of the check's with a size limit): one backup kept,
//   the others removed; a backup that does not fit let go and the save written; a save that fits
//   only without the backups written so; one that does not fit at all, or a storage that refuses
//   the page, leaves the slot as it was and says why (full, refused); a save read from a file
//   (`asideFirst`) not written unless the slot's save is kept, and that kept where the file does
//   not fit.
// - The sample saves (`checkSample`, on each file in tools/game/saves/, and on saves made here):
//   readable through the game's chain with the game's kinds of thing, named after the version that
//   wrote it, loaded on its own island (built from the record it holds, else the one its world's
//   name makes) losing nothing it held and saved back the same, then played on
//   three days twice alike with nothing JSON does not keep. Faults planted in the saves made here
//   fail it, each for its reason: an older format the chain lacks a step for, a name of another
//   version, an id twice, a kind this build lacks, needs that are not a table, a need that is not a
//   number.
// - A session read back from a save (packages/game/Session.ts): the simulation and the record as
//   written, both playing on as the original; no save and another format's save read as none.
//
// Output: on stdout a line per part with what it measured, then `verify-save: all checks passed`
// with the count of assertions. A failed assertion prints node's assertion error on stderr.
//
// GPU lock and browser: neither. Cost: seconds, CPU only (Node 22.18+ strips the imported
// TypeScript).
//
// Exit codes: 0 every assertion holds; 1 an assertion failed, an error or an unknown option.
import '../kit/help.mjs';
import { assert, assertions } from '../kit/assert-count.mjs';
import { knowsThing, newGame, loadGame } from '../../packages/game/sim/Sim.ts';
import { newChats } from '../../packages/game/sim/chat.ts';
import { act, perceive } from '../../packages/game/sim/agent.ts';
import { register } from '../../packages/game/sim/registry.ts';
import { isBuilt } from '../../packages/game/sim/buildings.ts';
import { bodyKeys } from '../../packages/game/sim/body.ts';
import { StandInAgent } from '../../packages/game/sim/standin.ts';
import { SECONDS_PER_GAME_DAY } from '../../packages/game/sim/types.ts';
import { readFileSync, readdirSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { ISLAND_FORMAT, OLDER_KEY, REPLACED_KEY, SAVE_FORMAT, SAVE_KEY, UNREAD_KEY, backupKey, exportName, inspectSave, readSave, writeSave, writeSlot } from '../../packages/game/save.ts';
import { MIGRATIONS, migrate } from '../../packages/game/migrations.ts';
import { START_SKY, START_WIND, TICKS_PER_UNIT } from '../../packages/game/sim/weather.ts';
import { DWELL, seededStreams } from '../../packages/render/sky/WeatherChain.ts';
import { recordedLand, worldLand } from '../../packages/island/world/WorldLand.ts';
import { islandRecordOf, recordInput } from '../../packages/game/sim/grid.ts';
import { seedOf } from '../../packages/island/world/WorldSeed.ts';
import { WORLD_GENERATOR } from '../../packages/island/land.ts';
import { Session } from '../../packages/game/Session.ts';
import { HOUR, VERSION, farthestOpen, input, placeFirst, run, seenAll, supply } from './game-fixture.mjs';
import { reachable } from '../../packages/game/sim/resources.ts';
import { CHEST_BRANCHES, CHEST_WORK } from '../../packages/game/sim/content/chest.ts';
import { CAMPFIRE_WORK } from '../../packages/game/sim/content/campfire.ts';

for ( const a of process.argv.slice( 2 ) ) {

	console.error( `verify-save: unknown option '${ a }'` );
	process.exit( 1 );

}

// ------------------------------------------------------------------ save and load

{

	const sim = newGame( input, { seed: 4 } );
	const v = sim.state.villagers[ 0 ];
	sim.walkTo( v.id, farthestOpen( sim.grid, v.pos ) );
	sim.step( 20 );
	sim.random();
	const json = sim.save();
	const loaded = loadGame( json, input );
	assert.equal( loaded.save(), json, 'a loaded game saves back the same' );
	assert.deepEqual( loaded.grid.open, sim.grid.open, 'a loaded game rebuilds the same ground' );
	sim.step( 600 );
	loaded.step( 600 );
	assert.equal( loaded.save(), sim.save(), 'a loaded game goes on as the original, mid-walk' );
	assert.equal( loaded.random(), sim.random(), 'and draws the same numbers next' );
	const parsed = JSON.parse( json );
	assert.throws( () => loadGame( { ...parsed, things: [ ...parsed.things, { id: 'kiln1', kind: 'kiln', state: {} } ] }, input ), /kind/, 'a thing of an unknown kind is refused' );
	console.log( `save: ${ json.length } bytes, loaded back the same and played on` );

}

// ------------------------------------------------------------------ a save taken mid-action

// a save taken mid-action plays on as the original: picking coconuts at the nearest palm, and
// walking to the farthest
{

	for ( const what of [ 'picking', 'walking' ] ) {

		const sim = newGame( input, { seed: 11 } );
		const v = sim.state.villagers[ 0 ];
		const away = ( r ) => Math.hypot( r.x - v.pos.x, r.z - v.pos.z );
		const palms = sim.resources.list.filter( ( r ) => r.kind === 'palm' && reachable( sim, r ) ).sort( ( a, b ) => away( a ) - away( b ) );
		let call = { tool: 'go', args: { place: palms.at( - 1 ).id } };
		if ( what === 'picking' ) {

			run( sim, { tool: 'go', args: { place: palms[ 0 ].id } } );
			call = { tool: 'do', args: { action: 'gather', place: palms[ 0 ].id, count: 3 } };

		}
		sim.agent = new StandInAgent();
		assert.equal( act( sim, v.id, [ call ] )[ 0 ].ok, true );
		sim.step( 30 );
		assert.deepEqual( v.action.call.args, call.args, `mid-${ what }` );
		const loaded = loadGame( sim.save(), input );
		loaded.agent = new StandInAgent();
		assert.equal( loaded.save(), sim.save() );
		sim.step( 2 * 24 * HOUR );
		loaded.step( 2 * 24 * HOUR );
		assert.equal( loaded.save(), sim.save(), `a game saved mid-${ what } plays on as the original` );

	}
	console.log( 'save: mid-action (picking coconuts, walking), loaded back and played on for two days the same' );

}

// ------------------------------------------------------------------ the save file

// what the slot holds of a value (a text as it is, anything else as its JSON)
const slotOf = ( value ) => inspectSave( typeof value === 'string' || value === null ? value : JSON.stringify( value ) );

// the save file: the simulation and its record (Chronicle) read back as written; a record restored
// and hearing the same events keeps the entries the original keeps, a loaded game noting nothing
// again (it has emitted nothing yet) and a landing not noted again on a game resumed at its start; a
// save of another format refused
{

	// the page's frames: the session runs a minute, then the record looks (the sky by the day)
	const watch = ( session, seconds ) => {

		for ( let t = 0; t < seconds; t += 60 ) {

			assert.equal( session.advance( 1, 1440 ), 60 );
			session.look();

		}

	};
	const sim = newGame( input, { seed: 2 } );
	const session = new Session( input, new StandInAgent() ), record = session.record;
	session.install( sim );
	placeFirst( sim );
	watch( session, 30 * HOUR );
	assert.equal( session.speak( 'words', 'all' ), null );
	const hungry = sim.state.villagers[ 0 ].id;
	sim.setNeed( hungry, 'satiety', 5 );
	// (the player's words come once the player is quiet a while: sim/chat.ts)
	watch( session, 240 );
	const kinds = new Set( record.entries.map( ( e ) => e.kind ) );
	for ( const kind of [ 'landed', 'placed', 'built', 'said', 'need' ] ) assert.ok( kinds.has( kind ), `the record holds a ${ kind } entry` );
	assert.ok( record.entries.some( ( e ) => e.kind === 'need' && e.who === hungry && e.text === 'satiety' ), 'and the need it noted' );

	const json = session.save( VERSION );
	const save = readSave( json );
	assert.equal( save.format, SAVE_FORMAT );
	assert.equal( save.game, VERSION );
	assert.equal( JSON.stringify( { systems: save.systems, things: save.things } ), sim.save(), 'the save holds the simulation\'s state' );
	assert.equal( JSON.stringify( save.record ), JSON.stringify( record.save() ), 'and the record' );
	const again = new Session( input, new StandInAgent() );
	const file = again.read( json );
	again.install( file.sim, file.record );
	again.look();
	assert.equal( JSON.stringify( again.record.save() ), JSON.stringify( record.save() ), 'the first look at the loaded game notes nothing again' );
	assert.deepEqual( [ ...again.record.landed ], [ ...record.landed ], 'the landings come back' );
	// a need that falls past its line on both: noted on both, once
	const needs = () => record.entries.filter( ( e ) => e.kind === 'need' ).length, before = needs();
	for ( const s of [ session, again ] ) {

		s.sim.setNeed( hungry, 'satiety', 30 );
		s.sim.setNeed( hungry, 'satiety', 10 );
		s.sim.setNeed( hungry, 'satiety', 5 );
		s.look();

	}
	assert.equal( needs(), before + 1, 'noted on the crossing, not again below it' );
	assert.equal( JSON.stringify( again.record.save() ), JSON.stringify( record.save() ), 'a need crossing its line is noted alike on both' );
	watch( session, 2 * 24 * HOUR );
	watch( again, 2 * 24 * HOUR );
	assert.equal( again.sim.save(), sim.save() );
	assert.equal( JSON.stringify( again.record.save() ), JSON.stringify( record.save() ), 'a restored record keeps the entries the original keeps' );

	// a save of this format from before the record's newer kinds and optional fields (an islander's
	// own life: its deeds, plans and what it wrote of itself; how many times a
	// deed was done in a row): no new format, so it is read as it is and plays on (save.ts, Rules)
	{

		const NEWER = [ 'planned', 'wrote', 'did' ];
		const old = JSON.parse( session.save( VERSION ) );
		assert.ok( old.record.entries.some( ( e ) => NEWER.includes( e.kind ) ), 'the game played holds entries of the newer kinds, to take out' );
		old.record.entries = old.record.entries.filter( ( e ) => ! NEWER.includes( e.kind ) ).map( ( { args, of, old, failed, ...e } ) => e );
		const text = JSON.stringify( old ), reader = new Session( input, new StandInAgent() ), read = reader.read( text );
		reader.install( read.sim, read.record );
		reader.look();
		assert.equal( JSON.stringify( reader.record.save() ), JSON.stringify( old.record ), 'a save without the record\'s newer kinds and fields reads back as written' );
		watch( reader, 24 * HOUR );
		assert.ok( reader.record.entries.some( ( e ) => e.kind === 'did' ) && reader.record.entries.length > old.record.entries.length, 'and plays on, noting them from then on' );

	}

	// a game saved before its first tick (a paused game page) and resumed again and again: each islander
	// landed once
	{

		const fresh = newGame( input, { seed: 5 } );
		let book = new Session( input, null );
		book.install( fresh );
		let saved = book.save( VERSION );
		for ( let load = 0; load < 3; load ++ ) {

			book = new Session( input, null );
			const back = book.read( saved );
			book.install( back.sim, back.record );
			book.look();
			saved = book.save( VERSION );

		}
		assert.equal( book.record.entries.filter( ( e ) => e.kind === 'landed' ).length, fresh.population(), 'a game resumed at its start keeps one landing per islander' );

	}

	// the save names its world (the seed's text, the size, the generator's version) and holds its
	// island's record; a session reads only a save of its own world and island: the page builds the
	// save's island from its record before it loads it (WorldBoot.ts)
	assert.deepEqual( save.world, { ...input.world, land: WORLD_GENERATOR.version, island: input.island }, 'the save names its world and holds its island' );
	const named = ( world, island = input.island ) => new Session( { ...input, world, island }, null );
	assert.notEqual( named( { seed: '001', size: 'medium' } ).read( json ), null, 'another text of the same seed (001 is 1) reads it' );
	assert.equal( named( { seed: '2', size: 'medium' } ).read( json ), null, 'another seed\'s session does not' );
	assert.equal( named( { seed: '1', size: 'small' } ).read( json ), null, 'nor another size\'s' );
	assert.equal( named( { seed: 'one', size: 'medium' } ).read( json ), null, 'nor a text seed\'s' );
	const moved = { ...input.island, start: { x: input.island.start.x + 0.5, z: input.island.start.z } };
	assert.equal( named( input.world, moved ).read( json ), null, 'nor a session on another island of the same name' );
	const text = writeSave( { seed: 'Ponlai island', size: 'large' }, input.island, WORLD_GENERATOR.version, save, save.record, VERSION );
	assert.deepEqual( readSave( text ).world, { seed: 'Ponlai island', size: 'large', land: WORLD_GENERATOR.version, island: input.island }, 'a text seed round-trips as written' );
	// a session on a saved island keeps the version of the generator that made it, whatever this
	// build's: its saves name the island's maker
	const older = new Session( { ...input, version: WORLD_GENERATOR.version - 3 }, null );
	older.install( older.read( json ).sim );
	assert.equal( readSave( older.save( VERSION ) ).world.land, WORLD_GENERATOR.version - 3, 'a saved island\'s generator kept' );
	assert.equal( exportName( save ), `ponlai-1-medium-day${ Math.floor( save.systems.clock.tick / SECONDS_PER_GAME_DAY ) + 1 }.json`, 'its file named by the world and the day' );

	// a save from before the island was saved (format 29, carried by the identity step): readable
	// where its generator is this build's, and read by a session on the island it makes
	const { island: _island, ...bare } = save.world;
	const unsaved = { ...save, format: ISLAND_FORMAT - 1, world: bare };
	assert.equal( slotOf( unsaved ).kind, 'readable', 'a save from before the island, of this generator, is read' );
	assert.notEqual( named( input.world ).read( JSON.stringify( unsaved ) ), null, 'and played on the island its name makes' );
	// a saved island is read whatever generator made it: the generator no longer makes the island
	assert.equal( slotOf( { ...save, world: { ...save.world, land: WORLD_GENERATOR.version + 1 } } ).kind, 'readable', 'a saved island of another generator is read' );

	// what the slot holds, and why a save cannot be read: never an error
	const slot = slotOf;
	assert.deepEqual( slot( null ), { kind: 'empty' } );
	assert.deepEqual( slot( '' ), { kind: 'empty' } );
	assert.equal( slot( json ).kind, 'readable' );
	const systems = ( change ) => ( { ...save, systems: { ...save.systems, ...change } } );
	const thing = ( change ) => ( { ...save, things: [ { ...save.things[ 0 ], ...change }, ...save.things.slice( 1 ) ] } );
	const why = {
		version: [ { ...save, format: 27 }, { ...save, format: SAVE_FORMAT + 1 }, { version: 24, savedAt: 0, sim: {} }, { version: 3, villagers: [] } ],
		generator: [ { ...unsaved, world: { ...bare, land: WORLD_GENERATOR.version + 1 } }, { ...unsaved, world: { ...bare, land: 0 } } ],
		broken: [ 'not json', '{', '[]', '7', 'null', {}, { ...save, format: undefined }, { ...save, format: String( SAVE_FORMAT ) },
			{ ...save, world: undefined }, { ...save, world: { ...save.world, seed: ' 1' } }, { ...save, world: { ...save.world, seed: '' } },
			{ ...save, world: { ...save.world, size: 'huge' } }, { ...save, world: { ...save.world, land: '1' } },
			{ ...save, game: undefined }, { ...save, savedAt: 0 }, { ...save, mods: null }, { ...save, mods: [ 'more-palms' ] },
			{ ...save, systems: null }, systems( { clock: undefined } ), systems( { rng: { seed: 1 } } ), systems( { weather: undefined } ), systems( { weather: { ...save.systems.weather, fronts: [] } } ), systems( { weather: { ...save.systems.weather, streams: { sky: 1 } } } ), systems( { life: { dead: null } } ), systems( { buildings: {} } ),
			{ ...save, things: {} }, thing( { id: 7 } ), thing( { kind: undefined } ), thing( { state: null } ), thing( { state: { ...save.things[ 0 ].state, id: 'v9' } } ),
			thing( { state: { ...save.things[ 0 ].state, kind: 'person' } } ), thing( { id: save.things[ 1 ].id } ), thing( { owner: 'v2' } ),
			{ ...save, world: { ...save.world, era: 2 } }, { ...save, world: bare }, { ...save, world: { ...save.world, island: {} } },
			{ ...save, world: { ...save.world, island: { ...save.world.island, walk: 'not runs' } } }, { ...save, world: { ...save.world, island: { ...save.world.island, start: [ 0 ] } } },
			{ ...save, world: { ...save.world, island: { ...save.world.island, resources: [ ...save.world.island.resources, save.world.island.resources[ 0 ] ] } } },
			{ ...save, record: { skies: {} } }, { ...save, record: { entries: [] } }, { ...save, record: { ...save.record, page: 1 } } ],
	};
	for ( const [ reason, saves ] of Object.entries( why ) ) for ( const bad of saves ) {

		const label = String( typeof bad === 'string' ? bad : JSON.stringify( bad ) ).slice( 0, 60 );
		assert.deepEqual( slot( bad ), { kind: 'unreadable', why: reason }, `${ reason }: ${ label }` );
		assert.equal( readSave( typeof bad === 'string' ? bad : JSON.stringify( bad ) ), null, `refused: ${ label }` );

	}
	console.log( `save file: ${ json.length } bytes with ${ record.entries.length } record entries, read back and played on two days the same, record included; its world and island named and read only by a session on that island; unreadable saves told apart (other formats, other generators without an island, broken)` );

}

// ------------------------------------------------------------------ the file's shape

// a value JSON does not keep (it writes -0 as 0, NaN and the infinities as null, and drops
// undefined) anywhere in a value, by its path; none may be in what a save holds
function unkept( value, path = '' ) {

	if ( value === undefined || ( typeof value === 'number' && ( ! Number.isFinite( value ) || Object.is( value, - 0 ) ) ) ) return [ path ];
	if ( value === null || typeof value !== 'object' ) return [];
	return Object.entries( value ).flatMap( ( [ k, v ] ) => unkept( v, `${ path }/${ k }` ) );

}

// the file: its keys in order, the systems and things as the simulation keeps them, the same bytes
// for the same game, nothing JSON does not keep; and what this build does not know stays
{

	const sim = newGame( input, { seed: 9 } );
	const session = new Session( input, new StandInAgent() );
	session.install( sim );
	placeFirst( sim );
	for ( let k = 0; k < 3 * 24; k ++ ) {

		session.advance( 1, 24 );
		assert.deepEqual( unkept( sim.state ), [], 'the state holds only values JSON keeps' );

	}
	assert.deepEqual( unkept( session.record.save() ), [], 'and the record' );
	// something lying on the ground: two branches put down
	const dropper = sim.state.villagers[ 0 ];
	dropper.bag.branch = ( dropper.bag.branch ?? 0 ) + 2;
	const piles = sim.state.piles.length;
	assert.equal( act( sim, dropper.id, [ { tool: 'do', args: { action: 'put', place: 'ground', item: 'branch', count: 2 } } ] )[ 0 ].ok, true, 'two branches put down' );
	assert.equal( sim.state.piles.length, piles + 1, 'in a pile' );
	const json = session.save( VERSION );
	assert.equal( session.save( VERSION ), json, 'the same game saves to the same bytes' );
	const file = JSON.parse( json );
	assert.deepEqual( Object.keys( file ), [ 'format', 'game', 'world', 'mods', 'systems', 'things', 'record' ], 'the file\'s keys in their order' );
	assert.deepEqual( file.mods, [] );
	assert.equal( JSON.stringify( file.systems ), JSON.stringify( sim.state.systems ), 'the systems as the simulation keeps them' );
	assert.deepEqual( Object.keys( file.systems ), [ 'clock', 'rng', 'weather', 'life', 'buildings', 'piles', 'resources', 'marks', 'language', 'names', 'chat' ] );
	assert.deepEqual( file.things.map( ( t ) => [ t.id, t.kind ] ), [ ...sim.state.villagers.map( ( v ) => [ v.id, 'person' ] ), ...sim.state.buildings.map( ( b ) => [ b.id, b.kind ] ), ...sim.state.piles.map( ( p ) => [ p.id, 'pile' ] ) ], 'the islanders, then the buildings, then the piles, as things' );
	for ( const t of file.things ) assert.deepEqual( Object.keys( t ), [ 'id', 'kind', 'state' ] );
	const v = sim.state.villagers[ 0 ], b = sim.state.buildings[ 0 ], pile = sim.state.piles.at( - 1 );
	const { id: _v, ...vState } = v, { id: _b, kind: _k, ...bState } = b, { id: _p, ...pState } = pile;
	// the chest is the last building, before the piles
	const chestAt = file.things.length - 1 - sim.state.piles.length;
	assert.equal( JSON.stringify( file.things[ 0 ].state ), JSON.stringify( vState ), 'an islander\'s state is all of it but its id, in its order' );
	assert.equal( JSON.stringify( file.things[ chestAt ].state ), JSON.stringify( bState ), 'a building\'s, all but its id and kind' );
	assert.equal( JSON.stringify( file.things.at( - 1 ).state ), JSON.stringify( pState ), 'a pile\'s, all but its id' );

	// another build's: a system, and a key on an islander and on a building, among the keys
	const foreign = JSON.parse( json );
	foreign.systems = { clock: foreign.systems.clock, tides: { high: 3, low: [ 1, 2 ] }, ...foreign.systems };
	const person = foreign.things[ 0 ], chest = foreign.things[ chestAt ];
	person.state = { name: person.state.name, mood: { calm: 0.5 }, ...person.state };
	chest.state = { ...chest.state, painted: 'red' };
	const text = JSON.stringify( foreign );
	const reader = new Session( input, new StandInAgent() );
	const back = reader.read( text );
	assert.notEqual( back, null, 'a save with keys this build does not know reads' );
	reader.install( back.sim, back.record );
	const resaved = reader.save( VERSION );
	assert.equal( resaved, text, 'and saves back the same: every key kept, in its place' );
	reader.advance( 1, 24 );
	session.advance( 1, 24 );
	const after = JSON.parse( reader.save( VERSION ) ), mine = JSON.parse( session.save( VERSION ) );
	assert.deepEqual( after.systems.tides, foreign.systems.tides, 'played on, the unknown system stays' );
	assert.deepEqual( [ after.things[ 0 ].state.mood, after.things[ chestAt ].state.painted ], [ { calm: 0.5 }, 'red' ], 'and the unknown keys on the things' );
	delete after.systems.tides;
	delete after.things[ 0 ].state.mood;
	delete after.things[ chestAt ].state.painted;
	assert.equal( JSON.stringify( after.systems ), JSON.stringify( mine.systems ), 'which no rule read' );
	assert.equal( JSON.stringify( after.things ), JSON.stringify( mine.things ), 'nor changed the game' );

	// a thing of a kind this build does not know: another build's save to the game, kept aside
	// before a save over it; read without the game's kinds (the world-less title), a save
	const unknown = JSON.stringify( { ...foreign, things: [ ...foreign.things, { id: 'kiln1', kind: 'kiln', state: { x: 0, z: 0 } } ] } );
	const known = inspectSave( unknown, { knows: knowsThing } );
	assert.deepEqual( known, { kind: 'unreadable', why: 'version' }, 'a thing of an unknown kind makes it another build\'s save' );
	assert.equal( backupKey( known ), UNREAD_KEY, 'kept aside before a save over it' );
	assert.equal( inspectSave( unknown ).kind, 'readable', 'read for its world alone, it is a save' );
	assert.equal( reader.read( unknown ), null, 'the session does not load it' );
	console.log( `file: ${ json.length } bytes, its keys in order, the same bytes for the same game, nothing JSON does not keep over three days; another build's system and keys kept in place, a thing of an unknown kind not loaded` );

}

// ------------------------------------------------------------------ defaults

// a need registered since a save was written: the bodies it loads into get it at its start, after
// the needs they have; one taken away again stays in the save as it was
{

	const sim = newGame( input, { seed: 6 } );
	sim.step( 2 * HOUR );
	const json = sim.save();
	const levels = sim.state.villagers.map( ( v ) => ( { ...v.needs } ) );
	const missing = JSON.parse( json );
	delete missing.things[ 1 ].state.needs.satiety;
	const undo = register( { needs: [ { id: 'warmth', start: 70, perDay: 24, felt: { fine: 70, slight: 45, strong: 20, very: 5 } } ] } );
	let withWarmth;
	try {

		const loaded = loadGame( json, input );
		loaded.state.villagers.forEach( ( v, i ) => assert.deepEqual( v.needs, { ...levels[ i ], warmth: 70 }, 'a body gets the new need at its start, after the needs it had at theirs' ) );
		const fresh = newGame( input, { seed: 6 } );
		assert.deepEqual( Object.keys( fresh.state.villagers[ 0 ].needs ), [ 'satiety', 'hydration', 'energy', 'warmth' ], 'as a new body has it' );
		loaded.step( HOUR );
		for ( const v of loaded.state.villagers ) assert.ok( Math.abs( v.needs.warmth - 69 ) < 1e-9, 'and it falls with the others' );
		assert.equal( loadGame( loaded.save(), input ).save(), loaded.save(), 'saved, it loads back the same' );
		const filled = loadGame( JSON.stringify( missing ), input ).state.villagers[ 1 ];
		assert.deepEqual( Object.keys( filled.needs ), [ 'hydration', 'energy', 'satiety', 'warmth' ], 'the needs one body lacks are filled after those it has, in their order' );
		assert.equal( filled.needs.satiety, fresh.state.villagers[ 0 ].needs.satiety, 'at its start' );
		withWarmth = loaded.save();

	} finally {

		undo();

	}
	const without = loadGame( withWarmth, input );
	assert.equal( without.save(), withWarmth, 'taken away, the need stays in the save' );
	const warmth = without.state.villagers.map( ( v ) => v.needs.warmth );
	without.step( HOUR );
	assert.deepEqual( without.state.villagers.map( ( v ) => v.needs.warmth ), warmth, 'and nothing reads it' );
	console.log( 'defaults: a need registered since the save given at its start to every loaded body, after the needs it had; one missing filled alike; taken away, kept as it was' );

}

// every key declared on the body (sim/body.ts), the core's and one of content's: a body whose save
// lacks it loads with what `make` gives that body, the others keeping theirs; a save that holds it
// loads it as it was
{

	const undo = register( { body: [ { id: 'mark', make: ( _sim, v ) => `${ v.id }:${ v.sex }`, fill: ( saved, _sim, v ) => saved ?? `${ v.id }:${ v.sex }` } ] } );
	try {

		const sim = newGame( input, { seed: 11 } );
		sim.step( 3 * HOUR );
		const json = sim.save();
		const keys = bodyKeys().map( ( k ) => k.id );
		assert.ok( keys.includes( 'needs' ) && keys.at( - 1 ) === 'mark', 'the core\'s keys, then content\'s' );
		assert.deepEqual( Object.keys( sim.state.villagers[ 0 ] ).slice( - keys.length ), keys, 'a body holds them in their order after its core fields' );
		assert.equal( loadGame( json, input ).save(), json, 'a save that holds them loads them as they were' );
		for ( const key of bodyKeys() ) {

			const lacking = JSON.parse( json );
			delete lacking.things[ 1 ].state[ key.id ];
			const loaded = loadGame( JSON.stringify( lacking ), input );
			const v = loaded.state.villagers[ 1 ];
			assert.deepEqual( v[ key.id ], key.make( loaded, v ), `a body whose save lacks ${ key.id } gets what a new body would` );
			assert.deepEqual( loaded.state.villagers[ 0 ], sim.state.villagers[ 0 ], 'the others keep theirs' );

		}
		console.log( `body: ${ keys.length } keys declared on the body (${ keys.join( ', ' ) }), each filled as a new body gets it where a save lacks it, kept where it holds it` );

	} finally {

		undo();

	}

}

// ------------------------------------------------------------------ a session read back from a save

// a session with a history (a chest placed, the skies of its frames, the leader's words) saved and
// read into another session
{

	const frames = ( session, n ) => {

		for ( let k = 0; k < n; k ++ ) session.advance( 1, SECONDS_PER_GAME_DAY );

	};
	const session = new Session( input, null );
	const sim = newGame( input, { seed: 5 } );
	session.install( sim );
	const record = session.record;
	placeFirst( sim );
	session.look();
	frames( session, HOUR );
	session.look();
	frames( session, HOUR / 2 );
	session.look();
	frames( session, HOUR / 2 );
	session.look();
	session.speak( 'words', 'all' );

	// a save reads back into another session: the simulation and the record as written, and both
	// play on the same
	const json = session.save( VERSION );
	const other = new Session( input, null );
	const saved = other.read( json );
	other.install( saved.sim, saved.record );
	assert.equal( other.sim.save(), sim.save(), 'the simulation reads back' );
	assert.equal( JSON.stringify( other.record.save() ), JSON.stringify( record.save() ), 'the record reads back, and its first look notes nothing again' );
	frames( session, HOUR );
	session.look();
	frames( other, HOUR );
	other.look();
	assert.equal( other.sim.save(), sim.save(), 'and plays on as the original' );
	assert.equal( JSON.stringify( other.record.save() ), JSON.stringify( record.save() ), 'its record too' );
	assert.equal( other.read( null ), null, 'no save' );
	assert.equal( other.read( JSON.stringify( { ...JSON.parse( json ), format: SAVE_FORMAT + 1 } ) ), null, 'another format\'s save' );
	console.log( `session: ${ json.length } bytes with ${ record.entries.length } record entries, read back into another session and played on the same; no save and another format's refused` );

}

// ------------------------------------------------------------------ the upgrade chain

// a save made two formats older by hand, carried back by a chain of the check's own: a rename and
// a removal, which says so in the record
const rename = ( object, from, to ) => Object.fromEntries( Object.entries( object ).map( ( [ k, v ] ) => [ k === from ? to : k, v ] ) );
const chained = ( () => {

	const session = new Session( input, new StandInAgent() );
	session.install( newGame( input, { seed: 8 } ) );
	placeFirst( session.sim );
	session.advance( 1, 24 );
	const now = session.save( VERSION );
	const old = JSON.parse( now );
	old.format = SAVE_FORMAT - 2;
	old.systems = rename( old.systems, 'clock', 'time' );
	old.things.push( { id: 'kiln1', kind: 'kiln', state: { x: 1, z: 2 } } );
	const ran = [];
	const chain = {
		[ SAVE_FORMAT - 2 ]: ( save ) => {

			ran.push( save.format );
			save.systems = rename( save.systems, 'time', 'clock' );
			return save;

		},
		[ SAVE_FORMAT - 1 ]: ( save ) => {

			ran.push( save.format );
			save.things = save.things.filter( ( t ) => t.kind !== 'kiln' );
			save.record.entries.push( { kind: 'removed', tick: save.systems.clock.tick, who: 'island', text: 'kiln' } );
			return save;

		},
	};
	return { now, old: JSON.stringify( old ), chain, ran };

} )();

{

	const { now, old, chain, ran } = chained;
	const carried = inspectSave( old, { chain } );
	assert.equal( carried.kind, 'readable', 'an older save is carried through the chain' );
	assert.equal( carried.from, SAVE_FORMAT - 2, 'from the format it was written in' );
	assert.deepEqual( ran, [ SAVE_FORMAT - 2, SAVE_FORMAT - 1 ], 'each step once, in order, given its own format' );
	const entry = carried.save.record.entries.pop();
	assert.deepEqual( entry, { kind: 'removed', tick: JSON.parse( now ).systems.clock.tick, who: 'island', text: 'kiln' }, 'the removal said in the record' );
	assert.equal( JSON.stringify( carried.save ), now, 'to the save it was made from, its keys in their places' );
	assert.equal( JSON.stringify( inspectSave( old, { chain } ).save ), JSON.stringify( inspectSave( old, { chain } ).save ), 'the same text carried twice alike' );
	ran.length = 0;
	const current = inspectSave( now, { chain } );
	assert.deepEqual( [ current.kind, current.from, ran ], [ 'readable', SAVE_FORMAT, [] ], 'a save of the current format runs no step' );
	assert.deepEqual( inspectSave( old ), { kind: 'unreadable', why: 'broken' }, 'the game\'s own chain, whose steps are not the check\'s, does not read it' );
	assert.deepEqual( inspectSave( old, { chain: { [ SAVE_FORMAT - 2 ]: chain[ SAVE_FORMAT - 2 ] } } ), { kind: 'unreadable', why: 'version' }, 'nor a chain that lacks a step' );
	const report = console.error;
	console.error = () => undefined;
	try {

		assert.deepEqual( inspectSave( old, { chain: { ...chain, [ SAVE_FORMAT - 1 ]: () => {

			throw new Error( 'planted' );

		} } } ), { kind: 'unreadable', why: 'version' }, 'a step that throws: another format\'s, not an error' );

	} finally {

		console.error = report;

	}
	assert.deepEqual( inspectSave( old, { chain: { ...chain, [ SAVE_FORMAT - 1 ]: () => null } } ), { kind: 'unreadable', why: 'version' }, 'a step that returns no save' );
	const file = JSON.parse( now );
	for ( const format of [ SAVE_FORMAT + 0.5, 0, - 1 ] ) assert.deepEqual( inspectSave( JSON.stringify( { ...file, format } ), { chain } ), { kind: 'unreadable', why: 'broken' }, `format ${ format }` );
	assert.deepEqual( inspectSave( JSON.stringify( { ...file, format: SAVE_FORMAT + 1 } ), { chain } ), { kind: 'unreadable', why: 'version' }, 'a later format' );

	// what a save over the slot keeps aside first
	assert.equal( backupKey( carried ), `${ OLDER_KEY }${ SAVE_FORMAT - 2 }`, 'a save carried from an older format, under that format' );
	assert.equal( backupKey( inspectSave( 'not json' ) ), UNREAD_KEY, 'one this build cannot read' );
	assert.equal( backupKey( current ), null, 'not one of the current format' );
	assert.equal( backupKey( inspectSave( null ) ), null, 'nor an empty slot' );
	console.log( `chain: a save two formats back carried step by step to the save it was made from, the removal recorded; missing, throwing and empty steps and later formats refused; the keys an older and an unreadable save are kept under before a save over them` );

}

// ------------------------------------------------------------------ the slot's writes

// a storage of the check's: localStorage's calls, at most `limit` characters in keys and values,
// past which a write throws as a browser's full storage does (`refuse`: every write throws as a
// page refused storage)
class Storage {

	constructor( limit, entries = {}, refuse = false ) {

		this.limit = limit;
		this.refuse = refuse;
		this.items = new Map( Object.entries( entries ) );

	}
	get length() { return this.items.size; }
	key( n ) { return [ ...this.items.keys() ][ n ] ?? null; }
	getItem( key ) { return this.items.get( key ) ?? null; }
	removeItem( key ) { this.items.delete( key ); }
	setItem( key, value ) {

		if ( this.refuse ) throw Object.assign( new Error( 'refused' ), { name: 'SecurityError' } );
		let used = key.length + value.length;
		for ( const [ k, v ] of this.items ) if ( k !== key ) used += k.length + v.length;
		if ( used > this.limit ) throw Object.assign( new Error( 'full' ), { name: 'QuotaExceededError' } );
		this.items.set( key, value );

	}
	get state() { return Object.fromEntries( this.items ); }

}

{

	const old = 'o'.repeat( 1000 ), save = 's'.repeat( 1000 ), key = `${ OLDER_KEY }29`;
	const room = ( ...texts ) => texts.reduce( ( n, t ) => n + t.length, 0 );
	// backups pile no more: one kept, the latest
	let store = new Storage( 1e9, { [ SAVE_KEY ]: old, [ `${ OLDER_KEY }27` ]: 'a', [ UNREAD_KEY ]: 'b', [ REPLACED_KEY ]: 'c', other: 'd' } );
	assert.deepEqual( writeSlot( store, save, { key, text: old } ), { saved: true, kept: key } );
	assert.deepEqual( store.state, { [ SAVE_KEY ]: save, other: 'd', [ key ]: old }, 'the latest backup kept, the others removed, nothing else touched' );
	// a backup that does not fit is let go: the save comes first
	store = new Storage( room( SAVE_KEY, save, key, old ) - 1, { [ SAVE_KEY ]: old } );
	assert.deepEqual( writeSlot( store, save, { key, text: old } ), { saved: true, kept: null }, 'a backup that does not fit let go' );
	assert.deepEqual( store.state, { [ SAVE_KEY ]: save }, 'and the save written' );
	// a save that fits only without the backups there are
	store = new Storage( room( SAVE_KEY, save, UNREAD_KEY ), { [ SAVE_KEY ]: old, [ UNREAD_KEY ]: old } );
	assert.deepEqual( writeSlot( store, save ), { saved: true, kept: null }, 'a save that fits only without the backups' );
	assert.deepEqual( store.state, { [ SAVE_KEY ]: save }, 'written so' );
	// one that does not fit at all, and a storage that refuses the page: the slot as it was
	store = new Storage( room( SAVE_KEY, save ) - 1, { [ SAVE_KEY ]: 'x' } );
	assert.deepEqual( writeSlot( store, save, { key, text: 'x' } ), { saved: false, why: 'full' }, 'a save that does not fit says so' );
	assert.equal( store.getItem( SAVE_KEY ), 'x', 'and leaves the slot as it was' );
	store = new Storage( 1e9, { [ SAVE_KEY ]: old }, true );
	assert.deepEqual( writeSlot( store, save ), { saved: false, why: 'refused' }, 'a storage that refuses the page' );
	assert.equal( store.getItem( SAVE_KEY ), old );
	assert.deepEqual( writeSlot( null, save ), { saved: false, why: 'refused' }, 'and no storage' );
	// a save read from a file: written only with the slot's kept, which stays where the file does not fit
	store = new Storage( room( SAVE_KEY, old, REPLACED_KEY, old ) + 10, { [ SAVE_KEY ]: old } );
	assert.deepEqual( writeSlot( store, save + 'f'.repeat( 100 ), { key: REPLACED_KEY, text: old }, { asideFirst: true } ), { saved: false, why: 'full' }, 'a file that does not fit beside the slot\'s save' );
	assert.deepEqual( store.state, { [ SAVE_KEY ]: old, [ REPLACED_KEY ]: old }, 'leaves the slot\'s save, and its copy' );
	store = new Storage( room( SAVE_KEY, old ) + 10, { [ SAVE_KEY ]: old } );
	assert.deepEqual( writeSlot( store, save, { key: REPLACED_KEY, text: old }, { asideFirst: true } ), { saved: false, why: 'full' }, 'nor one whose copy of the slot\'s save does not fit' );
	assert.deepEqual( store.state, { [ SAVE_KEY ]: old }, 'the slot as it was' );
	store = new Storage( 1e9, { [ SAVE_KEY ]: old } );
	assert.deepEqual( writeSlot( store, save, { key: REPLACED_KEY, text: old }, { asideFirst: true } ), { saved: true, kept: REPLACED_KEY } );
	console.log( 'slot: one backup kept, the latest; the save before its backup where the room is short, and without the other backups if need be; a save that does not fit, or a refused storage, leaves the slot and says why; a file read in only beside the slot\'s save kept' );

}

// ------------------------------------------------------------------ the game's own steps

// A save of today's as one of 33 would hold it: no language, names or chats, and of each islander no recent events
// but the words heard and the gifts taken (`noticed`), and none of what a load fills in (`FILLED`:
// sim/body.ts fillBody), and what later formats added taken away (`as43`). `as34` is what the steps from 33 make of it again, before a load: the chat
// of everyone empty (the step from 38 begins it so), everyone known to everyone by name (`from44`).
const FILLED = [ 'activity', 'stores', 'sighted', 'wake', 'mind' ];
const people = ( save ) => save.things.filter( ( t ) => t.kind === 'person' );
function as34( save ) {

	save.systems.chat = newChats();
	for ( const { state } of people( save ) ) {

		const { recent } = state;
		for ( const key of [ ...FILLED, 'recent' ] ) delete state[ key ];
		state.recent = recent.filter( ( { event: e } ) => e.kind === 'said' || e.kind === 'gave' );

	}
	return from44( save );

}
// A save of today's as one of 44 would hold its people: not whose names nor what places each knows, nor the dead's look.
function as44( save ) {

	for ( const { state } of people( save ) ) for ( const key of [ 'knownNames', 'known' ] ) delete state[ key ];
	for ( const one of save.systems.life.dead ) delete one.look;
	return save;

}
// A save of today's as the step from 44 leaves it: each knows everyone else's name, the living's in
// the order of the roll and then the dead's; and the step from 45, the whole island.
function from44( save ) {

	const all = [ ...people( save ), ...save.systems.life.dead ].map( ( one ) => one.id );
	for ( const { id, state } of people( save ) ) {

		delete state.knownNames;
		state.knownNames = all.filter( ( other ) => other !== id );

	}
	return seenAll( save );

}
// A save of today's as one of 43 would hold it: a building's work one number, and as `as44`.
function as43( save ) {

	as44( save );
	for ( const { state } of save.things ) if ( state.worked ) state.worked = state.worked.heavy + state.worked.fine;
	return save;

}
function as33( save ) {

	delete as44( as34( as43( save ) ) ).systems.language;
	delete save.systems.names;
	delete save.systems.chat;
	for ( const { state } of people( save ) ) {

		state.noticed = state.recent.map( ( { event: e } ) => e.kind === 'said' ? { who: e.who, tick: e.tick, said: e.words } : { who: e.who, tick: e.tick, gave: { [ e.item ]: e.count } } );
		delete state.recent;

	}
	return save;

}

// 28 to 29: the weather saved. A save of 28 is this build's without `systems.weather`.
{

	const session = new Session( input, new StandInAgent() );
	session.install( newGame( input, { seed: 13 } ) );
	session.advance( 5 * HOUR / 60, 24 * 60 );
	const old = as33( JSON.parse( session.save( VERSION ) ) );
	const tick = old.systems.clock.tick;
	delete old.systems.weather;
	old.format = 28;
	const carried = inspectSave( JSON.stringify( old ) );
	assert.equal( carried.kind, 'readable', 'a save of 28 is carried to the current format' );
	assert.equal( carried.from, 28 );
	const weather = carried.save.systems.weather;
	assert.deepEqual( weather.fronts, [ { start: tick, end: tick, from: START_SKY, to: START_SKY, fromWind: START_WIND, toWind: START_WIND } ], 'resting on the sky and wind a new game starts with, at its tick' );
	assert.deepEqual( weather.streams, seededStreams( 13 ), 'its streams the game\'s seed\'s' );
	assert.equal( weather.next, tick + ( DWELL.min + DWELL.span / 2 ) * TICKS_PER_UNIT, 'its next turn after the chain\'s mean hold' );
	const back = new Session( input, new StandInAgent() ), read = back.read( JSON.stringify( old ) );
	back.install( read.sim, read.record );
	back.advance( 2 * 24 * 60, 24 * 60 );
	assert.ok( back.sim.state.systems.weather.fronts.length > 1, 'and the weather turns as the game plays on' );
	console.log( `steps: a save of 28 carried to ${ SAVE_FORMAT }, its weather a new game's from its tick, played on two days` );

}

// 30 to 31: the land's resources taken from and marked, and buildings that take materials. A save of
// 30 is this build's without `systems.resources` and `systems.marks`, its sites holding nothing.
{

	const session = new Session( input, new StandInAgent() );
	const sim = newGame( input, { seed: 17 } );
	session.install( sim );
	const ids = [ 0, 1, 2 ].map( () => placeFirst( sim ).id );
	const [ built, begun, planned ] = ids.map( ( id ) => sim.state.buildings.find( ( b ) => b.id === id ) );
	built.worked = { ...CHEST_WORK };
	begun.worked = { heavy: 500, fine: 500 };
	const old = as33( JSON.parse( session.save( VERSION ) ) );
	delete old.systems.resources;
	delete old.systems.marks;
	old.format = 30;
	const carried = inspectSave( JSON.stringify( old ) );
	assert.deepEqual( [ carried.kind, carried.from ], [ 'readable', 30 ], 'a save of 30 is carried to the current format' );
	assert.deepEqual( [ carried.save.systems.resources, carried.save.systems.marks ], [ { amounts: {} }, { list: [] } ], 'every resource whole, nothing marked' );
	const items = ( id ) => carried.save.things.find( ( t ) => t.id === id ).state.items;
	assert.deepEqual( [ items( built.id ), items( begun.id ), items( planned.id ) ], [ {}, { branch: CHEST_BRANCHES }, {} ], 'a chest begun keeps going with its materials there; one built stays built, one only placed needs its own' );
	const back = new Session( input, new StandInAgent() ), read = back.read( JSON.stringify( old ) );
	back.install( read.sim, read.record );
	back.advance( SECONDS_PER_GAME_DAY / 2 / 60, 24 * 60 );
	const stage = ( id ) => back.sim.state.buildings.find( ( b ) => b.id === id );
	assert.ok( isBuilt( stage( begun.id ) ) && Object.keys( stage( begun.id ).items ).length === 0, 'the one begun is finished, its branches part of it' );
	console.log( `steps: a save of 30 carried to ${ SAVE_FORMAT }, its begun chest finished with the branches the step gave it, the one only placed short of its own` );

}

// 31 to 32: a felled tree grows back through sizes, kept in its amount. No tree could be felled in a
// save of 31, so the step carries it as it is; the size a save of 32 holds comes back as it was.
{

	const session = new Session( input, new StandInAgent() );
	const sim = newGame( input, { seed: 17 } );
	session.install( sim );
	const pine = sim.resources.list.find( ( r ) => r.kind === 'pine' );
	const old = as33( JSON.parse( session.save( VERSION ) ) );
	old.format = 31;
	const carried = inspectSave( JSON.stringify( old ) );
	assert.deepEqual( [ carried.kind, carried.from, carried.save.systems.resources ], [ 'readable', 31, old.systems.resources ], 'a save of 31 is carried as it is' );
	sim.state.systems.resources.amounts[ pine.id ] = { left: 1, bears: {}, next: { fell: sim.state.systems.clock.tick + SECONDS_PER_GAME_DAY }, size: 0.5 };
	const saved = session.save( VERSION ), read = new Session( input, new StandInAgent() ).read( saved );
	assert.deepEqual( read.sim.state.systems.resources.amounts[ pine.id ], sim.state.systems.resources.amounts[ pine.id ], 'a pine growing back keeps its size through a save' );
	assert.deepEqual( read.sim.resources.sizeAll(), { [ pine.id ]: 0.5 }, 'and hands it to the view' );
	const broken = JSON.parse( saved );
	broken.systems.resources.amounts[ pine.id ].size = 'half';
	assert.deepEqual( inspectSave( JSON.stringify( broken ) ), { kind: 'unreadable', why: 'broken' }, 'a size that is not a number reads as broken' );
	console.log( `steps: a save of 31 carried to ${ SAVE_FORMAT } as it is; a growing pine's size kept through a save` );

}

// 32 to 33: fishing, the axe and making things by hand gone. A save of 32 made by hand from one of
// today's: fish and an axe in a bag, fish in a chest's site, on a pile beside a stone and alone on a
// pile of their own, fish and a branch handed over and not yet noticed, an islander fishing at the
// shore, and the record's entry of a broken axe and of a fish given. `carried32` reads it through
// `chain`: null when it comes out as the save it was made from, the islander standing, else why not.
const made32 = ( () => {

	const session = new Session( input, new StandInAgent() );
	const sim = newGame( input, { seed: 23 } );
	session.install( sim );
	const chest = placeFirst( sim ).id;
	supply( sim, chest );
	const [ v, w ] = sim.state.villagers;
	v.bag.stone = 1;
	assert.equal( act( sim, v.id, [ { tool: 'do', args: { action: 'put', place: 'ground', item: 'stone', count: 1 } } ] )[ 0 ].ok, true, 'a stone put down' );
	v.bag.coconut = 1;
	w.recent.push( { event: { kind: 'gave', tick: 0, who: v.id, to: w.id, item: 'branch', count: 1 } } );
	const now = as34( JSON.parse( session.save( VERSION ) ) );
	const old = as33( JSON.parse( session.save( VERSION ) ) );
	old.format = 32;
	const thing = ( id ) => old.things.find( ( t ) => t.id === id ).state;
	Object.assign( thing( v.id ).bag, { fish: 2, axe: 1 } );
	thing( v.id ).action = { call: { tool: 'do', args: { action: 'fish', place: 'shore' } }, until: null };
	thing( w.id ).noticed.at( - 1 ).gave.fish = 1;
	thing( w.id ).noticed.push( { who: v.id, tick: 0, gave: { fish: 1 } } );
	thing( chest ).items.fish = 2;
	const pile = old.things.find( ( t ) => t.kind === 'pile' );
	pile.state.items.fish = 3;
	old.things.push( { id: `${ pile.id }f`, kind: 'pile', state: { ...pile.state, items: { fish: 1 } } } );
	old.record.entries.push( { kind: 'broke', tick: 0, who: v.id, text: 'axe' }, { kind: 'gave', tick: 0, who: v.id, to: [ w.id ], text: 'fish', count: 1 } );
	// what the step makes of it: today's save, the islander standing where it fished
	Object.assign( now.things.find( ( t ) => t.id === v.id ).state, { action: null, path: null } );
	return { old: JSON.stringify( old ), now: JSON.stringify( now ) };

} )();

function carried32( chain ) {

	const slot = inspectSave( made32.old, { chain, knows: knowsThing } );
	if ( slot.kind !== 'readable' ) return `it cannot be read (${ slot.kind === 'unreadable' ? slot.why : 'empty' })`;
	const text = JSON.stringify( slot.save );
	const left = [ 'fish', 'axe', 'shore', 'broke' ].filter( ( word ) => text.includes( `"${ word }"` ) );
	if ( left.length > 0 ) return `it still holds ${ left.join( ', ' ) }`;
	return text === made32.now ? null : 'it is not the save it was made from';

}

{

	assert.equal( carried32( MIGRATIONS ), null, 'a save of 32 comes out without its fish, its axe, its fishing and their record, the rest kept' );
	const back = new Session( input, new StandInAgent() ), read = back.read( made32.old );
	assert.notEqual( read, null, 'and loads' );
	back.install( read.sim, read.record );
	back.advance( 2 * 60, 24 * 60 );
	const faults = [
		[ 'a chain without the step', carried32( { ...MIGRATIONS, 32: undefined } ), /cannot be read \(version\)/ ],
		[ 'a step that keeps everything', carried32( { ...MIGRATIONS, 32: ( save ) => save } ), /still holds fish, axe, shore, broke/ ],
		[ 'a step that drops a pile whole', carried32( { ...MIGRATIONS, 32: ( save ) => {

			MIGRATIONS[ 32 ]( save );
			save.things = save.things.filter( ( t ) => t.kind !== 'pile' );
			return save;

		} } ), /not the save it was made from/ ],
	];
	for ( const [ fault, why, expected ] of faults ) assert.match( String( why ), expected, `the step from 32 checked with ${ fault } fails for it` );

	// a campfire's fuel is the building's `stored`: kept through a save and a load, and burnt alike after
	const session = new Session( input, new StandInAgent() );
	const sim = newGame( input, { seed: 23 } );
	session.install( sim );
	const id = placeFirst( sim, 'campfire' ).id, fire = sim.state.buildings.find( ( b ) => b.id === id );
	fire.worked = { ...CAMPFIRE_WORK };
	fire.stored = 5.25;
	const saved = session.save( VERSION ), other = new Session( input, new StandInAgent() ), file = other.read( saved );
	other.install( file.sim, file.record );
	const stored = ( s ) => s.sim.state.buildings.find( ( b ) => b.id === id ).stored;
	assert.equal( stored( other ), 5.25, 'a campfire\'s stored fuel kept through a save' );
	assert.equal( other.save( VERSION ), saved, 'and saved back the same' );
	session.advance( 60, 24 * 60 );
	other.advance( 60, 24 * 60 );
	assert.ok( stored( other ) < 5.25 && stored( other ) === stored( session ), `burnt alike as both play on (${ stored( other ).toFixed( 2 ) } left after an hour)` );
	console.log( `steps: a save of 32 carried to ${ SAVE_FORMAT } without fish, axes, fishing or their record, the rest as it was, loaded and played on; planted faults fail it (${ faults.map( ( f ) => f[ 1 ] ).join( '; ' ) }); a campfire's stored fuel kept through a save` );

}

// 33 to 34: what an islander noticed is in its recent events, with what else its agent is asked by.
// `carried33` reads a save of 33 made by hand from one of today's, with words and a gift noticed:
// null when it comes out as the save it was made from, less what a load fills in and the words heard
// (no longer kept from 38 to 39), else why not.
{

	const session = new Session( input, new StandInAgent() );
	session.install( newGame( input, { seed: 29 } ) );
	const [ v, w ] = session.sim.state.villagers;
	session.advance( 2 * HOUR / 60, 24 * 60 );
	w.recent.push( { event: { kind: 'said', tick: 5, who: v.id, words: 'hello' } }, { event: { kind: 'gave', tick: 6, who: v.id, to: w.id, item: 'branch', count: 2 } } );
	const today = session.save( VERSION ), old = JSON.stringify( { ...as33( JSON.parse( today ) ), format: 33 } ), now = as34( JSON.parse( today ) );
	for ( const { state } of people( now ) ) state.recent = state.recent.filter( ( { event: e } ) => e.kind !== 'said' );
	assert.ok( old.includes( '"noticed":[{' ) && ! old.includes( '"language"' ) && ! old.includes( '"recent"' ), 'a save of 33 as that build wrote it' );
	const carried33 = ( chain ) => {

		const slot = inspectSave( old, { chain, knows: knowsThing } );
		if ( slot.kind !== 'readable' ) return `it cannot be read (${ slot.kind === 'unreadable' ? slot.why : 'empty' })`;
		return JSON.stringify( slot.save ) === JSON.stringify( now ) ? null : 'it is not the save it was made from';

	};
	assert.equal( carried33( MIGRATIONS ), null, 'a save of 33 comes out with what was noticed as recent events' );
	const back = new Session( input, new StandInAgent() ), read = back.read( old );
	back.install( read.sim, read.record );
	const body = back.sim.state.villagers[ 1 ], fresh = newGame( input ).state.villagers[ 1 ];
	assert.deepEqual( body.recent.map( ( r ) => r.event.kind ), [ 'gave' ] );
	for ( const key of FILLED.filter( ( k ) => k !== 'wake' ) ) assert.deepEqual( body[ key ], fresh[ key ], `its ${ key } is a new islander's` );
	back.advance( 24 * HOUR / 60, 24 * 60 );
	assert.ok( back.sim.state.villagers.every( ( u ) => u.recent.some( ( r ) => r.event.kind === 'finished' ) ), 'and they set out on things as it plays on' );
	const faults = [
		[ 'a chain without the step', carried33( { ...MIGRATIONS, 33: undefined } ), /cannot be read \(version\)/ ],
		[ 'a step that keeps everything', carried33( { ...MIGRATIONS, 33: ( save ) => save } ), /cannot be read \(broken\)/ ],
		[ 'a step that forgets what was noticed', carried33( { ...MIGRATIONS, 33: ( save ) => {

			for ( const { state } of people( save ) ) state.noticed = [];
			return MIGRATIONS[ 33 ]( save );

		} } ), /not the save it was made from/ ],
	];
	for ( const [ fault, why, expected ] of faults ) assert.match( String( why ), expected, `the step from 33 checked with ${ fault } fails for it` );
	console.log( `steps: a save of 33 carried to ${ SAVE_FORMAT }, the gift noticed kept as a recent event, loaded and played on a day; planted faults fail it (${ faults.map( ( f ) => f[ 1 ] ).join( '; ' ) })` );

}

// 34 to 35: what the islanders call the player and themselves, as a new game has it.
{

	const session = new Session( input, new StandInAgent() );
	session.install( newGame( input, { seed: 31 } ) );
	const today = session.save( VERSION ), old = JSON.parse( today );
	delete old.systems.names;
	old.format = 34;
	const carried = inspectSave( JSON.stringify( old ) );
	assert.equal( carried.kind, 'readable', 'a save of 34 is carried to the current format' );
	assert.deepEqual( carried.save, from44( JSON.parse( today ) ), 'and comes out as the game it was made from' );
	const unnamed = inspectSave( JSON.stringify( old ), { chain: { ...MIGRATIONS, 34: ( save ) => save }, knows: knowsThing } );
	assert.equal( unnamed.why, 'broken', 'a step that names nobody is caught' );
	// of two alike in an older save the second gets a number
	const twice = JSON.parse( JSON.stringify( old ) ), people = twice.things.filter( ( x ) => x.kind === 'person' ), [ first, second ] = people;
	second.state.name = first.state.name;
	assert.deepEqual( inspectSave( JSON.stringify( twice ) ).save.things.filter( ( x ) => x.kind === 'person' ).slice( 0, 2 ).map( ( x ) => x.state.name ), [ first.state.name, `${ first.state.name }2` ], 'no name is carried twice' );
	// given names are kept, and no islander gets one another has or had, the player's included
	const sim = newGame( input, { names: { player: '林浩', people: '海民' } } );
	for ( let i = 0; i < 30; i ++ ) sim.addIslander( { sex: 'male' } );
	const all = sim.state.villagers.map( ( v ) => v.name );
	assert.ok( new Set( all ).size === all.length && ! all.includes( '林浩' ), 'every name is one person\'s' );
	console.log( `steps: a save of 34 carried to ${ SAVE_FORMAT } with what the player is called; ${ all.length } islanders, no name twice` );

}

// 35 to 36 and 36 to 37: a plan of what to do first and what not to became the things it sets out
// to do, and one that went until so many were in its place keeps so many there. Each step alone,
// then the chain from each to today's format: the plan gone with 37 to 38, the save plays on.
{

	const session = new Session( input, new StandInAgent() );
	session.install( newGame( input, { seed: 31 } ) );
	const today = session.save( VERSION ), old = JSON.parse( today );
	people( old ).forEach( ( { state }, i ) => {

		state.mind.plan = [ { text: 'wood, then rest', not: [ 'follow' ], first: [ 'take gather shrub', 'sleep' ] }, { text: '', not: [ 'use' ], first: [] } ][ Math.min( i, 1 ) ];

	} );
	const at35 = migrate( structuredClone( old ), 35, 36 );
	const [ first, second ] = people( at35 ).map( ( x ) => x.state.mind.plan );
	assert.deepEqual( first, { text: 'wood, then rest', tasks: [ { what: 'take gather shrub', did: 0, got: 0 }, { what: 'sleep', did: 0, got: 0 } ] }, 'what was put first is what there is to do, what was set aside gone' );
	assert.deepEqual( second, { text: '', tasks: [] } );
	const keeping = structuredClone( old );
	people( keeping )[ 0 ].state.mind.plan = { text: 'keep the fire', tasks: [ { what: 'feed campfire1 branch', until: 6, did: 2, got: 5, over: true }, { what: 'store chest1 branch', amount: 3, until: 9, did: 0, got: 0 }, { what: 'take gather shrub', amount: 4, did: 1, got: 2 } ] };
	const at36 = migrate( structuredClone( keeping ), 36, 37 );
	assert.deepEqual( people( at36 )[ 0 ].state.mind.plan.tasks, [ { what: 'feed campfire1 branch', keep: 6, did: 2, got: 5 }, { what: 'store chest1 branch', keep: 9, did: 0, got: 0 }, { what: 'take gather shrub', amount: 4, did: 1, got: 2 } ], 'what went until so many were there keeps so many, back in the plan and counted there alone; the rest as it was' );
	for ( const format of [ 35, 36 ] ) {

		const save = { ...structuredClone( old ), format };
		const carried = inspectSave( JSON.stringify( save ) );
		assert.equal( carried.kind, 'readable', `a save of ${ format } is carried to the current format` );
		const back = new Session( input, new StandInAgent() ), read = back.read( JSON.stringify( save ) );
		assert.ok( read.sim, 'it loads' );
		back.install( read.sim, read.record );
		read.sim.agent = { choose: () => ( {} ), think: () => [] };
		read.sim.step( 60 );
		assert.equal( read.sim.state.villagers[ 0 ].mind.plan, '', 'and plays on without its plan' );

	}
	const idle = migrate( structuredClone( old ), 35, 36, { ...MIGRATIONS, 35: ( save ) => save } );
	assert.ok( ! people( idle )[ 0 ].state.mind.plan.tasks, 'a step 35 that leaves the plan as it was is caught' );
	const idle36 = migrate( structuredClone( keeping ), 36, 37, { ...MIGRATIONS, 36: ( save ) => save } );
	assert.ok( people( idle36 )[ 0 ].state.mind.plan.tasks[ 0 ].keep === undefined, 'a step 36 that leaves the plan as it was is caught' );
	console.log( `steps: saves of 35 and 36 carried with their plans, each step alone, and on to ${ SAVE_FORMAT } without them` );

}

// 37 to 38: the body picks each step and the mind writes its intent: the plan goes, the intent
// starts blank, nothing disabled; what it was doing goes on only where it is one of the body's
// actions; what it could not do is no longer kept (nothing is left out for having failed); the
// reasons to think are the player's words and its own wish, no failure counted; what it said is what
// it meant to say, and (38 to 39) neither is kept further on.
{

	const session = new Session( input, new StandInAgent() );
	session.install( newGame( input, { seed: 31 } ) );
	const old = JSON.parse( session.save( VERSION ) ), [ who, other ] = people( old );
	const tick = old.systems.clock.tick;
	Object.assign( who.state, {
		activity: { does: 'feed', args: { place: 'campfire1', item: 'branch', from: 'bag' }, since: tick, did: {}, ran: false, misses: 0, load: { item: 'branch', n: 2 } },
		couldNot: { 'feed campfire1 branch bag': tick + 60, 'fuel campfire1 branch': tick + 60 },
		recent: [ { event: { kind: 'said', tick, who: who.id, words: 'Hello', to: 'all' } }, { event: { kind: 'said', tick, who: other.id, words: 'Hi' } }, { event: { kind: 'finished', tick, who: who.id, does: 'goto', args: { place: 'chest1' }, outcome: 'done' }, times: 3 }, { event: { kind: 'fulfilled', tick, who: who.id, what: 'sleep' } } ],
	} );
	who.state.mind = { model: '', documents: { self: '我怕黑。', origin: '', aim: '' }, plan: { text: 'wood', tasks: [ { what: 'take gather shrub', did: 0, got: 0 } ] } };
	who.state.wake = { ...who.state.wake, mind: [ 'plan', 'spoken-to' ], thinking: [ 'stuck' ], minded: { plan: tick }, settled: tick };
	other.state.activity = { does: 'harvest', args: { way: 'gather', place: 'shrub' }, since: tick, did: {}, ran: false, misses: 0 };
	old.format = 37;
	const carried = inspectSave( JSON.stringify( old ) );
	assert.equal( carried.kind, 'readable', 'a save of 37 is carried to the current format' );
	const [ a, b ] = people( carried.save ).map( ( x ) => x.state );
	assert.deepEqual( a.mind, { model: '', self: [ '我怕黑。' ], earlier: null, dream: '', plan: '' }, 'the plan of things to do gone, today\'s blank' );
	assert.equal( a.activity, null, 'what is not one of the body\'s actions stops' );
	assert.deepEqual( b.activity.bag, other.state.bag, 'one of them goes on, with what it carried as its start' );
	assert.equal( 'couldNot' in a, false, 'what it could not do no longer kept' );
	assert.deepEqual( [ a.wake.mind, a.wake.thinking, a.wake.minded, a.wake.settled, a.wake.failures ], [ [ 'spoken-to' ], [], undefined, undefined, 0 ], 'the reasons to think the player\'s words and its own wish, no failure counted' );
	assert.deepEqual( migrate( structuredClone( old ), 37, 38 ).things.find( ( x ) => x.id === who.id ).state.recent, [ { event: { kind: 'meant', tick, who: who.id, words: 'Hello' } }, { event: { kind: 'said', tick, who: other.id, words: 'Hi' } }, { event: { kind: 'finished', tick, who: who.id, does: 'goto', args: { place: 'chest1' }, outcome: 'done', since: tick } } ], 'its own words what it meant, a step its start, no counts' );
	assert.deepEqual( a.recent, [ { event: { kind: 'finished', tick, who: who.id, does: 'goto', args: { place: 'chest1' }, outcome: 'done', since: tick } } ], 'and on to today\'s, the words said and heard no longer kept' );
	const back = new Session( input, new StandInAgent() ), read = back.read( JSON.stringify( old ) );
	assert.ok( read.sim, 'it loads' );
	back.install( read.sim, read.record );
	read.sim.step( 600 );
	assert.ok( read.sim.state.villagers.every( ( v ) => v.mind.plan === '' ), 'and plays on' );
	const idle = inspectSave( JSON.stringify( old ), { chain: { ...MIGRATIONS, 37: ( save ) => save }, knows: knowsThing } );
	assert.ok( idle.kind !== 'readable' || JSON.stringify( people( idle.save )[ 0 ] ) !== JSON.stringify( people( carried.save )[ 0 ] ), 'a step that leaves the plan as it was is caught' );
	console.log( 'steps: a save of 37 carried without its plan, what it was doing kept only where the body does it' );

}

// 38 to 39: words are written in chats, not said aloud. A save of 38 is today's with no chats and no
// island's name, each islander saying a line with another waiting, its recent events holding words
// heard, said and meant (heard ones unread) and an intent planned without its words, its mind
// waiting without the roll that orders it. The chat of everyone comes out empty, named 蓬莱, the
// lines and the words gone, the rest as it was; it loads and plays on.
{

	const session = new Session( input, new StandInAgent() );
	session.install( newGame( input, { seed: 37 } ) );
	session.advance( HOUR / 60, 24 * 60 );
	const today = JSON.parse( session.save( VERSION ) ), old = structuredClone( today ), [ who, other ] = people( old );
	const tick = old.systems.clock.tick;
	delete old.systems.chat;
	delete old.systems.names.island;
	for ( const { state } of people( old ) ) {

	state.speech = { until: tick + 5, waiting: [ { words: 'and then', to: 'player' } ] };
	delete state.wake.since;

	}
	const kept = who.state.recent.length;
	who.state.recent.push( { event: { kind: 'said', tick, who: other.id, words: 'Hi', to: [ who.id ] }, unread: true }, { event: { kind: 'meant', tick, who: who.id, words: 'Hello' } }, { event: { kind: 'planned', tick, who: who.id } } );
	old.format = 38;
	const carried = inspectSave( JSON.stringify( old ) );
	assert.deepEqual( [ carried.kind, carried.from ], [ 'readable', 38 ], 'a save of 38 is carried to the current format' );
	assert.deepEqual( [ carried.save.systems.chat, carried.save.systems.names ], [ newChats(), today.systems.names ], 'the chat of everyone empty, named after the island as a new game names it' );
	const [ a, b ] = people( carried.save ).map( ( x ) => x.state );
	assert.ok( ! ( 'speech' in a ) && ! ( 'speech' in b ), 'the lines being said and waiting gone' );
	assert.deepEqual( a.recent.slice( kept ), [ { event: { kind: 'planned', tick, who: who.id, text: '' } } ], 'the words heard and meant gone, an intent planned without its words' );
	assert.deepEqual( [ 'sure' in a.wake, a.wake.since ], [ false, 0 ], 'the minds waiting in the order of the roll' );
	assert.deepEqual( lost( seenAll( today ), carried.save ).filter( ( path ) => ! /^\/systems\/chat\//.test( path ) ), [], 'the rest as it was' );
	const back = new Session( input, new StandInAgent() ), read = back.read( JSON.stringify( old ) );
	assert.ok( read.sim, 'it loads' );
	back.install( read.sim, read.record );
	assert.equal( read.sim.villager( who.id ).chat, undefined, 'and gone again with the chats (40 to 41)' );
	back.advance( 2 * HOUR / 60, 24 * 60 );
	assert.equal( inspectSave( back.save( VERSION ) ).kind, 'readable', 'and plays on, saved as today\'s' );
	const idle = inspectSave( JSON.stringify( old ), { chain: { ...MIGRATIONS, 38: ( save ) => save }, knows: knowsThing } );
	assert.equal( idle.kind, 'unreadable', 'a step that leaves it as it was is caught' );
	console.log( 'steps: a save of 38 carried with an empty chat of everyone named after the island, the lines and words gone' );

}

// 39 to 40 and 41 to 42: a mind once kept three documents, an intent, a pool of actions some of
// them off, and from 40 a diary and notes. A save of 41 is today's with those in place of what a
// mind keeps now, with what each of the tools that are gone left in an islander's recent events and
// in the record. What it wrote of itself becomes sentences, its aim its dream, its intent its plan;
// what those tools left goes, and a thought has no news in it. A diary and notes with something in
// them become the days it no longer remembers as they happened (42 to 43): what the diary had summed
// up, its entries, what it noted of each by name, the dead's too, with the days they are of. A save
// of 39 has no diary and no notes, and comes out with neither.
{

	const session = new Session( input, new StandInAgent() );
	session.install( newGame( input, { seed: 41 } ) );
	session.advance( HOUR / 60, 24 * 60 );
	const today = JSON.parse( session.save( VERSION ) ), old = structuredClone( today ), [ who, other ] = people( old ), tick = old.systems.clock.tick;
	const diary = { earlier: '', entries: [ { tick, text: '今天很平静。' } ] }, notes = { player: { text: '说话算数。', tick } };
	who.state.mind = { model: '', documents: { self: '我怕黑。\n\n我喜欢海。', origin: '我从海上来。', aim: ' 去看看海那边。 ' }, intent: '先去捡树枝。', disabled: [ 'shrub' ], diary, notes };
	for ( const { id, state } of people( old ) ) if ( id !== who.id ) state.mind = { model: 'm', documents: { self: '', origin: '', aim: '' }, intent: '', disabled: [], diary: { earlier: '', entries: [] }, notes: {} };
	const kept = who.state.recent.length, event = ( kind, more = {} ) => ( { event: { kind, tick, who: who.id, ...more } } );
	who.state.recent.push( event( 'thought' ), event( 'wrote', { document: 'self' } ), event( 'pooled', { rows: [ 'self' ], on: false } ), event( 'misnamed', { rows: [ 'x' ], on: false } ), event( 'jotted', { text: 'x' } ), event( 'merged', { through: 1 } ), event( 'noted', { about: 'player' } ), event( 'unnoted', { about: 'x' } ), event( 'reacted', { to: 'player', n: 1, reaction: 'nod', heard: [] } ), event( 'overran', { document: 'self' } ), event( 'overran', { memory: 'diary', room: 1, size: 2 } ), event( 'overran' ), event( 'unsaid', { words: '有人吗', to: [], all: true } ), event( 'unsaid', { words: '喂', to: [ other.id ] } ), event( 'planned', { text: '先去捡树枝。' } ) );
	const entries = old.record.entries.length;
	for ( const kind of [ 'reacted', 'jotted', 'merged', 'noted', 'wrote', 'pooled', 'planned' ] ) old.record.entries.push( { kind, tick, who: who.id, text: 'x' } );
	old.format = 41;
	const carried = inspectSave( JSON.stringify( old ) );
	assert.deepEqual( [ carried.kind, carried.from ], [ 'readable', 41 ], 'a save of 41 is carried to the current format' );
	const [ a, b ] = people( carried.save ).map( ( x ) => x.state );
	assert.deepEqual( a.mind, { model: '', self: [ '我怕黑。', '我喜欢海。', '我从海上来。' ], earlier: { text: '今天很平静。岛主：说话算数。', from: 1, to: 1 }, dream: '去看看海那边。', plan: '先去捡树枝。' }, 'what it wrote of itself its sentences, its aim its dream, its intent its plan, its diary and notes its days grown old' );
	assert.deepEqual( b.mind, { model: 'm', self: [], earlier: null, dream: '', plan: '' }, 'a mind that wrote nothing keeps nothing' );
	assert.deepEqual( a.recent.slice( kept ), [ event( 'thought', { unread: 0 } ), event( 'overran' ), event( 'unsaid', { words: '喂', to: [ other.id ] } ), event( 'planned', { text: '先去捡树枝。' } ) ], 'what the tools that are gone left goes from what it remembers' );
	assert.deepEqual( carried.save.record.entries.slice( entries ).map( ( e ) => e.kind ), [ 'planned' ], 'and from the record' );
	assert.deepEqual( lost( seenAll( today ), carried.save ).filter( ( path ) => ! /\/mind\//.test( path ) ), [], 'the rest as it was' );
	assert.deepEqual( a.recent.slice( 0, kept ), who.state.recent.slice( 0, kept ), 'what it remembers else' );
	const back = new Session( input, new StandInAgent() ), read = back.read( JSON.stringify( old ) );
	assert.ok( read.sim, 'it loads' );
	back.install( read.sim, read.record );
	back.advance( HOUR / 60, 24 * 60 );
	const again = inspectSave( back.save( VERSION ) );
	assert.equal( again.kind, 'readable', 'and plays on, saved as today\'s' );
	assert.deepEqual( people( again.save )[ 0 ].state.mind.earlier, a.mind.earlier, 'the days grown old as they were' );
	const idle = inspectSave( JSON.stringify( old ), { chain: { ...MIGRATIONS, 41: ( save ) => save }, knows: knowsThing } );
	assert.ok( idle.kind !== 'readable' || people( idle.save )[ 0 ].state.mind.self === undefined, 'a step that leaves it as it was is caught' );
	// from 42: an English game's, a diary summed up once and written over days, notes on one who died;
	// a diary alone, begun on a later day
	const at42 = structuredClone( today ), [ ash, bo ] = people( at42 ), day = ( n ) => ( n - 1 ) * 24 * HOUR;
	at42.systems.language = { ...at42.systems.language, tag: 'en' };
	at42.systems.life.dead.push( { ...structuredClone( at42.systems.life.dead[ 0 ] ?? {} ), id: 'v9', name: 'Cleo' } );
	delete ash.state.mind.earlier;
	delete bo.state.mind.earlier;
	Object.assign( ash.state.mind, { diary: { earlier: 'We came here', merged: day( 2 ), entries: [ { tick: day( 3 ), text: 'Cold night.' } ] }, notes: { v9: { text: ' Kind. ', tick: day( 5 ) }, v77: { text: 'Who?', tick: day( 8 ) } } } );
	Object.assign( bo.state.mind, { diary: { earlier: '', entries: [ { tick: day( 3 ), text: 'Rested.' }, { tick: day( 4 ), text: '' } ] } } );
	at42.systems.life.dead.push( null );
	// (a diary summed up alone, up to the day it was)
	Object.assign( people( at42 )[ 2 ].state.mind, { diary: { earlier: 'Busy days.', merged: day( 9 ), entries: [] } } );
	delete people( at42 )[ 2 ].state.mind.earlier;
	const after = people( migrate( at42, 42, 43 ) ).map( ( x ) => x.state.mind );
	assert.deepEqual( after.slice( 0, 3 ).map( ( x ) => x.earlier ), [ { text: 'We came here. Cold night. Cleo: Kind.', from: 1, to: 5 }, { text: 'Rested.', from: 3, to: 3 }, { text: 'Busy days.', from: 1, to: 9 } ], 'the diary and the notes one text, with the days they are of' );
	assert.ok( after.every( ( x ) => ! ( 'diary' in x ) && ! ( 'notes' in x ) ) && after.slice( 3 ).every( ( x ) => x.earlier === null ), 'and gone themselves; a mind that had neither has nothing told' );
	const unread = inspectSave( JSON.stringify( old ), { chain: { ...MIGRATIONS, 42: ( save ) => save }, knows: knowsThing } );
	assert.ok( unread.kind !== 'readable' || people( unread.save )[ 0 ].state.mind.earlier === undefined, 'a step from 42 that leaves it as it was is caught' );
	// from 39
	for ( const { state } of people( old ) ) {

		delete state.mind.diary;
		delete state.mind.notes;

	}
	other.state.mind.intent = '歇着。';
	old.format = 39;
	const at40 = migrate( structuredClone( old ), 39, 40 );
	assert.deepEqual( people( at40 ).map( ( x ) => [ x.state.mind.diary, x.state.mind.notes ] ), people( old ).map( () => [ { earlier: '', entries: [] }, {} ] ), 'a step from 39: an empty diary and no notes' );
	const from39 = inspectSave( JSON.stringify( old ) );
	assert.deepEqual( [ from39.kind, people( from39.save )[ 1 ].state.mind ], [ 'readable', { model: 'm', self: [], earlier: null, dream: '', plan: '歇着。' } ], 'a save of 39 is carried to the current format, with neither' );
	console.log( 'steps: saves of 39, 41 and 42 carried with what each mind wrote as its sentences, its dream, its plan and its days grown old' );

}

// 40 to 41: words are said out loud, not written in chats. A save of 40 is today's with the chats
// (the chat of everyone and one of the player's with an islander, three messages, and three of the
// player's held: to that islander in their chat, to everyone, a nudge naming another), how far each
// islander read them, and in the first islander's recent events the messages of its chat with the
// player and a reaction there. The chats and the reading go, the count of lines goes on from the
// messages', the words held are kept to those they were for, the messages of its own chat become
// words between the two, the reaction goes, the rest as it was; it loads and plays on.
{

	const session = new Session( input, new StandInAgent() );
	session.install( newGame( input, { seed: 43 } ) );
	session.advance( HOUR / 60, 24 * 60 );
	const today = JSON.parse( session.save( VERSION ) ), old = structuredClone( today ), [ who, other ] = people( old );
	const tick = old.systems.clock.tick, direct = `player:${ who.id }`;
	old.systems.chat = {
		count: 3, quiet: 100,
		groups: [ { id: 'island', members: 'all', dropped: 0, messages: [ { n: 1, group: 'island', tick, from: other.id, words: 'hello' } ] }, { id: direct, members: [ 'player', who.id ], dropped: 0, messages: [ { n: 2, group: direct, tick, from: 'player', words: 'hi' }, { n: 3, group: direct, tick, from: who.id, words: 'yes' } ] } ],
		held: [ { n: 4, group: direct, tick, from: 'player', words: 'come' }, { n: 5, group: 'island', tick, from: 'player', words: 'all of you', at: 'all' }, { n: 6, group: 'island', tick, from: 'player', at: [ other.id ] } ],
	};
	for ( const { state } of people( old ) ) state.chat = { read: { island: 1 } };
	const kept = who.state.recent.length;
	who.state.recent.push( { event: { kind: 'said', tick, who: 'player', group: direct, n: 2, words: 'hi' } }, { event: { kind: 'said', tick, who: who.id, group: direct, n: 3, words: 'yes' } }, { event: { kind: 'reacted', tick, who: 'player', group: direct, n: 7, to: 3, reaction: 'like' } } );
	old.format = 40;
	const carried = inspectSave( JSON.stringify( old ) );
	assert.deepEqual( [ carried.kind, carried.from ], [ 'readable', 40 ], 'a save of 40 is carried to the current format' );
	assert.deepEqual( carried.save.systems.chat, { count: 3, held: [ { tick, to: [ who.id ], words: 'come' }, { tick, to: 'all', words: 'all of you' }, { tick, to: [ other.id ] } ], quiet: 100 }, 'the chats gone, the count going on, the words held kept to those they were for' );
	const [ a, b ] = people( carried.save ).map( ( x ) => x.state );
	assert.ok( ! ( 'chat' in a ) && ! ( 'chat' in b ), 'how far each read gone' );
	assert.deepEqual( a.recent.slice( kept ), [ { event: { kind: 'said', tick, who: 'player', n: 2, words: 'hi', to: [ who.id ], heard: [ who.id ] } }, { event: { kind: 'said', tick, who: who.id, n: 3, words: 'yes', to: [ 'player' ], heard: [] } } ], 'its chat with the player words between the two, the reaction gone' );
	assert.deepEqual( lost( seenAll( today ), carried.save ).filter( ( path ) => ! /^\/systems\/chat\//.test( path ) ), [], 'the rest as it was' );
	const back = new Session( input, new StandInAgent() ), read = back.read( JSON.stringify( old ) );
	assert.ok( read.sim, 'it loads' );
	back.install( read.sim, read.record );
	back.advance( HOUR / 60, 24 * 60 );
	assert.equal( inspectSave( back.save( VERSION ) ).kind, 'readable', 'and plays on, saved as today\'s' );
	const idle = inspectSave( JSON.stringify( old ), { chain: { ...MIGRATIONS, 40: ( save ) => save }, knows: knowsThing } );
	assert.equal( idle.kind, 'unreadable', 'a step that leaves it as it was is caught' );
	console.log( 'steps: a save of 40 carried without its chats, the player\'s words held and its own chat kept as words said' );

}

// 43 to 44: a building's work is heavy work and fine work. A save of 43 holds one number for each
// building: one of each kind built, one half built and one only placed. The step shares the number as
// the kind's work is shared, so the built is built, the half built half built in both parts, and the
// sum is what it was; the rest as it was; it loads, and the half built are built as it plays on.
{

	const session = new Session( input, new StandInAgent() );
	const sim = newGame( input, { seed: 47 } );
	session.install( sim );
	// (what each kind's work was as the format changed, kept here as the step keeps it)
	const works = { bed: { heavy: 3600, fine: 7200 }, chest: { heavy: 1800, fine: 1800 }, campfire: { heavy: 720, fine: 180 } };
	const sites = Object.entries( works ).flatMap( ( [ kind, work ] ) => [ 1, 0.5, 0 ].map( ( done ) => {

		const { id } = placeFirst( sim, kind ), b = sim.state.buildings.find( ( x ) => x.id === id );
		if ( done === 0.5 ) supply( sim, id );
		b.worked = { heavy: work.heavy * done, fine: work.fine * done };
		return { id, done, worked: { ...b.worked } };

	} ) );
	const today = from44( JSON.parse( session.save( VERSION ) ) ), old = JSON.stringify( { ...as43( structuredClone( today ) ), format: 43 } );
	const wrong = ( chain ) => {

		const carried = inspectSave( old, { chain, knows: knowsThing } );
		if ( carried.kind !== 'readable' ) return 'it is not read';
		const worked = ( id ) => carried.save.things.find( ( t ) => t.id === id ).state.worked;
		for ( const site of sites ) if ( JSON.stringify( worked( site.id ) ) !== JSON.stringify( site.worked ) ) return `${ site.id }, ${ site.done } built, holds ${ JSON.stringify( worked( site.id ) ) }`;
		return JSON.stringify( carried.save ) === JSON.stringify( today ) ? null : 'the rest is not as it was';

	};
	assert.equal( wrong( MIGRATIONS ), null, 'a save of 43 is carried to the current format, its work shared as each kind\'s is' );
	const damaged = JSON.parse( old ), first = damaged.things.find( ( t ) => t.id === sites[ 0 ].id );
	first.state.worked = null;
	assert.deepEqual( inspectSave( JSON.stringify( damaged ), { chain: MIGRATIONS, knows: knowsThing } ).save.things.find( ( t ) => t.id === first.id ).state.worked, { heavy: 0, fine: 0 }, 'work that is no number is none done' );
	const read = new Session( input, new StandInAgent() ).read( old ), left = sites.filter( ( s ) => s.done === 0.5 );
	const state = ( id ) => read.sim.state.buildings.find( ( b ) => b.id === id );
	assert.deepEqual( sites.map( ( { id } ) => isBuilt( state( id ) ) ), sites.map( ( s ) => s.done === 1 ), 'the built are built, and no other' );
	const back = new Session( input, new StandInAgent() );
	back.install( read.sim, read.record );
	back.advance( SECONDS_PER_GAME_DAY / 60, 24 * 60 );
	assert.ok( left.every( ( { id } ) => isBuilt( back.sim.state.buildings.find( ( b ) => b.id === id ) ) ), 'the half built are built as it plays on' );
	const faults = [
		[ 'a chain whose step leaves it as it was', wrong( { ...MIGRATIONS, 43: ( save ) => save } ), /holds \d+/ ],
		[ 'a step that calls it all heavy work', wrong( { ...MIGRATIONS, 43: ( save ) => {

			for ( const { state: s } of save.things ) if ( typeof s.worked === 'number' ) s.worked = { heavy: s.worked, fine: 0 };
			return save;

		} } ), /bed1, 1 built/ ],
	];
	for ( const [ fault, why, expected ] of faults ) assert.match( String( why ), expected, `the step from 43 checked with ${ fault } fails for it` );
	console.log( `steps: a save of 43 carried with its ${ sites.length } buildings' work in two parts, the half built finished as it plays on; planted faults fail it` );

}

// 44 to 45: an islander knows the names it has heard. In a save of 44 everyone knew everyone, so the
// step has each know every other, the dead too, and the dead keep the look they had; the rest as it
// was; it loads, all of them are read by name, and someone who comes after is not.
{

	const session = new Session( input, new StandInAgent() );
	const sim = newGame( input, { seed: 53, bodies: [ {}, {}, {}, {} ] } );
	session.install( sim );
	const gone = sim.state.villagers[ 1 ];
	Object.assign( gone, { health: 0.01, needs: { ...gone.needs, hydration: 0 } } );
	for ( let t = 0; t < 2 * HOUR && sim.state.systems.life.dead.length === 0; t ++ ) session.advance( 1 / 60, 24 * 60 );
	assert.deepEqual( sim.state.systems.life.dead.map( ( d ) => [ d.id, d.look ] ), [ [ gone.id, gone.look ] ], 'one dies, and keeps its look' );
	const now = JSON.parse( session.save( VERSION ) ), today = from44( structuredClone( now ) ), old = JSON.stringify( { ...as44( structuredClone( now ) ), format: 44 } );
	assert.ok( ! old.includes( 'knownNames' ) && now.things.some( ( t ) => t.state.knownNames?.length === 0 ), 'a save of 44 holds no names known, and in today\'s game nobody knows one by itself' );
	const wrong = ( chain ) => {

		const carried = inspectSave( old, { chain, knows: knowsThing } );
		if ( carried.kind !== 'readable' ) return 'it is not read';
		for ( const { id, state } of people( carried.save ) ) if ( state.knownNames?.length !== 3 || state.knownNames.includes( id ) ) return `${ id } knows ${ state.knownNames }`;
		if ( carried.save.systems.life.dead[ 0 ].look !== gone.look ) return 'the dead has another look';
		return isDeepStrictEqual( carried.save, today ) ? null : 'the rest is not as it was';

	};
	assert.equal( wrong( MIGRATIONS ), null, 'a save of 44 is carried to the current format, everyone known to everyone by name' );
	const back = new Session( input, new StandInAgent() ), read = back.read( old );
	back.install( read.sim, read.record );
	const roll = [ ...back.sim.state.villagers ], names = Object.fromEntries( [ ...roll, gone ].map( ( v ) => [ v.id, v.name ] ) );
	for ( const v of roll ) assert.deepEqual( perceive( back.sim, v ).names, names, `${ v.id } reads everyone by name, the dead too` );
	const late = back.sim.addIslander();
	assert.ok( roll.every( ( v ) => ! ( late in perceive( back.sim, v ).names ) ), 'and not someone who comes after' );
	back.advance( 2 * HOUR / 60, 24 * 60 );
	assert.equal( inspectSave( back.save( VERSION ) ).kind, 'readable', 'it plays on, saved as today\'s' );
	const faults = [
		[ 'a chain without the step', wrong( { ...MIGRATIONS, 44: undefined } ), /not read/ ],
		[ 'a step that leaves it as it was', wrong( { ...MIGRATIONS, 44: ( save ) => save } ), /knows undefined/ ],
		[ 'a step that forgets the dead', wrong( { ...MIGRATIONS, 44: ( save ) => {

			const all = people( save ).map( ( one ) => one.id );
			for ( const { id, state } of people( save ) ) state.knownNames = all.filter( ( other ) => other !== id );
			return save;

		} } ), /knows v\d,v\d$/ ],
		[ 'a step that gives the dead one look', wrong( { ...MIGRATIONS, 44: ( save ) => {

			MIGRATIONS[ 44 ]( save ).systems.life.dead[ 0 ].look = 0;
			return save;

		} } ), /another look/ ],
	];
	for ( const [ fault, why, expected ] of faults ) assert.match( String( why ), expected, `the step from 44 checked with ${ fault } fails for it` );
	console.log( 'steps: a save of 44 carried with everyone known to everyone by name, the dead too, someone who comes after not; planted faults fail it' );

}

// ------------------------------------------------------------------ the sample saves

// the island a sample is played on, as the page builds it (app/WorldBoot.ts): from the island the
// save holds, else (a save from before format 30) the one the generator makes of the world's name
function islandOf( world ) {

	const name = { seed: world.seed, size: world.size };
	if ( world.island ) {

		const { land, grids } = recordedLand( world.island );
		return { ...recordInput( world.island, land, grids ), world: name, island: world.island, version: world.land };

	}
	const made = worldLand( seedOf( world.seed ), world.size ), island = islandRecordOf( made );
	return { ...recordInput( island, made.land, made.grids ), world: name, island };

}

// the paths of what `before` holds that `after` lacks or holds otherwise (`after` may hold more)
function lost( before, after, path = '' ) {

	if ( before === null || typeof before !== 'object' ) return Object.is( before, after ) ? [] : [ path ];
	if ( after === null || typeof after !== 'object' ) return [ path ];
	return Object.entries( before ).flatMap( ( [ k, v ] ) => lost( v, after[ k ], `${ path }/${ k }` ) );

}

/** Whether a sample save holds what every public version's save must: null when it does, else why
 * not. It reads through `chain` (the game's) with the game's kinds of thing, is named after the
 * version that wrote it (v<game>.json), loads on its own world (made in node from its land) losing
 * nothing it read (a need registered since it was written is added) and saves back the same, then
 * plays on three days with the stand-in twice alike, holding nothing JSON does not keep. */
function checkSample( text, name, chain = MIGRATIONS ) {

	const slot = inspectSave( text, { chain, knows: knowsThing } );
	if ( slot.kind !== 'readable' ) return `it cannot be read (${ slot.kind === 'unreadable' ? slot.why : 'empty' })`;
	const { world, game } = slot.save;
	if ( name !== `v${ game }.json` ) return `it is named ${ name }, and was written by ${ game }`;
	const island = islandOf( world );
	const load = ( json ) => {

		const session = new Session( island, new StandInAgent() );
		const saved = session.read( json );
		session.install( saved.sim, saved.record );
		return session;

	};
	try {

		// (a save carried from before format 30 holds no island, which a save of 30 must: it takes the
		// island it is played on, as the game's next save writes it)
		const carried = world.island ? slot.save : { ...slot.save, world: { ...world, island: island.island } };
		const read = JSON.stringify( carried ), a = load( read ).save( game );
		const gone = lost( JSON.parse( read ), JSON.parse( a ) );
		if ( gone.length > 0 ) return `loaded, it loses what it held (${ gone.slice( 0, 3 ).join( ', ' ) })`;
		if ( load( a ).save( game ) !== a ) return 'it does not save back the same';
		const played = [];
		for ( let run = 0; run < 2; run ++ ) {

			const session = load( a );
			for ( let hour = 0; hour < 3 * 24; hour ++ ) session.advance( 1, 24 );
			const bad = [ ...unkept( session.sim.state ), ...unkept( session.record.save() ) ];
			if ( bad.length > 0 ) return `played on, it holds values JSON does not keep (${ bad.slice( 0, 3 ).join( ', ' ) })`;
			played.push( session.save( game ) );

		}
		return played[ 0 ] === played[ 1 ] ? null : 'it plays on differently twice';

	} catch ( error ) {

		return `it cannot be loaded or played: ${ error.message }`;

	}

}

{

	// a sample made here, and faults planted in it, each failing for its reason
	const { now, old, chain } = chained;
	const name = `v${ VERSION }.json`;
	assert.equal( checkSample( now, name ), null, 'a save of today passes as a sample' );
	assert.equal( checkSample( old, name, chain ), null, 'and one carried from an older format by its chain' );
	const { island: _island, ...bare } = JSON.parse( now ).world;
	assert.equal( checkSample( JSON.stringify( { ...JSON.parse( now ), format: ISLAND_FORMAT - 1, world: bare } ), name ), null, 'and one from before the island was saved, on the island its name makes' );
	const planted = ( change ) => {

		const save = JSON.parse( now );
		change( save );
		return checkSample( JSON.stringify( save ), name );

	};
	const faults = [
		[ 'an older format the chain lacks a step for', planted( ( save ) => save.format = 27 ), /cannot be read \(version\)/ ],
		[ 'a name of another version', checkSample( now, 'v0.0.1.json' ), /named v0\.0\.1\.json/ ],
		[ 'an id twice', planted( ( save ) => save.things.at( - 1 ).id = save.things[ 0 ].id ), /cannot be read \(broken\)/ ],
		[ 'a thing of a kind this build lacks', planted( ( save ) => save.things.push( { id: 'kiln1', kind: 'kiln', state: {} } ) ), /cannot be read \(version\)/ ],
		[ 'needs that are not a table', planted( ( save ) => save.things[ 0 ].state.needs = null ), /cannot be loaded or played/ ],
		[ 'a need that is not a number', planted( ( save ) => save.things[ 0 ].state.needs.satiety = 'eighty' ), /JSON does not keep \(\/villagers\/0\/needs\/satiety\)/ ],
	];
	for ( const [ fault, why, expected ] of faults ) assert.match( String( why ), expected, `a sample with ${ fault } fails for it` );

	// a loader that drops what it does not know on the first load: the sample check sees it
	const dropping = JSON.parse( now );
	dropping.things[ 0 ].state.mood = 'calm';
	const dropped = lost( dropping, JSON.parse( now ) );
	assert.deepEqual( dropped, [ '/things/0/state/mood' ], 'what a first load drops is found' );

	// the samples of the public versions: each holds
	const folder = new URL( './saves/', import.meta.url );
	const samples = readdirSync( folder ).filter( ( f ) => f.endsWith( '.json' ) ).sort();
	for ( const file of samples ) assert.equal( checkSample( readFileSync( new URL( file, folder ), 'utf8' ), file ), null, `the sample ${ file }` );
	console.log( `samples: ${ samples.length } in tools/game/saves/; a save made here passes, as does one carried by its chain; planted faults fail it (${ faults.map( ( f ) => f[ 1 ] ).join( '; ' ) })` );

}

console.log( `verify-save: all checks passed (${ assertions() } assertions)` );
