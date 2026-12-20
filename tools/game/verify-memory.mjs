// Checks what an islander remembers past its recent events: its diary, its notes, and being told what it is about to forget.
//
// It plays the simulation headless in node on the island of tools/game/game-fixture.mjs and asserts
// what the rules of memory promise (packages/game/sim/mind.ts, sim/senses.ts `fadingOf`, and how
// packages/game/brain/Reading.ts lays them out for the language model). None of them says what to
// write down or when: they say what the mind reads, what it may write and how much. Run it after a
// change to them; it is part of `npm run check`. The documents and the intent are
// tools/game/verify-agent.mjs (`mind`); how the events are kept, verify-agent (`reach`).
//
// Usage:
//   node tools/game/verify-memory.mjs [--only part]
//
// Options:
//   --only PART   only the part named (a name below) and its planted faults
//
// The parts, each a set of promises:
// - diary (with what the body reads of a thought that left the intent as it was: that it stands):
//   an entry is stamped with the tick it was written at; the diary holds DIARY_MOST
//   characters, its account of earlier days and its entries together, and an entry past that is
//   refused and told with the room left and its own length, word for word unless it is longer than
//   a whole diary (then never: only its length), and nothing is merged for it; a merge replaces the account and
//   the entries of the days up to the one named (one past today is today) and keeps the later ones;
//   one that would still leave the diary too long changes nothing and is told; it is saved. The mind
//   reads the whole diary, the account first, each entry under its day, with how much is written of
//   the most; the body reads none of it.
// - notes: a note of a content replaces the old, one written empty is gone, one of a name nobody or
//   nothing has is refused and told, one too long is refused whole and told; the player, an islander
//   and a content of the pool may be noted, oneself not; once its content is gone (dead), a note can
//   still be struck out, by name too, and a new one is refused and told it is gone; notes are saved.
//   The mind reads a note only while what it is of is at hand (an islander in sight, one who spoke
//   to it since its mind last thought, the player among them, the place it stands at, a
//   resource of the land by its kind, a thing carried, what it can do something with where it
//   stands, never what it could only go to), never another islander's while someone else is in
//   sight, at most NOTES_READ_MOST characters, the nearest first whatever it is (a thing carried,
//   then a person right beside it before the place it stands at, then those farther), as near the
//   latest written first; the body reads none of them. A note's name as the mind writes it goes
//   back to its content.
// - fading: once the next forgetting is fewer than FORGET_AT_ONCE events away, the mind reads the
//   time up to which the events that go next reach, and they are the very ones that go; before that
//   it reads nothing of it; being told asks nobody anything (no decision, no thought).
// - layout: the diary stands in the islander's own beginning that only grows (Models.ts `kept`),
//   before what happened, so a waking with no new diary entry reads the last one's beginning again;
//   a new entry changes that beginning and nothing before it; notes and fading stand in what
//   changes (`prompt`), never in a beginning, so a note written leaves every beginning as it was.
//
// Planted faults: each promise is shown to fail. The rules are loaded again with one line of their
// source changed (FAULTS), and the part must fail with the message named (planted-faults.mjs).
//
// Output: on stdout a line per part with what it measured, a line for the planted faults, then
// `verify-memory: all checks passed` with the count of assertions. A failed assertion prints node's
// assertion error on stderr.
//
// GPU lock and browser: neither. Cost: a few seconds, CPU only (Node 22.18+ strips the imported
// TypeScript).
//
// Exit codes: 0 every assertion holds; 1 one failed or an error; 2 a bad option.
import '../kit/help.mjs';
import '../kit/qos.mjs';
import { assert } from '../kit/assert-count.mjs';
import { HOUR, input } from './game-fixture.mjs';
import { checkParts } from './planted-faults.mjs';

/** The faults: the part each must fail, the file (under packages/game/), the text changed, what
 * stands in its place and the message it fails with. */
const FAULTS = [
	[ 'diary', 'sim/mind.ts', 'if ( has + size > DIARY_MOST )', 'if ( false )', /refused past the most/ ],
	[ 'diary', 'sim/mind.ts', '? { text } : {}', '? {} : {}', /told back word for word/ ],
	[ 'diary', 'sim/mind.ts', 'size <= DIARY_MOST ?', 'true ?', /longer than a whole diary/ ],
	[ 'diary', 'sim/mind.ts', 'room: DIARY_MOST - has,', 'room: has,', /with the room left/ ],
	[ 'diary', 'brain/Reading.ts', '{ room: e.room ?? 0, size: e.size ?? 0, text: e.text }', '{ room: 0, size: 0, text: e.text }', /read back with the room left/ ],
	[ 'diary', 'sim/mind.ts', 'timeOf( e.tick, startHour ).day > day );', 'timeOf( e.tick, startHour ).day >= day );', /later days kept/ ],
	[ 'diary', 'sim/mind.ts', 'if ( after > DIARY_MOST )', 'if ( false )', /a merge too long changes nothing/ ],
	[ 'diary', 'sim/mind.ts', 'day = Math.min( through, timeOf( tick, startHour ).day )', 'day = through', /one past today is today/ ],
	[ 'diary', 'brain/Reading.ts', 'for ( const e of diary.entries ) {', 'for ( const e of diary.entries.slice( - 1 ) ) {', /the whole diary/ ],
	[ 'diary', 'brain/Reading.ts', 'if ( diary.earlier ) out.push(', 'if ( false ) out.push(', /the account first/ ],
	[ 'diary', 'brain/Reading.ts', 'after.includes( \'planned\' ) ? \'thought.did\' : \'thought.kept\'', '\'thought.did\'', /left the intent as it was/ ],
	[ 'notes', 'sim/mind.ts', 'if ( ! notable( sim, body ).has( about ) && ', 'if ( false && ', /nothing by that name/ ],
	[ 'notes', 'sim/mind.ts', 'if ( length( text ) > NOTE_MOST )', 'if ( false )', /a note too long/ ],
	[ 'notes', 'sim/mind.ts', 'for ( const about of order ) {', 'for ( const about of Object.keys( p.mind.notes ) ) {', /not another's/ ],
	[ 'notes', 'sim/mind.ts', 'if ( read + length( n.text ) > NOTES_READ_MOST ) break;', '', /at most/ ],
	[ 'notes', 'sim/mind.ts', 'e.to.includes( me ) && e.heard.includes( me ) ) add( e.who );', 'e.heard.includes( me ) ) add( e.who );', /only spoke to another/ ],
	[ 'notes', 'sim/mind.ts', '		if ( e.kind === \'thought\' && e.who === me && ! e.failed ) break;\n', '', /once his mind has thought/ ],
	[ 'notes', 'sim/mind.ts', 'if ( e.kind === \'said\' && e.who !== me', 'if ( false && e.who !== me', /spoke to him/ ],
	[ 'notes', 'sim/mind.ts', 'if ( s && s.kind !== \'pile\' && s.kind !== \'person\' ) put( s.kind, index( place ) );', '', /by its kind/ ],
	[ 'notes', 'sim/mind.ts', 'for ( const key of here ) if ( ! near.has( key ) && ! Object.hasOwn( p.names, key ) ) put( key, standing );', '', /something can be done with where it stands/ ],
	[ 'notes', 'sim/agent.ts', 'p.can.filter( ( c ) => ! activityDef( c.does )?.goes )', 'p.can', /a kind of place not stood at is not read/ ],
	[ 'notes', 'sim/mind.ts', 'p.seen.forEach( ( s, i ) => s.kind === \'person\' && ! s.far && put( s.place, i ) );', 'p.seen.forEach( ( s ) => s.kind === \'person\' && ! s.far && put( s.place, Infinity ) );', /the nearest first/ ],
	[ 'notes', 'sim/mind.ts', ' || p.mind.notes[ b ].tick - p.mind.notes[ a ].tick', '', /latest written first/ ],
	[ 'notes', 'sim/mind.ts', '! notable( sim, body ).has( about ) && ! ( had && text === \'\' )', '! notable( sim, body ).has( about )', /struck out once gone/ ],
	[ 'notes', 'sim/mind.ts', 'const gone = had || sim.state.systems.life.dead.some( ( d ) => d.id === about );', 'const gone = false;', /told it is gone/ ],
	[ 'notes', 'brain/Reading.ts', 'for ( const id of this.p.dead ) out.set( this.person( id ), id );', '', /by name once gone/ ],
	[ 'notes', 'sim/agent.ts', '! row.includes( \' \' ) && row !== \'self\'', '! row.includes( \' \' )', /not oneself/ ],
	[ 'notes', 'brain/Reading.ts', 'if ( tool === \'note\' ) given.about = back( t.notables(), given.about );', '', /back to its content/ ],
	[ 'fading', 'sim/senses.ts', '? FORGET_AT_ONCE + 1 : 0', '? FORGET_AT_ONCE : 0', /the very ones that go/ ],
	[ 'fading', 'sim/senses.ts', 'kept > RECENT_STEPS - FORGET_AT_ONCE ?', 'kept > 0 ?', /nothing before/ ],
	[ 'layout', 'brain/Reading.ts', '${ title( \'diary\' ) }\\n\\n${ t.diary() }\\n\\n', '', /diary in the beginning/ ],
	[ 'layout', 'brain/Reading.ts', '...notes ? [ `${ title( \'notes\' ) }\\n\\n${ notes }\\n` ] : [],', '', /notes among what changes/ ],
	[ 'layout', 'brain/Reading.ts', '${ title( \'recent\' ) }\\n`, ...kept', '${ title( \'recent\' ) }\\n${ fading }`, ...kept', /fading among what changes/ ],
];

const ADULTS = [ { sex: 'male', age: 30 }, { sex: 'female', age: 30 }, { sex: 'male', age: 30 } ];

/** A game of `n` grown islanders with no agent, their landings forgotten. */
function game( m, n = 1, seed = 3 ) {

	const sim = m.newGame( input, { seed, bodies: ADULTS.slice( 0, n ) } );
	for ( const v of sim.state.villagers ) v.recent = [];
	sim.take();
	return sim;

}

/** the centre of the open cell of the main ground nearest `d` metres from p */
function cellNear( sim, p, d ) {

	const { grid } = sim;
	let best = - 1, err = Infinity;
	for ( let k = 0; k < grid.open.length; k ++ ) {

		if ( grid.region[ k ] !== grid.main ) continue;
		const e = Math.abs( Math.hypot( grid.centreX( k ) - p.x, grid.centreZ( k ) - p.z ) - d );
		if ( e < err ) [ best, err ] = [ k, e ];

	}
	return grid.centreOf( best );

}

/** stands a body on the centre of the open cell nearest `d` metres from p */
function standAt( sim, v, p, d ) {

	const c = cellNear( sim, p, d );
	Object.assign( v, { pos: { ...c }, prev: { ...c }, path: null, action: null } );

}

/** the clock a day on, nothing played meanwhile (an islander left a day without an agent would not
 * live through it) */
const later = ( sim ) => {

	sim.state.systems.clock.tick += 24 * HOUR;

};
/** a mind's tool called for an islander: its result */
const does = ( m, sim, v, tool, args ) => m.act( sim, v.id, [ { tool, args } ], 'mind' )[ 0 ];
/** everything the brain reads, beginnings and what changes, as one text */
const brainReads = ( m, sim, v ) => {

	const w = m.wordsReading.write( m.perceive( sim, v ), [ 'think' ] );
	return [ w.instructions, ...w.kept, w.prompt ].join( '\n' );

};
/** everything the body reads */
const bodyReads = ( m, sim, v ) => JSON.stringify( m.wordsReading.decide( m.perceive( sim, v ) ).request );
/** plays an activity chosen to its end */
function come( m, sim, v, place ) {

	assert.equal( m.act( sim, v.id, [ { tool: 'choose', args: { id: `approach ${ place }` } } ] )[ 0 ].ok, true, `${ place } is there to go to` );
	for ( let t = 0; v.activity && t < 12 * HOUR; t ++ ) sim.step( 1 );

}

const parts = {

	diary( m ) {

		const sim = game( m ), [ v ] = sim.state.villagers;
		const day1 = '早上看了海。', day2 = '下午下了雨。';
		assert.equal( does( m, sim, v, 'diary', { text: day1 } ).ok, true );
		const at1 = sim.state.systems.clock.tick;
		later( sim );
		assert.equal( does( m, sim, v, 'diary', { text: day2 } ).ok, true );
		assert.deepEqual( v.mind.diary.entries, [ { tick: at1, text: day1 }, { tick: at1 + 24 * HOUR, text: day2 } ], 'each entry stamped with the tick it was written at' );
		let read = brainReads( m, sim, v );
		const first = read.indexOf( day1 ), second = read.indexOf( day2 ), d1 = read.indexOf( '第1天\n' ), d2 = read.indexOf( '第2天\n' );
		assert.ok( first >= 0 && second > first && d1 >= 0 && d1 < first && d2 > first && d2 < second, 'the mind reads the whole diary, each entry under its day' );
		assert.ok( read.includes( `${ m.diaryLength( v.mind.diary ) }个字，最多${ m.DIARY_MOST }个字` ), 'with how much is written of the most' );
		assert.ok( ! bodyReads( m, sim, v ).includes( day1 ), 'the body reads none of it' );
		// a thought that only wrote in the diary: the body reads that what it means to do stands
		sim.emit( { kind: 'thought', tick: sim.state.systems.clock.tick, who: v.id } );
		assert.ok( bodyReads( m, sim, v ).includes( '我想过了，写了日记，想做的事没有变。' ), 'a thought that left the intent as it was is told so to the body' );
		// full: refused past the most, told back word for word, nothing merged for it
		const filler = '海'.repeat( m.DIARY_MOST - m.diaryLength( v.mind.diary ) - 3 ), late = '又看了海。';
		assert.equal( does( m, sim, v, 'diary', { text: filler } ).ok, true );
		sim.take();
		const before = structuredClone( v.mind.diary );
		assert.equal( does( m, sim, v, 'diary', { text: late } ).ok, false, 'an entry is refused past the most' );
		assert.deepEqual( v.mind.diary, before, 'the diary refused past the most stays as it was, nothing merged for it' );
		const told = sim.take().find( ( e ) => e.kind === 'overran' );
		assert.ok( told?.memory === 'diary' && told.text === late, `an entry refused is told back word for word (${ JSON.stringify( told ) })` );
		assert.deepEqual( [ told.room, told.size ], [ 3, 5 ], 'told with the room left and its own length' );
		assert.ok( brainReads( m, sim, v ).includes( `日记里还剩3个字的地方，这几句有5个字，没写进去：“${ late }”` ), 'and read back with the room left, word for word' );
		// longer than a whole diary: refused even when empty, told only its length, never as full
		{

			const empty = game( m ), [ u ] = empty.state.villagers, huge = '浪'.repeat( m.DIARY_MOST + 1 );
			assert.equal( does( m, empty, u, 'diary', { text: huge } ).ok, false, 'an entry longer than a whole diary is refused' );
			const e = empty.take().find( ( x ) => x.kind === 'overran' ), read = brainReads( m, empty, u );
			assert.ok( e && e.text === undefined && e.size === m.DIARY_MOST + 1 && e.room === m.DIARY_MOST, `an entry longer than a whole diary is not given back, only its length (${ JSON.stringify( e ) })` );
			assert.ok( read.includes( `日记整本最多${ m.DIARY_MOST }个字，这几句有${ m.DIARY_MOST + 1 }个字` ) && ! read.includes( huge ) && ! read.includes( '写满' ), 'an entry longer than a whole diary is read as its length alone, never as a full diary' );

		}
		// merged: the account and the days up to the one named go, the later ones stay
		later( sim );
		assert.equal( does( m, sim, v, 'diary', { text: '再记一句。' } ).ok, false, 'still full' );
		const third = sim.state.systems.clock.tick;
		v.mind.diary.entries.push( { tick: third, text: '三。' } );
		assert.equal( does( m, sim, v, 'merge', { through: 1, text: '刚来。' } ).ok, true, 'a merge that fits is done, the later days kept' );
		assert.deepEqual( [ v.mind.diary.earlier, v.mind.diary.entries.map( ( e ) => e.text ), v.mind.diary.merged ], [ '刚来。', [ day2, filler, '三。' ], third ], 'a merge replaces the account and the days up to the one named, the later days kept' );
		assert.equal( does( m, sim, v, 'merge', { through: 2, text: '海'.repeat( m.DIARY_MOST ) } ).ok, false, 'a merge too long changes nothing' );
		assert.deepEqual( v.mind.diary.earlier, '刚来。', 'a merge too long changes nothing' );
		assert.equal( sim.take().filter( ( e ) => e.kind === 'overran' && e.memory === 'merge' ).length, 1, 'and is told' );
		read = brainReads( m, sim, v );
		assert.ok( read.includes( '从前的事：刚来。' ) && read.indexOf( '从前的事' ) < read.indexOf( day2 ), 'the mind reads the account first' );
		assert.equal( does( m, sim, v, 'merge', { through: 99, text: '都过去了。' } ).ok, true );
		assert.deepEqual( [ v.mind.diary.entries, sim.take().find( ( e ) => e.kind === 'merged' )?.through ], [ [], 3 ], 'one past today is today: every entry merged' );
		assert.equal( does( m, sim, v, 'diary', { text: late } ).ok, true, 'room again once merged' );
		assert.deepEqual( m.loadGame( sim.save(), input ).state.villagers[ 0 ].mind.diary, v.mind.diary, 'the diary is saved' );
		return `${ m.DIARY_MOST } characters, an entry past them told back, merged by the mind up to a day`;

	},

	notes( m ) {

		const sim = game( m, 3 ), [ v, w, x ] = sim.state.villagers;
		standAt( sim, w, v.pos, 5 );
		standAt( sim, x, v.pos, 200 );
		sim.step( 1 );
		const ofW = '她说过要帮我。', ofX = '他欠我两个椰子。';
		assert.equal( does( m, sim, v, 'note', { about: w.id, text: ofW } ).ok, true );
		assert.equal( does( m, sim, v, 'note', { about: x.id, text: ofX } ).ok, true );
		assert.equal( does( m, sim, v, 'note', { about: 'nobody', text: 'x' } ).ok, false, 'a note of nothing by that name is refused' );
		assert.equal( sim.take().filter( ( e ) => e.kind === 'unnoted' && e.about === 'nobody' ).length, 1, 'a note of nothing by that name is refused and told' );
		assert.equal( does( m, sim, v, 'note', { about: 'self', text: 'x' } ).ok, false, 'not oneself' );
		assert.equal( does( m, sim, v, 'note', { about: w.id, text: '字'.repeat( m.NOTE_MOST + 1 ) } ).ok, false, 'a note too long is refused' );
		assert.equal( v.mind.notes[ w.id ].text, ofW, 'a note too long is refused whole' );
		assert.equal( sim.take().filter( ( e ) => e.kind === 'overran' && e.memory === 'note' ).length, 1, 'a note too long is told' );
		// read only while at hand: the one in sight, never another's
		let read = brainReads( m, sim, v );
		assert.ok( read.includes( ofW ), 'the note of one in sight is read' );
		assert.ok( ! read.includes( ofX ), 'not another\'s, out of sight, while someone else is in sight' );
		assert.ok( ! bodyReads( m, sim, v ).includes( ofW ), 'the body reads none of them' );
		// one who spoke to him since his mind last thought, gone off since; the player speaking to him
		const thought = () => sim.emit( { kind: 'thought', tick: sim.state.systems.clock.tick, who: v.id } );
		standAt( sim, x, v.pos, 3 );
		assert.equal( m.sayAsIslander( sim, x, '她在吗？', [ w.id ] ).kind, 'said' );
		standAt( sim, x, v.pos, 200 );
		assert.ok( ! brainReads( m, sim, v ).includes( ofX ), 'not the note of one who only spoke to another beside him' );
		standAt( sim, x, v.pos, 3 );
		assert.equal( m.sayAsIslander( sim, x, '有人在吗？', [ v.id ] ).kind, 'said' );
		standAt( sim, x, v.pos, 200 );
		assert.ok( brainReads( m, sim, v ).includes( ofX ), 'the note of one who spoke to him is read, gone off since' );
		thought();
		assert.ok( ! brainReads( m, sim, v ).includes( ofX ), 'and not once his mind has thought' );
		assert.equal( does( m, sim, v, 'note', { about: 'player', text: '岛主说话算数。' } ).ok, true );
		assert.ok( ! brainReads( m, sim, v ).includes( '岛主说话算数' ), 'the player\'s note unread while the player is silent' );
		m.writeAsPlayer( sim, [ v.id ], '在吗？' );
		m.stepChat( sim, m.QUIET );
		assert.ok( brainReads( m, sim, v ).includes( '岛主说话算数' ), 'the player\'s note read once the player spoke to him' );
		thought();
		// a place stood at, a resource by its kind, a thing carried
		standAt( sim, w, v.pos, 200 );
		assert.equal( does( m, sim, v, 'note', { about: 'shrub', text: '灌木丛里有刺。' } ).ok, true );
		assert.equal( does( m, sim, v, 'note', { about: 'coconut', text: '椰子要趁新鲜。' } ).ok, true );
		assert.ok( ! brainReads( m, sim, v ).includes( '灌木丛里有刺' ), 'the note of a kind of place not stood at is not read' );
		come( m, sim, v, 'shrub' );
		// (with no room in the bag there is nothing to do with it there: stood at alone)
		v.bag = { stone: 100 };
		assert.ok( ! m.perceive( sim, v ).can.some( ( c ) => c.does === 'harvest' ) && brainReads( m, sim, v ).includes( '灌木丛里有刺' ), 'the note of a resource is read by its kind, stood at' );
		v.bag = { coconut: 1 };
		assert.ok( brainReads( m, sim, v ).includes( '椰子要趁新鲜' ), 'the note of a thing carried is read' );
		// cleared
		assert.equal( does( m, sim, v, 'note', { about: 'coconut', text: '' } ).ok, true );
		assert.ok( ! ( 'coconut' in v.mind.notes ) && ! brainReads( m, sim, v ).includes( '椰子要趁新鲜' ), 'a note written empty is gone' );
		// what it can do something with where it stands: a pile it can lift from, read stood at, never
		// from where it could only go to it
		v.bag = { stone: 2 };
		assert.equal( m.act( sim, v.id, [ { tool: 'choose', args: { id: 'unload stone' } } ] )[ 0 ].ok, true, 'a pile put down' );
		for ( let t = 0; v.activity && t < HOUR; t ++ ) sim.step( 1 );
		v.bag = {};
		assert.equal( does( m, sim, v, 'note', { about: 'ground:stone', text: '地上的石头是我放的。' } ).ok, true );
		assert.ok( m.perceive( sim, v ).can.some( ( c ) => c.id === 'lift ground stone' ) && brainReads( m, sim, v ).includes( '地上的石头是我放的' ), 'the note of what something can be done with where it stands is read' );
		const pile = { ...v.pos };
		standAt( sim, v, pile, 25 );
		assert.ok( m.perceive( sim, v ).can.some( ( c ) => c.id === 'approach ground stone' ) && ! brainReads( m, sim, v ).includes( '地上的石头是我放的' ), 'not while it could only go to it' );
		delete v.mind.notes[ 'ground:stone' ];
		come( m, sim, v, 'shrub' );
		// at most so many characters, the nearest first whatever it is, as near the latest written
		standAt( sim, w, v.pos, 0 );
		standAt( sim, x, v.pos, 12 );
		sim.step( 1 );
		v.bag = { coconut: 1, stone: 1 };
		const long = ( c ) => c.repeat( m.NOTE_MOST );
		v.mind.notes[ w.id ] = { text: long( '甲' ), tick: 0 };
		v.mind.notes[ x.id ] = { text: long( '乙' ), tick: 0 };
		v.mind.notes.shrub = { text: long( '丙' ), tick: 0 };
		v.mind.notes.coconut = { text: long( '丁' ), tick: 0 };
		v.mind.notes.stone = { text: long( '己' ), tick: 5 };
		v.mind.notes.player = { text: long( '戊' ), tick: 0 };
		m.writeAsPlayer( sim, [ v.id ], '还在吗？' );
		m.stepChat( sim, m.QUIET );
		const p = m.perceive( sim, v ), got = p.notes.map( ( n ) => n.about ), chars = p.notes.reduce( ( s, n ) => s + n.text.length, 0 );
		assert.ok( chars <= m.NOTES_READ_MOST, `at most ${ m.NOTES_READ_MOST } characters read (${ chars })` );
		const order = [ 'stone', 'coconut', w.id, 'shrub', x.id, 'player' ].slice( 0, Math.floor( m.NOTES_READ_MOST / m.NOTE_MOST ) );
		assert.deepEqual( got.slice( 0, 2 ), order.slice( 0, 2 ), `as near (both carried), the latest written first (${ got })` );
		assert.deepEqual( got, order, `the nearest first: the things carried, the one beside him before the place he stands at, then those farther (${ got })` );
		// two in sight, neither beside him: the nearer first though the farther's is newer
		standAt( sim, w, v.pos, 8 );
		standAt( sim, x, v.pos, 16 );
		sim.step( 1 );
		v.bag = {};
		for ( const key of [ 'shrub', 'coconut', 'stone', 'player' ] ) delete v.mind.notes[ key ];
		v.mind.notes[ x.id ].tick = 9;
		const two = m.perceive( sim, v ), ids = two.notes.map( ( n ) => n.about );
		assert.ok( two.atHand.every( ( h ) => h.place !== w.id && h.place !== x.id ), 'neither at hand' );
		assert.deepEqual( ids, [ w.id, x.id ], `the nearest first, the nearer of two in sight before the newer note (${ ids })` );
		// saved; a name as the mind writes it back to its content
		assert.deepEqual( m.loadGame( sim.save(), input ).state.villagers[ 0 ].mind.notes, v.mind.notes, 'notes are saved' );
		const back = ( about ) => m.wordsReading.calls( m.perceive( sim, v ), [ { tool: 'note', args: { about, text: 'x' } } ] )[ 0 ].args.about;
		assert.deepEqual( [ back( w.name ), back( '岛主' ), back( '灌木' ), back( '椰子' ) ], [ w.id, 'player', 'shrub', 'coconut' ], 'a note\'s name as the mind writes it goes back to its content' );
		// gone: a note of the dead struck out, by name too; a new one refused and told it is gone
		x.lifespan = 0;
		sim.step( 1 );
		assert.ok( ! sim.state.villagers.includes( x ) && x.id in v.mind.notes, 'one noted has died' );
		sim.take();
		assert.equal( back( x.name ), x.id, 'the name of one noted goes back to it once gone' );
		assert.equal( does( m, sim, v, 'note', { about: x.id, text: '' } ).ok, true, 'a note of the dead struck out once gone' );
		assert.ok( ! ( x.id in v.mind.notes ), 'and gone, struck out once gone' );
		assert.equal( back( x.name ), x.id, 'the name of the dead with no note goes back to it, by name once gone' );
		assert.equal( does( m, sim, v, 'note', { about: x.id, text: '他走了。' } ).ok, false, 'a new note of the dead refused' );
		const gone = sim.take().find( ( e ) => e.kind === 'unnoted' );
		assert.ok( gone?.gone === true && brainReads( m, sim, v ).includes( `可${ x.name }已经不在了` ), `told it is gone (${ JSON.stringify( gone ) })` );
		return `notes of ${ m.NOTE_MOST } characters, ${ m.NOTES_READ_MOST } read at once, only of what is at hand`;

	},

	fading( m ) {

		const sim = game( m ), [ v ] = sim.state.villagers, keep = m.RECENT_STEPS - m.FORGET_AT_ONCE;
		// events told one by one, a minute apart, each with words of its own (kept only)
		let n = 0;
		const one = () => sim.emit( { kind: 'jotted', tick: ( ++ n ) * 60, who: v.id, text: `${ n }` } );
		const tell = () => m.wordsReading.write( m.perceive( sim, v ), [ 'think' ] ).prompt;
		const said = ( prompt ) => /到第\d+天\d\d:\d\d为止的那些，我快要记不住了/.exec( prompt )?.[ 0 ];
		v.wake.due = false;
		while ( v.recent.length < keep ) one();
		assert.equal( said( tell() ), undefined, 'nothing before the forgetting is near' );
		one();
		const p = m.perceive( sim, v ), going = v.recent.slice( 0, p.fading ).map( ( r ) => r.event.tick );
		assert.ok( said( tell() ), 'told once the forgetting is near' );
		while ( v.recent.length <= m.RECENT_STEPS - 1 ) one();
		const before = v.recent.map( ( r ) => r.event.tick );
		one();
		const gone = before.filter( ( t ) => ! v.recent.some( ( r ) => r.event.tick === t ) );
		assert.deepEqual( going, gone, `the events told are the very ones that go (${ going.length } told, ${ gone.length } gone)` );
		// told as the time of the last of them
		while ( v.recent.length <= keep ) one();
		const q = m.perceive( sim, v ), last = q.recent[ q.fading - 1 ].time;
		assert.ok( tell().includes( `到第${ last.day }天${ String( last.hour ).padStart( 2, '0' ) }:${ String( last.minute ).padStart( 2, '0' ) }为止` ), 'told as the time of the last of those that go' );
		// being told asks nobody anything: events kept only, as many as bring the forgetting near
		const quiet = game( m ), [ u ] = quiet.state.villagers;
		u.wake.due = false;
		while ( u.recent.length <= keep ) quiet.emit( { kind: 'jotted', tick: u.recent.length, who: u.id, text: 'x' } );
		assert.ok( m.perceive( quiet, u ).fading > 0, 'the forgetting near' );
		assert.deepEqual( [ u.wake.due, u.wake.mind ], [ false, [] ], 'being told asks nothing of the body or the mind' );
		return `the next ${ m.FORGET_AT_ONCE + 1 } to go told once fewer than ${ m.FORGET_AT_ONCE } events away`;

	},

	layout( m ) {

		const sim = game( m, 2 ), [ v, w ] = sim.state.villagers;
		standAt( sim, w, v.pos, 5 );
		sim.step( 1 );
		const write = () => m.wordsReading.write( m.perceive( sim, v ), [ 'think' ] );
		assert.equal( does( m, sim, v, 'diary', { text: '今天很平静。' } ).ok, true );
		const a = write();
		assert.ok( a.kept[ 0 ].includes( '今天很平静。' ) && a.kept[ 0 ].indexOf( '今天很平静。' ) < a.kept[ 0 ].indexOf( '# 最近的事' ), 'the diary in the beginning that only grows, before what happened' );
		// things happen, no new entry: the last beginning read again
		for ( let k = 0; k < 5; k ++ ) sim.emit( { kind: 'landed', tick: sim.state.systems.clock.tick + k, who: w.id } );
		const b = write(), was = a.kept, now = b.kept;
		assert.deepEqual( now.slice( 0, was.length - 1 ), was.slice( 0, - 1 ), 'with no new entry, the beginning only grows' );
		// a note: every beginning as it was, the note among what changes
		assert.equal( does( m, sim, v, 'note', { about: w.id, text: '她刚来岛上。' } ).ok, true );
		const c = write();
		assert.deepEqual( [ c.instructions, c.kept.slice( 0, b.kept.length ) ], [ b.instructions, b.kept ], 'a note leaves every beginning as it was' );
		assert.ok( c.prompt.includes( '她刚来岛上。' ) && ! c.kept.join( '' ).includes( '她刚来岛上。' ), 'the notes among what changes' );
		// a new entry: the islander's own beginning changes, nothing before it
		assert.equal( does( m, sim, v, 'diary', { text: '又来了一个人。' } ).ok, true );
		const d = write();
		assert.deepEqual( d.instructions, c.instructions, 'a new entry changes nothing before the islander\'s own beginning' );
		assert.ok( d.kept[ 0 ] !== c.kept[ 0 ] && d.kept[ 0 ].includes( '又来了一个人。' ), 'and changes that beginning' );
		// the forgetting near: told in what changes, never in a beginning
		while ( v.recent.length <= m.RECENT_STEPS - m.FORGET_AT_ONCE ) sim.emit( { kind: 'jotted', tick: sim.state.systems.clock.tick, who: v.id, text: 'x' } );
		const f = write(), fade = /最近的事里，到[^\n]*我快要记不住了。/;
		assert.ok( fade.test( f.prompt ) && ! fade.test( [ f.instructions, ...f.kept ].join( '\n' ) ), 'the fading among what changes, never in a beginning' );
		return 'the diary in the own beginning, notes and fading among what changes';

	},

};

await checkParts( {
	tool: 'verify-memory', faults: FAULTS, parts,
	files: [ 'sim/Sim.ts', 'sim/agent.ts', 'sim/senses.ts', 'sim/chat.ts', 'sim/mind.ts', 'sim/registry.ts', 'brain/Reading.ts' ],
} );
