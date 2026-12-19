import { buildingOf, isBuilt, siteNeeds, siteStore, work } from '../buildings.ts';
import { bagOf, count, itemCount, transfer } from '../items.ts';
import { register } from '../registry.ts';
import type { BuildingState, Items } from '../types.ts';
import { comingTo } from '../work.ts';
import { BAG, DONE, at, carried, doAt, failed, fits, go, load, places } from './carrying.ts';

// Building: bringing a site its materials (`put`) and the work on it (`build`), at every building.
//
// The options at every building, at every stage (buildings.ts):
//
// - `put` ( { item, count = 1 } ), instant, while the site still needs something: what the islander
//   carries goes into the site, refused whole for an item it does not need or more than it still
//   needs (buildings.ts `siteNeeds`). Once built, a kind's own `put` (a chest's) takes its place.
// - `build`, while the site needs nothing more and is not built: works on it until it is built,
//   each tick adding the islander's strength-work ability's share of a game second of an ordinary
//   adult's work (abilities.ts; the buildings system's `work`); a new action interrupts it and the
//   work done stays. Several islanders may build one site, each adding their work. A site still
//   short of materials refuses it, saying what it needs. Once built, `build` stays on it closed (not
//   offered, refused when called), so whoever else was building it ends at once on their next tick,
//   with the building done as their outcome, instead of standing out the time they had planned.

// The activities: `bring` (place, item, from) brings a site one of its materials from one source,
// load after load until it lacks no more; `build` (place) works on it until it is built. What the
// others are bringing (`coming`) is told, and leaves neither off the list.

// a site's needs in words: "12 branch, 2 stone"
const needsText = ( needs: Items ) => Object.keys( needs ).map( ( kind ) => `${ needs[ kind ] } ${ kind }` ).join( ', ' );

register( { options: [
	{ id: 'put', at: 'building', motion: 'hands', make: ( b: BuildingState ) => ( {
		open: () => Object.keys( siteNeeds( b ) ).length > 0,
		start: ( sim, body, args ) => {

			const what = itemCount( args );
			if ( typeof what === 'string' ) return { ok: false, reason: what };
			const needs = siteNeeds( b ), bag = bagOf( sim, body );
			const carried = count( bag.items, what.item );
			if ( carried < what.n ) return { ok: false, reason: `the bag holds ${ carried } ${ what.item }` };
			if ( ! ( what.item in needs ) ) return { ok: false, reason: `${ b.id } does not need ${ what.item }` };
			if ( what.n > needs[ what.item ] ) return { ok: false, reason: `${ b.id } needs only ${ needs[ what.item ] } more ${ what.item }` };
			transfer( sim, bag, siteStore( b ), what.item, what.n );
			return { ok: true, value: `put ${ what.n } ${ what.item } at ${ b.id }` };

		},
	} ) },
	{ id: 'build', at: 'building', motion: 'crouch', make: ( b: BuildingState ) => ( {
		open: () => ! isBuilt( b ) && Object.keys( siteNeeds( b ) ).length === 0,
		start: () => {

			if ( isBuilt( b ) ) return { ok: false, reason: `${ b.id } is built` };
			const needs = siteNeeds( b );
			return Object.keys( needs ).length > 0 ? { ok: false, reason: `${ b.id } still needs ${ needsText( needs ) }` } : { ok: true, seconds: null };

		},
		during: ( sim, body ) => {

			if ( isBuilt( b ) ) return { ok: true, value: `${ b.id } is built` };
			return work( sim, b, sim.ability( body, 'strength' ) ) ? { ok: true, value: `built ${ b.id }` } : null;

		},
	} ) },
], activities: [
	{
		id: 'bring', args: [ 'place', 'item', 'from' ], repeats: true,
		plans: ( p ) => p.work.flatMap( ( w ) => Object.keys( w.needs ?? {} ).map( ( item ) => [ w.place, item ] ) ),
		handles: 'put',
		already: ( p, { place, item } ) => ! p.work.some( ( w ) => w.needs && ( place ?? w.place ) === w.place && ( item === undefined || item in w.needs ) ),
		holds: ( sim, _body, { place, item } ) => {

			const b = buildingOf( sim.state, place );
			return b ? count( siteStore( b ).items, item ) : 0;

		},
		list: ( p ) => p.work.flatMap( ( w ) => Object.keys( w.needs ?? {} )
			.flatMap( ( item ) => [ ...( carried( p, item ) > 0 ? [ BAG ] : [] ), ...( fits( p, item ) ? places( p, item ) : [] ) ].map( ( from ) => ( { args: { place: w.place, item, from }, gives: item, asked: true as const } ) ) ) ),
		step: ( sim, body, doing ) => {

			const { place, item, from } = doing.args, b = buildingOf( sim.state, place );
			if ( ! b ) return failed( `${ place } is gone` );
			const lack = Math.min( doing.left ?? Infinity, count( siteNeeds( b ), item ) ), have = count( body.bag, item ), { put = 0, take = 0 } = doing.did;
			if ( lack === 0 || ( from === BAG && put > 0 ) ) return put > 0 ? DONE : failed( `${ place } needs no more ${ item }` );
			if ( from !== BAG && take <= put ) {

				// (a trip for each load, until the others bring what is left or there is no more to bring)
				const coming = count( comingTo( sim, place, body.id ), item );
				if ( put > 0 && lack <= coming ) return DONE;
				const more = load( sim, body, doing, item, from, lack, coming );
				return 'end' in more && put > 0 ? DONE : more;

			}

			if ( have === 0 ) return failed( `no ${ item } in the bag` );
			const n = Math.min( have, lack, from === BAG ? Infinity : doing.load?.n ?? Infinity );
			if ( ! at( sim, body, place ) ) {

				doing.load = { item, n };
				return go( place );

			}
			// (in it from here on, no longer on its way)
			delete doing.load;
			return doAt( 'put', place, { item, count: n } );

		},
	},
	{
		id: 'build', args: [ 'place' ],
		plans: ( p ) => p.work.filter( ( w ) => w.construction !== undefined ).map( ( w ) => [ w.place ] ),
		already: ( p, { place } ) => ! p.work.some( ( w ) => w.construction !== undefined && ( place ?? w.place ) === w.place ),
		list: ( p ) => p.work.filter( ( w ) => w.construction !== undefined && ! w.needs ).map( ( w ) => ( { args: { place: w.place }, asked: true as const } ) ),
		step: ( sim, body, { args: { place }, did } ) => did.build ? DONE : at( sim, body, place ) ? doAt( 'build', place ) : go( place ),
	},
] } );
