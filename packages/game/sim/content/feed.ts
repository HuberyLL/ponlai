import { buildingOf, isBuilt } from '../buildings.ts';
import { bagOf, count, itemCount } from '../items.ts';
import { buildingKind, register } from '../registry.ts';
import { feed, storedOf, supplyOf, supplyRoom, takesMore } from '../supply.ts';
import type { BuildingState, Items } from '../types.ts';
import { comingTo } from '../work.ts';
import { BAG, DONE, at, carried, doAt, failed, fits, go, load, places } from './carrying.ts';

// Feeding a building what it runs on: `feed` at every building, of what the bag carries that gives it.
//
// The option at every building (buildings.ts), open once a building of a kind that runs on a supply
// (registry.ts BuildingDef `runs`) is built and has room for a whole piece of the least that any item
// gives of it (supply.ts `takesMore`), so a mark to feed it ends once it is as full as it gets:
//
// - `feed` ( { item, count } ), instant: what the islander carries that gives the building's supply
//   goes in (supply.ts `feed`): of the item named, at most `count` of it (all it carries without a
//   count), or without an item, of every item that gives it, in the bag's order; a piece goes in only
//   while the building has room for all it gives, and the rest stays in the bag. Refused when nothing
//   goes in, saying why: not built, it runs on nothing, it holds all it takes, the bag holds nothing
//   that gives it (or less of the item named than the count), or no whole piece of it fits.
//
// The player may mark a building for it (registry.ts OptionDef `marked`): fed until it holds all it
// takes.
//
// The activity `feed` (place, item, from) puts in one load: as much as the building has room for
// and the islander carries or can carry there at once.
//
// It names no supply and no kind: a fire fed fuel and anything else that runs on a supply are fed
// alike.

// the room a building has for its supply, as far as is perceived (what is stored is told rounded
// down to a tenth)
const roomKnown = ( shows: Readonly<Record<string, unknown>> ) => ( shows.most as number ) - ( shows.stored as number ) - 0.1;

// what was put in, in words: "3 branch, 1 log"
const words = ( items: Items ) => Object.keys( items ).map( ( kind ) => `${ items[ kind ] } ${ kind }` ).join( ', ' );

register( { options: [
	{ id: 'feed', at: 'building', motion: 'hands', make: ( b: BuildingState ) => ( {
		open: () => isBuilt( b ) && takesMore( b ),
		start: ( sim, body, args ) => {

			const runs = buildingKind( b.kind )?.runs;
			if ( ! runs ) return { ok: false, reason: `${ b.id } runs on nothing` };
			if ( ! isBuilt( b ) ) return { ok: false, reason: `${ b.id } is not built` };
			if ( ! takesMore( b ) ) return { ok: false, reason: `${ b.id } holds all the ${ runs.supply } it takes` };
			let item: string | undefined, n: number | undefined;
			if ( args.item !== undefined ) {

				const what = itemCount( args );
				if ( typeof what === 'string' ) return { ok: false, reason: what };
				if ( supplyOf( what.item, runs.supply ) <= 0 ) return { ok: false, reason: `${ what.item } gives no ${ runs.supply }` };
				if ( count( body.bag, what.item ) < ( args.count ?? 1 ) ) return { ok: false, reason: `the bag holds ${ count( body.bag, what.item ) } ${ what.item }` };
				[ item, n ] = [ what.item, args.count ?? Infinity ];

			}
			const gives = item ?? Object.keys( body.bag ).find( ( kind ) => supplyOf( kind, runs.supply ) > 0 );
			if ( gives === undefined ) return { ok: false, reason: `nothing in the bag gives ${ runs.supply }` };
			const put = feed( sim, b, bagOf( sim, body ), item, n );
			if ( Object.keys( put ).length === 0 ) return { ok: false, reason: `${ b.id } has no room for a whole ${ gives }` };
			return { ok: true, value: `put ${ words( put ) } in ${ b.id }` };

		},
	} ), marked: true },
], activities: [ {
	id: 'feed', args: [ 'place', 'item', 'from' ], repeats: true,
	plans: ( p ) => p.seen.filter( ( s ) => s.shows?.supply !== undefined ).flatMap( ( { place, shows } ) => Object.keys( p.supplies[ shows!.supply as string ] ?? {} ).map( ( item ) => [ place, item ] ) ),
	handles: 'feed',
	// (what it holds, in pieces of the item, the one being used up among them)
	holds: ( sim, _body, { place, item } ) => {

		const b = buildingOf( sim.state, place ), runs = b && buildingKind( b.kind )?.runs;
		return runs ? Math.ceil( storedOf( b ) / supplyOf( item, runs.supply ) ) : 0;

	},
	already: ( p, { place: named, item } ) => p.seen.filter( ( { place, shows } ) => shows?.supply !== undefined && ( named ?? place ) === place )
		.every( ( { shows } ) => Object.entries( p.supplies[ shows!.supply as string ] ?? {} ).every( ( [ kind, gives ] ) => ( item ?? kind ) !== kind || gives > roomKnown( shows! ) ) ),
	list: ( p ) => p.seen.flatMap( ( { place, shows } ) => {

		if ( shows?.supply === undefined ) return [];
		const gives = p.supplies[ shows.supply as string ] ?? {}, asked = p.work.some( ( w ) => w.place === place && w.action === 'feed' );
		return Object.keys( gives ).filter( ( item ) => gives[ item ] <= roomKnown( shows ) )
			.flatMap( ( item ) => [ ...( carried( p, item ) > 0 ? [ BAG ] : [] ), ...( fits( p, item ) ? places( p, item ) : [] ) ].map( ( from ) => ( asked ? { args: { place, item, from }, gives: item, asked } : { args: { place, item, from }, gives: item } ) ) );

	} ),
	step: ( sim, body, doing ) => {

		const { place, item, from } = doing.args, b = buildingOf( sim.state, place ), runs = b && buildingKind( b.kind )?.runs;
		if ( doing.did.feed ) return DONE;
		if ( ! b || ! runs ) return failed( `${ place } is gone` );
		const each = supplyOf( item, runs.supply ), takes = Math.min( doing.left ?? Infinity, Math.floor( supplyRoom( b ) / each ) ), have = count( body.bag, item );
		if ( takes <= 0 ) return failed( `${ place } has no room for another ${ item }` );
		if ( from !== BAG && ! doing.did.take ) {

			const coming = comingTo( sim, place, body.id );
			return load( sim, body, doing, item, from, takes, Math.ceil( Object.keys( coming ).reduce( ( sum, kind ) => sum + coming[ kind ] * supplyOf( kind, runs.supply ), 0 ) / each ) );

		}

		if ( have === 0 ) return failed( `no ${ item } in the bag` );
		const n = Math.min( have, takes, from === BAG ? Infinity : doing.load?.n ?? Infinity );
		if ( ! at( sim, body, place ) ) {

			doing.load = { item, n };
			return go( place );

		}
		// (in it from here on, no longer on its way)
		delete doing.load;
		return doAt( 'feed', place, { item, count: n } );

	},
} ] } );
