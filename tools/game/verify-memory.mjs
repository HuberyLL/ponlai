// Checks what an islander remembers as it reads it: what is news to it, what joins its memory, what its body reads.
//
// It plays the simulation headless in node on the island of tools/game/game-fixture.mjs, with an
// agent that answers when the check says, as a model answers late, and asserts how
// packages/game/brain/Remembering.ts tells what is remembered (packages/game/sim/senses.ts keeps it;
// packages/game/sim/Sim.ts `think` says what a thought had not read, `retell` when the oldest of it
// is told again). Run it after a change to them; it is part of `npm run check`. No model is asked.
// Whom an event reaches is tools/game/verify-agent.mjs (`reach`); what else the islanders read,
// tools/game/verify-brain.mjs.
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
//   once, in the order it came to be known, an islander's own steps too, though the same step goes
//   on after a thought.
// - days: a line of today begins with that word and its part of the day, one of yesterday with
//   that, an older one with its day's number, in both languages, in the memory and in the news;
//   the lines of the days before yesterday are counted off as the beginning no day rewrites, and
//   the day after they are told again word for word, the beginning that was counted off before.
// - lines: what happened word for word, in both languages, with the day and the part of the day: the
//   same thing done again and again is one line with the numbers added up, what was taken and
//   brought away one line, another's trips one line, a new line where something else came between or
//   another part of the day began; walking left out but for going over to someone and
//   down to the sea; a sleep at the
//   time it began; what could not be done with why, what was left off halfway; a line reads the same
//   whatever he holds when he reads it.
// - strangers: someone whose name an islander does not know is told of by what shows, in full where
//   what he remembers, perceives or has just seen first tells of them, in that order, and short
//   after that; once he knows the name, what happened before reads by it too.
// - world: the sky and the wind shown turning, each told once, as it turned, to who is awake;
//   someone out of sight for half a day who walks back into it, and nobody else.
// - old: a memory that is full has its oldest lines told again by the brain, apart from any thought,
//   each by its day's number, today's and yesterday's too:
//   that and what he wrote of himself is all it reads, with one tool; what it writes takes their
//   place, and the lines that stay are told word for word as before; the next time, what was told
//   before goes with them. A text that is blank, too long or none changes nothing, and it is asked
//   again no sooner than a game hour. English is counted in words.
// - order: what an islander did stands before what came of it: a building built, by each who built
//   it, a marked tree felled, a fire started.
// - reasons: a mark wiped off while a tree is felled, and a bed two chose, told by the reasons the
//   rules themselves give.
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
import { HOUR, acquaint, input, placeFirst, supply } from './game-fixture.mjs';
import { checkParts } from './planted-faults.mjs';

/** The faults: the part each must fail, the file (under packages/game/), the text changed, what
 * stands in its place and the message it fails with. */
const MEMORY = 'brain/Remembering.ts';
const FAULTS = [
	[ 'news', MEMORY, 'rest.splice( Math.max( 0, rest.length - e.unread ) )', '[]', /while it thought is news/ ],
	[ 'news', 'sim/Sim.ts', '{ kind: \'thought\', tick, who: id, unread: unread() }', '{ kind: \'thought\', tick, who: id, unread: 0 }', /while it thought is news/ ],
	[ 'news', MEMORY, 'new Set( [ \'said\', \'unsaid\', \'planned\', \'overran\' ] )', 'new Set( [ \'planned\' ] )', /its own words are no news/ ],
	[ 'news', MEMORY, '\'said\', \'unsaid\', \'planned\', \'overran\' ]', '\'said\', \'planned\' ]', /came to nothing in a thought/ ],
	[ 'news', MEMORY, 'if ( e.kind !== \'thought\' || e.failed ) {', 'if ( e.kind !== \'thought\' ) {', /came to nothing/ ],
	[ 'news', 'brain/Reading.ts', '...news.length > 0 ? [ column( \'news\', news.join( \'\\n\' ) ) ] : []', 'column( \'news\', news.join( \'\\n\' ) )', /with nothing new/ ],
	[ 'grows', MEMORY, '[ ...this.lines( c.own ), ...this.lines( c.rest ) ]', '[ ...this.lines( c.rest ), ...this.lines( c.own ) ]', /only grows/ ],
	[ 'days', MEMORY, 'ago === 0 ? \'lineToday\' : \'lineYesterday\'', 'ago === 0 ? \'lineYesterday\' : \'lineToday\'', /today, yesterday and before/ ],
	[ 'days', MEMORY, 'dated || ago < 0 || ago > 1 ?', 'dated || ago < 0 || ago > 2 ?', /today, yesterday and before/ ],
	[ 'days', MEMORY, '.${ this.t.partOf( hour ) }`, { what } )', '.morning`, { what } )', /today, yesterday and before/ ],
	[ 'days', 'brain/Reading.ts', 'settled: [ before( p.time.day - 2 ), before( p.time.day - 1 ) ]', 'settled: [ before( p.time.day - 1 ), before( p.time.day ) ]', /no day rewrites/ ],
	[ 'days', 'brain/Reading.ts', 'settled: [ before( p.time.day - 2 ), before( p.time.day - 1 ) ]', 'settled: [ before( p.time.day - 1 ), before( p.time.day - 1 ) ]', /counted off the day before/ ],
	[ 'days', 'brain/Reading.ts', '( earlier ? 1 : 0 ) + ( days.some(', '( days.some(', /the days grown old/ ],
	[ 'old', MEMORY, 'this.read( line, true )', 'this.read( line )', /by the days' numbers alone/ ],
	[ 'lines', MEMORY, 'if ( now !== stretch ) close();', '', /another part of the day/ ],
	[ 'lines', MEMORY, 'const key = `${ now } ${ flow.key }`', 'const key = `${ i } ${ flow.key }`', /another's trips/ ],
	[ 'lines', MEMORY, '			met = null;\n			close();\n', '			met = null;\n', /something else came between/ ],
	[ 'lines', MEMORY, 'return total( held ) === 0;', 'return true;', /not the same things/ ],
	[ 'lines', MEMORY, 'if ( held[ item ] < 0 ) return false;', '', /had before he took/ ],
	[ 'lines', MEMORY, '\'gone\' && someone ? \'goneWho\' : why', '\'gone\' ? \'gone\' : why', /someone who is no more/ ],
	[ 'old', MEMORY, '...lines[ i ].tied ?? lines[ i ].of,', '...lines[ i ].of,', /one stretch of taking and bringing/ ],
	[ 'old', 'sim/Sim.ts', '			if ( ! this.villager( id ) ) return false;\n			growOld', '			growOld', /died meanwhile/ ],
	[ 'old', 'sim/Sim.ts', 'v.recent.indexOf( last ) + 1', 'old.through', /and no more/ ],
	[ 'order', 'sim/Sim.ts', 'if ( this.results ) this.results.push( event );\n		else this.emit( event );', 'this.emit( event );', /doing it comes before/ ],
	[ 'order', 'sim/Sim.ts', '			advanceAction( this, v );\n			stepActivity( this, v );\n\n		}\n		for ( const e of results )', '\n		}\n		for ( const e of results )', /whoever built with him/ ],
	[ 'order', 'sim/activities.ts', 'if ( \'end\' in step && step.end === \'done\' ) finish( sim, body, doing, \'done\' );', '', /before it is done: the fire/ ],
	[ 'reasons', MEMORY, 'no longer marked|is not marked to', 'no longer marked', /mark wiped off while/ ],
	[ 'reasons', MEMORY, '/ sleeps in /', '/asleep/', /bed two chose/ ],
	[ 'lines', MEMORY, 'had.seconds += d.seconds;', '', /sat/ ],
	[ 'lines', MEMORY, '&& isDone( e ) ? e.since : e.tick', '&& isDone( e ) ? e.tick : e.tick', /slept/ ],
	[ 'lines', MEMORY, 'contentOf( d.e ) === contentOf( before.e ) ) groups.pop();', 'contentOf( d.e ) === contentOf( before.e ) ) {}', /what he did with them follows/ ],
	[ 'lines', MEMORY, '( isDone( e ) && ( this.t.isPerson( e.args.place ) || e.args.place === SEA ) )', 'isDone( e )', /walking is left out/ ],
	[ 'lines', MEMORY, ' || e.args.place === SEA ) )', ' ) )', /down to the sea is told/ ],
	[ 'strangers', MEMORY, '=> of.map( ( line ) => this.read( line ) )', '=> of.map( ( line ) => this.line( line.tick, line.what ) )', /a stranger in what happened/ ],
	[ 'strangers', MEMORY, 'news: () => text( this.lines( last.rest ) ) };', 'news: ( ( told ) => () => told )( text( this.lines( last.rest ) ) ) };', /in the order the page is read/ ],
	[ 'strangers', 'sim/agent.ts', 'v.id === body.id || body.knownNames.includes( v.id )', 'v.id === body.id', /once he knows the name/ ],
	[ 'lines', MEMORY, '[ /no longer marked|is not marked to/, \'unmarked\' ], ', '', /mark wiped off/ ],
	[ 'lines', 'brain/Reading.ts', 'does === \'withdraw\' || this.frozen ? 2', 'does === \'withdraw\' ? 2', /whatever he holds/ ],
	[ 'lines', 'brain/Reading.ts', 'this.frozen ? this.frozen[ id ]?.site === true : this.p', 'this.p', /a site when it was one/ ],
	[ 'world', 'sim/Sim.ts', 'if ( now.sky !== was.sky )', 'if ( false )', /the sky turning/ ],
	[ 'world', 'sim/Sim.ts', 'if ( now.wind !== was.wind )', 'if ( false )', /the wind turning/ ],
	[ 'world', MEMORY, 'to === OVERCAST ? \'overcast\' :', '', /the sky turning, as he tells it/ ],
	[ 'world', 'sim/senses.ts', '|| tick - last < AWAY ', '', /away for less/ ],
	[ 'world', 'sim/senses.ts', 'theirs > Math.max( own, 0 )', 'theirs > 0 || own > 0', /was walked up to/ ],
	[ 'world', 'sim/senses.ts', 'theirs > Math.max( own, 0 )', 'theirs > 0', /one who came home/ ],
	[ 'world', 'sim/senses.ts', '< AWAY || ! isAware( v ) ) continue;', '< AWAY ) continue;', /asleep/ ],
	[ 'old', MEMORY, '< MEMORY_MOST[ by ] ) return null;', '< 0 ) return null;', /not full/ ],
	[ 'old', MEMORY, '> MEMORY_OLD[ by ] ) break;', '> Infinity ) break;', /the oldest of it alone/ ],
	[ 'old', MEMORY, 'if ( reach >= stays[ i ] ) continue;', '', /what stays reads as it did/ ],
	[ 'old', MEMORY, 'text: this.column( earlier, ', 'text: this.column( \'\', ', /what was told before goes with them/ ],
	[ 'old', 'brain/Reading.ts', 't.self( true )', 't.self()', /what he wrote of himself alone/ ],
	[ 'old', 'sim/mind.ts', 'body.recent.splice( 0, through );', '', /takes the place/ ],
	[ 'old', 'sim/mind.ts', 'return long && `a telling ${ long }`;', 'return null;', /too long changes nothing/ ],
	[ 'old', 'sim/mind.ts', 'typeof text !== \'string\' || text.trim() === \'\'', 'typeof text !== \'string\'', /blank changes nothing/ ],
	[ 'old', 'sim/Sim.ts', '|| this.state.systems.clock.tick < v.wake.retellAfter', '', /no sooner than/ ],
	[ 'old', 'sim/senses.ts', 'if ( ! sim.agent?.retell ) forget( v );', 'forget( v );', /nothing is forgotten/ ],
	[ 'old', 'sim/length.ts', 'language.startsWith( \'zh\' ) ? \'characters\' : \'words\'', '\'characters\'', /counted in words \(en\)/ ],
	[ 'body', MEMORY, 'while ( from > 0 && ! planned( chapters[ from ] ) ) from --;', '', /since the plan was made/ ],
	[ 'body', MEMORY, 'let from = chapters.length - 1;', 'let from = 0;', /nothing from before it/ ],
	[ 'body', MEMORY, 'planned( c ) ? \'ask.planned\' : \'ask.kept\'', '\'ask.planned\'', /left the plan as it was/ ],
	[ 'body', MEMORY, 'recent[ i + 1 ].event.kind !== \'thought\'; i ++', '[ \'said\', \'planned\' ].includes( recent[ i + 1 ].event.kind ); i ++', /words nobody heard before it/ ],
	[ 'body', MEMORY, '...c.thought === undefined ? [] : [', '...true ? [] : [', /made its plan/ ],
];

const ADULTS = [ { sex: 'male', age: 30 }, { sex: 'female', age: 30 }, { sex: 'male', age: 30 } ];

/** A game of `n` grown islanders who know each other by name, with no agent, their landings forgotten. */
function game( m, n = 1, language = 'zh-CN' ) {

	const sim = m.newGame( input, { seed: 3, language, bodies: ADULTS.slice( 0, n ) } );
	for ( const v of sim.state.villagers ) v.recent = [];
	acquaint( sim );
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
function thinker( m, language = 'zh-CN' ) {

	const sim = game( m, 2, language ), [ v, w ] = sim.state.villagers;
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

// (a line begins with its day: today, yesterday, or an older day's number)
const WHEN = /^(第\d+天 \S+ |今天 \S+ |昨天 \S+ |Day \d+, [a-z ]+\. |(Today before dawn|Early this morning|This morning|Today at midday|This afternoon|This evening|Tonight|Yesterday before dawn|Early yesterday morning|Yesterday morning|Yesterday at midday|Yesterday afternoon|Yesterday evening|Last night)\. )/;
const lines = ( text ) => text.split( '\n' ).filter( ( line ) => WHEN.test( line ) );
const DATED = /^(第\d+天 |Day \d+, )/;
/** a line without its day and part of the day */
const bare = ( line ) => line.replace( WHEN, '' );
/** the lines of the memory and of the news in what the mind reads */
function told( { kept, prompt }, language = 'zh-CN' ) {

	const [ page, news = '' ] = prompt.split( language === 'en' ? '# Just now\n' : '# 刚才\n' );
	// (the first row of what he perceives now is the day in English too)
	assert.deepEqual( lines( page.replace( /# Now\n\n.*\n/, '' ) ), [], 'nothing that happened is told between the memory and the news' );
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
			// (a memory with nothing in it is one block that says so, and no beginning yet)
			asked.push( { kept: told( p ).memory.length > 0 ? p.kept : [], ...told( p ) } );
			await ask();
			// (a step ends while it thinks, right after one it has read)
			step( 100 + n );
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
		for ( let n = 0; n < 6; n ++ ) for ( const words of [ `事${ n }一`, `事${ n }二`, `话${ n }`, `${ 30 + 2 * n }块`, `${ 100 + n }块` ] ) assert.equal( has( every, words ), 1, `${ words } is told once` );
		return `${ asked.length } thoughts, ${ every.length } lines`;

	},

	async days( m ) {

		// (the hours of a day's seven parts, and how each is told on its day, the day after and later)
		const HOURS = [ 2, 5.5, 8, 12, 15, 18, 21 ];
		const WORDS = {
			'zh-CN': [ [ '今天 天亮前', '今天 清早', '今天 上午', '今天 中午', '今天 下午', '今天 傍晚', '今天 夜里' ], [ '昨天 天亮前', '昨天 清早', '昨天 上午', '昨天 中午', '昨天 下午', '昨天 傍晚', '昨天 夜里' ], ( d ) => [ '天亮前', '清早', '上午', '中午', '下午', '傍晚', '夜里' ].map( ( part ) => `第${ d }天 ${ part }` ) ],
			en: [ [ 'Today before dawn.', 'Early this morning.', 'This morning.', 'Today at midday.', 'This afternoon.', 'This evening.', 'Tonight.' ], [ 'Yesterday before dawn.', 'Early yesterday morning.', 'Yesterday morning.', 'Yesterday at midday.', 'Yesterday afternoon.', 'Yesterday evening.', 'Last night.' ], ( d ) => [ 'before dawn', 'early morning', 'morning', 'midday', 'afternoon', 'evening', 'night' ].map( ( part ) => `Day ${ d }, ${ part }.` ) ],
		};
		let read = 0;
		for ( const language of [ 'zh-CN', 'en' ] ) {

			const sim = game( m, 2, language ), [ v, w ] = sim.state.villagers, clock = sim.state.systems.clock, at = ( d, hour ) => m.tickAt( d, hour * 60, clock.startHour );
			const [ today, yesterday, before ] = WORDS[ language ], said = ( d, h ) => language === 'en' ? `${ w.name } said to me, "d${ d }h${ h }"` : `${ w.name }对我说：“d${ d }h${ h }”`;
			const hears = ( d, h ) => v.recent.push( { event: { kind: 'said', tick: at( d, HOURS[ h ] ), who: w.id, n: 0, words: `d${ d }h${ h }`, to: [ v.id ], heard: [ v.id ] } } );
			// three days heard through and thought over, then one thing more
			for ( const d of [ 3, 4, 5 ] ) HOURS.forEach( ( _, h ) => hears( d, h ) );
			v.recent.push( { event: { kind: 'thought', tick: at( 5, 21.5 ), who: v.id, unread: 0 } } );
			v.recent.push( { event: { kind: 'said', tick: at( 5, 22 ), who: w.id, n: 0, words: 'd5h7', to: [ v.id ], heard: [ v.id ] } } );
			const on = ( d ) => {

				clock.tick = at( d, 23 );
				const page = m.wordsReading.write( m.perceive( sim, v ) );
				read ++;
				return { page, ...told( page, language ) };

			};
			const days = ( when ) => [ 3, 4, 5 ].flatMap( ( d, i ) => HOURS.map( ( _, h ) => `${ when[ i ][ h ] } ${ said( d, h ) }` ) );
			const fifth = on( 5 ), sixth = on( 6 ), seventh = on( 7 ), eighth = on( 8 );
			for ( const [ now, when, news, why ] of [
				[ fifth, [ before( 3 ), yesterday, today ], today[ 6 ], 'on the day' ],
				[ sixth, [ before( 3 ), before( 4 ), yesterday ], yesterday[ 6 ], 'the day after' ],
				[ seventh, [ before( 3 ), before( 4 ), before( 5 ) ], before( 5 )[ 6 ], 'two days after' ],
				[ eighth, [ before( 3 ), before( 4 ), before( 5 ) ], before( 5 )[ 6 ], 'three days after' ],
			] ) assert.deepEqual( [ ...now.memory, ...now.news ], [ ...days( when ), `${ news } ${ said( 5, 7 ) }` ], `a line tells its day as today, yesterday and before that by its number (${ why }, ${ language })` );
			// what no day rewrites: the days before yesterday, a block a line
			for ( const [ was, now ] of [ [ fifth, sixth ], [ sixth, seventh ], [ seventh, eighth ] ] ) {

				assert.equal( now.page.settled[ 0 ], was.page.settled[ 1 ], `what was counted off the day before is counted off first (${ language })` );
				assert.deepEqual( now.page.kept.slice( 0, now.page.settled[ 0 ] ), was.page.kept.slice( 0, was.page.settled[ 1 ] ), `what was counted off no day rewrites (${ language })` );

			}
			assert.deepEqual( [ fifth, sixth, seventh, eighth ].map( ( now ) => now.page.settled ), [ [ 0, 7 ], [ 7, 14 ], [ 14, 21 ], [ 21, 21 ] ], `the lines of the days before yesterday are counted off, and those that were so the day before (${ language })` );
			// the days grown old stand first of it, a block of their own
			v.mind.earlier = { text: language === 'en' ? 'We talked.' : '我们说过话。', from: 1, to: 2 };
			assert.deepEqual( on( 6 ).page.settled, [ 8, 15 ], `the days grown old are counted off with them (${ language })` );

		}
		return `${ read } pages over four days, 7 parts of the day in two languages`;

	},

	async lines( m ) {

		let cases = 0;
		for ( const language of [ 'zh-CN', 'en' ] ) {

			const zh = language === 'zh-CN', sim = m.newGame( input, { seed: 3, bodies: ADULTS, language, names: zh ? { player: '岛主', people: '岛民', island: '蓬莱' } : { player: 'Chief', people: 'islanders', island: 'Penglai' } } ), [ v, w, x ] = sim.state.villagers;
			[ v, w, x ].forEach( ( one, i ) => one.name = ( zh ? [ '石头', '小禾', '阿凯' ] : [ 'Rock', 'Ruth', 'Tom' ] )[ i ] );
			acquaint( sim );
			const fire = placeFirst( sim, 'campfire' ).id, chest = placeFirst( sim, 'chest' ).id, bed = placeFirst( sim, 'bed' ).id, built = ( id ) => sim.state.buildings.find( ( b ) => b.id === id ).worked = m.buildingKind( id.replace( /\d+$/, '' ) ).work;
			const pines = sim.resources.list.filter( ( r ) => r.kind === 'pine' ).map( ( r ) => r.id ), day = ( d, hour ) => m.tickAt( d, hour * 60, sim.state.systems.clock.startHour );
			// (the game says when it is; what happens is told to all who are to know of it)
			let at = day( 5, 8 );
			const tell = ( v_, e ) => {

				const event = { tick: at, ...e }, names = m.namesOf( sim, event );
				v_.recent.push( { event: names ? { ...event, names } : event } );

			};
			const did = ( does, args = {}, more = {} ) => tell( v, { kind: 'finished', who: v.id, does, args, outcome: 'done', since: at - 60, ...more } );
			const pick = ( n, bagged = n ) => did( 'harvest', { way: 'gather', place: 'shrub' }, { got: n, changed: { branch: bagged } } ), stone = ( n ) => did( 'harvest', { way: 'gather', place: 'stone' }, { got: n, changed: { stone: n } } );
			const bring = ( does, place, items ) => did( does, { place, item: Object.keys( items )[ 0 ] }, { changed: Object.fromEntries( Object.entries( items ).map( ( [ item, n ] ) => [ item, - n ] ) ) } );
			const walk = ( place, more ) => did( 'approach', { place }, more ), sit = ( hours, more ) => did( 'repose', {}, { since: at - hours * HOUR, ...more } );
			const theirs = ( who, action, place, moved ) => tell( v, { kind: 'outcome', who, call: { tool: 'do', args: { place, action } }, outcome: 'done', result: { ok: true }, moved: { [ who ]: moved } } );
			const said = ( who, words, to = [ v.id ] ) => tell( v, { kind: 'said', who, n: 0, words, to, heard: [ v.id ] } );
			const failed = ( does, args, reason ) => did( does, args, { outcome: 'failed', reason } );
			const read = () => told( m.wordsReading.write( m.perceive( sim, v ) ), language ).news;
			/** what happened, as he tells it: without the day where it is the fifth's morning */
			const reads = ( why, happens, inChinese, inEnglish ) => {

				v.recent = [];
				at = day( 5, 8 );
				happens();
				assert.deepEqual( read().map( ( line ) => line.replace( zh ? '第5天 上午 ' : 'Day 5, morning. ', '' ) ), zh ? inChinese : inEnglish, `${ why } (${ language })` );
				cases ++;

			};
			reads( 'the same trip again and again is one line, what was taken and brought away with it', () => {

				for ( const n of [ 4, 5, 3 ] ) {

					walk( 'shrub' ); pick( n ); walk( chest ); bring( 'deliver', chest, { branch: n } );

				}

			}, [ '我在灌木丛那儿捡了12根树枝，搬到了要做箱子的地方。' ], [ 'I picked up 12 branches by the bushes and carried them to the spot marked for the chest.' ] );
			reads( 'things from two places brought to one', () => {

				pick( 2 ); stone( 1 ); bring( 'deliver', fire, { branch: 2 } ); bring( 'deliver', fire, { stone: 1 } );

			}, [ '我在灌木丛那儿捡了2根树枝，在石堆那儿捡了1块石头，搬到了要搭火堆的地方。' ], [ 'I picked up 2 branches by the bushes, picked up a rock from the rock pile, and carried them to the spot marked for the campfire.' ] );
			reads( 'one thing is "it"', () => {

				pick( 1 ); bring( 'deliver', chest, { branch: 1 } );

			}, [ '我在灌木丛那儿捡了1根树枝，搬到了要做箱子的地方。' ], [ 'I picked up a branch by the bushes and carried it to the spot marked for the chest.' ] );
			reads( 'what was brought is not the same things as were taken: told apart', () => {

				pick( 6 ); bring( 'deliver', chest, { branch: 4 } );

			}, [ '我在灌木丛那儿捡了6根树枝。', '我把4根树枝搬到了要做箱子的地方。' ], [ 'I picked up 6 branches by the bushes.', 'I carried 4 branches to the spot marked for the chest.' ] );
			reads( 'a new line where something else came between', () => {

				pick( 2 ); said( w.id, 'x' ); pick( 3 );

			}, [ '我在灌木丛那儿捡了2根树枝。', '小禾对我说：“x”', '我在灌木丛那儿捡了3根树枝。' ], [ 'I picked up 2 branches by the bushes.', 'Ruth said to me, "x"', 'I picked up 3 branches by the bushes.' ] );
			reads( 'what he had before he took any is not what he took', () => {

				bring( 'deliver', chest, { branch: 6 } ); pick( 6 ); said( w.id, 'x' ); bring( 'deliver', fire, { branch: 4 } ); pick( 4 ); bring( 'deliver', fire, { branch: 4 } ); pick( 4 );

			}, [ '我把6根树枝搬到了要做箱子的地方。', '我在灌木丛那儿捡了6根树枝。', '小禾对我说：“x”', '我把8根树枝搬到了要搭火堆的地方。', '我在灌木丛那儿捡了8根树枝。' ], [ 'I carried 6 branches to the spot marked for the chest.', 'I picked up 6 branches by the bushes.', 'Ruth said to me, "x"', 'I carried 8 branches to the spot marked for the campfire.', 'I picked up 8 branches by the bushes.' ] );
			reads( 'a new line where another part of the day began', () => {

				pick( 2 ); at = day( 5, 11.5 ); pick( 3 );

			}, [ '我在灌木丛那儿捡了2根树枝。', '第5天 中午 我在灌木丛那儿捡了3根树枝。' ], [ 'I picked up 2 branches by the bushes.', 'Day 5, midday. I picked up 3 branches by the bushes.' ] );
			reads( 'another\'s trips are one line for each and each place, whatever else goes on', () => {

				theirs( w.id, 'put', chest, { branch: - 14 } ); theirs( x.id, 'put', chest, { branch: - 1 } ); said( w.id, 'x' ); pick( 1 ); theirs( w.id, 'put', chest, { branch: - 2 } ); theirs( w.id, 'put', chest, { stone: - 1 } );

			}, [ '小禾把16根树枝、1块石头搬到了要做箱子的地方。', '阿凯把1根树枝搬到了要做箱子的地方。', '小禾对我说：“x”', '我在灌木丛那儿捡了1根树枝。' ], [ 'Ruth carried 16 branches and a rock to the spot marked for the chest.', 'Tom carried a branch to the spot marked for the chest.', 'Ruth said to me, "x"', 'I picked up a branch by the bushes.' ] );
			// (a site told as a site once it stands)
			reads( 'a place is told as it was then: a site when it was one', () => {

				bring( 'deliver', chest, { branch: 2 } ); did( 'construct', { place: chest } ); built( chest ); built( fire ); tell( v, { kind: 'built', building: chest, of: 'chest' } );

			}, [ '我把2根树枝搬到了要做箱子的地方。', '我在做箱子。', '箱子做好了。' ], [ 'I carried 2 branches to the spot marked for the chest.', 'I worked on the chest for a while.', 'The chest was built.' ] );
			reads( 'what others do with a store and a fire, and give', () => {

				theirs( w.id, 'put', chest, { branch: - 24 } ); theirs( w.id, 'take', chest, { coconut: 1 } ); theirs( w.id, 'feed', fire, { branch: - 2 } );
				tell( v, { kind: 'gave', who: w.id, to: v.id, item: 'coconut', count: 1 } ); tell( v, { kind: 'gave', who: w.id, to: x.id, item: 'coconut', count: 1 } );

			}, [ '小禾往箱子里放了24根树枝。', '小禾从箱子里拿了1个椰子。', '小禾给火堆添了2根树枝。', '小禾给了我1个椰子。', '小禾给了阿凯1个椰子。' ], [ 'Ruth put 24 branches in the chest.', 'Ruth took a coconut from the chest.', 'Ruth put 2 branches on the campfire.', 'Ruth gave me a coconut.', 'Ruth gave Tom a coconut.' ] );
			reads( 'what he took and put where', () => {

				did( 'withdraw', { place: chest, item: 'coconut' }, { changed: { coconut: 1 } } ); did( 'consume', { item: 'coconut', use: 'drink' }, { changed: { coconut: - 1 } } );
				did( 'lift', { place: 'ground', item: 'stone' }, { changed: { stone: 2 } } ); bring( 'unload', 'ground', { stone: 2 } );
				did( 'consume', { item: 'coconut', use: 'drink' }, { changed: { coconut: - 1 } } ); did( 'consume', { item: 'coconut', use: 'drink' }, { changed: { coconut: - 1 } } );
				did( 'harvest', { way: 'gather', place: 'palm' }, { got: 3, changed: { coconut: 3 } } ); bring( 'deposit', chest, { coconut: 3 } );
				did( 'trail', { place: w.id } );
				pick( 2 ); bring( 'fuel', fire, { branch: 2 } );

			}, [ '我从箱子里拿了1个椰子。', '我喝了1个椰子。', '我捡起了地上放着的2块石头，放在了地上。', '我喝了2个椰子。', '我在椰子树上摘了3个椰子，放进了箱子里。', '我跟着小禾走了一段。', '我在灌木丛那儿捡了2根树枝，给火堆添上了。' ],
			[ 'I took a coconut from the chest.', 'I drank from a coconut.', 'I picked up 2 rocks that were lying on the ground and put them down.', 'I drank from 2 coconuts.', 'I picked 3 coconuts from the coconut tree and put them in the chest.', 'I followed Ruth for a while.', 'I picked up 2 branches by the bushes and put them on the campfire.' ] );
			reads( 'a tree is felled, and two', () => {

				did( 'harvest', { way: 'fell', place: pines[ 0 ] }, { got: 3 } ); said( w.id, 'x' ); did( 'harvest', { way: 'fell', place: pines[ 0 ] }, { got: 3 } ); did( 'harvest', { way: 'fell', place: pines[ 1 ] }, { got: 2 } );

			}, [ '我砍倒了一棵松树，砍成了3根木头。', '小禾对我说：“x”', '我砍倒了2棵松树，砍成了5根木头。' ], [ 'I cut down a pine tree and got 3 logs.', 'Ruth said to me, "x"', 'I cut down 2 pine trees and got 5 logs.' ] );
			reads( 'how long he sat, all together', () => {

				at = day( 5, 7.5 ); sit( 0.4 ); at = day( 5, 9 ); sit( 1.2 ); at = day( 5, 10 ); sit( 1, { outcome: 'interrupted', reason: 'chose approach shrub' } ); said( w.id, 'x' ); sit( 0.5 );

			}, [ '我坐了3小时。', '小禾对我说：“x”', '我坐了一会儿。' ], [ 'I sat for 3 hours.', 'Ruth said to me, "x"', 'I sat for a while.' ] );
			reads( 'walking is left out, but for going over to someone', () => {

				walk( 'shrub' ); walk( chest ); walk( w.id ); walk( x.id, { outcome: 'interrupted', reason: 'chose approach shrub' } );

			}, [ '我去了小禾那儿。' ], [ 'I went over to Ruth.' ] );
			reads( 'down to the sea is told, as it is done and as it is not', () => {

				walk( 'sea' ); walk( 'sea', { outcome: 'interrupted', reason: 'chose approach shrub' } ); failed( 'approach', { place: 'sea' }, 'no way to sea' );

			}, [ '我去了海边。', '我想去海边，可是过不去。' ], [ 'I went down to the sea.', 'I tried to go down to the sea, but I couldn\'t get there.' ] );
			reads( 'going over to someone is left out where what he did with them follows', () => {

				walk( w.id ); bring( 'hand', w.id, { coconut: 1 } ); walk( x.id ); bring( 'hand', w.id, { coconut: 1 } );

			}, [ '我给了小禾1个椰子。', '我去了阿凯那儿。', '我给了小禾1个椰子。' ], [ 'I gave Ruth a coconut.', 'I went over to Tom.', 'I gave Ruth a coconut.' ] );
			reads( 'what could not be done, and why; a mark wiped off', () => {

				failed( 'approach', { place: 'palm' }, 'nothing to go to for palm' ); failed( 'approach', { place: w.id }, 'no way to v2' ); failed( 'harvest', { way: 'gather', place: 'shrub' }, 'nothing left to gather at shrub:1,2' ); failed( 'harvest', { way: 'gather', place: 'shrub' }, 'nothing left to gather at shrub:3,4' );
				failed( 'harvest', { way: 'gather', place: 'stone' }, 'cannot carry another stone' ); failed( 'harvest', { way: 'fell', place: pines[ 0 ] }, `${ pines[ 0 ] } is no longer marked` );
				failed( 'deposit', { place: chest, item: 'branch' }, 'chest1 is full' ); failed( 'hand', { place: w.id, item: 'stone' }, 'v2 cannot carry that much more' ); failed( 'lift', { place: 'ground', item: 'branch' }, 'the branch on the ground is gone' );
				failed( 'deliver', { place: bed, item: 'log' }, 'bed1 needs no more log' ); failed( 'construct', { place: chest }, 'chest1 is built' ); failed( 'repose', {}, 'whatever' );

			}, [ '我想去椰子树那儿，可是已经没有了。', '我想去小禾那儿，可是过不去。', '我想捡树枝，可是已经没有了。', '我想捡石头，可是拿不动了。', '我想砍那棵松树，可是记号已经抹掉了。', '我想把树枝放进箱子里，可是放不下了。', '我想把石头给小禾，可是小禾拿不动了。', '我想捡起地上放着的树枝，可是树枝已经不在了。', '我想把木头搬到要搭床的地方，可是已经够了。', '我想做箱子，可是已经做好了。', '我想坐下，可是没做成。' ],
			[ 'I tried to go to the coconut tree, but there were none left.', 'I tried to go over to Ruth, but I couldn\'t get there.', 'I tried to pick up branches, but there were none left.', 'I tried to pick up rocks, but I couldn\'t carry any more.', 'I tried to cut down the pine tree, but the mark had been wiped off.', 'I tried to put the branches in the chest, but there was no room.', 'I tried to give Ruth the rocks, but Ruth couldn\'t carry any more.', 'I tried to pick up the branches lying on the ground, but they were no longer there.', 'I tried to carry the logs to the spot marked for the bed, but there were enough already.', 'I tried to build the chest, but it was already built.', 'I tried to sit down, but I couldn\'t.' ] );
			const off = { outcome: 'interrupted', reason: 'chose approach shrub' };
			reads( 'what he left off halfway', () => {

				did( 'harvest', { way: 'gather', place: 'shrub' }, off ); did( 'construct', { place: bed }, off ); did( 'trail', { place: w.id }, off );

			}, [ '我正捡树枝，做到一半停下了。', '我正搭床，做到一半停下了。', '我跟着小禾走了一段。' ], [ 'I stopped halfway through picking up branches.', 'I stopped halfway through building the bed.', 'I followed Ruth for a while.' ] );
			reads( 'who said what to whom', () => {

				said( w.id, 'a', [ v.id, x.id ] ); said( w.id, 'b', [ x.id ] ); tell( v, { kind: 'said', who: w.id, n: 0, words: 'c', to: [ v.id ], all: true, heard: [ v.id ] } ); tell( v, { kind: 'said', who: 'player', n: 0, words: 'd', to: [ v.id, w.id ], all: true, heard: [ v.id ] } );
				tell( v, { kind: 'said', who: v.id, n: 0, words: 'e', to: [ w.id ], heard: [ w.id ], missed: [ x.id ] } ); tell( v, { kind: 'unsaid', who: v.id, words: 'f', to: [ w.id ] } ); tell( v, { kind: 'unsaid', who: v.id, words: 'g', to: [ x.id ] } ); tell( v, { kind: 'said', who: 'player', n: 0, to: [ v.id ], heard: [ v.id ] } );

			}, [ '小禾对我和阿凯说：“a”', '小禾对阿凯说：“b”', '小禾对大家说：“c”', '岛主对大家说：“d”', '我对小禾说：“e”阿凯离得远，没听见。', '我想对小禾说：“f”，可是她离得远，没听见。', '我想对阿凯说：“g”，可是他离得远，没听见。', '岛主叫了我一声。' ],
			[ 'Ruth said to me and Tom, "a"', 'Ruth said to Tom, "b"', 'Ruth said to everyone, "c"', 'Chief said to everyone, "d"', 'I said to Ruth, "e" Tom was too far away to hear.', 'I tried to say to Ruth, "f" but Ruth was too far away to hear.', 'I tried to say to Tom, "g" but Tom was too far away to hear.', 'Chief called my name.' ] );
			reads( 'what happens on the island', () => {

				for ( const one of [ w, x ] ) tell( v, { kind: 'landed', who: one.id } );
				tell( v, { kind: 'placed', building: bed, of: 'bed' } ); tell( v, { kind: 'started', building: fire, of: 'campfire', supply: 'fuel' } ); tell( v, { kind: 'low', building: fire, of: 'campfire', supply: 'fuel', hours: 1 } ); tell( v, { kind: 'stopped', building: fire, of: 'campfire', supply: 'fuel' } );
				tell( v, { kind: 'marked', place: pines[ 0 ], action: 'fell' } ); tell( v, { kind: 'unmarked', place: pines[ 0 ], action: 'fell', done: false } ); tell( v, { kind: 'unmarked', place: pines[ 0 ], action: 'fell', done: true } );
				tell( v, { kind: 'died', who: w.id, age: 30, cause: 'dehydration' } ); tell( v, { kind: 'died', who: x.id, age: 80, cause: 'old-age' } ); tell( v, { kind: 'overran', who: v.id } );

			}, [ '我看见了小禾和阿凯。', '岛主想搭一张床，划好了地方。', '火堆烧起来了。', '火堆的柴快烧完了，撑不到1小时。', '火堆灭了。', '岛主在一棵松树上做了记号，想把它砍了。', '岛主把松树上的记号抹掉了。', '做了记号的那棵松树砍倒了。', '小禾死了，是渴死的。', '阿凯老死了。', '我想改今天的规划，可是写得太长，没改成。' ],
			[ 'I saw Ruth and Tom.', 'Chief marked out a spot for a bed.', 'The campfire started burning.', 'The campfire was running low, with less than an hour of wood left.', 'The campfire went out.', 'Chief marked a pine tree to be cut down.', 'Chief wiped the mark off the pine tree.', 'The marked pine tree was cut down.', 'Ruth died of thirst.', 'Tom died of old age.', 'I tried to change today\'s plan, but what I wrote was too long.' ] );
			built( bed );
			reads( 'over to someone who is no more', () => failed( 'approach', { place: w.id }, `${ w.id } is gone` ), [ '我想去小禾那儿，可是小禾已经不在了。' ], [ 'I tried to go over to Ruth, but Ruth was no longer there.' ] );
			reads( 'a bed someone sleeps in', () => failed( 'doze', { place: bed }, `Ruth sleeps in ${ bed }` ), [ '我想在床上睡，可是有人占着。' ], [ 'I tried to sleep in the bed, but someone else was using it.' ] );
			reads( 'he slept: told when he fell asleep, before what happened meanwhile', () => {

				at = day( 5, 23 ); tell( v, { kind: 'state', who: v.id, state: 'chilled', on: true } ); at = day( 6, 5 ); did( 'doze', { place: bed }, { since: day( 5, 22 ) } );
				at = day( 6, 23 ); did( 'doze', { place: 'ground' }, { since: day( 6, 22.5 ) } ); at = day( 6, 23.5 ); did( 'doze', { place: 'ground' }, { since: day( 6, 23 ), outcome: 'interrupted', reason: 'chose approach shrub' } );

			}, [ '第5天 夜里 我在床上睡了7小时。', '第5天 夜里 我觉得有点冷。', '第6天 夜里 我在地上睡了一会儿。', '第6天 夜里 我睡到一半醒了。' ], [ 'Day 5, night. I slept in the bed for 7 hours.', 'Day 5, night. I started to feel a little cold.', 'Day 6, night. I slept on the ground for a while.', 'Day 6, night. I woke up halfway through my sleep.' ] );
			// what he holds when he reads it, and what more there is by then
			v.recent = [];
			failed( 'deposit', { place: chest, item: 'branch' }, 'chest1 is full' ); failed( 'fuel', { place: fire, item: 'branch' }, 'campfire1 has no room for another branch' );
			const before = read();
			v.bag = { coconut: 1, branch: 1, log: 1 };
			placeFirst( sim, 'chest' );
			placeFirst( sim, 'campfire' );
			assert.deepEqual( read().slice( - 2 ), before, 'a line reads the same whatever he holds, and whatever has been placed since' );

		}
		return `${ cases } things that happened, word for word`;

	},

	async strangers( m ) {

		for ( const [ language, first, later, words ] of [ [ 'zh-CN', '一个三十来岁、长头发的女人', '那个长头发的女人', [ ( who ) => `${ who }对我说：“a”`, ( who ) => `${ who }对我说：“b”`, ( who ) => `${ who }对我说：“c”` ] ], [ 'en', 'A woman in her thirties with long hair', 'The long-haired woman', [ ( who ) => `${ who } said to me, "a"`, ( who ) => `${ who } said to me, "b"`, ( who ) => `${ who } said to me, "c"` ] ] ] ) {

			const { v, w, read, ask, answer, says } = thinker( m, language ), short = ( { memory, news } ) => [ ...memory, ...news ].map( bare );
			v.knownNames = [];
			says( 'a' );
			says( 'b' );
			const alone = told( read(), language );
			await ask();
			await answer( [] );
			says( 'c' );
			const now = told( read(), language );
			// (the news stands after how things are now, where she is told of too)
			assert.deepEqual( [ now.memory.length, now.news.length ], [ 2, 1 ], 'two of them its memory, one the news' );
			assert.deepEqual( short( now ), [ words[ 0 ]( first ), words[ 1 ]( later ), words[ 2 ]( later ) ], `a stranger in what happened is told in full first and short after (${ language })` );
			assert.deepEqual( short( alone ), [ words[ 0 ]( later ), words[ 1 ]( later ) ], `what happened is told in the order the page is read, the news after how things are now (${ language })` );
			v.knownNames = [ w.id ];
			assert.deepEqual( short( told( read(), language ) ), words.map( ( one ) => one( w.name ) ), `once he knows the name, all that happened reads by it (${ language })` );

		}
		return 'three lines of a stranger in two languages, then by name';

	},

	async world( m ) {

		const sim = game( m, 2 ), [ v, w ] = sim.state.villagers, read = () => told( m.wordsReading.write( m.perceive( sim, v ) ) ).news.map( bare );
		// the sky and the wind as they are shown, over days in which nobody does anything
		const turned = { sky: [], wind: [] }, front = ( from, to, fromWind, toWind ) => {

			const { weather, clock } = sim.state.systems, last = weather.fronts.at( - 1 ), wind = ( level ) => ( { ...last.toWind, level } );
			weather.fronts = [ { start: clock.tick, end: clock.tick + 100, from, to, fromWind: wind( fromWind ), toWind: wind( toWind ) } ];
			weather.next = clock.tick + 86400;

		};
		const SKIES = [ [ 'fair', 'clear', '天晴了。' ], [ 'clear', 'fair', '云多起来了。' ], [ 'fair', 'cloudy', '云多起来了。' ], [ 'cloudy', 'fair', '云散了些。' ], [ 'fair', 'overcast', '天阴下来了。' ], [ 'overcast', 'cloudy', '云散了些。' ], [ 'cloudy', 'cloudy', null ] ];
		const WINDS = [ [ 'light', 'gentle', '起风了。' ], [ 'gentle', 'fresh', '风大了。' ], [ 'fresh', 'strong', '风大了。' ], [ 'strong', 'gentle', '风小了。' ], [ 'gentle', 'light', '风停了。' ], [ 'light', 'strong', '起风了。' ], [ 'strong', 'strong', null ] ];
		for ( const [ i, [ from, to, sky ] ] of SKIES.entries() ) {

			const [ fromWind, toWind, wind ] = WINDS[ i ];
			v.recent = [];
			sim.take();
			front( from, to, fromWind, toWind );
			sim.step( 49 );
			assert.ok( ! sim.take().some( ( e ) => e.kind === 'sky' || e.kind === 'wind' ), 'nothing before it shows' );
			sim.step( 100 );
			const events = sim.take(), kinds = ( kind ) => events.filter( ( e ) => e.kind === kind ).length;
			assert.equal( kinds( 'sky' ), sky ? 1 : 0, `the sky turning is told once, ${ from } to ${ to }` );
			assert.equal( kinds( 'wind' ), wind ? 1 : 0, `the wind turning is told once, ${ fromWind } to ${ toWind }` );
			const lines_ = read();
			assert.ok( ! sky || lines_.includes( sky ), `the sky turning, as he tells it: ${ sky } (${ lines_.join( ' / ' ) })` );
			assert.ok( ! wind || lines_.includes( wind ), `the wind turning, as he tells it: ${ wind } (${ lines_.join( ' / ' ) })` );
			turned.sky.push( sky );

		}
		// someone who walks back into sight
		const { clock } = sim.state.systems, home = { ...v.pos }, back = () => sim.take().filter( ( e ) => e.kind === 'returned' && e.to === v.id ).length;
		const comes = ( { away, theirs = 5, own = 0, asleep = false } ) => {

			sim.agent = null;
			v.action = null;
			standAt( sim, v, home, 0 );
			standAt( sim, w, home, 60 );
			sim.step( 1 );
			v.sighted[ w.id ] = clock.tick - away;
			sim.take();
			// (w has come `theirs` metres to where they see each other, v `own`)
			v.pos = { x: home.x, z: home.z };
			w.pos = { x: home.x + m.SIGHT - 1, z: home.z };
			v.prev = { x: v.pos.x - own, z: v.pos.z };
			w.prev = { x: w.pos.x + theirs, z: w.pos.z };
			if ( asleep ) v.action = { call: { tool: 'do', args: { place: 'ground', action: 'sleep' } } };
			const slept = ! m.isAware( v );
			assert.equal( slept, asleep, 'asleep or not, as meant' );
			m.seePeople( sim, v );
			return back();

		};
		assert.equal( comes( { away: m.AWAY - 10 } ), 0, 'someone away for less is not told' );
		assert.equal( comes( { away: m.AWAY } ), 1, 'someone who walks back into sight after half a day is told' );
		m.seePeople( sim, v );
		assert.equal( back(), 0, 'once' );
		assert.ok( read().includes( `${ w.name }回来了。` ), 'and as that' );
		assert.equal( comes( { away: m.AWAY, theirs: 0, own: 5 } ), 0, 'nor one who was walked up to' );
		assert.equal( comes( { away: m.AWAY, theirs: 1, own: 5 } ), 0, 'nor one who only paced about, to one who came home' );
		assert.equal( comes( { away: m.AWAY, asleep: true } ), 0, 'nor to one asleep' );
		delete v.sighted[ w.id ];
		w.prev = { x: w.pos.x + 5, z: w.pos.z };
		v.action = null;
		m.seePeople( sim, v );
		assert.equal( back(), 0, 'nor one never seen before' );
		return `${ SKIES.length } turns of the sky and the wind, someone back after half a day`;

	},

	async old( m ) {

		const sizes = [];
		for ( const language of [ 'zh-CN', 'en' ] ) {

			const zh = language === 'zh-CN', { sim, v, w, read, ask, answer } = thinker( m, language ), by = zh ? 'characters' : 'words', size = ( of ) => zh ? Array.from( of.join( '\n' ) ).length : of.join( ' ' ).split( /\s+/ ).length;
			const put = [];
			let reply = null;
			const brain = new m.Brain( { decide: () => Promise.reject( new Error( 'not asked' ) ), reading: m.wordsReading, write: ( request ) => new Promise( ( resolve, reject ) => put.push( request ) && ( reply = { resolve, reject } ) ) } );
			sim.agent.retell = ( p, who ) => who === v.id ? brain.retell( p, who ) : null;
			const retells = async ( text ) => {

				const { resolve, reject } = reply;
				reply = null;
				if ( text === null ) reject( Object.assign( new Error( 'refused' ), { statusCode: 401 } ) );
				else resolve( { calls: text === undefined ? [] : [ { tool: 'earlier', args: { text } } ], text: '', usage: { input: 0, cached: 0, stored: 0, output: 0 } } );
				await settle();
				await settle();

			};
			v.mind.self = [ zh ? '我怕黑。' : 'I am afraid of the dark.' ];
			v.attributes.strength = 70;
			const all = () => {

				const { memory, news } = told( read(), language );
				return [ ...memory, ...news ];

			};
			let n = 0;
			// (something said, and something another does twice with it in between, so a line's events
			// stand among those of the lines after it)
			const chest = placeFirst( sim, 'chest' ).id;
			const fill = ( upTo ) => {

				while ( size( all() ) < upTo ) {

					const tick = sim.state.systems.clock.tick, words = `${ n ++ }`.padEnd( 3, ' ' ) + ( zh ? '说了好长的一句话。'.repeat( 9 ) : 'and so it went on for quite a while. '.repeat( 8 ).trim() );
					const theirs = () => sim.state.villagers[ 0 ].recent.push( { event: { kind: 'outcome', tick, who: w.id, call: { tool: 'do', args: { place: chest, action: 'put' } }, outcome: 'done', result: { ok: true }, moved: { [ w.id ]: { branch: - 1 } }, names: { [ chest ]: { kind: 'chest', site: true } } } } );
					if ( n % 5 === 1 ) theirs();
					sim.emit( { kind: 'said', tick, who: w.id, n: 0, words, to: [ 'player' ], heard: [ v.id ] } );
					if ( n % 5 === 4 ) theirs();
					sim.step( 900 );

				}

			};
			const most = m.MEMORY_MOST[ by ], half = m.MEMORY_OLD[ by ];
			fill( most * 0.9 );
			// (walks, which are kept and make no line: more than one without a mind keeps)
			for ( let i = 0; i <= m.RECENT_STEPS; i ++ ) sim.emit( { kind: 'finished', tick: sim.state.systems.clock.tick, who: v.id, does: 'approach', args: { place: 'shrub' }, outcome: 'done', since: 0 } );
			await ask();
			await answer( [] );
			assert.equal( put.length, 0, `a memory not full is not told again, English counted in words (${ language })` );
			assert.ok( v.recent.length > 0 && all().some( ( line ) => line.includes( zh ? '“0 ' : '"0 ' ) ), 'nothing is forgotten meanwhile' );
			fill( most * 1.02 );
			assert.equal( put.length, 0, 'nor before he has thought' );
			await ask();
			await answer( [ { tool: 'plan', args: { text: zh ? '歇着。' : 'Rest.' } } ] );
			assert.equal( put.length, 1, `once it is full, the oldest is told again, English counted in words (${ language })` );
			const page = put[ 0 ].prompt, was = all(), given = lines( page );
			assert.deepEqual( [ put[ 0 ].kept, Object.keys( put[ 0 ].tools ) ], [ [], [ 'earlier' ] ], 'a question of its own with one tool' );
			assert.deepEqual( [ ...page.matchAll( /^# (.+)$/gm ) ].map( ( x ) => x[ 1 ] ), zh ? [ '记忆', '自我', '刚才' ] : [ 'Memory', 'Self', 'Just now' ], 'it reads its memory, itself and what is asked, no more' );
			assert.deepEqual( given.map( bare ), was.slice( 0, given.length ).map( bare ), 'the oldest of it, word for word' );
			// (what it retells is read long after: no line of it says today or yesterday)
			assert.ok( was.slice( 0, given.length ).some( ( line ) => ! DATED.test( line ) ) && given.every( ( line ) => DATED.test( line ) ), `what grows old is put by the days' numbers alone (${ given[ 0 ] })` );
			assert.ok( size( given ) <= half && size( given ) > half * 0.5, `the oldest of it alone, as much as is told at once (${ size( given ) } of ${ size( was ) })` );
			assert.ok( page.includes( v.mind.self[ 0 ] ) && ! page.includes( zh ? '力气' : 'strong' ), 'what he wrote of himself alone, not what the game says of him' );
			// text that cannot be used: nothing goes, and it is asked no sooner than a game hour after
			const wrong = [ [ undefined, 'no text' ], [ ' \n', 'a blank' ], [ ( zh ? '字' : 'word ' ).repeat( m.RETOLD_MOST[ by ] + 1 ), 'one too long' ], [ null, 'no answer' ] ];
			for ( const [ text, what ] of wrong ) {

				const count = v.recent.length, asked = put.length;
				sim.take();
				await retells( text );
				assert.deepEqual( [ v.mind.earlier, v.recent.length ], [ null, count ], `${ what } changes nothing` );
				assert.deepEqual( sim.take().filter( ( e ) => e.kind === 'unanswered' ).map( ( e ) => e.line ), [ 'retell' ], 'and is told of for the record' );
				await ask();
				await answer( [] );
				assert.equal( put.length, asked, 'it is asked again no sooner than a game hour after' );
				sim.step( 3600 );
				await ask();
				await answer( [] );
				assert.equal( put.length, asked + 1, 'and then it is' );

			}
			// the text: it takes the place of what it read; what happened meanwhile stays
			const latest = lines( put.at( - 1 ).prompt );
			sim.emit( { kind: 'said', tick: sim.state.systems.clock.tick, who: w.id, n: 0, words: 'meanwhile', to: [ 'player' ], heard: [ v.id ] } );
			const whole = all();
			await retells( zh ? '头几天我们说了好多话。' : 'We talked a lot in the first days.' );
			assert.deepEqual( all(), whole.slice( latest.length ), 'what it wrote takes the place of what it read, and what stays reads as it did' );
			const { from, to } = v.mind.earlier, text = m.wordsReading.write( m.perceive( sim, v ) ).kept[ 0 ];
			assert.ok( from === 1 && to >= 1 && text.startsWith( zh ? `# 记忆\n\n从前（第1天${ to > 1 ? `到第${ to }天` : '' }）：头几天` : `# Memory\n\nEarlier (Day 1${ to > 1 ? ` to Day ${ to }` : '' }): We talked` ), `it is read first of the memory (${ text })` );
			assert.ok( page.includes( zh ? '到第' : 'Everything up to Day' ), 'and the days it covers were named' );
			assert.equal( m.mindPages( m.perceive( sim, v ) ).memory[ 0 ].slice( 0, 2 ), zh ? '从前' : 'Ea', 'the player reads it with the memory' );
			// the next time
			fill( most * 1.01 );
			sim.step( 3600 );
			const asked = put.length;
			await ask();
			await answer( [] );
			assert.equal( put.length, asked + 1, 'full again, it is told again' );
			assert.ok( put.at( - 1 ).prompt.includes( v.mind.earlier.text ), 'what was told before goes with them' );
			await retells( zh ? '还是那些话。' : 'The same talk.' );
			assert.ok( v.mind.earlier.from === 1 && v.mind.earlier.to >= to, 'and the days it covers go on' );
			sizes.push( `${ language } ${ size( given ) } of ${ size( was ) } ${ by }` );

		}
		// a stretch of taking and bringing goes whole: what stays of it would be told together otherwise
		{

			const { sim, v, w } = thinker( m ), chest = placeFirst( sim, 'chest' ).id, names = { [ chest ]: { kind: 'chest', site: false } };
			let tick = sim.state.systems.clock.tick;
			const page = ( recent ) => new m.Remembering( new m.Telling( { ...m.perceive( sim, v ), recent } ) ), read = ( recent ) => page( recent ).remembered().news().map( ( line ) => line.text ?? line );
			const did = ( does, args, item, count ) => v.recent.push( { event: { kind: 'finished', tick: tick += 60, who: v.id, does, args, outcome: 'done', since: tick - 60, changed: { [ item ]: count }, names } } );
			// (from each place in a stretch the cut could fall at)
			for ( let first = 0; first < 6; first ++ ) {

				v.recent = [];
				const said = () => v.recent.push( { event: { kind: 'said', tick: tick += 60, who: w.id, n: 0, words: 'x', to: [ v.id ], heard: [ v.id ] } } );
				for ( let n = 0; n < first; n ++ ) said();
				for ( let size = 0; size < m.MEMORY_MOST.characters * 1.1; size = read( v.recent ).join( '\n' ).length ) {

					did( 'withdraw', { place: chest, item: 'coconut' }, 'coconut', 1 );
					did( 'harvest', { way: 'gather', place: 'shrub' }, 'branch', 6 );
					did( 'deposit', { place: chest, item: 'branch' }, 'branch', - 6 );
					said();

				}
				const whole = read( v.recent ), { through } = page( v.recent ).grownOld(), rest = read( v.recent.slice( through ) );
				assert.ok( rest.length < whole.length, 'the oldest goes' );
				assert.deepEqual( rest, whole.slice( - rest.length ), 'what stays reads as it did, one stretch of taking and bringing never parted' );

			}

		}
		// one who died before the answer came is told nothing
		{

			const { sim, v, w } = thinker( m );
			let tell = null;
			sim.agent.retell = () => ( { through: 1, from: 1, to: 1, text: new Promise( ( resolve ) => tell = resolve ) } );
			sim.emit( { kind: 'said', tick: 0, who: w.id, n: 0, words: 'a', to: [ v.id ], heard: [ v.id ] } );
			const answered = sim.retell( v.id );
			sim.take();
			sim.state.villagers.splice( sim.state.villagers.indexOf( v ), 1 );
			tell( 'x' );
			assert.equal( await answered, false, 'an answer for one who died meanwhile is dropped' );
			assert.deepEqual( sim.take().filter( ( e ) => e.kind === 'retold' ), [], 'and nothing is retold' );
			// what was read goes, wherever it stands by then
			const { sim: other, v: u, w: z } = thinker( m );
			other.agent.retell = sim.agent.retell;
			u.recent = [];
			for ( const words of [ 'a', 'b', 'c' ] ) other.emit( { kind: 'said', tick: 0, who: z.id, n: 0, words, to: [ u.id ], heard: [ u.id ] } );
			other.agent.retell = () => ( { through: 2, from: 1, to: 1, text: new Promise( ( resolve ) => tell = resolve ) } );
			const told_ = other.retell( u.id );
			u.recent.shift();
			tell( 'x' );
			assert.equal( await told_, true, 'told' );
			assert.deepEqual( u.recent.map( ( r ) => r.event.words ), [ 'c' ], 'what was read goes and no more, though some of it was gone' );

		}
		return `the oldest told again, four answers of no use, then twice (${ sizes.join( ', ' ) })`;

	},

	// what he did, then what came of it, as the rules themselves tell them
	async order( m ) {

		const sim = game( m, 2 ), [ v, w ] = sim.state.villagers, want = new Map();
		sim.agent = { choose: ( p, who ) => ( { id: p.can.find( ( c ) => want.get( who )?.( c ) )?.id ?? p.can.find( ( c ) => c.does === 'repose' ).id } ) };
		const news = ( one ) => told( m.wordsReading.write( m.perceive( sim, one ) ) ).news.map( bare );
		const until = ( done, what ) => {

			for ( let n = 0; n < 12 * 60 && ! done(); n ++ ) sim.step( 60 );
			assert.ok( done(), what );
			want.clear();

		};
		const start = ( who, wants ) => {

			for ( const one of who ) {

				one.recent = [];
				one.action = one.activity = one.path = null;
				one.wake.due = true;
				want.set( one.id, wants );

			}

		};
		// both build the fire, and the last of it is done by the second of them in the tick, once the
		// first has done their part of it: the first is then the one who built with him
		const { id: fire } = placeFirst( sim, 'campfire' ), site = sim.state.buildings.find( ( b ) => b.id === fire );
		supply( sim, fire );
		for ( const one of [ v, w ] ) standAt( sim, one, site, 2 );
		start( [ v, w ], ( c ) => c.args.place === fire && ( c.does === 'construct' || c.does === 'approach' ) );
		const building = ( one ) => one.action?.call.args.action === 'build', { work } = m.buildingKind( 'campfire' ), last = ( one ) => sim.ability( one, 'dexterity' );
		for ( let n = 0; n < HOUR && ! ( building( v ) && building( w ) ); n ++ ) sim.step( 1 );
		sim.step( 60 );
		assert.ok( building( v ) && building( w ) && m.stageOf( site ) === 'building', 'both are at work on the fire' );
		site.worked = { heavy: work.heavy, fine: work.fine - last( v ) - last( w ) / 2 };
		until( () => m.stageOf( site ) === 'built', 'the fire is built' );
		for ( const one of [ v, w ] ) {

			const lines = news( one ), doing = lines.indexOf( '我在搭火堆。' ), done = lines.indexOf( '火堆搭好了。' );
			assert.ok( doing >= 0 && done >= 0, `${ one.name } built it and saw it built (${ lines })` );
			assert.ok( doing < done, `doing it comes before it is done, for whoever built with him too (${ lines })` );

		}
		// a marked tree felled
		const pine = sim.resources.list.find( ( r ) => r.kind === 'pine' ).id;
		m.mark( sim, pine, 'fell' );
		start( [ v ], ( c ) => c.args.place === pine && ( c.does === 'harvest' || c.does === 'approach' ) );
		until( () => ! m.isMarked( sim, pine, 'fell' ), 'the tree is felled' );
		const felled = news( v ), cut = felled.findIndex( ( line ) => line.startsWith( '我砍倒了一棵松树，砍成了' ) ), mark = felled.findIndex( ( line ) => line === '做了记号的那棵松树砍倒了。' );
		assert.ok( cut >= 0 && mark >= 0 && cut < mark, `doing it comes before it is done: the tree (${ felled })` );
		// a fire started
		site.stored = 0;
		standAt( sim, v, site, 2 );
		v.bag = { branch: 2 };
		start( [ v ], ( c ) => c.args.place === fire && ( c.does === 'fuel' || c.does === 'approach' ) );
		until( () => site.stored > 0, 'the fire is fed' );
		const lit = news( v ), fed = lit.findIndex( ( line ) => line.startsWith( '我给火堆添了' ) ), burns = lit.indexOf( '火堆烧起来了。' );
		assert.ok( fed >= 0 && burns >= 0 && fed < burns, `doing it comes before it is done: the fire (${ lit })` );
		return 'a fire two built, a marked tree felled, a fire started';

	},

	// why something came to nothing, by what the rules themselves say
	async reasons( m ) {

		const sim = game( m, 2 ), [ v, w ] = sim.state.villagers, want = new Map(), last = () => told( m.wordsReading.write( m.perceive( sim, v ) ) ).news.map( bare ).findLast( ( line ) => line.includes( '可是' ) );
		sim.agent = { choose: ( p, who ) => ( { id: p.can.find( ( c ) => want.get( who )?.( c ) )?.id ?? p.can.find( ( c ) => c.does === 'repose' ).id } ) };
		const until = ( done, what ) => {

			for ( let n = 0; n < 6 * 60 && ! done(); n ++ ) sim.step( 60 );
			assert.ok( done(), what );

		};
		const pine = sim.resources.list.find( ( r ) => r.kind === 'pine' ).id;
		m.mark( sim, pine, 'fell' );
		want.set( v.id, ( c ) => c.args.place === pine && ( c.does === 'harvest' || c.does === 'approach' ) );
		until( () => v.action?.call.args.place === pine && v.activity?.does === 'harvest', 'he fells the tree' );
		v.recent = [];
		m.unmark( sim, pine, 'fell' );
		want.clear();
		sim.step( 60 );
		assert.equal( last(), '我想砍那棵松树，可是记号已经抹掉了。', 'a mark wiped off while he fells the tree' );
		// two choose the one bed
		const { id } = placeFirst( sim, 'bed' ), bed = sim.state.buildings.find( ( b ) => b.id === id );
		bed.worked = m.buildingKind( 'bed' ).work;
		for ( const one of [ v, w ] ) {

			standAt( sim, one, bed, 2 );
			one.needs.energy = 20;
			one.recent = [];
			one.action = one.activity = null;
			want.set( one.id, ( c ) => c.args.place === bed.id && ( c.does === 'doze' || c.does === 'approach' ) );

		}
		const failed = () => [ v, w ].find( ( one ) => one.recent.some( ( { event: e } ) => e.kind === 'finished' && e.does === 'doze' && e.outcome === 'failed' ) );
		for ( const one of [ v, w ] ) one.wake.due = true;
		until( failed, 'one of two finds the bed taken' );
		assert.ok( told( m.wordsReading.write( m.perceive( sim, failed() ) ) ).news.some( ( line ) => line.endsWith( '我想在床上睡，可是有人占着。' ) ), 'the bed two chose is taken for one of them' );
		return 'a mark wiped off under the axe, a bed two chose';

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
	files: [ 'sim/Sim.ts', 'sim/agent.ts', 'sim/chat.ts', 'sim/clock.ts', 'sim/mind.ts', 'sim/senses.ts', 'sim/registry.ts', 'sim/marks.ts', 'sim/buildings.ts', 'sim/activities.ts', 'brain/Reading.ts', 'brain/Remembering.ts', 'brain/Brain.ts' ],
} );
