import { storeOf } from '../buildings.ts';
import { bagOf, count, fits, itemCount, total, transfer } from '../items.ts';
import { register } from '../registry.ts';
import type { BuildingState } from '../types.ts';

// The chest: a chest of woven branches the player places, which stores items once built.
//
// The chest: a chest of woven branches the player places, that holds CHEST_CAPACITY kilograms once built. `put`
// and `take` ( { item, count } ) are instant; what is inside shows only to someone standing at it
// (buildings.ts, a store's look).
//
// It is woven and lashed of dry branches (gather.ts): CHEST_BRANCHES of them, 1.5 m long and 4 cm
// thick, cover its 2.4 m2 of sides, floor and lid (0.9 x 0.55 m, half a metre deep) as a wattle
// with gaps between the rods as wide as the rods (each branch then spans 0.12 m2). They
// are its materials, brought to its site before work on it begins (buildings.ts): 20 kg, one trip
// for most islanders.
//
// CHEST_WORK is about a game hour, half of it heavy (the rods broken to length, bent and driven
// tight) and half fine (the weaving, the lid lashed). By one person that is a game hour, which at
// the game's day (24 real minutes at 1x) is a minute to watch the site rise, and costs the islander
// about 3 of satiety (food.ts), so building it never crowds out eating. A chest of that lid, half
// a metre deep, holds some 250 litres, well over CHEST_CAPACITY of coconuts (some 170 litres): a
// round first value, three weeks of one islander's coconuts (three a day).

/** the chest blocks a disc this wide (m, radius): its 0.9 x 0.55 m lid's half diagonal */
export const CHEST_RADIUS = 0.55;
/** what a chest holds (kg) */
export const CHEST_CAPACITY = 100;
/** the chest's work (game seconds of an ordinary adult's): see the header */
export const CHEST_WORK = { heavy: 1800, fine: 1800 } as const;
/** the dry branches a chest is made of: see the header */
export const CHEST_BRANCHES = 20;

register( {
	buildings: [ { id: 'chest', radius: CHEST_RADIUS, work: CHEST_WORK, materials: { branch: CHEST_BRANCHES }, capacity: CHEST_CAPACITY } ],
	options: [
		{ id: 'put', at: 'chest', motion: 'hands', make: ( box: BuildingState ) => ( {
			open: () => true,
			start: ( sim, body, args ) => {

				const what = itemCount( args );
				if ( typeof what === 'string' ) return { ok: false, reason: what };
				const bag = bagOf( sim, body ), store = storeOf( box );
				const carried = count( bag.items, what.item );
				if ( carried < what.n ) return { ok: false, reason: `the bag holds ${ carried } ${ what.item }` };
				if ( ! fits( store, what.item, what.n ) ) return { ok: false, reason: 'the chest is full' };
				transfer( sim, bag, store, what.item, what.n );
				return { ok: true, value: `put ${ what.n } ${ what.item } in the chest` };

			},
		} ) },
		{ id: 'take', at: 'chest', motion: 'hands', make: ( box: BuildingState ) => ( {
			open: () => total( box.items ) > 0,
			start: ( sim, body, args ) => {

				const what = itemCount( args );
				if ( typeof what === 'string' ) return { ok: false, reason: what };
				const bag = bagOf( sim, body ), store = storeOf( box );
				const stored = count( store.items, what.item );
				if ( stored < what.n ) return { ok: false, reason: `the chest holds ${ stored } ${ what.item }` };
				if ( ! fits( bag, what.item, what.n ) ) return { ok: false, reason: 'too heavy to carry' };
				transfer( sim, store, bag, what.item, what.n );
				return { ok: true, value: `took ${ what.n } ${ what.item } from the chest` };

			},
		} ) },
	],
} );
