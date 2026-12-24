// The steps the CPU-only game checks play a game with, without building a world: a world's island
// and what stands on it.
//
// game-fixture.mjs passes them on beside the page's world; a check that plays another world imports
// them from here, so a process builds one world.
import { assert } from '../kit/assert-count.mjs';
import { act, perceive } from '../../packages/game/sim/agent.ts';
import { siteNeeds, siteStore } from '../../packages/game/sim/buildings.ts';
import { bring } from '../../packages/game/sim/items.ts';
import { StandInAgent } from '../../packages/game/sim/standin.ts';
import { storedInput } from './land-store.mjs';

/** Another world's island, standing on its record as a page's game does. */
export const worldInput = ( seed, size ) => storedInput( seed, size );

/** in ticks (a tick is a game second) */
export const HOUR = 3600;

/** the open cell of the main ground farthest from a point */
export function farthestOpen( grid, p ) {

	let best = - 1, bestD = - 1;
	for ( let k = 0; k < grid.open.length; k ++ ) {

		if ( grid.region[ k ] !== grid.main ) continue;
		const d = Math.hypot( grid.centreX( k ) - p.x, grid.centreZ( k ) - p.z );
		if ( d > bestD ) {

			best = k;
			bestD = d;

		}

	}
	return grid.centreOf( best );

}

/** Has a body stand before an open cell, facing it, on open ground of the same region: what it puts
 * down there lies on that cell. */
export function standBefore( sim, body, at ) {

	const { grid } = sim, cell = grid.centreOf( grid.indexAt( at.x, at.z ) ), region = grid.region[ grid.indexAt( cell.x, cell.z ) ];
	for ( const [ x, z ] of [ [ 1, 0 ], [ - 1, 0 ], [ 0, 1 ], [ 0, - 1 ] ] ) {

		const from = { x: cell.x - x * grid.size, z: cell.z - z * grid.size }, k = grid.indexAt( from.x, from.z );
		if ( k < 0 || grid.open[ k ] !== 1 || grid.region[ k ] !== region ) continue;
		body.pos = { ...from };
		body.prev = { ...from };
		body.facing = { x, z };
		return;

	}
	throw new Error( 'no open ground beside the cell' );

}

/** the centre of the open cell of the main ground nearest `d` metres from p */
export function cellNear( sim, p, d ) {

	const { grid } = sim;
	let best = - 1, err = Infinity;
	for ( let k = 0; k < grid.open.length; k ++ ) {

		if ( grid.region[ k ] !== grid.main ) continue;
		const e = Math.abs( Math.hypot( grid.centreX( k ) - p.x, grid.centreZ( k ) - p.z ) - d );
		if ( e < err ) [ best, err ] = [ k, e ];

	}
	return grid.centreOf( best );

}

/** returns its outcome */
export function run( sim, call, limit = 86400 ) {

	const v = sim.state.villagers[ 0 ];
	const [ begun ] = act( sim, v.id, [ call ] );
	if ( ! begun.ok ) return begun;
	for ( let t = 0; ( v.action || v.path ) && t < limit; t ++ ) sim.step( 1 );
	assert.equal( v.action, null, `${ call.tool } ends` );
	return v.last.result;

}

/** at the first open ground that takes it, outward from the game's start, where its first islanders
 * wake (or in the order of `far`): its point and id */
export function placeFirst( sim, kind = 'chest', far = ( x, z ) => Math.hypot( x - sim.grid.start.x, z - sim.grid.start.z ) ) {

	const grid = sim.grid;
	const cells = [];
	for ( let k = 0; k < grid.open.length; k ++ ) if ( grid.region[ k ] === grid.main ) cells.push( k );
	const key = new Float64Array( grid.open.length );
	let least = Infinity;
	for ( const k of cells ) least = Math.min( least, key[ k ] = far( grid.centreX( k ), grid.centreZ( k ) ) );
	// sorting only the cells below a bound that doubles until one takes it
	let low = - Infinity;
	for ( let high = least + 8; low < Infinity; high = high * 2 + 8 ) {

		if ( ! Number.isFinite( high ) ) high = Infinity;
		const ring = cells.filter( ( k ) => key[ k ] >= low && key[ k ] < high ).sort( ( a, b ) => key[ a ] - key[ b ] || a - b );
		for ( const k of ring ) if ( sim.placeBlueprint( kind, grid.centreX( k ), grid.centreZ( k ) ) === null ) return { ...grid.centreOf( k ), id: sim.state.buildings.at( - 1 ).id };
		low = high;

	}
	throw new Error( `no ground took the ${ kind }` );

}

/** Its materials brought into a site from nowhere, as if islanders had carried them there: for a
 * check about something else than materials (a check of what the island holds does not use it). */
export function supply( sim, id ) {

	const b = sim.state.buildings.find( ( x ) => x.id === id );
	const needs = siteNeeds( b );
	for ( const kind in needs ) bring( sim, siteStore( b ), kind, needs[ kind ] );

}

/** Every islander told every other's name, the dead's too: for a check that reads names and is not
 * about how they come to be known. */
export function acquaint( sim ) {

	const { villagers, systems } = sim.state, all = [ ...villagers, ...systems.life.dead ].map( ( v ) => v.id );
	for ( const v of villagers ) v.knownNames = all.filter( ( id ) => id !== v.id );

}

/** As if they had walked all of it (sim/known.ts): for a check that is not about what they have
 * seen. */
export function showAround( sim ) {

	const { villagers, buildings, piles } = sim.state;
	for ( const v of villagers ) {

		v.known.land.fill( - 1 );
		for ( const { id } of [ ...buildings, ...piles ] ) v.known.things[ id ] = true;

	}

}

/** A save (its JSON read) whose islanders have seen the whole island, as the step from 45 leaves one
 * from before they knew only what they had seen (packages/game/migrations.ts). */
export function seenAll( save ) {

	const put = save.things.filter( ( t ) => t.kind !== 'person' ).map( ( t ) => [ t.id, true ] );
	for ( const { kind, state } of save.things ) if ( kind === 'person' ) {

		delete state.known;
		state.known = { land: new Array( 2048 ).fill( - 1 ), things: Object.fromEntries( put ) };

	}
	return save;

}

/** An agent from whose list the things a test names are left out, as if they could not be done. */
export function without( test, agent = new StandInAgent() ) {

	return { choose: ( p, who ) => agent.choose( { ...p, can: p.can.filter( ( c ) => ! test( c, who ) ) }, who ) };

}

/** How long a need fallen to its critical line may wait for a meal or a drink, and a sleeper at the
 * line to wake (game seconds). */
export const ANSWER = HOUR, WAKE = 60;

/** The events since the last taking (Sim.take), a need's marked `nowhere` where its islander carries
 * nothing that answers it and knows of nowhere to get it. */
export function eventsOf( sim ) {

	const events = sim.take();
	for ( const e of events ) if ( e.kind === 'need' ) {

		const v = sim.villager( e.who );
		if ( ! v ) continue;
		const p = perceive( sim, v ), gets = [ v.bag, ...p.seen.flatMap( ( { shows } ) => [ shows?.items, ...Object.values( shows?.ways ?? {} ).map( ( way ) => way.gives ), Object.fromEntries( ( shows?.lies ?? [] ).map( ( item ) => [ item, 1 ] ) ) ] ) ];
		e.nowhere = ! Object.keys( p.answers[ e.need ] ?? {} ).some( ( item ) => gets.some( ( of ) => of?.[ item ] > 0 ) );

	}
	return events;

}

/** The needs that fell to their critical line and were left there, from a game's events: a sleeper
 * still asleep WAKE seconds later, or no meal or drink (a `consume` done) within ANSWER; nor a look
 * round (an `explore`), for one who knew of nothing to take then (`eventsOf`). A need at
 * its line is no fault in itself: the body is asked then, asleep or awake (agent.ts), and a night
 * without a fire is long and chilly, so one may wake thirsty or be woken by thirst; the fault is a
 * body that does not answer. A line met within ANSWER of the last event is not judged. */
export function unanswered( events ) {

	const doing = new Map(), found = [], end = events.length ? events[ events.length - 1 ].tick : 0;
	events.forEach( ( e, i ) => {

		if ( e.kind === 'chose' ) doing.set( e.who, e.does );
		else if ( e.kind === 'finished' && doing.get( e.who ) === e.does ) doing.delete( e.who );
		if ( e.kind !== 'need' || e.tick + ANSWER > end ) return;
		const looks = e.nowhere === true, later = events.slice( i + 1 ).filter( ( x ) => x.kind === 'finished' && x.who === e.who && x.tick <= e.tick + ANSWER );
		if ( doing.get( e.who ) === 'doze' && ! later.some( ( x ) => x.does === 'doze' && x.tick <= e.tick + WAKE ) ) found.push( { who: e.who, need: e.need, tick: e.tick, text: 'slept on' } );
		else if ( ! later.some( ( x ) => ( x.does === 'consume' && x.outcome === 'done' ) || ( looks && x.does === 'explore' ) ) && ! ( looks && doing.get( e.who ) === 'explore' ) ) found.push( { who: e.who, need: e.need, tick: e.tick, text: `ate or drank nothing within ${ ANSWER / HOUR } h` } );

	} );
	return found;

}
