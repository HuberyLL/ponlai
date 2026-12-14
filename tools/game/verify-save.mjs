// Checks the game's save: a round trip of the simulation, the save file and a session read back, asserted.
//
// It plays the simulation headless in node on the island of tools/game/game-fixture.mjs, saves it
// and asserts what the save promises. Run it after a change to what is saved or how
// (packages/game/save.ts, Session.ts, Chronicle.ts, sim/Sim.ts's state); it is part of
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
// - A save taken mid-action (fishing, walking): loaded back, it plays on for two days as the
//   original.
// - The save file (packages/game/save.ts): the simulation and its record read back as written, a
//   record restored from a save that keeps the entries the original keeps, a game resumed at its
//   start included; the world the save names (seed, size, the version of the generator that made its
//   land), read back as written and read only by a session on that world; and what the slot holds
//   (`inspectSave`): empty, readable, or unreadable and why (another format, from before the formats
//   included; another generator; broken: not JSON, a key of the top level this format does not
//   have, mods, a core system missing or of another shape, things that are not things, ids twice).
// - The file's shape: its keys in their order, the systems as the simulation keeps them, the
//   islanders then the buildings as things; the same game saves to the same bytes, and nothing in
//   the state or the record is a value JSON does not keep (-0, NaN, an infinity, undefined). What
//   this build does not know stays: a system of another build's, a key on an islander's and a
//   building's state read and saved again in place, the text the same on the next round; a thing
//   of an unknown kind is not loaded.
// - A need registered after a save was written (the check registers its own): a loaded body gets it
//   at its start after the needs it has, which keep their levels, and it falls with them; a need
//   missing from one body is filled alike; taken away, the need stays in the bodies of a save and
//   saves back unchanged, nothing reading it.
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
import { newGame, loadGame } from '../../packages/game/sim/Sim.ts';
import { act } from '../../packages/game/sim/agent.ts';
import { register } from '../../packages/game/sim/registry.ts';
import { StandInAgent } from '../../packages/game/sim/standin.ts';
import { SECONDS_PER_GAME_DAY } from '../../packages/game/sim/types.ts';
import { SAVE_FORMAT, inspectSave, readSave, writeSave } from '../../packages/game/save.ts';
import { WORLD_GENERATOR } from '../../packages/island/land.ts';
import { Session } from '../../packages/game/Session.ts';
import { HOUR, VERSION, farthestOpen, input, placeFirst, run } from './game-fixture.mjs';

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

// a save taken mid-action plays on as the original
{

	for ( const [ what, call ] of [ [ 'fishing', { tool: 'do', args: { action: 'fish' } } ], [ 'walking', { tool: 'go', args: { place: 'shore' } } ] ] ) {

		const sim = newGame( input, { seed: 11 } );
		const v = sim.state.villagers[ 0 ];
		if ( what === 'fishing' ) run( sim, { tool: 'go', args: { place: 'shore' } } );
		sim.agent = new StandInAgent();
		assert.equal( act( sim, v.id, [ call ] )[ 0 ].ok, true );
		sim.step( 30 );
		assert.deepEqual( v.action.call.args, { ...call.args, ...( what === 'fishing' ? { place: 'shore' } : {} ) }, `mid-${ what }` );
		const loaded = loadGame( sim.save(), input );
		loaded.agent = new StandInAgent();
		assert.equal( loaded.save(), sim.save() );
		sim.step( 2 * 24 * HOUR );
		loaded.step( 2 * 24 * HOUR );
		assert.equal( loaded.save(), sim.save(), `a game saved mid-${ what } plays on as the original` );

	}
	console.log( 'save: mid-action, loaded back and played on for two days the same' );

}

// ------------------------------------------------------------------ the save file

// the save file: the simulation and its record (Chronicle) read back as written; a record restored
// and hearing the same events keeps the entries the original keeps, a loaded game noting nothing
// again (it has emitted nothing yet) and a landing not noted again on a game resumed at its start; a
// save of another version refused
{

	// the page's frames: the session runs a minute, then the record looks (the sky by the day)
	const watch = ( session, seconds ) => {

		for ( let t = 0; t < seconds; t += 60 ) {

			assert.equal( session.advance( 1, 1440 ), 60 );
			session.look( session.sim.day() % 2 ? 'cloudy' : 'fair' );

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
	watch( session, 60 );
	const kinds = new Set( record.entries.map( ( e ) => e.kind ) );
	for ( const kind of [ 'landed', 'placed', 'built', 'said', 'need' ] ) assert.ok( kinds.has( kind ), `the record holds a ${ kind } entry` );
	assert.ok( record.entries.some( ( e ) => e.kind === 'need' && e.who === hungry && e.text === 'satiety' ), 'and the need it noted' );

	const json = session.save( 'cloudy', VERSION );
	const save = readSave( json );
	assert.equal( save.format, SAVE_FORMAT );
	assert.equal( save.game, VERSION );
	assert.equal( JSON.stringify( { systems: save.systems, things: save.things } ), sim.save(), 'the save holds the simulation\'s state' );
	assert.equal( JSON.stringify( save.record ), JSON.stringify( record.save() ), 'and the record' );
	const again = new Session( input, new StandInAgent() );
	const file = again.read( json );
	again.install( file.sim, file.record );
	again.look( 'cloudy' );
	assert.equal( JSON.stringify( again.record.save() ), JSON.stringify( record.save() ), 'the first look at the loaded game notes nothing again' );
	assert.deepEqual( [ ...again.record.landed ], [ ...record.landed ], 'the landings come back' );
	// a need that falls past its line on both: noted on both, once
	const needs = () => record.entries.filter( ( e ) => e.kind === 'need' ).length, before = needs();
	for ( const s of [ session, again ] ) {

		s.sim.setNeed( hungry, 'satiety', 30 );
		s.sim.setNeed( hungry, 'satiety', 10 );
		s.sim.setNeed( hungry, 'satiety', 5 );
		s.look( 'cloudy' );

	}
	assert.equal( needs(), before + 1, 'noted on the crossing, not again below it' );
	assert.equal( JSON.stringify( again.record.save() ), JSON.stringify( record.save() ), 'a need crossing its line is noted alike on both' );
	watch( session, 2 * 24 * HOUR );
	watch( again, 2 * 24 * HOUR );
	assert.equal( again.sim.save(), sim.save() );
	assert.equal( JSON.stringify( again.record.save() ), JSON.stringify( record.save() ), 'a restored record keeps the entries the original keeps' );

	// a game saved before its first tick (a paused game page) and resumed again and again: each islander
	// landed once
	{

		const fresh = newGame( input, { seed: 5 } );
		let book = new Session( input, null );
		book.install( fresh );
		let saved = book.save( 'fair', VERSION );
		for ( let load = 0; load < 3; load ++ ) {

			book = new Session( input, null );
			const back = book.read( saved );
			book.install( back.sim, back.record );
			book.look( 'fair' );
			saved = book.save( 'fair', VERSION );

		}
		assert.equal( book.record.entries.filter( ( e ) => e.kind === 'landed' ).length, fresh.population(), 'a game resumed at its start keeps one landing per islander' );

	}

	// the save names its world (the seed's text, the size, the generator's version) and a session reads
	// only a save of its own world: the page generates the save's world before it loads it (WorldBoot.ts)
	assert.deepEqual( save.world, { ...input.world, land: WORLD_GENERATOR.version }, 'the save names its world' );
	const named = ( world ) => new Session( { ...input, world }, null );
	assert.notEqual( named( { seed: '001', size: 'medium' } ).read( json ), null, 'another text of the same seed (001 is 1) reads it' );
	assert.equal( named( { seed: '2', size: 'medium' } ).read( json ), null, 'another seed\'s session does not' );
	assert.equal( named( { seed: '1', size: 'small' } ).read( json ), null, 'nor another size\'s' );
	assert.equal( named( { seed: 'one', size: 'medium' } ).read( json ), null, 'nor a text seed\'s' );
	const text = writeSave( { seed: 'Ponlai island', size: 'large' }, save, save.record, VERSION );
	assert.deepEqual( readSave( text ).world, { seed: 'Ponlai island', size: 'large', land: WORLD_GENERATOR.version }, 'a text seed round-trips as written' );

	// what the slot holds, and why a save cannot be read: never an error
	const slot = ( value ) => inspectSave( typeof value === 'string' || value === null ? value : JSON.stringify( value ) );
	assert.deepEqual( slot( null ), { kind: 'empty' } );
	assert.deepEqual( slot( '' ), { kind: 'empty' } );
	assert.equal( slot( json ).kind, 'readable' );
	const systems = ( change ) => ( { ...save, systems: { ...save.systems, ...change } } );
	const thing = ( change ) => ( { ...save, things: [ { ...save.things[ 0 ], ...change }, ...save.things.slice( 1 ) ] } );
	const why = {
		version: [ { ...save, format: SAVE_FORMAT - 1 }, { ...save, format: SAVE_FORMAT + 1 }, { version: 24, savedAt: 0, sim: {} }, { version: 3, villagers: [] } ],
		generator: [ { ...save, world: { ...save.world, land: WORLD_GENERATOR.version + 1 } }, { ...save, world: { ...save.world, land: 0 } } ],
		broken: [ 'not json', '{', '[]', '7', 'null', {}, { ...save, format: undefined }, { ...save, format: String( SAVE_FORMAT ) },
			{ ...save, world: undefined }, { ...save, world: { ...save.world, seed: ' 1' } }, { ...save, world: { ...save.world, seed: '' } },
			{ ...save, world: { ...save.world, size: 'huge' } }, { ...save, world: { ...save.world, land: '1' } },
			{ ...save, game: undefined }, { ...save, savedAt: 0 }, { ...save, mods: null }, { ...save, mods: [ 'more-fish' ] },
			{ ...save, systems: null }, systems( { clock: undefined } ), systems( { rng: { seed: 1 } } ), systems( { life: { dead: null } } ), systems( { buildings: {} } ),
			{ ...save, things: {} }, thing( { id: 7 } ), thing( { kind: undefined } ), thing( { state: null } ), thing( { state: { ...save.things[ 0 ].state, id: 'v9' } } ),
			thing( { state: { ...save.things[ 0 ].state, kind: 'person' } } ), thing( { id: save.things[ 1 ].id } ), { ...save, record: { skies: {} } } ],
	};
	for ( const [ reason, saves ] of Object.entries( why ) ) for ( const bad of saves ) {

		const label = String( typeof bad === 'string' ? bad : JSON.stringify( bad ) ).slice( 0, 60 );
		assert.deepEqual( slot( bad ), { kind: 'unreadable', why: reason }, `${ reason }: ${ label }` );
		assert.equal( readSave( typeof bad === 'string' ? bad : JSON.stringify( bad ) ), null, `refused: ${ label }` );

	}
	console.log( `save file: ${ json.length } bytes with ${ record.entries.length } record entries, read back and played on two days the same, record included; its world named and read only by that world's session; unreadable saves told apart (other formats, other generators, broken)` );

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
	const json = session.save( 'fair', VERSION );
	assert.equal( session.save( 'fair', VERSION ), json, 'the same game saves to the same bytes' );
	const file = JSON.parse( json );
	assert.deepEqual( Object.keys( file ), [ 'format', 'game', 'world', 'mods', 'systems', 'things', 'record' ], 'the file\'s keys in their order' );
	assert.deepEqual( file.mods, [] );
	assert.equal( JSON.stringify( file.systems ), JSON.stringify( sim.state.systems ), 'the systems as the simulation keeps them' );
	assert.deepEqual( Object.keys( file.systems ), [ 'clock', 'rng', 'life', 'buildings' ] );
	assert.deepEqual( file.things.map( ( t ) => [ t.id, t.kind ] ), [ ...sim.state.villagers.map( ( v ) => [ v.id, 'person' ] ), ...sim.state.buildings.map( ( b ) => [ b.id, b.kind ] ) ], 'the islanders, then the buildings, as things' );
	for ( const t of file.things ) assert.deepEqual( Object.keys( t ), [ 'id', 'kind', 'state' ] );
	const v = sim.state.villagers[ 0 ], b = sim.state.buildings[ 0 ];
	const { id: _v, ...vState } = v, { id: _b, kind: _k, ...bState } = b;
	assert.equal( JSON.stringify( file.things[ 0 ].state ), JSON.stringify( vState ), 'an islander\'s state is all of it but its id, in its order' );
	assert.equal( JSON.stringify( file.things.at( - 1 ).state ), JSON.stringify( bState ), 'a building\'s, all but its id and kind' );

	// another build's: a system, and a key on an islander and on a building, among the keys
	const foreign = JSON.parse( json );
	foreign.systems = { clock: foreign.systems.clock, tides: { high: 3, low: [ 1, 2 ] }, ...foreign.systems };
	const person = foreign.things[ 0 ], chest = foreign.things.at( - 1 );
	person.state = { name: person.state.name, mood: { calm: 0.5 }, ...person.state };
	chest.state = { ...chest.state, painted: 'red' };
	const text = JSON.stringify( foreign );
	const reader = new Session( input, new StandInAgent() );
	const back = reader.read( text );
	assert.notEqual( back, null, 'a save with keys this build does not know reads' );
	reader.install( back.sim, back.record );
	const resaved = reader.save( 'fair', VERSION );
	assert.equal( resaved, text, 'and saves back the same: every key kept, in its place' );
	reader.advance( 1, 24 );
	session.advance( 1, 24 );
	const after = JSON.parse( reader.save( 'fair', VERSION ) ), mine = JSON.parse( session.save( 'fair', VERSION ) );
	assert.deepEqual( after.systems.tides, foreign.systems.tides, 'played on, the unknown system stays' );
	assert.deepEqual( [ after.things[ 0 ].state.mood, after.things.at( - 1 ).state.painted ], [ { calm: 0.5 }, 'red' ], 'and the unknown keys on the things' );
	delete after.systems.tides;
	delete after.things[ 0 ].state.mood;
	delete after.things.at( - 1 ).state.painted;
	assert.equal( JSON.stringify( after.systems ), JSON.stringify( mine.systems ), 'which no rule read' );
	assert.equal( JSON.stringify( after.things ), JSON.stringify( mine.things ), 'nor changed the game' );

	// a thing of a kind this build does not know: the session cannot load it
	const unknown = JSON.parse( json );
	unknown.things.push( { id: 'kiln1', kind: 'kiln', state: { x: 0, z: 0 } } );
	assert.equal( inspectSave( JSON.stringify( unknown ) ).kind, 'readable', 'a thing of an unknown kind is a thing to inspectSave' );
	assert.throws( () => reader.read( JSON.stringify( unknown ) ), /kind/, 'but the session does not load it' );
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
	const undo = register( { needs: [ { id: 'warmth', start: 70, perDay: 24 } ] } );
	let withWarmth;
	try {

		const loaded = loadGame( json, input );
		loaded.state.villagers.forEach( ( v, i ) => assert.deepEqual( v.needs, { ...levels[ i ], warmth: 70 }, 'a body gets the new need at its start, after the needs it had at theirs' ) );
		const fresh = newGame( input, { seed: 6 } );
		assert.deepEqual( Object.keys( fresh.state.villagers[ 0 ].needs ), [ 'satiety', 'hydration', 'warmth' ], 'as a new body has it' );
		loaded.step( HOUR );
		for ( const v of loaded.state.villagers ) assert.ok( Math.abs( v.needs.warmth - 69 ) < 1e-9, 'and it falls with the others' );
		assert.equal( loadGame( loaded.save(), input ).save(), loaded.save(), 'saved, it loads back the same' );
		const filled = loadGame( JSON.stringify( missing ), input ).state.villagers[ 1 ];
		assert.deepEqual( Object.keys( filled.needs ), [ 'hydration', 'satiety', 'warmth' ], 'the needs one body lacks are filled after those it has, in their order' );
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
	session.look( null );
	frames( session, HOUR );
	session.look( 'fair' );
	frames( session, HOUR / 2 );
	session.look( null );
	frames( session, HOUR / 2 );
	session.look( 'cloudy' );
	session.speak( 'words', 'all' );

	// a save reads back into another session: the simulation and the record as written, and both
	// play on the same
	const json = session.save( 'fair', VERSION );
	const other = new Session( input, null );
	const saved = other.read( json );
	other.install( saved.sim, saved.record );
	assert.equal( other.sim.save(), sim.save(), 'the simulation reads back' );
	assert.equal( JSON.stringify( other.record.save() ), JSON.stringify( record.save() ), 'the record reads back, and its first look notes nothing again' );
	frames( session, HOUR );
	session.look( 'fair' );
	frames( other, HOUR );
	other.look( 'fair' );
	assert.equal( other.sim.save(), sim.save(), 'and plays on as the original' );
	assert.equal( JSON.stringify( other.record.save() ), JSON.stringify( record.save() ), 'its record too' );
	assert.equal( other.read( null ), null, 'no save' );
	assert.equal( other.read( JSON.stringify( { ...JSON.parse( json ), format: SAVE_FORMAT + 1 } ) ), null, 'another format\'s save' );
	console.log( `session: ${ json.length } bytes with ${ record.entries.length } record entries, read back into another session and played on the same; no save and another format's refused` );

}

console.log( `verify-save: all checks passed (${ assertions() } assertions)` );
