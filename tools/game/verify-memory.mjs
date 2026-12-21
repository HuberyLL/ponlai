// Checks what an islander remembers as it reads it: what is news to it, what joins its memory, what its body reads.
//
// It plays the simulation headless in node on the island of tools/game/game-fixture.mjs, with an
// agent that answers when the check says, as a model answers late, and asserts how
// packages/game/brain/Reading.ts lays out what is remembered (packages/game/sim/senses.ts keeps it;
// packages/game/sim/Sim.ts `think` says what a thought had not read). Run it after a change to
// them; it is part of `npm run check`. How the events are kept is tools/game/verify-agent.mjs
// (`reach`); the sentences themselves, tools/game/verify-brain.mjs.
//
// Usage:
//   node tools/game/verify-memory.mjs [--only part]
//
// Options:
//   --only PART   only the part named (a name below) and its planted faults
//
// The parts, each a set of promises:
// - news: what came since the last thought is the news, told last, and nothing else is; what came
//   while an islander thought is news to its next thought, though the thought ended after it; what
//   an islander said in a thought is in its memory at once, never news, and so are words nobody
//   heard and a plan too long to keep; a thought that came to nothing leaves the news as it was; with nothing new there is no such part.
// - grows: from one thought to the next, what the memory began with is told again word for word (so
//   a vendor keeps it: brain/Models.ts), and what was news is the next of it: every line told
//   once, in the order it came to be known, an islander's own steps too.
// - body: the body reads all that happened since today's plan was made, however much, in the
//   memory's own sentences, and nothing from before it; a thought that made a plan and one that
//   left it as it was are told apart, whatever else it did in that thought (words nobody heard, a
//   plan too long before one that fits); neither of those two lines is ever in what the mind reads.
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
import { input } from './game-fixture.mjs';
import { checkParts } from './planted-faults.mjs';

/** The faults: the part each must fail, the file (under packages/game/), the text changed, what
 * stands in its place and the message it fails with. */
const FAULTS = [
	[ 'news', 'brain/Reading.ts', 'rest.splice( Math.max( 0, rest.length - e.unread ) )', '[]', /while it thought is news/ ],
	[ 'news', 'sim/Sim.ts', '{ kind: \'thought\', tick, who: id, unread: unread() }', '{ kind: \'thought\', tick, who: id, unread: 0 }', /while it thought is news/ ],
	[ 'news', 'brain/Reading.ts', 'new Set( [ \'said\', \'unsaid\', \'planned\', \'overran\' ] )', 'new Set( [ \'planned\' ] )', /its own words are no news/ ],
	[ 'news', 'brain/Reading.ts', '\'said\', \'unsaid\', \'planned\', \'overran\' ]', '\'said\', \'planned\' ]', /came to nothing in a thought/ ],
	[ 'news', 'brain/Reading.ts', 'if ( e.kind !== \'thought\' || e.failed ) {', 'if ( e.kind !== \'thought\' ) {', /came to nothing/ ],
	[ 'news', 'brain/Reading.ts', '...news.length > 0 ? [ column( \'news\', news.join( \'\\n\' ) ) ] : []', 'column( \'news\', news.join( \'\\n\' ) )', /with nothing new/ ],
	[ 'grows', 'brain/Reading.ts', '...this.lines( c.own ), ...this.lines( c.rest ) ] ), ...this.lines( last.own ) ]', '...this.lines( c.rest ), ...this.lines( c.own ) ] ), ...this.lines( last.own ) ]', /only grows/ ],
	[ 'grows', 'brain/Reading.ts', 'if ( steps.length >= LINE_STEPS ) close();', '', /at most/ ],
	[ 'body', 'brain/Reading.ts', 'while ( from > 0 && ! planned( chapters[ from ] ) ) from --;', '', /since the plan was made/ ],
	[ 'body', 'brain/Reading.ts', 'let from = chapters.length - 1;', 'let from = 0;', /nothing from before it/ ],
	[ 'body', 'brain/Reading.ts', 'planned( c ) ? \'ask.planned\' : \'ask.kept\'', '\'ask.planned\'', /left the plan as it was/ ],
	[ 'body', 'brain/Reading.ts', 'recent[ i + 1 ].event.kind !== \'thought\'; i ++', '[ \'said\', \'planned\' ].includes( recent[ i + 1 ].event.kind ); i ++', /words nobody heard before it/ ],
	[ 'body', 'brain/Reading.ts', '...c.thought ? [ this.line( c.thought.time, this.say(', '...false ? [ this.line( c.thought.time, this.say(', /made its plan/ ],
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

/** lets what was answered be acted on: every promise settled */
const settle = () => new Promise( ( resolve ) => setImmediate( resolve ) );

/**
 * An islander with another beside it who both think when the check says: `ask` puts the mind's
 * question for the first (what it reads then), `answer` gives what it came to.
 */
function thinker( m ) {

	const sim = game( m, 2 ), [ v, w ] = sim.state.villagers;
	standAt( sim, w, v.pos, 5 );
	v.wake.due = w.wake.due = false;
	let given = null, wants = false;
	sim.agent = {
		choose: ( p, who ) => who === v.id && wants ? { mind: 'think' } : {},
		think: () => new Promise( ( resolve, reject ) => given = { resolve, reject } ),
	};
	const read = () => m.wordsReading.write( m.perceive( sim, v ) );
	const ask = async () => {

		wants = true;
		v.wake.due = true;
		const before = read();
		for ( let t = 0; ! given && t < 600; t ++ ) {

			sim.step( 1 );
			await settle();

		}
		wants = false;
		assert.ok( given, 'its mind is asked' );
		return before;

	};
	const answer = async ( calls ) => {

		const { resolve, reject } = given;
		given = null;
		calls ? resolve( calls ) : reject( new Error( 'no answer' ) );
		await settle();
		sim.step( 1 );
		await settle();

	};
	const says = ( words ) => assert.equal( m.sayAsIslander( sim, w, words, [ v.id ] ).kind, 'said', `${ words } is said` );
	return { sim, v, w, read, ask, answer, says };

}

const lines = ( text ) => text.split( '\n' ).filter( ( line ) => line.startsWith( '- ' ) );
/** the lines of the memory and of the news in what the mind reads */
function told( { kept, prompt } ) {

	const [ page, news = '' ] = prompt.split( '# 刚才\n' );
	assert.deepEqual( lines( page ), [], 'nothing that happened is told between the memory and the news' );
	return { memory: lines( kept.join( '' ) ), news: lines( news ) };

}

const has = ( list, words ) => list.filter( ( line ) => line.includes( words ) ).length;

const parts = {

	async news( m ) {

		const { sim, v, w, read, ask, answer } = thinker( m );
		// (kept only, so nobody is asked for them)
		const happens = ( words ) => sim.emit( { kind: 'said', tick: sim.state.systems.clock.tick, who: w.id, n: 0, words, to: [ 'player' ], heard: [ v.id ] } );
		assert.ok( ! read().prompt.includes( '# 刚才' ), 'with nothing new there is no such part' );
		happens( '头一句' );
		let now = told( read() );
		assert.deepEqual( [ has( now.memory, '头一句' ), has( now.news, '头一句' ) ], [ 0, 1 ], 'what came since the last thought is news' );
		await ask();
		happens( '想的时候听见的' );
		await answer( [ { tool: 'speak', args: { to: [ w.id ], words: '我自己的话' } }, { tool: 'plan', args: { text: '去捡树枝。' } } ] );
		now = told( read() );
		assert.deepEqual( [ has( now.memory, '头一句' ), has( now.news, '头一句' ) ], [ 1, 0 ], 'what a thought read is its memory' );
		assert.deepEqual( [ has( now.memory, '想的时候听见的' ), has( now.news, '想的时候听见的' ) ], [ 0, 1 ], 'what came while it thought is news to its next thought' );
		assert.deepEqual( [ has( now.memory, '我自己的话' ), has( now.news, '我自己的话' ) ], [ 1, 0 ], 'its own words are no news' );
		await ask();
		await answer( null );
		assert.ok( v.recent.at( - 1 ).event.failed, 'a thought came to nothing' );
		assert.deepEqual( told( read() ), now, 'a thought that came to nothing leaves the news as it was' );
		await ask();
		await answer( [] );
		assert.ok( ! read().prompt.includes( '# 刚才' ), 'with nothing new since, there is no such part again' );
		assert.equal( has( told( read() ).memory, '想的时候听见的' ), 1, 'and what was news is its memory' );
		// what came to nothing in a thought is its own all the same
		w.pos = { x: v.pos.x + 500, z: v.pos.z };
		await ask();
		await answer( [ { tool: 'speak', args: { to: [ w.id ], words: '没人听见的' } }, { tool: 'plan', args: { text: '字'.repeat( m.PLAN_MOST.characters + 1 ) } } ] );
		const own = told( read() );
		assert.deepEqual( [ has( own.memory, '没人听见的' ), has( own.memory, '写得太长' ), own.news.length ], [ 1, 1, 0 ], 'what came to nothing in a thought is its memory at once, never news' );
		return 'a line before a thought, one while it thought, its own words, a thought that failed';

	},

	async grows( m ) {

		const { sim, v, w, read, ask, answer } = thinker( m ), asked = [];
		const happens = ( words ) => sim.emit( { kind: 'said', tick: sim.state.systems.clock.tick, who: w.id, n: 0, words, to: [ 'player' ], heard: [ v.id ] } );
		const step = ( n ) => sim.emit( { kind: 'finished', tick: sim.state.systems.clock.tick, who: v.id, does: 'unload', args: { place: 'ground', item: 'stone' }, outcome: 'done', changed: { stone: - n } } );
		for ( let n = 0; n < 6; n ++ ) {

			happens( `事${ n }一` );
			step( 10 + n );
			sim.step( 60 );
			step( 20 + n );
			const p = read();
			asked.push( { kept: p.kept, ...told( p ) } );
			await ask();
			// (a step ends while it thinks, right after one it has read)
			step( 30 + n );
			happens( `事${ n }二` );
			await answer( [ { tool: 'speak', args: { to: [ 'player' ], words: `话${ n }` } }, ...n % 2 ? [ { tool: 'plan', args: { text: `规划${ n }` } } ] : [] ] );

		}
		for ( let n = 1; n < asked.length; n ++ ) {

			const [ was, now ] = [ asked[ n - 1 ], asked[ n ] ];
			assert.deepEqual( now.kept.slice( 0, was.kept.length ), was.kept, `the memory only grows (thought ${ n })` );
			const next = now.memory.slice( was.memory.length );
			assert.deepEqual( next.slice( - 1 - was.news.length, - 1 ), was.news, `what was news is the next of it, as it was told (thought ${ n }: ${ next.join( ' / ' ) })` );

		}
		const all = told( read() ), every = [ ...all.memory, ...all.news ];
		for ( let n = 0; n < 6; n ++ ) for ( const words of [ `事${ n }一`, `事${ n }二`, `话${ n }`, `${ 10 + n }块`, `${ 20 + n }块`, `${ 30 + n }块` ] ) assert.equal( has( every, words ), 1, `${ words } is told once` );
		// (a run of its own steps, told a line at most so many)
		const { v: u, sim: one, read: reads } = thinker( m );
		for ( let n = 0; n < 14; n ++ ) one.emit( { kind: 'finished', tick: one.state.systems.clock.tick, who: u.id, does: 'unload', args: { place: 'ground', item: 'stone' }, outcome: 'done', changed: { stone: - 40 - n } } );
		assert.deepEqual( told( reads() ).news.map( ( line ) => line.match( /\d+块/g ).length ), [ 6, 6, 2 ], 'its own steps one after another are one line, at most 6 of them' );
		return `${ asked.length } thoughts, ${ every.length } lines`;

	},

	async body( m ) {

		const { sim, v, w, read, ask, answer } = thinker( m );
		const happens = ( words ) => sim.emit( { kind: 'said', tick: sim.state.systems.clock.tick, who: w.id, n: 0, words, to: [ 'player' ], heard: [ v.id ] } );
		const body = () => m.wordsReading.decide( m.perceive( sim, v ) ).request.state[ '刚才的事' ].split( '\n' );
		const made = '我想过了，定了今天的规划。', stands = '我想过了，规划没改。';
		happens( '老早的事' );
		assert.deepEqual( [ has( body(), '老早的事' ), has( body(), '我想过了' ) ], [ 1, 0 ], 'with no plan yet, the body reads all of it' );
		await ask();
		await answer( [ { tool: 'plan', args: { text: '去捡树枝。' } } ] );
		assert.deepEqual( [ has( body(), made ), has( body(), stands ) ], [ 1, 0 ], `the body reads that it made its plan (${ body().join( ' / ' ) })` );
		assert.equal( has( body(), '老早的事' ), 0, 'and nothing from before it' );
		for ( let n = 0; n < 20; n ++ ) happens( `后来${ n }。` );
		await ask();
		await answer( [ { tool: 'speak', args: { to: [ w.id ], words: '知道了' } } ] );
		happens( '最后一件' );
		const since = body();
		for ( let n = 0; n < 20; n ++ ) assert.equal( has( since, `后来${ n }。` ), 1, `all that happened since the plan was made (${ n } of 20)` );
		assert.deepEqual( [ has( since, made ), has( since, stands ) ], [ 1, 1 ], 'a thought that left the plan as it was is told so' );
		assert.ok( since[ 0 ].endsWith( made ) && since.at( - 1 ).includes( '最后一件' ), 'from the plan on, in order' );
		// the memory's own sentences, but for the two lines the body alone reads
		const mind = told( read() ), all = [ ...mind.memory, ...mind.news ];
		for ( const line of since ) assert.equal( all.includes( line ), ! line.includes( '我想过了' ), `the body reads the memory's own sentences, and the mind never the two of the body's (${ line })` );
		// a plan made after words nobody heard, and after one too long to keep, with something else
		// happening in between
		w.pos = { x: v.pos.x + 500, z: v.pos.z };
		for ( const [ first, why ] of [ [ { tool: 'speak', args: { to: [ w.id ], words: '听得见吗' } }, 'words nobody heard before it' ], [ { tool: 'plan', args: { text: '字'.repeat( m.PLAN_MOST.characters + 1 ) } }, 'a plan too long before it' ] ] ) {

			happens( '这之前的' );
			await ask();
			await answer( [ first, { tool: 'plan', args: { text: '去海边。' } } ] );
			const at = body();
			assert.deepEqual( [ has( at, made ), has( at, stands ), has( at, '这之前的' ), at[ 0 ].endsWith( made ) ], [ 1, 0, 0, true ], `a plan is made in a thought with ${ why } (${ at.join( ' / ' ) })` );

		}
		return `${ since.length } lines since the plan`;

	},

};

await checkParts( {
	tool: 'verify-memory', faults: FAULTS, parts,
	files: [ 'sim/Sim.ts', 'sim/agent.ts', 'sim/chat.ts', 'sim/mind.ts', 'sim/registry.ts', 'brain/Reading.ts' ],
} );
