// Checks what an islander remembers as it reads it: what is news to it, what joins its memory, what its body reads.
//
// It plays the simulation headless in node on the island of tools/game/game-fixture.mjs, with an
// agent that answers when the check says, as a model answers late, and asserts how
// packages/game/brain/Remembering.ts tells what is remembered (packages/game/sim/senses.ts keeps
// it; packages/game/sim/Sim.ts `think` says what a thought had not read, `retell` when the oldest
// of it is told again). Run it after a change to them. No model is asked. Whom an event reaches is
// tools/game/verify-agent.mjs (`reach`); what else the islanders read, tools/game/verify-brain.mjs.
//
// Usage:
//   node tools/game/verify-memory.mjs [--only part] [--faults]
//
// Options:
//   --only PART   only the part named (a name below)
//   --faults      its planted faults too: they prove the check, slowly (planted-faults.mjs)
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
//   time it began; what could not be done with why, who sleeps in the bed he wanted, what was left
//   off halfway; what he took from the land and left lying there, added up over his trips; who built
//   a building to its end, the work that ended so being no line; whose take ended a mark; a line
//   reads the same whatever he holds when he reads it.
// - counts: a number is how many different things there were: what is put down and picked up again,
//   into a store and out of it, given and given back, by him or by another, is counted once a line,
//   and a line all of whose times were the same things says how many times; new things are added
//   up as before, the same place or not; played by the rules, a pile he goes on putting down and
//   picking up reads so.
// - where: the landmark of a point is the built building nearest it and in sight of it, beside it
//   or near it, never a site and never the building asked about; what happens keeps its landmark as
//   it happens, and its line says where, in both languages; one sentence names a landmark once;
//   things done at different landmarks are different lines; with no building in sight a line says
//   no place; what is built afterwards changes no line, and a landmark is named as it was told apart
//   then.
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
// - order: one thing that happened is one line: each who built a building to its end reads that he
//   did and with whom, and an onlooker who built it; who felled a marked tree tells it once, and an
//   onlooker who felled it; what an islander did stands before what came of it: a fire started.
// - reasons: a mark wiped off while a tree is felled, and a bed two chose, with who sleeps in it,
//   told by the reasons the rules themselves give.
// - body: the body reads all that happened since today's plan was made, however much, in the
//   memory's own sentences, and nothing from before it; a thought that made a plan and one that
//   left it as it was are told apart, whatever else it did in that thought (words nobody heard, a
//   plan too long before one that fits); neither of those two lines is ever in what the mind reads.
//
// Output: on stdout a line per part with what it measured, a line for the planted faults, then
// `verify-memory: all checks passed` with the count of assertions.
//
// GPU lock and browser: neither. Cost: a few seconds, CPU only.
//
// Exit codes: 0 every assertion holds; 1 one failed or an error; 2 a bad option.
import '../kit/help.mjs';
import '../kit/qos.mjs';
import { assert } from '../kit/assert-count.mjs';
import { HOUR, acquaint, cellNear, inland, input, placeFirst, showAround, supply } from './game-fixture.mjs';
import { apartWithRoom, gap, groundWhere, growingWhere } from './places.mjs';
import { reachable } from '../../packages/game/sim/resources.ts';
import { checkParts } from './planted-faults.mjs';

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
	[ 'lines', MEMORY, 'why === \'gone\' && someone ? this', 'false ? this', /someone who is no more/ ],
	[ 'lines', MEMORY, '.sex === \'female\' ? \'goneHer\' : \'goneHim\'', '.sex === \'female\' ? \'goneHim\' : \'goneHer\'', /someone who is no more/ ],
	[ 'lines', MEMORY, ': who ? \'takenBy\' : why;', ': why;', /who sleeps in it/ ],
	[ 'old', MEMORY, '...lines[ i ].tied ?? lines[ i ].of,', '...lines[ i ].of,', /one stretch of taking and bringing/ ],
	[ 'old', 'sim/Sim.ts', '			if ( ! this.villager( id ) ) return false;\n			growOld', '			growOld', /died meanwhile/ ],
	[ 'old', 'sim/Sim.ts', 'v.recent.indexOf( last ) + 1', 'old.through', /and no more/ ],
	[ 'order', 'sim/Sim.ts', 'if ( this.results ) this.results.push( event );\n		else this.emit( event );', 'this.emit( event );', /built it to its end, and with whom/ ],
	[ 'order', 'sim/Sim.ts', '			advanceAction( this, v );\n			stepActivity( this, v );\n\n		}\n		for ( const e of results )', '\n		}\n		for ( const e of results )', /for whoever built with him too/ ],
	[ 'order', 'sim/activities.ts', 'if ( \'end\' in step && step.end === \'done\' ) finish( sim, body, doing, \'done\' );', '', /before it is done: the fire/ ],
	[ 'reasons', MEMORY, 'no longer marked|is not marked to', 'no longer marked', /mark wiped off while/ ],
	[ 'reasons', MEMORY, '/ sleeps in /', '/asleep/', /bed two chose/ ],
	[ 'reasons', 'sim/content/bed.ts', '`${ sleeper.id } sleeps in', '`${ sleeper.name } sleeps in', /who sleeps in it/ ],
	[ 'order', 'sim/buildings.ts', 'building: b.id, of: b.kind, by: [ by ], used }', 'building: b.id, of: b.kind, used }', /built it to its end/ ],
	[ 'order', 'sim/Sim.ts', 'if ( e.by && ! e.by.includes( v.id ) ) e.by.push( v.id );', '', /and with whom/ ],
	[ 'order', MEMORY, '&& ( b.by?.includes( e.who ) ?? false ) ) ) return false;', '&& false ) ) return false;', /the building built is one line/ ],
	[ 'order', MEMORY, 'if ( by.length === 0 ) return begun( t.say( \'happened.built\', values ) );', 'if ( ! by.includes( me ) ) return begun( t.say( \'happened.built\', values ) );', /whoever looked on reads who built it/ ],
	[ 'order', 'sim/resources.ts', 'endSpent( sim, r, body.id );', 'endSpent( sim, r );', /felled himself is told once/ ],
	[ 'order', MEMORY, 'if ( e.by === me && kind === \'pine\' ) return \'\';', '', /felled himself is told once/ ],
	[ 'order', 'sim/marks.ts', 'unmark( sim, m.place, m.action, true, by );', 'unmark( sim, m.place, m.action, true );', /told once|who felled it/ ],
	[ 'order', MEMORY, 'e.by !== undefined && e.by !== me && (', 'false && (', /whoever looked on reads who felled it/ ],
	[ 'lines', MEMORY, 'const left = y && e.got ? Math.max( 0, e.got - ( e.changed?.[ y.item ] ?? 0 ) ) : 0;', 'const left = 0;', /a tree is felled, and two/ ],
	[ 'lines', MEMORY, 'by.includes( me ) ? \'with\' : \'and\'', '\'and\'', /who built a building to its end/ ],
	[ 'lines', MEMORY, 'had.left += d.left;', '', /a tree is felled, and two/ ],
	[ 'lines', MEMORY, 'return [ t.say( \'did.took\', { took: t.number( item, n - d.left ) } ),', 'return [ t.say( \'did.took\', { took: t.number( item, n ) } ),', /left lying/ ],
	[ 'lines', MEMORY, '			if ( out ) return out;\n', '', /left lying/ ],
	[ 'lines', MEMORY, 'if ( d.left === n ) return [ t.say( `did.beside.${ t.kindOf( d.e.args.place ) }.${ many }` ) || t.say( `did.left.${ many }` ) ];', '', /left lying/ ],
	[ 'counts', MEMORY, 'if ( ! lot.counted.has( line ) ) {', 'if ( lot ) {', /no more than they are/ ],
	[ 'counts', MEMORY, 'line.same = false;', 'line.same = true;', /are added up/ ],
	[ 'counts', MEMORY, 'e.pile ?? `ground', '`ground', /another laid down are added up/ ],
	[ 'counts', MEMORY, 'if ( isDone( d.e ) && d.e.does === \'consume\' ) things.move', 'if ( false ) things.move', /not what he hands back/ ],
	[ 'counts', MEMORY, 'from: into ? e.who : place, to: into ? place : e.who', 'from: e.who, to: e.who', /has taken the first/ ],
	[ 'counts', MEMORY, 'lot.n - ( from === undefined ? left : 0 )', 'lot.n', /what stayed lying/ ],
	[ 'counts', 'sim/activities.ts', '...doing.pile && { pile: doing.pile }, ', '', /another\'s pile, by the rules/ ],
	[ 'where', 'sim/Sim.ts', 'if ( landmark ) event.landmark = landmark;', '', /says where/ ],
	[ 'where', 'sim/senses.ts', 'add( e.landmark?.place );', '', /told apart when it happened/ ],
	[ 'where', 'sim/buildings.ts', 'if ( d <= range && d < least )', 'if ( d < least )', /out of sight of every building there is no landmark/ ],
	[ 'where', 'sim/buildings.ts', 'if ( d <= range && d < least )', 'if ( d <= range )', /the nearest one is the landmark/ ],
	[ 'where', 'sim/buildings.ts', 'if ( b.id === but || ! buildingKind( b.kind ) || ! isBuilt( b ) || ! known( b ) ) continue;', 'if ( ! buildingKind( b.kind ) || ! isBuilt( b ) || ! known( b ) ) continue;', /never its own landmark/ ],
	[ 'where', 'sim/buildings.ts', 'if ( b.id === but || ! buildingKind( b.kind ) || ! isBuilt( b ) || ! known( b ) ) continue;', 'if ( b.id === but || ! buildingKind( b.kind ) || ! known( b ) ) continue;', /a site is no landmark/ ],
	[ 'where', 'sim/buildings.ts', 'least <= CLOSE ? { place: best.id, close: true }', 'least <= 0 ? { place: best.id, close: true }', /is beside it/ ],
	[ 'where', 'sim/buildings.ts', 'least <= CLOSE ? { place: best.id, close: true }', 'least <= range ? { place: best.id, close: true }', /is near it/ ],
	[ 'where', 'sim/senses.ts', 'return at( b ?? sim.resources.get( id ) ?? sim.villager( who )?.pos, b?.id );', 'return at( sim.villager( who )?.pos, b?.id );', /where the thing stands is what counts/ ],
	[ 'where', 'sim/senses.ts', 'case \'marked\': case \'unmarked\': return at( sim.resources.get( e.place ) );', '', /where what the player marked stands/ ],
	[ 'where', 'sim/senses.ts', 'case \'died\': return at( e.at );', '', /where someone died/ ],
	[ 'where', MEMORY, 'landmark ? `${ landmark.place } ${ landmark.close }` : \'\', ...asDone', '\'\', ...asDone', /different landmarks are different lines/ ],
	[ 'where', MEMORY, 'if ( landmark ) named.add( landmark.place );', '', /names a landmark once/ ],
	[ 'where', MEMORY, 'const where = kind === \'deliver\' ? e.landmark : undefined;', 'const where = undefined;', /another brought something to/ ],
	[ 'where', 'brain/Reading.ts', 'landmark.close ? \'close\' : \'near\' }`, { place: mark } ), mark };', 'true ? \'close\' : \'near\' }`, { place: mark } ), mark };', /farther from the landmark it is near it/ ],
	[ 'lines', MEMORY, 'had.seconds += d.seconds;', '', /sat/ ],
	[ 'lines', MEMORY, '&& isDone( e ) ? e.since : e.tick', '&& isDone( e ) ? e.tick : e.tick', /slept/ ],
	[ 'lines', MEMORY, 'contentOf( d.e ) === contentOf( before.e ) ) run.pop();', 'contentOf( d.e ) === contentOf( before.e ) ) {}', /what he did with them follows/ ],
	[ 'lines', MEMORY, '( isDone( e ) && ( this.t.isPerson( e.args.place ) || e.args.place === SEA ) )', 'isDone( e )', /walking is left out/ ],
	[ 'lines', MEMORY, ' || e.args.place === SEA ) )', ' ) )', /down to the sea is told/ ],
	[ 'strangers', MEMORY, '=> of.map( ( line ) => this.read( line ) )', '=> of.map( ( line ) => this.line( line.tick, line.what ) )', /a stranger in what happened/ ],
	[ 'strangers', MEMORY, 'news: () => text( this.lines( [ ...last.own.filter( ( i ) => i >= from ), ...last.rest ].sort( ( a, b ) => a - b ) ) ) };', 'news: ( ( told ) => () => told )( text( this.lines( last.rest ) ) ) };', /in the order the page is read/ ],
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
	[ 'body', MEMORY, 'while ( from > 0 && ! planned( chapters[ from ] ) && ! chapters[ from ].rest.some( isPlan ) ) from --;', '', /since the plan was made/ ],
	[ 'body', MEMORY, ' && ! chapters[ from ].rest.some( isPlan )', '', /what came after it there/ ],
	[ 'body', MEMORY, 'rest.slice( rest.indexOf( inTalk ) + 1 )', 'rest', /what came after it there/ ],
	[ 'body', MEMORY, '...inTalk === undefined ? [] : [ says( inTalk, \'planned\' ) ]', '...[]', /made in a talk is told/ ],
	[ 'body', MEMORY, 'let from = chapters.length - 1;', 'let from = 0;', /nothing from before it/ ],
	[ 'body', MEMORY, 'planned( c ) ? \'planned\' : \'kept\'', '\'planned\'', /left the plan as it was/ ],
	[ 'body', MEMORY, 'recent[ i + 1 ].event.kind !== \'thought\'; i ++', '[ \'said\', \'planned\' ].includes( recent[ i + 1 ].event.kind ); i ++', /words nobody heard before it/ ],
	[ 'body', MEMORY, '...c.thought === undefined ? [] : [', '...true ? [] : [', /made its plan/ ],
];

const ADULTS = [ { sex: 'male', age: 30 }, { sex: 'female', age: 30 }, { sex: 'male', age: 30 } ];

/** They are grown, know each other by name, have no agent, and their landings are forgotten. */
function game( m, n = 1, language = 'zh-CN' ) {

	const sim = m.newGame( input, { seed: 3, language, bodies: ADULTS.slice( 0, n ) } );
	for ( const v of sim.state.villagers ) v.recent = [];
	acquaint( sim );
	sim.take();
	return sim;

}

/** stands a body on the centre of the open cell nearest `d` metres from p */
function standAt( sim, v, p, d ) {

	const c = cellNear( sim, p, d );
	Object.assign( v, { pos: { ...c }, prev: { ...c }, path: null, action: null } );

}

/** something of a kind that grows out of sight of every built building, so by no landmark but one
 * given with the event */
const unbuilt = ( m, sim, kind ) => growingWhere( sim, kind, `${ kind } out of sight of the check's buildings`, ( r ) => ! m.landmarkAt( sim.state, r, m.SIGHT ) );

/** every promise settled, so what was answered is acted on */
const settle = () => new Promise( ( resolve ) => setImmediate( resolve ) );

/**
 * An islander with another beside it: `ask` puts the mind's question for the first (what it reads
 * then), `answer` gives what it came to.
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

// a line begins with its day: today, yesterday, or an older day's number
const WHEN = /^(第\d+天 \S+ |今天 \S+ |昨天 \S+ |Day \d+, [a-z ]+\. |(Today before dawn|Early this morning|This morning|Today at midday|This afternoon|This evening|Tonight|Yesterday before dawn|Early yesterday morning|Yesterday morning|Yesterday at midday|Yesterday afternoon|Yesterday evening|Last night)\. )/;
const lines = ( text ) => text.split( '\n' ).filter( ( line ) => WHEN.test( line ) );
const DATED = /^(第\d+天 |Day \d+, )/;
/** a line without its day and part of the day */
const bare = ( line ) => line.replace( WHEN, '' );
/** the lines of the memory and of the news in what the mind reads */
function told( { kept, prompt }, language = 'zh-CN' ) {

	const [ page, news = '' ] = prompt.split( language === 'en' ? '# Just now\n' : '# 刚才\n' );
	// the first row of what he perceives now is the day in English too
	assert.deepEqual( lines( page.replace( /# Now\n\n.*\n/, '' ) ), [], 'nothing that happened is told between the memory and the news' );
	return { memory: lines( kept.join( '' ) ), news: lines( news ) };

}

const has = ( list, words ) => list.filter( ( line ) => line.includes( words ) ).length;

const parts = {

	async news( m ) {

		const { sim, v, w, read, ask, answer } = thinker( m );
		// kept only, so nobody is asked for them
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
			// a memory with nothing in it is one block that says so, and no beginning yet
			asked.push( { kept: told( p ).memory.length > 0 ? p.kept : [], ...told( p ) } );
			await ask();
			// a step ends while it thinks, right after one it has read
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

		// how each part of a day is told on its day, the day after and later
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

			const zh = language === 'zh-CN', sim = m.newGame( inland, { seed: 3, bodies: ADULTS, language, names: zh ? { player: '岛主', people: '岛民', island: '蓬莱' } : { player: 'Chief', people: 'islanders', island: 'Penglai' } } ), [ v, w, x ] = sim.state.villagers;
			[ v, w, x ].forEach( ( one, i ) => one.name = ( zh ? [ '石头', '小禾', '阿凯' ] : [ 'Rock', 'Ruth', 'Tom' ] )[ i ] );
			acquaint( sim );
			const fire = placeFirst( sim, 'campfire' ).id, chest = placeFirst( sim, 'chest' ).id, bed = placeFirst( sim, 'bed' ).id, built = ( id ) => sim.state.buildings.find( ( b ) => b.id === id ).worked = m.buildingKind( id.replace( /\d+$/, '' ) ).work;
			const pines = sim.resources.list.filter( ( r ) => r.kind === 'pine' ).map( ( r ) => r.id ), day = ( d, hour ) => m.tickAt( d, hour * 60, sim.state.systems.clock.startHour );
			showAround( sim );
			// he is out of sight of every building, so nothing he does is told by one: `where` has
			// those
			standAt( sim, v, sim.state.buildings[ 0 ], 40 );
			// the game says when it is; what happens is told to all who are to know of it
			let at = day( 5, 8 );
			const tell = ( v_, e ) => {

				const event = { tick: at, ...e }, landmark = event.landmark ?? m.landmarkOf( sim, event );
				if ( landmark ) event.landmark = landmark;
				const names = m.namesOf( sim, event );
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

			}, [ '我把2根树枝搬到了要做箱子的地方。', '我在做箱子。', '箱子做好了，就在火堆旁边。' ], [ 'I carried 2 branches to the spot marked for the chest.', 'I worked on the chest for a while.', 'The chest was built, by the campfire.' ] );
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

			}, [ '我砍倒了做了记号的那棵松树，砍成了3根木头，都留在了树倒的地方。', '小禾对我说：“x”', '我砍倒了2棵做了记号的松树，砍成了5根木头，都留在了树倒的地方。' ], [ 'I cut down the marked pine tree and got 3 logs, which I left lying where it fell.', 'Ruth said to me, "x"', 'I cut down 2 marked pine trees and got 5 logs, which I left lying where they fell.' ] );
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

			}, [ '我看见了小禾和阿凯。', '岛主想搭一张床，在火堆旁边划好了地方，一共要4根木头、3根竹竿。', '火堆烧起来了。', '火堆的柴快烧完了，撑不到1小时。', '火堆灭了。', '岛主在一棵松树上做了记号，想把它砍了。', '岛主把松树上的记号抹掉了。', '做了记号的那棵松树砍倒了。', '我看见小禾死了，是渴死的。', '我看见阿凯死了，是老死的。', '我想改今天的规划，可是写得太长，没改成。' ],
			[ 'I saw Ruth and Tom.', 'Chief marked out a spot for a bed by the campfire. It takes 4 logs and 3 bamboo poles.', 'The campfire started burning.', 'The campfire was running low, with less than an hour of wood left.', 'The campfire went out.', 'Chief marked a pine tree to be cut down.', 'Chief wiped the mark off the pine tree.', 'The marked pine tree was cut down.', 'I saw Ruth die of thirst.', 'I saw Tom die of old age.', 'I tried to change today\'s plan, but what I wrote was too long.' ] );
			built( bed );
			reads( 'over to someone who is no more', () => failed( 'approach', { place: w.id }, `${ w.id } is gone` ), [ '我想去小禾那儿，可是找不到她了。' ], [ 'I tried to go over to Ruth, but I couldn\'t find her.' ] );
			reads( 'over to someone who is no more, a man', () => failed( 'approach', { place: x.id }, `${ x.id } is gone` ), [ '我想去阿凯那儿，可是找不到他了。' ], [ 'I tried to go over to Tom, but I couldn\'t find him.' ] );
			reads( 'a bed someone sleeps in: who sleeps in it', () => failed( 'doze', { place: bed }, `${ w.id } sleeps in ${ bed }` ), [ '我想在床上睡，可是小禾睡在上面。' ], [ 'I tried to sleep in the bed, but Ruth was asleep in it.' ] );
			// what was kept before the rules said who: by a name, which is nobody's id
			reads( 'a bed someone slept in, kept from before the reason said who by id', () => failed( 'doze', { place: bed }, `Ruth sleeps in ${ bed }` ), [ '我想在床上睡，可是有人占着。' ], [ 'I tried to sleep in the bed, but someone else was using it.' ] );
			reads( 'what he took from the land and left lying: all of it where it is heavy, else what his hands had no room for', () => {

				pick( 5, 3 ); said( w.id, 'x' ); pick( 4, 3 ); said( w.id, 'x' ); did( 'harvest', { way: 'gather', place: 'stone' }, { got: 3 } ); said( w.id, 'x' ); did( 'harvest', { way: 'gather', place: 'stone' }, { got: 1 } );
				said( w.id, 'x' ); did( 'harvest', { way: 'fell', place: unbuilt( m, sim, 'bamboo' ).id }, { got: 6 } );

			}, [ '我从灌木丛里找出了5根树枝，拿了3根，剩下2根留在了那儿的地上。', '小禾对我说：“x”', '我从灌木丛里找出了4根树枝，拿了3根，剩下1根留在了那儿的地上。', '小禾对我说：“x”', '我从石堆里搬出了3块石头，放在了旁边的地上。', '小禾对我说：“x”', '我从石堆里搬出了1块石头，放在了旁边的地上。', '小禾对我说：“x”', '我在做了记号的那片竹林砍了6根竹竿，都留在了那儿的地上。' ],
			[ 'I gathered 5 branches from the bushes, took 3, and left the other 2 on the ground there.', 'Ruth said to me, "x"', 'I gathered 4 branches from the bushes, took 3, and left the other one on the ground there.', 'Ruth said to me, "x"', 'I pulled 3 rocks out of the rock pile and left them on the ground beside it.', 'Ruth said to me, "x"', 'I pulled a rock out of the rock pile and left it on the ground beside the pile.', 'Ruth said to me, "x"', 'I cut 6 bamboo poles from the marked bamboo and left them on the ground there.' ] );
			reads( 'what stayed lying over several trips is added up', () => {

				pick( 5, 3 ); pick( 4, 2 );

			}, [ '我从灌木丛里找出了9根树枝，拿了5根，剩下4根留在了那儿的地上。' ], [ 'I gathered 9 branches from the bushes, took 5, and left the other 4 on the ground there.' ] );
			reads( 'who built a building to its end: he, he with another, the others; the work that ended so is no line', () => {

				at = day( 5, 7.5 ); did( 'construct', { place: chest } ); said( w.id, 'x' ); at = day( 5, 8 );
				did( 'construct', { place: chest } ); tell( v, { kind: 'built', building: chest, of: 'chest', by: [ v.id ] } );
				did( 'construct', { place: chest } ); tell( v, { kind: 'built', building: chest, of: 'chest', by: [ w.id, v.id ] } );
				tell( v, { kind: 'built', building: chest, of: 'chest', by: [ w.id, x.id ] } ); tell( v, { kind: 'built', building: chest, of: 'chest', by: [ w.id, v.id, x.id ] } );

			}, [ '我在做箱子。', '小禾对我说：“x”', '我把箱子做好了，就在火堆旁边。', '我和小禾把箱子做好了，就在火堆旁边。', '小禾和阿凯把箱子做好了，就在火堆旁边。', '我和小禾、阿凯把箱子做好了，就在火堆旁边。' ],
			[ 'I worked on the chest for a while.', 'Ruth said to me, "x"', 'I finished building the chest, by the campfire.', 'Ruth and I finished building the chest, by the campfire.', 'Ruth and Tom finished building the chest, by the campfire.', 'Ruth, Tom and I finished building the chest, by the campfire.' ] );
			const grows = ( kind ) => unbuilt( m, sim, kind ).id;
			const cleared = ( kind, action, by, landmark ) => tell( v, { kind: 'unmarked', place: grows( kind ), action, done: true, by, ...landmark && { landmark } } );
			reads( 'whose take ended a mark: another\'s by name, his own tree not told twice, and what he took the last of', () => {

				cleared( 'pine', 'fell', w.id ); cleared( 'pine', 'fell', v.id ); cleared( 'bamboo', 'fell', w.id ); cleared( 'shrub', 'gather', w.id ); cleared( 'palm', 'gather', w.id ); cleared( 'stone', 'gather', w.id, { place: bed } ); cleared( 'shrub', 'gather', v.id );

			}, [ '小禾把做了记号的那棵松树砍倒了，木头留在了树倒的地方。', '小禾把做了记号的那片竹林砍完了。', '小禾把做了记号的那片灌木丛的树枝捡完了。', '小禾把做了记号的那棵椰子树上的椰子摘完了。', '小禾把床附近那堆做了记号的石头搬完了，都放在了旁边的地上。', '做了记号的那片灌木丛捡光了。' ],
			[ 'Ruth cut down the marked pine tree and left the logs where it fell.', 'Ruth finished cutting the marked bamboo.', 'Ruth finished picking up the branches from the marked bushes.', 'Ruth finished picking the coconuts from the marked coconut tree.', 'Ruth finished pulling the rocks out of the marked rock pile near the bed and left them on the ground beside it.', 'The marked bushes had no branches left.' ] );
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

	async counts( m ) {

		let cases = 0;
		for ( const language of [ 'zh-CN', 'en' ] ) {

			const zh = language === 'zh-CN', sim = m.newGame( inland, { seed: 3, bodies: ADULTS, language } ), [ v, w, x ] = sim.state.villagers;
			[ w, x ].forEach( ( one, i ) => one.name = ( zh ? [ '小禾', '阿凯' ] : [ 'Ruth', 'Tom' ] )[ i ] );
			acquaint( sim );
			const chest = placeFirst( sim, 'chest' ).id;
			supply( sim, chest );
			showAround( sim );
			const at = m.tickAt( 5, 8 * 60, sim.state.systems.clock.startHour ), tell = ( e ) => v.recent.push( { event: { tick: at, ...e } } );
			const did = ( does, args, item, n, more = {} ) => tell( { kind: 'finished', who: v.id, does, args: { ...args, item }, outcome: 'done', since: at - 60, changed: { [ item ]: n }, ...more } );
			const put = ( n, pile ) => did( 'unload', {}, 'branch', - n, { pile } ), lift = ( n, pile ) => did( 'lift', { place: 'ground' }, 'branch', n, { pile } );
			const pick = ( n ) => tell( { kind: 'finished', who: v.id, does: 'harvest', args: { way: 'gather', place: 'shrub' }, outcome: 'done', since: at - 60, got: n, changed: { branch: n } } );
			const store = ( n ) => did( n < 0 ? 'deposit' : 'withdraw', { place: chest }, 'coconut', n ), theirs = ( who, n ) => tell( { kind: 'outcome', who, call: { tool: 'do', args: { place: chest, action: n < 0 ? 'put' : 'take' } }, outcome: 'done', result: { ok: true }, moved: { [ who ]: { coconut: n } } } );
			const gave = ( who, to, n ) => tell( { kind: 'gave', who, to, item: 'coconut', count: n } ), again = ( n, act ) => Array.from( { length: n }, act );
			const read = () => told( m.wordsReading.write( m.perceive( sim, v ) ), language ).news.map( bare );
			const reads = ( why, happens, inChinese, inEnglish ) => {

				v.recent = [];
				happens();
				assert.deepEqual( read(), zh ? inChinese : inEnglish, `${ why } (${ language })` );
				cases ++;

			};
			reads( 'the same things put down and picked up again are no more than they are', () => {

				put( 6, 'pile1' );
				again( 7, ( _, i ) => ( lift( 6, `pile${ i + 1 }` ), put( 6, `pile${ i + 2 }` ) ) );
				lift( 6, 'pile8' );

			}, [ '我把6根树枝放在了地上。同样的东西，来回8次。', '我捡起了地上放着的6根树枝。同样的东西，来回8次。' ], [ 'I put 6 branches down. The same ones, 8 times.', 'I picked up 6 branches that were lying on the ground. The same ones, 8 times.' ] );
			reads( 'picked up and put down, over and over, in one line', () => again( 2, () => ( lift( 1, 'pile1' ), put( 1, 'pile1' ) ) ), [ '我捡起了地上放着的1根树枝，放在了地上。同样的东西，来回两次。' ], [ 'I picked up a branch that was lying on the ground and put it down. The same one, twice.' ] );
			reads( 'a pile carried off and another laid down are added up', () => ( put( 6, 'pile1' ), lift( 4, 'pile9' ), put( 4, 'pile1' ) ), [ '我把10根树枝放在了地上。', '我捡起了地上放着的4根树枝。' ], [ 'I put 10 branches down.', 'I picked up 4 branches that were lying on the ground.' ] );
			reads( 'some of the same and some new are counted once each', () => ( put( 6, 'pile1' ), lift( 6, 'pile1' ), pick( 3 ), put( 9, 'pile2' ) ), [ '我把9根树枝放在了地上。', '我捡起了地上放着的6根树枝。', '我在灌木丛那儿捡了3根树枝。' ], [ 'I put 9 branches down.', 'I picked up 6 branches that were lying on the ground.', 'I picked up 3 branches by the bushes.' ] );
			reads( 'what went in and out of a store', () => ( store( - 3 ), store( 3 ), store( - 3 ) ), [ '我把3个椰子放进了箱子里。同样的东西，来回两次。', '我从箱子里拿了3个椰子。' ], [ 'I put 3 coconuts in the chest. The same ones, twice.', 'I took 3 coconuts from the chest.' ] );
			reads( 'what he used up is not what he hands back', () => ( gave( w.id, v.id, 2 ), again( 2, () => did( 'consume', { use: 'drink' }, 'coconut', - 1 ) ), store( 2 ), did( 'hand', { place: w.id }, 'coconut', - 2 ), gave( w.id, v.id, 2 ) ), [ '小禾给了我4个椰子。', '我喝了2个椰子。', '我从箱子里拿了2个椰子，给了小禾。' ], [ 'Ruth gave me 4 coconuts.', 'I drank from 2 coconuts.', 'I took 2 coconuts from the chest and gave them to Ruth.' ] );
			reads( 'what another put in and took out', () => again( 3, () => ( theirs( w.id, - 2 ), theirs( w.id, 2 ) ) ), [ '小禾往箱子里放了2个椰子。同样的东西，来回3次。', '小禾从箱子里拿了2个椰子。同样的东西，来回3次。' ], [ 'Ruth put 2 coconuts in the chest. The same ones, 3 times.', 'Ruth took 2 coconuts from the chest. The same ones, 3 times.' ] );
			reads( 'what another puts in once he has taken the first is more', () => ( theirs( w.id, - 2 ), store( 2 ), theirs( w.id, - 2 ) ), [ '小禾往箱子里放了4个椰子。', '我从箱子里拿了2个椰子。' ], [ 'Ruth put 4 coconuts in the chest.', 'I took 2 coconuts from the chest.' ] );
			reads( 'what was given and given back', () => ( gave( w.id, v.id, 2 ), did( 'hand', { place: w.id }, 'coconut', - 2 ), gave( w.id, v.id, 2 ), did( 'hand', { place: w.id }, 'coconut', - 2 ) ), [ '小禾给了我2个椰子。同样的东西，来回两次。', '我给了小禾2个椰子。同样的东西，来回两次。' ], [ 'Ruth gave me 2 coconuts. The same ones, twice.', 'I gave Ruth 2 coconuts. The same ones, twice.' ] );
			reads( 'trips from the land, and one gift after another, are added up', () => ( again( 2, () => gave( w.id, x.id, 2 ) ), again( 3, () => ( pick( 4 ), did( 'deposit', { place: chest }, 'branch', - 4 ) ) ) ), [ '小禾给了阿凯4个椰子。', '我在灌木丛那儿捡了12根树枝，放进了箱子里。' ], [ 'Ruth gave Tom 4 coconuts.', 'I picked up 12 branches by the bushes and put them in the chest.' ] );
			// heavy things stay lying where he gets them out
			const rocks = ( n ) => tell( { kind: 'finished', who: v.id, does: 'harvest', args: { way: 'gather', place: 'stone' }, outcome: 'done', since: at - 60, got: n } );
			reads( 'what stayed lying where he got it out is not in his hands', () => ( rocks( 2 ), did( 'lift', { place: 'ground' }, 'stone', 2, { pile: 'pile1' } ), again( 2, () => ( did( 'unload', {}, 'stone', - 2, { pile: 'pile2' } ), did( 'lift', { place: 'ground' }, 'stone', 2, { pile: 'pile2' } ) ) ) ), [ '我从石堆里搬出了2块石头，放在了旁边的地上。', '我捡起了地上放着的2块石头。同样的东西，来回3次。', '我把2块石头放在了地上。同样的东西，来回两次。' ], [ 'I pulled 2 rocks out of the rock pile and left them on the ground beside it.', 'I picked up 2 rocks that were lying on the ground. The same ones, 3 times.', 'I put 2 rocks down. The same ones, twice.' ] );
			// the piles are told apart as the rules make them
			v.recent = [];
			v.bag = { branch: 6 };
			const act = ( one, id ) => ( m.act( sim, one.id, [ { tool: 'choose', args: { id } } ] ), sim.step( 90 ) );
			sim.agent = null;
			for ( const id of [ 'unload branch', 'lift ground branch', 'unload branch', 'lift ground branch' ] ) act( v, id );
			const played = read();
			assert.deepEqual( [ played.length, played.filter( ( line ) => /6/.test( line ) && ! /12/.test( line ) && line.includes( zh ? '来回两次' : 'twice' ) ).length ], [ 2, 2 ], `a pile put down and picked up by the rules (${ language }): ${ played.join( ' ' ) }` );
			// another's pile, some way off, is not his
			w.bag = { branch: 4 };
			act( w, 'unload branch' );
			v.recent = [];
			act( v, 'unload branch' );
			v.pos = { ...w.pos };
			for ( const id of [ 'lift ground branch', 'unload branch' ] ) act( v, id );
			assert.ok( read().some( ( line ) => line.includes( zh ? '我把10根树枝' : 'I put 10 branches' ) ), `another's pile, by the rules (${ language }): ${ read().join( ' ' ) }` );

		}
		return `${ cases } comings and goings, word for word, and a pile played by the rules`;

	},

	async where( m ) {

		let cases = 0;
		for ( const language of [ 'zh-CN', 'en' ] ) {

			const zh = language === 'zh-CN', sim = m.newGame( inland, { seed: 3, bodies: ADULTS, language, names: zh ? { player: '岛主', people: '岛民', island: '蓬莱' } : { player: 'Chief', people: 'islanders', island: 'Penglai' } } ), [ v, w, x ] = sim.state.villagers;
			[ v, w, x ].forEach( ( one, i ) => one.name = ( zh ? [ '石头', '小禾', '阿凯' ] : [ 'Rock', 'Ruth', 'Tom' ] )[ i ] );
			acquaint( sim );
			const { clock } = sim.state.systems, of = ( kind ) => unbuilt( m, sim, kind );
			clock.tick = m.tickAt( 5, 8 * 60, clock.startHour );
			// a building placed on the first ground that takes it about `d` metres from p, and built
			const put = ( kind, p, d, fits = () => true ) => {

				const { id } = placeFirst( sim, kind, ( x_, z ) => fits( { x: x_, z } ) ? Math.abs( gap( { x: x_, z }, p ) - d ) : Infinity );
				return sim.state.buildings.find( ( b ) => b.id === id );

			};
			const build = ( b ) => ( b.worked = m.buildingKind( b.kind ).work, showAround( sim ), b );
			// a fire by the one and a chest by the other, neither in sight of anything beside the other, and one of
			// each kind that grows out of sight of both (`of`)
			const away = ( a, b ) => [ 'shrub', 'palm', 'bamboo', 'stone' ].every( ( kind ) => sim.resources.list.some( ( r ) => r.kind === kind && reachable( sim, r ) && Math.min( gap( r, a ), gap( r, b ) ) > m.SIGHT + 2 * m.CLOSE ) );
			const [ shrub, pine ] = apartWithRoom( sim, 'shrub', 'pine', 2 * ( m.SIGHT + m.CLOSE ), 8, away ), fire = build( put( 'campfire', shrub, 3 ) ), mark = ( p, but ) => m.landmarkAt( sim.state, p, m.SIGHT, but );
			// the rule
			assert.ok( gap( fire, shrub ) <= m.CLOSE && gap( fire, pine ) > 2 * m.SIGHT, `the check's fire stands beside the bushes and far from the tree (${ gap( fire, shrub ) } m, ${ gap( fire, pine ) } m)` );
			assert.deepEqual( mark( cellNear( sim, fire, 3 ) ), { place: fire.id, close: true }, 'within a few metres of a built building a thing is beside it' );
			assert.deepEqual( mark( cellNear( sim, fire, 12 ) ), { place: fire.id }, 'farther, and in sight of it, a thing is near it' );
			assert.equal( mark( cellNear( sim, fire, m.SIGHT + 5 ) ), undefined, 'out of sight of every building there is no landmark' );
			assert.equal( mark( fire, fire.id ), undefined, 'a building is never its own landmark' );
			// (on the fire's side away from the bushes, which stay by the fire)
			const beyond = ( p ) => gap( shrub, p ) > gap( shrub, fire ), bed = put( 'bed', fire, 4, beyond );
			assert.ok( gap( bed, fire ) <= m.CLOSE, `the check's bed is to stand beside the fire (${ gap( bed, fire ) } m)` );
			assert.deepEqual( mark( bed ), { place: fire.id, close: true }, 'a site is no landmark, not even of itself' );
			const chest = build( put( 'chest', pine, 4 ) );
			assert.ok( gap( chest, pine ) <= m.CLOSE, `the check's chest stands beside the tree (${ gap( chest, pine ) } m)` );
			assert.deepEqual( mark( cellNear( sim, chest, 3 ) ), { place: chest.id, close: true }, 'any built building in sight is a landmark' );
			// what happens, through the game, read alone: the last line of what he remembers
			const happens = ( e ) => sim.emit( { tick: clock.tick, ...e } ), read = () => told( m.wordsReading.write( m.perceive( sim, v ) ), language ).news.map( bare );
			const did = ( does, args = {}, more = {} ) => happens( { kind: 'finished', who: v.id, does, args, outcome: 'done', since: clock.tick - 60, ...more } );
			const reads = ( why, happening, inChinese, inEnglish ) => {

				v.recent = [];
				happening();
				assert.deepEqual( read(), zh ? inChinese : inEnglish, `${ why } (${ language })` );
				cases ++;

			};
			for ( const one of [ v, w ] ) standAt( sim, one, fire, 3 );
			reads( 'what he did out in the open says where: where he sat', () => did( 'repose', {}, { since: clock.tick - 2 * HOUR } ), [ '我在火堆旁边坐了2小时。' ], [ 'I sat by the campfire for 2 hours.' ] );
			reads( 'where he lay down', () => did( 'doze', { place: 'ground' }, { since: clock.tick - 7 * HOUR } ), [ '我在火堆旁边的地上睡了7小时。' ], [ 'I slept on the ground by the campfire for 7 hours.' ] );
			reads( 'where he picked something up', () => did( 'lift', { place: 'ground', item: 'stone' }, { changed: { stone: 2 } } ), [ '我在火堆旁边捡起了地上放着的2块石头。' ], [ 'I picked up 2 rocks that were lying on the ground by the campfire.' ] );
			reads( 'where he laid something down', () => did( 'unload', { item: 'stone' }, { changed: { stone: - 2 } } ), [ '我把2块石头放在了火堆旁边的地上。' ], [ 'I put 2 rocks down on the ground by the campfire.' ] );
			reads( 'where the one he went over to was', () => did( 'approach', { place: w.id } ), [ '我去了小禾那儿，她在火堆旁边。' ], [ 'I went over to Ruth, who was by the campfire.' ] );
			reads( 'how far he followed someone', () => did( 'trail', { place: w.id } ), [ '我跟着小禾走了一段，走到了火堆旁边。' ], [ 'I followed Ruth for a while, as far as the campfire.' ] );
			reads( 'where what he took from grows', () => did( 'harvest', { way: 'gather', place: shrub.id }, { got: 5, changed: { branch: 5 } } ), [ '我在火堆旁边的灌木丛那儿捡了5根树枝。' ], [ 'I picked up 5 branches from the bushes by the campfire.' ] );
			reads( 'where the bushes are that he got branches out of and left them by', () => did( 'harvest', { way: 'gather', place: shrub.id }, { got: 4 } ), [ '我从火堆旁边的灌木丛里找出了4根树枝，都留在了那儿的地上。' ], [ 'I gathered 4 branches from the bushes by the campfire and left them on the ground there.' ] );
			reads( 'where the rock pile is that he pulled rocks out of', () => did( 'harvest', { way: 'gather', place: of( 'stone' ).id }, { got: 3, landmark: { place: fire.id, close: true } } ), [ '我从火堆旁边的石堆里搬出了3块石头，放在了旁边的地上。' ], [ 'I pulled 3 rocks out of the rock pile by the campfire and left them on the ground beside it.' ] );
			reads( 'where the site he brought something to is', () => did( 'deliver', { place: bed.id, item: 'log' }, { changed: { log: - 1 } } ), [ '我把1根木头搬到了火堆旁边要搭床的地方。' ], [ 'I carried a log to the spot marked for the bed, by the campfire.' ] );
			reads( 'one sentence names a landmark once', () => {

				did( 'harvest', { way: 'gather', place: shrub.id }, { got: 4, changed: { branch: 4 } } ); did( 'deliver', { place: bed.id, item: 'branch' }, { changed: { branch: - 4 } } );

			}, [ '我在火堆旁边的灌木丛那儿捡了4根树枝，搬到了要搭床的地方。' ], [ 'I picked up 4 branches from the bushes by the campfire and carried them to the spot marked for the bed.' ] );
			reads( 'where the site another brought something to is', () => happens( { kind: 'outcome', who: w.id, call: { tool: 'do', args: { place: bed.id, action: 'put' } }, outcome: 'done', result: { ok: true }, moved: { [ w.id ]: { log: - 2 } } } ),
				[ '小禾把2根木头搬到了火堆旁边要搭床的地方。' ], [ 'Ruth carried 2 logs to the spot marked for the bed, by the campfire.' ] );
			reads( 'where the player set out a building, and all it takes', () => put( 'bed', fire, 4, beyond ), [ '岛主想搭一张床，在火堆旁边划好了地方，一共要4根木头、3根竹竿。' ], [ 'Chief marked out a spot for a bed by the campfire. It takes 4 logs and 3 bamboo poles.' ] );
			reads( 'where a building was built, and by whom', () => happens( { kind: 'built', building: build( bed ).id, of: 'bed', by: [ w.id ] } ), [ '小禾把第一张床搭好了，就在火堆旁边。' ], [ 'Ruth finished building the first bed, by the campfire.' ] );
			assert.deepEqual( mark( fire ), { place: fire.id, close: true }, 'of two built buildings in sight, the nearest one is the landmark' );
			// the tree by the chest: marked, felled, its mark wiped off, by the game's own marks
			standAt( sim, v, chest, 3 );
			reads( 'where what the player marked stands', () => assert.equal( m.mark( sim, pine.id, 'fell' ), null, 'the tree takes a mark' ), [ '岛主在箱子旁边的一棵松树上做了记号，想把它砍了。' ], [ 'Chief marked a pine tree by the chest to be cut down.' ] );
			reads( 'which marked tree he felled', () => did( 'harvest', { way: 'fell', place: pine.id }, { got: 3 } ), [ '我砍倒了箱子旁边那棵做了记号的松树，砍成了3根木头，都留在了树倒的地方。' ], [ 'I cut down the marked pine tree by the chest and got 3 logs, which I left lying where it fell.' ] );
			reads( 'which tree\'s mark the player wiped off', () => assert.equal( m.unmark( sim, pine.id, 'fell' ), null, 'the mark comes off' ), [ '岛主把箱子旁边那棵松树上的记号抹掉了。' ], [ 'Chief wiped the mark off the pine tree by the chest.' ] );
			reads( 'which marked tree another felled', () => happens( { kind: 'unmarked', place: pine.id, action: 'fell', done: true, by: w.id } ), [ '小禾把箱子旁边那棵做了记号的松树砍倒了，木头留在了树倒的地方。' ], [ 'Ruth cut down the marked pine tree by the chest and left the logs where it fell.' ] );
			reads( 'where someone died', () => happens( { kind: 'died', who: x.id, age: 30, cause: 'dehydration', at: cellNear( sim, chest, 3 ) } ), [ '我看见阿凯死了，是渴死的，就在箱子旁边。' ], [ 'I saw Tom die of thirst, by the chest.' ] );
			// the other kinds of what grows, each by its own words (the landmark given, as one kept with the event)
			const beside = { place: fire.id, close: true }, each = [ [ 'shrub', 'gather' ], [ 'palm', 'gather' ], [ 'bamboo', 'fell' ], [ 'stone', 'gather' ] ];
			reads( 'where each kind of thing the player marked is', () => each.forEach( ( [ kind, action ] ) => happens( { kind: 'marked', place: of( kind ).id, action, landmark: beside } ) ), [ '岛主在火堆旁边的一片灌木丛上做了记号，想把树枝都捡走。', '岛主在火堆旁边的一棵椰子树上做了记号，想把椰子都摘下来。', '岛主在火堆旁边的一片竹林上做了记号，想把竹子都砍了。', '岛主在火堆旁边的一堆石头上做了记号，想把石头都捡走。' ], [ 'Chief marked some bushes by the campfire and wanted all their branches picked up.', 'Chief marked a coconut tree by the campfire and wanted all its coconuts picked.', 'Chief marked some bamboo by the campfire to be cut.', 'Chief marked a rock pile by the campfire and wanted all its rocks picked up.' ] );
			reads( 'which of each kind the player wiped the mark off', () => each.forEach( ( [ kind, action ] ) => happens( { kind: 'unmarked', place: of( kind ).id, action, done: false, landmark: beside } ) ), [ '岛主把火堆旁边那片灌木丛上的记号抹掉了。', '岛主把火堆旁边那棵椰子树上的记号抹掉了。', '岛主把火堆旁边那片竹林上的记号抹掉了。', '岛主把火堆旁边那堆石头上的记号抹掉了。' ], [ 'Chief wiped the mark off the bushes by the campfire.', 'Chief wiped the mark off the coconut tree by the campfire.', 'Chief wiped the mark off the bamboo by the campfire.', 'Chief wiped the mark off the rock pile by the campfire.' ] );
			reads( 'which of each kind had nothing left', () => each.forEach( ( [ kind, action ] ) => happens( { kind: 'unmarked', place: of( kind ).id, action, done: true, landmark: beside } ) ), [ '火堆旁边那片做了记号的灌木丛捡光了。', '火堆旁边那棵做了记号的椰子树摘光了。', '火堆旁边那片做了记号的竹林砍光了。', '火堆旁边那堆做了记号的石头捡光了。' ], [ 'The marked bushes by the campfire had no branches left.', 'The marked coconut tree by the campfire had no coconuts left.', 'The marked bamboo by the campfire was all cut.', 'The marked rock pile by the campfire had no rocks left.' ] );
			// farther off, and out of sight
			const byFire = ( p ) => sim.state.buildings.every( ( b ) => gap( b, p ) >= gap( fire, p ) );
			const off = ( d ) => groundWhere( sim, fire, `ground ${ d } m from the check's fire with no building nearer`, ( p ) => gap( fire, p ) >= d && byFire( p ) );
			standAt( sim, v, off( 12 ), 0 );
			reads( 'farther from the landmark it is near it', () => {

				did( 'repose' ); did( 'trail', { place: w.id } );

			}, [ '我在火堆附近坐了一会儿。', '我跟着小禾走了一段，走到了火堆附近。' ], [ 'I sat near the campfire for a while.', 'I followed Ruth for a while, to a spot near the campfire.' ] );
			standAt( sim, v, groundWhere( sim, fire, 'ground out of sight of the check\'s buildings', ( p ) => sim.state.buildings.every( ( b ) => gap( b, p ) > m.SIGHT + 1 ) ), 0 );
			reads( 'out of sight of every building the sentence says no place', () => {

				did( 'repose' ); did( 'doze', { place: 'ground' } );

			}, [ '我在地上睡了一会儿。', '我坐了一会儿。' ], [ 'I slept on the ground for a while.', 'I sat for a while.' ] );
			reads( 'where the thing stands is what counts, wherever he is', () => did( 'harvest', { way: 'gather', place: shrub.id }, { got: 2, changed: { branch: 2 } } ), [ '我在火堆旁边的灌木丛那儿捡了2根树枝。' ], [ 'I picked up 2 branches from the bushes by the campfire.' ] );
			reads( 'things done at different landmarks are different lines', () => {

				standAt( sim, v, off( 3 ), 0 ); did( 'repose' ); standAt( sim, v, chest, 3 ); did( 'repose' );

			}, [ '我在火堆旁边坐了一会儿。', '我在箱子旁边坐了一会儿。' ], [ 'I sat by the campfire for a while.', 'I sat by the chest for a while.' ] );
			v.recent = [];
			standAt( sim, v, off( 12 ), 0 ); did( 'repose' ); put( 'chest', fire, 12, byFire );
			const before = read(), spot = v.pos, second = build( put( 'campfire', spot, 2 ) );
			assert.ok( gap( second, spot ) < gap( fire, spot ), 'the check\'s second fire stands nearer him than the first' );
			assert.deepEqual( before, zh ? [ '我在火堆附近坐了一会儿。', '岛主想做一个箱子，在火堆附近划好了地方，一共要20根树枝。' ] : [ 'I sat near the campfire for a while.', 'Chief marked out a spot for a chest near the campfire. It takes 20 branches.' ], `what he did and what the player set out, near the fire (${ language })` );
			assert.deepEqual( read().slice( 0, before.length ), before, `what happened reads the same whatever is built since (${ language })` );
			reads( 'a landmark is named as it was told apart when it happened', () => did( 'repose' ), [ zh ? '我在第二个火堆旁边坐了一会儿。' : 'I sat by the second campfire for a while.' ], [ 'I sat by the second campfire for a while.' ] );

		}
		return `${ cases } things that happened by a landmark, word for word`;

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
			// the news stands after how things are now, where she is told of too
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
			// w has come `theirs` metres to where they see each other, v `own`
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
			// something said, and something another does twice with it in between, so a line's
			// events stand among those of the lines after it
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
			// walks, which are kept and make no line: more than one without a mind keeps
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
			// what it retells is read long after: no line of it says today or yesterday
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
			// from each place in a stretch the cut could fall at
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

	async order( m ) {

		const sim = game( m, 3 ), [ v, w, x ] = sim.state.villagers, want = new Map();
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
		// the third looks on, a little way off
		standAt( sim, x, site, 6 );
		start( [ x ], () => false );
		start( [ v, w ], ( c ) => c.args.place === fire && ( c.does === 'construct' || c.does === 'approach' ) );
		const building = ( one ) => one.action?.call.args.action === 'build', { work } = m.buildingKind( 'campfire' ), last = ( one ) => sim.ability( one, 'dexterity' );
		for ( let n = 0; n < HOUR && ! ( building( v ) && building( w ) ); n ++ ) sim.step( 1 );
		sim.step( 60 );
		assert.ok( building( v ) && building( w ) && m.stageOf( site ) === 'building', 'both are at work on the fire' );
		site.worked = { heavy: work.heavy, fine: work.fine - last( v ) - last( w ) / 2 };
		until( () => m.stageOf( site ) === 'built', 'the fire is built' );
		for ( const [ one, other ] of [ [ v, w ], [ w, v ] ] ) {

			const lines = news( one );
			assert.ok( lines.includes( `我和${ other.name }把火堆搭好了。` ), `${ one.name } reads that he built it to its end, and with whom (${ lines })` );
			assert.ok( ! lines.includes( '我在搭火堆。' ) && ! lines.includes( '火堆搭好了。' ), `the building built is one line, for whoever built with him too (${ lines })` );

		}
		// the one whose work it was is named first: the second of them in the tick
		assert.ok( news( x ).includes( `${ w.name }和${ v.name }把火堆搭好了。` ), `whoever looked on reads who built it (${ news( x ) })` );
		// a marked tree felled, with someone looking on: he tells that he felled it, once; the other, who did
		const tree = sim.resources.list.find( ( r ) => r.kind === 'pine' ), pine = tree.id;
		m.mark( sim, pine, 'fell' );
		standAt( sim, w, tree, 4 );
		start( [ w ], () => false );
		start( [ v ], ( c ) => c.args.place === pine && ( c.does === 'harvest' || c.does === 'approach' ) );
		until( () => ! m.isMarked( sim, pine, 'fell' ), 'the tree is felled' );
		const felled = news( v ), cut = felled.filter( ( line ) => /^我砍倒了.*做了记号的.*松树，砍成了\d+根木头，都?留在了树倒的地方。$/.test( line ) ), down = /松树砍倒了/;
		assert.equal( cut.length, 1, `he felled the marked tree, and its logs lie where it fell (${ felled })` );
		assert.ok( ! felled.some( ( line ) => down.test( line ) ), `a tree he felled himself is told once (${ felled })` );
		assert.ok( news( w ).some( ( line ) => line.startsWith( `${ v.name }把` ) && line.endsWith( '松树砍倒了，木头留在了树倒的地方。' ) ), `whoever looked on reads who felled it (${ news( w ) })` );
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
		const asleep = [ v, w ].find( ( one ) => one !== failed() );
		assert.ok( told( m.wordsReading.write( m.perceive( sim, failed() ) ) ).news.some( ( line ) => line.endsWith( `我想在床上睡，可是${ asleep.name }睡在上面。` ) ), 'the bed two chose is taken for one of them, who reads who sleeps in it' );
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
			assert.deepEqual( [ has( at, made ), has( at, stands ), has( at, '这之前的' ), at[ 0 ].endsWith( made ), has( at, first.tool === 'speak' ? '听得见吗' : '写得太长' ) ], [ 1, 0, 0, true, 1 ], `a plan is made in a thought, told with all of it, with ${ why } (${ at.join( ' / ' ) })` );

		}
		// a plan made in a talk, between two lines of it (sim/talk.ts): the talk is no thought, before
		// a thought that came after it and with one too
		const planned = ( text ) => sim.emit( { kind: 'planned', tick: sim.state.systems.clock.tick, who: v.id, text } );
		await ask();
		await answer( [] );
		sim.state.systems.clock.tick ++;
		happens( '谈话第一句' );
		planned( '去添柴。' );
		happens( '谈话第二句' );
		const talked = body();
		assert.ok( has( talked, made ) === 1 && talked[ 0 ].endsWith( made ), `a plan made in a talk is told as any (${ talked.join( ' / ' ) })` );
		assert.ok( talked.length === 2 && talked[ 1 ].includes( '谈话第二句' ), `with what came after it there (${ talked.join( ' / ' ) })` );
		await ask();
		await answer( [] );
		happens( '后来的' );
		const later = body();
		assert.deepEqual( [ later.length, later[ 0 ].endsWith( made ), later[ 1 ].includes( '谈话第二句' ), later[ 2 ].endsWith( stands ), later[ 3 ].includes( '后来的' ) ], [ 4, true, true, true, true ], `it stands after a thought that left it (${ later.join( ' / ' ) })` );
		return `${ since.length } lines since the plan`;

	},

};

await checkParts( {
	tool: 'verify-memory', faults: FAULTS, parts,
	files: [ 'sim/Sim.ts', 'sim/agent.ts', 'sim/chat.ts', 'sim/clock.ts', 'sim/mind.ts', 'sim/senses.ts', 'sim/registry.ts', 'sim/marks.ts', 'sim/buildings.ts', 'sim/activities.ts', 'brain/Reading.ts', 'brain/Remembering.ts', 'brain/Brain.ts' ],
} );
