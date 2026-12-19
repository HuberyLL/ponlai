// Checks what stands between the islanders and what decides for them: the options, the deciding, the mind.
//
// It plays the simulation headless in node and asserts what each rule promises of the actions an
// islander's body can choose from (packages/game/sim/activities.ts and content/actions.ts), of what
// reaches it and has its body decide or its mind think (senses.ts, Sim.ts `wake`, `ask` and
// `think`), of a building running low (supply.ts), of speaking (speech.ts) and of what its mind
// keeps (mind.ts). These rules say only what is among the options and when the body decides; none
// of them chooses. The agents it plays with are its own: one that answers late, when the check
// says, for whatever waits on a model; and one that plays a day so. Run it after a change to any of
// them; it is part of `npm run check`. What the islanders make of it over days with the stand-in is
// tools/game/verify-gathering.mjs, verify-felling.mjs and verify-supply.mjs.
//
// Usage:
//   node tools/game/verify-agent.mjs [--only part]
//
// Options:
//   --only PART   only the part named (a name below) and its planted faults
//
// The parts, each a set of promises:
// - options: what can be done comes from what the islander perceives and where it stands: a store
//   not stood at offers only the way there, one stood at what can be done there and no way there;
//   nothing is left out for not being sensible (one who is not thirsty may drink); what it sees
//   cannot be done is no option (a store with no room, a bag too full for one more); a pine is to be
//   felled once marked and not after; resting is always there; what is under way is first and
//   marked; an id is its kind and its arguments, and none comes twice.
// - pool: a row of the action pool disabled is off the options and only it; a whole content
//   disabled takes all it offers; a whole content enabled again brings its rows disabled one by one
//   back with it; each change is told; a change naming nothing is refused, and so is a row the pool
//   does not have, told as the mind wrote it, while the rows given with it that the pool has are
//   changed; what is disabled is saved and cannot be chosen.
// - carry out: an action ends done, failed with its reason, or interrupted, told once with when it
//   began; picked again it goes on, untold; another picked breaks it off; resting lasts its time;
//   trailing someone is over once they come to rest; what failed is offered again as soon as it can
//   be done; one over in an instant has the next asked a game minute after it began.
// - grove: marking one clump marks the patch it grows in, as one mark and one way there that says
//   how much it gives in all; any clump of it finds the mark and clears it; it ends with the last
//   culm; a mark of a save from before patches asks for its clump alone.
// - reach: which events reach whom (the one it is about, those in earshot, in sight, everyone), for
//   every kind of event there is, and which have the body decide: everything of the world it
//   perceives (seen, heard, known while awake, handed to it), its action ended (not broken off for
//   another), its body crossing a line, its mind back; never what others do with what is everyone's
//   (kept only), what its own mind did, or the player's words (its mind's); a speaker does not hear
//   its own lines; someone asleep hears and sees nothing; past what is kept the oldest go together.
// - sight: a pile in sight shows how much it holds, one out of sight only what lies there; those at
//   a place are seen only in sight and only standing at it, never on the way.
// - holding: a body whose mind thinks decides nothing, and decides once it is back, knowing what came
//   meanwhile; an answer of the body that lands while its mind thinks is dropped; only the player's
//   words and the body's own choice have the mind think.
// - failing: a mind that keeps failing is asked again after a game minute, then twice as long each
//   time, at most a game hour apart, and remembered once for the run; the body decides meanwhile;
//   once it answered, a failure starts again from a game minute.
// - low: a fire is told running low once, as what it holds falls below the hours its content names,
//   to those in sight, who then decide; again only once filled to the line or above and burnt below
//   it; what is left lasts those hours.
// - meant: what a mind means to say is kept by the speaker at once, before its turn to be said, so a
//   thought in between knows it was said; its lines as they are said are not kept again.
// - waking: an agent is asked once for all that happened, never for nothing, and again for what
//   happened while it decided; asleep until rested.
// - late: an answer that comes late is done if it still can be, else refused and asked again a game
//   minute later; a question that fails, the same; the answer of an agent since replaced is
//   dropped.
// - save: a game saved with a question in flight asks it again once loaded, for the same reasons
//   and with the player's words still unread; the body waits while the mind thinks.
// - player: the player's words reach those they are for wherever they are, but for the sleeping;
//   they are kept, whatever happens since, until a mind's answer is acted on; without a mind
//   nothing waits.
// - speech: one line at a time, for as long as its words take, the rest in their order, five at
//   most, longer words cut into lines; to someone on the island or the player; kept through sleep
//   until waking; saved.
// - mind: the documents and the intent replaced whole, refused whole over their length, each change
//   told; a mind's answer never moves the body.
// - words: every option reads as a sentence in each language, never as its id, no two alike.
// - day: a day played by an agent whose every answer comes late, whose body thinks once it has seen
//   the chest stand and whose mind answers the player, writes and intends: the chest built, nobody
//   in want, every word of the player's answered once.
//
// Planted faults: each promise is shown to fail. The rules are loaded again with one line of their
// source changed (FAULTS: the file, the text and what stands in its place), and the part must fail
// with the message named, or the tool does (planted-faults.mjs).
//
// Output: on stdout a line per part with what it measured, a line for the planted faults, then
// `verify-agent: all checks passed` with the count of assertions. A failed assertion prints node's
// assertion error on stderr.
//
// GPU lock and browser: neither. Cost: some 40 s, CPU only (Node 22.18+ strips the imported
// TypeScript).
//
// Exit codes: 0 every assertion holds; 1 one failed or an error; 2 a bad option.
import '../kit/help.mjs';
import '../kit/qos.mjs';
import { readFileSync } from 'node:fs';
import { assert } from '../kit/assert-count.mjs';
import { HOUR, farthestOpen, input, placeFirst, supply } from './game-fixture.mjs';
import { checkParts } from './planted-faults.mjs';

const GAME = new URL( '../../packages/game/', import.meta.url ).href;

// ------------------------------------------------------------------ the rules, sound or faulty

/** The faults: the part each must fail, the file (under packages/game/), the text changed, what
 * stands in its place and the message it fails with. */
const FAULTS = [
	[ 'options', 'sim/content/actions.ts', 'list: ( p ) => stores( p ).filter( ( s ) => isHere( p, s.place ) ).flatMap( ( { place, shows } ) => Object.keys( p.body.bag )', 'list: ( p ) => stores( p ).flatMap( ( { place, shows } ) => Object.keys( p.body.bag )', /not stood at offers only/ ],
	[ 'options', 'sim/content/actions.ts', '...p.seen.filter( ( s ) => isBuilding( s ) && ! isHere( p, s.place ) ).map(', '...p.seen.filter( isBuilding ).map(', /no way there/ ],
	[ 'options', 'sim/content/actions.ts', 'list: ( p ) => itemKinds().filter( ( { id } ) => carried( p, id ) > 0 ).flatMap(', 'list: ( p ) => itemKinds().filter( ( { id } ) => carried( p, id ) > 0 && ( p.body.hydration as number ) < 90 ).flatMap(', /not thirsty may drink/ ],
	[ 'options', 'sim/content/actions.ts', 'if ( item === undefined || marked === false ) continue;', 'if ( item === undefined ) continue;', /an unmarked pine/ ],
	[ 'options', 'sim/content/actions.ts', '.filter( ( item ) => ( ( shows?.room as number | undefined ) ?? Infinity ) >= weightOfKind( item ) )', '.filter( () => true )', /no room offers nothing/ ],
	[ 'options', 'sim/content/actions.ts', 'count( shows!.items as Record<string, number>, item ) > 0 && fits( p, item )', 'count( shows!.items as Record<string, number>, item ) > 0', /too full takes nothing/ ],
	[ 'options', 'sim/activities.ts', 'return withDoing( body, there( p ).filter( ( c ) => isEnabled( body.mind.disabled, contentOf( c ), c.does ) ) );', 'return there( p ).filter( ( c ) => isEnabled( body.mind.disabled, contentOf( c ), c.does ) );', /under way is on it/ ],
	[ 'pool', 'sim/activities.ts', '! disabled.includes( content ) && ! disabled.includes( `${ content } ${ does }` )', '! disabled.includes( content )', /a row disabled/ ],
	[ 'pool', 'sim/activities.ts', '! disabled.includes( content ) && ! disabled.includes( `${ content } ${ does }` )', '! disabled.includes( `${ content } ${ does }` )', /a whole content/ ],
	[ 'pool', 'sim/mind.ts', 'body.mind.disabled = on ? kept : [ ...kept, ...given ];', 'body.mind.disabled = [ ...kept, ...given ];', /enabled again/ ],
	[ 'pool', 'sim/mind.ts', ' && ! ( on && given.some( ( content ) => row.startsWith( `${ content } ` ) ) )', '', /enabled with it/ ],
	[ 'pool', 'sim/mind.ts', 'given = named.filter( ( row ) => pool.has( row ) ), wrong = named.filter( ( row ) => ! pool.has( row ) );', 'given = named, wrong = [];', /does not have is refused/ ],
	[ 'pool', 'sim/mind.ts', '	if ( wrong.length > 0 ) sim.emit( { kind: \'misnamed\', tick, who: body.id, rows: wrong, on } );\n', '', /refused is told/ ],
	[ 'carry out', 'sim/content/person.ts', 'if ( body.activity?.does === \'trail\' && beside && ! leader.path )', 'if ( false )', /an activity ends/ ],
	[ 'carry out', 'sim/activities.ts', 'interruptActivity( sim, body, `chose ${ id }` );', '', /told interrupted/ ],
	[ 'carry out', 'sim/activities.ts', 'if ( outcome !== \'interrupted\' ) body.wake.after', 'if ( false ) body.wake.after', /once a game minute/ ],
	[ 'grove', 'sim/marks.ts', 'if ( r && y && sim.resources.patchOf( place ) ) made.left', 'if ( false ) made.left', /the whole patch/ ],
	[ 'grove', 'sim/marks.ts', 'return sim.state.systems.marks.list.find( ( m ) => m.action === action && ( m.place === place || ( patch?.includes( m.place ) ?? false ) ) );', 'return sim.state.systems.marks.list.find( ( m ) => m.action === action && m.place === place );', /finds its mark/ ],
	[ 'reach', 'sim/senses.ts', 'export const EARSHOT = 15;', 'export const EARSHOT = 19;', /said reaches/ ],
	[ 'reach', 'sim/senses.ts', 'return call?.tool !== \'do\' || ! isUnaware', 'return true || ! isUnaware', /asleep/ ],
	[ 'reach', 'sim/senses.ts', 'if ( e.kind === \'said\' && e.who === v.id ) return null;', '', /said reaches/ ],
	[ 'reach', 'sim/senses.ts', 'if ( e.kind === \'finished\' ) return e.outcome !== \'interrupted\';', 'if ( e.kind === \'finished\' ) return true;', /broke off itself/ ],
	[ 'reach', 'sim/senses.ts', 'return sense !== \'known\' || isAware( v );', 'return sense !== \'known\' || isAware( v ) ? e.kind !== \'low\' && e.kind !== \'died\' : false;', /(low|died) has the right ones/ ],
	[ 'reach', 'sim/senses.ts', 'if ( KEPT_ONLY.has( e.kind ) ) return false;', 'if ( KEPT_ONLY.has( e.kind ) && e.kind !== \'outcome\' ) return false;', /has nobody decide/ ],
	[ 'reach', 'sim/senses.ts', 'if ( e.kind === \'gave\' ) return sense === \'given\';', '', /gave has the right ones/ ],
	[ 'reach', 'sim/senses.ts', 'for ( let over = v.recent.length - RECENT_STEPS + FORGET_AT_ONCE; over > 0; over -- )', 'for ( let over = v.recent.length - RECENT_STEPS; over > 0; over -- )', /go together/ ],
	[ 'holding', 'sim/Sim.ts', '			if ( this.thinking( v.id ) ) continue;\n', '', /decides nothing while its mind thinks/ ],
	[ 'holding', 'sim/Sim.ts', '			if ( this.thinking( id ) ) return null;\n', '', /lands while the mind thinks/ ],
	[ 'failing', 'sim/Sim.ts', '			if ( this.thinking( v.id ) ) continue;\n', '			if ( this.thinking( v.id ) || v.wake.mind.length > 0 ) continue;\n', /decides while its mind waits/ ],
	[ 'failing', 'sim/Sim.ts', 'Math.min( ASK_AGAIN * ( 1 << Math.min( wake.failures, 8 ) ), ASK_AGAIN_MOST )', 'ASK_AGAIN', /twice as long/ ],
	[ 'failing', 'sim/Sim.ts', 'const ASK_AGAIN_MOST = 3600;', 'const ASK_AGAIN_MOST = Infinity;', /at most a game hour/ ],
	[ 'failing', 'sim/Sim.ts', 'if ( wake.failures ++ === 0 && this.villager( id ) )', 'if ( ++ wake.failures && this.villager( id ) )', /once for a run/ ],
	[ 'failing', 'sim/Sim.ts', '			wake.failures = 0;\n', '', /as at first/ ],
	[ 'sight', 'sim/agent.ts', 'as: place.distance( body.pos ) > SIGHT ?', 'as: false ?', /only what lies there/ ],
	[ 'sight', 'sim/work.ts', '		if ( viewer && v !== viewer && distance( v.pos, viewer.pos ) > sight ) continue;\n', '', /out of sight/ ],
	[ 'sight', 'sim/work.ts', '			if ( viewer && ! ( placeById( sim, v, place )?.reaches( cell ) ?? false ) ) continue;\n', '', /on the way/ ],
	[ 'holding', 'sim/Sim.ts', 'if ( mind === \'think\' && agent.think ) {', 'if ( false ) {', /chose to think/ ],
	[ 'holding', 'sim/senses.ts', 'if ( forMind ) wakeMind( v, \'spoken-to\' );', '', /the player's words have/ ],
	[ 'holding', 'sim/senses.ts', '\'misnamed\', \'overran\' ] );', '\'misnamed\', \'overran\', \'thought\' ] );', /decides once it is back/ ],
	[ 'low', 'sim/supply.ts', 'if ( was >= line && b.stored < line && b.stored > 0 )', 'if ( b.stored < line && b.stored > 0 )', /as it crosses|once, not again/ ],
	[ 'low', 'sim/supply.ts', 'line = runs.perHour * runs.low;', 'line = runs.perHour * 2;', /as it crosses/ ],
	[ 'low', 'sim/senses.ts', 'low: [ \'seen\' ],', 'low: [],', /noticed by one in sight/ ],
	[ 'meant', 'sim/speech.ts', '	sim.emit( to === undefined ? { kind: \'meant\', tick, who: v.id, words: words.trim() } : { kind: \'meant\', tick, who: v.id, words: words.trim(), to: to === \'player\' ? to : [ to ] } );\n', '', /kept at once/ ],
	[ 'meant', 'sim/senses.ts', 'meant: [ \'self\' ],', 'meant: [],', /kept at once/ ],
	[ 'waking', 'sim/Sim.ts', '			v.wake.due = false;\n', '', /nobody asks|asked once for it/ ],
	[ 'waking', 'sim/senses.ts', 'if ( decides( v, e, sense ) ) v.wake.due = true;', '', /asked for what happened/ ],
	[ 'late', 'sim/Sim.ts', 'return this.agent === agent;', 'return true;', /replaced/ ],
	[ 'late', 'sim/Sim.ts', 'const ASK_AGAIN = 60;', 'const ASK_AGAIN = 0;', /a game minute later/ ],
	[ 'save', 'sim/Sim.ts', '		wake.thinking = why;\n', '', /the mind is asked again/ ],
	[ 'save', 'sim/Sim.ts', '		v.wake.asked = true;\n', '', /what to do is asked again/ ],
	[ 'player', 'sim/senses.ts', 'v.recent.findIndex( ( r ) => ! r.unread )', 'v.recent.findIndex( () => true )', /whatever happens since/ ],
	[ 'player', 'sim/Sim.ts', 'for ( const r of given ) delete r.unread;', 'for ( const r of v.recent ) delete r.unread;', /came while it thought/ ],
	[ 'player', 'sim/Sim.ts', 'line === \'mind\' && ! Array.isArray( answer )', 'false', /no answer at all/ ],
	[ 'player', 'Session.ts', 'if ( ticks === 0 ) this.sim.wakeMinds();', '', /in a pause/ ],
	[ 'speech', 'sim/speech.ts', '	v.speech.until = tick + spokenFor( words );\n', '', /five lines wait/ ],
	[ 'speech', 'sim/speech.ts', 'to === undefined || to === \'player\' || sim.villager( to )', 'true', /to the dead/ ],
	[ 'speech', 'sim/speech.ts', 'sim.state.systems.clock.tick < v.speech.until || ! isAware( v )', 'sim.state.systems.clock.tick < v.speech.until', /on waking/ ],
	[ 'mind', 'sim/agent.ts', 'from === \'mind\' && ! tool.mind', 'false', /never moves the body/ ],
	[ 'mind', 'sim/mind.ts', 'if ( length( text ) > DOCUMENT_MOST )', 'if ( false )', /a document too long/ ],
	[ 'mind', 'sim/mind.ts', 'if ( length( text ) > INTENT_MOST )', 'if ( false )', /an intent too long/ ],
	[ 'words', 'ui/data/activities.ts', 'const item = args.item ?? y?.item ?? \'\';', 'const item = \'\';', /read alike/ ],
	[ 'words', 'ui/data/words.ts', 'same.length > 1 && n >= 0 ?', 'false ?', /read alike/ ],
	[ 'day', 'sim/Sim.ts', 'for ( const r of given ) delete r.unread;', '', /answers .*, once/ ],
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

		const found = this.asked.filter( ( q ) => q.line === line && q.who === who );
		this.asked = this.asked.filter( ( q ) => ! found.includes( q ) );
		return found;

	}

}

const ADULTS = [ { sex: 'male', age: 30 }, { sex: 'female', age: 30 }, { sex: 'male', age: 30 } ];

/** A game of `n` grown islanders with no agent, its landings taken and forgotten. */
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

/** a building of a kind placed `d` metres from a body */
const placeNear = ( sim, v, kind, d ) => placeFirst( sim, kind, ( x, z ) => Math.abs( Math.hypot( x - v.pos.x, z - v.pos.z ) - d ) );

/** a chest placed `d` metres from a body and built, holding `items` */
function chestAt( m, sim, v, d, items = {} ) {

	const { id } = placeNear( sim, v, 'chest', d );
	const b = sim.state.buildings.find( ( x ) => x.id === id );
	b.worked = m.buildingKind( 'chest' ).work;
	b.items = { ...items };
	return b;

}

const ids = ( m, sim, v ) => m.perceive( sim, v ).can.map( ( c ) => c.id );
const choose = ( m, sim, v, id ) => m.act( sim, v.id, [ { tool: 'choose', args: { id } } ] )[ 0 ];
/** plays a body's activity to its end (or `limit` ticks): the events meanwhile */
function finish( sim, v, limit = 12 * HOUR ) {

	const events = [];
	for ( let t = 0; v.activity && t < limit; t ++ ) {

		sim.step( 1 );
		events.push( ...sim.take() );

	}
	assert.equal( v.activity, null, 'an activity ends' );
	return events;

}
/** goes to a place the islander is not at: the approach played to its end */
function come( m, sim, v, place ) {

	assert.equal( choose( m, sim, v, `approach ${ place }` ).ok, true, `${ place } is there to go to` );
	return finish( sim, v );

}
const ended = ( events, who ) => events.filter( ( e ) => e.kind === 'finished' && e.who === who ).map( ( e ) => [ e.does, e.outcome, ...( e.reason === undefined ? [] : [ e.reason ] ) ] );
const unread = ( v ) => v.recent.filter( ( r ) => r.unread ).map( ( r ) => r.event.words );

// ------------------------------------------------------------------ the parts

const parts = {

	options( m ) {

		const sim = game( m ), [ v ] = sim.state.villagers;
		v.bag = { coconut: 1 };
		v.needs.hydration = 100;
		const chest = chestAt( m, sim, v, 12, { branch: 2 } );
		sim.step( 1 );
		let can = ids( m, sim, v );
		assert.deepEqual( can.filter( ( id ) => id.includes( chest.id ) ), [ `approach ${ chest.id }` ], `a store not stood at offers only the way there (${ can.join( ', ' ) })` );
		assert.ok( can.includes( 'consume coconut drink' ), 'nothing is left out for not being sensible: one who is not thirsty may drink' );
		assert.equal( new Set( can ).size, can.length, 'no id comes twice' );
		for ( const c of m.perceive( sim, v ).can ) assert.equal( c.id, m.activityId( c.does, c.args ), `an id is its kind and its arguments: ${ c.id }` );
		// stood at it
		come( m, sim, v, chest.id );
		can = ids( m, sim, v );
		assert.ok( can.includes( `deposit ${ chest.id } coconut` ) && can.includes( `withdraw ${ chest.id } branch` ), `stood at, a store offers what can be done there (${ can.join( ', ' ) })` );
		assert.ok( ! can.includes( `approach ${ chest.id }` ), 'and no way there' );
		// what it sees cannot be done is no option: a store with no room, a bag too full for one more;
		// resting is always there
		const items = chest.items;
		chest.items = { ...items, stone: Math.ceil( m.buildingKind( 'chest' ).capacity / m.weightOfKind( 'stone' ) ) };
		can = ids( m, sim, v );
		assert.ok( ! can.includes( `deposit ${ chest.id } coconut` ) && can.includes( `withdraw ${ chest.id } branch` ), `a store with no room offers nothing to put in (${ can.join( ', ' ) })` );
		chest.items = items;
		const bag = v.bag;
		v.bag = { ...bag, branch: Math.ceil( sim.loadLimit( v ) / m.weightOfKind( 'branch' ) ) };
		can = ids( m, sim, v );
		assert.ok( ! can.some( ( id ) => id.startsWith( 'withdraw' ) ) && can.includes( 'repose' ), `a bag too full takes nothing out, and resting is still there (${ can.join( ', ' ) })` );
		v.bag = bag;
		// what is under way
		assert.equal( choose( m, sim, v, 'repose' ).ok, true );
		sim.step( 1 );
		const [ first ] = m.perceive( sim, v ).can;
		assert.deepEqual( [ first.id, first.doing ], [ 'repose', true ], 'what is under way is on it, first, marked' );
		v.activity = null;
		// a pine is to be felled once marked, and not after
		const pine = sim.resources.list.filter( ( r ) => r.kind === 'pine' && m.markRefusal( sim, r.id ) === null ).sort( ( a, b ) => Math.hypot( a.x - v.pos.x, a.z - v.pos.z ) - Math.hypot( b.x - v.pos.x, b.z - v.pos.z ) )[ 0 ];
		assert.ok( ! ids( m, sim, v ).some( ( id ) => id.includes( pine.id ) ), 'an unmarked pine is nothing to go to' );
		assert.equal( m.mark( sim, pine.id ), null );
		come( m, sim, v, pine.id );
		assert.ok( ids( m, sim, v ).includes( `harvest fell ${ pine.id }` ), 'a pine marked is there to fell, stood at' );
		assert.equal( m.unmark( sim, pine.id ), null );
		assert.ok( ! ids( m, sim, v ).some( ( id ) => id.startsWith( 'harvest fell' ) ), `an unmarked pine is not to be felled (${ ids( m, sim, v ).join( ', ' ) })` );
		return `${ can.length } options at a store, each where it can be done`;

	},

	pool( m ) {

		const sim = game( m ), [ v ] = sim.state.villagers;
		v.bag = { coconut: 2 };
		const chest = chestAt( m, sim, v, 10, { branch: 2 } );
		sim.step( 1 );
		come( m, sim, v, chest.id );
		sim.take();
		const does = ( tool, rows ) => m.act( sim, v.id, [ { tool, args: { rows } } ], 'mind' )[ 0 ];
		const of = () => ids( m, sim, v ).filter( ( id ) => id.includes( chest.id ) ).sort(), all = of();
		const row = `${ chest.id } deposit`, rest = all.filter( ( id ) => ! id.startsWith( 'deposit' ) );
		assert.ok( all.includes( `deposit ${ chest.id } coconut` ) && rest.includes( `withdraw ${ chest.id } branch` ), `the store's options (${ all.join( ', ' ) })` );
		assert.equal( does( 'disable', [ row ] ).ok, true );
		assert.deepEqual( of(), rest, 'a row disabled is off the options, and only it' );
		assert.equal( choose( m, sim, v, `deposit ${ chest.id } coconut` ).ok, false, 'a row disabled cannot be chosen' );
		assert.equal( does( 'disable', [ chest.id ] ).ok, true );
		assert.deepEqual( of(), [], 'a whole content disabled takes all it offers' );
		assert.equal( does( 'enable', [ chest.id ] ).ok, true );
		assert.deepEqual( [ of(), v.mind.disabled ], [ all, [] ], 'the content enabled again, its rows disabled one by one are enabled with it' );
		assert.equal( does( 'disable', [ row ] ).ok, true );
		assert.equal( does( 'enable', [ row ] ).ok, true );
		assert.deepEqual( of(), all, 'a row enabled again, it is back' );
		assert.equal( does( 'disable', [ ' ' ] ).ok, false, 'a change naming nothing is refused' );
		const told = sim.take().filter( ( e ) => e.kind === 'pooled' ).map( ( e ) => [ e.rows, e.on ] );
		assert.deepEqual( told, [ [ [ row ], false ], [ [ chest.id ], false ], [ [ chest.id ], true ], [ [ row ], false ], [ [ row ], true ] ], 'each change is told' );
		// a row the pool does not have: refused and told as written, the rest changed
		for ( const wrong of [ 'chest9', `${ chest.id } fly`, '箱子·存入' ] ) {

			assert.equal( does( 'disable', [ wrong ] ).ok, false, `a row the pool does not have is refused: ${ wrong }` );
			assert.deepEqual( v.mind.disabled, [], `and nothing is disabled for it: ${ wrong }` );

		}
		const mixed = does( 'disable', [ 'chest9', row ] );
		assert.deepEqual( [ mixed.ok, v.mind.disabled ], [ false, [ row ] ], 'of rows given together, those the pool has are changed and the rest refused' );
		assert.deepEqual( sim.take().filter( ( e ) => e.kind === 'misnamed' || e.kind === 'pooled' ).map( ( e ) => [ e.kind, e.rows ] ), [ [ 'misnamed', [ 'chest9' ] ], [ 'misnamed', [ `${ chest.id } fly` ] ], [ 'misnamed', [ '箱子·存入' ] ], [ 'misnamed', [ 'chest9' ] ], [ 'pooled', [ row ] ] ], 'a row refused is told, as the mind wrote it' );
		does( 'enable', [ row ] );
		does( 'disable', [ row ] );
		assert.deepEqual( m.loadGame( sim.save(), input ).state.villagers[ 0 ].mind.disabled, [ row ], 'what is disabled is saved' );
		return `${ all.length } options of a store, a row of them and the whole store disabled and enabled`;

	},

	'carry out': ( m ) => {

		const sim = game( m, 2 ), [ v, w ] = sim.state.villagers;
		// done, told once with when it began; resting as long as it lasts
		const from = sim.state.systems.clock.tick;
		assert.equal( choose( m, sim, v, 'repose' ).ok, true );
		const rested = finish( sim, v ), took = sim.state.systems.clock.tick - from;
		assert.deepEqual( ended( rested, v.id ), [ [ 'repose', 'done' ] ] );
		assert.equal( rested.find( ( e ) => e.kind === 'finished' ).since, from, 'told with when it began' );
		assert.ok( took >= m.A_REST && took <= m.A_REST + 2, `resting lasts ${ m.A_REST } s (${ took })` );
		// trailing someone who walks on, over once they rest
		assert.equal( m.act( sim, w.id, [ { tool: 'go', args: { place: placeNear( sim, w, 'chest', 60 ).id } } ] )[ 0 ].ok, true );
		sim.step( 1 );
		standAt( sim, v, w.pos, 1 );
		assert.equal( choose( m, sim, v, `trail ${ w.id }` ).ok, true, `trail one beside them (${ ids( m, sim, v ).join( ', ' ) })` );
		sim.step( 5 );
		assert.equal( v.activity?.does, 'trail' );
		Object.assign( w, { path: null, action: null } );
		assert.deepEqual( ended( finish( sim, v ), v.id ).slice( 0, 1 ), [ [ 'trail', 'done' ] ], 'trailing is over once the one trailed has come to rest' );
		// picked again it goes on, untold; another picked breaks it off
		v.bag = { coconut: 1 };
		choose( m, sim, v, 'repose' );
		sim.step( 5 );
		sim.take();
		assert.deepEqual( choose( m, sim, v, 'repose' ), { ok: true, value: 'goes on: repose' } );
		assert.deepEqual( sim.take(), [], 'chosen again, it goes on and nothing is told' );
		choose( m, sim, v, 'consume coconut drink' );
		assert.deepEqual( ended( sim.take(), v.id ), [ [ 'repose', 'interrupted', 'chose consume coconut drink' ] ], 'what was under way is told interrupted' );
		finish( sim, v );
		// what could not be done: its reason; nothing is left out for having failed
		const pile = { id: 'pile9', ...cellNear( sim, v.pos, 8 ), items: { stone: 1 } }, id = 'approach ground stone';
		sim.state.piles.push( pile );
		assert.ok( ids( m, sim, v ).includes( id ), 'a pile in sight is there to go to' );
		choose( m, sim, v, id );
		sim.state.piles.splice( sim.state.piles.indexOf( pile ), 1 );
		assert.deepEqual( ended( finish( sim, v ), v.id ), [ [ 'approach', 'failed', 'nothing to go to for ground' ] ], 'what could not be done is told so, with its reason' );
		sim.state.piles.push( pile );
		assert.ok( ids( m, sim, v ).includes( id ), 'what failed and can be done again is offered at once' );
		// things over in an instant: the next is asked for a game minute after they began
		let count = 0;
		sim.agent = { choose: ( p, who ) => ( { id: who === v.id && ++ count ? 'consume coconut drink' : 'repose' } ) };
		v.activity = v.action = null;
		v.bag = { coconut: 30 };
		v.recent = [];
		sim.step( 600 );
		assert.ok( count >= 9 && count <= 11, `asked once a game minute at most (${ count } times in ten)` );
		return 'done, failed and interrupted told; what failed offered again as soon as it can be done; asked at most once a game minute';

	},

	grove( m ) {

		const sim = game( m ), [ v ] = sim.state.villagers;
		const grove = input.patches.filter( ( p ) => p.length > 2 && m.markRefusal( sim, p[ 0 ] ) === null ).sort( ( a, b ) => a.length - b.length )[ 0 ];
		const [ first, second ] = grove;
		assert.equal( m.mark( sim, first ), null );
		assert.deepEqual( [ sim.state.systems.marks.list.length, [ ...( sim.state.systems.marks.list[ 0 ].left ?? [] ) ].sort() ], [ 1, [ ...grove ].sort() ], 'one mark stands for the whole patch' );
		assert.equal( typeof m.markRefusal( sim, second ), 'string', 'any clump of it finds its mark: not marked twice' );
		const things = m.perceive( sim, v ).can.filter( ( c ) => grove.includes( c.args.place ) );
		assert.deepEqual( things.map( ( c ) => c.id ), [ `approach ${ first }` ], 'one way there on the list' );
		const work = m.perceive( sim, v ).work.find( ( w ) => w.place === first ), culms = work.gives.culm;
		const each = grove.map( ( id ) => sim.resources.get( id ) ), y = m.yieldOf( 'bamboo', 'fell' );
		assert.ok( culms >= each.reduce( ( n, r ) => n + sim.resources.available( r, y ), 0 ), 'which says what it gives in all' );
		assert.equal( m.unmark( sim, second ), null, 'any clump of it clears it' );
		assert.equal( sim.state.systems.marks.list.length, 0 );
		assert.equal( m.mark( sim, second ), null );
		sim.take();
		// felled by one, who eats nothing the while, to the last culm: the mark ends then and not before
		const pick = ( p ) => p.can.find( ( c ) => c.does === 'harvest' && c.asked ) ?? p.can.find( ( c ) => c.does === 'approach' && c.asked ) ?? p.can.find( ( c ) => c.does === 'unload' ) ?? { id: 'repose' };
		sim.agent = { choose: ( p ) => ( { id: pick( p ).id } ) };
		let done = null, gathered = 0;
		for ( let t = 0; ! done && t < 60 * 24 * HOUR; t ++ ) {

			for ( const need in v.needs ) v.needs[ need ] = 100;
			v.health = 100;
			sim.step( 1 );
			for ( const e of sim.take() ) {

				if ( e.kind === 'gathered' && e.action === 'fell' ) gathered += e.count;
				if ( e.kind === 'unmarked' ) done = e;

			}

		}
		assert.ok( done?.done && gathered >= culms, `the mark ends with the last culm (${ gathered } of ${ culms })` );
		// a save from before patches: a mark of one clump, for that clump alone
		const other = game( m );
		other.state.systems.marks.list.push( { place: first, action: 'fell', tick: 0 } );
		const old = m.loadGame( other.save(), input );
		assert.deepEqual( [ m.isMarked( old, first, 'fell' ), m.isMarked( old, second, 'fell' ) ], [ true, false ], 'a mark from before patches asks for its clump alone' );
		return `a patch of ${ grove.length } clumps marked as one, ${ culms } culms, felled to the last`;

	},

	reach( m ) {

		const kinds = [ ...new Set( [ ...readFileSync( new URL( `${ GAME }sim/events.ts` ), 'utf8' ).matchAll( /\{ kind: '(\w+)'/g ) ].map( ( x ) => x[ 1 ] ) ) ];
		// an islander (v1), one 8 m off, one 17 m off (seen, out of earshot), one 30 m off, one asleep
		// beside the first
		const sim = m.newGame( input, { seed: 3, bodies: [ ...ADULTS, ...ADULTS.slice( 0, 2 ) ] } );
		const [ v, near, mid, far, asleep ] = sim.state.villagers;
		standAt( sim, near, v.pos, 8 );
		standAt( sim, mid, v.pos, 17 );
		standAt( sim, far, v.pos, 30 );
		standAt( sim, asleep, v.pos, 2 );
		const chest = chestAt( m, sim, v, 1 );
		asleep.needs.energy = 25;
		m.act( sim, asleep.id, [ { tool: 'do', args: { action: 'sleep', place: 'ground' } } ] );
		const who = v.id, building = chest.id, at = { ...v.pos }, all = [ 'v', 'near', 'mid', 'far', 'asleep' ], seen = [ 'v', 'near', 'mid' ], aware = [ 'v', 'near', 'mid', 'far' ];
		/** by kind: the event, whom it reaches, and whom it has decide */
		const table = {
			landed: [ { who }, seen, seen ],
			died: [ { who: 'v99', age: 30, cause: 'old-age', at }, seen, seen ],
			state: [ { who, state: 'tired', on: true }, [ 'v' ], [ 'v' ] ],
			need: [ { who, need: 'satiety' }, [ 'v' ], [ 'v' ] ],
			said: [ { who, words: 'hello' }, [ 'near' ], [ 'near' ] ],
			meant: [ { who, words: 'hello' }, [ 'v' ], [] ],
			gave: [ { who, to: far.id, item: 'branch', count: 1 }, aware, [ 'far' ] ],
			placed: [ { building, of: 'chest' }, all, aware ],
			marked: [ { place: 'pine:1,1', action: 'fell' }, all, aware ],
			unmarked: [ { place: 'pine:1,1', action: 'fell', done: true }, all, aware ],
			built: [ { building, of: 'chest' }, seen, seen ],
			started: [ { building, of: 'campfire', supply: 'fuel' }, seen, seen ],
			stopped: [ { building, of: 'campfire', supply: 'fuel' }, seen, seen ],
			low: [ { building, of: 'campfire', supply: 'fuel', hours: 1 }, seen, seen ],
			finished: [ { who, does: 'repose', args: {}, outcome: 'done', since: 0 }, [ 'v' ], [ 'v' ] ],
			planned: [ { who }, [ 'v' ], [] ],
			wrote: [ { who, document: 'self' }, [ 'v' ], [] ],
			overran: [ { who, document: 'self' }, [ 'v' ], [] ],
			thought: [ { who }, [ 'v' ], [ 'v' ] ],
			pooled: [ { who, rows: [ 'self' ], on: false }, [ 'v' ], [] ],
			misnamed: [ { who, rows: [ 'x' ], on: false }, [ 'v' ], [] ],
			chose: [ { who, does: 'repose', args: {} }, [], [] ],
			gathered: [ { who, place: 'pine:1,1', action: 'fell', item: 'log', count: 1, units: 1 }, [], [] ],
			unanswered: [ { who, line: 'choice', reason: 'none' }, [], [] ],
			began: [ { who, call: { tool: 'wait' } }, [], [] ],
			outcome: [ { who, call: { tool: 'wait' }, outcome: 'done', result: { ok: true } }, [], [] ],
		};
		assert.deepEqual( Object.keys( table ).sort(), kinds.sort(), 'every kind of event there is is in the table' );
		const people = { v, near, mid, far, asleep };
		const told = ( event ) => {

			for ( const p of Object.values( people ) ) [ p.recent, p.wake.due ] = [ [], false ];
			sim.emit( { tick: sim.state.systems.clock.tick, ...event } );
			return [ 'recent', 'due' ].map( ( what ) => all.filter( ( name ) => what === 'recent' ? people[ name ].recent.length > 0 : people[ name ].wake.due ) );

		};
		for ( const kind in table ) {

			const [ event, reaches, asks ] = table[ kind ], [ reached, asked ] = told( { kind, ...event } );
			assert.ok( reaches.includes( 'asleep' ) || ! reached.includes( 'asleep' ), `${ kind }: someone asleep hears and sees nothing` );
			assert.deepEqual( reached, reaches, `${ kind } reaches` );
			assert.deepEqual( asked, asks, `${ kind } has the right ones decide` );

		}
		assert.deepEqual( all.filter( ( name ) => people[ name ].knownDead.includes( 'v99' ) ), seen, 'whoever saw a death knows of it for good' );
		assert.deepEqual( m.perceive( sim, v ).dead, [ 'v99' ] );
		assert.deepEqual( m.perceive( sim, v ).seen.filter( ( s ) => s.kind === 'person' && s.earshot ).map( ( s ) => s.place ).sort(), [ near.id, asleep.id ].sort(), 'those near enough for words to carry are told apart' );
		assert.deepEqual( told( { kind: 'finished', who, does: 'repose', args: {}, outcome: 'interrupted', reason: 'chose', since: 0 } ), [ [ 'v' ], [] ], 'what it broke off itself is kept, and has it decide nothing' );
		assert.deepEqual( told( { kind: 'state', who: asleep.id, state: 'cold', on: true } ), [ [ 'asleep' ], [ 'asleep' ] ], 'its own body reaches a sleeper' );
		assert.deepEqual( told( { kind: 'said', who, words: 'you', to: [ far.id ] } ), [ [ 'near' ], [ 'near' ] ], 'words for another are heard, and have whoever hears them decide' );
		assert.deepEqual( told( { kind: 'said', who: 'player', words: 'you', to: [ near.id ] } ), [ [ 'near' ], [] ], 'the player\'s words go to the mind, and have no body decide' );
		// what others do with what is everyone's, seen: kept, nobody asked
		const shared = { kind: 'outcome', who: near.id, call: { tool: 'do', args: { action: 'put', place: building, item: 'branch', count: 2 } }, outcome: 'done', result: { ok: true }, moved: { [ near.id ]: { branch: - 2 } } };
		const [ sawIt, askedFor ] = told( shared );
		assert.ok( sawIt.includes( 'v' ) && ! sawIt.includes( 'near' ), `what another put into a building in sight is kept by those who saw it (${ sawIt })` );
		assert.deepEqual( askedFor, [], 'and has nobody decide' );
		// past what is kept, the oldest go together
		near.recent = [];
		for ( let n = 0; n <= m.RECENT_STEPS; n ++ ) sim.emit( { kind: 'said', tick: n, who, words: `w${ n }` } );
		assert.deepEqual( [ near.recent.length, near.recent[ 0 ].event.words, near.recent.at( - 1 ).event.words ], [ m.RECENT_STEPS + 1 - ( m.FORGET_AT_ONCE + 1 ), `w${ m.FORGET_AT_ONCE + 1 }`, `w${ m.RECENT_STEPS }` ], 'past what is kept the oldest go together' );
		return `${ kinds.length } kinds of event, to the one concerned, within ${ m.EARSHOT } and ${ m.SIGHT } m, or to all; ${ m.RECENT_STEPS } kept`;

	},

	sight( m ) {

		const sim = game( m, 3 ), [ v, w, u ] = sim.state.villagers;
		// a pile in sight shows how much it holds; one out of sight only what lies there
		const near = { id: 'pile8', ...cellNear( sim, v.pos, 8 ), items: { stone: 3 } }, far = { id: 'pile9', ...cellNear( sim, v.pos, m.SIGHT + 20 ), items: { coconut: 5 } };
		sim.state.piles.push( near, far );
		const seen = m.perceive( sim, v ).seen, pile = ( id ) => seen.find( ( s ) => s.place === id );
		assert.deepEqual( pile( near.id )?.shows?.items, { stone: 3 }, 'a pile in sight shows how much it holds' );
		assert.deepEqual( [ pile( far.id )?.far, pile( far.id )?.shows ], [ true, { lies: [ 'coconut' ] } ], 'one out of sight only what lies there' );
		assert.ok( ids( m, sim, v ).includes( 'approach ground coconut' ), 'and it is there to go to' );
		// who is at a place: those in sight who stand at it, never those on the way to it
		const chest = chestAt( m, sim, v, 10 ), doing = ( place ) => ( { does: 'construct', args: { place }, since: 0, did: {}, ran: false, misses: 0, bag: {} } );
		come( m, sim, w, chest.id );
		standAt( sim, u, v.pos, 3 );
		w.activity = doing( chest.id );
		u.activity = doing( chest.id );
		standAt( sim, v, chest, 6 );
		const by = () => m.perceive( sim, v ).seen.find( ( s ) => s.place === chest.id )?.shows?.by ?? [];
		assert.deepEqual( by(), [ w.id ], `one standing at it is seen at it; one on the way to it is not (${ by() })` );
		standAt( sim, v, chest, m.SIGHT + 15 );
		assert.deepEqual( by(), [], 'nor is one out of sight' );
		return `a pile within ${ m.SIGHT } m by its count, one beyond by what lies there; those at a place seen only in sight`;

	},

	async holding( m ) {

		const session = new m.Session( input, null ), slow = new Slow();
		session.install( game( m, 2 ) );
		session.setAgent( slow );
		const { sim } = session, [ v, w ] = sim.state.villagers, tick = () => sim.state.systems.clock.tick;
		standAt( sim, w, v.pos, 5 );
		sim.step( 1 );
		const [ first ] = slow.take( 'choice', v.id );
		assert.ok( first && slow.take( 'mind', v.id ).length === 0, 'a body is asked, and no mind with it' );
		// its own choice to think
		first.answer( { id: 'repose', mind: 'think' } );
		await settle();
		sim.step( 1 );
		const [ thought ] = slow.take( 'mind', v.id );
		assert.deepEqual( thought?.why, [ 'think' ], 'a body that chose to think has its mind asked' );
		// what would have it decide, while it thinks
		sim.emit( { kind: 'need', tick: tick(), who: v.id, need: 'satiety' } );
		sim.step( 120 );
		assert.deepEqual( slow.take( 'choice', v.id ), [], 'a body decides nothing while its mind thinks' );
		thought.answer( [] );
		await settle();
		sim.step( 1 );
		const [ back ] = slow.take( 'choice', v.id );
		assert.ok( back, 'it decides once it is back' );
		assert.ok( [ 'thought', 'need' ].every( ( kind ) => back.p.recent.some( ( r ) => r.event.kind === kind ) ), 'knowing that it thought, and what came meanwhile' );
		// its mind back with nothing else new: it decides
		back.answer( { id: 'repose', mind: 'think' } );
		await settle();
		sim.step( 1 );
		const [ again ] = slow.take( 'mind', v.id );
		sim.step( 120 );
		again.answer( [] );
		await settle();
		sim.step( 1 );
		const [ after ] = slow.take( 'choice', v.id );
		assert.ok( after, 'it decides once it is back, with nothing else new' );
		after.answer( { id: 'repose' } );
		await settle();
		// what has the body decide has its mind think nothing
		for ( const e of [ { kind: 'need', who: v.id, need: 'hydration' }, { kind: 'said', who: w.id, words: 'hey', to: [ v.id ] }, { kind: 'marked', place: 'pine:1,1', action: 'fell' } ] ) {

			sim.emit( { tick: tick(), ...e } );
			sim.step( 1 );
			const [ q ] = slow.take( 'choice', v.id );
			assert.ok( q, `${ e.kind } has the body decide` );
			q.answer( { id: 'repose' } );
			await settle();

		}
		assert.deepEqual( slow.take( 'mind', v.id ), [], 'nothing but the player\'s words and its own choice has the mind asked' );
		session.speak( 'hello', [ v.id ] );
		const [ spoken ] = slow.take( 'mind', v.id );
		assert.deepEqual( spoken?.why, [ 'spoken-to' ], 'the player\'s words have its mind asked at once' );
		spoken.answer( [] );
		await settle();
		sim.step( 1 );
		slow.take( 'choice', v.id ).forEach( ( q ) => q.answer( { id: 'repose' } ) );
		await settle();
		// a body's answer that lands while its mind thinks, begun since it was asked: dropped, and the
		// body decides again once the mind is back
		sim.emit( { kind: 'need', tick: tick(), who: v.id, need: 'satiety' } );
		sim.step( 1 );
		const [ late ] = slow.take( 'choice', v.id );
		session.speak( 'wait', [ v.id ] );
		const [ heard ] = slow.take( 'mind', v.id );
		v.bag = { coconut: 1 };
		late.answer( { id: 'consume coconut drink', mind: 'think' } );
		await settle();
		sim.step( 1 );
		assert.deepEqual( [ v.activity?.does, v.wake.mind ], [ 'repose', [] ], 'an answer that lands while the mind thinks is dropped: no new step, no second thought' );
		heard.answer( [] );
		await settle();
		sim.step( 1 );
		assert.equal( slow.take( 'choice', v.id ).length, 1, 'and the body decides once the mind is back' );
		assert.deepEqual( slow.take( 'mind', v.id ), [], 'its mind not asked again for it' );
		return 'the body held while its mind thinks, an answer landing meanwhile dropped, and the mind asked for the player\'s words and the body\'s choice alone';

	},

	async failing( m ) {

		const sim = game( m ), [ v ] = sim.state.villagers, slow = new Slow(), tick = () => sim.state.systems.clock.tick;
		sim.agent = slow;
		sim.step( 1 );
		slow.take( 'choice', v.id )[ 0 ].answer( { id: 'repose' } );
		await settle();
		// the player speaks; the mind fails, again and again
		sim.emit( { kind: 'said', tick: tick(), who: 'player', words: 'come', to: [ v.id ] } );
		const failedAt = [], asked = [];
		let choices = 0;
		for ( let t = 0; t < 4 * HOUR; t ++ ) {

			sim.step( 1 );
			for ( const q of slow.take( 'mind', v.id ) ) {

				asked.push( tick() );
				q.fail( new Error( 'no connection' ) );
				await settle();
				failedAt.push( tick() );

			}
			for ( const q of slow.take( 'choice', v.id ) ) {

				choices ++;
				q.answer( { id: 'repose' } );
				await settle();

			}
			if ( t === 30 ) {

				// (something that has the body decide, while its mind waits to be asked again)
				sim.emit( { kind: 'need', tick: tick(), who: v.id, need: 'hydration' } );

			}

		}
		const gaps = asked.slice( 1 ).map( ( at, i ) => at - failedAt[ i ] );
		assert.ok( gaps.length >= 4, `the mind is asked again (${ asked.length } times)` );
		assert.deepEqual( gaps.slice( 0, 4 ), [ 60, 120, 240, 480 ], `asked again after twice as long each time (${ gaps })` );
		assert.ok( gaps.every( ( g ) => g <= 3600 ), `at most a game hour apart (${ gaps })` );
		assert.ok( choices >= 2, `the body decides while its mind waits to be asked again (${ choices } times)` );
		assert.equal( v.recent.filter( ( r ) => r.event.kind === 'thought' && r.event.failed ).length, 1, 'a run of failures is remembered once for a run' );
		assert.deepEqual( unread( v ), [ 'come' ], 'the player\'s words still unread' );
		// it answers at last: the next failure starts again from a game minute
		sim.step( 3600 );
		const [ ok ] = slow.take( 'mind', v.id );
		ok.answer( [] );
		await settle();
		sim.emit( { kind: 'said', tick: tick(), who: 'player', words: 'again', to: [ v.id ] } );
		sim.step( 1 );
		slow.take( 'mind', v.id )[ 0 ].fail( new Error( 'no connection' ) );
		await settle();
		const from = tick();
		sim.step( 60 );
		assert.equal( slow.take( 'mind', v.id ).length, 1, 'once it answered, a failure is asked again after a game minute, as at first' );
		assert.equal( tick() - from, 60 );
		return `a mind failing ${ asked.length } times in four game hours, asked again after ${ gaps.slice( 0, 4 ).join( ', ' ) }… s, the body deciding meanwhile`;

	},

	low( m ) {

		const sim = game( m, 2 ), [ v, far ] = sim.state.villagers;
		const { id } = placeNear( sim, v, 'campfire', 5 ), b = sim.state.buildings.find( ( x ) => x.id === id ), kind = m.buildingKind( 'campfire' );
		b.worked = kind.work;
		standAt( sim, far, b, 40 );
		const line = kind.runs.perHour * m.LOW_HOURS, lows = [], stopped = [];
		const run = ( ticks ) => {

			for ( let t = 0; t < ticks; t ++ ) {

				sim.step( 1 );
				for ( const e of sim.take() ) ( e.kind === 'low' ? lows : e.kind === 'stopped' ? stopped : [] ).push( e );

			}

		};
		b.stored = line + kind.runs.perHour / 60;
		for ( const x of [ v, far ] ) [ x.recent, x.wake.due ] = [ [], false ];
		run( 61 );
		assert.deepEqual( lows.map( ( e ) => [ e.building, e.hours ] ), [ [ id, m.LOW_HOURS ] ], `a fire is told running low as it crosses its line (${ m.LOW_HOURS } game hours left)` );
		assert.deepEqual( [ v, far ].map( ( x ) => [ x.recent.some( ( r ) => r.event.kind === 'low' ), x.wake.due ] ), [ [ true, true ], [ false, false ] ], 'noticed by one in sight, who then decides, and not by one out of sight' );
		run( HOUR / 2 );
		assert.equal( lows.length, 1, 'told once, not again while it burns down' );
		b.stored = line + kind.runs.perHour / 60;
		run( 61 );
		assert.equal( lows.length, 2, 'told again once filled above its line and burnt below it' );
		const from = lows[ 1 ].tick;
		run( m.LOW_HOURS * HOUR + 10 );
		assert.equal( stopped.length, 1 );
		assert.ok( Math.abs( stopped[ 0 ].tick - from - m.LOW_HOURS * HOUR ) <= 2, `what is left lasts ${ m.LOW_HOURS } game hours (${ stopped[ 0 ].tick - from } s)` );
		assert.equal( lows.length, 2, 'and burning out is no running low' );
		return `told at ${ m.LOW_HOURS } game hour left, once each time it crosses`;

	},

	async meant( m ) {

		const session = new m.Session( input, null ), slow = new Slow();
		session.install( game( m, 2 ) );
		session.setAgent( slow );
		const { sim } = session, [ v, w ] = sim.state.villagers;
		standAt( sim, w, v.pos, 5 );
		session.speak( 'are you there', [ v.id ] );
		const [ q ] = slow.take( 'mind', v.id );
		// a long line first, so the reply waits its turn
		q.answer( [ { tool: 'say', args: { words: '长'.repeat( 30 ), to: w.id } }, { tool: 'say', args: { words: 'yes', to: 'player' } } ] );
		await settle();
		assert.ok( v.speech.waiting.some( ( line ) => line.words === 'yes' ), 'the reply waits its turn' );
		assert.ok( v.recent.some( ( r ) => r.event.kind === 'meant' && r.event.words === 'yes' && r.event.to === 'player' ), 'what it means to say is kept at once, before it is said' );
		// the player speaks again before the reply is said: the next thought knows the reply
		session.speak( 'well?', [ v.id ] );
		const [ next ] = slow.take( 'mind', v.id );
		assert.ok( next?.p.recent.some( ( r ) => r.event.kind === 'meant' && r.event.words === 'yes' ), 'kept at once: a thought before the reply is said knows it was meant' );
		next.answer( [] );
		await settle();
		const said = [];
		for ( let t = 0; t < 1200; t ++ ) {

			sim.step( 1 );
			said.push( ...sim.take().filter( ( e ) => e.kind === 'said' && e.who === v.id ).map( ( e ) => e.words ) );

		}
		assert.deepEqual( said.filter( ( words ) => words === 'yes' ), [ 'yes' ], 'the reply is said in its turn, once' );
		assert.deepEqual( v.recent.filter( ( r ) => r.event.kind === 'said' && r.event.who === v.id ), [], 'its own lines as they are said are not kept again' );
		assert.ok( w.recent.some( ( r ) => r.event.kind === 'said' && r.event.words === 'yes' ), 'those near hear them' );
		return 'the words kept as meant when decided, said in their turn, heard by those near';

	},

	async waking( m ) {

		const sim = game( m, 2 ), [ v, w ] = sim.state.villagers, slow = new Slow();
		sim.agent = slow;
		sim.step( 1 );
		const [ first, ...more ] = slow.take( 'choice', v.id );
		assert.ok( first && more.length === 0, 'an islander with nothing under way is asked' );
		first.answer( { id: 'repose' } );
		slow.take( 'choice', w.id )[ 0 ].answer( { id: 'repose' } );
		await settle();
		sim.step( 1800 );
		assert.deepEqual( slow.take( 'choice', v.id ), [], 'nothing happened: nobody asks' );
		// three things in one tick: one question, which knows them all
		for ( const words of [ 'a', 'b', 'c' ] ) sim.emit( { kind: 'said', tick: sim.state.systems.clock.tick, who: w.id, words } );
		sim.step( 1 );
		const [ asked, ...again ] = slow.take( 'choice', v.id );
		assert.ok( asked, 'asked for what happened' );
		assert.equal( again.length, 0 );
		assert.deepEqual( asked.p.recent.slice( - 3 ).map( ( r ) => r.event.words ), [ 'a', 'b', 'c' ], 'with all that happened, the last of it last' );
		// in flight: not asked twice; what happens meanwhile has it asked after
		sim.emit( { kind: 'said', tick: sim.state.systems.clock.tick, who: w.id, words: 'd' } );
		sim.step( 100 );
		assert.deepEqual( slow.take( 'choice', v.id ), [], 'one question at a time' );
		asked.answer( { id: 'repose' } );
		await settle();
		sim.step( 1 );
		const [ after ] = slow.take( 'choice', v.id );
		assert.equal( after?.p.recent.at( - 1 ).event.words, 'd', 'asked again for what happened meanwhile' );
		after.answer( { id: 'repose' } );
		await settle();
		sim.step( 600 );
		assert.deepEqual( slow.take( 'choice', v.id ), [], 'asked once for it' );
		// asleep until rested, whatever the hour
		for ( const hour of [ 22, 14 ] ) {

			const night = m.newGame( input, { startHour: hour } ), [ sleeper ] = night.state.villagers;
			sleeper.needs.energy = 25;
			m.act( night, sleeper.id, [ { tool: 'choose', args: { id: 'doze ground' } } ] );
			let slept = 0;
			// (a night in the open is chilly, which slows sleep: content/condition.ts)
			for ( ; sleeper.activity && slept < 18 * HOUR; slept ++ ) night.step( 1 );
			assert.ok( sleeper.needs.energy > 99 && slept > 9 * HOUR && slept < 18 * HOUR, `one who lies down sleepy at ${ hour }:00 sleeps until rested (${ ( slept / HOUR ).toFixed( 1 ) } hours)` );

		}
		return 'one question for all that happened, none for nothing, another for what came meanwhile';

	},

	async late( m ) {

		const sim = game( m ), [ v ] = sim.state.villagers, slow = new Slow();
		sim.agent = slow;
		sim.step( 1 );
		slow.take( 'choice', v.id )[ 0 ].answer( { id: 'repose' } );
		await settle();
		v.bag = { coconut: 1 };
		sim.emit( { kind: 'need', tick: sim.state.systems.clock.tick, who: v.id, need: 'satiety' } );
		sim.step( 1 );
		const [ q ] = slow.take( 'choice', v.id );
		const tick = sim.state.systems.clock.tick;
		sim.step( 120 );
		assert.deepEqual( [ sim.state.systems.clock.tick, v.activity.does ], [ tick + 120, 'repose' ], 'the world and the body go on while it is decided' );
		q.answer( { id: 'consume coconut drink' } );
		await settle();
		assert.equal( v.activity.does, 'consume', 'a late answer that can still be done is done' );
		finish( sim, v );
		// one that can no longer be done: refused, and asked again a game minute later
		sim.step( m.PACE );
		const [ gone ] = slow.take( 'choice', v.id );
		sim.take();
		gone.answer( { id: 'consume coconut drink' } );
		await settle();
		assert.deepEqual( sim.take().map( ( e ) => [ e.kind, e.outcome, e.call?.tool ] ), [ [ 'outcome', 'refused', 'choose' ] ], 'one that cannot is refused, its tool alone kept' );
		sim.step( 59 );
		assert.deepEqual( slow.take( 'choice', v.id ), [], 'and asked again a game minute later, not before' );
		sim.step( 1 );
		const [ retry ] = slow.take( 'choice', v.id );
		assert.ok( retry, 'and asked again a game minute later' );
		retry.fail( new Error( 'no connection' ) );
		await settle();
		assert.deepEqual( sim.take().map( ( e ) => [ e.kind, e.line, e.reason ] ), [ [ 'unanswered', 'choice', 'no connection' ] ], 'a question that failed is told' );
		sim.step( 59 );
		assert.deepEqual( slow.take( 'choice', v.id ), [] );
		sim.step( 1 );
		const [ old ] = slow.take( 'choice', v.id );
		assert.ok( old, 'and put again' );
		// an agent put in its place: the old one's answer counts no more
		const next = new Slow();
		sim.agent = next;
		old.answer( { id: 'repose' } );
		await settle();
		assert.equal( v.activity, null, 'the answer of an agent since replaced is dropped' );
		sim.step( 1 );
		const [ fresh ] = next.take( 'choice', v.id );
		assert.ok( fresh, 'a new agent is asked at once' );
		fresh.answer( { id: 'repose' } );
		await settle();
		assert.equal( v.activity.does, 'repose' );
		// nonsense is no answer
		for ( const nonsense of [ null, 'go', 7, { id: 5 }, { mind: 'dance' } ] ) {

			v.activity = null;
			v.wake.after = 0;
			sim.step( 1 );
			next.take( 'choice', v.id )[ 0 ].answer( nonsense );
			await settle();
			assert.deepEqual( [ v.activity, v.wake.due, v.wake.mind ], [ null, true, [] ], `${ JSON.stringify( nonsense ) } chooses nothing, and it is asked again` );

		}
		return 'done where it still can be, else refused and asked again; a failed question told; a replaced agent\'s answer dropped';

	},

	async save( m ) {

		const session = new m.Session( input, null ), slow = new Slow();
		session.install( game( m, 2 ) );
		session.setAgent( slow );
		const { sim } = session, [ v ] = sim.state.villagers;
		sim.step( 1 );
		const [ first ] = slow.take( 'choice', v.id );
		// the body's question in flight
		const asking = m.loadGame( sim.save(), input ), other = new Slow(), av = asking.state.villagers[ 0 ];
		asking.agent = other;
		// (the choice's own flag asks again: with an activity under way nothing else would)
		av.activity = { does: 'repose', args: {}, since: 0, did: {}, ran: false, misses: 0, bag: {} };
		av.wake.due = false;
		asking.step( 1 );
		assert.equal( other.take( 'choice', v.id ).length, 1, 'what to do is asked again once loaded' );
		// the mind's too
		session.speak( 'come here', [ v.id ] );
		const [ mind ] = slow.take( 'mind', v.id );
		assert.deepEqual( mind.why, [ 'spoken-to' ] );
		const json = sim.save();
		const loaded = m.loadGame( json, input ), third = new Slow(), lv = loaded.state.villagers[ 0 ];
		assert.equal( loaded.save(), json, 'a game saved with questions in flight saves back the same' );
		loaded.agent = third;
		loaded.step( 1 );
		const [ again ] = third.take( 'mind', v.id );
		assert.deepEqual( again?.why, [ 'spoken-to' ], 'the mind is asked again, for the same reason' );
		assert.deepEqual( third.take( 'choice', v.id ), [], 'and the body waits while it thinks' );
		assert.deepEqual( unread( lv ), [ 'come here' ], 'with the player\'s words still unread' );
		// the mind failing keeps its reasons too
		mind.fail( new Error( 'no connection' ) );
		first.answer( { id: 'repose' } );
		await settle();
		assert.deepEqual( [ v.wake.mind, v.wake.thinking, sim.thinking( v.id ) ], [ [ 'spoken-to' ], [], false ], 'a mind that gave no answer keeps why it was asked' );
		sim.step( 61 );
		assert.deepEqual( slow.take( 'mind', v.id )[ 0 ]?.p.recent.filter( ( r ) => r.unread ).map( ( r ) => r.event.words ), [ 'come here' ], 'and is asked again with the words' );
		return 'each question in flight asked again by a loaded game, reasons and words kept';

	},

	async player( m ) {

		const session = new m.Session( input, null ), slow = new Slow();
		session.install( game( m, 3 ) );
		const { sim } = session, [ v, far, asleep ] = sim.state.villagers;
		session.speak( 'early', 'all' );
		assert.ok( v.recent.some( ( r ) => r.event.words === 'early' && ! r.unread ) && v.wake.mind.length === 0, 'without a mind they are heard and nothing waits' );
		session.setAgent( slow );
		standAt( sim, far, farthestOpen( sim.grid, v.pos ), 0 );
		asleep.needs.energy = 25;
		m.act( sim, asleep.id, [ { tool: 'do', args: { action: 'sleep', place: 'ground' } } ] );
		assert.equal( session.speak( 'one', 'all' ), null );
		assert.deepEqual( [ v, far, asleep ].map( ( p ) => unread( p ).length ), [ 1, 1, 0 ], 'they reach everyone wherever they are, but the sleeping' );
		assert.deepEqual( [ session.hears( v.id ), session.hears( asleep.id ) ], [ true, false ], 'and the game can say who hears' );
		const [ q ] = slow.take( 'mind', v.id );
		assert.ok( q, 'a mind is asked at once, between ticks too' );
		// words that come while it thinks, and a great deal else
		session.speak( 'two', [ v.id ] );
		for ( let n = 0; n < m.RECENT_STEPS + 10; n ++ ) sim.emit( { kind: 'state', tick: n, who: v.id, state: 'tired', on: n % 2 === 0 } );
		assert.deepEqual( unread( v ), [ 'one', 'two' ], 'unread words are kept, whatever happens since' );
		q.answer( [ { tool: 'say', args: { words: 'yes', to: 'player' } } ] );
		await settle();
		assert.deepEqual( unread( v ), [ 'two' ], 'read once its answer is acted on, not what came while it thought' );
		const said = sim.take().filter( ( e ) => e.kind === 'said' && e.who === v.id );
		assert.deepEqual( said.map( ( e ) => [ e.words, e.to ] ), [ [ 'yes', 'player' ] ], 'the answer is said to the player' );
		sim.step( 1 );
		const [ second ] = slow.take( 'mind', v.id );
		assert.deepEqual( second?.p.recent.filter( ( r ) => r.unread ).map( ( r ) => r.event.words ), [ 'two' ], 'and it is asked again for that' );
		// no answer at all leaves them unread; words spoken in a pause are put without a tick passing
		second.answer( 'yes' );
		await settle();
		assert.deepEqual( unread( v ), [ 'two' ], 'no answer at all leaves them unread' );
		sim.step( 61 );
		const [ third ] = slow.take( 'mind', v.id );
		session.speak( 'three', [ v.id ] );
		third.answer( [] );
		await settle();
		const tick = sim.state.systems.clock.tick;
		session.advance( 0, 24 * 60 );
		const [ fourth ] = slow.take( 'mind', v.id );
		assert.equal( sim.state.systems.clock.tick, tick );
		assert.deepEqual( fourth?.p.recent.filter( ( r ) => r.unread ).map( ( r ) => r.event.words ), [ 'three' ], 'words spoken in a pause are put to it in the pause' );
		return 'reach all but the sleeping, kept unread until answered, in a pause too';

	},

	speech( m ) {

		const sim = game( m, 2 ), [ v, w ] = sim.state.villagers;
		const say = ( words, to ) => m.act( sim, v.id, [ { tool: 'say', args: to === undefined ? { words } : { words, to } } ], 'mind' )[ 0 ];
		assert.ok( m.spokenFor( '你好你好' ) === 120 + 4 * 18 && m.spokenFor( 'abc' ) === 120 + 18, 'a line takes two seconds on screen and 0.3 for a character, three letters as one' );
		assert.equal( say( 'one', w.id ).ok, true );
		for ( const n of [ 2, 3, 4, 5, 6 ] ) assert.equal( say( `line ${ n }` ).ok, true );
		assert.equal( say( 'line 7' ).ok, false, 'five lines wait at most' );
		const json = sim.save(), loaded = m.loadGame( json, input );
		const lines = ( s ) => {

			const out = [];
			for ( let t = 0; t < 5000; t ++ ) {

				for ( const e of s.take() ) if ( e.kind === 'said' ) out.push( [ e.words, e.tick ] );
				s.step( 1 );

			}
			return out;

		};
		const told = lines( sim );
		assert.equal( told.length, 6 );
		for ( let n = 1; n < told.length; n ++ ) assert.equal( told[ n ][ 1 ] - told[ n - 1 ][ 1 ], m.spokenFor( told[ n - 1 ][ 0 ] ), 'one line at a time, for as long as its words take' );
		assert.deepEqual( lines( loaded ), told.slice( 1 ), 'those that wait are saved' );
		// more than a line holds is said in several, cut where a sentence ends
		const long = `${ '长'.repeat( m.LINE_MOST - 20 ) }。${ '话'.repeat( 60 ) }`;
		assert.deepEqual( m.linesOf( long ).map( ( line ) => line.length ), [ m.LINE_MOST - 19, 60 ] );
		assert.deepEqual( m.linesOf( 'x'.repeat( m.LINE_MOST + 1 ) ).map( ( line ) => line.length ), [ m.LINE_MOST, 1 ] );
		assert.equal( say( long ).ok, true );
		assert.equal( lines( sim ).length, 2, 'more than a line holds is said in two' );
		assert.equal( say( '长'.repeat( m.LINE_MOST * 7 ) ).ok, false, 'more than can wait is refused whole' );
		for ( const to of [ v.id, 'v99', 'nobody' ] ) assert.equal( say( 'hm', to ).ok, false, `not to ${ to }` );
		v.needs.energy = 25;
		m.act( sim, v.id, [ { tool: 'do', args: { action: 'sleep', place: 'ground' } } ] );
		sim.take();
		assert.equal( say( 'good morning', 'player' ).ok, true );
		sim.step( 300 );
		assert.deepEqual( sim.take().filter( ( e ) => e.kind === 'said' ), [], 'nobody speaks in their sleep: what was to be said is said on waking' );
		m.act( sim, v.id, [ { tool: 'wait', args: { seconds: 60 } } ] );
		sim.step( 2 );
		assert.deepEqual( sim.take().filter( ( e ) => e.kind === 'said' ).map( ( e ) => e.words ), [ 'good morning' ], 'and it is said on waking' );
		const [ , other ] = sim.state.villagers;
		sim.step( 1000 );
		sim.take();
		for ( const words of [ 'one', 'two' ] ) say( words, other.id );
		sim.state.villagers.splice( 1, 1 );
		assert.deepEqual( lines( sim ).map( ( [ words ] ) => words ), [ 'one' ], 'what was still to be said to the dead is not' );
		return `six lines one after another over ${ told.at( - 1 )[ 1 ] - told[ 0 ][ 1 ] } game seconds, the queue saved`;

	},

	async mind( m ) {

		const sim = game( m ), [ v ] = sim.state.villagers, slow = new Slow();
		const does = ( tool, args ) => m.act( sim, v.id, [ { tool, args } ], 'mind' )[ 0 ];
		assert.deepEqual( v.mind, { model: '', documents: { self: '', origin: '', aim: '' }, intent: '', disabled: [] }, 'a mind starts with nothing written' );
		for ( const document of m.DOCUMENTS ) assert.equal( does( 'write', { document, text: `${ document }\nof mine` } ).ok, true );
		assert.equal( does( 'write', { document: 'self', text: '字'.repeat( m.DOCUMENT_MOST + 1 ) } ).ok, false, 'a document too long is refused' );
		assert.equal( v.mind.documents.self, 'self\nof mine', 'whole, the old kept' );
		assert.equal( does( 'write', { document: 'self', text: '' } ).ok, true, 'a document may be emptied' );
		assert.equal( does( 'write', { document: 'diary', text: 'x' } ).ok, false, 'there are three' );
		assert.equal( does( 'intend', { text: 'the shore first' } ).ok, true );
		assert.equal( does( 'intend', { text: '字'.repeat( m.INTENT_MOST + 1 ) } ).ok, false, 'an intent too long is refused' );
		assert.equal( v.mind.intent, 'the shore first', 'an intent too long is refused whole, the old kept' );
		const told = sim.take().filter( ( e ) => e.kind !== 'outcome' );
		assert.deepEqual( told.map( ( e ) => [ e.kind, e.document ] ), [ ...m.DOCUMENTS.map( ( d ) => [ 'wrote', d ] ), [ 'overran', 'self' ], [ 'wrote', 'self' ], [ 'planned', undefined ], [ 'overran', undefined ] ], 'each change is told, and each that did not fit' );
		v.mind.model = 'some-model';
		assert.deepEqual( m.loadGame( sim.save(), input ).state.villagers[ 0 ].mind, v.mind, 'all of it saved' );
		// a mind's answer never moves the body
		sim.agent = slow;
		sim.step( 1 );
		slow.take( 'choice', v.id )[ 0 ].answer( { id: 'repose', mind: 'think' } );
		await settle();
		sim.step( 1 );
		const [ thought ] = slow.take( 'mind', v.id );
		assert.equal( v.activity.does, 'repose' );
		v.bag = { coconut: 1 };
		thought.answer( [ { tool: 'write', args: { document: 'aim', text: 'a bed' } }, { tool: 'choose', args: { id: 'consume coconut drink' } }, { tool: 'go', args: farthestOpen( sim.grid, v.pos ) }, { tool: 'intend', args: { text: 'shrubs later' } } ] );
		await settle();
		const results = sim.take().filter( ( e ) => e.kind === 'outcome' && e.outcome === 'refused' ).map( ( e ) => e.call.tool );
		assert.deepEqual( [ v.activity.does, results ], [ 'repose', [ 'choose', 'go' ] ], 'a mind\'s answer never moves the body' );
		assert.deepEqual( [ v.mind.documents.aim, v.mind.intent ], [ 'a bed', 'shrubs later' ], 'the rest of it is done' );
		return `${ m.DOCUMENTS.length } documents of ${ m.DOCUMENT_MOST } characters and an intent of ${ m.INTENT_MOST }; the body moved by nothing the mind says`;

	},

	async words( m, fault ) {

		const mark = fault === undefined ? '' : `?fault=${ fault }`;
		const { activityWords } = await import( `${ GAME }ui/data/words.ts${ mark }` ), language = await import( `${ GAME }ui/i18n/i18n.ts${ mark }` );
		// a game with something of every kind of action to do somewhere
		const sim = game( m, 2 ), [ v, w ] = sim.state.villagers;
		standAt( sim, w, v.pos, 6 );
		v.bag = { coconut: 1, branch: 2 };
		v.needs.energy = 25;
		const built = ( kind, d ) => {

			const { id } = placeNear( sim, v, kind, d ), b = sim.state.buildings.find( ( x ) => x.id === id );
			b.worked = m.buildingKind( kind ).work;
			return b;

		};
		chestAt( m, sim, v, 8, { coconut: 2, branch: 5 } );
		built( 'campfire', 10 );
		built( 'bed', 12 );
		placeNear( sim, v, 'chest', 14 );
		supply( sim, placeNear( sim, v, 'chest', 16 ).id );
		sim.state.piles.push( { id: 'pile7', ...cellNear( sim, v.pos, 4 ), items: { coconut: 1, branch: 4 } } );
		// (two pines marked: told apart)
		for ( const pine of sim.resources.list.filter( ( r ) => r.kind === 'pine' && m.markRefusal( sim, r.id ) === null ).slice( 0, 2 ) ) m.mark( sim, pine.id );
		sim.step( 1 );
		const seen = new Map(), look = () => {

			for ( const c of m.perceive( sim, v ).can ) seen.set( c.id, c );

		};
		look();
		for ( const c of [ ...seen.values() ].filter( ( x ) => x.does === 'approach' ) ) {

			if ( choose( m, sim, v, c.id ).ok ) finish( sim, v );
			look();

		}
		const can = [ ...seen.values() ], kinds = new Set( can.map( ( c ) => c.does ) );
		assert.deepEqual( [ ...kinds ].sort(), m.activityDefs().map( ( d ) => d.id ).sort(), 'every kind of action is among the options somewhere' );
		const was = language.locale;
		const all = [];
		for ( const tag of language.LOCALES ) {

			language.setLocale( tag );
			const read = can.map( ( c ) => activityWords( sim, c, ( kind ) => kind ) );
			for ( const [ n, words ] of read.entries() ) assert.ok( words && words !== can[ n ].id && ! /\{\{|undefined/.test( words ), `${ can[ n ].id } reads as its id or with a gap in ${ tag }: ${ words }` );
			assert.deepEqual( read.filter( ( words, n ) => read.indexOf( words ) !== n ), [], `and no two read alike in ${ tag }` );
			all.push( read.length );

		}
		language.setLocale( was );
		return `${ all[ 0 ] } options of ${ kinds.size } kinds, each a sentence of its own in ${ all.length } languages`;

	},

	async day( m ) {

		// the stand-in's choices a minute and a half late, a mind's answers ten minutes late
		const late = { choice: 90, mind: 600 }, inner = new m.StandInAgent(), waiting = [];
		let tick = 0, thoughts = 0, chosen = 0;
		const wished = new Set();
		const later = ( line, answer ) => new Promise( ( resolve ) => waiting.push( { due: tick + late[ line ], answer: () => resolve( answer ) } ) );
		const agent = {
			// (each body chooses to think once, when it has seen the chest stand)
			choose: ( p, who ) => {

				const wish = ! wished.has( who ) && p.recent.some( ( r ) => r.event.kind === 'built' );
				if ( wish ) wished.add( who );
				return later( 'choice', { ...inner.choose( p, who ), ...( wish ? { mind: 'think' } : {} ) } );

			},
			think: ( p, who, why ) => {

				thoughts ++;
				if ( why.includes( 'think' ) ) chosen ++;
				return later( 'mind', [
					...p.recent.filter( ( r ) => r.unread ).map( ( r ) => ( { tool: 'say', args: { words: `heard ${ r.event.words }`, to: 'player' } } ) ),
					...( why.includes( 'think' ) ? [ { tool: 'say', args: { words: 'it stands' } } ] : [] ),
					{ tool: 'write', args: { document: 'self', text: `${ p.self.name }, ${ thoughts }` } },
					{ tool: 'intend', args: { text: 'the site first' } },
				] );

			},
		};
		const session = new m.Session( input, agent ), sim = m.newGame( input, { seed: 2 } );
		session.install( sim );
		const heard = [];
		session.listen( ( e ) => heard.push( e ) );
		placeFirst( sim );
		const asked = [ 'one', 'two', 'three' ];
		for ( ; tick < 24 * HOUR; tick ++ ) {

			if ( tick % ( 3 * HOUR ) === HOUR && tick / HOUR < 9 ) session.speak( asked[ Math.floor( tick / ( 3 * HOUR ) ) ], 'all' );
			session.advance( 1, 24 * HOUR );
			const due = waiting.filter( ( x ) => x.due <= tick );
			if ( due.length === 0 ) continue;
			for ( const x of due ) waiting.splice( waiting.indexOf( x ), 1 )[ 0 ].answer();
			await settle();

		}
		session.look();
		assert.ok( heard.some( ( e ) => e.kind === 'built' ), 'the chest is built' );
		assert.deepEqual( heard.filter( ( e ) => e.kind === 'need' || e.kind === 'died' && e.cause !== 'old-age' ), [], 'nobody is in want' );
		for ( const v of sim.state.villagers ) for ( const words of asked ) assert.equal( heard.filter( ( e ) => e.kind === 'said' && e.who === v.id && e.to === 'player' && e.words === `heard ${ words }` ).length, 1, `${ v.id } answers ${ words }, once` );
		assert.ok( chosen > 0 && heard.some( ( e ) => e.words === 'it stands' ), 'its own choice to think has the mind asked' );
		assert.ok( sim.state.villagers.every( ( v ) => v.mind.documents.self !== '' && v.mind.intent !== '' ), 'and they wrote and intended' );
		return `a day with every answer late: ${ thoughts } thoughts, the player answered ${ asked.length } times by each, nobody in want`;

	},

};

// ------------------------------------------------------------------ the run

await checkParts( {
	tool: 'verify-agent', faults: FAULTS, parts,
	files: [ 'sim/Sim.ts', 'sim/agent.ts', 'sim/activities.ts', 'sim/senses.ts', 'sim/speech.ts', 'sim/mind.ts', 'sim/needs.ts', 'sim/supply.ts', 'sim/content/actions.ts', 'sim/content/campfire.ts', 'sim/marks.ts', 'sim/registry.ts', 'sim/buildings.ts', 'sim/items.ts', 'sim/standin.ts', 'Session.ts' ],
} );
