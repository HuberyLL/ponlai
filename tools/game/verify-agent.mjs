// Checks what stands between the islanders and what decides for them: the list, the waking, the mind.
//
// It plays the simulation headless in node and asserts what each rule promises of the things an
// islander can do (packages/game/sim/activities.ts and the activities in content/), of what reaches
// it and has its agent asked (senses.ts, Sim.ts `ask` and `think`), of speaking (speech.ts) and of
// what its mind keeps (mind.ts). The agents it plays with are its own: one that answers late, when
// the check says, for whatever waits on a language model; and one that plays a day so. Run it after
// a change to any of them; it is part of `npm run check`. What the islanders make of it over days
// with the stand-in is tools/game/verify-gathering.mjs, verify-felling.mjs and verify-supply.mjs.
//
// Usage:
//   node tools/game/verify-agent.mjs [--only part]
//
// Options:
//   --only PART   only the part named (a name below) and its planted faults
//
// The parts, each a set of promises:
// - list: what can be done comes from what the islander perceives: a store never stood at offers
//   nothing, one it left offers what it last saw there, wrong or not; each thing, each use and each
//   place it comes from is an entry of its own; nothing is left out for not being sensible (a fed
//   islander may eat, a rested one sleep); a pine is offered once marked, a shrub as its kind;
//   every entry can be set out on, waiting is always there, and no id comes twice.
// - plan: one with a mind has on its list what its plan names and can be done now, in the plan's
//   order, what the player asked for and waiting, and can choose nothing else; with a need at its
//   critical line what eases it is back, and only that; what no plan can hold is refused; a new plan
//   goes on counting what the old one was at; a plan is saved.
// - until: a thing to do is over, and told once, when it has come as far as the plan said: so many
//   pieces of its own since it was planned, so many times, with nothing of it left, or so already,
//   whoever saw to it; what only could not be done is not over, what cannot be done now holds up
//   nothing after it, and what is under way is over only where a trip ends, whatever breaks it off
//   counted; a store is given no more than it is to keep.
// - standing: a thing kept so many in its place is never over or told done; met, it is off the list
//   and holds up nothing after it; short (a fire burnt down), it is back on its own, and the trips
//   stop at what it keeps; refused with a number of pieces or times; a plan done has nobody's mind
//   asked, one with nothing of it that can be done now and one with no plan do.
// - going on: work in hand goes on trip after trip with nobody asked and is told finished once; with
//   a need at its critical line each trip's end asks; what another has seen to is found out there;
//   the same thing planned again further on waits its turn.
// - minding: the mind is asked for with no plan, with nothing left of it and when something of it
//   could not be done; a new plan is left alone for an hour and a reason not repeated within one,
//   but for a need at its critical line; a wish to speak is never held back.
// - trim: a long list loses entries of its longest kind, what the player asked for last; what is
//   under way, what the plan names and waiting stay.
// - carry out: an activity ends done, failed with its reason, or interrupted, told once; what could
//   not be done is not offered for half a game hour; a site is brought what it lacks over as many
//   trips as it takes and no more, by three at once too; what was to come from the ground comes
//   from there, never out of the bag; what another is bringing keeps nobody from bringing theirs; a
//   wait lasts its hour.
// - grove: marking one clump marks the patch it grows in, as one mark and one thing on the list
//   that says how much it gives in all; any clump of it finds the mark and clears it; it ends with
//   the last culm; a mark of a save from before patches asks for its clump alone.
// - reach: which events reach whom (the one it is about, those in earshot, in sight, everyone), for
//   every kind of event there is, and who is asked for it; someone asleep hears and sees nothing.
// - waking: an agent is asked once for all that happened, never for nothing, and again for what
//   happened while it thought.
// - late: an answer that comes late is done if it still can be, else refused and asked again a game
//   minute later; a question that fails, the same; the answer of an agent since replaced is
//   dropped.
// - save: a game saved with both questions in flight asks both again once loaded, for the same
//   reasons and with the player's words still unread.
// - player: the player's words reach those they are for wherever they are, but for the sleeping;
//   they are kept, whatever happens since, until a mind's answer is acted on; without a mind
//   nothing waits.
// - speech: one line at a time, for as long as its words take, the rest in their order, five at
//   most, longer words cut into lines; to someone on the island or the player; kept through sleep
//   until waking; saved.
// - mind: the documents and the plan replaced whole, refused whole over their length; a new plan
//   has the body's agent asked and a document nobody; a mind's answer never moves the body, and
//   neither question waits for the other.
// - words: every entry of a list reads as a sentence in each language, never as its id.
// - day: a day played by an agent whose every answer comes late and whose mind answers the player,
//   writes and plans: the chest built, nobody in want, every word of the player's answered.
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
	[ 'list', 'sim/senses.ts', '! atBuilding( sim.grid, b, v.pos ) || ! isAware( v )', '! isAware( v )', /a store never stood at/ ],
	[ 'list', 'sim/content/carrying.ts', '	return out;\n', '	return out.slice( 0, 1 );\n', /each place it comes from/ ],
	[ 'list', 'sim/content/use.ts', 'list: ( p ) => itemKinds()', 'list: ( p ) => p.body.satiety > 90 ? [] : itemKinds()', /a fed islander may eat/ ],
	[ 'list', 'sim/content/take.ts', 'if ( ways[ way ].marked !== undefined ) continue;', '', /an unmarked pine/ ],
	[ 'list', 'sim/content/wait.ts', '[ { args: {} } ]', '[]', /waiting is there/ ],
	[ 'list', 'sim/content/sleep.ts', '>= NEED_MAX ? []', '> NEED_MAX ? []', /cannot sleep/ ],
	[ 'plan', 'sim/activities.ts', 'id.startsWith( `${ entry } ` )', 'id.startsWith( entry )', /begins alike/ ],
	[ 'plan', 'sim/activities.ts', 'return minded( sim ) ? planned( sim, body, p, list ) : list;', 'return list;', /nothing else is on it/ ],
	[ 'plan', 'sim/activities.ts', 'for ( const c of list ) if ( c.asked ) add( c );', '', /the player asked for/ ],
	[ 'plan', 'sim/activities.ts', '<= CRITICAL_NEED );', '<= 0 );', /what quenches it is back/ ],
	[ 'plan', 'sim/content/carry.ts', 'carried( p, item ) === 0 && ! fitsKnown( p, item )', 'false', /room for what quenches/ ],
	[ 'plan', 'sim/content/sleep.ts', 'eases: () => [ \'energy\' ],', '', /sleep is back/ ],
	[ 'plan', 'sim/mind.ts', 'at < 0 ? { did: 0, got: 0 }', 'at < 9 ? { did: 0, got: 0 }', /goes on from where it stood/ ],
	[ 'plan', 'sim/mind.ts', 'before.splice( at, 1 )[ 0 ]', 'before[ at ]', /as one thing of the new/ ],
	[ 'plan', 'sim/mind.ts', ' && t.amount === given.amount', '', /with another number/ ],
	[ 'plan', 'sim/mind.ts', ' && t.times === given.times', '', /another number of times/ ],
	[ 'until', 'sim/activities.ts', 'if ( left < Infinity ) doing.left', 'if ( false ) doing.left', /no more than it was to/ ],
	[ 'until', 'sim/activities.ts', '	task.got += doing.got ?? 0;\n', '', /no more than it was to/ ],
	[ 'until', 'sim/activities.ts', ': turn && task.did > 0 && ! all.some(', ': task.did > 0 && ! all.some(', /more is still to come/ ],
	[ 'until', 'sim/activities.ts', '			task.over = true;\n			sim.emit(', '			task.over = true;\n			if ( false ) sim.emit(', /told once/ ],
	[ 'until', 'sim/content/chest.ts', 'const n = Math.min( have, left, ', 'const n = Math.min( have, ', /no more than it was to/ ],
	[ 'until', 'sim/activities.ts', '( turn && def?.already?.( p, args ) )', 'false', /where it would go already/ ],
	[ 'until', 'sim/activities.ts', '} else if ( now.some( named ) ) turn = false;', '} else turn = false;', /holds up nothing/ ],
	[ 'until', 'sim/content/build.ts', 'already: ( p, { place } ) =>', 'already: ( p, { place } ) => false &&', /finished by another/ ],
	[ 'until', 'sim/content/feed.ts', 'already: ( p, { place: named, item } ) =>', 'already: ( p, { place: named, item } ) => false &&', /no more than it holds/ ],
	[ 'until', 'sim/activities.ts', 'doing && ! ended ? taskOf', 'false ? taskOf', /reached by another on the way/ ],
	[ 'until', 'sim/activities.ts', '	settle( body, doing );\n	credit(', '	credit(', /just before it was broken off/ ],
	[ 'until', 'sim/activities.ts', '	creditSoFar( sim, body );\n	finish(', '	finish(', /just before it was broken off/ ],
	[ 'until', 'sim/mind.ts', '		creditSoFar( sim, body );\n', '', /before the plan was made/ ],
	[ 'until', 'sim/activities.ts', '! all.some( named );', '! now.some( named );', /only could not be done/ ],
	[ 'going on', 'sim/activities.ts', 'if ( step.end === \'done\' && minded( sim ) && goesOn(', 'if ( false && goesOn(', /nobody is asked/ ],
	[ 'going on', 'sim/activities.ts', 'if ( isPressed( body.needs ) ) return false;', '', /thirst at its critical line/ ],
	[ 'going on', 'sim/activities.ts', 'handles === true || handles === what', 'handles', /a piece counts once/ ],
	[ 'minding', 'sim/senses.ts', 'tick < ( wake.minded[ why ] ?? - Infinity ) + SETTLED || ', '', /not again for an hour/ ],
	[ 'minding', 'sim/senses.ts', ' || ( why === \'think\' && tick < wake.settled )', '', /a new plan is left/ ],
	[ 'minding', 'sim/senses.ts', 'if ( why === \'think\' && isPressed( v.needs ) ) why = \'pressed\';', '', /pressed is not held back/ ],
	[ 'minding', 'sim/Sim.ts', 'if ( agent.think && ! hasToDo( p.can ) && ! p.plan.done ) wakeMind( this, v, \'plan\' );', '', /no plan has the mind asked/ ],
	[ 'minding', 'sim/activities.ts', 'wakeMind( sim, body, \'stuck\' );', ';', /could not be done has/ ],
	[ 'going on', 'sim/activities.ts', 'next.asked || ( task && wants( sim, body, p, task ) )', 'task && wants( sim, body, p, task )', /the player marked is gone on/ ],
	[ 'going on', 'sim/activities.ts', 'next.asked || ( task && wants( sim, body, p, task ) )', 'next.asked || taskOf( sim, body, id )', /waits its turn/ ],
	[ 'standing', 'sim/activities.ts', 'if ( task.keep !== undefined ) {', 'if ( false ) {', /never over/ ],
	[ 'standing', 'sim/activities.ts', 'inPlace: keep === undefined || ! def?.holds ? Infinity : keep - def.holds( sim, body, args )', 'inPlace: keep === undefined || ! def?.holds ? Infinity : keep', /off the list|a plan done has no mind asked/ ],
	[ 'standing', 'sim/activities.ts', 'if ( short( sim, body, p, task ) && now.some( named ) ) turn = false;', 'if ( now.some( named ) ) turn = false;', /holds up nothing/ ],
	[ 'standing', 'sim/activities.ts', 'next.asked || ( task && wants( sim, body, p, task ) )', 'next.asked || ( task && ! task.over )', /stops at what it keeps/ ],
	[ 'standing', 'sim/activities.ts', 'task.keep === undefined ? ! task.over : short( sim, body, p, task )', '! task.over', /stops at what it keeps|off the list|a plan done has no mind asked/ ],
	[ 'standing', 'sim/Sim.ts', ' && ! p.plan.done ) wakeMind(', ' ) wakeMind(', /a plan done has no mind asked/ ],
	[ 'standing', 'sim/activities.ts', 'done: ( text !== \'\' || tasks.length > 0 ) && ', 'done: ', /one with no plan has the mind asked/ ],
	[ 'standing', 'sim/activities.ts', '&& ! wanting.includes( true ) };', '};', /nothing of it can be done now|a plan done has no mind asked/ ],
	[ 'standing', 'sim/mind.ts', 'if ( keep !== undefined && ( amount ?? times ) !== undefined )', 'if ( false )', /with a number of pieces|times/ ],
	[ 'minding', 'sim/senses.ts', 'PLANLESS.includes( why ) ? 0 : wake.thinking.length', 'wake.thinking.length', /once the mind is free/ ],
	[ 'minding', 'sim/mind.ts', '		planAnew( sim, body );\n', '', /a new plan is left|planned anew meanwhile/ ],
	[ 'minding', 'sim/senses.ts', 'if ( wake.mind.includes( why ) ) {', 'if ( false ) {', /planned anew meanwhile/ ],
	[ 'minding', 'sim/Sim.ts', 'if ( agent.think ) review( this, v, sense( this, v ) );', '', /gone through before he is asked/ ],
	[ 'carry out', 'sim/content/person.ts', 'if ( body.activity?.does === \'follow\' && beside && ! leader.path )', 'if ( false )', /an activity ends/ ],
	[ 'trim', 'sim/activities.ts', ' || c.planned !== undefined;', ';', /what the plan names/ ],
	[ 'trim', 'sim/activities.ts', '( unasked.length > 0 ? unasked : of ).pop()', 'of.pop()', /asked for goes last/ ],
	[ 'list', 'sim/content/sleep.ts', 'id !== p.self.id && asleep( p, id )', 'id !== p.self.id', /on their way to it/ ],
	[ 'trim', 'sim/activities.ts', 'c.doing || activityDef( c.does )?.always', 'activityDef( c.does )?.always', /under way stays/ ],
	[ 'carry out', 'sim/activities.ts', 'if ( outcome === \'failed\' ) body.couldNot', 'if ( outcome === \'done\' ) body.couldNot', /not offered/ ],
	[ 'carry out', 'sim/activities.ts', 'interruptActivity( sim, body, `chose ${ id }` );', '', /told interrupted/ ],
	[ 'carry out', 'sim/work.ts', 'if ( id === except || activity?.args.place !== place || ! activity.load ) continue;', 'continue;', /no more than it lacks/ ],
	[ 'carry out', 'sim/content/feed.ts', 'from !== BAG && ! doing.did.take', 'from !== BAG && have === 0', /taken from where it was chosen/ ],
	[ 'carry out', 'sim/content/build.ts', 'from !== BAG && take <= put', 'from !== BAG && have === 0', /taken from where it was chosen/ ],
	[ 'carry out', 'sim/content/build.ts', '			delete doing.load;\n', '', /counted once/ ],
	[ 'carry out', 'sim/content/build.ts', 'list: ( p ) => p.work.flatMap( ( w ) => Object.keys( w.needs ?? {} )', 'list: ( p ) => p.work.flatMap( ( w ) => Object.keys( w.needs ?? {} ).filter( ( item ) => w.needs![ item ] > count( w.coming ?? {}, item ) )', /someone else is bringing/ ],
	[ 'grove', 'sim/marks.ts', 'if ( r && y && sim.resources.patchOf( place ) ) made.left', 'if ( false ) made.left', /the whole patch/ ],
	[ 'grove', 'sim/marks.ts', 'return sim.state.systems.marks.list.find( ( m ) => m.action === action && ( m.place === place || ( patch?.includes( m.place ) ?? false ) ) );', 'return sim.state.systems.marks.list.find( ( m ) => m.action === action && m.place === place );', /finds its mark/ ],
	[ 'grove', 'sim/content/take.ts', '{ end: \'interrupted\', reason', '{ end: \'failed\', reason', /marked again/ ],
	[ 'reach', 'sim/senses.ts', 'export const EARSHOT = 15;', 'export const EARSHOT = 19;', /said reaches/ ],
	[ 'reach', 'sim/senses.ts', 'return call?.tool !== \'do\' || ! isUnaware', 'return true || ! isUnaware', /asleep/ ],
	[ 'reach', 'sim/senses.ts', '{ event: e, ...again( v, e ) }', '{ event: e }', /remembered once/ ],
	[ 'reach', 'sim/senses.ts', 'wrote: { by: [ \'self\' ], quiet: [ \'self\' ] }', 'wrote: { by: [ \'self\' ] }', /wrote has .* asked/ ],
	[ 'waking', 'sim/Sim.ts', '		v.wake.due = false;\n', '', /nobody asks/ ],
	[ 'waking', 'sim/senses.ts', '		v.wake.due = true;\n', '', /asked for what happened/ ],
	[ 'waking', 'sim/activities.ts', 'if ( outcome !== \'interrupted\' ) body.wake.after', 'if ( false ) body.wake.after', /once a game minute/ ],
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
	[ 'mind', 'sim/senses.ts', 'planned: { by: [ \'self\' ] }', 'planned: { by: [ \'self\' ], quiet: [ \'self\' ] }', /a new plan has/ ],
	[ 'words', 'ui/data/activities.ts', 'args.use ?? args.way;', 'args.way ?? args.length;', /reads as its id|read alike/ ],
	[ 'words', 'ui/data/words.ts', 'same.length > 1 && n >= 0 ?', 'false ?', /read alike/ ],
	[ 'day', 'sim/Sim.ts', 'if ( agent.think && ( mind === \'speak\' || mind === \'think\' ) ) wakeMind( this, v, mind );', '', /its own wish to speak/ ],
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

/** stands a body on the centre of the open cell of the main ground nearest `d` metres from p */
function standAt( sim, v, p, d ) {

	const { grid } = sim;
	let best = - 1, err = Infinity;
	for ( let k = 0; k < grid.open.length; k ++ ) {

		if ( grid.region[ k ] !== grid.main ) continue;
		const e = Math.abs( Math.hypot( grid.centreX( k ) - p.x, grid.centreZ( k ) - p.z ) - d );
		if ( e < err ) [ best, err ] = [ k, e ];

	}
	const c = grid.centreOf( best );
	Object.assign( v, { pos: { ...c }, prev: { ...c }, path: null, action: null } );

}

/** a chest placed `d` metres from a body and built, holding `items` */
function chestAt( m, sim, v, d, items = {} ) {

	const { id } = placeFirst( sim, 'chest', ( x, z ) => Math.abs( Math.hypot( x - v.pos.x, z - v.pos.z ) - d ) );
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
const ended = ( events, who ) => events.filter( ( e ) => e.kind === 'finished' && e.who === who ).map( ( e ) => [ e.does, e.outcome, ...( e.reason === undefined ? [] : [ e.reason ] ) ] );

// ------------------------------------------------------------------ the parts

const parts = {

	list( m ) {

		const sim = game( m ), [ v ] = sim.state.villagers;
		const chest = chestAt( m, sim, v, 12, { coconut: 2 } );
		sim.step( 1 );
		assert.ok( ! ids( m, sim, v ).some( ( id ) => id.endsWith( chest.id ) && id !== `goto ${ chest.id }` ), 'a store never stood at offers nothing but the walk there' );
		assert.equal( choose( m, sim, v, `goto ${ chest.id }` ).ok, true );
		finish( sim, v );
		sim.step( 1 );
		assert.ok( ids( m, sim, v ).includes( `pick coconut ${ chest.id }` ), 'stood at, it offers what it holds' );
		// left, and emptied by someone behind its back: it goes by what it saw, and finds out there
		standAt( sim, v, chest, 12 );
		sim.step( 1 );
		chest.items = {};
		v.bag = { coconut: 1 };
		sim.state.piles.push( { id: 'pile1', x: v.pos.x, z: v.pos.z, items: { coconut: 1 } } );
		v.needs.satiety = v.needs.hydration = v.needs.energy = 100;
		const now = ids( m, sim, v );
		assert.deepEqual( now.filter( ( id ) => id.startsWith( 'use coconut drink' ) ), [ 'bag', 'ground', chest.id ].map( ( from ) => `use coconut drink ${ from }` ), 'a fed islander may eat, and each place it comes from is an entry' );
		for ( const use of Object.keys( m.itemKind( 'coconut' ).uses ) ) assert.ok( now.includes( `use coconut ${ use } bag` ), `each use is an entry (${ use })` );
		for ( const [ energy, hour, may ] of [ [ 100, 12, false ], [ 100, 22, false ], [ 98, 12, true ] ] ) {

			v.needs.energy = energy;
			const p = m.perceive( sim, v );
			assert.equal( m.activityDef( 'sleep' ).list( { ...p, time: { ...p.time, hour } } ).length > 0, may, `with ${ energy } of energy at ${ hour }:00 one ${ may ? 'may' : 'cannot' } sleep` );

		}
		assert.deepEqual( now.filter( ( id ) => id.startsWith( 'wait' ) ), [ 'wait' ], 'waiting is there' );
		assert.ok( now.includes( 'take gather shrub' ) && ! now.some( ( id ) => id.startsWith( 'take gather shrub:' ) ), 'a shrub is offered as its kind' );
		const pine = sim.resources.list.find( ( r ) => r.kind === 'pine' && m.markRefusal( sim, r.id ) === null ), here = { ...v.pos };
		standAt( sim, v, pine, 0 );
		const beside = m.perceive( sim, v );
		assert.ok( beside.atHand.some( ( h ) => h.place === pine.id ) && ! beside.can.some( ( c ) => c.id.startsWith( 'take fell' ) ), 'an unmarked pine is not offered, standing at it too' );
		standAt( sim, v, here, 0 );
		assert.equal( m.mark( sim, pine.id ), null );
		assert.ok( ids( m, sim, v ).includes( `take fell ${ pine.id }` ), 'a marked one is, by itself' );
		// a bed someone is on their way to is free still; one seen slept in is not
		const w = sim.villager( sim.addIslander( { sex: 'female', age: 30 } ) ), bed = placeFirst( sim, 'bed', ( x, z ) => Math.hypot( x - v.pos.x, z - v.pos.z ) );
		sim.state.buildings.at( - 1 ).worked = m.buildingKind( 'bed' ).work;
		assert.equal( choose( m, sim, w, `goto ${ bed.id }` ).ok, true );
		assert.ok( ids( m, sim, v ).includes( `sleep ${ bed.id }` ), 'a bed is offered while someone is on their way to it' );
		finish( sim, w );
		assert.equal( m.act( sim, w.id, [ { tool: 'do', args: { action: 'sleep', place: bed.id } } ] )[ 0 ].ok, true );
		assert.ok( ! ids( m, sim, v ).includes( `sleep ${ bed.id }` ), 'and not while someone is seen asleep in it' );
		const all = ids( m, sim, v );
		assert.equal( new Set( all ).size, all.length, 'no id comes twice' );
		for ( const id of all ) {

			const loaded = m.loadGame( sim.save(), input ), w = loaded.state.villagers[ 0 ];
			assert.deepEqual( choose( m, loaded, w, id ), { ok: true, value: id }, 'every entry can be set out on' );
			assert.equal( m.activityId( w.activity.does, w.activity.args ), id, 'and is what it set out to do' );

		}
		assert.equal( choose( m, sim, v, `pick coconut ${ chest.id }` ).ok, true );
		assert.deepEqual( ended( finish( sim, v ), v.id ), [ [ 'pick', 'failed', `${ chest.id } holds no coconut` ] ], 'a store emptied meanwhile is found out there' );
		return `${ all.length } entries, each set out on; a store offers what was last seen in it`;

	},

	plan( m ) {

		assert.deepEqual( [ 'feed campfire1 branch ground', 'feed campfire10 branch ground' ].map( ( id ) => m.isNamed( 'feed campfire1', id ) ), [ true, false ], 'the beginning of an id names it, never one that only begins alike' );
		const sim = game( m ), [ v ] = sim.state.villagers, chest = chestAt( m, sim, v, 12 );
		v.bag = { coconut: 1, branch: 1 };
		assert.ok( ids( m, sim, v ).length > 8, 'without a mind the list is whole' );
		sim.agent = new Slow();
		assert.deepEqual( ids( m, sim, v ), [ 'wait' ], 'with a mind and no plan nothing else is on it' );
		const plan = ( ...tasks ) => m.act( sim, v.id, [ { tool: 'plan', args: { text: 'x', tasks } } ], 'mind' )[ 0 ];
		assert.equal( plan( { what: `store ${ chest.id } branch`, amount: 9 }, { what: 'take gather shrub', amount: 9 }, { what: 'use coconut drink' }, { what: 'feed campfire2 branch' } ).ok, true );
		const of = () => m.perceive( sim, v ).can;
		assert.deepEqual( of().map( ( c ) => [ c.id, c.planned ] ), [ [ `store ${ chest.id } branch`, `store ${ chest.id } branch` ], [ 'take gather shrub', 'take gather shrub' ], [ 'use coconut drink bag', 'use coconut drink' ], [ 'wait', undefined ] ], 'the plan\'s in the plan\'s order, what cannot be done now passed over, waiting last' );
		assert.deepEqual( choose( m, sim, v, 'drop branch' ), { ok: false, reason: 'drop branch cannot be done now' }, 'what it does not name cannot be chosen' );
		const pine = sim.resources.list.find( ( r ) => r.kind === 'pine' && m.markRefusal( sim, r.id ) === null );
		m.mark( sim, pine.id );
		assert.equal( of().at( - 2 ).id, `take fell ${ pine.id }`, 'what the player asked for is on it, after the plan' );
		// a need at its critical line: what answers it is back, and only then
		plan( { what: 'take gather shrub', amount: 9 } );
		v.needs.hydration = 21;
		assert.ok( ! ids( m, sim, v ).some( ( id ) => id.includes( 'coconut' ) ), 'thirsty, but not critically: the plan stands' );
		v.needs.hydration = 20;
		const back = of();
		assert.ok( [ 'use coconut drink bag', 'take gather palm' ].every( ( id ) => back.some( ( c ) => c.id === id && c.planned === undefined ) ), 'with thirst at its critical line what quenches it is back' );
		assert.equal( back[ 0 ].id, 'take gather shrub', 'and the plan stays in front: which is done is the agent\'s to choose' );
		assert.ok( ! back.some( ( c ) => c.does === 'sleep' ), 'and nothing else is' );
		v.bag = { stone: Math.floor( sim.loadLimit( v ) / m.weightOfKind( 'stone' ) ) };
		v.bag.branch = Math.floor( ( sim.loadLimit( v ) - v.bag.stone * m.weightOfKind( 'stone' ) ) / m.weightOfKind( 'branch' ) );
		assert.ok( ids( m, sim, v ).includes( 'drop stone' ), 'with no room for what quenches it, what is carried may be put down' );
		v.needs.hydration = 100;
		v.needs.energy = 20;
		assert.ok( ids( m, sim, v ).includes( 'sleep ground' ), 'hardly able to stay awake, sleep is back' );
		v.needs.energy = 100;
		// what is refused, and what stays
		for ( const bad of [ { what: 'fly south' }, { what: 'use coconut drink', amount: 3 }, { what: 'take gather shrub', keep: 3 } ] ) assert.equal( plan( bad ).ok, false, `${ JSON.stringify( bad ) } is refused` );
		assert.equal( v.mind.plan.tasks[ 0 ].what, 'take gather shrub', 'and the plan stays as it was' );
		Object.assign( v.mind.plan.tasks[ 0 ], { did: 1, got: 4 } );
		plan( { what: 'use coconut drink', times: 2 }, { what: 'take gather shrub', amount: 9 }, { what: 'take gather shrub', amount: 9 } );
		assert.deepEqual( v.mind.plan.tasks, [ { what: 'use coconut drink', times: 2, did: 0, got: 0 }, { what: 'take gather shrub', amount: 9, did: 1, got: 4 }, { what: 'take gather shrub', amount: 9, did: 0, got: 0 } ], 'what the old plan was at goes on from where it stood, as one thing of the new' );
		assert.deepEqual( m.loadGame( sim.save(), input ).state.villagers[ 0 ].mind.plan, v.mind.plan, 'a plan is saved' );
		plan( { what: 'take gather shrub' } );
		v.mind.plan.tasks[ 0 ].got = 9;
		plan( { what: 'take gather shrub', amount: 4 } );
		assert.equal( v.mind.plan.tasks[ 0 ].got, 0, 'with another number it is counted from now' );
		plan( { what: 'use coconut drink', times: 3 } );
		v.mind.plan.tasks[ 0 ].did = 1;
		plan( { what: 'use coconut drink' } );
		assert.equal( v.mind.plan.tasks[ 0 ].did, 0, 'to be done another number of times, it is counted from now' );
		return 'the plan\'s in its order, then what the player asked for, what answers a critical need, and waiting; nothing else';

	},

	until( m ) {

		const sim = game( m ), [ v ] = sim.state.villagers, chest = chestAt( m, sim, v, 12 ), events = [];
		sim.agent = new Slow();
		const plan = ( ...tasks ) => m.act( sim, v.id, [ { tool: 'plan', args: { text: 'x', tasks } } ], 'mind' )[ 0 ];
		const over = () => v.mind.plan.tasks.map( ( t ) => t.over === true ), told = () => events.filter( ( e ) => e.kind === 'fulfilled' ).map( ( e ) => e.what );
		// (the first thing on the list, over and over, until there is nothing of the plan)
		const play = ( hours = 12 ) => {

			events.length = 0;
			for ( let t = 0; t < hours * HOUR; t ++ ) {

				for ( const need in v.needs ) v.needs[ need ] = 100;
				if ( ! v.activity ) {

					m.review( sim, v, m.perceive( sim, v ) );
					const [ next ] = m.perceive( sim, v ).can;
					if ( ! next?.planned ) break;
					assert.equal( choose( m, sim, v, next.id ).ok, true );

				}
				sim.step( 1 );
				events.push( ...sim.take() );

			}

		};
		// more than one load: gathered so many in all and no more, and the chest then holds so many
		const load = Math.floor( sim.loadLimit( v ) / m.weightOfKind( 'branch' ) ), many = load + 5, gather = 'take gather shrub', store = `store ${ chest.id } branch`;
		plan( { what: gather, amount: many }, { what: store } );
		play( 48 );
		const got = events.filter( ( e ) => e.kind === 'gathered' ).reduce( ( n, e ) => n + e.count, 0 ), most = 2;
		assert.ok( got >= many && got < many + most, `so many are gathered, over more than a load, and no more than it was to (${ got } of ${ many }, ${ load } a load)` );
		assert.deepEqual( [ chest.items.branch, v.bag.branch ?? 0 ], [ got, 0 ], 'what has no number is done until nothing of it is left, and not while more is still to come' );
		assert.deepEqual( told(), [ gather, store ], 'each is told once as it is done' );
		assert.deepEqual( over(), [ true, true ] );
		// what is in a place counts whoever put it there
		v.bag = { branch: 9 };
		chest.items = { branch: 3 };
		v.stores[ chest.id ] = { items: { branch: 3 }, room: 90 };
		plan( { what: store, keep: 5 } );
		play();
		assert.deepEqual( [ chest.items.branch, v.bag.branch ], [ 5, 7 ], 'a store is given no more than it was to keep' );
		// so many of its own, whatever is there already
		plan( { what: store, amount: 3 } );
		play();
		assert.deepEqual( [ told(), chest.items.branch, v.bag.branch ], [ [ store ], 8, 4 ], 'so many of its own hand, whatever was there' );
		// once for what is whole in one doing, and as often as told
		v.bag = { coconut: 5 };
		plan( { what: 'use coconut drink', times: 3 }, { what: 'drop coconut' } );
		play();
		assert.deepEqual( [ v.bag.coconut ?? 0, told(), events.filter( ( e ) => e.kind === 'outcome' && e.call.tool === 'use' ).length ], [ 0, [ 'use coconut drink', 'drop coconut' ], 3 ], 'done as often as told, else once' );
		// where it would go already: over when the plan comes to it, and not before
		plan( { what: 'take gather shrub', amount: 1 }, { what: `goto ${ chest.id }` } );
		m.review( sim, v, m.perceive( sim, v ) );
		const early = [ v.mind.plan.tasks[ 1 ].over, m.perceive( sim, v ).atHand.some( ( h ) => h.place === chest.id ) ];
		plan( { what: `goto ${ chest.id }` }, { what: 'wait' } );
		m.review( sim, v, m.perceive( sim, v ) );
		assert.deepEqual( [ early, over() ], [ [ undefined, true ], [ true, false ] ], 'where it would go already, it has nothing to do there, once it comes to that' );
		// what another has finished is over, and what cannot be done now holds up nothing after it
		v.bag = {};
		const fire = placeFirst( sim, 'campfire', ( x, z ) => Math.abs( Math.hypot( x - v.pos.x, z - v.pos.z ) - 15 ) ), hearth = sim.state.buildings.at( - 1 );
		sim.step( 5 );
		const feed = `feed ${ fire.id } branch`, all = () => m.review( sim, v, m.perceive( sim, v ) ), build = { what: `build ${ fire.id }` };
		plan( build, { what: 'wait' } );
		all();
		assert.deepEqual( over(), [ false, false ] );
		hearth.worked = m.buildingKind( 'campfire' ).work;
		all();
		assert.deepEqual( over(), [ true, false ], 'what was finished by another is over' );
		hearth.stored = m.buildingKind( 'campfire' ).runs.most;
		// (fully rested, it cannot sleep)
		v.needs.energy = 100;
		plan( { what: 'sleep ground' }, { what: feed, keep: 99 }, { what: `goto ${ chest.id }` } );
		standAt( sim, v, chest, 1 );
		all();
		assert.deepEqual( [ over(), m.perceive( sim, v ).plan.wants ], [ [ false, false, true ], [ true, false, false ] ], 'what cannot be done now holds up nothing after it, and a fire takes no more than it holds' );
		// a store that holds so many before it is there: nothing is put in, and it is over there
		chest.items = { branch: 0 };
		standAt( sim, v, chest, 12 );
		v.bag = { branch: 9 };
		v.stores[ chest.id ] = { items: {}, room: 100 };
		plan( { what: store, keep: 5 } );
		assert.equal( choose( m, sim, v, store ).ok, true );
		sim.step( 3 );
		chest.items = { branch: 4 };
		v.stores[ chest.id ] = { items: { branch: 5 }, room: 95 };
		all();
		play();
		assert.deepEqual( [ chest.items.branch, over() ], [ 5, [ false ] ], 'what it keeps there, as he finds it there, and no more, goes in' );
		// a fire filled by another while he is on his way to it: not over under his hands
		hearth.stored = 0;
		v.bag = { branch: 3 };
		standAt( sim, v, hearth, 12 );
		plan( { what: feed } );
		assert.equal( choose( m, sim, v, `${ feed } bag` ).ok, true );
		sim.step( 3 );
		hearth.stored = m.buildingKind( 'campfire' ).runs.most;
		all();
		assert.deepEqual( over(), [ false ], 'reached by another on the way, it is not over under his hands' );
		// what its last action came to counts, though it is broken off before the next
		const put = ( n, then ) => {

			chest.items = {};
			v.bag = { branch: 12 };
			v.stores[ chest.id ] = { items: {}, room: 100 };
			plan( { what: store, amount: n } );
			assert.equal( choose( m, sim, v, store ).ok, true );
			for ( let t = 0; ! chest.items.branch && t < HOUR; t ++ ) sim.step( 1 );
			then();

		};
		put( 5, () => choose( m, sim, v, 'wait' ) );
		assert.deepEqual( [ v.mind.plan.tasks[ 0 ].got, v.activity?.does ], [ 5, 'wait' ], 'what went in just before it was broken off counts' );
		// what it had in hand before a plan is not the new plan's
		v.bag = {};
		m.interruptActivity( sim, v, 'x' );
		plan( { what: gather } );
		assert.equal( choose( m, sim, v, gather ).ok, true );
		for ( let t = 0; ( v.bag.branch ?? 0 ) < 4 && t < 12 * HOUR; t ++ ) sim.step( 1 );
		sim.take();
		plan( { what: gather, amount: 3 } );
		events.length = 0;
		while ( v.activity ) ( sim.step( 1 ), events.push( ...sim.take() ) );
		const since = events.filter( ( e ) => e.kind === 'gathered' ).reduce( ( n, e ) => n + e.count, 0 );
		assert.ok( since >= 3, `what was gathered before the plan was made does not count for it (${ since } since)` );
		// what only could not be done is not over
		plan( { what: gather }, { what: 'wait' } );
		v.mind.plan.tasks[ 0 ].did = 1;
		v.bag = {};
		v.couldNot[ gather ] = sim.state.systems.clock.tick + 600;
		all();
		assert.deepEqual( over(), [ false, false ], 'what only could not be done just now is not over' );
		return `${ many } branches asked for at ${ load } a load: ${ got } gathered; a store filled to its number, never past it`;

	},

	async 'going on'( m ) {

		const sim = game( m ), [ v ] = sim.state.villagers, chest = chestAt( m, sim, v, 12 ), slow = new Slow();
		const load = Math.floor( sim.loadLimit( v ) / m.weightOfKind( 'branch' ) );
		sim.state.piles.push( { id: 'pile9', x: v.pos.x, z: v.pos.z, items: { branch: 3 * load } } );
		// to a fire that takes three loads, trip after trip
		const fire = placeFirst( sim, 'campfire', ( x, z ) => Math.abs( Math.hypot( x - v.pos.x, z - v.pos.z ) - 15 ) ), site = sim.state.buildings.at( - 1 );
		site.worked = m.buildingKind( 'campfire' ).work;
		// (burning already, so that it starts is no news)
		site.stored = 1;
		sim.step( 60 );
		sim.agent = slow;
		const what = `feed ${ fire.id } branch`, before = 3 * load;
		m.act( sim, v.id, [ { tool: 'plan', args: { text: 'x', tasks: [ { what } ] } } ], 'mind' );
		const least = () => {

			for ( const need in v.needs ) v.needs[ need ] = 100;

		};
		sim.take();
		v.wake.due = false;
		assert.equal( choose( m, sim, v, `${ what } ground` ).ok, true );
		v.bag = { stone: Math.floor( ( sim.loadLimit( v ) - 3 ) / m.weightOfKind( 'stone' ) ) };
		const events = [], asked = [];
		for ( let t = 0, over = 0; over < 60 && t < 12 * HOUR; t ++ ) {

			least();
			sim.step( 1 );
			events.push( ...sim.take() );
			if ( v.mind.plan.tasks[ 0 ].over ) over ++;
			for ( const q of slow.take( 'choice', v.id ) ) {

				asked.push( q.p.activity?.does ?? null );
				q.answer( q.p.activity ? {} : { id: 'wait' } );
				await settle();

			}

		}
		assert.deepEqual( asked, [ null ], 'between its trips nobody is asked, only once it is over' );
		const trips = events.filter( ( e ) => e.kind === 'outcome' && e.call.args?.action === 'feed' && e.outcome === 'done' ).length;
		assert.ok( trips > 2, `several trips to a fire (${ trips })` );
		assert.deepEqual( events.filter( ( e ) => e.kind === 'finished' ).map( ( e ) => e.outcome ), [ 'done' ], 'and it is told finished once' );
		assert.ok( before > 0 && v.mind.plan.tasks[ 0 ].did === trips, 'each trip counted' );
		// the same thing planned twice with something between: the first done, the second waits its turn
		standAt( sim, v, chest, 1 );
		v.bag = {};
		chest.items = {};
		v.stores[ chest.id ] = { items: {}, room: 100 };
		m.act( sim, v.id, [ { tool: 'plan', args: { text: 'x', tasks: [ { what: 'take gather shrub', amount: 2 }, { what: `store ${ chest.id } branch` }, { what: 'take gather shrub', amount: 2 } ] } } ], 'mind' );
		assert.equal( choose( m, sim, v, 'take gather shrub' ).ok, true );
		for ( let t = 0; ! v.mind.plan.tasks[ 0 ].over && t < 12 * HOUR; t ++ ) ( least(), sim.step( 1 ) );
		assert.deepEqual( [ v.mind.plan.tasks[ 0 ].over, v.activity, m.perceive( sim, v ).can[ 0 ].planned ], [ true, null, `store ${ chest.id } branch` ], 'planned again further on, the same thing waits its turn' );
		slow.asked = [];
		// a need at its critical line: each trip's end asks
		site.stored = 0;
		sim.state.piles.push( { id: 'pile10', x: v.pos.x, z: v.pos.z, items: { branch: 3 * load } } );
		m.act( sim, v.id, [ { tool: 'plan', args: { text: 'x', tasks: [ { what } ] } } ], 'mind' );
		v.wake.asked = false;
		sim.agent = null;
		sim.agent = { choose: () => new Promise( () => {} ), think: () => new Promise( () => {} ) };
		assert.equal( choose( m, sim, v, `${ what } ground` ).ok, true );
		v.needs.hydration = 15;
		sim.take();
		const thirsty = finish( sim, v );
		assert.equal( thirsty.filter( ( e ) => e.kind === 'outcome' && e.call.args?.action === 'feed' ).length, 1, 'with thirst at its critical line it stops after the trip' );
		least();
		// fetched and put in, a piece counts once
		site.stored = 0;
		v.bag = {};
		m.act( sim, v.id, [ { tool: 'plan', args: { text: 'x', tasks: [ { what, amount: 4 } ] } } ], 'mind' );
		assert.equal( choose( m, sim, v, `${ what } ground` ).ok, true );
		const fed = finish( sim, v ).filter( ( e ) => e.kind === 'outcome' && e.call.args?.action === 'feed' ).reduce( ( n, e ) => n + e.call.args.count, 0 );
		assert.deepEqual( [ fed, v.mind.plan.tasks[ 0 ].got ], [ 4, 4 ], 'fetched and put in, a piece counts once' );
		// what the player marked goes on, planned or not, while some of it is left
		v.bag = {};
		site.stored = 0;
		sim.state.piles.push( { id: 'pile11', x: v.pos.x, z: v.pos.z, items: { branch: 3 * load } } );
		m.act( sim, v.id, [ { tool: 'plan', args: { text: 'x', tasks: [ { what: 'wait' } ] } } ], 'mind' );
		assert.equal( m.mark( sim, fire.id, 'feed' ), null );
		assert.equal( choose( m, sim, v, `${ what } ground` ).ok, true );
		const asks = finish( sim, v ).filter( ( e ) => e.kind === 'outcome' && e.call.args?.action === 'feed' ).length;
		assert.ok( asks > 1, `what the player marked is gone on with, trip after trip (${ asks })` );
		// one that finds at the store that it holds enough already: over, with nothing put in
		const store = `store ${ chest.id } branch`;
		v.bag = { branch: 2 };
		v.stores[ chest.id ] = { items: {}, room: 100 };
		m.act( sim, v.id, [ { tool: 'plan', args: { text: 'x', tasks: [ { what: 'wait' }, { what: store, keep: 4 } ] } } ], 'mind' );
		chest.items = { branch: 4 };
		assert.equal( choose( m, sim, v, store ).ok, true );
		for ( let t = 0; v.activity && t < HOUR; t ++ ) sim.step( 1 );
		assert.deepEqual( [ v.activity, chest.items.branch, m.perceive( sim, v ).plan.wants[ 1 ] ], [ null, 4, false ], 'what was seen to by another is met once he has come and found it so' );
		return `${ trips } trips to a fire, asked once at the end; with a need critical, after each`;

	},

	async minding( m ) {

		const sim = game( m ), [ v ] = sim.state.villagers, slow = new Slow();
		sim.agent = slow;
		const idle = async ( answer = {} ) => {

			for ( const q of slow.take( 'choice', v.id ) ) q.answer( { id: q.p.can.some( ( c ) => c.doing ) ? undefined : 'wait', ...answer } );
			await settle();

		};
		const asked = () => slow.take( 'mind', v.id );
		sim.step( 1 );
		const [ first ] = asked();
		assert.deepEqual( first?.why, [ 'plan' ], 'one with no plan has the mind asked' );
		await idle( { mind: 'think' } );
		first.answer( [ { tool: 'plan', args: { text: 'x', tasks: [ { what: 'take gather shrub', amount: 5 } ] } } ] );
		await settle();
		sim.step( 1 );
		assert.deepEqual( asked(), [], 'a wish that came while it thought is met by that' );
		const wish = async ( mind ) => {

			v.wake.due = true;
			v.wake.after = 0;
			sim.step( 1 );
			await idle( { mind } );
			sim.step( 1 );
			return asked();

		};
		assert.deepEqual( await wish( 'think' ), [], 'a new plan is left to itself' );
		const [ spoken ] = await wish( 'speak' );
		assert.deepEqual( spoken?.why, [ 'speak' ], 'a wish to speak is not held back' );
		spoken.answer( [] );
		await settle();
		v.needs.hydration = 10;
		const [ pressed ] = await wish( 'think' );
		assert.deepEqual( pressed?.why, [ 'pressed' ], 'one pressed is not held back by a new plan' );
		pressed.answer( [] );
		await settle();
		assert.deepEqual( await wish( 'think' ), [], 'for the same reason not again for an hour' );
		v.needs.hydration = 100;
		// (what is so already goes from the plan before what is left of it is put to him)
		await idle();
		const shop = chestAt( m, sim, v, 8 );
		v.activity = null;
		standAt( sim, v, shop, 1 );
		m.act( sim, v.id, [ { tool: 'plan', args: { text: 'x', tasks: [ { what: `goto ${ shop.id }` }, { what: 'take gather shrub', amount: 5 } ] } } ], 'mind' );
		v.wake.due = true;
		v.wake.after = 0;
		sim.step( 1 );
		assert.equal( v.mind.plan.tasks[ 0 ].over, true, 'his plan is gone through before he is asked' );
		await idle();
		const pass = ( seconds ) => {

			for ( let t = 0; t < seconds; t ++ ) {

				for ( const need in v.needs ) v.needs[ need ] = 100;
				sim.step( 1 );

			}

		};
		pass( m.SETTLED );
		await idle();
		for ( const q of asked() ) q.answer( [] );
		await settle();
		pass( m.SETTLED );
		const [ later ] = await wish( 'think' );
		assert.ok( later, 'an hour on a wish to think counts again' );
		later.answer( [] );
		await settle();
		// nothing left of the plan while the mind is at something else: asked for it after, unless it planned
		const greeted = async ( answer ) => {

			v.recent = [];
			sim.emit( { kind: 'said', tick: sim.state.systems.clock.tick, who: 'player', words: 'x', to: [ v.id ] } );
			sim.step( 2 );
			const [ greeting ] = asked();
			m.act( sim, v.id, [ { tool: 'plan', args: { text: '', tasks: [] } } ], 'mind' );
			delete v.wake.minded.plan;
			v.wake.due = true;
			v.wake.after = 0;
			// (until nothing has happened that it is still to be asked for)
			for ( let t = 0; t < 200; t ++ ) {

				sim.step( 1 );
				await idle();

			}
			greeting.answer( answer );
			await settle();
			sim.step( 1 );
			return asked();

		};
		const [ after ] = await greeted( [] );
		assert.deepEqual( after?.why, [ 'plan' ], 'with nothing to do, it is asked once the mind is free' );
		after.answer( [] );
		await settle();
		assert.deepEqual( await greeted( [ { tool: 'plan', args: { text: 'x', tasks: [ { what: 'take gather shrub', amount: 2 } ] } } ] ), [], 'planned anew meanwhile, it is not' );
		// what could not be done, with nothing else of it
		const chest = chestAt( m, sim, v, 8 );
		v.stores[ chest.id ] = { items: { coconut: 1 }, room: 90 };
		m.act( sim, v.id, [ { tool: 'plan', args: { text: 'x', tasks: [ { what: `pick coconut ${ chest.id }` }, { what: 'take gather shrub', amount: 2 } ] } } ], 'mind' );
		choose( m, sim, v, `pick coconut ${ chest.id }` );
		for ( let t = 0; v.activity && t < HOUR; t ++ ) sim.step( 1 );
		await idle();
		sim.step( 1 );
		assert.deepEqual( asked()[ 0 ]?.why, [ 'stuck' ], 'what could not be done has it asked' );
		return `its own reasons once in ${ m.SETTLED / 60 } game minutes each; the player's words and a wish to speak at once`;

	},

	async standing( m ) {

		const sim = game( m ), [ v ] = sim.state.villagers, slow = new Slow(), events = [];
		const fire = placeFirst( sim, 'campfire', ( x, z ) => Math.abs( Math.hypot( x - v.pos.x, z - v.pos.z ) - 10 ) ), hearth = sim.state.buildings.at( - 1 );
		hearth.worked = m.buildingKind( 'campfire' ).work;
		hearth.stored = 6;
		sim.step( 60 );
		sim.state.piles.push( { id: 'pile20', x: v.pos.x, z: v.pos.z, items: { branch: 40 } } );
		sim.take();
		sim.agent = slow;
		const feed = `feed ${ fire.id } branch`, plan = ( ...tasks ) => m.act( sim, v.id, [ { tool: 'plan', args: { text: 'x', tasks } } ], 'mind' )[ 0 ];
		const rested = () => {

			for ( const need in v.needs ) v.needs[ need ] = 100;

		};
		// (what the body's agent is asked it answers: the planned thing if there is one, else it rests)
		const pass = async ( seconds, keepFire ) => {

			const minds = [];
			for ( let t = 0; t < seconds; t ++ ) {

				rested();
				if ( keepFire !== undefined ) hearth.stored = keepFire;
				sim.step( 1 );
				events.push( ...sim.take() );
				for ( const q of slow.take( 'choice', v.id ) ) q.answer( q.p.can.some( ( c ) => c.doing && c.does !== 'wait' ) ? {} : { id: ( q.p.can.find( ( c ) => c.planned ) ?? q.p.can.find( ( c ) => c.does === 'wait' ) ).id } );
				minds.push( ...slow.take( 'mind', v.id ) );
				await settle();

			}
			return minds;

		};
		const [ first ] = await pass( 2, 6 );
		assert.deepEqual( first?.why, [ 'plan' ], 'one with no plan has the mind asked' );
		for ( const bad of [ { what: feed, keep: 4, amount: 2 }, { what: feed, keep: 4, times: 2 } ] ) assert.equal( plan( bad ).ok, false, `a standing thing with a number of pieces or times is refused (${ JSON.stringify( bad ) })` );
		first.answer( [ { tool: 'plan', args: { text: 'x', tasks: [ { what: feed, keep: 4 } ] } } ] );
		await settle();
		// kept well enough: off the list, not over, the plan done, and nobody's mind asked for it
		assert.deepEqual( await pass( 3 * HOUR, 6 ), [], 'a plan done has no mind asked' );
		const [ task ] = v.mind.plan.tasks, seen = () => m.perceive( sim, v );
		assert.deepEqual( [ task.over, seen().can.some( ( c ) => c.planned === feed ), seen().plan ], [ undefined, false, { wants: [ false ], done: true } ], 'kept well enough, it is off the list, never over, and the plan is done' );
		hearth.stored = m.buildingKind( 'campfire' ).runs.most;
		m.review( sim, v, seen() );
		assert.deepEqual( [ task.over, seen().plan.wants ], [ undefined, [ false ] ], 'full, a standing thing is never over all the same' );
		// the fire burnt down: back on the list by itself, fed to what it keeps and no more
		hearth.stored = 1.5;
		v.wake.due = true;
		events.length = 0;
		assert.deepEqual( await pass( 600 ), [], 'short, it is back with no mind asked' );
		const fed = events.filter( ( e ) => e.kind === 'outcome' && e.call.args?.action === 'feed' ).reduce( ( n, e ) => n + e.call.args.count, 0 );
		assert.deepEqual( [ fed, v.activity?.does ?? 'wait' ], [ 2, 'wait' ], `short, it is back on the list and done, and stops at what it keeps (${ fed } fed)` );
		assert.deepEqual( [ task.over, events.filter( ( e ) => e.kind === 'fulfilled' ).length ], [ undefined, 0 ], 'and it is never over, nor told done' );
		// met, it holds up nothing after it
		const chest = chestAt( m, sim, v, 14 );
		hearth.stored = 6;
		v.activity = null;
		standAt( sim, v, chest, 1 );
		plan( { what: feed, keep: 4 }, { what: `goto ${ chest.id }` } );
		m.review( sim, v, seen() );
		assert.equal( v.mind.plan.tasks[ 1 ].over, true, 'met, a standing thing holds up nothing after it' );
		// something left of the plan, and none of it can be done now: the mind is asked
		v.bag = {};
		plan( { what: feed, keep: 4 }, { what: `store ${ chest.id } coconut` } );
		const [ blocked ] = await pass( 2, 6 );
		assert.deepEqual( blocked?.why, [ 'plan' ], 'with something left and nothing of it can be done now, the mind is asked' );
		return 'a fire kept fed by itself, nobody\'s mind asked for a plan done';

	},

	trim( m ) {

		const list = [
			...Array.from( { length: 50 }, ( _, n ) => ( { id: `take fell pine:${ n }`, does: 'take', args: {}, ...( n >= 47 ? { asked: true } : {} ), ...( n === 46 ? { doing: true } : {} ), ...( n === 45 ? { planned: 'take fell pine:45' } : {} ) } ) ),
			...Array.from( { length: 5 }, ( _, n ) => ( { id: `goto v${ n }`, does: 'goto', args: {} } ) ),
			{ id: 'wait', does: 'wait', args: {} },
		];
		const left = m.trimmed( list ).map( ( c ) => c.id );
		assert.equal( left.length, m.LIST_MOST );
		assert.equal( left.filter( ( id ) => id.startsWith( 'goto' ) ).length, 5, 'a short kind keeps all of its own' );
		assert.ok( [ 47, 48, 49 ].every( ( n ) => left.includes( `take fell pine:${ n }` ) ), 'what the player asked for goes last' );
		assert.ok( left.includes( 'take fell pine:45' ) && left.includes( 'take fell pine:46' ), 'what the plan names and what is under way stays' );
		assert.ok( left.includes( 'take fell pine:0' ) && ! left.includes( 'take fell pine:44' ), 'the far ones of the longest kind go' );
		assert.deepEqual( left.slice( - 1 ), [ 'wait' ] );
		return `${ list.length } entries cut to ${ left.length }`;

	},

	'carry out': ( m ) => {

		const sim = game( m, 3 ), [ v, w, u ] = sim.state.villagers;
		// done and interrupted, told once; a wait as long as told
		const from = sim.state.systems.clock.tick;
		assert.equal( choose( m, sim, v, 'wait' ).ok, true );
		assert.deepEqual( ended( finish( sim, v ), v.id ), [ [ 'wait', 'done' ] ] );
		const took = sim.state.systems.clock.tick - from;
		// following someone who walks on, over once they rest
		m.act( sim, w.id, [ { tool: 'go', args: farthestOpen( sim.grid, w.pos ) } ] );
		assert.equal( choose( m, sim, v, `follow ${ w.id }` ).ok, true );
		sim.step( 5 );
		assert.equal( v.activity?.does, 'follow' );
		Object.assign( w, { path: null, action: null } );
		assert.deepEqual( ended( finish( sim, v ), v.id ).slice( 0, 1 ), [ [ 'follow', 'done' ] ], 'following is over once the one followed has come to rest' );
		assert.ok( took >= m.A_REST && took <= m.A_REST + 2, `a wait lasts ${ m.A_REST } s (${ took })` );
		choose( m, sim, v, 'wait' );
		sim.step( 5 );
		sim.take();
		assert.deepEqual( choose( m, sim, v, 'wait' ), { ok: true, value: 'goes on: wait' } );
		assert.deepEqual( sim.take(), [], 'chosen again, it goes on and nothing is told' );
		choose( m, sim, v, 'take gather shrub' );
		assert.deepEqual( ended( sim.take(), v.id ), [ [ 'wait', 'interrupted', 'chose take gather shrub' ] ], 'what was under way is told interrupted' );
		// what could not be done: the reason, and not offered for half an hour
		const chest = chestAt( m, sim, v, 12 );
		v.stores[ chest.id ] = { items: { coconut: 1 }, room: 99 };
		const id = `pick coconut ${ chest.id }`;
		choose( m, sim, v, id );
		finish( sim, v );
		v.stores[ chest.id ] = { items: { coconut: 1 }, room: 99 };
		standAt( sim, v, chest, 12 );
		assert.ok( ! ids( m, sim, v ).includes( id ), 'what could not be done is not offered' );
		sim.step( m.COOLING - 1 );
		assert.ok( ! ids( m, sim, v ).includes( id ), 'for half a game hour' );
		sim.step( 2 );
		assert.ok( ids( m, sim, v ).includes( id ), 'and then again' );
		// a site brought what it lacks by three at once, over several trips and no more than it lacks
		const near = ( x, z ) => Math.abs( Math.hypot( x - v.pos.x, z - v.pos.z ) - 10 );
		const site = placeFirst( sim, 'chest', near ), lack = m.siteNeeds( sim.state.buildings.at( - 1 ) ).branch;
		sim.state.piles.push( { id: 'pile9', x: v.pos.x, z: v.pos.z, items: { branch: 60 } } );
		const all = [ v, w, u ], stateOf = ( id ) => sim.state.buildings.find( ( b ) => b.id === id );
		for ( const who of all ) {

			standAt( sim, who, v.pos, who === v ? 0 : 1 );
			// (what it carries already leaves room for a few branches)
			const full = sim.loadLimit( who ) - 4, stones = Math.floor( full / m.weightOfKind( 'stone' ) );
			who.bag = { stone: stones, coconut: Math.floor( ( full - stones * m.weightOfKind( 'stone' ) ) / m.weightOfKind( 'coconut' ) ) };

		}
		const trips = [];
		for ( const who of all ) assert.equal( choose( m, sim, who, `bring ${ site.id } branch ground` ).ok, true );
		for ( let t = 0; all.some( ( who ) => who.activity ) && t < 6 * HOUR; t ++ ) {

			sim.step( 1 );
			trips.push( ...sim.take().filter( ( e ) => e.kind === 'outcome' && e.outcome === 'done' && e.call.args?.action === 'take' ) );

		}
		const taken = trips.reduce( ( n, e ) => n + e.call.args.count, 0 );
		assert.deepEqual( [ taken, stateOf( site.id ).items.branch ], [ lack, lack ], 'a site is brought no more than it lacks' );
		assert.ok( trips.length > all.length, `over several trips (${ trips.length })` );
		// from the ground is from the ground, whatever is in the bag: one branch carried stays there
		const fire = placeFirst( sim, 'campfire', near ), other = placeFirst( sim, 'chest', near );
		stateOf( fire.id ).worked = m.buildingKind( 'campfire' ).work;
		for ( const [ does, place ] of [ [ 'feed', fire.id ], [ 'bring', other.id ] ] ) {

			standAt( sim, v, sim.state.piles.find( ( x ) => x.id === 'pile9' ), 6 );
			v.bag = { branch: 1 };
			const lay = sim.state.piles.reduce( ( n, x ) => n + ( x.items.branch ?? 0 ), 0 );
			const id = `${ does } ${ place } branch ground`;
			assert.equal( choose( m, sim, v, id ).ok, true, id );
			assert.deepEqual( ended( finish( sim, v ), v.id ), [ [ does, 'done' ] ] );
			const left = sim.state.piles.reduce( ( n, x ) => n + ( x.items.branch ?? 0 ), 0 );
			assert.ok( left < lay && v.bag.branch === 1, `${ does }: taken from where it was chosen, not from the bag (${ lay } to ${ left }, ${ v.bag.branch } carried)` );

		}
		// what someone else is bringing is told, and keeps nobody from bringing their own
		const last = placeFirst( sim, 'chest', near );
		standAt( sim, w, v.pos, 30 );
		standAt( sim, v, last, 1 );
		w.bag = { branch: lack };
		v.bag = { branch: lack };
		assert.equal( choose( m, sim, w, `bring ${ last.id } branch bag` ).ok, true );
		sim.step( 1 );
		const p = m.perceive( sim, v );
		assert.equal( p.work.find( ( x ) => x.place === last.id ).coming.branch, lack );
		assert.ok( p.can.some( ( c ) => c.id === `bring ${ last.id } branch bag` ), 'what someone else is bringing leaves it on the list' );
		// two who put their halves in at one tick: both are taken
		for ( const who of [ v, w ] ) {

			standAt( sim, who, last, 1 );
			who.activity = null;
			who.bag = { branch: lack / 2 };
			assert.equal( choose( m, sim, who, `bring ${ last.id } branch bag` ).ok, true );

		}
		sim.take();
		const both = [ ...finish( sim, v ), ...finish( sim, w ) ];
		assert.deepEqual( [ ...ended( both, v.id ), ...ended( both, w.id ), stateOf( last.id ).items.branch ], [ [ 'bring', 'done' ], [ 'bring', 'done' ], lack ], 'both deliveries of one tick are taken' );
		// what is put in is in, and on its way no more, from that tick on
		const one = placeFirst( sim, 'chest', near );
		standAt( sim, v, one, 8 );
		v.bag = { branch: 5 };
		choose( m, sim, v, `bring ${ one.id } branch bag` );
		for ( let t = 0; stateOf( one.id ).items.branch === undefined && t < HOUR; t ++ ) sim.step( 1 );
		const told = m.perceive( sim, w ).work.find( ( x ) => x.place === one.id );
		assert.deepEqual( [ told.needs.branch, told.coming ], [ lack - 5, undefined ], 'a load put in is counted once, no longer as on its way' );
		return `${ lack } branches brought by three in ${ trips.length } loads; what could not be done is offered again after ${ m.COOLING / 60 } game minutes`;

	},

	grove( m ) {

		const sim = game( m ), [ v ] = sim.state.villagers;
		const grove = input.patches.filter( ( p ) => p.length > 2 && m.markRefusal( sim, p[ 0 ] ) === null ).sort( ( a, b ) => a.length - b.length )[ 0 ];
		const [ first, second ] = grove;
		assert.equal( m.mark( sim, first ), null );
		assert.deepEqual( [ sim.state.systems.marks.list.length, [ ...( sim.state.systems.marks.list[ 0 ].left ?? [] ) ].sort() ], [ 1, [ ...grove ].sort() ], 'one mark stands for the whole patch' );
		assert.equal( typeof m.markRefusal( sim, second ), 'string', 'any clump of it finds its mark: not marked twice' );
		const things = m.perceive( sim, v ).can.filter( ( c ) => c.id.startsWith( 'take fell' ) );
		assert.deepEqual( things.map( ( c ) => c.id ), [ `take fell ${ first }` ], 'one thing on the list' );
		const work = m.perceive( sim, v ).work.find( ( w ) => w.place === first ), culms = work.gives.culm;
		const each = grove.map( ( id ) => sim.resources.get( id ) ), y = m.yieldOf( 'bamboo', 'fell' );
		assert.ok( culms >= each.reduce( ( n, r ) => n + sim.resources.available( r, y ), 0 ), 'which says what it gives in all' );
		assert.equal( m.unmark( sim, second ), null, 'any clump of it clears it' );
		assert.equal( sim.state.systems.marks.list.length, 0 );
		sim.take();
		// a mark cleared breaks the felling off, and marked again it is there to be done at once
		assert.equal( m.mark( sim, second ), null );
		choose( m, sim, v, `take fell ${ second }` );
		sim.step( 30 );
		assert.equal( m.unmark( sim, first ), null );
		finish( sim, v );
		assert.equal( m.mark( sim, second ), null );
		assert.ok( ids( m, sim, v ).includes( `take fell ${ second }` ), 'marked again, it is offered at once' );
		sim.take();
		// felled by one, who eats nothing the while, to the last culm: the mark ends then and not before
		sim.agent = { choose: ( p ) => ( { id: p.can.find( ( c ) => c.does === 'take' && c.asked )?.id ?? 'wait' } ) };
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
		m.act( sim, asleep.id, [ { tool: 'do', args: { action: 'sleep', place: 'ground' } } ] );
		const who = v.id, building = chest.id, at = { ...v.pos }, all = [ 'v', 'near', 'mid', 'far', 'asleep' ], seen = [ 'v', 'near', 'mid' ];
		/** by kind: the event, whom it reaches, and whom it has asked */
		const table = {
			landed: [ { who }, seen, seen ],
			died: [ { who: 'v99', age: 30, cause: 'old-age', at }, seen, seen ],
			state: [ { who, state: 'tired', on: true }, [ 'v' ], [ 'v' ] ],
			need: [ { who, need: 'satiety' }, [ 'v' ], [ 'v' ] ],
			said: [ { who, words: 'hello' }, [ 'v', 'near' ], [ 'near' ] ],
			gave: [ { who, to: far.id, item: 'branch', count: 1 }, [ 'v', 'far' ], [ 'far' ] ],
			placed: [ { building, of: 'chest' }, all, [ 'v', 'near', 'mid', 'far' ] ],
			marked: [ { place: 'pine:1,1', action: 'fell' }, all, [ 'v', 'near', 'mid', 'far' ] ],
			unmarked: [ { place: 'pine:1,1', action: 'fell', done: true }, all, [ 'v', 'near', 'mid', 'far' ] ],
			built: [ { building, of: 'chest' }, seen, seen ],
			started: [ { building, of: 'campfire', supply: 'fuel' }, seen, seen ],
			stopped: [ { building, of: 'campfire', supply: 'fuel' }, seen, seen ],
			finished: [ { who, does: 'wait', args: { length: 'long' }, outcome: 'done' }, [ 'v' ], [ 'v' ] ],
			planned: [ { who }, [ 'v' ], [ 'v' ] ],
			fulfilled: [ { who, what: 'wait' }, [ 'v' ], [ 'v' ] ],
			wrote: [ { who, document: 'self' }, [ 'v' ], [] ],
			overran: [ { who, document: 'self' }, [ 'v' ], [] ],
			thought: [ { who }, [ 'v' ], [] ],
			chose: [ { who, does: 'wait', args: {} }, [], [] ],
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
			assert.deepEqual( asked, asks, `${ kind } has the right ones asked` );

		}
		assert.deepEqual( all.filter( ( name ) => people[ name ].knownDead.includes( 'v99' ) ), seen, 'whoever saw a death knows of it for good' );
		assert.deepEqual( m.perceive( sim, v ).dead, [ 'v99' ] );
		assert.deepEqual( m.perceive( sim, v ).seen.filter( ( s ) => s.kind === 'person' && s.earshot ).map( ( s ) => s.place ).sort(), [ near.id, asleep.id ].sort(), 'those near enough for words to carry are told apart' );
		assert.deepEqual( told( { kind: 'finished', who, does: 'wait', args: {}, outcome: 'interrupted', reason: 'chose' } ), [ [ 'v' ], [] ], 'what it broke off itself is kept, and has nobody asked' );
		assert.deepEqual( told( { kind: 'state', who: asleep.id, state: 'cold', on: true } ), [ [ 'asleep' ], [ 'asleep' ] ], 'its own body reaches a sleeper' );
		for ( let n = 0; n < m.RECENT_KEPT + 5; n ++ ) sim.emit( { kind: 'said', tick: n, who, words: `w${ n }` } );
		assert.deepEqual( [ near.recent.length, near.recent.at( - 1 ).event.words ], [ m.RECENT_KEPT, `w${ m.RECENT_KEPT + 4 }` ], 'the oldest forgotten' );
		// an activity that ends as before counts, and what else there was is not pushed out by it
		near.recent = near.recent.slice( - 2 );
		for ( let n = 0; n < m.RECENT_KEPT; n ++ ) sim.emit( { kind: 'finished', tick: n, who: near.id, does: n % 2 ? 'drop' : 'pick', args: { item: 'stone' }, outcome: 'done' } );
		assert.deepEqual( near.recent.map( ( r ) => [ r.event.does ?? r.event.kind, r.times ?? 1 ] ), [ [ 'said', 1 ], [ 'said', 1 ], [ 'pick', m.RECENT_KEPT / 2 ], [ 'drop', m.RECENT_KEPT / 2 ] ], 'going back and forth is remembered once, counted' );
		assert.equal( m.perceive( sim, near ).recent.at( - 1 ).times, m.RECENT_KEPT / 2 );
		return `${ kinds.length } kinds of event, to the one concerned, within ${ m.EARSHOT } and ${ m.SIGHT } m, or to all; ${ m.RECENT_KEPT } kept`;

	},

	async waking( m ) {

		const sim = game( m, 2 ), [ v, w ] = sim.state.villagers, slow = new Slow();
		sim.agent = slow;
		sim.step( 1 );
		const [ first, ...more ] = slow.take( 'choice', v.id );
		assert.ok( first && more.length === 0, 'an islander with nothing under way is asked' );
		first.answer( { id: 'wait' } );
		slow.take( 'choice', w.id )[ 0 ].answer( { id: 'wait' } );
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
		asked.answer( { id: 'wait' } );
		await settle();
		sim.step( 1 );
		const [ after ] = slow.take( 'choice', v.id );
		assert.equal( after?.p.recent.at( - 1 ).event.words, 'd', 'asked again for what happened meanwhile' );
		after.answer( { id: 'wait' } );
		await settle();
		sim.step( 600 );
		assert.deepEqual( slow.take( 'choice', v.id ), [], 'asked once for it' );
		// things over in an instant: the next is asked for a game minute after they began
		let count = 0;
		sim.agent = { choose: ( p, who ) => ( { id: who === v.id && ++ count ? 'use coconut drink bag' : 'wait' } ) };
		v.activity = v.action = null;
		v.bag = { coconut: 30 };
		v.recent = [];
		sim.step( 600 );
		assert.ok( count >= 9 && count <= 11, `asked once a game minute at most (${ count } times in ten)` );
		// asleep until rested, whatever the hour
		for ( const hour of [ 22, 14 ] ) {

			const night = m.newGame( input, { startHour: hour } ), [ sleeper ] = night.state.villagers;
			sleeper.needs.energy = 70;
			m.act( night, sleeper.id, [ { tool: 'choose', args: { id: 'sleep ground' } } ] );
			let slept = 0;
			for ( ; sleeper.activity && slept < 12 * HOUR; slept ++ ) night.step( 1 );
			assert.ok( sleeper.needs.energy > 99 && slept > 2 * HOUR && slept < 5 * HOUR, `one who lies down tired at ${ hour }:00 sleeps until rested (${ ( slept / HOUR ).toFixed( 1 ) } hours)` );

		}
		return 'one question for all that happened, none for nothing, another for what came meanwhile';

	},

	async late( m ) {

		const sim = game( m ), [ v ] = sim.state.villagers, slow = new Slow();
		v.mind.plan = { text: 'x', tasks: [ { what: 'use coconut drink', times: 9, did: 0, got: 0 } ] };
		// a walk across the island from outside, then the question while it waits
		sim.agent = slow;
		sim.step( 1 );
		slow.take( 'choice', v.id )[ 0 ].answer( { id: 'wait' } );
		await settle();
		v.bag = { coconut: 1 };
		sim.emit( { kind: 'need', tick: sim.state.systems.clock.tick, who: v.id, need: 'satiety' } );
		sim.step( 1 );
		const [ q ] = slow.take( 'choice', v.id );
		const tick = sim.state.systems.clock.tick;
		sim.step( 120 );
		assert.deepEqual( [ sim.state.systems.clock.tick, v.activity.does ], [ tick + 120, 'wait' ], 'the world and the body go on while it is thought' );
		q.answer( { id: 'use coconut drink bag' } );
		await settle();
		assert.equal( v.activity.does, 'use', 'a late answer that can still be done is done' );
		finish( sim, v );
		// one that can no longer be done: refused, and asked again a game minute later
		sim.step( m.PACE );
		const [ gone ] = slow.take( 'choice', v.id );
		sim.take();
		gone.answer( { id: 'use coconut drink bag' } );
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
		old.answer( { id: 'wait' } );
		await settle();
		assert.equal( v.activity, null, 'the answer of an agent since replaced is dropped' );
		sim.step( 1 );
		const [ fresh ] = next.take( 'choice', v.id );
		assert.ok( fresh, 'a new agent is asked at once' );
		fresh.answer( { id: 'wait' } );
		await settle();
		assert.equal( v.activity.does, 'wait' );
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
		v.mind.plan = { text: 'x', tasks: [ { what: 'take gather shrub', did: 0, got: 0 } ] };
		sim.step( 1 );
		const [ first ] = slow.take( 'choice', v.id );
		session.speak( 'come here', [ v.id ] );
		const [ mind ] = slow.take( 'mind', v.id );
		assert.deepEqual( mind.why, [ 'spoken-to' ] );
		const json = sim.save();
		const loaded = m.loadGame( json, input ), other = new Slow(), lv = loaded.state.villagers[ 0 ];
		assert.equal( loaded.save(), json, 'a game saved with questions in flight saves back the same' );
		loaded.agent = other;
		// (the choice's own flag asks again: with an activity under way nothing else would)
		lv.activity = { does: 'wait', args: {}, since: 0, did: {}, ran: false, misses: 0 };
		lv.wake.due = false;
		loaded.step( 1 );
		assert.equal( other.take( 'choice', v.id ).length, 1, 'what to do is asked again once loaded' );
		const [ again ] = other.take( 'mind', v.id );
		assert.deepEqual( again?.why, [ 'spoken-to' ], 'the mind is asked again, for the same reason' );
		assert.deepEqual( again.p.recent.filter( ( r ) => r.unread ).map( ( r ) => r.event.words ), [ 'come here' ], 'with the player\'s words still unread' );
		// the mind failing keeps its reasons too
		mind.fail( new Error( 'no connection' ) );
		first.answer( { id: 'wait' } );
		await settle();
		assert.deepEqual( [ v.wake.mind, v.wake.thinking, sim.thinking( v.id ) ], [ [ 'spoken-to' ], [], false ], 'a mind that gave no answer keeps why it was asked' );
		sim.step( 61 );
		assert.deepEqual( slow.take( 'mind', v.id )[ 0 ]?.p.recent.filter( ( r ) => r.unread ).map( ( r ) => r.event.words ), [ 'come here' ], 'and is asked again with the words' );
		return 'both questions in flight asked again by a loaded game, reasons and words kept';

	},

	async player( m ) {

		const session = new m.Session( input, null ), slow = new Slow();
		session.install( game( m, 3 ) );
		const { sim } = session, [ v, far, asleep ] = sim.state.villagers;
		session.speak( 'early', 'all' );
		assert.ok( v.recent.some( ( r ) => r.event.words === 'early' && ! r.unread ) && v.wake.mind.length === 0, 'without a mind they are heard and nothing waits' );
		session.setAgent( slow );
		standAt( sim, far, farthestOpen( sim.grid, v.pos ), 0 );
		m.act( sim, asleep.id, [ { tool: 'do', args: { action: 'sleep', place: 'ground' } } ] );
		assert.equal( session.speak( 'one', 'all' ), null );
		assert.deepEqual( [ v, far, asleep ].map( ( p ) => p.recent.filter( ( r ) => r.unread ).length ), [ 1, 1, 0 ], 'they reach everyone wherever they are, but the sleeping' );
		assert.deepEqual( [ session.hears( v.id ), session.hears( asleep.id ) ], [ true, false ], 'and the game can say who hears' );
		const [ q ] = slow.take( 'mind', v.id );
		assert.ok( q, 'a mind is asked at once, between ticks too' );
		// words that come while it thinks, and a great deal else
		session.speak( 'two', [ v.id ] );
		for ( let n = 0; n < m.RECENT_KEPT + 10; n ++ ) sim.emit( { kind: 'state', tick: n, who: v.id, state: 'tired', on: n % 2 === 0 } );
		assert.deepEqual( v.recent.filter( ( r ) => r.unread ).map( ( r ) => r.event.words ), [ 'one', 'two' ], 'unread words are kept, whatever happens since' );
		q.answer( [ { tool: 'say', args: { words: 'yes', to: 'player' } } ] );
		await settle();
		assert.deepEqual( v.recent.filter( ( r ) => r.unread ).map( ( r ) => r.event.words ), [ 'two' ], 'read once its answer is acted on, not what came while it thought' );
		const said = sim.take().filter( ( e ) => e.kind === 'said' && e.who === v.id );
		assert.deepEqual( said.map( ( e ) => [ e.words, e.to ] ), [ [ 'yes', 'player' ] ], 'the answer is said to the player' );
		sim.step( 1 );
		const [ second ] = slow.take( 'mind', v.id );
		assert.deepEqual( second?.p.recent.filter( ( r ) => r.unread ).map( ( r ) => r.event.words ), [ 'two' ], 'and it is asked again for that' );
		// no answer at all leaves them unread; words spoken in a pause are put without a tick passing
		second.answer( 'yes' );
		await settle();
		assert.deepEqual( v.recent.filter( ( r ) => r.unread ).map( ( r ) => r.event.words ), [ 'two' ], 'no answer at all leaves them unread' );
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
		assert.deepEqual( v.mind, { model: '', documents: { self: '', origin: '', aim: '' }, plan: { text: '', tasks: [] } }, 'a mind starts with nothing written' );
		for ( const document of m.DOCUMENTS ) assert.equal( does( 'write', { document, text: `${ document }\nof mine` } ).ok, true );
		assert.equal( does( 'write', { document: 'self', text: '字'.repeat( m.DOCUMENT_MOST + 1 ) } ).ok, false, 'a document too long is refused' );
		assert.equal( v.mind.documents.self, 'self\nof mine', 'whole, the old kept' );
		assert.equal( does( 'write', { document: 'self', text: '' } ).ok, true, 'a document may be emptied' );
		assert.equal( does( 'write', { document: 'diary', text: 'x' } ).ok, false, 'there are three' );
		assert.equal( does( 'plan', { text: '字'.repeat( m.PLAN_MOST + 1 ) } ).ok, false, 'a plan too long is refused' );
		assert.equal( does( 'plan', { text: '', tasks: Array( m.PLAN_TASKS + 1 ).fill( { what: 'wait' } ) } ).ok, false, 'and one naming too many things' );
		const told = sim.take().filter( ( e ) => e.kind !== 'outcome' );
		assert.deepEqual( told.map( ( e ) => [ e.kind, e.document ] ), [ ...m.DOCUMENTS.map( ( d ) => [ 'wrote', d ] ), [ 'overran', 'self' ], [ 'wrote', 'self' ], [ 'overran', undefined ], [ 'overran', undefined ] ], 'each change is told, and each that did not fit' );
		v.mind.model = 'some-model';
		assert.deepEqual( m.loadGame( sim.save(), input ).state.villagers[ 0 ].mind, v.mind, 'all of it saved' );
		// the two questions side by side
		v.mind.plan = { text: 'x', tasks: [ { what: 'take gather', did: 0, got: 0 } ] };
		sim.agent = slow;
		sim.step( 1 );
		slow.take( 'choice', v.id )[ 0 ].answer( { id: 'wait', mind: 'think' } );
		await settle();
		sim.step( 1 );
		const [ thought ] = slow.take( 'mind', v.id );
		assert.deepEqual( thought?.why, [ 'think' ], 'its own choice to think has the mind asked' );
		assert.ok( sim.thinking( v.id ) );
		sim.emit( { kind: 'need', tick: sim.state.systems.clock.tick, who: v.id, need: 'satiety' } );
		sim.step( 1 );
		const [ body ] = slow.take( 'choice', v.id );
		assert.ok( body, 'the body\'s question does not wait for the mind\'s' );
		body.answer( { id: 'take gather shrub' } );
		await settle();
		assert.equal( v.activity.does, 'take' );
		thought.answer( [ { tool: 'write', args: { document: 'aim', text: 'a bed' } }, { tool: 'choose', args: { id: 'wait' } }, { tool: 'go', args: { place: 'ground' } }, { tool: 'plan', args: { text: 'shrubs later', tasks: [ { what: 'wait' } ] } } ] );
		await settle();
		const results = sim.take().filter( ( e ) => e.kind === 'outcome' && e.outcome === 'refused' ).map( ( e ) => e.call.tool );
		assert.deepEqual( [ v.activity.does, results ], [ 'take', [ 'choose', 'go' ] ], 'a mind\'s answer never moves the body' );
		assert.deepEqual( [ v.mind.documents.aim, v.mind.plan.text ], [ 'a bed', 'shrubs later' ], 'the rest of it is done' );
		sim.step( 1 );
		const [ replanned ] = slow.take( 'choice', v.id );
		assert.equal( replanned?.p.recent.at( - 1 ).event.kind, 'planned', 'a new plan has the body\'s agent asked' );
		assert.ok( replanned.p.can.filter( ( c ) => c.id.startsWith( 'take gather' ) && ! c.doing ).length === 0, 'on the list it changed' );
		replanned.answer( { id: 'wait' } );
		await settle();
		does( 'write', { document: 'origin', text: 'the sea' } );
		sim.step( 5 );
		assert.deepEqual( slow.take( 'choice', v.id ), [], 'a document written has nobody asked' );
		return `${ m.DOCUMENTS.length } documents of ${ m.DOCUMENT_MOST } characters and a plan of ${ m.PLAN_MOST }; body and mind asked side by side`;

	},

	async words( m, fault ) {

		const mark = fault === undefined ? '' : `?fault=${ fault }`;
		const { activityWords } = await import( `${ GAME }ui/data/words.ts${ mark }` ), language = await import( `${ GAME }ui/i18n/i18n.ts${ mark }` );
		// a game where every kind of activity is on someone's list
		const sim = game( m, 2 ), [ v, w ] = sim.state.villagers;
		standAt( sim, w, v.pos, 3 );
		v.bag = { coconut: 1, branch: 2 };
		const chest = chestAt( m, sim, v, 3, { coconut: 2, branch: 5 } );
		v.stores[ chest.id ] = { items: { ...chest.items }, room: 80 };
		placeFirst( sim, 'chest', ( x, z ) => Math.hypot( x - v.pos.x, z - v.pos.z ) );
		const ready = placeFirst( sim, 'chest' );
		supply( sim, ready.id );
		const fire = placeFirst( sim, 'campfire' ), bed = placeFirst( sim, 'bed' );
		for ( const { id } of [ fire, bed ] ) Object.assign( sim.state.buildings.find( ( b ) => b.id === id ), { worked: 1e9 } );
		sim.state.piles.push( { id: 'pile7', x: v.pos.x, z: v.pos.z, items: { coconut: 1, branch: 4 } } );
		// (two pines marked: told apart)
		for ( const pine of sim.resources.list.filter( ( r ) => r.kind === 'pine' && m.markRefusal( sim, r.id ) === null ).slice( 0, 2 ) ) m.mark( sim, pine.id );
		m.mark( sim, input.patches.find( ( p ) => m.markRefusal( sim, p[ 0 ] ) === null )[ 0 ] );
		v.needs.energy = 50;
		const p = m.perceive( sim, v ), can = p.can, kinds = new Set( can.map( ( c ) => c.does ) );
		assert.deepEqual( [ ...kinds ].sort(), m.activityDefs().map( ( d ) => d.id ).sort(), 'every kind of activity is on the list' );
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
		return `${ all[ 0 ] } things of ${ kinds.size } kinds, each a sentence of its own in ${ all.length } languages`;

	},

	async day( m ) {

		// the stand-in's choices a minute and a half late, a mind's answers ten minutes late
		const late = { choice: 90, mind: 600 }, inner = new m.StandInAgent(), waiting = [];
		let tick = 0, thoughts = 0, spoke = 0;
		const wished = new Set();
		const later = ( line, answer ) => new Promise( ( resolve ) => waiting.push( { due: tick + late[ line ], answer: () => resolve( answer ) } ) );
		const agent = {
			// (each wishes to speak once, when it has seen the chest stand)
			choose: ( p, who ) => {

				const wish = ! wished.has( who ) && p.recent.some( ( r ) => r.event.kind === 'built' );
				if ( wish ) wished.add( who );
				return later( 'choice', { ...inner.choose( p, who ), ...( wish ? { mind: 'speak' } : {} ) } );

			},
			think: ( p, who, why ) => {

				thoughts ++;
				if ( why.includes( 'speak' ) ) spoke ++;
				const unread = p.recent.filter( ( r ) => r.unread );
				return later( 'mind', [
					...unread.map( ( r ) => ( { tool: 'say', args: { words: `heard ${ r.event.words }`, to: 'player' } } ) ),
					...( why.includes( 'speak' ) ? [ { tool: 'say', args: { words: 'it stands' } } ] : [] ),
					{ tool: 'write', args: { document: 'self', text: `${ p.self.name }, ${ thoughts }` } },
					{ tool: 'plan', args: { text: 'the site first', tasks: [ { what: 'bring' }, { what: 'build' }, { what: 'use', times: 99 }, { what: 'sleep', times: 99 }, { what: 'take gather' } ] } },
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
		assert.ok( spoke > 0 && heard.some( ( e ) => e.words === 'it stands' ), 'its own wish to speak has the mind asked' );
		assert.ok( sim.state.villagers.every( ( v ) => v.mind.documents.self !== '' && v.mind.plan.text !== '' ), 'and they wrote and planned' );
		return `a day with every answer late: ${ thoughts } thoughts, the player answered ${ asked.length } times by each, nobody in want`;

	},

};

// ------------------------------------------------------------------ the run

await checkParts( {
	tool: 'verify-agent', faults: FAULTS, parts,
	files: [ 'sim/Sim.ts', 'sim/agent.ts', 'sim/activities.ts', 'sim/senses.ts', 'sim/speech.ts', 'sim/mind.ts', 'sim/needs.ts', 'sim/content/wait.ts', 'sim/marks.ts', 'sim/registry.ts', 'sim/buildings.ts', 'sim/items.ts', 'sim/standin.ts', 'Session.ts' ],
} );
