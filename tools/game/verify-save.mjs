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
//   ground, goes on as the original mid-walk and draws the same numbers next; a state of another
//   version is refused.
// - A save taken mid-action (fishing, walking): loaded back, it plays on for two days as the
//   original.
// - The save file (packages/game/save.ts): the simulation and its record read back as written, a
//   record restored from a save that keeps the entries the original keeps, a game resumed at its
//   start included; the world the save names (seed, size, generator version), read back as written
//   and read only by a session on that world; and what the slot holds (`inspectSave`): empty,
//   readable, or unreadable and why (another version of the save, another generator, broken).
// - A session read back from a save (packages/game/Session.ts): the simulation and the record as
//   written, both playing on as the original; no save and another version's save read as none.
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
import { StandInAgent } from '../../packages/game/sim/standin.ts';
import { SECONDS_PER_GAME_DAY } from '../../packages/game/sim/types.ts';
import { SAVE_VERSION, inspectSave, readSave, writeSave } from '../../packages/game/save.ts';
import { WORLD_GENERATOR } from '../../packages/island/land.ts';
import { Session } from '../../packages/game/Session.ts';
import { HOUR, farthestOpen, input, placeFirst, run } from './game-fixture.mjs';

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
	assert.throws( () => loadGame( JSON.stringify( { ...JSON.parse( json ), version: 0 } ), input ), /version/ );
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

	const json = session.save( 'cloudy' );
	const save = readSave( json );
	assert.equal( save.version, SAVE_VERSION );
	assert.equal( JSON.stringify( save.sim ), sim.save(), 'the save holds the simulation\'s state' );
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
		let saved = book.save( 'fair' );
		for ( let load = 0; load < 3; load ++ ) {

			book = new Session( input, null );
			const back = book.read( saved );
			book.install( back.sim, back.record );
			book.look( 'fair' );
			saved = book.save( 'fair' );

		}
		assert.equal( book.record.entries.filter( ( e ) => e.kind === 'landed' ).length, fresh.population(), 'a game resumed at its start keeps one landing per islander' );

	}

	// the save names its world (the seed's text, the size, the generator's version) and a session reads
	// only a save of its own world: the page generates the save's world before it loads it (WorldBoot.ts)
	assert.deepEqual( save.world, { ...input.world, generator: WORLD_GENERATOR.version }, 'the save names its world' );
	const named = ( world ) => new Session( { ...input, world }, null );
	assert.notEqual( named( { seed: '001', size: 'medium' } ).read( json ), null, 'another text of the same seed (001 is 1) reads it' );
	assert.equal( named( { seed: '2', size: 'medium' } ).read( json ), null, 'another seed\'s session does not' );
	assert.equal( named( { seed: '1', size: 'small' } ).read( json ), null, 'nor another size\'s' );
	assert.equal( named( { seed: 'one', size: 'medium' } ).read( json ), null, 'nor a text seed\'s' );
	const text = writeSave( { seed: 'Ponlai island', size: 'large' }, save.sim, save.record );
	assert.deepEqual( readSave( text ).world, { seed: 'Ponlai island', size: 'large', generator: WORLD_GENERATOR.version }, 'a text seed round-trips as written' );

	// what the slot holds, and why a save cannot be read: never an error
	const slot = ( value ) => inspectSave( typeof value === 'string' || value === null ? value : JSON.stringify( value ) );
	assert.deepEqual( slot( null ), { kind: 'empty' } );
	assert.deepEqual( slot( '' ), { kind: 'empty' } );
	assert.equal( slot( json ).kind, 'readable' );
	const older = { ...save, version: SAVE_VERSION - 1, sim: { ...save.sim, version: SAVE_VERSION - 1 } };
	const why = {
		version: [ older, { ...save, version: SAVE_VERSION + 1 }, { version: 3, villagers: [] } ],
		generator: [ { ...save, world: { ...save.world, generator: WORLD_GENERATOR.version + 1 } }, { ...save, world: { ...save.world, generator: 0 } } ],
		broken: [ 'not json', '{', '[]', '7', 'null', {}, { ...save, sim: null }, { ...save, world: undefined }, { ...save, world: { ...save.world, seed: ' 1' } },
			{ ...save, world: { ...save.world, seed: '' } }, { ...save, world: { ...save.world, size: 'huge' } }, { ...save, world: { ...save.world, generator: '1' } } ],
	};
	for ( const [ reason, saves ] of Object.entries( why ) ) for ( const bad of saves ) {

		const label = String( typeof bad === 'string' ? bad : JSON.stringify( bad ) ).slice( 0, 60 );
		assert.deepEqual( slot( bad ), { kind: 'unreadable', why: reason }, `${ reason }: ${ label }` );
		assert.equal( readSave( typeof bad === 'string' ? bad : JSON.stringify( bad ) ), null, `refused: ${ label }` );

	}
	console.log( `save file: ${ json.length } bytes with ${ record.entries.length } record entries, read back and played on two days the same, record included; its world named and read only by that world's session; unreadable saves told apart (other versions of the save and of the generator, broken)` );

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
	const json = session.save( 'fair' );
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
	assert.equal( other.read( JSON.stringify( { ...JSON.parse( json ), version: SAVE_VERSION + 1 } ) ), null, 'another version\'s save' );
	console.log( `session: ${ json.length } bytes with ${ record.entries.length } record entries, read back into another session and played on the same; no save and another version's refused` );

}

console.log( `verify-save: all checks passed (${ assertions() } assertions)` );
