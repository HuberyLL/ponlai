// The buildings this age was examined on: real ones by their published measures, each a skeleton with numbers of its
// own and the name of a list. Where the numbers come from is told in the look's own notes.
import type { Build, Skeleton, Vec } from '../../../render/building.ts';
import type { Sample } from '../Laying.ts';
import { DENSE_MATERIALS } from '../dense/Stuffs.ts';
import { type Kit1500, raised } from './Building.ts';
import { scrollChurch, towerChurch } from './Churches.ts';
import { cottonMill, gasworks, palmHouse, shoppingArcade, trainShed } from './Halls.ts';
import { LISTS_1500 } from './Lists.ts';
import { countryHouse, fourPorches, merchantPalace, townRow } from './Palaces.ts';
import { MATERIALS_1500 } from './Stones.ts';
import { bayTerrace, boulevardBlock, canalRow } from './Streets.ts';

export const EUROPE1500_WHOLES: Readonly<Record<string, { list: string; plan: () => Skeleton }>> = {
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

/** One of them; `near`: only what of it stands there, for a picture from close by. */
function whole( build: Build, { lists }: typeof EUROPE1500_WORKS, seed: number, name: string, coarse: number, { age = 0.4, near, kit }: { age?: number; near?: ( at: Vec ) => boolean; kit?: Partial<Kit1500> } = {} ): void {

	const { list, plan } = EUROPE1500_WHOLES[ name ];
	raised( build, { age, damp: 0.08, coarse }, seed, plan(), { ...lists[ list ], ...kit } );
	if ( near ) build.lines.splice( 0, build.lines.length, ...build.lines.filter( ( { at } ) => near( at as unknown as Vec ) ) );

}
export const EUROPE1500_WHOLE_SAMPLES: Readonly<Record<string, Sample<typeof EUROPE1500_WORKS>>> = Object.fromEntries( Object.keys( EUROPE1500_WHOLES ).map( ( name ) => [ `eu15${ name }`, ( build, numbers, seed ) => whole( build, numbers, seed, name, 5 ) ] ) );
