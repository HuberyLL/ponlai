// Checks the chats: what a message is, whom it reaches and when, the turns to write, and how they read.
//
// It plays the simulation headless in node and asserts what packages/game/sim/chat.ts promises,
// with what Sim.ts (`wakeMinds`, `think`), Session.ts (the player's words, the page's typing) and
// brain/Reading.ts (what the islanders read of the chats) make of it. These rules say only when an
// islander knows there is something in a chat and when its mind writes; none of them chooses what
// it writes, or whether. The agent it plays with is its own, one that answers when the check says.
// Run it after a change to any of them; it is part of `npm run check`.
//
// Usage:
//   node tools/game/verify-chat.mjs [--only part]
//
// Options:
//   --only PART   only the part named (a name below) and its planted faults
//
// The parts, each a set of promises:
// - messages: a new game has the chat of everyone alone, named after the island; the player's chat
//   with an islander is made by its first message; messages are numbered across every chat; one is
//   refused that is not its writer's chat, names someone not in it or itself, has no words and names
//   nobody, is too long, or carries nothing there is; a reaction is of a registered kind, on a
//   message of a chat its writer is in; what the island posts is what everyone is to know; what a
//   message carries is found where it is; all of it saved.
// - reach: a message naming nobody, and an islander's naming someone, has those awake in its chat
//   decide, not its writer, and no mind think; the player's words to someone (their own chat,
//   naming them or everyone, a nudge) have that mind think at once, and only theirs, or the body
//   decide where there is no mind; a reaction reaches nobody; someone asleep knows of nothing, reads
//   it on waking, which is told, and the game can say who is asleep.
// - quiet: the player's words wait while the player writes and until a while after the last, then
//   come together: five in a row are one thought; a paused page counts the while too.
// - turns: one mind at a time writes in a chat another islander is in; those the player named have
//   their turn in an order drawn from the game's seed; each reads what the one before wrote, and
//   has read what was there when it began once its answer is acted on, its own message in its own
//   record at once; someone's message that came while it wrote drops what it wrote, which is told,
//   and it reads again; what the island posts and a reaction drop nothing; an answer that failed
//   leaves the chats unread.
// - queue: those the player wrote to first, then the others in the order they began to wait, so
//   none waits for ever; a body whose mind waits decides as ever, its answers acted on; one whose
//   turn came to nothing (dropped, failed) keeps its place; one who falls asleep waiting leaves the
//   queue, its chats unread, and a mind never thinks asleep: a body asked asleep that chooses to
//   think wakes up to; a death the island posted is known once a mind reads it.
// - window: a chat read is its last messages from a point that moves a whole step at a time, and a
//   chat keeps no more than twice that.
// - reading: the chat of everyone reads word for word the same to every islander, each message by
//   its writer's name, and only grows at its end, a place a message carries named as it was then;
//   the chat with the player is among what happened; the body reads how many it has not read and
//   from whom, never their words; the brain how far it has read and why it thinks; someone beside
//   whose hands are full is told so.
// - traces: what the interface shows beside the messages: who has read each, who writes and who
//   waits, what a mind meant as it wrote (its intent, where it changed it in the same thought; no
//   islander reads it), the intent's words when it changes.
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
import { HOUR, input, placeFirst } from './game-fixture.mjs';
import { checkParts } from './planted-faults.mjs';

/** The faults: the part each must fail, the file (under packages/game/), the text changed, what
 * stands in its place and the message it fails with. */
const FAULTS = [
	[ 'messages', 'sim/chat.ts', '	if ( ! isMember( sim, group, from ) ) return `${ from } is not in ${ group.id }`;\n', '', /not its writer's/ ],
	[ 'messages', 'sim/chat.ts', '( id !== \'player\' && ! sim.villager( id ) )', '! sim.villager( id )', /may name the player/ ],
	[ 'messages', 'sim/chat.ts', 'if ( words !== undefined && Array.from( words ).length > MESSAGE_MOST )', 'if ( false )', /too long/ ],
	[ 'messages', 'sim/chat.ts', 'if ( ! reactionKind( kind ) ) return', 'if ( false ) return', /registered kind/ ],
	[ 'messages', 'sim/chat.ts', '\'placed\', \'marked\', \'unmarked\', \'built\', \'stopped\', \'died\'', '\'marked\', \'unmarked\', \'built\', \'stopped\', \'died\'', /island posts/ ],
	[ 'reach', 'sim/chat.ts', '|| ! isAware( v ) ) continue;', ') continue;', /asleep/ ],
	[ 'reach', 'sim/chat.ts', '	if ( m.reaction ) return;\n', '', /reaches nobody/ ],
	[ 'reach', 'sim/chat.ts', 'm.group === directId( who ) || m.at === \'all\' ||', 'm.group === directId( who ) ||', /everyone named/ ],
	[ 'reach', 'sim/chat.ts', 'return m.from === \'player\' && m.reaction === undefined', 'return m.reaction === undefined', /an islander's mention/ ],
	[ 'reach', 'sim/Sim.ts', 'if ( this.awake.get( v.id ) === false && aware )', 'if ( false )', /waking is told/ ],
	[ 'quiet', 'sim/chat.ts', 'chat.quiet = sim.typing ? QUIET : chat.quiet - seconds;', 'chat.quiet -= seconds;', /while the player writes/ ],
	[ 'quiet', 'sim/chat.ts', '	if ( chat.quiet > 0 ) return;\n', '', /a while after the last/ ],
	[ 'quiet', 'Session.ts', '			if ( this.sim.paused ) stepChat( this.sim, realSeconds * SECONDS_PER_GAME_DAY / secondsPerDay );\n', '', /paused page/ ],
	[ 'turns', 'sim/Sim.ts', '			if ( shared.some( ( g ) => held.has( g ) ) ) continue;\n', '', /one mind at a time/ ],
	[ 'turns', 'sim/chat.ts', 'sim.callMind( v, \'spoken-to\', tick + ( k + 1 ) / ( draws.length + 1 ) );', 'sim.callMind( v, \'spoken-to\', tick );', /order drawn/ ],
	[ 'turns', 'sim/Sim.ts', 'if ( chatsOf( this, v ).some( ( g ) => g.messages.some( ( m ) => m.n > ( seen.get( g.id ) ?? 0 ) && m.from !== \'island\' && m.reaction === undefined ) ) ) {', 'if ( false ) {', /drops what it wrote/ ],
	[ 'turns', 'sim/Sim.ts', ' && m.from !== \'island\' && m.reaction === undefined ) ) ) {', ' ) ) ) {', /drop nothing/ ],
	[ 'turns', 'sim/chat.ts', 'm.n > read && m.from !== v.id && m.reaction', 'm.n > read && m.reaction', /own record/ ],
	[ 'queue', 'sim/Sim.ts', 'later( a ) - later( b ) || ', '', /the player's first/ ],
	[ 'queue', 'sim/Sim.ts', 'later( a ) - later( b ) || a.wake.since - b.wake.since', 'later( a ) - later( b ) || b.wake.since - a.wake.since', /order they began/ ],
	[ 'queue', 'sim/Sim.ts', '			if ( this.thinking( v.id ) ) continue;\n', '			if ( this.minds( v ) ) continue;\n', /decides as ever/ ],
	[ 'queue', 'sim/Sim.ts', '				wake.thinking = [];\n				wake.since = since;\n', '				wake.thinking = [];\n', /keeps its place/ ],
	[ 'queue', 'sim/Sim.ts', '			wake.thinking = [];\n			wake.since = since;\n			wake.mindAfter', '			wake.thinking = [];\n			wake.mindAfter', /failed keeps its place/ ],
	[ 'queue', 'sim/Sim.ts', '		for ( const v of this.state.villagers ) if ( v.wake.mind.length > 0 && ! isAware( v ) ) v.wake.mind = [];\n', '', /leaves the queue/ ],
	[ 'queue', 'sim/Sim.ts', ' && isAware( v ) ).sort(', ' ).sort(', /leaves the queue|asleep/ ],
	[ 'queue', 'sim/Sim.ts', '				if ( ! isAware( v ) ) {', '				if ( false ) {', /wakes up to think/ ],
	[ 'queue', 'sim/Sim.ts', 'if ( m.event?.kind === \'died\' && ! v.knownDead.includes( m.event.who ) )', 'if ( false )', /a death read is known/ ],
	[ 'turns', 'sim/Sim.ts', '			for ( const [ g, n ] of seen ) v.chat.read[ g ] = Math.max( v.chat.read[ g ] ?? 0, n );\n', '', /has read what was there/ ],
	[ 'window', 'sim/chat.ts', 'Math.ceil( ( total - READ_MOST ) / READ_CUT ) * READ_CUT', 'total - READ_MOST', /a whole step/ ],
	[ 'window', 'sim/chat.ts', 'if ( group.messages.length > KEEP_MOST ) {', 'if ( false ) {', /keeps no more/ ],
	[ 'reading', 'brain/Reading.ts', '		const who = this.person( m.from );\n', '		const who = m.from === this.p.self.id ? \'me\' : this.person( m.from );\n', /word for word/ ],
	[ 'reading', 'brain/Reading.ts', 'this.company(), this.unreadNow(), this.island()', 'this.company(), this.island()', /not read and from whom/ ],
	[ 'reading', 'brain/Reading.ts', 'this.isFull( s ) ? \'now.personFull\' : ', '', /hands are full/ ],
	[ 'reading', 'sim/senses.ts', 'said: [ \'direct\' ],', 'said: [],', /among what happened/ ],
	[ 'reading', 'brain/Reading.ts', '\'misnamed\', \'overran\', \'said\', \'reacted\' ].includes', '\'misnamed\', \'overran\' ].includes', /never their words/ ],
	[ 'reading', 'sim/chat.ts', '	if ( names ) message.names = names;\n', '', /only grows at its end/ ],
	[ 'traces', 'sim/Sim.ts', 'm.thought = v.mind.intent;', 'm.thought = undefined;', /meant as it wrote/ ],
	[ 'traces', 'Session.ts', 'if ( sim.thinking( v.id ) ) for ( const g of', 'if ( false ) for ( const g of', /who writes/ ],
	[ 'traces', 'sim/agent.ts', 'shownOf( g ).map( ( { thought: _, ...m } ) => m )', 'shownOf( g )', /no islander reads/ ],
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

const ADULTS = [ { sex: 'male', age: 30 }, { sex: 'female', age: 30 }, { sex: 'male', age: 30 }, { sex: 'female', age: 30 } ];

/** A session of `n` grown islanders with an agent, its landings taken and forgotten. */
function game( m, n = 3, agent = new Slow(), seed = 3 ) {

	const session = new m.Session( input, null ), sim = m.newGame( input, { seed, bodies: ADULTS.slice( 0, n ) } );
	for ( const v of sim.state.villagers ) v.recent = [];
	sim.take();
	session.install( sim );
	session.setAgent( agent );
	return { session, sim, slow: agent, people: sim.state.villagers };

}

/** the player's words held, delivered at once, as a paused frame past the player's quiet does */
const deliver = ( m, sim ) => {

	m.stepChat( sim, m.QUIET );
	sim.wakeMinds();

};
/** the words of what an islander has not read, every chat's */
const unread = ( m, sim, v ) => m.chatsOf( sim, v ).flatMap( ( g ) => m.unreadOf( v, g ) ).map( ( x ) => x.words );
/** the same, as a perception holds it */
const unreadIn = ( p ) => p.chat.flatMap( ( c ) => c.shown.filter( ( x ) => x.n > c.read && x.from !== p.self.id && x.reaction === undefined ) ).map( ( x ) => x.words );
/** a body, tired, falls asleep on the ground */
const sleep = ( m, sim, v ) => ( v.needs.energy = 25 ) && assert.equal( m.act( sim, v.id, [ { tool: 'do', args: { action: 'sleep', place: 'ground' } } ] )[ 0 ].ok, true );
const reasons = ( people ) => people.map( ( v ) => v.wake.mind.join( '+' ) );
const dues = ( people ) => people.map( ( v ) => v.wake.due );
const clear = ( people ) => {

	for ( const v of people ) Object.assign( v.wake, { due: false, mind: [] } );

};

// ------------------------------------------------------------------ the parts

const parts = {

	messages( m ) {

		const { sim, people: [ v, w ] } = game( m, 2, null ), chat = sim.state.systems.chat;
		assert.deepEqual( chat.groups.map( ( g ) => [ g.id, g.members ] ), [ [ m.ISLAND, 'all' ] ], 'a new game has the chat of everyone alone' );
		assert.equal( sim.state.systems.names.island, m.CALLED.island, 'named after the island' );
		const first = m.writeAsIslander( sim, v, m.ISLAND, { words: 'hello' } );
		assert.equal( first.n, 1 );
		assert.equal( m.writeAsPlayer( sim, m.directId( w.id ), { words: 'and you' } ), null );
		assert.equal( chat.groups.length, 1, 'the player\'s words wait' );
		m.stepChat( sim, m.QUIET );
		assert.deepEqual( chat.groups.map( ( g ) => g.id ), [ m.ISLAND, m.directId( w.id ) ], 'the player\'s chat with an islander is made by its first message' );
		assert.deepEqual( chat.groups[ 1 ].messages.map( ( x ) => x.n ), [ 2 ], 'messages are numbered across every chat' );
		// refused
		const no = ( group, writing, who = v ) => typeof m.writeAsIslander( sim, who, group, writing ) === 'string';
		assert.ok( no( m.directId( w.id ), { words: 'hi' } ), 'a chat not its writer\'s is refused' );
		assert.ok( no( m.ISLAND, { words: 'hi', at: [ v.id ] } ) && no( m.ISLAND, { words: 'hi', at: [ 'v99' ] } ), 'naming itself, or someone not there, is refused' );
		assert.ok( no( m.ISLAND, {} ) && no( m.ISLAND, { words: '  ' } ), 'no words and nobody named is refused' );
		assert.ok( ! no( m.ISLAND, { words: 'hi', at: [ 'player' ] } ) && typeof m.writeAsPlayer( sim, m.ISLAND, { words: 'hi', at: [ 'player' ] } ) === 'string', 'an islander may name the player, the player not themself' );
		assert.ok( no( m.ISLAND, { words: '字'.repeat( m.MESSAGE_MOST + 1 ) } ), 'too long is refused' );
		assert.ok( ! no( m.ISLAND, { words: '字'.repeat( m.MESSAGE_MOST ) } ), 'as long as it may be is not' );
		assert.ok( no( m.ISLAND, { words: 'look', with: 'nothing' } ), 'carrying nothing there is is refused' );
		assert.ok( no( 'nowhere', { words: 'hi' } ), 'a chat there is not is refused' );
		// what it carries
		const chest = placeFirst( sim ), at = m.writeAsIslander( sim, v, m.ISLAND, { words: 'here', with: chest.id } ), person = m.writeAsIslander( sim, v, m.ISLAND, { words: 'him', with: w.id } );
		assert.deepEqual( [ at.with, person.with, m.writeAsIslander( sim, v, m.ISLAND, { words: 'this', with: 'coconut' } ).with ], [ { kind: 'place', id: chest.id }, { kind: 'person', id: w.id }, { kind: 'item', id: 'coconut' } ] );
		assert.deepEqual( [ m.whereIs( sim, at.with ), m.whereIs( sim, person.with ) ], [ { x: chest.x, z: chest.z }, { ...w.pos } ], 'what a message carries is found where it is' );
		// reactions
		assert.equal( typeof m.react( sim, w, first.n, 'like' ), 'object' );
		assert.equal( typeof m.react( sim, w, first.n, 'dance' ), 'string', 'a reaction is of a registered kind' );
		assert.equal( typeof m.react( sim, v, 2, 'like' ), 'string', 'on a message of a chat its writer is in' );
		// what the island posts
		const before = chat.count;
		sim.emit( { kind: 'need', tick: 0, who: v.id, need: 'satiety' } );
		sim.emit( { kind: 'placed', tick: 0, building: chest.id, of: 'chest' } );
		const posted = chat.groups[ 0 ].messages.slice( before - chat.count );
		assert.deepEqual( posted.map( ( x ) => [ x.from, x.event?.kind ] ), [ [ 'island', 'placed' ] ], 'the island posts what everyone is to know, and only that' );
		const loaded = m.loadGame( sim.save(), input );
		assert.deepEqual( loaded.state.systems.chat, chat, 'all of it saved' );
		return `${ chat.count } messages in ${ chat.groups.length } chats, the refusals refused`;

	},

	async reach( m ) {

		const { session, sim, slow, people } = game( m, 4 ), [ v, w, far, asleep ] = people, wakers = people.slice( 0, 4 );
		sim.step( 1 );
		await slow.rest();
		sleep( m, sim, asleep );
		sim.step( 1 );
		await slow.rest( [ asleep.id ] );
		clear( wakers );
		// another's words naming nobody
		m.writeAsIslander( sim, w, m.ISLAND, { words: 'hey' } );
		assert.deepEqual( dues( wakers ), [ true, false, true, false ], 'a message naming nobody has those awake in its chat decide, not its writer nor someone asleep' );
		assert.deepEqual( reasons( wakers ), [ '', '', '', '' ], 'and no mind thinks for it' );
		clear( wakers );
		m.writeAsIslander( sim, w, m.ISLAND, { words: 'you there', at: [ v.id ] } );
		assert.deepEqual( [ reasons( wakers ), dues( wakers ) ], [ [ '', '', '', '' ], [ true, false, true, false ] ], 'an islander\'s mention has the body decide, and no mind think' );
		// the player's words
		const told = ( group, writing ) => {

			clear( wakers );
			assert.equal( m.writeAsPlayer( sim, group, writing ), null );
			m.stepChat( sim, m.QUIET );
			return [ reasons( wakers ), dues( wakers ) ];

		};
		assert.deepEqual( told( m.ISLAND, { words: 'all of you' } ), [ [ '', '', '', '' ], [ true, true, true, false ] ], 'the player\'s words naming nobody: those awake decide' );
		assert.deepEqual( told( m.ISLAND, { words: 'you', at: [ v.id ] } )[ 0 ], [ 'spoken-to', '', '', '' ], 'naming one: that mind thinks' );
		assert.deepEqual( told( m.ISLAND, { words: 'everyone', at: 'all' } )[ 0 ], [ 'spoken-to', 'spoken-to', 'spoken-to', '' ], 'naming everyone: every mind awake, everyone named' );
		assert.deepEqual( told( m.ISLAND, { at: [ far.id ] } )[ 0 ], [ '', '', 'spoken-to', '' ], 'a nudge: that mind' );
		assert.deepEqual( told( m.directId( w.id ), { words: 'just you' } ), [ [ '', 'spoken-to', '', '' ], [ false, false, false, false ] ], 'their own chat: that mind, and nobody else knows' );
		// a reaction reaches nobody
		clear( wakers );
		m.react( sim, v, 1, 'like' );
		assert.deepEqual( dues( wakers ), [ false, false, false, false ], 'a reaction reaches nobody' );
		// asleep: nothing, then read on waking
		assert.equal( unread( m, sim, asleep ).length >= 3, true, 'someone asleep knows of nothing, and what came waits unread' );
		assert.deepEqual( [ session.hears( v.id ), session.hears( asleep.id ), session.chatStatus().asleep ], [ true, false, [ asleep.id ] ], 'and the game can say who is asleep' );
		sim.take();
		m.act( sim, asleep.id, [ { tool: 'wait', args: { seconds: 60 } } ] );
		sim.step( 1 );
		assert.deepEqual( sim.take().filter( ( e ) => e.kind === 'woke' ).map( ( e ) => e.who ), [ asleep.id ], 'waking is told' );
		// without a mind the body decides
		const { sim: plain, people: [ a ] } = game( m, 2, { choose: () => new Promise( () => {} ) } );
		assert.equal( m.writeAsPlayer( plain, m.directId( a.id ), { words: 'hi' } ), null );
		m.stepChat( plain, m.QUIET );
		assert.deepEqual( [ a.wake.mind, a.wake.due ], [ [], true ], 'the player\'s words to one without a mind have its body decide' );
		return 'to those awake in the chat; the player\'s words to someone to that mind; reactions to nobody; read on waking';

	},

	async quiet( m ) {

		const { session, sim, slow, people: [ v ] } = game( m, 2 );
		sim.step( 1 );
		await slow.rest();
		for ( const words of [ 'one', 'two', 'three', 'four', 'five' ] ) {

			assert.equal( session.speak( words, [ v.id ] ), null );
			sim.step( 20 );

		}
		sim.step( m.QUIET - 21 );
		assert.deepEqual( slow.take( 'mind' ), [], 'the words wait until a while after the last' );
		sim.step( 1 );
		const thoughts = slow.take( 'mind' );
		assert.equal( thoughts.length, 1, 'five words in a row are one thought' );
		assert.deepEqual( unreadIn( thoughts[ 0 ].p ), [ 'one', 'two', 'three', 'four', 'five' ], 'which reads them all' );
		thoughts[ 0 ].answer( [] );
		await settle();
		// while the player writes
		session.speak( 'six', [ v.id ] );
		session.typing( true );
		sim.step( 3 * m.QUIET );
		assert.deepEqual( slow.take( 'mind' ), [], 'the words wait while the player writes' );
		session.typing( false );
		sim.step( m.QUIET );
		assert.equal( slow.take( 'mind' ).length, 1, 'and come once the player is quiet' );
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
		return `the player\'s words come ${ m.QUIET } game seconds after the last, five as one thought`;

	},

	async turns( m ) {

		const { sim, slow, people } = game( m, 3 ), [ v, w, u ] = people;
		sim.step( 1 );
		await slow.rest();
		// everyone named: one at a time, each reading the one before
		assert.equal( m.writeAsPlayer( sim, m.ISLAND, { words: 'who is there', at: 'all' } ), null );
		deliver( m, sim );
		const order = [];
		for ( let turn = 0; turn < 3; turn ++ ) {

			const asked = slow.take( 'mind' );
			assert.equal( asked.length, 1, `one mind at a time writes (${ asked.map( ( q ) => q.who ) })` );
			const [ q ] = asked;
			for ( const before of order ) assert.ok( q.p.chat[ 0 ].shown.some( ( x ) => x.from === before && x.words === `here ${ before }` ), 'each reads what the one before wrote' );
			order.push( q.who );
			q.answer( [ { tool: 'send', args: { chat: m.ISLAND, words: `here ${ q.who }` } } ] );
			await settle();
			const me = sim.villager( q.who ), mine = m.perceive( sim, me );
			assert.equal( me.chat.read[ m.ISLAND ], q.p.chat[ 0 ].shown.at( - 1 ).n, 'and has read what was there when it began' );
			assert.ok( mine.chat[ 0 ].shown.some( ( x ) => x.from === me.id && x.words === `here ${ me.id }` ) && ! unread( m, sim, me ).includes( `here ${ me.id }` ), 'its own message in its own record at once, not unread' );
			sim.step( 1 );
			await slow.rest();

		}
		assert.deepEqual( [ ...order ].sort(), [ v.id, w.id, u.id ].sort() );
		// the order is drawn from the game's seed
		const again = game( m, 3 );
		again.sim.step( 1 );
		await again.slow.rest();
		m.writeAsPlayer( again.sim, m.ISLAND, { words: 'who is there', at: 'all' } );
		deliver( m, again.sim );
		assert.equal( again.slow.take( 'mind' )[ 0 ].who, order[ 0 ], 'the same game draws the same order' );
		const orders = new Set();
		for ( const seed of [ 1, 2, 4, 5, 6, 7 ] ) {

			const g = game( m, 3, new Slow(), seed );
			g.sim.step( 1 );
			await g.slow.rest();
			m.writeAsPlayer( g.sim, m.ISLAND, { words: 'who', at: 'all' } );
			deliver( m, g.sim );
			orders.add( g.sim.waiting().map( ( x ) => x.id ).join() );

		}
		assert.ok( orders.size > 1, `an order drawn: games differ (${ [ ...orders ] })` );
		// a message while it writes: what it wrote is dropped, and it reads again
		const c = game( m, 2 ), [ r, s ] = c.people;
		c.sim.step( 1 );
		await c.slow.rest();
		m.writeAsPlayer( c.sim, m.directId( r.id ), { words: 'come' } );
		deliver( m, c.sim );
		const [ writing ] = c.slow.take( 'mind' );
		m.writeAsIslander( c.sim, s, m.ISLAND, { words: 'meanwhile' } );
		c.sim.take();
		writing.answer( [ { tool: 'send', args: { chat: m.directId( r.id ), words: 'coming' } } ] );
		await settle();
		const events = c.sim.take();
		assert.deepEqual( [ events.filter( ( e ) => e.kind === 'voided' ).map( ( e ) => e.who ), events.filter( ( e ) => e.kind === 'said' ).length ], [ [ r.id ], 0 ], 'a message that came while it wrote drops what it wrote, which is told' );
		assert.deepEqual( unread( m, c.sim, r ).sort(), [ 'come', 'meanwhile' ], 'nothing read' );
		c.sim.step( 1 );
		const [ reread ] = c.slow.take( 'mind' );
		assert.deepEqual( [ reread?.why, unreadIn( reread.p ).sort() ], [ [ 'spoken-to' ], [ 'come', 'meanwhile' ] ], 'and it reads again, for the same reasons' );
		reread.fail( new Error( 'no connection' ) );
		await settle();
		assert.deepEqual( unread( m, c.sim, r ).sort(), [ 'come', 'meanwhile' ], 'an answer that failed leaves the chats unread' );
		// what the island posts, and a reaction, while it writes: nothing dropped
		const d = game( m, 2 ), [ e, f ] = d.people;
		d.sim.step( 1 );
		await d.slow.rest();
		const earlier = m.writeAsIslander( d.sim, f, m.ISLAND, { words: 'before' } );
		m.writeAsPlayer( d.sim, m.directId( e.id ), { words: 'come' } );
		deliver( m, d.sim );
		const [ busy ] = d.slow.take( 'mind' );
		d.sim.emit( { kind: 'placed', tick: d.sim.state.systems.clock.tick, building: placeFirst( d.sim ).id, of: 'chest' } );
		m.react( d.sim, f, earlier.n, 'like' );
		d.sim.take();
		busy.answer( [ { tool: 'send', args: { chat: m.directId( e.id ), words: 'coming' } } ] );
		await settle();
		const kept = d.sim.take();
		assert.deepEqual( [ kept.filter( ( x ) => x.kind === 'voided' ).length, kept.filter( ( x ) => x.kind === 'said' ).length ], [ 0, 1 ], 'what the island posts and a reaction drop nothing' );
		return `three named minds in turn (${ order.join( ', ' ) }), each reading the one before; a thought overtaken read again`;

	},

	async queue( m ) {

		// the player's first, then in the order they began to wait
		const a = game( m, 4 ), [ x, y, z, u ] = a.people;
		a.sim.step( 1 );
		await a.slow.rest();
		m.writeAsPlayer( a.sim, m.directId( u.id ), { words: 'you think' } );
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
		m.writeAsPlayer( a.sim, m.directId( z.id ), { words: 'and you' } );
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
		m.writeAsPlayer( b.sim, m.ISLAND, { words: 'everyone', at: 'all' } );
		m.stepChat( b.sim, m.QUIET );
		b.sim.take();
		thinking.answer( [] );
		await settle();
		assert.deepEqual( [ b.sim.take().some( ( e ) => e.kind === 'voided' && e.who === p.id ), b.sim.waiting().map( ( v ) => v.id ), p.wake.since ], [ true, [ p.id, q.id, r.id ], began ], 'one whose turn was dropped keeps its place' );
		b.sim.step( 1 );
		const [ again ] = b.slow.take( 'mind' );
		assert.equal( again?.who, p.id );
		m.writeAsPlayer( b.sim, m.directId( p.id ), { words: 'still there?' } );
		m.stepChat( b.sim, m.QUIET );
		again.fail( new Error( 'no connection' ) );
		await settle();
		assert.equal( p.wake.since, began, 'one whose turn failed keeps its place' );
		// asleep: out of the queue, its chats unread; a body asked asleep that chooses to think wakes
		const c = game( m, 3 ), [ s1, s2, s3 ] = c.people;
		c.sim.step( 1 );
		await c.slow.rest();
		m.writeAsPlayer( c.sim, m.directId( s2.id ), { words: 'you first' } );
		deliver( m, c.sim );
		const [ holding ] = c.slow.take( 'mind' );
		await choose( c, s1, { id: 'repose', mind: 'think' } );
		assert.ok( c.sim.waiting().includes( s1 ), 'it waits' );
		m.writeAsIslander( c.sim, s3, m.ISLAND, { words: 'for later' } );
		const readBefore = s1.chat.read[ m.ISLAND ] ?? 0;
		sleep( m, c.sim, s1 );
		assert.ok( ! c.sim.waiting().includes( s1 ), 'asleep, it waits no more' );
		c.sim.step( 1 );
		holding.answer( [] );
		await settle();
		c.sim.step( 1 );
		await c.slow.rest( [ s1.id ] );
		assert.deepEqual( [ s1.wake.mind, c.slow.take( 'mind' ).some( ( q ) => q.who === s1.id ), s1.chat.read[ m.ISLAND ] ?? 0, unread( m, c.sim, s1 ).includes( 'for later' ) ], [ [], false, readBefore, true ], 'one who falls asleep waiting leaves the queue, its chats unread' );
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
		// a death the island posted is known once read
		const d = game( m, 3 ), [ k, gone ] = d.people;
		d.sim.step( 1 );
		await d.slow.rest();
		d.sim.emit( { kind: 'died', tick: d.sim.state.systems.clock.tick, who: gone.id, age: 30, cause: 'old-age', at: { ...gone.pos } } );
		k.knownDead = [];
		m.writeAsPlayer( d.sim, m.directId( k.id ), { words: 'any news?' } );
		deliver( m, d.sim );
		const [ reads ] = d.slow.take( 'mind' );
		assert.ok( k.knownDead.includes( gone.id ) && reads?.p.dead.includes( gone.id ), 'a death read is known' );
		return `the player\'s first, then first come first served (${ turns.join( ', ' ) }); a place kept; asleep out of the queue`;

	},

	window( m ) {

		const { sim, people: [ v, w ] } = game( m, 2, null ), [ island ] = sim.state.systems.chat.groups, firsts = [];
		for ( let n = 1; n <= 3 * m.READ_MOST; n ++ ) {

			m.writeAsIslander( sim, n % 2 ? v : w, m.ISLAND, { words: `w${ n }` } );
			const shown = m.shownOf( island );
			firsts.push( shown[ 0 ].n );
			assert.ok( shown.length <= m.READ_MOST && shown.at( - 1 ).n === n, 'a chat read is its last messages' );
			assert.ok( island.messages.length <= 2 * m.READ_MOST, `a chat keeps no more than twice that (${ island.messages.length })` );

		}
		const moves = firsts.filter( ( f, i ) => i > 0 && f !== firsts[ i - 1 ] ).length;
		assert.ok( firsts.every( ( f ) => ( f - 1 ) % m.READ_CUT === 0 ), `from a point that moves a whole step at a time (${ [ ...new Set( firsts ) ] })` );
		return `${ 3 * m.READ_MOST } messages read ${ m.READ_MOST } at most, the first moving ${ moves } times; ${ island.messages.length } kept`;

	},

	async reading( m ) {

		const { session, sim, slow, people: [ v, w, u ] } = game( m, 3 );
		sim.step( 1 );
		await slow.rest();
		m.writeAsIslander( sim, v, m.ISLAND, { words: 'morning', with: 'coconut' } );
		m.writeAsIslander( sim, w, m.ISLAND, { words: 'hello', at: [ v.id ] } );
		const box = placeFirst( sim );
		sim.emit( { kind: 'placed', tick: sim.state.systems.clock.tick, building: box.id, of: 'chest' } );
		session.speak( 'only you', [ v.id ] );
		m.stepChat( sim, m.QUIET );
		const read = ( who, why = [ 'think' ] ) => m.wordsReading.write( m.perceive( sim, who ), why );
		const [ a, b ] = [ read( v ), read( u ) ];
		assert.deepEqual( a.shared, b.shared, 'the chat of everyone reads word for word the same to every islander' );
		assert.ok( a.shared.some( ( line ) => line.includes( v.name ) && line.includes( 'morning' ) ) && a.shared.some( ( line ) => line.includes( w.name ) && line.includes( 'hello' ) ), 'each message by its writer\'s name' );
		assert.ok( a.shared.length === 5, `a block each, after the title (${ a.shared.length })` );
		const happened = ( r ) => [ ...r.kept, r.prompt ].join( '\n' );
		assert.ok( happened( a ).includes( 'only you' ) && ! happened( b ).includes( 'only you' ) && ! a.shared.join().includes( 'only you' ), 'the chat with the player is among what happened, its own islander\'s alone' );
		const spoken = read( v, [ 'spoken-to' ] );
		assert.ok( /#\d/.test( spoken.prompt.split( '\n' ).filter( ( line ) => line.includes( sim.state.systems.names.island ) ).join() ), 'the brain reads how far it has read' );
		assert.ok( spoken.prompt.includes( sim.state.systems.names.player ), 'and why it thinks' );
		const seen = m.perceive( sim, u ), island = sim.state.systems.names.island;
		const line = Object.values( m.wordsReading.decide( seen ).request.state ).join( '\n' ).split( '\n' ).find( ( l ) => l.includes( island ) ) ?? '';
		assert.ok( line.includes( v.name ) && line.includes( w.name ) && line.includes( String( unreadIn( seen ).length ) ), `the body reads how many it has not read and from whom (${ line })` );
		const bodyReads = Object.values( m.wordsReading.decide( m.perceive( sim, v ) ).request.state ).join( '\n' );
		assert.ok( ! [ 'morning', 'hello', 'only you' ].some( ( words ) => bodyReads.includes( words ) ), 'the body reads how many, never their words' );
		// someone beside whose hands are full
		Object.assign( w, { pos: { ...u.pos }, prev: { ...u.pos } } );
		w.bag = { stone: Math.ceil( sim.loadLimit( w ) / m.weightOfKind( 'stone' ) ) };
		const full = Object.values( m.wordsReading.decide( m.perceive( sim, u ) ).request.state ).join( '\n' );
		w.bag = {};
		const empty = Object.values( m.wordsReading.decide( m.perceive( sim, u ) ).request.state ).join( '\n' );
		assert.ok( full !== empty, 'someone beside whose hands are full is told so' );
		// a place a message carries, then another of its kind: what was read reads the same
		m.writeAsIslander( sim, w, m.ISLAND, { words: 'put it here', with: box.id } );
		const before = read( u ).shared;
		placeFirst( sim, 'chest', ( x, z ) => - Math.hypot( x, z ) );
		const after = read( u ).shared;
		assert.deepEqual( after.slice( 0, before.length ), before, 'the chat of everyone only grows at its end, a place a message carries named as it was then' );
		return `${ a.shared.length } blocks of the chat of everyone alike for all, the chat with the player among what happened`;

	},

	async traces( m ) {

		const { session, sim, slow, people: [ v, w ] } = game( m, 2 );
		sim.step( 1 );
		await slow.rest();
		session.speak( 'what now', [ v.id ] );
		deliver( m, sim );
		const status = session.chatStatus();
		assert.equal( status.writing[ m.directId( v.id ) ], v.id, 'who writes, in each chat' );
		assert.equal( status.writing[ m.ISLAND ], v.id );
		const [ q ] = slow.take( 'mind' );
		q.answer( [ { tool: 'intend', args: { text: 'the shore first' } }, { tool: 'send', args: { chat: m.directId( v.id ), words: 'on my way' } } ] );
		await settle();
		const mine = sim.state.systems.chat.groups.find( ( g ) => g.id === m.directId( v.id ) ).messages.at( - 1 );
		assert.deepEqual( [ mine.words, mine.thought ], [ 'on my way', 'the shore first' ], 'what a mind meant as it wrote goes with its message' );
		assert.deepEqual( sim.take().filter( ( e ) => e.kind === 'planned' ).map( ( e ) => e.text ), [ 'the shore first' ], 'the intent\'s words when it changes' );
		assert.deepEqual( m.readBy( sim, sim.state.systems.chat.groups.find( ( g ) => g.id === m.directId( v.id ) ).messages[ 0 ] ), [ v.id ], 'who has read each message' );
		assert.deepEqual( m.readBy( sim, mine ), [], 'the writer is not among them' );
		const posted = m.writeAsIslander( sim, w, m.ISLAND, { words: 'and me' } );
		assert.equal( posted.thought, undefined, 'a message written outside a thought means nothing more' );
		assert.equal( m.perceive( sim, v ).chat.find( ( c ) => c.id === m.directId( v.id ) ).shown.at( - 1 ).thought, undefined, 'and no islander reads what was meant' );
		return 'who writes and has read, and what was meant, there for the interface';

	},

};

// ------------------------------------------------------------------ the run

await checkParts( {
	tool: 'verify-chat', faults: FAULTS, parts,
	files: [ 'sim/Sim.ts', 'sim/agent.ts', 'sim/chat.ts', 'sim/senses.ts', 'sim/items.ts', 'sim/types.ts', 'Session.ts', 'brain/Reading.ts' ],
} );
