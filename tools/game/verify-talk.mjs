// Checks talks: who is in one, whose line is said, how it ends, and what each reads in it.
//
// It plays the simulation headless in node and asserts what packages/game/sim/talk.ts promises, and
// what brain/Brain.ts, brain/Reading.ts and brain/Models.ts make of a talk. The agent it plays with
// is its own, one that answers when the check says, in the order the check says. What an islander
// says in a talk, and whether, is nobody's rule and is not looked at. Run it after a change to any of
// them, to chat.ts or to Sim.ts `wakeMinds`; it is part of `npm run check`. Words said by islanders
// whose agent takes part in no talk: verify-chat.mjs.
//
// Usage:
//   node tools/game/verify-talk.mjs [--only part]
//
// Options:
//   --only PART   only the part named (a name below) and its planted faults
//
// The parts, each a set of promises:
// - opening: an islander's words open a talk with everyone who hears them; words nobody hears, and a
//   nudge, open none; the player's open one with each group of those named who hear each other;
//   someone who hears a later line comes into it, and one who speaks where there is one joins it.
// - beat: everyone in it is asked at once, of one state, and nothing is acted on before every answer
//   is there, in whatever order they come; one line is said, by whom the last was said to, else by
//   another, else by who spoke last, and one drawn from the game's seed among several; the others'
//   are nobody's to remember, and each line said is kept once by each who heard it and once by who
//   said it; words that can be said to nobody give the next their turn.
// - ending: it ends when nobody says a line, when fewer than two are left, and at LINES_MOST lines;
//   one who goes may say a line first, those left know who went, and one who was not heard stays;
//   whoever is out of it, however, thinks by itself, then its body decides; what one who answered in
//   it says in that thought is not said, and the brain has no tool for it; one who went is not
//   brought back by what it overhears.
// - body: in a talk no body is asked, an answer it gave before is dropped, no walk goes on and no
//   next step begins, until it is over; what comes over the body is among what the mind reads next.
// - waking: a new game's islanders, lying on the beach where they woke, talk as they lie, whether one
//   of them speaks at once or the player does, before the clock starts too; the talk over, each mind
//   thinks, and each body is asked and gets up for what it chooses.
// - meanwhile: words said while a beat is answered make its answers void, and everyone is asked again
//   with them; a beat waits for one who thinks by itself; one whose answer failed said nothing, and its
//   mind waits a while once the talk is over; paused, only a talk the player spoke in goes on; a saved
//   game has no talk, and everyone who was in one thinks; an agent that takes another's place knows of
//   none.
// - page: in both languages the brain reads the page it reads to think, with the talk from its first
//   line as what has just happened, its own first words among it; from then on the page only grows,
//   a line for each thing that happened, a stranger told of as before; it has three tools, whose
//   words are the catalogue's; which lines it knows a thing from stays its own; for the vendor that
//   has to be told, the page's end is marked to be kept, and where it ended before, with four marks
//   at most.
//
// Planted faults: each promise is shown to fail (planted-faults.mjs, as verify-agent.mjs).
//
// Output: on stdout a line per part with what it measured, a line for the planted faults, then
// `verify-talk: all checks passed` with the count of assertions. A failed assertion prints node's
// assertion error on stderr.
//
// GPU lock and browser: neither. Cost: some seconds, CPU only (Node 22.18+ strips the imported
// TypeScript).
//
// Exit codes: 0 every assertion holds; 1 one failed or an error; 2 a bad option.
import '../kit/help.mjs';
import '../kit/qos.mjs';
import { assert } from '../kit/assert-count.mjs';
import { cellNear, input } from './game-fixture.mjs';
import { checkParts } from './planted-faults.mjs';

const TALK = 'sim/talk.ts';
/** The faults: the part each must fail, the file (under packages/game/), the text changed, what
 * stands in its place and the message it fails with. */
const FAULTS = [
	[ 'opening', 'sim/chat.ts', '	if ( missed.length > 0 ) e.missed = missed;\n	sim.emit( e );\n	sim.talks.said( e );\n', '	if ( missed.length > 0 ) e.missed = missed;\n	sim.emit( e );\n', /open a talk/ ],
	[ 'opening', TALK, 'if ( heard.length === 0 && ! this.has( e.who ) ) return;', '', /nobody hears/ ],
	[ 'opening', TALK, ' || e.words === undefined ) return;', ' ) return;', /a nudge/ ],
	[ 'opening', TALK, 'group.every( ( o ) => distance( o.pos, v.pos ) <= EARSHOT )', 'true', /each group/ ],
	[ 'opening', TALK, 'for ( const v of heard ) if ( ! talk.went.has( v.id ) ) this.join( talk, v, e );', 'for ( const v of heard ) if ( talk.lines === 0 ) this.join( talk, v, e );', /comes into it/ ],
	[ 'opening', TALK, '( to ? this.of( to.id )! : this.open() )', 'this.open()', /joins the talk/ ],
	[ 'beat', TALK, '				beat.answers.set( v.id, {', '				if ( line ) act( sim, v.id, [ line ], \'mind\' );\n				beat.answers.set( v.id, {', /before every answer is there/ ],
	[ 'beat', TALK, 'others.filter( ( id ) => last.to.includes( id ) )', '[]', /whom the last was said to/ ],
	[ 'beat', TALK, 'others = wants.filter( ( id ) => id !== last.who )', 'others = wants', /who spoke last goes on only/ ],
	[ 'beat', TALK, ', ...wants.filter( ( id ) => id === last.who ) ];', ' ];', /who spoke last goes on where/ ],
	[ 'beat', TALK, '.sort( ( a, b ) => a.at - b.at )', '', /one drawn/ ],
	[ 'beat', TALK, '				speaker = id;\n				break;\n', '				speaker = id;\n', /one line is said/ ],
	[ 'ending', TALK, 'else if ( speaker === undefined ) this.end( talk, \'quiet\' );', '', /nobody says a line/ ],
	[ 'ending', TALK, 'talk.lines >= LINES_MOST', 'false', /the most lines/ ],
	[ 'ending', TALK, 'talk.members.size + ( talk.player ? 1 : 0 ) < 2', 'false', /fewer than two/ ],
	[ 'ending', TALK, 'talk.members.size + ( talk.player ? 1 : 0 ) < 2', 'talk.members.size < 2', /with the player/ ],
	[ 'ending', TALK, '( id === speaker || unsaid.has( id ) || ! wants.includes( id ) )', 'true', /was not heard stays/ ],
	[ 'ending', TALK, 'who: id, heard: stay }', 'who: id, heard: [] }', /know who went/ ],
	[ 'ending', TALK, '			talk.went.add( id );\n', '', /not brought back/ ],
	[ 'ending', 'sim/Sim.ts', 'isTalkedOut( why ) ?', 'false ?', /says no more once it is over/ ],
	[ 'ending', TALK, 'if ( talk.members.get( id )!.answered ) this.sim.villager( id )!.wake.mind = [ \'talked\' ];', '', /told that a talk is over/ ],
	[ 'page', 'brain/Reading.ts', 'if ( talked ) delete request.tools.speak;', '', /no tool to speak/ ],
	[ 'meanwhile', TALK, 'if ( v.wake.mind.length === 0 ) this.sim.callMind( v, \'think\' );', '', /everyone who was in one thinks/ ],
	[ 'body', 'sim/Sim.ts', 'if ( this.thinking( v.id ) || this.talks.has( v.id ) ) continue;', 'if ( this.thinking( v.id ) ) continue;', /no body is asked/ ],
	[ 'body', 'sim/Sim.ts', 'if ( this.thinking( id ) || this.talks.has( id ) ) return null;', 'if ( this.thinking( id ) ) return null;', /gave before is dropped/ ],
	[ 'body', 'sim/Sim.ts', 'if ( ! path || this.talks.has( v.id ) ) return;', 'if ( ! path ) return;', /no walk goes on/ ],
	[ 'body', 'sim/activities.ts', '	if ( held ) return;\n', '', /no next step begins/ ],
	[ 'waking', 'sim/actions.ts', 'body.lying = false;', '', /gets up/ ],
	[ 'waking', 'sim/chat.ts', '	if ( missed.length > 0 ) e.missed = missed;\n', '	if ( missed.length > 0 ) e.missed = missed;\n	for ( const v of sim.state.villagers ) v.lying = false;\n', /talk as they lie/ ],
	[ 'meanwhile', TALK, 'if ( talk.beat ) talk.beat.void = true;', '', /void/ ],
	[ 'meanwhile', TALK, 'some( ( id ) => sim.thinking( id ) )', 'some( () => false )', /waits for one who thinks/ ],
	[ 'meanwhile', 'sim/Sim.ts', '			answered( null );\n', '', /said nothing/ ],
	[ 'meanwhile', 'sim/Sim.ts', '			this.backOff( v.wake );\n', '', /waits a while/ ],
	[ 'meanwhile', TALK, '( sim.paused && ! talk.player )', 'false', /paused/ ],
	[ 'meanwhile', TALK, 'this.talks = this.talks.filter( ( talk ) => talk.agent === sim.agent );', '', /another's place/ ],
	[ 'page', 'brain/Remembering.ts', '...last.own.filter( ( i ) => i >= from ), ...last.rest', '...last.rest', /its own first words/ ],
	[ 'page', 'brain/Brain.ts', 'first ? undefined : this.talks.get( who )', 'undefined', /only grows/ ],
	[ 'page', TALK, 'member.read = v.recent.at( - 1 );', 'member.read ??= v.recent.at( - 1 );', /a line for each/ ],
	[ 'page', 'brain/Reading.ts', 'new Telling( p, before?.met )', 'new Telling( p )', /told of as before/ ],
	[ 'page', 'brain/Reading.ts', 'if ( inTalk ) return { speak,', 'if ( inTalk ) return { plan: tool( \'\', {} ), speak,', /three tools/ ],
	[ 'page', 'brain/Models.ts', '...i >= parts.length - 2 && KEPT', '...i > parts.length - 2 && KEPT', /marked to be kept/ ],
	[ 'page', 'brain/Models.ts', '...again ? [] : settled.map( ( blocks ) => blocks - 1 )', '...settled.map( ( blocks ) => blocks - 1 )', /among the four marks/ ],
];

// ------------------------------------------------------------------ the agent and steps

const settle = () => new Promise( ( resolve ) => setImmediate( resolve ) );

/** An agent whose every answer waits until the check gives it: the questions put, in order. */
class Slow {

	asked = [];
	choose( p, who ) { return this.put( 'choice', p, who ); }
	think( p, who, why ) { return this.put( 'mind', p, who, undefined, why ); }
	talk( p, who, inTalk ) { return this.put( 'talk', p, who, inTalk ); }
	put( line, p, who, inTalk, why ) {

		return new Promise( ( resolve, reject ) => this.asked.push( { line, p, who, inTalk, why, answer: resolve, fail: reject } ) );

	}
	take( line ) {

		const found = this.asked.filter( ( q ) => q.line === line );
		this.asked = this.asked.filter( ( q ) => q.line !== line );
		return found;

	}

}

const ADULTS = [ { sex: 'male', age: 30 }, { sex: 'female', age: 30 }, { sex: 'male', age: 30 }, { sex: 'female', age: 30 } ];
const standAt = ( sim, v, p, d ) => Object.assign( v, { pos: { ...cellNear( sim, p, d ) }, prev: { ...cellNear( sim, p, d ) }, path: null } );
const speak = ( words, ...to ) => ( { tool: 'speak', args: { to: to[ 0 ] === 'all' ? 'all' : to, words } } );
const go = { tool: 'go' }, silent = { tool: 'silent' };

/** A session of `n` islanders who rest, within a few metres of the first, but those of `far` (their
 * places in the roll), 60 m off from it and near each other. */
async function game( m, n = 3, { seed = 3, far = [], language } = {} ) {

	const slow = new Slow(), session = new m.Session( input, null ), sim = m.newGame( input, { seed, bodies: ADULTS.slice( 0, n ), language } ), people = sim.state.villagers;
	for ( const [ k, v ] of people.slice( 1 ).entries() ) if ( ! far.includes( k + 1 ) ) standAt( sim, v, people[ 0 ].pos, 2 + k );
	for ( const [ k, i ] of far.entries() ) standAt( sim, people[ i ], k === 0 ? people[ 0 ].pos : people[ far[ 0 ] ].pos, k === 0 ? 60 : 2 );
	for ( const v of people ) v.recent = [];
	sim.take();
	session.install( sim );
	session.setAgent( slow );
	sim.step( 1 );
	for ( const q of slow.take( 'choice' ) ) q.answer( { id: 'repose' } );
	await settle();
	sim.take();
	const g = { session, sim, slow, people,
		/** the next beat's questions, those of the bodies and of minds that think by themselves left */
		beat: () => {

			sim.step( 1 );
			return slow.take( 'talk' );

		},
		/** a beat, answered by islander (none: silent), in the order given, and what came of it */
		play: async ( answers, order = ( list ) => list ) => {

			const asked = g.beat();
			for ( const q of order( [ ...asked ] ) ) q.answer( answers[ q.who ] ?? [ silent ] );
			await settle();
			return { asked: asked.map( ( q ) => q.who ), events: sim.take() };

		},
		player: ( words, to ) => {

			assert.equal( words === undefined ? session.nudge( to ) : session.speak( words, to ), null );
			m.stepChat( sim, m.QUIET );

		},
	};
	return g;

}

const says = ( events ) => events.filter( ( e ) => e.kind === 'said' ).map( ( e ) => e.words );
const ended = ( events ) => events.filter( ( e ) => e.kind === 'parted' ).map( ( e ) => e.how );
const kept = ( v, words ) => v.recent.filter( ( r ) => r.event.kind === 'said' && r.event.words === words ).length;
const ids = ( list ) => list.map( ( v ) => v.id );

// ------------------------------------------------------------------ the parts

const parts = {

	async opening( m ) {

		const { sim, beat, people: [ a, b, c, d ] } = await game( m, 4, { far: [ 3 ] } );
		m.sayAsIslander( sim, d, 'anyone', 'all' );
		assert.ok( ! sim.talks.has( d.id ), 'words nobody hears but the player open no talk' );
		m.sayAsIslander( sim, a, 'morning', [ b.id ] );
		assert.deepEqual( ids( sim.state.villagers.filter( ( v ) => sim.talks.has( v.id ) ) ), ids( [ a, b, c ] ), 'an islander\'s words open a talk with everyone who hears them, those who overhear too' );
		assert.deepEqual( beat().map( ( q ) => q.who ), ids( [ a, b, c ] ), 'and all of them are asked' );
		// someone who comes near hears the next line
		const g = await game( m, 3, { far: [ 2 ] } ), [ x, y, z ] = g.people;
		m.sayAsIslander( g.sim, x, 'one', [ y.id ] );
		standAt( g.sim, z, x.pos, 3 );
		await g.play( { [ y.id ]: [ speak( 'two', x.id ) ] } );
		assert.deepEqual( g.beat().map( ( q ) => q.who ), ids( [ x, y, z ] ), 'who hears a later line comes into it' );
		const h = await game( m, 3, { far: [ 2 ] } ), [ p, q, r ] = h.people;
		m.sayAsIslander( h.sim, p, 'one', [ q.id ] );
		standAt( h.sim, r, p.pos, 3 );
		m.sayAsIslander( h.sim, r, 'hello', [ q.id ] );
		assert.deepEqual( [ h.beat().length, h.sim.talks.talks.length ], [ 3, 1 ], 'one who speaks where there is a talk joins the talk' );
		// the player's
		const e = await game( m, 4, { far: [ 2, 3 ] } ), all = e.people;
		e.player( undefined, [ all[ 0 ].id ] );
		assert.ok( ! e.sim.talks.has( all[ 0 ].id ), 'a nudge opens no talk' );
		e.player( 'all of you', 'all' );
		assert.deepEqual( e.sim.talks.talks.map( ( talk ) => [ ...talk.members.keys() ].sort() ).sort(), [ ids( all.slice( 0, 2 ) ), ids( all.slice( 2 ) ) ], 'the player\'s words open a talk with each group of those who hear each other' );
		const one = await game( m, 2 );
		one.player( 'you', [ one.people[ 0 ].id ] );
		assert.deepEqual( one.beat().map( ( u ) => u.who ), [ one.people[ 0 ].id ], 'and with one alone' );
		await settle();
		return 'with those who hear, by an islander and by the player; none to nobody nor for a nudge; joined by a newcomer';

	},

	async beat( m ) {

		const { sim, beat, people: [ a, b, c ] } = await game( m );
		m.sayAsIslander( sim, a, 'you two', [ c.id ] );
		sim.take();
		const asked = beat(), seen = asked.map( ( q ) => JSON.stringify( q.p.recent.at( - 1 ).event.words ) );
		assert.deepEqual( [ asked.length, new Set( asked.map( ( q ) => q.p.clock.tick ) ).size, seen ], [ 3, 1, [ '"you two"', '"you two"', '"you two"' ] ], 'everyone is asked at once, of one state' );
		asked[ 1 ].answer( [ speak( 'from b', a.id ) ] );
		asked[ 0 ].answer( [ speak( 'from a', c.id ) ] );
		await settle();
		sim.step( 5 );
		assert.deepEqual( says( sim.take() ), [], 'nothing is said before every answer is there' );
		asked[ 2 ].answer( [ speak( 'from c', a.id ) ] );
		await settle();
		assert.deepEqual( says( sim.take() ), [ 'from c' ], 'one line is said, by whom the last was said to, whoever answered first' );
		for ( const v of [ a, b, c ] ) assert.deepEqual( [ kept( v, 'you two' ), kept( v, 'from c' ), kept( v, 'from a' ), kept( v, 'from b' ) ], [ 1, 1, 0, 0 ], 'each line said is kept once by each, and the others\' by nobody' );
		// whoever answers first, the same comes of it
		const run = async ( seed, order ) => {

			const g = await game( m, 3, { seed } ), [ x, y, z ] = g.people;
			m.sayAsIslander( g.sim, x, 'one', 'all' );
			g.sim.take();
			const { events } = await g.play( { [ x.id ]: [ speak( 'x', y.id ) ], [ y.id ]: [ speak( 'y', x.id ) ], [ z.id ]: [ speak( 'z', x.id ) ] }, order );
			return says( events ).join();

		};
		assert.equal( await run( 3, ( list ) => list.reverse() ), await run( 3 ), 'whichever answer comes first, the same line is said' );
		const lines = await Promise.all( [ 1, 2, 3, 4, 5, 6, 7, 8 ].map( ( seed ) => run( seed ) ) );
		assert.ok( ! lines.includes( 'x' ), 'who spoke last goes on only where nobody else speaks' );
		assert.ok( lines.includes( 'y' ) && lines.includes( 'z' ), `one drawn, by the game's seed, where several may (${ lines })` );
		// said to the player, or by nobody named: any of the others; else who spoke last
		const g = await game( m ), [ x, y, z ] = g.people;
		m.sayAsIslander( g.sim, x, 'one', [ y.id ] );
		g.sim.take();
		assert.deepEqual( says( ( await g.play( { [ x.id ]: [ speak( 'x', y.id ) ], [ z.id ]: [ speak( 'z', x.id ) ] } ) ).events ), [ 'z' ], 'whom it was said to silent, another speaks before who spoke last (who spoke last goes on only then)' );
		assert.deepEqual( says( ( await g.play( { [ z.id ]: [ speak( 'z again', x.id ) ] } ) ).events ), [ 'z again' ], 'who spoke last goes on where nobody else speaks' );
		// words that cannot be said give the next their turn
		const { events } = await g.play( { [ x.id ]: [ speak( 'to nobody', 'v99' ) ], [ y.id ]: [ speak( 'y', x.id ) ] } );
		assert.deepEqual( says( events ), [ 'y' ], 'words to nobody who hears them give the next their turn' );
		return `three answers, one line; ${ lines.join( '' ) } drawn over eight games`;

	},

	async ending( m ) {

		// nobody speaks: everyone thinks by itself, one at a time, then their bodies decide
		const g = await game( m ), [ a, b, c ] = g.people;
		m.sayAsIslander( g.sim, a, 'well', [ b.id ] );
		g.sim.take();
		assert.deepEqual( ended( ( await g.play( {} ) ).events ), [ 'quiet' ], 'it ends when nobody says a line' );
		const order = [];
		for ( let k = 0; k < 3; k ++ ) {

			g.sim.step( 1 );
			const [ q, more ] = g.slow.take( 'mind' );
			assert.ok( q && ! more, 'whoever is out of a talk thinks by itself, in turn' );
			assert.equal( q.p.recent.filter( ( r ) => r.event.kind === 'said' ).length, 1, 'with what was said' );
			assert.deepEqual( q.why, [ 'talked' ], 'told that a talk is over' );
			order.push( q.who );
			g.slow.take( 'choice' );
			q.answer( [ speak( 'one more thing', 'all' ), { tool: 'plan', args: { text: 'the shore' } } ] );
			await settle();
			const came = g.sim.take();
			assert.ok( says( came ).length === 0 && came.some( ( e ) => e.kind === 'planned' ) && ! g.sim.talks.has( q.who ), 'who answered in a talk says no more once it is over, and writes its plan' );
			g.sim.step( 1 );
			assert.ok( g.slow.asked.some( ( x ) => x.line === 'choice' && x.who === q.who ) || g.sim.asking.has( q.who ), 'and its body decides after' );

		}
		assert.deepEqual( [ ...order ].sort(), ids( [ a, b, c ] ).sort() );
		// going: a line first, or none; who was not heard stays
		const h = await game( m ), [ x, y, z ] = h.people;
		m.sayAsIslander( h.sim, x, 'one', [ y.id ] );
		h.sim.take();
		const first = await h.play( { [ y.id ]: [ speak( 'bye', x.id ), go ], [ z.id ]: [ speak( 'wait', x.id ), go ] } );
		assert.deepEqual( [ says( first.events ), first.events.filter( ( e ) => e.kind === 'left' ).map( ( e ) => [ e.who, e.heard ] ) ], [ [ 'bye' ], [ [ y.id, [ x.id, z.id ] ] ] ], 'one who goes says a line first; one who was not heard stays, and those left know who went' );
		assert.ok( x.recent.at( - 1 ).event.kind === 'left' && ! y.recent.some( ( r ) => r.event.kind === 'left' ), 'those left know who went, who went does not' );
		h.sim.step( 1 );
		assert.deepEqual( h.slow.take( 'mind' ).map( ( q ) => q.who ), [ y.id ], 'who went thinks by itself while the others talk on' );
		h.slow.take( 'talk' ).forEach( ( q ) => q.answer( q.who === z.id ? [ speak( 'gone', x.id ) ] : [] ) );
		await settle();
		assert.ok( ! h.sim.talks.has( y.id ) && kept( y, 'gone' ) === 1, 'who went is not brought back by what it overhears' );
		h.sim.take();
		const last = await h.play( { [ x.id ]: [ go ] } );
		assert.deepEqual( ended( last.events ), [ 'left' ], 'it ends when fewer than two are left' );
		assert.ok( ! h.sim.talks.has( z.id ) );
		// with the player: one islander is enough
		const p = await game( m, 2, { far: [ 1 ] } ), [ one ] = p.people;
		p.player( 'hello', [ one.id ] );
		p.sim.take();
		assert.deepEqual( says( ( await p.play( { [ one.id ]: [ speak( 'hello yourself', 'player' ) ] } ) ).events ), [ 'hello yourself' ], 'with the player, one islander is enough' );
		assert.deepEqual( ended( ( await p.play( {} ) ).events ), [ 'quiet' ], 'and it ends as any does, the player silent' );
		// without end
		const w = await game( m, 2 ), [ i, j ] = w.people;
		m.sayAsIslander( w.sim, i, 'line 1', [ j.id ] );
		let n = 1, how = [];
		while ( how.length === 0 && n < 40 ) {

			n ++;
			how = ended( ( await w.play( { [ i.id ]: [ speak( `line ${ n }`, j.id ) ], [ j.id ]: [ speak( `line ${ n }`, i.id ) ] } ) ).events );

		}
		assert.deepEqual( [ n, how, w.sim.talks.has( i.id ) ], [ m.LINES_MOST, [ 'most' ], false ], 'a talk without end ends at the most lines it has' );
		assert.equal( kept( j, `line ${ n }` ), 1 );
		return `quiet, left, and at ${ n } lines; ${ order.length } think after`;

	},

	async body( m ) {

		const g = await game( m, 2 ), { sim, slow, people: [ a, b ] } = g;
		// b walks off, a's body is being asked
		const going = m.wordsReading.decide( m.perceive( sim, b ) ).ids, away = [ ...going.values() ].find( ( id ) => /^approach (?!v\d)/.test( id ) );
		assert.equal( m.act( sim, b.id, [ { tool: 'choose', args: { id: away } } ] )[ 0 ].ok, true );
		sim.step( 2 );
		assert.ok( b.path, 'b walks' );
		a.wake.due = true;
		sim.step( 1 );
		const choices = slow.take( 'choice' );
		assert.ok( choices.some( ( q ) => q.who === a.id ) );
		m.sayAsIslander( sim, a, 'hold on', [ b.id ] );
		sim.take();
		const at = { ...b.pos }, was = a.activity.does;
		for ( const q of choices ) q.answer( { id: away } );
		await settle();
		assert.equal( a.activity.does, was, 'what a body answered that it gave before is dropped' );
		b.needs.hydration = 5;
		sim.step( 200 );
		assert.deepEqual( b.pos, at, 'in a talk no walk goes on' );
		assert.deepEqual( slow.take( 'choice' ), [], 'in a talk no body is asked' );
		assert.ok( b.activity && b.path, 'what it set out to do is still its own' );
		const [ q0, q1 ] = slow.take( 'talk' );
		q0.answer( [ speak( 'well?', b.id ) ] );
		q1.answer( [] );
		await settle();
		const next = g.beat().find( ( q ) => q.who === b.id );
		assert.ok( next.p.recent.slice( - next.inTalk.since ).some( ( r ) => r.event.kind === 'state' && r.event.state === 'thirsty' ), 'what came over the body is among what the mind reads next' );
		next.answer( [ go ] );
		slow.asked = [];
		sim.agent = null;
		sim.step( 5 );
		assert.notDeepEqual( b.pos, at, 'out of the talk the walk goes on' );
		// the next step of what it set out to do: a step that is done begins none after it
		const h = await game( m, 2 ), [ c, d ] = h.people, options = () => [ ...m.wordsReading.decide( m.perceive( h.sim, c ) ).ids.values() ];
		assert.equal( m.act( h.sim, c.id, [ { tool: 'choose', args: { id: 'approach shrub' } } ] )[ 0 ].ok, true );
		while ( c.activity?.does === 'approach' ) h.sim.step( 1 );
		h.slow.asked = [];
		standAt( h.sim, d, c.pos, 2 );
		const pick = options().find( ( id ) => id.startsWith( 'harvest' ) );
		assert.equal( m.act( h.sim, c.id, [ { tool: 'choose', args: { id: pick } } ] )[ 0 ].ok, true, `${ pick } begins (${ options() })` );
		h.sim.step( 1 );
		assert.ok( c.action, 'it is at work' );
		m.sayAsIslander( h.sim, d, 'hello there', [ c.id ] );
		h.sim.take();
		h.sim.step( 3600 );
		const ends = h.sim.take().filter( ( e ) => e.who === c.id && e.kind === 'gathered' ).length;
		assert.deepEqual( [ c.action, c.activity?.does, ends ], [ null, 'harvest', 1 ], 'in a talk what is in its hands is finished and no next step begins' );
		assert.ok( h.sim.talks.has( c.id ) );
		return 'no question, no walk and no next step in a talk; thirst read in it';

	},

	async waking( m ) {

		for ( const first of [ 'islander', 'player', 'player, paused' ] ) {

			const slow = new Slow(), session = new m.Session( input, null ), sim = m.newGame( input, { seed: 3 } ), people = sim.state.villagers, [ a, b, c ] = people;
			session.install( sim );
			session.setAgent( slow );
			// (their bodies are asked as the game starts, and those answers come once they talk)
			sim.paused = first === 'player, paused';
			const step = () => sim.paused ? sim.wakeMinds() : sim.step( 1 );
			step();
			const early = slow.take( 'choice' );
			slow.asked = [];
			if ( first === 'islander' ) m.sayAsIslander( sim, a, 'where are we?', 'all' );
			else {

				assert.equal( session.speak( 'can you hear me?', 'all' ), null );
				m.stepChat( sim, m.QUIET );

			}
			for ( const q of early ) q.answer( { id: 'approach sea' } );
			await settle();
			assert.deepEqual( people.map( ( v ) => sim.talks.has( v.id ) ), [ true, true, true ], `all three are in the talk (${ first })` );
			for ( let k = 0; k < 3; k ++ ) {

				step();
				const asked = slow.take( 'talk' );
				assert.ok( asked.length === 3 && asked.every( ( q ) => q.p.body.lying ) && people.every( ( v ) => v.lying && ! v.path ), `they talk as they lie (${ first })` );
				for ( const q of asked ) q.answer( k < 2 && q.who === people[ k + 1 ].id ? [ speak( `line ${ k }`, 'all' ) ] : [ silent ] );
				await settle();

			}
			assert.deepEqual( people.map( ( v ) => sim.talks.has( v.id ) ), [ false, false, false ], 'nobody says a line, and it is over' );
			sim.paused = false;
			const chose = new Set();
			for ( let t = 0; t < 600 && chose.size < 3; t ++ ) {

				sim.step( 1 );
				for ( const q of slow.take( 'mind' ) ) q.answer( [] );
				for ( const q of slow.take( 'choice' ) ) {

					q.answer( { id: q.who === c.id ? 'repose' : 'approach sea' } );
					chose.add( q.who );

				}
				await settle();

			}
			sim.step( 2 );
			assert.deepEqual( people.map( ( v ) => [ v.lying, v.activity?.does ] ), [ [ false, 'approach' ], [ false, 'approach' ], [ false, 'repose' ] ], `the talk over, each is asked and gets up for what it chooses (${ first })` );
			assert.ok( a.path && b.path, 'two walk to the sea' );

		}
		return 'three lying talk, spoken to by one of them or by the player, and get up once it is over';

	},

	async meanwhile( m ) {

		// words said while a beat is answered
		const g = await game( m, 2 ), { sim, slow, people: [ a, b ] } = g;
		m.sayAsIslander( sim, a, 'one', [ b.id ] );
		sim.take();
		const asked = g.beat();
		g.player( 'listen', [ a.id ] );
		for ( const q of asked ) q.answer( [ speak( `from ${ q.who }`, 'player' ) ] );
		await settle();
		assert.deepEqual( says( sim.take() ), [ 'listen' ], 'words said meanwhile make the answers void' );
		const again = g.beat();
		assert.deepEqual( again.map( ( q ) => [ q.who, q.p.recent.at( - 1 ).event.words, q.inTalk ] ), [ [ a.id, 'listen', { first: false, since: 1 } ], [ b.id, 'one', { first: false, since: 0 } ] ], 'and everyone is asked again with them' );
		// a failure
		again[ 1 ].fail( new Error( 'no connection' ) );
		again[ 0 ].answer( [ speak( 'yes', 'player' ) ] );
		await settle();
		const events = sim.take();
		assert.deepEqual( events.filter( ( e ) => e.kind === 'unanswered' ).map( ( e ) => [ e.who, e.line ] ), [ [ b.id, 'talk' ] ] );
		assert.deepEqual( says( events ), [ 'yes' ], 'one whose answer failed said nothing, and the others talk on' );
		assert.deepEqual( ended( ( await g.play( {} ) ).events ), [ 'quiet' ] );
		assert.ok( b.wake.mind.length > 0 && b.wake.mindAfter > sim.state.systems.clock.tick && a.wake.mindAfter <= sim.state.systems.clock.tick, 'and out of the talk its mind waits a while' );
		// a beat waits for one who thinks by itself
		const t = await game( m, 2 ), [ r, s ] = t.people;
		t.sim.callMind( r, 'think' );
		t.sim.step( 1 );
		const [ thinking ] = t.slow.take( 'mind' );
		m.sayAsIslander( t.sim, s, 'you there', 'all' );
		assert.deepEqual( t.beat(), [], 'a beat waits for one who thinks by itself' );
		thinking.answer( [ speak( 'old news', s.id ) ] );
		await settle();
		assert.equal( t.beat().length, 2, 'and is put once it has thought' );
		// paused
		const p = await game( m, 2 ), [ c, d ] = p.people;
		m.sayAsIslander( p.sim, c, 'one', [ d.id ] );
		p.sim.paused = true;
		p.session.advance( 0.1, 1440 );
		assert.deepEqual( p.slow.take( 'talk' ), [], 'paused, the islanders\' own talk stands still' );
		p.player( 'go on', [ c.id ] );
		p.session.advance( 0.1, 1440 );
		assert.equal( p.slow.take( 'talk' ).length, 2, 'paused, one the player spoke in goes on' );
		// a saved game
		const saved = m.loadGame( p.sim.save(), input );
		saved.agent = new Slow();
		assert.ok( ! saved.talks.has( c.id ), 'a saved game has no talk' );
		const thinks = [];
		for ( let n = 0; n < 6; n ++ ) {

			saved.step( 1 );
			for ( const u of saved.agent.take( 'mind' ) ) {

				thinks.push( [ u.who, u.p.recent.filter( ( e ) => e.event.kind === 'said' ).length ] );
				u.answer( [] );

			}
			await settle();

		}
		assert.deepEqual( thinks.sort(), [ [ c.id, 2 ], [ d.id, 1 ] ], 'and everyone who was in one thinks, with all that was said' );
		// another agent
		p.sim.paused = false;
		p.session.setAgent( new Slow() );
		p.sim.step( 1 );
		assert.ok( ! p.sim.talks.has( c.id ) && p.sim.talks.talks.length === 0, 'an agent that takes another\'s place knows of no talk' );
		return 'void answers, a failure, one who thinks, a pause, a saved game, another agent';

	},

	async page( m ) {

		for ( const language of [ 'zh-CN', 'en' ] ) {

			const g = await game( m, 3, { language } ), { sim, people: [ a, b, c ] } = g, zh = language === 'zh-CN', reads = {}, say = ( key, values ) => m.wordsIn( language ).lookup( `islander.${ key }`, '', values );
			// (a knows b's name and b a's; c is a stranger to both)
			a.knownNames = [ b.id ];
			b.knownNames = [ a.id ];
			const brain = new m.Brain( { reading: m.wordsReading, model: () => 'deepseek:deepseek-flash', write: async ( { model: _, ...read } ) => ( { calls: reads.answer, text: '', usage: {} } ), asked: ( who, line, told ) => reads[ who ] = { line, ...told.read } } );
			const ask = async ( q ) => {

				reads.answer = [ { tool: 'speak', args: { to: [ b.name ], from: 'x', words: 'y' } }, { tool: 'plan', args: { text: 'z' } } ];
				const calls = await brain.talk( q.p, q.who, q.inTalk );
				return { ...reads[ q.who ], calls };

			};
			// a thinks and speaks: that opens the talk
			sim.callMind( a, 'think' );
			sim.step( 1 );
			const [ thought ] = g.slow.take( 'mind' ), ordinary = m.wordsReading.write( thought.p, 'deepseek:deepseek-flash' );
			thought.answer( [ speak( 'first', b.id ) ] );
			await settle();
			const one = g.beat(), pages = {};
			for ( const q of one ) pages[ q.who ] = await ask( q );
			const news = ( { prompt } ) => prompt.slice( prompt.indexOf( `# ${ say( 'title.news' ) }` ) ).trim().split( '\n' ).slice( 2 );
			const mine = say( 'said.mine', { to: b.name, words: 'first' } ), theirs = say( 'said.other', { who: a.name, to: say( 'said.me' ), words: 'first' } );
			assert.ok( news( pages[ a.id ] ).length === 1 && news( pages[ a.id ] )[ 0 ].endsWith( mine ) && ! pages[ a.id ].kept.join( '' ).includes( mine ), `its own first words are the first of what has just happened (${ news( pages[ a.id ] ) })` );
			assert.ok( news( pages[ b.id ] ).at( - 1 ).endsWith( theirs ), `and what it heard (${ news( pages[ b.id ] ) })` );
			assert.deepEqual( pages[ a.id ].kept.slice( 0, ordinary.kept.length - 1 ), ordinary.kept.slice( 0, - 1 ), 'the memory it reads to think' );
			for ( const key of [ 'self', 'dream', 'plan', 'actions', 'now' ] ) assert.ok( pages[ a.id ].prompt.includes( `# ${ say( `title.${ key }` ) }\n` ), 'and the page it reads to think' );
			assert.deepEqual( Object.entries( pages[ a.id ].tools ).map( ( [ name, tool ] ) => [ name, tool.description, Object.keys( tool.schema.properties ) ] ), [ [ 'speak', say( 'tool.speak' ), [ 'to', 'from', 'words' ] ], [ 'silent', say( 'tool.silent' ), [] ], [ 'go', say( 'tool.go' ), [] ] ], 'three tools, in the catalogue\'s words' );
			assert.deepEqual( [ pages[ a.id ].line, pages[ a.id ].calls ], [ 'talk', [ { tool: 'speak', args: { to: [ b.id ], words: 'y' } } ] ], 'a call of another tool is left out, and where it knows it from is its own' );
			// c answers, then goes: two lines, word for word after what was read before
			one.forEach( ( q ) => q.answer( q.who === c.id ? [ speak( 'me too', a.id ), go ] : [] ) );
			await settle();
			const two = g.beat(), later = {};
			for ( const q of two ) later[ q.who ] = await ask( q );
			for ( const v of [ a, b ] ) {

				const before = pages[ v.id ], after = later[ v.id ];
				assert.ok( after.prompt.startsWith( before.prompt ) && JSON.stringify( [ after.kept, after.tools ] ) === JSON.stringify( [ before.kept, before.tools ] ), 'the page only grows' );
				assert.deepEqual( after.ends, [ before.prompt.length ], 'and says where it ended before' );
				const added = after.prompt.slice( before.prompt.length ).trim().split( '\n' );
				assert.ok( added.length === 2 && added[ 0 ].includes( 'me too' ) && added[ 1 ].endsWith( zh ? '走开了。' : ' walked off.' ), `a line for each thing that happened since (${ added.join( ' / ' ) })` );
				// (c was told of in full on the page already: here by what tells them apart)
				assert.ok( ! /岁|in (his|her|their) (thirties|30s)/.test( added.join() ), `a stranger is told of as before, not anew (${ added.join( ' / ' ) })` );

			}
			two.forEach( ( q ) => q.answer( q.who === b.id ? [ speak( 'third', a.id ) ] : [] ) );
			await settle();
			const [ third ] = g.beat(), added = ( await ask( third ) ).prompt.slice( later[ a.id ].prompt.length ).trim().split( '\n' );
			assert.ok( added.length === 1 && added[ 0 ].includes( 'third' ), `a line for each thing that happened since it was last asked (${ added.join( ' / ' ) })` );

		}
		// what the vendor that has to be told is told to keep
		const g = await game( m, 2 ), { sim, people: [ a, b ] } = g;
		for ( let n = 0; n < 60; n ++ ) a.recent.push( { event: { kind: 'state', tick: n, who: a.id, state: n % 2 ? 'hungry' : 'tired', on: true } } );
		sim.emit( { kind: 'thought', tick: 1, who: a.id, unread: 0 } );
		sim.state.systems.clock.tick = m.tickAt( 4, 8 * 60, 8 );
		m.sayAsIslander( sim, b, 'hey', [ a.id ] );
		let sent = null;
		const write = m.models( { keys: { anthropic: 'k', deepseek: 'k' }, fetch: async ( url, init ) => ( sent = JSON.parse( init.body ), new Response( '{}', { status: 500 } ) ) } );
		const page = m.wordsReading.talk( m.perceive( sim, a ), 1, 'anthropic:claude-haiku-5-5' ), next = m.wordsReading.talk( m.perceive( sim, a ), 1, 'anthropic:claude-haiku-5-5', page );
		await write( { model: 'anthropic:claude-haiku-5-5', ...next.request } ).catch( () => {} );
		const [ { content } ] = sent.messages, marks = JSON.stringify( sent ).split( '"cache_control"' ).length - 1;
		assert.deepEqual( content.map( ( part ) => part.text ).join( '' ), next.request.prompt, 'the page word for word' );
		assert.ok( content.length === 2 && content[ 0 ].text === page.request.prompt && content.every( ( part ) => part.cache_control ), `the end of the page is marked to be kept, and where it ended before (${ content.length } blocks)` );
		assert.ok( marks >= 2, 'the end of what it remembers too' );
		await write( { model: 'anthropic:claude-haiku-5-5', ...next.request, kept: Array.from( { length: 60 }, ( _, i ) => `line ${ i }\n` ), settled: [ 10, 30 ] } ).catch( () => {} );
		// (the vendor's own client leaves out a fifth)
		assert.ok( sent.messages[ 0 ].content.at( - 1 ).cache_control, 'the end of the page is among the four marks a request may have, two days settled before it' );
		await write( { model: 'deepseek:deepseek-flash', ...next.request } ).catch( () => {} );
		assert.equal( sent.messages.at( - 1 ).content, next.request.prompt, 'one text for the others' );
		const after = m.wordsReading.write( m.perceive( sim, a ), undefined, true ), before = m.wordsReading.write( m.perceive( sim, a ) );
		assert.deepEqual( [ Object.keys( after.tools ), after.prompt ], [ Object.keys( before.tools ).filter( ( name ) => name !== 'speak' ), before.prompt ], 'a talk over, the same page and no tool to speak' );
		return 'two languages: the page to think with, then only what is new; three tools; the end kept';

	},

};

// ------------------------------------------------------------------ the run

await checkParts( {
	tool: 'verify-talk', faults: FAULTS, parts,
	files: [ 'sim/Sim.ts', 'sim/actions.ts', 'sim/agent.ts', 'sim/chat.ts', 'sim/talk.ts', 'sim/clock.ts', 'sim/senses.ts', 'Session.ts', 'ui/i18n/catalogue.ts', 'brain/Models.ts', 'brain/Reading.ts', 'brain/Brain.ts' ],
} );
