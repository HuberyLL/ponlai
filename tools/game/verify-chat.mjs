// Checks speaking: whom words reach and when, the turns to think, and how they are told.
//
// It plays the simulation headless in node and asserts what packages/game/sim/chat.ts promises,
// with what Sim.ts (`wakeMinds`, `think`), senses.ts (who hears, who decides), Session.ts (the
// player's words, the page's typing), Chronicle.ts (the record) and brain/Reading.ts (how the
// islanders are told of words) make of it. These rules say only when an islander knows that someone
// spoke and when its mind thinks; none of them chooses what it says, or whether. The agent it plays
// with is its own, one that answers when the check says. Run it after a change to any of them; it
// is part of `npm run check`.
//
// Usage:
//   node tools/game/verify-chat.mjs [--only part]
//
// Options:
//   --only PART   only the part named (a name below) and its planted faults
//
// The parts, each a set of promises:
// - speaking: an islander's words are heard by the others awake within EARSHOT, none while it is
//   asleep; they are said to one or more of them, everyone near, or the player, never to nobody nor
//   to itself; someone named out of earshot misses them, and words nobody named could hear are not
//   said, which the speaker keeps; alone, it can speak to the player; lines are numbered and kept
//   to a length; a reaction is of a registered kind, to the last line heard from someone still in
//   earshot; all of it saved.
// - reach: those spoken to and those who overheard decide, not the speaker, nobody out of earshot
//   or asleep, and no mind thinks for it; the player's words to one or more islanders, or naming
//   none, to everyone, have each named mind awake think at once, wherever it is, and no body
//   decide, or the body decide where there is no mind; a reaction has nobody decide; someone
//   asleep hears nothing and is not told of it on waking.
// - quiet: the player's words wait while the player writes and until a while after the last, then
//   come together: five in a row are one thought, each heard at the tick it comes, in their order;
//   a paused page counts the while too; a page that never says the player stopped writing holds
//   them TYPING_HOLD at most.
// - turns: one mind at a time thinks among those who hear each other, and those apart at once;
//   those one line of the player's names have their turn in an order drawn from the game's seed;
//   each hears what the one before said, its own line among what happened at once; words said to
//   it while it thinks drop what it thought, which is told, and it thinks again; words it only
//   overheard, and a reaction, drop nothing.
// - queue: those the player spoke to first, then the others in the order they began to wait, so
//   none waits for ever; a body whose mind waits decides as ever, its answers acted on; one whose
//   turn came to nothing (dropped, failed) keeps its place; one who falls asleep waiting leaves the
//   queue; a body asked asleep that chooses to think wakes up to.
// - reading: the brain reads each line heard with whom it was said to, and who hears it now (or
//   that only the player does); the body reads that someone spoke to it, or beside it to another,
//   never the words; its own beginning only grows; the brain's names for whom it speaks to come
//   back as ids, everyone near as everyone; someone beside whose hands are full is told so.
// - traces: what the interface shows: for each line who said it, to whom, when, where and who heard
//   it, in the record too; who thinks and who waits; the player's words held, with the one or more
//   they name; what came of a thought (that it thought, its intent's words, its words) at once.
//
// Planted faults: each promise is shown to fail (planted-faults.mjs, as verify-agent.mjs).
//
// Output: on stdout a line per part with what it measured, a line for the planted faults, then
// `verify-chat: all checks passed` with the count of assertions. A failed assertion prints node's
// assertion error on stderr.
//
// GPU lock and browser: neither. Cost: some seconds, CPU only (Node 22.18+ strips the imported
// TypeScript).
//
// Exit codes: 0 every assertion holds; 1 one failed or an error; 2 a bad option.
import '../kit/help.mjs';
import '../kit/qos.mjs';
import { assert } from '../kit/assert-count.mjs';
import { input } from './game-fixture.mjs';
import { checkParts } from './planted-faults.mjs';

/** The faults: the part each must fail, the file (under packages/game/), the text changed, what
 * stands in its place and the message it fails with. */
const FAULTS = [
	[ 'speaking', 'sim/chat.ts', 'distance( o.pos, v.pos ) <= EARSHOT ) : [];', 'true ) : [];', /within earshot/ ],
	[ 'speaking', 'sim/chat.ts', 'o !== v && isAware( o ) && distance', 'o !== v && distance', /asleep hears nothing/ ],
	[ 'speaking', 'sim/chat.ts', 'if ( id === v.id || ( id !== \'player\'', 'if ( ( id !== \'player\'', /not to itself/ ],
	[ 'speaking', 'sim/chat.ts', 'id === \'player\' || hearers.includes( id ) );', 'true );', /misses/ ],
	[ 'speaking', 'sim/chat.ts', '	if ( named.length === 0 ) {\n', '	if ( false ) {\n', /not said/ ],
	[ 'speaking', 'sim/chat.ts', 'return n > WORDS_MOST ?', 'return false ?', /too long/ ],
	[ 'speaking', 'sim/schema.ts', 'Array.isArray( x ) && x.length > 0 && ', 'Array.isArray( x ) && ', /never to nobody/ ],
	[ 'speaking', 'sim/chat.ts', 'if ( ! reactionKind( kind ) ) return', 'if ( false ) return', /registered kind/ ],
	[ 'speaking', 'sim/chat.ts', 'if ( ! line ) return', 'if ( false ) return', /heard nothing from|reading 'n'/ ],
	[ 'speaking', 'sim/chat.ts', 'if ( to !== \'player\' && ! hearers.includes( to ) ) return', 'if ( false ) return', /still in earshot/ ],
	[ 'reach', 'sim/senses.ts', '( e.kind === \'said\' || e.kind === \'reacted\' ) && e.heard.includes( v.id ) ) return sense;', '( e.kind === \'said\' || e.kind === \'reacted\' ) ) return sense;', /out of earshot|asleep/ ],
	[ 'reach', 'sim/senses.ts', '( OVERHEARD || e.to.includes( v.id ) )', 'e.to.includes( v.id )', /overheard/ ],
	[ 'reach', 'sim/senses.ts', 'e.who !== \'player\' && ( OVERHEARD', '( OVERHEARD', /no body decide/ ],
	[ 'reach', 'sim/senses.ts', 'new Set( [ \'outcome\', \'reacted\', ', 'new Set( [ \'outcome\', ', /reaction has nobody/ ],
	[ 'reach', 'sim/chat.ts', 'heard = named.filter( ( id ) => isAware( sim.villager( id )! ) );', 'heard = named;', /asleep/ ],
	[ 'reach', 'sim/chat.ts', 'const named = to === \'all\' ? sim.state.villagers.map( ( v ) => v.id ) :', 'const named = to === \'all\' ? [] :', /everyone/ ],
	[ 'reach', 'sim/chat.ts', '		for ( const id of heard ) sim.villager( id )!.wake.due = true;\n', '', /without a mind/ ],
	[ 'reach', 'Session.ts', '{ words, to: Array.isArray( to ) && to.length === 0 ? \'all\' : to }', '{ words, to }', /naming none/ ],
	[ 'quiet', 'sim/chat.ts', 'chat.quiet = typing ? QUIET : chat.quiet - seconds;', 'chat.quiet -= seconds;', /while the player writes/ ],
	[ 'quiet', 'sim/chat.ts', 'sim.typing = Math.max( 0, sim.typing - seconds );', '', /never told they stopped/ ],
	[ 'quiet', 'sim/chat.ts', 'const tick = sim.state.systems.clock.tick, heard', 'const tick = sim.state.systems.clock.tick - QUIET, heard', /said at the tick they come/ ],
	[ 'quiet', 'sim/chat.ts', '	if ( chat.quiet > 0 ) return;\n', '', /a while after the last/ ],
	[ 'quiet', 'Session.ts', '			if ( this.sim.paused ) stepChat( this.sim, realSeconds * SECONDS_PER_GAME_DAY / secondsPerDay );\n', '', /paused page/ ],
	[ 'turns', 'sim/Sim.ts', '			if ( busy.some( ( o ) => distance( o.pos, v.pos ) <= EARSHOT ) ) continue;\n', '', /one mind at a time/ ],
	[ 'turns', 'sim/Sim.ts', 'busy.some( ( o ) => distance( o.pos, v.pos ) <= EARSHOT )', 'busy.length > 0', /apart think at once/ ],
	[ 'turns', 'sim/chat.ts', 'sim.callMind( v, \'spoken-to\', tick + ( k + 1 ) / ( draws.length + 1 ) );', 'sim.callMind( v, \'spoken-to\', tick );', /order drawn/ ],
	[ 'turns', 'sim/Sim.ts', 'if ( v.recent.some( ( { event: e } ) => e.kind === \'said\' && e.n > said && e.who !== id && e.heard.includes( id ) && e.to.includes( id ) ) ) {', 'if ( false ) {', /drop what it thought/ ],
	[ 'turns', 'sim/Sim.ts', ' && e.heard.includes( id ) && e.to.includes( id ) ) ) {', ' && e.heard.includes( id ) ) ) {', /drop nothing/ ],
	[ 'turns', 'sim/senses.ts', 'said: [ \'self\', \'heard\' ],', 'said: [ \'heard\' ],', /its own line/ ],
	[ 'queue', 'sim/Sim.ts', 'later( a ) - later( b ) || ', '', /the player's first/ ],
	[ 'queue', 'sim/Sim.ts', 'later( a ) - later( b ) || a.wake.since - b.wake.since', 'later( a ) - later( b ) || b.wake.since - a.wake.since', /order they began/ ],
	[ 'queue', 'sim/Sim.ts', '			if ( this.thinking( v.id ) ) continue;\n', '			if ( this.minds( v ) ) continue;\n', /decides as ever/ ],
	[ 'queue', 'sim/Sim.ts', '				wake.thinking = [];\n				wake.since = since;\n', '				wake.thinking = [];\n', /keeps its place/ ],
	[ 'queue', 'sim/Sim.ts', '			wake.thinking = [];\n			wake.since = since;\n			wake.mindAfter', '			wake.thinking = [];\n			wake.mindAfter', /failed keeps its place/ ],
	[ 'queue', 'sim/Sim.ts', '		for ( const v of this.state.villagers ) if ( v.wake.mind.length > 0 && ! isAware( v ) ) v.wake.mind = [];\n', '', /leaves the queue/ ],
	[ 'queue', 'sim/Sim.ts', ' && isAware( v ) ).sort(', ' ).sort(', /leaves the queue|asleep/ ],
	[ 'queue', 'sim/Sim.ts', '				if ( ! isAware( v ) ) {', '				if ( false ) {', /wakes up to think/ ],
	[ 'reading', 'brain/Reading.ts', 'return e.to.includes( me ) ? this.say( \'heard.toMe\', { who } ) : this.say( \'heard.toOther\', { who, to: this.hearers( e.to ) } );', 'return this.say( \'heard.toMe\', { who } );', /not to it/ ],
	[ 'reading', 'brain/Reading.ts', 'r.event.kind === \'said\' ? this.heardWords( r.event ) : ', '', /never the words/ ],
	[ 'reading', 'brain/Reading.ts', 'brain ? this.earshot() : \'\'', '\'\'', /who hears it now/ ],
	[ 'reading', 'brain/Reading.ts', 'return this.say( \'said.other\', { who, to: this.hearers( e.to ), words } );', 'return this.say( \'said.all\', { who, player, words } );', /with whom it was said to/ ],
	[ 'reading', 'brain/Reading.ts', 'name.trim() === everyone ) ? \'all\'', 'name.trim() === \'\' ) ? \'all\'', /everyone near/ ],
	[ 'reading', 'brain/Reading.ts', 'this.isFull( s ) ? \'now.personFull\' : ', '', /hands are full/ ],
	[ 'traces', 'sim/chat.ts', ', where: { ...v.pos } };', ' };', /where/ ],
	[ 'traces', 'Chronicle.ts', 'text: e.words, heard: e.heard } );', 'text: e.words } );', /who heard it, in the record/ ],
	[ 'traces', 'Session.ts', 'ids( sim.state.villagers.filter( ( v ) => sim.thinking( v.id ) ) )', '[]', /who thinks/ ],
	[ 'traces', 'sim/chat.ts', 'to: to === \'all\' ? \'all\' : [ ...new Set( to ) ]', 'to: to === \'all\' ? \'all\' : to.slice( 0, 1 )', /one or more they name/ ],
	[ 'traces', 'sim/Sim.ts', '			if ( this.villager( id ) ) this.emit( { kind: \'thought\', tick, who: id } );\n', '', /what came of a thought/ ],
];

// ------------------------------------------------------------------ agents and steps

/** lets what was answered be acted on: every promise settled */
const settle = () => new Promise( ( resolve ) => setImmediate( resolve ) );

/** An agent whose every answer waits until the check gives it: the questions put, in order. */
class Slow {

	asked = [];
	choose( p, who ) { return this.put( 'choice', p, who ); }
	think( p, who, why ) { return this.put( 'mind', p, who, [ ...why ] ); }
	put( line, p, who, why ) {

		return new Promise( ( resolve, reject ) => this.asked.push( { line, p, who, why, answer: resolve, fail: reject } ) );

	}
	/** the questions of a line put for an islander and not taken yet, oldest first, taken */
	take( line, who ) {

		const found = this.asked.filter( ( q ) => q.line === line && ( who === undefined || q.who === who ) );
		this.asked = this.asked.filter( ( q ) => ! found.includes( q ) );
		return found;

	}
	/** every body's question answered with resting, but those of `going` (their ids), who go on */
	async rest( going = [] ) {

		for ( const q of this.take( 'choice' ) ) q.answer( going.includes( q.who ) ? {} : { id: 'repose' } );
		await settle();

	}

}

const ADULTS = [ { sex: 'male', age: 30 }, { sex: 'female', age: 30 }, { sex: 'male', age: 30 }, { sex: 'female', age: 30 }, { sex: 'male', age: 30 } ];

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

/** stands a body on the open cell nearest `d` metres from p */
const standAt = ( sim, v, p, d ) => Object.assign( v, { pos: { ...cellNear( sim, p, d ) }, prev: { ...cellNear( sim, p, d ) }, path: null } );

/**
 * A session of `n` grown islanders with an agent, its landings taken and forgotten. They stand
 * within a few metres of the first, but those of `far` (their places in the roll), who stand
 * 60 m off.
 */
function game( m, n = 3, agent = new Slow(), { seed = 3, far = [] } = {} ) {

	const session = new m.Session( input, null ), sim = m.newGame( input, { seed, bodies: ADULTS.slice( 0, n ) } );
	const [ first, ...rest ] = sim.state.villagers;
	for ( const [ k, v ] of rest.entries() ) standAt( sim, v, first.pos, far.includes( k + 1 ) ? 60 : 2 + k );
	for ( const v of sim.state.villagers ) v.recent = [];
	sim.take();
	session.install( sim );
	session.setAgent( agent );
	return { session, sim, slow: agent, people: sim.state.villagers };

}

/** the player's words held, said at once, as a paused frame past the player's quiet does */
const deliver = ( m, sim ) => {

	m.stepChat( sim, m.QUIET );
	sim.wakeMinds();

};
/** the lines an islander keeps among what happened, by their words */
const heardBy = ( v ) => v.recent.filter( ( r ) => r.event.kind === 'said' ).map( ( r ) => r.event.words );
/** the same, as a perception holds it */
const heardIn = ( p ) => p.recent.filter( ( r ) => r.event.kind === 'said' && r.event.who !== p.self.id ).map( ( r ) => r.event.words );
/** a body, tired, falls asleep on the ground */
const sleep = ( m, sim, v ) => ( v.needs.energy = 25 ) && assert.equal( m.act( sim, v.id, [ { tool: 'do', args: { action: 'sleep', place: 'ground' } } ] )[ 0 ].ok, true );
const reasons = ( people ) => people.map( ( v ) => v.wake.mind.join( '+' ) );
const dues = ( people ) => people.map( ( v ) => v.wake.due );
const clear = ( people ) => {

	for ( const v of people ) Object.assign( v.wake, { due: false, mind: [] } );

};
/** what the body reads, all of it */
const bodyReads = ( m, sim, v ) => Object.values( m.wordsReading.decide( m.perceive( sim, v ) ).request.state ).join( '\n' );

// ------------------------------------------------------------------ the parts

const parts = {

	speaking( m ) {

		const { sim, people: [ v, w, u, far ] } = game( m, 4, null, { far: [ 3 ] } ), chat = sim.state.systems.chat;
		assert.deepEqual( m.hearersOf( sim, v ).map( ( o ) => o.id ), [ w.id, u.id ], 'the others awake within earshot hear it, and nobody farther (within earshot)' );
		const first = m.sayAsIslander( sim, v, 'hello', [ w.id ] );
		assert.deepEqual( [ first.kind, first.n, first.to, first.heard ], [ 'said', 1, [ w.id ], [ w.id, u.id ] ], 'said to one, heard by everyone in earshot' );
		const both = m.sayAsIslander( sim, v, 'you two', [ w.id, u.id ] );
		assert.deepEqual( [ both.n, both.to ], [ 2, [ w.id, u.id ] ], 'to several, numbered on' );
		const near = m.sayAsIslander( sim, v, 'all of you', 'all' );
		assert.deepEqual( [ near.to, near.all ], [ [ w.id, u.id ], true ], 'to everyone near: those in earshot' );
		const missing = m.sayAsIslander( sim, v, 'you and you', [ w.id, far.id ] );
		assert.deepEqual( [ missing.kind, missing.to, missing.missed ], [ 'said', [ w.id ], [ far.id ] ], 'someone named out of earshot misses it' );
		const lost = m.sayAsIslander( sim, v, 'can you hear me', [ far.id ] );
		assert.deepEqual( [ lost.kind, chat.count, v.recent.some( ( r ) => r.event === lost ) ], [ 'unsaid', 4, true ], 'words nobody named could hear are not said, and the speaker keeps that' );
		const alone = m.sayAsIslander( sim, far, 'anyone?', 'all' );
		assert.equal( alone.kind, 'unsaid', 'alone, everyone near is nobody: not said' );
		assert.deepEqual( [ m.sayAsIslander( sim, far, 'are you there', [ 'player' ] ).kind, chat.count ], [ 'said', 5 ], 'alone, it can speak to the player' );
		assert.ok( typeof m.sayAsIslander( sim, v, 'me', [ v.id ] ) === 'string', 'words not to itself' );
		assert.ok( typeof m.sayAsIslander( sim, v, 'hi', [ 'v99' ] ) === 'string', 'nor to someone there is not' );
		sim.take();
		assert.deepEqual( [ m.act( sim, v.id, [ { tool: 'say', args: { words: 'hi', to: [] } } ] )[ 0 ].ok, sim.take().filter( ( e ) => e.kind === 'unsaid' || e.kind === 'said' ) ], [ false, [] ], 'never to nobody: refused before it is meant' );
		assert.ok( typeof m.sayAsIslander( sim, v, '字'.repeat( m.WORDS_MOST + 1 ), 'all' ) === 'string' && typeof m.sayAsIslander( sim, v, '  ', 'all' ) === 'string', 'too long, or no words, is refused' );
		assert.equal( m.sayAsIslander( sim, v, '字'.repeat( m.WORDS_MOST ), 'all' ).kind, 'said', 'as long as it may be is not' );
		// asleep
		sleep( m, sim, u );
		assert.deepEqual( [ m.hearersOf( sim, v ).map( ( o ) => o.id ), m.hearersOf( sim, u ) ], [ [ w.id ], [] ], 'someone asleep hears nothing, and nobody hears them' );
		// reactions
		assert.equal( m.react( sim, w, v.id, 'nod' ).kind, 'reacted' );
		assert.equal( typeof m.react( sim, w, v.id, 'dance' ), 'string', 'a reaction is of a registered kind' );
		assert.equal( typeof m.react( sim, v, w.id, 'nod' ), 'string', 'to a line it heard: heard nothing from them' );
		standAt( sim, w, v.pos, 40 );
		assert.equal( typeof m.react( sim, w, v.id, 'nod' ), 'string', 'from someone still in earshot' );
		const loaded = m.loadGame( sim.save(), input );
		assert.deepEqual( loaded.state.systems.chat, chat, 'all of it saved' );
		return `${ chat.count } lines said within ${ m.EARSHOT } m, the refusals refused`;

	},

	async reach( m ) {

		const { session, sim, slow, people } = game( m, 5, new Slow(), { far: [ 3 ] } ), [ v, w, u, far, asleep ] = people;
		sim.step( 1 );
		await slow.rest();
		sleep( m, sim, asleep );
		sim.step( 1 );
		await slow.rest( [ asleep.id ] );
		clear( people );
		// an islander's words
		m.sayAsIslander( sim, w, 'you there', [ v.id ] );
		assert.deepEqual( dues( people ), [ true, false, true, false, false ], 'the one spoken to and the one who overheard decide, not the speaker, nobody out of earshot or asleep' );
		assert.deepEqual( reasons( people ), [ '', '', '', '', '' ], 'and no mind thinks for it' );
		assert.deepEqual( people.map( ( x ) => heardBy( x ).includes( 'you there' ) ), [ true, true, true, false, false ], 'kept by those who heard it and the speaker alone' );
		// the player's words
		const told = ( to, words ) => {

			clear( people );
			assert.equal( session.speak( words, to ), null, `the player's words are held: ${ words }` );
			m.stepChat( sim, m.QUIET );
			return [ reasons( people ), dues( people ) ];

		};
		assert.deepEqual( told( [ far.id ], 'you over there' ), [ [ '', '', '', 'spoken-to', '' ], [ false, false, false, false, false ] ], 'the player\'s words to one: that mind thinks, wherever it is, and no body decides' );
		assert.deepEqual( told( [ v.id, far.id ], 'you two' )[ 0 ], [ 'spoken-to', '', '', 'spoken-to', '' ], 'to several: each named mind thinks' );
		assert.deepEqual( told( 'all', 'everyone' )[ 0 ], [ 'spoken-to', 'spoken-to', 'spoken-to', 'spoken-to', '' ], 'to everyone: every mind awake, none asleep' );
		assert.deepEqual( told( [], 'naming none' )[ 0 ], [ 'spoken-to', 'spoken-to', 'spoken-to', 'spoken-to', '' ], 'naming none is everyone, none asleep' );
		clear( people );
		session.nudge( [ u.id ] );
		m.stepChat( sim, m.QUIET );
		assert.deepEqual( reasons( people ), [ '', '', 'spoken-to', '', '' ], 'a nudge: that mind' );
		// a reaction has nobody decide
		clear( people );
		m.react( sim, v, w.id, 'nod' );
		assert.deepEqual( dues( people ), [ false, false, false, false, false ], 'a reaction has nobody decide' );
		// asleep: nothing, then or on waking
		assert.deepEqual( [ heardBy( asleep ), session.hears( v.id ), session.hears( asleep.id ), session.talkStatus().asleep ], [ [], true, false, [ asleep.id ] ], 'someone asleep hears nothing, and the game can say who is asleep' );
		m.act( sim, asleep.id, [ { tool: 'wait', args: { seconds: 60 } } ] );
		sim.step( 1 );
		assert.deepEqual( [ m.isAware( asleep ), heardBy( asleep ), m.perceive( sim, asleep ).recent.filter( ( r ) => r.event.kind === 'said' ) ], [ true, [], [] ], 'and is not told of it on waking' );
		// without a mind the body decides
		const { session: plain, sim: still, people: [ a ] } = game( m, 2, { choose: () => new Promise( () => {} ) } );
		clear( [ a ] );
		plain.speak( 'hi', [ a.id ] );
		m.stepChat( still, m.QUIET );
		assert.deepEqual( [ a.wake.mind, a.wake.due ], [ [], true ], 'the player\'s words to one without a mind have its body decide' );
		return 'to those in earshot, overheard too; the player\'s words to each named mind, anywhere; nothing to sleepers';

	},

	async quiet( m ) {

		const { session, sim, slow, people: [ v ] } = game( m, 2 );
		sim.step( 1 );
		await slow.rest();
		const written = sim.state.systems.clock.tick;
		for ( const words of [ 'one', 'two', 'three', 'four', 'five' ] ) {

			assert.equal( session.speak( words, [ v.id ] ), null );
			sim.step( 20 );

		}
		sim.step( m.QUIET - 21 );
		assert.deepEqual( slow.take( 'mind' ), [], 'the words wait until a while after the last' );
		sim.step( 1 );
		// (each line is said when the words come, never at the time it was written, so the record and
		// what each heard run in the order things were said)
		const at = v.recent.filter( ( r ) => r.event.kind === 'said' && r.event.who === 'player' ).map( ( r ) => r.event.tick );
		assert.ok( at.length === 5 && at.every( ( tick ) => tick === sim.state.systems.clock.tick && tick > written + m.QUIET ), `the words are said at the tick they come (${ at } at ${ sim.state.systems.clock.tick })` );
		const thoughts = slow.take( 'mind' );
		assert.equal( thoughts.length, 1, 'five words in a row are one thought' );
		assert.deepEqual( heardIn( thoughts[ 0 ].p ), [ 'one', 'two', 'three', 'four', 'five' ], 'which hears them all' );
		thoughts[ 0 ].answer( [] );
		await settle();
		// while the player writes
		session.speak( 'six', [ v.id ] );
		session.typing( true );
		sim.step( 3 * m.QUIET );
		assert.deepEqual( slow.take( 'mind' ), [], 'the words wait while the player writes' );
		session.typing( false );
		sim.step( m.QUIET );
		const six = slow.take( 'mind' );
		assert.equal( six.length, 1, 'and come once the player is quiet' );
		six[ 0 ].answer( [] );
		await settle();
		// a page that never tells the player stopped: the writing runs out by itself
		session.speak( 'seven', [ v.id ] );
		session.typing( true );
		sim.step( m.TYPING_HOLD + m.QUIET - 1 );
		assert.deepEqual( slow.take( 'mind' ), [], 'the words wait while the player was last said to write' );
		sim.step( 2 );
		assert.equal( slow.take( 'mind' ).length, 1, 'and come a while after, though the page never told they stopped' );
		// a paused page
		const { session: paused, sim: still, slow: slow2, people: [ u ] } = game( m, 2 );
		still.step( 1 );
		await slow2.rest();
		still.paused = true;
		paused.speak( 'are you there', [ u.id ] );
		// (the day clock's default: a game day in 1440 real seconds)
		const perDay = 1440, real = m.QUIET * perDay / m.SECONDS_PER_GAME_DAY;
		paused.advance( real * 0.9, perDay );
		assert.deepEqual( slow2.take( 'mind' ), [], 'a paused page waits for the player\'s quiet' );
		paused.advance( real * 0.2, perDay );
		assert.equal( slow2.take( 'mind' ).length, 1, 'counted on a paused page too, no tick passing' );
		return `the player's words come ${ m.QUIET } game seconds after the last, five as one thought`;

	},

	async turns( m ) {

		const { sim, slow, people } = game( m, 3 ), [ v, w, u ] = people;
		sim.step( 1 );
		await slow.rest();
		// everyone named: one at a time among those who hear each other, each hearing the one before
		m.writeAsPlayer( sim, 'all', 'who is there' );
		deliver( m, sim );
		const order = [];
		for ( let turn = 0; turn < 3; turn ++ ) {

			const asked = slow.take( 'mind' );
			assert.equal( asked.length, 1, `one mind at a time thinks among those who hear each other (${ asked.map( ( q ) => q.who ) })` );
			const [ q ] = asked;
			for ( const before of order ) assert.ok( heardIn( q.p ).includes( `here ${ before }` ), 'each hears what the one before said' );
			order.push( q.who );
			q.answer( [ { tool: 'say', args: { to: [ 'player' ], words: `here ${ q.who }` } } ] );
			await settle();
			const me = sim.villager( q.who );
			assert.ok( m.perceive( sim, me ).recent.some( ( r ) => r.event.kind === 'said' && r.event.who === me.id && r.event.words === `here ${ me.id }` ), 'its own line among what happened at once' );
			sim.step( 1 );
			await slow.rest();

		}
		assert.deepEqual( [ ...order ].sort(), [ v.id, w.id, u.id ].sort() );
		// apart, at once
		const apart = game( m, 3, new Slow(), { far: [ 2 ] } );
		apart.sim.step( 1 );
		await apart.slow.rest();
		m.writeAsPlayer( apart.sim, 'all', 'who is there' );
		deliver( m, apart.sim );
		assert.equal( apart.slow.take( 'mind' ).length, 2, 'those apart think at once' );
		// the order is drawn from the game's seed
		const again = game( m, 3 );
		again.sim.step( 1 );
		await again.slow.rest();
		m.writeAsPlayer( again.sim, 'all', 'who is there' );
		deliver( m, again.sim );
		assert.equal( again.slow.take( 'mind' )[ 0 ].who, order[ 0 ], 'the same game draws the same order' );
		const orders = new Set();
		for ( const seed of [ 1, 2, 4, 5, 6, 7 ] ) {

			const g = game( m, 3, new Slow(), { seed } );
			g.sim.step( 1 );
			await g.slow.rest();
			m.writeAsPlayer( g.sim, 'all', 'who' );
			deliver( m, g.sim );
			orders.add( g.sim.waiting().map( ( x ) => x.id ).join() );

		}
		assert.ok( orders.size > 1, `an order drawn: games differ (${ [ ...orders ] })` );
		// words said to it while it thinks: what it thought is dropped, and it thinks again
		const c = game( m, 2 ), [ r, s ] = c.people;
		c.sim.step( 1 );
		await c.slow.rest();
		m.writeAsPlayer( c.sim, [ r.id ], 'come' );
		deliver( m, c.sim );
		const [ thinking ] = c.slow.take( 'mind' );
		m.sayAsIslander( c.sim, s, 'wait for me', [ r.id ] );
		c.sim.take();
		thinking.answer( [ { tool: 'say', args: { to: [ 'player' ], words: 'coming' } } ] );
		await settle();
		const events = c.sim.take();
		assert.deepEqual( [ events.filter( ( e ) => e.kind === 'voided' ).map( ( e ) => e.who ), events.filter( ( e ) => e.kind === 'said' ).length ], [ [ r.id ], 0 ], 'words said to it while it thought drop what it thought, which is told' );
		c.sim.step( 1 );
		const [ rethought ] = c.slow.take( 'mind' );
		assert.deepEqual( [ rethought?.why, heardIn( rethought.p ) ], [ [ 'spoken-to' ], [ 'come', 'wait for me' ] ], 'and it thinks again, for the same reasons' );
		rethought.answer( [] );
		await settle();
		// words it only overheard, and a reaction, while it thinks: nothing dropped
		const d = game( m, 3 ), [ e, f, g ] = d.people;
		d.sim.step( 1 );
		await d.slow.rest();
		m.sayAsIslander( d.sim, e, 'before', [ f.id ] );
		m.writeAsPlayer( d.sim, [ e.id ], 'come' );
		deliver( m, d.sim );
		const [ busy ] = d.slow.take( 'mind' );
		m.sayAsIslander( d.sim, f, 'not you', [ g.id ] );
		m.react( d.sim, f, e.id, 'nod' );
		d.sim.take();
		busy.answer( [ { tool: 'say', args: { to: [ 'player' ], words: 'coming' } } ] );
		await settle();
		const kept = d.sim.take();
		assert.deepEqual( [ kept.filter( ( x ) => x.kind === 'voided' ).length, kept.filter( ( x ) => x.kind === 'said' ).length ], [ 0, 1 ], 'words it only overheard and a reaction drop nothing' );
		return `three minds in turn (${ order.join( ', ' ) }), each hearing the one before; those apart at once; a thought overtaken thought again`;

	},

	async queue( m ) {

		// the player's first, then in the order they began to wait
		const a = game( m, 4 ), [ x, y, z, u ] = a.people;
		a.sim.step( 1 );
		await a.slow.rest();
		m.writeAsPlayer( a.sim, [ u.id ], 'you think' );
		deliver( m, a.sim );
		const [ first ] = a.slow.take( 'mind' );
		assert.equal( first?.who, u.id );
		const choose = async ( g, v, answer ) => {

			v.wake.due = true;
			g.sim.step( 1 );
			for ( const q of g.slow.take( 'choice' ) ) q.answer( q.who === v.id ? answer : { id: 'repose' } );
			await settle();

		};
		await choose( a, x, { id: 'repose', mind: 'think' } );
		a.sim.step( 5 );
		await a.slow.rest();
		await choose( a, y, { id: 'repose', mind: 'think' } );
		m.writeAsPlayer( a.sim, [ z.id ], 'and you' );
		m.stepChat( a.sim, m.QUIET );
		assert.deepEqual( a.sim.waiting().map( ( v ) => v.id ), [ z.id, x.id, y.id ], 'the player\'s first, then the others in the order they began to wait' );
		// waiting, a body decides as ever, its answer acted on
		x.wake.due = true;
		a.sim.step( 1 );
		const asked = a.slow.take( 'choice', x.id );
		assert.equal( asked.length, 1, 'a body whose mind waits decides as ever' );
		const going = [ ...m.wordsReading.decide( asked[ 0 ].p ).ids.values() ].find( ( id ) => /^approach /.test( id ) );
		a.sim.take();
		asked[ 0 ].answer( { id: going } );
		await settle();
		assert.ok( a.sim.take().some( ( e ) => e.kind === 'chose' && e.who === x.id ), `a body whose mind waits decides as ever, and what it chose is done (${ going })` );
		// each in its turn: none waits for ever
		const turns = [];
		first.answer( [] );
		await settle();
		for ( let n = 0; n < 3; n ++ ) {

			a.sim.step( 1 );
			await a.slow.rest( [ x.id ] );
			const [ q ] = a.slow.take( 'mind' );
			turns.push( q?.who );
			q?.answer( [] );
			await settle();

		}
		assert.deepEqual( turns, [ z.id, x.id, y.id ], 'each has its turn in the order they began to wait: none waits for ever' );
		// one whose turn was dropped, or failed, keeps its place
		const b = game( m, 3 ), [ p, q, r ] = b.people;
		b.sim.step( 1 );
		await b.slow.rest();
		await choose( b, p, { id: 'repose', mind: 'think' } );
		b.sim.step( 1 );
		const [ thinking ] = b.slow.take( 'mind' ), began = p.wake.since;
		assert.equal( thinking?.who, p.id );
		b.sim.step( 3 );
		await b.slow.rest();
		await choose( b, q, { id: 'repose', mind: 'think' } );
		m.writeAsPlayer( b.sim, 'all', 'everyone' );
		m.stepChat( b.sim, m.QUIET );
		b.sim.take();
		thinking.answer( [] );
		await settle();
		assert.deepEqual( [ b.sim.take().some( ( e ) => e.kind === 'voided' && e.who === p.id ), b.sim.waiting().map( ( v ) => v.id ), p.wake.since ], [ true, [ p.id, q.id, r.id ], began ], 'one whose turn was dropped keeps its place' );
		b.sim.step( 1 );
		const [ again ] = b.slow.take( 'mind' );
		assert.equal( again?.who, p.id );
		m.writeAsPlayer( b.sim, [ p.id ], 'still there?' );
		m.stepChat( b.sim, m.QUIET );
		again.fail( new Error( 'no connection' ) );
		await settle();
		assert.equal( p.wake.since, began, 'one whose turn failed keeps its place' );
		// asleep: out of the queue; a body asked asleep that chooses to think wakes
		const c = game( m, 3 ), [ s1, s2 ] = c.people;
		c.sim.step( 1 );
		await c.slow.rest();
		m.writeAsPlayer( c.sim, [ s2.id ], 'you first' );
		deliver( m, c.sim );
		const [ holding ] = c.slow.take( 'mind' );
		await choose( c, s1, { id: 'repose', mind: 'think' } );
		assert.ok( c.sim.waiting().includes( s1 ), 'it waits' );
		sleep( m, c.sim, s1 );
		assert.ok( ! c.sim.waiting().includes( s1 ), 'asleep, it waits no more' );
		c.sim.step( 1 );
		holding.answer( [] );
		await settle();
		c.sim.step( 1 );
		await c.slow.rest( [ s1.id ] );
		assert.deepEqual( [ s1.wake.mind, c.slow.take( 'mind' ).some( ( x ) => x.who === s1.id ) ], [ [], false ], 'one who falls asleep waiting leaves the queue' );
		const e = game( m, 2 ), [ dozing ] = e.people;
		e.sim.step( 1 );
		await e.slow.rest();
		dozing.needs.energy = 25;
		assert.equal( m.act( e.sim, dozing.id, [ { tool: 'choose', args: { id: 'doze ground' } } ] )[ 0 ].ok, true );
		e.sim.step( 2 );
		await e.slow.rest( [ dozing.id ] );
		assert.ok( ! m.isAware( dozing ), 'asleep' );
		e.sim.take();
		await choose( e, dozing, { mind: 'think' } );
		const woke = e.sim.take();
		assert.ok( m.isAware( dozing ) && woke.some( ( x ) => x.kind === 'finished' && x.who === dozing.id && x.outcome === 'interrupted' ) && dozing.wake.mind.includes( 'think' ), 'a body asked asleep that chooses to think wakes up to think' );
		return `the player's first, then first come first served (${ turns.join( ', ' ) }); a place kept; asleep out of the queue`;

	},

	async reading( m ) {

		const { session, sim, slow, people: [ v, w, u ] } = game( m, 3 );
		sim.step( 1 );
		await slow.rest();
		const read = ( who, why = [ 'think' ] ) => m.wordsReading.write( m.perceive( sim, who ), why );
		const before = read( u ).kept;
		m.sayAsIslander( sim, v, 'morning', [ w.id ] );
		m.sayAsIslander( sim, w, 'morning to you', [ v.id ] );
		m.sayAsIslander( sim, u, 'and you both', [ v.id, w.id ] );
		session.speak( 'only you', [ v.id ] );
		m.stepChat( sim, m.QUIET );
		const brainOf = ( r ) => [ ...r.kept, r.prompt ].join( '\n' );
		const [ a, c ] = [ read( v ), read( u ) ];
		const line = ( r, words ) => brainOf( r ).split( '\n' ).find( ( l ) => l.includes( words ) ) ?? '';
		assert.ok( line( c, '“morning”' ).includes( v.name ) && line( c, '“morning”' ).includes( w.name ), `the brain reads each line heard with whom it was said to (${ line( c, '“morning”' ) })` );
		assert.ok( brainOf( a ).includes( 'only you' ) && ! brainOf( c ).includes( 'only you' ), 'the player\'s words to one are among what happened to that one alone' );
		assert.deepEqual( read( u ).kept.slice( 0, before.length ), before, 'its own beginning only grows' );
		assert.ok( a.prompt.includes( m.CALLED.player ), 'and why it thinks' );
		// who hears it now
		// (what the brain reads of how things are now that the body does not)
		const more = ( prompt ) => {

			const body = bodyReads( m, sim, v );
			return prompt.split( '\n' ).filter( ( l ) => l !== '' && ! body.includes( l ) );

		};
		const hears = more( a.prompt ).filter( ( l ) => l.includes( w.name ) && l.includes( u.name ) && ! l.includes( '“' ) );
		assert.ok( hears.length > 0, 'the brain reads who hears it now' );
		standAt( sim, w, v.pos, 60 );
		standAt( sim, u, v.pos, 70 );
		const alone = more( read( v ).prompt ).filter( ( l ) => l.includes( m.CALLED.player ) && ! a.prompt.includes( l ) );
		assert.ok( alone.length > 0, 'who hears it now, or that only the player does' );
		// the body: that someone spoke, never the words
		// (the same line, as words to another and as words to it)
		const body = bodyReads( m, sim, u ), line1 = u.recent.find( ( r ) => r.event.kind === 'said' && r.event.words === 'morning' ).event;
		line1.to = [ u.id ];
		const toMe = bodyReads( m, sim, u );
		line1.to = [ w.id ];
		assert.notEqual( body, toMe, 'the body reads that someone spoke to another beside it, not to it' );
		assert.ok( ! [ 'morning', 'and you both', 'only you' ].some( ( words ) => body.includes( words ) || bodyReads( m, sim, v ).includes( words ) ), 'the body reads that someone spoke, never the words' );
		// the brain's names back as ids
		// (everyone near by the name its tool tells, the one in quotation marks)
		const p = m.perceive( sim, v ), everyone = m.wordsReading.write( p, [ 'think' ] ).tools.say.schema.properties.to.description.match( /“([^”]+)”/ )[ 1 ];
		const [ named, near, player ] = m.wordsReading.calls( p, [ { tool: 'say', args: { to: [ w.name, u.name ], words: 'hi' } }, { tool: 'say', args: { to: [ everyone ], words: 'hi' } }, { tool: 'say', args: { to: [ m.CALLED.player ], words: 'hi' } } ] );
		assert.deepEqual( [ named.args.to, near.args.to, player.args.to ], [ [ w.id, u.id ], 'all', [ 'player' ] ], 'the brain\'s names come back as ids, everyone near as everyone' );
		// someone beside whose hands are full
		standAt( sim, w, u.pos, 2 );
		w.bag = { stone: Math.ceil( sim.loadLimit( w ) / m.weightOfKind( 'stone' ) ) };
		const full = bodyReads( m, sim, u );
		w.bag = {};
		assert.ok( full !== bodyReads( m, sim, u ), 'someone beside whose hands are full is told so' );
		return 'lines with whom they were said to for the brain, who hears it now; the body without the words';

	},

	async traces( m ) {

		const { session, sim, slow, people: [ v, w, u ] } = game( m, 3 ), book = new m.Chronicle();
		book.reset( 8 );
		sim.step( 1 );
		await slow.rest();
		session.speak( 'what now', [ v.id, w.id ] );
		assert.deepEqual( session.talkStatus().held.map( ( h ) => h.to ), [ [ v.id, w.id ] ], 'the player\'s words held, with the one or more they name' );
		sim.take();
		deliver( m, sim );
		for ( const e of sim.take() ) book.note( e );
		const status = session.talkStatus();
		assert.equal( status.thinking.length, 1, 'who thinks' );
		assert.equal( status.waiting.length, 1, 'and who waits' );
		const [ q ] = slow.take( 'mind' ), me = sim.villager( q.who ), other = q.who === v.id ? w : v;
		q.answer( [ { tool: 'intend', args: { text: 'the shore first' } }, { tool: 'say', args: { to: [ other.id, 'player' ], words: 'on my way' } } ] );
		await settle();
		const events = sim.take();
		for ( const e of events ) book.note( e );
		const said = events.find( ( e ) => e.kind === 'said' && e.who === me.id );
		assert.deepEqual( [ said.to, said.heard.sort(), said.tick ], [ [ other.id, 'player' ], [ v.id, w.id, u.id ].filter( ( id ) => id !== me.id ).sort(), sim.state.systems.clock.tick ], 'who said a line, to whom, when and who heard it' );
		assert.deepEqual( said.where, me.pos, 'and where' );
		const thought = events.filter( ( e ) => e.who === me.id && [ 'thought', 'planned', 'said' ].includes( e.kind ) ).map( ( e ) => [ e.kind, e.tick ] );
		assert.deepEqual( thought.map( ( [ kind ] ) => kind ), [ 'thought', 'planned', 'said' ], 'what came of a thought: that it thought, its intent, its words' );
		assert.ok( thought.every( ( [ , tick ] ) => tick === thought[ 0 ][ 1 ] ) && events.find( ( e ) => e.kind === 'planned' ).text === 'the shore first', 'at once, the intent\'s words with it' );
		const entries = book.entries.filter( ( e ) => e.kind === 'said' );
		assert.deepEqual( entries.map( ( e ) => [ e.who, e.to, e.text ] ), [ [ 'player', [ v.id, w.id ], 'what now' ], [ me.id, [ other.id, 'player' ], 'on my way' ] ], 'the record keeps who said each line and to whom' );
		assert.deepEqual( entries.map( ( e ) => e.heard?.length ), [ 2, 2 ], 'and who heard it, in the record' );
		return 'who said each line, to whom, when, where and who heard it; who thinks and waits; what came of a thought';

	},

};

// ------------------------------------------------------------------ the run

await checkParts( {
	tool: 'verify-chat', faults: FAULTS, parts,
	files: [ 'sim/Sim.ts', 'sim/agent.ts', 'sim/chat.ts', 'sim/senses.ts', 'sim/items.ts', 'sim/types.ts', 'Session.ts', 'Chronicle.ts', 'brain/Reading.ts' ],
} );
