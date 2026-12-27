// Japan's own parts by themselves, as one would lay them on a bench or see them from an arm's length: for the eye that
// judges whether each is what it should be.
import type { StructureBuild as Build, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Skeleton, bones, rectangle, roofOver } from '../../../../packages/render/building.ts';
import { type Sample, X, Y, carved, timber } from '../Laying.ts';
import { filled as joinedIn } from '../china/Joinery.ts';
import { framedIn, roofed } from '../china/Roofs.ts';
import { rampart, shotWall } from './Castles.ts';
import { raised } from './Building.ts';
import { JAPAN } from './Lists.ts';
import { JAPAN_STONES } from './Stones.ts';
import { JAPAN_ROOFS } from './Tiles.ts';

/** A small roof with two sides over nothing, its ridge along x. */
const patch = ( long: number, deep: number, tenths: number, thick: number ): Skeleton => { const k = tenths / 10; return bones( { roofs: [ { sides: roofOver( rectangle( long, deep ), 0.5, [ [ - 0.35, - 0.35 * k ], [ 0, 0 ], [ deep / 2, deep / 2 * k ] ], { as: 'gables', over: 0.3 }, { out: 0, up: 0, reach: 0 }, { corner: 0, over: 1 } ).map( ( s ) => ( { ...s, single: true } ) ), closing: 'gables', purlins: [ 0, deep / 2 ], rafter: 0.055, thick } ] } ); };
const roofOf = ( build: Build, numbers: typeof JAPAN, seed: number, list: Exclude<keyof typeof JAPAN, 'materials'>, tenths = 4.5, thick = 0.15, size: readonly [ number, number ] = [ 1.6, 1.7 ], coarse = 1.6 ): void => { const house = patch( size[ 0 ], size[ 1 ], tenths, thick ), s = build.structure( { age: 0.4, damp: 0.08, coarse }, seed ); roofed( s, house, numbers[ list ].house.roof ); framedIn( s, house, numbers[ list ].house.roof.wood ); };

export const JAPAN_PART_SAMPLES: Readonly<Record<string, Sample<typeof JAPAN>>> = {
	panroof: ( build, numbers, seed ) => roofOf( build, numbers, seed, 'town' ),
	limeroof: ( build, numbers, seed ) => roofOf( build, numbers, seed, 'castle', 5, 0.2, [ 2.4, 1.9 ] ),
	splitroof: ( build, numbers, seed ) => roofOf( build, numbers, seed, 'tea', 5, 0.1, [ 1.6, 1.7 ], 1.8 ),
	deepstraw: ( build, numbers, seed ) => roofOf( build, numbers, seed, 'village', 12, 0.57, [ 1.5, 3 ], 1.8 ),
	/** the corner of a castle's foot with the end of a wall on it */
	drystone: ( build, numbers, seed ) => raised( build, { age: 0.45, damp: 0.12, coarse: 3 }, seed, { ...rampart( rectangle( 5, 3.4 ), 3.2, { out: 1.1 } ), walls: [ shotWall( [ - 2.4, 1.35 ], [ 2.4, 1.35 ], 3.2, { every: 1.1 } ) ] }, numbers.castle ),
	/** a sliding door of paper, slats toward the street, bars of plaster, side by side */
	openings: ( build, { town, garden }, seed ) => ( [ [ - 1.55, garden.house.joinery, 'leaves', 1.9 ], [ 0.45, ( town.house.named!.street as ( kit: typeof town.house ) => Partial<typeof town.house> )( town.house ).joinery!, 'window', 1.9 ], [ 2.2, ( town.house.named!.bars as ( kit: typeof town.house ) => Partial<typeof town.house> )( town.house ).joinery!, 'window', 1.2 ] ] as const ).forEach( ( [ x, kit, fill, wide ], k ) => joinedIn( build.structure( { age: 0.35, damp: 0.04, coarse: 1.3 }, seed * 8 + k ), { fill, from: [ x - wide / 2, 0, 0 ] as Vec, to: [ x + wide / 2, 0, 0 ] as Vec, high: 1.82, out: [ 0, 0, 1 ], post: 0.06, sill: fill === 'leaves' ? 0 : k === 2 ? 0.7 : 0.35 }, kit ) ),
	/** what stands on a roof's ends, and a lantern beside them */
	demonfish: ( build, _numbers, seed ) => {

		const s = build.structure( { age: 0.45, damp: 0.08 }, seed );
		s.place( carved( s, 'demon', JAPAN_ROOFS.demon, 1 ), [ - 0.9, 0.04, 0.1 ], [ 0.15, 0, 1 ], Y );
		s.place( carved( s, 'fish', JAPAN_ROOFS.fish, 1 ), [ 0.05, 0.02, 0 ], [ - 1, 0, 0.25 ], Y );
		s.place( carved( s, 'lantern', JAPAN_STONES.lantern, 1 ), [ 1.05, 0, - 0.1 ], Y, X );

	},
	/** boards with their faces burnt to coal, and the pendant of a gable leaning on them */
	charred: ( build, { village, castle }, seed ) => {

		const s = build.structure( { age: 0.3, damp: 0.05 }, seed ), n = 7;
		for ( let i = 0; i < n; i ++ ) s.place( timber( s, 'charred board', { ...village.house.joinery.plank, wood: 'japanCharred', end: 'japanCharredEnd', size: [ 1.4, 0.022, 0.18 ] }, 4 ), [ ( i - ( n - 1 ) / 2 ) * 0.183, 0.7, 0 ], Y, [ 0, 0, 1 ] );
		s.place( carved( s, 'pendant', castle.pendant!.of, 1 ), [ 0.1, 0.52, 0.1 ], [ 1, 0.06, 0 ], [ 0, 1, - 0.12 ] );

	},
};
