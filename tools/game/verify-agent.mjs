// Checks what stands between the islanders and what decides for them: the options, the deciding, the mind.
//
// It plays the simulation headless in node and asserts what each rule promises of the actions an
// islander's body can choose from (packages/game/sim/activities.ts and content/actions.ts), of what
// reaches it and has its body decide or its mind think (senses.ts, Sim.ts `wake`, `ask` and
// `think`), of a building running low (supply.ts) and of what its mind keeps (mind.ts); what the
// words reach and when they have a body decide or a mind think is verify-chat.mjs. These rules say
// only what is among the options and when the body decides; none
// of them chooses. The agents it plays with are its own: one that answers late, when the check
// says, for whatever waits on a model; and one that plays a day so. Run it after a change to any of
// them; it is part of `npm run check`. What the islanders make of it over days with the stand-in is
// tools/game/verify-gathering.mjs, verify-felling.mjs and verify-supply.mjs.
//
// Usage:
//   node tools/game/verify-agent.mjs [--only part] [--faults]
//
// Options:
//   --only PART   only the part named (a name below)
//   --faults      its planted faults too: they prove the check, slowly (planted-faults.mjs)
//
// The parts, each a set of promises:
// - options: what can be done comes from what the islander perceives and where it stands: a store
//   not stood at offers only the way there, one stood at what can be done there and no way there;
//   nothing is left out for not being sensible (one who is not thirsty may drink); what it sees
//   cannot be done is no option (a store with no room, a bag too full for one more, handing to one
//   whose hands are too full for one, who is then told as full); what is handed is as much as the
//   other can carry; a pine is to be
//   felled once marked and not after; resting is always there; what is under way is first and
//   marked; an id is its kind and its arguments, and none comes twice.
// - carry out: an action ends done, failed with its reason, or interrupted, told once with when it
//   began; picked again it goes on, untold; another picked breaks it off; resting lasts its time;
//   trailing someone is over once they come to rest; what failed is offered again as soon as it can
//   be done; one over in an instant has the next asked a game minute after it began.
// - grove: marking one clump marks the patch it grows in, as one mark and one way there that says
//   how much it gives in all; any clump of it finds the mark and clears it; it ends with the last
//   culm; a mark of a save from before patches asks for its clump alone.
// - reach: which events reach whom (the one it is about, those who heard it, those in sight,
//   everyone), for every kind of event there is, and which have the body decide: everything of the
//   world it perceives (seen, heard from another islander, known while awake, handed to it), its
//   action ended (not broken off for another), its body crossing a line, its mind back; never what
//   others do with what is everyone's (kept only), what its own mind did, or the
//   player's words (chat.ts has its mind think); someone asleep sees and hears nothing; those near
//   are told apart; past what is kept the oldest go together.
// - sight: a pile in sight shows how much it holds, one out of sight only what lies there; those at
//   a place are seen only in sight and only standing at it, never on the way.
// - sea: the way down to the sea is an option from anywhere on the island and none where one stands at
//   it already; it ends on the beach, by the water, and is told as any action is; the stand-in
//   never takes it by itself; on an island with no beach it ends where the walkable ground does.
// - lying: a new game's islanders lie where they came to, just woken, on the game's start: each knows it
//   lies there and sees the others lying; what its mind does (speaking) leaves it lying, and the
//   body's first action gets it up, which the others see; a save keeps who still lies.
// - holding: a body whose mind thinks decides nothing, and decides once it is back, knowing what came
//   meanwhile; an answer of the body that lands while its mind thinks is dropped; only the player's
//   words to it and the body's own choice have the mind think.
// - failing: a mind that keeps failing is asked again after a game minute, then twice as long each
//   time, at most a game hour apart, and remembered once for the run; the body decides meanwhile;
//   once it answered, a failure starts again from a game minute.
// - low: a fire is told running low once, as what it holds falls below the hours its content names,
//   to those in sight, who then decide; again only once filled to the line or above and burnt below
//   it; what is left lasts those hours.
// - waking: an agent is asked once for all that happened, never for nothing, and again for what
//   happened while it decided; asleep until rested.
// - late: an answer that comes late is done if it still can be, else refused and asked again a game
//   minute later; a question that fails, the same; the answer of an agent since replaced is
//   dropped.
// - save: a game saved with a question in flight asks it again once loaded, for the same reasons
//   and with the player's words; the body waits while the mind thinks.
// - mind: a mind starts with nothing written; a sentence of how it sees itself is added, changed
//   where it stands when named word for word, struck out for an empty one, and one that is none of
//   them changes nothing; the dream and the plan are replaced whole, a plan too long refused whole;
//   each change is told, and all of it saved; a mind's answer never moves the body.
// - words: every option reads as a sentence in each language, never as its id, no two alike.
// - day: a day played by an agent whose every answer comes late, whose body thinks once it has seen
//   the chest stand and whose mind answers the player's words to everyone, writes of itself and
//   plans: the chest built, nobody in want, every word of the player's to everyone answered once by
//   each.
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
import { HOUR, cellNear, farthestOpen, input, placeFirst, showAround, supply } from './game-fixture.mjs';
import { checkParts } from './planted-faults.mjs';
import { landMiddle } from '../../packages/island/world/Terrain.ts';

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
	[ 'options', 'sim/activities.ts', 'return withDoing( body, there( p ) );', 'return there( p );', /under way is on it/ ],
	[ 'carry out', 'sim/content/person.ts', 'if ( body.activity?.does === \'trail\' && beside && ! leader.path )', 'if ( false )', /an activity ends/ ],
	[ 'carry out', 'sim/activities.ts', 'interruptActivity( sim, body, `chose ${ id }` );', '', /told interrupted/ ],
	[ 'carry out', 'sim/activities.ts', 'if ( outcome !== \'interrupted\' ) body.wake.after', 'if ( false ) body.wake.after', /once a game minute/ ],
	[ 'grove', 'sim/marks.ts', 'if ( r && y && sim.resources.patchOf( place ) ) made.left', 'if ( false ) made.left', /the whole patch/ ],
	[ 'grove', 'sim/marks.ts', 'return sim.state.systems.marks.list.find( ( m ) => m.action === action && ( m.place === place || ( patch?.includes( m.place ) ?? false ) ) );', 'return sim.state.systems.marks.list.find( ( m ) => m.action === action && m.place === place );', /finds its mark/ ],
	[ 'reach', 'sim/senses.ts', 'export const NEAR = 15;', 'export const NEAR = 19;', /those near are told apart/ ],
	[ 'reach', 'sim/senses.ts', '( e.kind === \'said\' || e.kind === \'left\' ) && e.heard.includes( v.id ) ) return sense;', '( e.kind === \'said\' || e.kind === \'left\' ) ) return sense;', /said(: someone asleep| reaches)/ ],
	[ 'reach', 'sim/senses.ts', 'return call?.tool !== \'do\' || ! isUnaware', 'return true || ! isUnaware', /asleep/ ],
	[ 'reach', 'sim/senses.ts', 'if ( e.kind === \'finished\' ) return e.outcome !== \'interrupted\';', 'if ( e.kind === \'finished\' ) return true;', /broke off itself/ ],
	[ 'reach', 'sim/senses.ts', 'return sense !== \'known\' || isAware( v );', 'return sense !== \'known\' || isAware( v ) ? e.kind !== \'low\' && e.kind !== \'died\' : false;', /(low|died) has the right ones/ ],
	[ 'reach', 'sim/senses.ts', 'if ( KEPT_ONLY.has( e.kind ) ) return false;', 'if ( KEPT_ONLY.has( e.kind ) && e.kind !== \'outcome\' ) return false;', /has nobody decide/ ],
	[ 'reach', 'sim/senses.ts', 'if ( e.kind === \'gave\' ) return sense === \'given\';', '', /gave has the right ones/ ],
	[ 'reach', 'sim/senses.ts', 'if ( v.recent.length > RECENT_STEPS ) v.recent.splice', 'if ( false ) v.recent.splice', /the oldest goes/ ],
	[ 'reach', 'sim/senses.ts', '( sense === \'sky\' && isAware( v ) )', 'sense === \'sky\'', /sky: someone asleep/ ],
	[ 'reach', 'sim/senses.ts', '\'outcome\', \'sky\', \'wind\', ', '\'outcome\', ', /sky has the right ones decide/ ],
	[ 'sea', 'sim/content/actions.ts', '...isHere( p, SEA ) || ! p.known[ SEA ] ? [] : [ one( { place: SEA } ) ],', 'one( { place: SEA } ),', /not where it is already/ ],
	[ 'sea', 'sim/content/actions.ts', '...isHere( p, SEA ) || ! p.known[ SEA ] ? [] : [ one( { place: SEA } ) ],', '', /from anywhere/ ],
	[ 'sea', 'sim/content/sea.ts', 'ends = low.length > 0 ? low : rim', 'ends = rim', /on the beach/ ],
	[ 'sea', 'sim/content/sea.ts', 'ends = low.length > 0 ? low : rim', 'ends = low', /no beach/ ],
	[ 'sea', 'sim/content/sea.ts', 'const BAND = 2;', 'const BAND = 20;', /on the beach|by the water/ ],
	[ 'lying', 'sim/Sim.ts', ' v.lying = true;', ';', /lie where they came to/ ],
	[ 'lying', 'sim/Sim.ts', '		makeBody( this, v );\n', '		makeBody( this, v );\n		v.lying = true;\n', /comes later stands/ ],
	[ 'lying', 'sim/agent.ts', 'lying: body.lying }', 'lying: false }', /knows it lies there/ ],
	[ 'lying', 'sim/people.ts', 'v.lying ? \'woke\' : null', 'null', /sees the others lying/ ],
	[ 'lying', 'sim/actions.ts', 'body.lying = false;', '', /gets it up/ ],
	[ 'lying', 'sim/body.ts', '{ id: \'lying\', make: () => false, fill: ( saved ) => saved ?? false }', '{ id: \'lying\', make: () => false, fill: () => false }', /a save keeps/ ],
	[ 'holding', 'sim/Sim.ts', 'if ( this.thinking( v.id ) || this.talks.has( v.id ) ) continue;', 'if ( this.talks.has( v.id ) ) continue;', /decides nothing while its mind thinks/ ],
	[ 'holding', 'sim/Sim.ts', 'if ( this.thinking( id ) || this.talks.has( id ) ) return null;', '', /lands while the mind thinks/ ],
	[ 'failing', 'sim/Sim.ts', '			if ( this.thinking( v.id ) || this.talks.has( v.id ) ) continue;\n', '			if ( this.minds( v ) || v.wake.mind.length > 0 ) continue;\n', /decides while its mind waits/ ],
	[ 'failing', 'sim/Sim.ts', 'Math.min( ASK_AGAIN * ( 1 << Math.min( wake.failures, 8 ) ), ASK_AGAIN_MOST )', 'ASK_AGAIN', /twice as long/ ],
	[ 'failing', 'sim/Sim.ts', 'const ASK_AGAIN_MOST = 3600;', 'const ASK_AGAIN_MOST = Infinity;', /at most a game hour/ ],
	[ 'failing', 'sim/Sim.ts', 'if ( this.backOff( wake ) === 0 && this.villager( id ) )', 'if ( this.backOff( wake ) >= 0 && this.villager( id ) )', /once for a run/ ],
	[ 'failing', 'sim/Sim.ts', '			wake.failures = 0;\n', '', /as at first/ ],
	[ 'sight', 'sim/agent.ts', 'const as: SeenPlace = place.distance( body.pos ) > SIGHT ?', 'const as: SeenPlace = false ?', /only what lies there/ ],
	[ 'sight', 'sim/work.ts', '		if ( viewer && v !== viewer && distance( v.pos, viewer.pos ) > sight ) continue;\n', '', /out of sight/ ],
	[ 'sight', 'sim/work.ts', '			if ( viewer && ! ( placeById( sim, v, place )?.reaches( cell ) ?? false ) ) continue;\n', '', /on the way/ ],
	[ 'holding', 'sim/Sim.ts', 'if ( mind === \'think\' && agent.think ) {', 'if ( false ) {', /chose to think/ ],
	[ 'holding', 'sim/chat.ts', 'for ( const [ k, { v } ] of draws.entries() ) sim.callMind(', 'for ( const [ k, { v } ] of [].entries() ) sim.callMind(', /the player's words have/ ],
	[ 'holding', 'sim/senses.ts', '\'overran\' ] );', '\'overran\', \'thought\' ] );', /decides once it is back/ ],
	[ 'low', 'sim/supply.ts', 'if ( was >= line && b.stored < line && b.stored > 0 )', 'if ( b.stored < line && b.stored > 0 )', /as it crosses|once, not again/ ],
	[ 'low', 'sim/supply.ts', 'line = runs.perHour * runs.low;', 'line = runs.perHour * 2;', /as it crosses/ ],
	[ 'low', 'sim/senses.ts', 'low: [ \'seen\' ],', 'low: [],', /noticed by one in sight/ ],
	[ 'waking', 'sim/Sim.ts', '			v.wake.due = false;\n', '', /nobody asks|asked once for it/ ],
	[ 'waking', 'sim/senses.ts', 'if ( decides( v, e, sense ) ) v.wake.due = true;', '', /asked for what happened/ ],
	[ 'late', 'sim/Sim.ts', 'return this.agent === agent;', 'return true;', /replaced/ ],
	[ 'late', 'sim/Sim.ts', 'const ASK_AGAIN = 60;', 'const ASK_AGAIN = 0;', /a game minute later/ ],
	[ 'save', 'sim/Sim.ts', '		wake.thinking = why;\n', '', /the mind is asked again/ ],
	[ 'save', 'sim/Sim.ts', '		v.wake.asked = true;\n', '', /what to do is asked again/ ],
	[ 'mind', 'sim/agent.ts', 'from === \'mind\' && ! tool.mind', 'false', /never moves the body/ ],
	[ 'mind', 'sim/mind.ts', 'if ( refused ) {', 'if ( false ) {', /a plan too long/ ],
	[ 'mind', 'sim/length.ts', 'startsWith( \'zh\' )', 'startsWith( \'\' )', /in English, by its words/ ],
	[ 'mind', 'sim/mind.ts', 'const at = body.mind.self.indexOf( old );', 'const at = body.mind.self.findIndex( ( line ) => line.includes( old ) );', /none of them changes nothing/ ],
	[ 'mind', 'sim/mind.ts', 'body.mind.self.splice( at, 1, ...sentencesOf( text ) );', 'body.mind.self.splice( at, 1, text );', /struck out/ ],
	[ 'mind', 'sim/mind.ts', 'what: \'self\', text, old } );', 'what: \'self\', text } );', /each change is told/ ],
	[ 'words', 'ui/data/activities.ts', 'const item = args.item ?? y?.item ?? \'\';', 'const item = \'\';', /read alike/ ],
	[ 'words', 'ui/data/words.ts', 'same.length > 1 && n >= 0 ?', 'false ?', /read alike/ ],
	[ 'day', 'sim/Sim.ts', '			if ( this.villager( id ) ) this.emit( { kind: \'thought\', tick, who: id, unread: unread() } );\n', '', /answers .*, once/ ],
	[ 'options', 'sim/content/actions.ts', '.filter( ( item ) => ( s.shows?.takes as string[] | undefined )?.includes( item ) )', '', /too full for one/ ],
	[ 'options', 'sim/content/actions.ts', 'const n = Math.min( count( body.bag, item ), spareOf( sim, place, item ) );', 'const n = count( body.bag, item );', /as much as they can carry/ ],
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
	b.worked = { ...m.buildingKind( 'chest' ).work };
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
/** the player's words a perception holds since its mind last thought */
const playerSince = ( p ) => {

	const out = [];
	for ( const { event: e } of p.recent ) {

		if ( e.kind === 'thought' && e.who === p.self.id && ! e.failed ) out.length = 0;
		if ( e.kind === 'said' && e.who === 'player' && e.words !== undefined ) out.push( e.words );

	}
	return out;

};
/** the player's words held, delivered at once, as a paused frame past the player's quiet does */
const deliver = ( m, sim ) => {

	m.stepChat( sim, m.QUIET );
	sim.wakeMinds();

};
/** the player writes to one islander, delivered at once */
const tell = ( m, session, words, who ) => {

	assert.equal( session.speak( words, [ who ] ), null );
	deliver( m, session.sim );

};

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
		// handing: as much as the other can carry, and nothing to one whose hands are too full for one
		const two = game( m, 2 ), [ a, b ] = two.state.villagers, stone = m.weightOfKind( 'stone' );
		standAt( two, b, a.pos, 0 );
		a.bag = { stone: 3 };
		b.bag = { stone: Math.floor( ( two.loadLimit( b ) - 1.5 * stone ) / stone ) };
		const had = b.bag.stone;
		two.step( 1 );
		assert.ok( ids( m, two, a ).includes( `hand ${ b.id } stone` ), `one with room for one is handed to (${ ids( m, two, a ).join( ', ' ) })` );
		assert.equal( choose( m, two, a, `hand ${ b.id } stone` ).ok, true );
		finish( two, a );
		assert.deepEqual( [ a.bag.stone, b.bag.stone ], [ 2, had + 1 ], 'what is handed is as much as they can carry' );
		two.step( 1 );
		assert.ok( ! ids( m, two, a ).some( ( id ) => id.startsWith( 'hand' ) ), `handing to one whose hands are too full for one is no option (${ ids( m, two, a ).join( ', ' ) })` );
		return `${ can.length } options at a store, each where it can be done`;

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
		// an islander (v1), one 8 m off, one 17 m off (seen, not near), one 30 m off, one asleep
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
		/** by kind: the event, whom it reaches, and whom it has decide (words reach those the event
		 * says heard them: sim/chat.ts) */
		const table = {
			landed: [ { who }, seen, seen ],
			died: [ { who: 'v99', age: 30, cause: 'old-age', at }, seen, seen ],
			state: [ { who, state: 'tired', on: true }, [ 'v' ], [ 'v' ] ],
			need: [ { who, need: 'satiety' }, [ 'v' ], [ 'v' ] ],
			said: [ { who, n: 1, words: 'hello', to: [ near.id ], heard: [ near.id, mid.id ] }, [ 'v', 'near', 'mid' ], [ 'near', 'mid' ] ],
			unsaid: [ { who, words: 'hello', to: [ far.id ] }, [ 'v' ], [] ],
			voided: [ { who }, [], [] ],
			left: [ { who, heard: [ near.id ] }, [ 'near' ], [] ],
			parted: [ { of: [ who, near.id ], lines: 2, how: 'quiet' }, [], [] ],
			woke: [ { who }, [], [] ],
			gave: [ { who, to: far.id, item: 'branch', count: 1 }, aware, [ 'far' ] ],
			placed: [ { building, of: 'chest' }, all, aware ],
			marked: [ { place: 'pine:1,1', action: 'fell' }, all, aware ],
			unmarked: [ { place: 'pine:1,1', action: 'fell', done: true }, all, aware ],
			built: [ { building, of: 'chest' }, seen, seen ],
			started: [ { building, of: 'campfire', supply: 'fuel' }, seen, seen ],
			stopped: [ { building, of: 'campfire', supply: 'fuel' }, seen, seen ],
			low: [ { building, of: 'campfire', supply: 'fuel', hours: 1 }, seen, seen ],
			finished: [ { who, does: 'repose', args: {}, outcome: 'done', since: 0 }, [ 'v' ], [ 'v' ] ],
			planned: [ { who, text: 'x' }, [ 'v' ], [] ],
			wrote: [ { who, what: 'self', text: 'x' }, [], [] ],
			overran: [ { who }, [ 'v' ], [] ],
			thought: [ { who, unread: 0 }, [ 'v' ], [ 'v' ] ],
			retold: [ { who, text: 'x', from: 1, to: 2, events: 3 }, [], [] ],
			sky: [ { from: 'fair', to: 'clear' }, aware, [] ],
			wind: [ { from: 'light', to: 'gentle' }, aware, [] ],
			returned: [ { who, to: far.id }, [ 'far' ], [] ],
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
		assert.deepEqual( m.perceive( sim, v ).seen.filter( ( s ) => s.kind === 'person' && s.near ).map( ( s ) => s.place ).sort(), [ near.id, asleep.id ].sort(), 'those near are told apart' );
		assert.deepEqual( told( { kind: 'finished', who, does: 'repose', args: {}, outcome: 'interrupted', reason: 'chose', since: 0 } ), [ [ 'v' ], [] ], 'what it broke off itself is kept, and has it decide nothing' );
		assert.deepEqual( told( { kind: 'state', who: asleep.id, state: 'cold', on: true } ), [ [ 'asleep' ], [ 'asleep' ] ], 'its own body reaches a sleeper' );
		assert.deepEqual( told( { kind: 'said', who: 'player', n: 3, words: 'you', to: [ v.id ], heard: [ v.id ] } ), [ [ 'v' ], [] ], 'the player\'s words are kept by the one who heard them, and have no body decide' );
		// what others do with what is everyone's, seen: kept, nobody asked
		const shared = { kind: 'outcome', who: near.id, call: { tool: 'do', args: { action: 'put', place: building, item: 'branch', count: 2 } }, outcome: 'done', result: { ok: true }, moved: { [ near.id ]: { branch: - 2 } } };
		const [ sawIt, askedFor ] = told( shared );
		assert.ok( sawIt.includes( 'v' ) && ! sawIt.includes( 'near' ), `what another put into a building in sight is kept by those who saw it (${ sawIt })` );
		assert.deepEqual( askedFor, [], 'and has nobody decide' );
		// past what one without a mind keeps, the oldest goes
		near.recent = [];
		for ( let n = 0; n <= m.RECENT_STEPS; n ++ ) sim.emit( { kind: 'need', tick: n, who: near.id, need: 'satiety' } );
		assert.deepEqual( [ near.recent.length, near.recent[ 0 ].event.tick, near.recent.at( - 1 ).event.tick ], [ m.RECENT_STEPS, 1, m.RECENT_STEPS ], 'past what is kept the oldest goes' );
		return `${ kinds.length } kinds of event, to the one concerned, within ${ m.SIGHT } m, or to all; those within ${ m.NEAR } m near; ${ m.RECENT_STEPS } kept`;

	},

	sight( m ) {

		const sim = game( m, 3 ), [ v, w, u ] = sim.state.villagers;
		// a pile in sight shows how much it holds; one out of sight only what lies there
		const near = { id: 'pile8', ...cellNear( sim, v.pos, 8 ), items: { stone: 3 } }, far = { id: 'pile9', ...cellNear( sim, v.pos, m.SIGHT + 20 ), items: { coconut: 5 } };
		sim.state.piles.push( near, far );
		showAround( sim );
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

	sea( m ) {

		// (from the land's middle, in from every edge: the game's start lies on the beach)
		const sim = game( m ), [ v ] = sim.state.villagers, { grid } = sim, home = landMiddle( input.grids.terrain ), far = farthestOpen( grid, home );
		// where the ground ends nearest to where it stands: how far that is, and how high up
		const end = ( g, p ) => {

			let d = Infinity, height = 0;
			for ( let k = 0; k < g.top.length; k ++ ) {

				const e = g.top[ k ] ? Infinity : Math.hypot( g.centreX( k ) - p.x, g.centreZ( k ) - p.z );
				if ( e < d ) [ d, height ] = [ e, g.height( g.centreX( k ), g.centreZ( k ) ) ];

			}
			return { d, height };

		};
		for ( const [ where, p ] of [ [ 'the middle', home ], [ 'the far side', far ] ] ) {

			standAt( sim, v, p, 0 );
			// (the far side may lie at the water: then there is no way to go)
			const { i, j } = grid.cellAt( v.pos ), there = m.placeById( sim, v, 'sea' ).reaches( j * grid.cols + i );
			assert.equal( ids( m, sim, v ).includes( 'approach sea' ), ! there, `the way down to the sea is there from anywhere (${ where })` );

		}
		standAt( sim, v, home, 0 );
		sim.take();
		assert.deepEqual( ended( come( m, sim, v, 'sea' ), v.id ), [ [ 'approach', 'done' ] ], 'it goes down to the sea' );
		const { d, height } = end( grid, v.pos );
		assert.ok( height < 0.6 && grid.height( v.pos.x, v.pos.z ) < 1.5, `it ends on the beach (the ground there ends ${ height.toFixed( 2 ) } m up)` );
		assert.ok( d <= 3, `by the water (${ d.toFixed( 1 ) } m from where the ground ends)` );
		assert.deepEqual( [ v.recent.at( - 1 ).event.kind, v.recent.at( - 1 ).event.args ], [ 'finished', { place: 'sea' } ], 'and it is among what happened' );
		assert.ok( ! ids( m, sim, v ).includes( 'approach sea' ), 'the way there is not where it is already' );
		// the stand-in, left to itself for a day
		const alone = game( m ), standin = new m.StandInAgent(), took = [];
		alone.agent = { choose: ( p, who ) => standin.choose( p, who ) };
		for ( let t = 0; t < 24 * HOUR; t += HOUR ) {

			alone.step( HOUR );
			took.push( ...alone.take().filter( ( e ) => e.kind === 'chose' && e.args?.place === 'sea' ) );

		}
		assert.deepEqual( took, [], 'nobody goes there without choosing it' );
		// an island with no beach: all its ground high above the water
		const cliffs = m.newGame( { ...input, top: grid.top.slice(), height: () => 10 }, { seed: 3, bodies: [ { sex: 'male', age: 30 } ] } ), [ u ] = cliffs.state.villagers;
		standAt( cliffs, u, home, 0 );
		u.recent = [];
		cliffs.take();
		assert.ok( m.placeById( cliffs, u, 'sea' ).near().length > 0, 'an island with no beach has its edge all the same' );
		assert.deepEqual( ended( come( m, cliffs, u, 'sea' ), u.id ), [ [ 'approach', 'done' ] ], 'on an island with no beach it goes to the edge' );
		assert.ok( end( cliffs.grid, u.pos ).d <= 3, 'on an island with no beach it ends where the ground does' );
		return `from two places down to ${ d.toFixed( 1 ) } m from the water, and to the edge of an island with no beach`;

	},

	lying( m ) {

		const sim = m.newGame( input, { seed: 3 } ), [ a, b, c ] = sim.state.villagers;
		sim.take();
		assert.ok( sim.state.villagers.every( ( v ) => v.lying && Math.hypot( v.pos.x - sim.grid.start.x, v.pos.z - sim.grid.start.z ) <= 2 ), 'a new game\'s islanders lie where they came to, at the game\'s start' );
		const doing = ( v, w ) => m.perceive( sim, v ).seen.find( ( s ) => s.place === w.id )?.shows?.doing;
		assert.ok( m.perceive( sim, a ).body.lying, 'it knows it lies there' );
		assert.deepEqual( [ doing( a, b ), doing( a, c ) ], [ 'woke', 'woke' ], 'it sees the others lying, just woken' );
		// what the mind does leaves the body lying
		assert.equal( m.act( sim, a.id, [ { tool: 'speak', args: { to: 'all', words: 'Where are we?' } } ], 'mind' )[ 0 ].ok, true, 'it speaks' );
		sim.step( 60 );
		assert.ok( a.lying && doing( b, a ) === 'woke', 'speaking leaves it lying' );
		// the body's first action gets it up
		assert.equal( choose( m, sim, b, 'approach sea' ).ok, true, 'it sets out for the sea' );
		sim.step( 1 );
		assert.ok( ! b.lying && ! m.perceive( sim, b ).body.lying, 'the body\'s first action gets it up' );
		assert.deepEqual( [ doing( a, b ), doing( a, c ) ], [ 'go', 'woke' ], 'which the others see, of it alone' );
		finish( sim, b );
		assert.ok( ! b.lying && doing( a, b ) !== 'woke', 'and it does not lie down again' );
		const loaded = m.loadGame( sim.save(), input );
		assert.deepEqual( loaded.state.villagers.map( ( v ) => v.lying ), [ true, false, true ], 'a save keeps who still lies' );
		assert.equal( loaded.villager( loaded.addIslander() ).lying, false, 'one who comes later stands' );
		return 'three wake lying at the start; speaking leaves one lying, its first action gets it up, a save keeps it';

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
		for ( const e of [ { kind: 'need', who: v.id, need: 'hydration' }, { kind: 'words' }, { kind: 'marked', place: 'pine:1,1', action: 'fell' } ] ) {

			// (another's words to it, where it stands)
			if ( e.kind === 'words' ) {

				Object.assign( w, { pos: { ...v.pos }, prev: { ...v.pos } } );
				assert.equal( m.sayAsIslander( sim, w, 'hey', [ v.id ] ).kind, 'said' );

			}
			else sim.emit( { tick: tick(), ...e } );
			sim.step( 1 );
			const [ q ] = slow.take( 'choice', v.id );
			assert.ok( q, `${ e.kind } has the body decide` );
			q.answer( { id: 'repose' } );
			await settle();

		}
		assert.deepEqual( slow.take( 'mind', v.id ), [], 'nothing but the player\'s words and its own choice has the mind asked' );
		tell( m, session, 'hello', v.id );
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
		tell( m, session, 'wait', v.id );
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
		m.writeAsPlayer( sim, [ v.id ], 'come' );
		m.stepChat( sim, m.QUIET );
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
		assert.ok( v.wake.mind.includes( 'spoken-to' ), 'the player\'s words still to be thought over' );
		// it answers at last: the next failure starts again from a game minute
		sim.step( 3600 );
		const [ ok ] = slow.take( 'mind', v.id );
		ok.answer( [] );
		await settle();
		m.writeAsPlayer( sim, [ v.id ], 'again' );
		m.stepChat( sim, m.QUIET );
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
		b.worked = { ...kind.work };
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
		for ( const state of [ 'tired', 'cold', 'hungry' ] ) sim.emit( { kind: 'state', tick: sim.state.systems.clock.tick, who: v.id, state, on: true } );
		sim.step( 1 );
		const [ asked, ...again ] = slow.take( 'choice', v.id );
		assert.ok( asked, 'asked for what happened' );
		assert.equal( again.length, 0 );
		assert.deepEqual( asked.p.recent.slice( - 3 ).map( ( r ) => r.event.state ), [ 'tired', 'cold', 'hungry' ], 'with all that happened, the last of it last' );
		// in flight: not asked twice; what happens meanwhile has it asked after
		sim.emit( { kind: 'state', tick: sim.state.systems.clock.tick, who: v.id, state: 'tired', on: false } );
		sim.step( 100 );
		assert.deepEqual( slow.take( 'choice', v.id ), [], 'one question at a time' );
		asked.answer( { id: 'repose' } );
		await settle();
		sim.step( 1 );
		const [ after ] = slow.take( 'choice', v.id );
		assert.equal( after?.p.recent.at( - 1 ).event.on, false, 'asked again for what happened meanwhile' );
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
		tell( m, session, 'come here', v.id );
		const [ mind ] = slow.take( 'mind', v.id );
		assert.deepEqual( mind.why, [ 'spoken-to' ] );
		const json = sim.save();
		const loaded = m.loadGame( json, input ), third = new Slow();
		assert.equal( loaded.save(), json, 'a game saved with questions in flight saves back the same' );
		loaded.agent = third;
		loaded.step( 1 );
		const [ again ] = third.take( 'mind', v.id );
		assert.deepEqual( again?.why, [ 'spoken-to' ], 'the mind is asked again, for the same reason' );
		assert.deepEqual( third.take( 'choice', v.id ), [], 'and the body waits while it thinks' );
		assert.deepEqual( playerSince( again.p ), [ 'come here' ], 'with the player\'s words' );
		// the mind failing keeps its reasons too
		mind.fail( new Error( 'no connection' ) );
		first.answer( { id: 'repose' } );
		await settle();
		assert.deepEqual( [ v.wake.mind, v.wake.thinking, sim.thinking( v.id ) ], [ [ 'spoken-to' ], [], false ], 'a mind that gave no answer keeps why it was asked' );
		sim.step( 61 );
		const retried = slow.take( 'mind', v.id )[ 0 ];
		assert.deepEqual( retried && playerSince( retried.p ), [ 'come here' ], 'and is asked again with the words' );
		return 'each question in flight asked again by a loaded game, reasons and words kept';

	},

	async mind( m ) {

		const sim = game( m ), [ v ] = sim.state.villagers, slow = new Slow();
		const does = ( tool, args ) => m.act( sim, v.id, [ { tool, args } ], 'mind' )[ 0 ];
		assert.deepEqual( v.mind, { model: '', earlier: null, self: [], dream: '', plan: '' }, 'a mind starts with nothing written' );
		for ( const text of [ 'I like the sea.', 'I am slow.\n\nI fear the dark.' ] ) assert.equal( does( 'self_add', { text } ).ok, true );
		assert.deepEqual( v.mind.self, [ 'I like the sea.', 'I am slow.', 'I fear the dark.' ], 'a sentence added after the others, each line one' );
		assert.equal( does( 'self_change', { old: 'I am slow.', text: 'I am not so slow.' } ).ok, true );
		assert.deepEqual( v.mind.self[ 1 ], 'I am not so slow.', 'a sentence changed where it stands' );
		assert.equal( does( 'self_change', { old: 'fear', text: 'x' } ).ok, false, 'one that is none of them changes nothing' );
		assert.equal( does( 'self_change', { old: 'I fear the dark.', text: '' } ).ok, true );
		assert.deepEqual( v.mind.self, [ 'I like the sea.', 'I am not so slow.' ], 'a sentence changed for nothing is struck out' );
		assert.equal( does( 'self_add', { text: ' ' } ).ok, false, 'nothing is no sentence' );
		for ( const text of [ 'a house', 'a boat' ] ) assert.equal( does( 'want', { text } ).ok, true );
		assert.equal( v.mind.dream, 'a boat', 'the dream replaced whole' );
		assert.equal( does( 'plan', { text: 'the shore first' } ).ok, true );
		assert.equal( does( 'plan', { text: '字'.repeat( m.PLAN_MOST.characters + 1 ) } ).ok, false, 'a plan too long is refused' );
		assert.equal( v.mind.plan, 'the shore first', 'a plan too long is refused whole, the old kept' );
		assert.equal( does( 'plan', { text: '字'.repeat( m.PLAN_MOST.characters ) } ).ok, true, 'one as long as it may be is not' );
		const english = m.newGame( input, { seed: 3, language: 'en' } ), plans = ( text ) => m.act( english, english.state.villagers[ 0 ].id, [ { tool: 'plan', args: { text } } ], 'mind' )[ 0 ].ok;
		assert.deepEqual( [ plans( 'coconuts '.repeat( m.PLAN_MOST.words ) ), plans( 'coconuts '.repeat( m.PLAN_MOST.words + 1 ) ), plans( '字'.repeat( m.PLAN_MOST.words + 1 ) ) ], [ true, false, false ], 'a plan in English is measured in English, by its words' );
		const told = sim.take().filter( ( e ) => e.kind !== 'outcome' );
		assert.deepEqual( told.map( ( e ) => [ e.kind, e.what, e.old ] ), [ ...[ 0, 1 ].map( () => [ 'wrote', 'self', undefined ] ), [ 'wrote', 'self', 'I am slow.' ], [ 'wrote', 'self', 'I fear the dark.' ], ...[ 0, 1 ].map( () => [ 'wrote', 'dream', undefined ] ), [ 'planned', undefined, undefined ], [ 'overran', undefined, undefined ], [ 'planned', undefined, undefined ] ], 'each change is told, and each that did not fit' );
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
		thought.answer( [ { tool: 'want', args: { text: 'a bed' } }, { tool: 'choose', args: { id: 'consume coconut drink' } }, { tool: 'go', args: farthestOpen( sim.grid, v.pos ) }, { tool: 'plan', args: { text: 'shrubs later' } } ] );
		await settle();
		const results = sim.take().filter( ( e ) => e.kind === 'outcome' && e.outcome === 'refused' ).map( ( e ) => e.call.tool );
		assert.deepEqual( [ v.activity.does, results ], [ 'repose', [ 'choose', 'go' ] ], 'a mind\'s answer never moves the body' );
		assert.deepEqual( [ v.mind.dream, v.mind.plan ], [ 'a bed', 'shrubs later' ], 'the rest of it is done' );
		return `sentences of itself, a dream and a plan of ${ m.PLAN_MOST.characters } characters, ${ m.PLAN_MOST.words } words in English; the body moved by nothing the mind says`;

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
			b.worked = { ...m.buildingKind( kind ).work };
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
					...playerSince( p ).map( ( words ) => ( { tool: 'speak', args: { to: [ 'player' ], words: `heard ${ words }` } } ) ),
					...( why.includes( 'think' ) ? [ { tool: 'speak', args: { to: [ 'player' ], words: 'it stands' } } ] : [] ),
					{ tool: 'self_add', args: { text: `${ p.self.name }, ${ thoughts }` } },
					{ tool: 'plan', args: { text: 'the site first' } },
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

			// (to everyone: every mind is to think it over)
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
		for ( const v of sim.state.villagers ) for ( const words of asked ) assert.equal( heard.filter( ( e ) => e.kind === 'said' && e.who === v.id && e.words === `heard ${ words }` ).length, 1, `${ v.id } answers ${ words }, once` );
		assert.ok( chosen > 0 && heard.some( ( e ) => e.words === 'it stands' ), 'its own choice to think has the mind asked' );
		assert.ok( sim.state.villagers.every( ( v ) => v.mind.self.length > 0 && v.mind.plan !== '' ), 'and they wrote of themselves and planned' );
		return `a day with every answer late: ${ thoughts } thoughts, the player answered ${ asked.length } times by each, nobody in want`;

	},

};

// ------------------------------------------------------------------ the run

await checkParts( {
	tool: 'verify-agent', faults: FAULTS, parts,
	files: [ 'sim/Sim.ts', 'sim/agent.ts', 'sim/activities.ts', 'sim/senses.ts', 'sim/chat.ts', 'sim/mind.ts', 'sim/needs.ts', 'sim/supply.ts', 'sim/content/actions.ts', 'sim/content/campfire.ts', 'sim/marks.ts', 'sim/registry.ts', 'sim/buildings.ts', 'sim/items.ts', 'sim/standin.ts', 'sim/places.ts', 'Session.ts' ],
} );
