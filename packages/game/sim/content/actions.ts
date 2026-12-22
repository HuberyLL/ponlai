import type { Perception, SeenPlace } from '../agent.ts';
import { buildingOf, siteNeeds, storeOf } from '../buildings.ts';
import { count, room, weightOfKind } from '../items.ts';
import { isMarked, markOver } from '../marks.ts';
import { knowsGround, knowsPlaced, sidesOf } from '../known.ts';
import type { Side } from '../known.ts';
import { nearestPiles, pileAt } from '../piles.ts';
import { buildingKind, itemKinds, register, yieldOf, yieldsOf } from '../registry.ts';
import type { ActivityChoice } from '../registry.ts';
import { eachOf, nearestTaking, resourcesAt } from '../resources.ts';
import type { Sim } from '../Sim.ts';
import { supplyOf, supplyRoom } from '../supply.ts';
import type { Villager } from '../types.ts';
import { isHeavy } from '../work.ts';
import { DONE, GROUND, at, carried, doAt, failed, fits, go, spare, spareOf } from './carrying.ts';
import { SEA } from './sea.ts';
import { SLEEPY } from './sleep.ts';
import { spotAt } from './spot.ts';

// The body's actions: one thing a content offers, done where the islander stands.
//
// The actions an islander's body chooses from, one at a time (activities.ts, "The body's actions";
// the design: the body and the brain). Each is one thing that a content offers (registry.ts
// ActivityDef `content`): a building, a kind of the land's resources (one entry for every shrub:
// whichever is nearest), a mark of the player's, the items lying on the ground, a person, an item
// carried, or the islander itself (`self`). Going to a content is an action of its own (`approach`);
// every other is there only while the islander stands at what it is about, and is done there in one
// go, so the body picks each step and knows what it just did.
//
// - approach (place): to a building, a person in sight, the nearest of a kind of resource with
//   something to take, the nearest of what a mark covers, the nearest pile of an item, or down to
//   the sea (sea.ts): of the places the islander has seen (known.ts), but for what the player set out
//   or marked, which everyone knows.
// - explore (side): a look round to a side where there is ground to walk to that the islander has
//   not seen (known.ts `sidesOf`): to the nearest of it, and on from there that way until there is
//   no more of it, something new to them has come in sight, or A_LOOK is over; the stretch under way
//   is walked to its end. It is one
//   of the options like any other: nothing says when to.
// - harvest (way, place): a way of taking from the resource stood at, of a kind (its own ways) or a
//   mark (the others), unit after unit until it is spent or the bag is full.
// - fuel (place, item): what the bag holds of an item put into the building stood at, as much as
//   it has room for.
// - deposit, withdraw (place, item): an item put into the store stood at, or taken out of it, as
//   much as fits.
// - lift (place, item): what the pile stood at holds of an item taken up, as much as fits.
// - deliver (place, item), construct (place): an item brought to the site stood at, as much as it
//   still needs; the work on it once nothing is lacking.
// - repose: standing a while (A_REST). doze (place): sleep on the ground, or in a bed stood at, once
//   sleepy enough to fall asleep (sleep.ts SLEEPY), or lately woken short of rested (the body feels
//   `sleptUntil`: sleep.ts `canSleep`): otherwise resting is all there is. Both are `idle`: the
//   record does not log them as deeds.
// - trail (place), hand (place, item): follow the person stood beside until they stop; give them
//   what one carries of an item, as much as they can carry.
// - consume (item, use): an item carried put to one of its uses. unload (item): all one carries of
//   an item put down.
//
// Their lists read the perception alone, and only what can be done now.

const SELF = 'self';

/** how long resting lasts (game seconds: a minute on screen; first value) */
export const A_REST = 60 * 60;
/** how long after it began a look round still goes on to another stretch of ground (game seconds: a
 * minute's walk on screen; first value) */
export const A_LOOK = 60 * 60;

// the places stood at, as they are seen
const here = ( p: Perception ): SeenPlace[] => p.atHand.flatMap( ( h ) => p.seen.filter( ( s ) => s.place === h.place ) );
const isHere = ( p: Perception, place: string ) => p.atHand.some( ( h ) => h.place === place );
const people = ( p: Perception ) => p.seen.filter( ( s ) => s.kind === 'person' );
const isBuilding = ( s: SeenPlace ) => s.offers !== undefined;
const sites = ( p: Perception ) => p.work.filter( ( w ) => w.construction !== undefined );
const marks = ( p: Perception ) => p.work.filter( ( w ) => w.action !== undefined && w.gives !== undefined );
const fires = ( p: Perception ) => p.seen.filter( ( s ) => s.shows?.supply !== undefined );
const stores = ( p: Perception ) => p.seen.filter( ( s ) => s.offers?.includes( 'take' ) && s.shows?.construction === undefined && buildingKind( s.kind )?.capacity );
const ways = ( s: SeenPlace ) => ( s.shows?.ways ?? {} ) as Record<string, { gives: Record<string, number>; marked?: boolean }>;
const lying = ( p: Perception ) => [ ...new Set( p.seen.filter( ( s ) => s.kind === 'pile' ).flatMap( ( s ) => s.far ? s.shows?.lies as string[] : Object.keys( s.shows?.items as Record<string, number> ) ) ) ];
const takes = ( p: Perception, item: string ) => isHeavy( item ) || fits( p, item );

// the kinds of the land's resources with a way of their own that gives something now, of those the
// islander has seen, with that way
function kinds( p: Perception ): { kind: string; way: string }[] {

	const out = new Map<string, string>();
	for ( const s of p.seen ) for ( const [ way, { marked } ] of Object.entries( ways( s ) ) ) if ( marked === undefined && ! out.has( s.kind ) ) out.set( s.kind, way );
	return [ ...out ].map( ( [ kind, way ] ) => ( { kind, way } ) );

}

// the mark that covers a resource seen, for a way: by the resource itself, else by its kind
const markOf = ( p: Perception, s: SeenPlace, way: string ) => marks( p ).find( ( w ) => w.action === way && w.place === s.place ) ?? marks( p ).find( ( w ) => w.action === way && w.kind === s.kind );

// the resource of a kind (or a mark's) the islander stands at with something left for a way
function resourceHere( sim: Sim, body: Villager, way: string, place: string ) {

	const k = sim.grid.indexAt( body.pos.x, body.pos.z ), marked = sim.resources.get( place ), mark = marked && markOver( sim, place, way );
	// (a mark taken back or done with while at it leaves nothing of it here)
	if ( marked && ! mark ) return null;
	for ( const r of resourcesAt( sim, k ) ) {

		const one = sim.resources.get( r.id )!, y = yieldOf( one.kind, way );
		if ( ! y || sim.resources.available( one, y ) === 0 ) continue;
		// (of a marked patch, only what the mark asks for: a clump it left out cannot be taken)
		if ( marked ? markOver( sim, r.id, way ) === mark && isMarked( sim, r.id, way ) : one.kind === place && y.own ) return { r: one, y };

	}
	return null;

}

// whether the player took back the mark on a resource that still has something to take
const wiped = ( sim: Sim, place: string ) => {

	const r = sim.resources.get( place );
	return r !== undefined && yieldsOf( r.kind ).every( ( y ) => ! markOver( sim, place, y.id ) ) && yieldsOf( r.kind ).some( ( y ) => sim.resources.available( r, y ) > 0 );

};

// what an approach to a content goes to now: the place itself, the nearest resource of a kind the
// islander knows or of a mark, or the nearest pile of an item it knows
function goal( sim: Sim, body: Villager, { place, item }: Record<string, string> ): string | null {

	if ( place === GROUND ) return nearestPiles( sim, item, body.pos, ( pile ) => knowsPlaced( body, pile ) )[ 0 ]?.id ?? null;
	const r = sim.resources.get( place );
	if ( r ) {

		const way = sim.state.systems.marks.list.find( ( m ) => markOver( sim, place, m.action ) === m );
		const y = way && yieldOf( r.kind, way.action );
		return y ? nearestTaking( sim, body.pos, y, ( one ) => ( way.left ?? [ way.place ] ).includes( one.id ) )?.id ?? null : null;

	}
	const own = yieldsOf( place ).find( ( y ) => y.own );
	if ( own ) return nearestTaking( sim, body.pos, own, ( one ) => knowsGround( sim, body, one ) )?.id ?? null;
	return place;

}

// the pile stood at that holds an item
const pileHere = ( sim: Sim, body: Villager, item: string ) => {

	const pile = pileAt( sim, sim.grid.indexAt( body.pos.x, body.pos.z ) );
	return pile && count( pile.items, item ) > 0 ? pile : nearestPiles( sim, item, body.pos ).find( ( one ) => at( sim, body, one.id ) );

};

const one = ( args: Record<string, string>, more: Omit<ActivityChoice, 'args'> = {} ): ActivityChoice => ( { args, ...more } );

register( { activities: [
	{
		id: 'approach', args: [ 'place', 'item' ],
		content: ( { place, item } ) => place === GROUND ? `${ GROUND }:${ item }` : place,
		list: ( p ) => {

			const standing = here( p );
			return [
				...p.seen.filter( ( s ) => isBuilding( s ) && ! isHere( p, s.place ) ).map( ( s ) => one( { place: s.place } ) ),
				// (one stood at that is picked bare leaves the way to the next open)
				...kinds( p ).filter( ( { kind, way } ) => ! standing.some( ( s ) => s.kind === kind && ways( s )[ way ] !== undefined ) ).map( ( { kind } ) => one( { place: kind } ) ),
				...marks( p ).filter( ( w ) => ! standing.some( ( s ) => markOf( p, s, w.action! )?.place === w.place && ways( s )[ w.action! ] !== undefined ) ).map( ( w ) => one( { place: w.place }, { asked: true } ) ),
				...lying( p ).filter( ( item ) => ! standing.some( ( s ) => s.kind === 'pile' && count( s.shows?.items as Record<string, number>, item ) > 0 ) ).map( ( item ) => one( { place: GROUND, item } ) ),
				...people( p ).filter( ( s ) => ! isHere( p, s.place ) ).map( ( s ) => one( { place: s.place } ) ),
				...isHere( p, SEA ) || ! p.known[ SEA ] ? [] : [ one( { place: SEA } ) ],
			];

		},
		step: ( sim, body, doing ) => {

			doing.target ??= goal( sim, body, doing.args ) ?? undefined;
			if ( doing.target === undefined ) return failed( wiped( sim, doing.args.place ) ? `${ doing.args.place } is no longer marked` : `nothing to go to for ${ doing.args.place }` );
			return at( sim, body, doing.target ) ? DONE : go( doing.target );

		},
	},
	{
		id: 'explore', args: [ 'side' ], looks: true,
		content: ( { side } ) => side,
		list: ( p ) => p.around.map( ( side ) => one( { side } ) ),
		step: ( sim, body, doing ) => {

			const { side } = doing.args, been = doing.target !== undefined;
			if ( been && ! at( sim, body, doing.target! ) ) return go( doing.target! );
			const cell = doing.struck || sim.state.systems.clock.tick - doing.since >= A_LOOK ? undefined : sidesOf( sim, body ).get( side as Side );
			if ( cell === undefined ) return been ? DONE : failed( `no way on to the ${ side }` );
			doing.target = spotAt( cell );
			return go( doing.target );

		},
	},
	{
		id: 'harvest', args: [ 'way', 'place' ], handles: true,
		content: ( { place } ) => place,
		list: ( p ) => {

			const out = new Map<string, ActivityChoice>();
			for ( const s of here( p ) ) for ( const [ way, { gives, marked } ] of Object.entries( ways( s ) ) ) {

				const item = Object.keys( gives ).find( ( kind ) => gives[ kind ] > 0 && takes( p, kind ) );
				if ( item === undefined || marked === false ) continue;
				const place = marked ? markOf( p, s, way )?.place : s.kind;
				if ( place !== undefined && ! out.has( `${ way } ${ place }` ) ) out.set( `${ way } ${ place }`, one( { way, place }, marked ? { gives: item, asked: true } : { gives: item } ) );

			}
			return [ ...out.values() ];

		},
		step: ( sim, body, doing ) => {

			const { way, place } = doing.args, found = resourceHere( sim, body, way, place );
			if ( ! found ) return doing.did[ way ] ? DONE : failed( wiped( sim, place ) ? `${ place } is no longer marked` : `nothing here to ${ way }` );
			if ( ! isHeavy( found.y.item ) && spare( sim, body, found.y.item ) === 0 ) return doing.did[ way ] ? DONE : failed( `cannot carry another ${ found.y.item }` );
			return doAt( way, found.r.id, { count: eachOf( found.y, found.r ) } );

		},
	},
	{
		id: 'fuel', args: [ 'place', 'item' ],
		content: ( { place } ) => place,
		list: ( p ) => fires( p ).filter( ( s ) => isHere( p, s.place ) ).flatMap( ( { place, shows } ) => {

			const gives = p.supplies[ shows!.supply as string ] ?? {}, asked = p.work.some( ( w ) => w.place === place && w.action === 'feed' );
			const roomKnown = ( shows!.most as number ) - ( shows!.stored as number ) - 0.1;
			return Object.keys( gives ).filter( ( item ) => carried( p, item ) > 0 && gives[ item ] <= roomKnown ).map( ( item ) => one( { place, item }, asked ? { gives: item, asked } : { gives: item } ) );

		} ),
		step: ( sim, body, { args: { place, item }, did } ) => {

			if ( did.feed ) return DONE;
			const b = buildingOf( sim.state, place ), runs = b && buildingKind( b.kind )?.runs;
			if ( ! b || ! runs ) return failed( `${ place } is gone` );
			const n = Math.min( count( body.bag, item ), Math.floor( supplyRoom( b ) / supplyOf( item, runs.supply ) ) );
			return n > 0 ? doAt( 'feed', place, { item, count: n } ) : failed( `${ place } has no room for another ${ item }` );

		},
	},
	{
		id: 'deposit', args: [ 'place', 'item' ],
		content: ( { place } ) => place,
		list: ( p ) => stores( p ).filter( ( s ) => isHere( p, s.place ) ).flatMap( ( { place, shows } ) => Object.keys( p.body.bag )
			.filter( ( item ) => ( ( shows?.room as number | undefined ) ?? Infinity ) >= weightOfKind( item ) ).map( ( item ) => one( { place, item }, { gives: item } ) ) ),
		step: ( sim, body, { args: { place, item }, did } ) => {

			if ( did.put ) return DONE;
			const b = buildingOf( sim.state, place ), n = b ? Math.min( count( body.bag, item ), Math.floor( room( storeOf( b ) ) / weightOfKind( item ) ) ) : 0;
			return n > 0 ? doAt( 'put', place, { item, count: n } ) : failed( b ? `${ place } is full` : `${ place } is gone` );

		},
	},
	{
		id: 'withdraw', args: [ 'place', 'item' ],
		content: ( { place } ) => place,
		list: ( p ) => stores( p ).filter( ( s ) => isHere( p, s.place ) ).flatMap( ( { place, shows } ) => Object.keys( ( shows?.items ?? {} ) as Record<string, number> )
			.filter( ( item ) => count( shows!.items as Record<string, number>, item ) > 0 && fits( p, item ) ).map( ( item ) => one( { place, item }, { gives: item } ) ) ),
		step: ( sim, body, { args: { place, item }, did } ) => {

			if ( did.take ) return DONE;
			const b = buildingOf( sim.state, place ), stock = b ? count( storeOf( b ).items, item ) : 0, n = Math.min( stock, spare( sim, body, item ) );
			return n > 0 ? doAt( 'take', place, { item, count: n } ) : failed( ! b ? `${ place } is gone` : stock > 0 ? `cannot carry another ${ item }` : `${ place } holds no ${ item }` );

		},
	},
	{
		id: 'lift', args: [ 'place', 'item' ],
		content: ( { item } ) => `${ GROUND }:${ item }`,
		list: ( p ) => [ ...new Set( here( p ).filter( ( s ) => s.kind === 'pile' ).flatMap( ( s ) => Object.keys( s.shows?.items as Record<string, number> ) ) ) ]
			.filter( ( item ) => fits( p, item ) ).map( ( item ) => one( { place: GROUND, item }, { gives: item } ) ),
		step: ( sim, body, doing ) => {

			const { args: { item }, did } = doing;
			if ( did.take ) return DONE;
			const pile = pileHere( sim, body, item ), n = pile ? Math.min( count( pile.items, item ), spare( sim, body, item ) ) : 0;
			if ( pile ) doing.pile = pile.id;
			return n > 0 ? doAt( 'take', pile!.id, { item, count: n } ) : failed( pile ? `cannot carry another ${ item }` : `the ${ item } on the ground is gone` );

		},
	},
	{
		id: 'deliver', args: [ 'place', 'item' ],
		content: ( { place } ) => place,
		list: ( p ) => sites( p ).filter( ( w ) => isHere( p, w.place ) ).flatMap( ( w ) => Object.keys( w.needs ?? {} ).filter( ( item ) => carried( p, item ) > 0 ).map( ( item ) => one( { place: w.place, item }, { gives: item, asked: true } ) ) ),
		step: ( sim, body, { args: { place, item }, did } ) => {

			if ( did.put ) return DONE;
			const b = buildingOf( sim.state, place ), n = b ? Math.min( count( body.bag, item ), count( siteNeeds( b ), item ) ) : 0;
			return n > 0 ? doAt( 'put', place, { item, count: n } ) : failed( b ? `${ place } needs no more ${ item }` : `${ place } is gone` );

		},
	},
	{
		id: 'construct', args: [ 'place' ],
		content: ( { place } ) => place,
		list: ( p ) => sites( p ).filter( ( w ) => isHere( p, w.place ) && ! w.needs ).map( ( w ) => one( { place: w.place }, { asked: true } ) ),
		step: ( _sim, _body, { args: { place }, did } ) => did.build ? DONE : doAt( 'build', place ),
	},
	{
		id: 'repose', args: [], always: true, idle: true,
		content: () => SELF,
		list: () => [ one( {} ) ],
		step: ( _sim, _body, { did } ) => did.wait ? DONE : { tool: 'wait', args: { seconds: A_REST } },
	},
	{
		id: 'doze', args: [ 'place' ], idle: true,
		content: ( { place } ) => place === GROUND ? SELF : place,
		list: ( p ) => ( p.body.energy as number ) > SLEEPY && p.body.sleptUntil !== 'resleep' ? [] : [ ...p.atHand.filter( ( h ) => h.place === GROUND && h.options.includes( 'sleep' ) ), ...p.atHand.filter( ( h ) => h.place !== GROUND && h.options.includes( 'sleep' ) ) ].map( ( { place } ) => one( { place } ) ),
		step: ( _sim, _body, { args: { place }, did } ) => did.sleep ? DONE : doAt( 'sleep', place ),
	},
	{
		id: 'trail', args: [ 'place' ],
		content: ( { place } ) => place,
		list: ( p ) => people( p ).filter( ( s ) => isHere( p, s.place ) ).map( ( s ) => one( { place: s.place } ) ),
		step: ( _sim, _body, { args: { place }, did } ) => did.follow ? DONE : doAt( 'follow', place ),
	},
	{
		id: 'hand', args: [ 'place', 'item' ],
		content: ( { place } ) => place,
		// (what the one beside could take one more of shows: what they could not take one of is no option)
		list: ( p ) => people( p ).filter( ( s ) => isHere( p, s.place ) ).flatMap( ( s ) => Object.keys( p.body.bag ).filter( ( item ) => ( s.shows?.takes as string[] | undefined )?.includes( item ) ).map( ( item ) => one( { place: s.place, item } ) ) ),
		step: ( sim, body, { args: { place, item }, did } ) => {

			if ( did.give ) return DONE;
			const n = Math.min( count( body.bag, item ), spareOf( sim, place, item ) );
			return count( body.bag, item ) === 0 ? failed( `no ${ item } in the bag` ) : n === 0 ? failed( `${ place } cannot carry that much more` ) : doAt( 'give', place, { item, count: n } );

		},
	},
	{
		id: 'consume', args: [ 'item', 'use' ],
		content: ( { item } ) => item,
		list: ( p ) => itemKinds().filter( ( { id } ) => carried( p, id ) > 0 ).flatMap( ( { id: item, uses } ) => Object.keys( uses ).map( ( use ) => one( { item, use }, { gives: item } ) ) ),
		step: ( _sim, body, { args: { item, use }, did } ) => did.use ? DONE : count( body.bag, item ) === 0 ? failed( `no ${ item } in the bag` ) : { tool: 'use', args: { item, use } },
	},
	{
		id: 'unload', args: [ 'item' ],
		content: () => SELF,
		list: ( p ) => Object.keys( p.body.bag ).filter( ( item ) => carried( p, item ) > 0 ).map( ( item ) => one( { item } ) ),
		step: ( sim, body, doing ) => {

			const { args: { item }, did } = doing;
			if ( ! did.put ) return count( body.bag, item ) === 0 ? failed( `no ${ item } in the bag` ) : doAt( 'put', GROUND, { item, count: count( body.bag, item ) } );
			const pile = nearestPiles( sim, item, body.pos )[ 0 ];
			if ( pile ) doing.pile = pile.id;
			return DONE;

		},
	},
] } );
