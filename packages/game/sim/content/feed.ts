import { isBuilt } from '../buildings.ts';
import { bagOf, count, itemCount } from '../items.ts';
import { buildingKind, register } from '../registry.ts';
import { feed, supplyOf, takesMore } from '../supply.ts';
import type { BuildingState, Items } from '../types.ts';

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
// It names no supply and no kind: a fire fed fuel and anything else that runs on a supply are fed
// alike.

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
] } );
