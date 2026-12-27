// The buildings this age was examined on: real ones by their published measures, each a skeleton with numbers of its
// own and the name of a list. Where the numbers come from is told in the look's own notes.
import type { BuildingVec as Vec } from '../../../../packages/render/building.ts';
import type { Sample } from '../Laying.ts';
import { DENSE_MATERIALS } from '../dense/Stuffs.ts';
import { type Kit1500, type Piped, raised } from './Building.ts';
import { scrollChurch, towerChurch } from './Churches.ts';
import { cottonMill, gasworks, palmHouse, shoppingArcade, trainShed } from './Halls.ts';
import { LISTS_1500 } from './Lists.ts';
import { countryHouse, fourPorches, merchantPalace, townRow } from './Palaces.ts';
import { MATERIALS_1500 } from './Stones.ts';
import { bayTerrace, boulevardBlock, canalRow } from './Streets.ts';

/** A building or a piece of one, and how it is looked at: `coarse`, how coarse its parts are, by how far one stands before it; `near`, what of it stands there; `more`, what its list has not. */
export interface Seen { list: string; plan: () => Piped; coarse?: number; near?: ( at: Vec ) => boolean; age?: number; more?: Partial<Kit1500> }
export const EUROPE1500_WHOLES: Readonly<Record<string, Seen>> = {
	// ---- stone and stucco
	merchantpalace: { list: 'florentine', plan: () => merchantPalace( { front: 38.5, side: 46, bays: [ 10, 12 ], storeys: [ 8.8, 7.3, 6.3 ], cornice: 2.3 } ) },
	porchvilla: { list: 'villa', plan: () => fourPorches( { half: 12, base: 3.5, main: 7.9, attic: 3.2, d: 0.72, columns: 6, bay: 2.2, deep: 4, dome: 6.6 } ) },
	scrollchurch: { list: 'travertine', plan: () => scrollChurch() },
	towerchurch: { list: 'yellow', plan: () => towerChurch() },
	canalrow: { list: 'canal', plan: () => canalRow( [ { wide: 6.6, storeys: [ 3.9, 3.4, 3 ], gable: 'steps', of: 'house a' }, { wide: 5.9, storeys: [ 4.2, 3.5, 3.1 ], gable: 'neck', of: 'house b' }, { wide: 6.3, storeys: [ 4, 3.4, 3 ], gable: 'bell', of: 'house c' }, { wide: 7.6, storeys: [ 4.3, 3.7, 3.4, 2.7 ], gable: 'cornice', of: 'house d', bays: 3 }, { wide: 5.8, storeys: [ 4, 3.6, 3.1 ], gable: 'neck', of: 'house a' } ] ) },
	countryhouse: { list: 'french', plan: () => countryHouse( { middle: 40, pavilion: 13.5, deep: 18, storeys: [ 2.4, 5.6, 4.4 ], roof: 9 } ) },
	townrow: { list: 'georgian', plan: () => townRow( { n: 5, wide: 7.2, deep: 12, storeys: [ 3.6, 4, 3, 2.2 ], doors: 'blocks' } ) },
	// ---- steam, iron and glass
	boulevard: { list: 'boulevard', plan: () => boulevardBlock( { front: 24, side: 20, cut: 4, bays: [ 7, 6 ], storeys: [ 4.1, 2.8, 3.5, 3.3, 3.1, 2.9 ] } ) },
	shoparcade: { list: 'arcade', plan: () => shoppingArcade( { wide: 8, bay: 3.6, bays: 14, storeys: [ 5.6, 4.8, 3.8 ] } ) },
	bayterrace: { list: 'victorian', plan: () => bayTerrace( { n: 4, wide: 5.2, deep: 9, storeys: [ 3.3, 3.2 ] } ) },
	trainshed: { list: 'station', plan: () => trainShed( { wide: 73.2, bay: 8.92, bays: 8, platforms: [ [ - 36.6, - 27 ], [ - 19.6, - 10.4 ], [ - 3, 4.6 ], [ 12, 20.6 ], [ 28, 36.6 ] ] } ) },
	palmhouse: { list: 'greenhouse', plan: () => palmHouse( { long: 110.5, middle: [ 41.9, 30.5, 19.2 ], wing: [ 15.2, 9.6 ] } ) },
	steammill: { list: 'mill', plan: () => cottonMill( { bays: [ 14, 6 ], bay: 3.35, storeys: [ 4.6, 4.2, 4.1, 4, 3.9 ], shed: { teeth: 6, tooth: 4.2, bays: 4 }, chimney: 52 } ) },
	gasworks: { list: 'gasworks', plan: () => gasworks( { radius: 18.6, tiers: [ 8.6, 7.8, 7.2 ], columns: 16, bell: 9 } ) },
};

/** The lists with the materials they name. */
export const EUROPE1500_WORKS = { materials: { ...MATERIALS_1500, ...DENSE_MATERIALS }, lists: LISTS_1500 };

/** One of them laid out, or what of it stands near. */
export const asSample = ( { list, plan, coarse = 5, near, age = 0.4, more }: Seen ): Sample<typeof EUROPE1500_WORKS> => ( build, { lists }, seed ) => {

	const kit = lists[ list ];
	raised( build, { age, damp: 0.08, coarse }, seed, plan(), more ? { ...kit, openings: { ...kit.openings, ...more.openings }, walls: { ...kit.walls, ...more.walls }, rails: { ...kit.rails, ...more.rails } } as Kit1500 : kit );
	// ( cloth and what else is drawn in the house's own axes is put at 0 )
	if ( near ) build.lines.splice( 0, build.lines.length, ...build.lines.filter( ( { at: [ x, y, z ] } ) => ! x && ! y && ! z || near( [ x, y, z ] ) ) );

};
type Laid = Sample<typeof EUROPE1500_WORKS>;
const whole = ( name: string, ...by: Parameters<Laid> ): void => asSample( EUROPE1500_WHOLES[ name ] )( ...by );
// ( each is written out: the tool that grows samples looks for the file that lays one by its name )
export const EUROPE1500_WHOLE_SAMPLES: Readonly<Record<string, Laid>> = {
	eu15merchantpalace: ( build, works, seed ) => whole( 'merchantpalace', build, works, seed ),
	eu15porchvilla: ( build, works, seed ) => whole( 'porchvilla', build, works, seed ),
	eu15scrollchurch: ( build, works, seed ) => whole( 'scrollchurch', build, works, seed ),
	eu15towerchurch: ( build, works, seed ) => whole( 'towerchurch', build, works, seed ),
	eu15canalrow: ( build, works, seed ) => whole( 'canalrow', build, works, seed ),
	eu15countryhouse: ( build, works, seed ) => whole( 'countryhouse', build, works, seed ),
	eu15townrow: ( build, works, seed ) => whole( 'townrow', build, works, seed ),
	eu15boulevard: ( build, works, seed ) => whole( 'boulevard', build, works, seed ),
	eu15shoparcade: ( build, works, seed ) => whole( 'shoparcade', build, works, seed ),
	eu15bayterrace: ( build, works, seed ) => whole( 'bayterrace', build, works, seed ),
	eu15trainshed: ( build, works, seed ) => whole( 'trainshed', build, works, seed ),
	eu15palmhouse: ( build, works, seed ) => whole( 'palmhouse', build, works, seed ),
	eu15steammill: ( build, works, seed ) => whole( 'steammill', build, works, seed ),
	eu15gasworks: ( build, works, seed ) => whole( 'gasworks', build, works, seed ),
};
