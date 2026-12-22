import { isBuilt, siteNeeds, siteStore, work } from '../buildings.ts';
import { bagOf, count, itemCount, transfer } from '../items.ts';
import { register } from '../registry.ts';
import type { BuildingState, Items } from '../types.ts';

// Building: bringing a site its materials (`put`) and the work on it (`build`), at every building.
//
// The options at every building, at every stage (buildings.ts):
//
// - `put` ( { item, count = 1 } ), instant, while the site still needs something: what the islander
//   carries goes into the site, refused whole for an item it does not need or more than it still
//   needs (buildings.ts `siteNeeds`). Once built, a kind's own `put` (a chest's) takes its place.
// - `build`, while the site needs nothing more and is not built: works on it until it is built,
//   each tick a game second shared between its heavy work, done at the islander's strength, and its
//   fine work, done at their dexterity (abilities.ts; the buildings system's `work`, buildings.ts);
//   a new action interrupts it and the work done stays. Several islanders may build one site, each
//   adding their work. A site still short of materials refuses it, saying what it needs. Once
//   built, `build` stays on it closed (not offered, refused when called), so whoever else was
//   building it ends in the same tick (Sim.ts `tellResults`), with the building done as their
//   outcome, instead of standing out the time they had planned.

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
			return work( sim, b, { heavy: sim.ability( body, 'strength' ), fine: sim.ability( body, 'dexterity' ) }, body.id ) ? { ok: true, value: `built ${ b.id }` } : null;

		},
	} ) },
] } );
