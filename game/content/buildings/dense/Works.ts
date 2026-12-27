// The places of the crowded city, each a skeleton with its numbers under one of the lists; plain houses of the city
// with much, some and nothing added; and the new parts, set out side by side.
import type { Bearing, StructureBuild as Build, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { Leads } from '../../../../packages/render/building.ts';
import type { Sample } from '../Laying.ts';
import { ledIn } from '../Led.ts';
import { CITY_SURFACES } from '../city/Looks.ts';
import { type Hour, crowded } from './Building.ts';
import { type Place, barAlley, capsuleTower, crateHomes, foodStall, grownOver, hillRail, railArches, roofTown, signCorner, towerFoot, towerYard, walkStreet, walledBlock, wornHouse } from './Houses.ts';
import { DENSE_LISTS } from './Lists.ts';
import { shoneAlong, signed } from './Signs.ts';
import { DENSE_MATERIALS } from './Stuffs.ts';
import { stood } from './Things.ts';

export const DENSE_WORKS = { materials: { ...CITY_SURFACES, ...DENSE_MATERIALS }, ...DENSE_LISTS };
type Numbers = typeof DENSE_WORKS;
const put = ( build: Build, numbers: Numbers, seed: number, list: keyof typeof DENSE_LISTS, plan: () => Place, hour: Hour = {}, bearing: Partial<Bearing> = {} ): void => crowded( build, { age: 0.5, damp: hour.wet ? 0.55 : 0.05, coarse: 2.4, ...bearing }, seed, plan(), numbers[ list ], hour );
const NIGHT: Hour = { lit: 0.42 }, RAIN: Hour = { lit: 0.42, wet: 1 }, WET: Hour = { lit: 0.2, wet: 1 };

const UP: Vec = [ 0, 1, 0 ], ALONG: Vec = [ 1, 0, 0 ];
/** Things in rows, by name and size, before nothing. */
const rows = ( build: Build, seed: number, ...of: ReadonlyArray<ReadonlyArray<readonly [ of: string, wide: number, high: number, deep: number, up?: number ]>> ): void => {

	const s = build.structure( { age: 0.5, damp: 0.05 }, seed );
	of.forEach( ( row, k ) => { const all = row.reduce( ( t, r ) => t + r[ 1 ] + 0.3, - 0.3 ); let x = - all / 2; row.forEach( ( [ name, wide, high, deep, up = 0 ], i ) => { stood( s, { of: name, at: [ x + wide / 2, up, - 1.6 * k ], along: ALONG, up: UP, wide, high, deep, seed: seed + i, older: 0.4 } ); x += wide + 0.3; } ); } );

};
const sign = ( as: 'box' | 'tubes' | 'board', x: number, y: number, wide: number, high: number, text: number, seed: number, faces: 1 | 2 = 1 ) => ( { at: [ x, y, 0 ] as Vec, along: ALONG, up: UP, wide, high, deep: 0.16, as, faces, text, seed, older: 0.3, down: high > wide } );
export const DENSE_WORK_SAMPLES: Readonly<Record<string, Sample<Numbers>>> = {

	densecorner: ( build, numbers, seed ) => put( build, numbers, seed, 'crowded', signCorner ),
	denseyard: ( build, numbers, seed ) => put( build, numbers, seed, 'court', towerYard, {}, { coarse: 3 } ),
	densewalled: ( build, numbers, seed ) => put( build, numbers, seed, 'crowded', walledBlock ),
	denseroofs: ( build, numbers, seed ) => put( build, numbers, seed, 'crowded', roofTown ),
	densebars: ( build, numbers, seed ) => put( build, numbers, seed, 'crowded', barAlley ),
	densearches: ( build, numbers, seed ) => put( build, numbers, seed, 'crowded', railArches ),
	densecapsules: ( build, numbers, seed ) => put( build, numbers, seed, 'towers', capsuleTower ),
	denseoutside: ( build, numbers, seed ) => put( build, numbers, seed, 'outside', wornHouse ),
	densewalks: ( build, numbers, seed ) => put( build, numbers, seed, 'crowded', walkStreet ),
	densehill: ( build, numbers, seed ) => put( build, numbers, seed, 'crowded', hillRail ),
	densecrates: ( build, numbers, seed ) => put( build, numbers, seed, 'crowded', crateHomes ),
	densefoot: ( build, numbers, seed ) => put( build, numbers, seed, 'crowded', towerFoot ),
	densestall: ( build, numbers, seed ) => put( build, numbers, seed, 'crowded', foodStall ),
	/** the same after dark, and in the rain */

	densecornernight: ( build, numbers, seed ) => put( build, numbers, seed, 'crowded', signCorner, RAIN, { coarse: 3.2 } ),
	densebarsnight: ( build, numbers, seed ) => put( build, numbers, seed, 'crowded', barAlley, { lit: 0.8 }, { coarse: 2 } ),
	densestallnight: ( build, numbers, seed ) => put( build, numbers, seed, 'crowded', foodStall, NIGHT, { coarse: 2 } ),
	denseoutsiderain: ( build, numbers, seed ) => put( build, numbers, seed, 'outside', wornHouse, WET ),
	/** a walk-up of the city's line as it was built, somewhat and much added to; the same way on a brick house of another town and on a block of flats */

	densenothing: ( build, numbers, seed ) => put( build, numbers, seed, 'crowded', () => grownOver( 0 ) ),
	densesome: ( build, numbers, seed ) => put( build, numbers, seed, 'crowded', () => grownOver( 0.4 ) ),
	densemuch: ( build, numbers, seed ) => put( build, numbers, seed, 'crowded', () => grownOver( 0.95 ) ),
	densebrick: ( build, numbers, seed ) => put( build, numbers, seed, 'brick', () => grownOver( 0.9, 2, 'brick' ) ),
	denseflats: ( build, numbers, seed ) => put( build, numbers, seed, 'strips', () => grownOver( 0.9, 3, 'flats' ) ),
	/** the parts by themselves */
	densestreetthings: ( build, _numbers, seed ) => rows( build, seed, [ [ 'crates', 0.6, 0.72, 0.42 ], [ 'shelf', 1.3, 0.85, 0.6 ], [ 'table', 0.85, 0.72, 0.85 ], [ 'stool', 0.3, 0.44, 0.3 ], [ 'gas', 0.32, 0.7, 0.32 ], [ 'bin', 0.5, 0.95, 0.55 ], [ 'board', 0.36, 0.8, 0.32 ] ], [ [ 'planter', 1.4, 0.32, 0.45 ], [ 'pot', 0.3, 0.3, 0.3 ], [ 'pot', 0.3, 0.6, 0.3 ], [ 'pot', 0.26, 0.26, 0.26 ], [ 'pot', 0.34, 0.5, 0.34 ], [ 'bucket', 0.3, 0.3, 0.3 ], [ 'carton', 0.4, 0.36, 0.34 ] ] ),
	densekitchenthings: ( build, _numbers, seed ) => rows( build, seed, [ [ 'wok', 0.5, 0.3, 0.5 ], [ 'steamer', 0.42, 0.55, 0.42 ], [ 'stockpot', 0.4, 0.42, 0.4 ], [ 'bowls', 0.3, 0.16, 0.2 ], [ 'bottles', 0.3, 0.26, 0.1 ], [ 'lantern', 0.32, 0.46, 0.32 ], [ 'doorlamp', 0.16, 0.24, 0.16 ], [ 'lamp', 0.13, 0.16, 0.13 ] ] ),
	denseroofthings: ( build, _numbers, seed ) => rows( build, seed, [ [ 'tank', 1.36, 1.54, 1.36 ], [ 'tank', 1.2, 1.4, 1.2 ], [ 'dish', 0.8, 0.9, 0.8 ], [ 'aerial', 1.4, 3, 0.8 ], [ 'wash', 1.8, 0.65, 0.04, 0.9 ], [ 'fan', 0.3, 0.3, 0.2, 0.9 ], [ 'cooler', 0.84, 0.62, 0.38, 0.4 ] ] ),
	densecovers: ( build, _numbers, seed ) => rows( build, seed, [ [ 'waved', 1.5, 1.2, 0.02 ], [ 'waved', 1.5, 1.2, 0.02 ], [ 'sheet', 1.2, 0.8, 0.02 ], [ 'canvas', 2.4, 1.1, 0.02, 0.3 ] ] ),
	denseair: ( build, _numbers, seed ) => rows( build, seed, [ [ 'hatch', 0.86, 0.8, 0.8, 0.9 ], [ 'deck', 2.4, 0.12, 2.4 ], [ 'carrier', 1.5, 0.95, 1.5 ] ] ),
	densesigns: ( build, _numbers, seed ) => { const s = build.structure( { age: 0.5, damp: 0.05 }, seed ); for ( const n of [ sign( 'tubes', - 2.6, 0.4, 0.7, 2.4, 6, 3 ), sign( 'box', - 1.75, 0.4, 0.5, 2.4, 9, 4 ), sign( 'tubes', - 0.3, 1.7, 2, 1.1, 2, 11 ), sign( 'box', - 0.45, 1.05, 1.7, 0.5, 5, 13 ), sign( 'board', 0.1, 0.4, 2.2, 0.45, 7, 8 ), sign( 'box', 1.6, 0.4, 0.45, 2.1, 3, 15 ), sign( 'tubes', 2.5, 0.5, 1, 1, 12, 17 ), sign( 'board', 2.5, 1.75, 1, 0.5, 4, 5 ) ] ) signed( s, n ); },
	densesheet: ( build, _numbers, seed ) => { const s = build.structure( { age: 0.4, damp: 0.05 }, seed ); [ 0, 1, 2, 3 ].forEach( ( picture ) => shoneAlong( s, { line: [ [ - 3, 0.4 + 2.5 * ( picture >> 1 ), - 2.2 + 6 * ( picture % 2 ) - 3 ], [ - 1, 0.4 + 2.5 * ( picture >> 1 ), 6 * ( picture % 2 ) - 3 ], [ 2.8, 0.4 + 2.5 * ( picture >> 1 ), 6 * ( picture % 2 ) - 3 ] ], high: 2.2, picture, seed, older: 0.3 } ) ); },
	/** bundles that find their way over a corner of wall with two windows, up to a riser, each on rails at regular distances */
	denseleads: ( build, numbers, seed ) => {

		const s = build.structure( { age: 0.5, damp: 0.05 }, seed ), wins = [ [ 0.7, 1.7, 0.8, 1.9 ], [ 2.4, 3.4, 0.8, 1.9 ] ] as const, all = new Leads( [ { at: [ - 2, 0, 0 ], along: ALONG, up: UP, long: 4, high: 2.8, but: wins, of: 'front' }, { at: [ 2, 0, 0 ], along: [ 0, 0, - 1 ], up: UP, long: 2, high: 2.8, of: 'side' } ] );
		all.lead( { of: 'riser', strands: [ { of: 'drain', radius: 0.055 }, { of: 'water', radius: 0.02 }, { of: 'gas', radius: 0.027 }, { of: 'cable', radius: 0.01 }, { of: 'cable', radius: 0.01 } ] }, [ 0.05, 0.05, 0 ], { as: 'edge', edge: 'up', of: 'front' } );
		for ( const [ x, y ] of [ [ - 0.8, 0.55 ], [ 0.9, 0.55 ], [ - 0.8, 2.2 ] ] as const ) all.lead( { strands: [ { of: 'wrapped', radius: 0.022 }, { of: 'cable', radius: 0.008 }, { of: 'hose', radius: 0.01 } ] }, [ x, y, 0 ], { as: 'lead', of: 'riser' } );
		all.lead( { of: 'feed', strands: [ { of: 'cable', radius: 0.012 }, { of: 'cable', radius: 0.008 }, { of: 'gas', radius: 0.02 } ] }, [ - 1.7, 0.3, 0 ], { as: 'place', at: [ 2, 2.4, - 1.6 ] } );
		for ( const l of all.led ) ledIn( s, l, numbers.crowded.leads );

	},
};
