// The buildings this age was examined on: real ones by their published measures, each a skeleton with numbers
// of its own and the name of a list. Where the numbers come from is told in the look's own notes.
import type { StructureBuild as Build, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Decay, ORDERS, type Skeleton, box, carried } from '../../../../packages/render/building.ts';
import { type EuropeKit, housed } from '../europe/Building.ts';
import { EUROPE_WORKS } from '../europe/Works.ts';
import type { Sample } from '../Laying.ts';
import { courtHouse, flats, townStreet } from './Houses.ts';
import { ROME_LISTS } from './Lists.ts';
import { ROME_ROOFS } from './Roofs.ts';
import { greatRotunda, porchedTemple, roundTemple, temple } from './Temples.ts';
import { ROME_WALLS } from './Walls.ts';
import { aqueduct, arena, theatre, townGate, triumphalArch, vaultedHall } from './Works.ts';

const { corinthian, composite, doric, earlyDoric, greekDoric, ionic, tuscan } = ORDERS;
const SPANS = [ 15.2, 16.6, 18.6, 18.6, 20.6, 24.5, 20.6, 18.6, 18.6, 16.6, 15.2 ];

export const ROME_WHOLES: Readonly<Record<string, { list: string; plan: () => Skeleton }>> = {
	/** the old and heavy one of the west, six columns by fourteen */
	olddoric: { list: 'shellstone', plan: () => temple( { order: earlyDoric, d: 2.09, high: 8.88, load: 1.06, columns: [ 6, 14 ], bays: [ 4.47, 4.5 ], edge: 1.09, base: { as: 'steps', count: 3, high: 1.35, tread: 0.48 }, room: { wide: 13.48, from: 1.75, to: 11.25, thick: 1.2, porches: [ - 3.4, - 3.4 ], within: { n: 2, d: 1.8 } }, door: { wide: 3, high: 6.4 }, slope: 0.25 } ) },
	/** marble, eight columns by seventeen */
	greatdoric: { list: 'marble', plan: () => temple( { order: greekDoric, d: 1.905, high: 10.43, columns: [ 8, 17 ], bays: [ 4.296, 4.291 ], edge: 1.01, base: { as: 'steps', count: 3, high: 1.56, tread: 0.7 }, room: { wide: 21.72, from: 2.15, to: 13.85, thick: 1.17, porches: [ - 1.6, - 1.6 ], within: { n: 6, d: 1.65 } }, door: { wide: 4.9, high: 9 }, slope: 0.24 } ) },
	porches: { list: 'marble', plan: () => porchedTemple() },
	/** six columns by eleven on a high base, all but ten of them half in the wall */
	podium: { list: 'limestone', plan: () => temple( { order: corinthian, d: 0.9, high: 8.96, columns: [ 6, 11 ], bays: [ 2.36, 2.36 ], edge: 0.72, base: { as: 'podium', high: 2.85, count: 15, tread: 0.33, cheek: 1.1 }, room: { wide: 11.9, from: 3, to: 10, thick: 0.8, porches: [ 0, 0 ] }, door: { wide: 3.27, high: 6.87 }, slope: 0.4 } ) },
	roundtemple: { list: 'travertine', plan: () => roundTemple() },
	rotunda: { list: 'rotunda', plan: () => greatRotunda() },
	arena: { list: 'blocks', plan: () => arena( { half: [ 94.5, 78 ], field: [ 41.5, 24 ], n: 80, storeys: [ { order: tuscan, high: 10.5, pedestal: 0 }, { order: ionic, high: 11.85, pedestal: 1.9 }, { order: corinthian, high: 11.6, pedestal: 1.9 } ], attic: { order: corinthian, high: 13.7, pedestal: 2 }, arch: { wide: 4.2, low: 7.05, high: 6.45 }, rows: { rise: 0.45, wall: 3.6, gallery: 0.9 } } ) },
	arenafront: { list: 'blocks', plan: () => arena( { half: [ 94.5, 78 ], field: [ 41.5, 24 ], n: 80, storeys: [ { order: tuscan, high: 10.5, pedestal: 0 }, { order: ionic, high: 11.85, pedestal: 1.9 }, { order: corinthian, high: 11.6, pedestal: 1.9 } ], attic: { order: corinthian, high: 13.7, pedestal: 2 }, arch: { wide: 4.2, low: 7.05, high: 6.45 }, rows: { rise: 0.45, wall: 3.6, gallery: 0.9 }, shell: true } ) },
	theatre: { list: 'limestone', plan: () => theatre( { orchestra: 15, rows: [ { n: 20, tread: 0.95, walk: 1.4 }, { n: 9, tread: 0.95, walk: 1.4 }, { n: 5, tread: 0.95, walk: 2.6 } ], rise: 0.5, stage: { wide: 61, deep: 9, high: 1.1 }, wall: { wide: 103, high: 37, thick: 3 }, storeys: [ { order: corinthian, high: 11, pedestal: 1.6 }, { order: corinthian, high: 8.6, pedestal: 1.1 }, { order: composite, high: 7, pedestal: 0.9 } ] } ) },
	aqueduct: { list: 'golden', plan: () => aqueduct( [ { spans: SPANS.slice( 3, 9 ), piers: 4.4, high: 20.9, thick: 6.4, ring: 1.6, from: - 86.65 }, { spans: SPANS, piers: 4.4, high: 18.9, thick: 4.6, ring: 1.5, from: - 151.05 }, { spans: Array.from( { length: 47 }, () => 4.6 ), piers: 1.3, high: 5.8, thick: 3.1, ring: 0.7, from: - 158 } ], { channel: { high: 1.35, wide: 1.25 }, waters: { high: 7.5, out: 3 }, ground: ( x ) => { const far = x < 0 ? - 88 - x : x - 62; return Math.max( 0, 0.55 * far ); } } ) },
	triumph: { list: 'whitestone', plan: () => triumphalArch( { wide: 25.9, deep: 7.4, high: 21, order: corinthian, d: 0.86, pedestal: 3.6, columns: [ - 11.4, - 5, 5, 11.4 ], far: 1.25, passages: [ { at: 0, wide: 6.5, high: 11.5 }, { at: - 8.2, wide: 3.4, high: 7.4 }, { at: 8.2, wide: 3.4, high: 7.4 } ], attic: 5.6 } ) },
	vaultedhall: { list: 'concrete', plan: () => vaultedHall() },
	/** the three bays of it that still stand */
	hallbays: { list: 'concrete', plan: () => vaultedHall( { over: false } ) },
	courthouse: { list: 'painted', plan: () => courtHouse( { wide: 19, front: 5.6, hall: { deep: 13, pool: [ 3.6, 3 ] }, garden: { deep: 24, walk: 2.6, columns: [ 5, 8 ], order: doric, d: 0.42 }, wing: 4.6, high: 5, slope: 0.36, shops: true } ) },
	flats: { list: 'ostia', plan: () => flats( { wide: 23.3, deep: 39.6, storeys: [ 5.4, 3.5, 3.4, 3.2 ], bays: 6, sides: 10, court: [ 7.4, 12 ], balcony: { out: 0.95, from: 2 / 6, side: 0.4 }, pitch: 20 } ) },
	gate: { list: 'gate', plan: () => townGate( { tower: { wide: 10.3, out: 5, straight: 16.4 }, between: 15.4, court: 11, storeys: [ 8, 7.1, 7.1, 7.1 ], order: tuscan, bay: 2.75, ways: { wide: 4.4, high: 7, apart: 7 }, opens: { wide: 1.5, high: 3.75, foot: 1.3 }, thick: 1.5, wall: { long: 26, high: 7.2, thick: 3 } } ) },
	street: { list: 'ostia', plan: () => townStreet( { long: 46, road: 3.6, walks: [ 1.9, 2.6 ], kerb: 0.33, crossings: [ 9, 27 ], left: [ { wide: 14, deep: 9, storeys: [ 4.3, 3.2 ], bays: 4, sides: 2, pitch: 20, of: 'painted', thick: 0.45 }, { wide: 17, deep: 10, storeys: [ 4.6, 3.3, 3.1 ], bays: 5, sides: 2, balcony: { out: 0.85, from: 0.2 }, pitch: 20, thick: 0.6 }, { wide: 15, deep: 9, storeys: [ 4.2, 3.1 ], bays: 4, sides: 2, pitch: 20, of: 'brick', thick: 0.45 } ], right: [ { wide: 16, deep: 9, storeys: [ 4.5, 3.2 ], bays: 5, sides: 2, pitch: 20, of: 'brick', thick: 0.45 }, { wide: 13, deep: 9, storeys: [ 4.3, 3.1 ], bays: 4, sides: 2, pitch: 20, of: 'painted', thick: 0.45 }, { wide: 17, deep: 9, storeys: [ 4.5, 3.3, 3 ], bays: 5, sides: 2, pitch: 20, thick: 0.6 } ], portico: { order: tuscan, d: 0.4, bay: 3 } } ) },
};

/** The lists with the materials they name. */
export const ROME_WORKS = { materials: { ...EUROPE_WORKS.materials, ...ROME_ROOFS.materials, ...ROME_WALLS.materials }, lists: ROME_LISTS };

/** One of them as it was built, or by its years ( `decay` ); `near`: only what of it stands there, for a picture from close by; `kit`: what it is laid under in place of its own list. */
function whole( build: Build, { lists }: typeof ROME_WORKS, seed: number, name: string, coarse: number, { age = 0.4, near, decay, kit }: { age?: number; near?: ( at: Vec ) => boolean; decay?: Decay; kit?: Partial<EuropeKit> } = {} ): void {

	const { list, plan } = ROME_WHOLES[ name ];
	housed( build, { age, damp: 0.08, coarse }, seed, plan(), { ...lists[ list ], ...kit }, decay );
	if ( near ) build.lines.splice( 0, build.lines.length, ...build.lines.filter( ( { at } ) => near( at as unknown as Vec ) ) );

}
const CORNER = ( [ x, , z ]: Vec ): boolean => x > - 4 && z > 12;
export const ROME_WHOLE_SAMPLES: Readonly<Record<string, Sample<typeof ROME_WORKS>>> = {
	// ---- a corner of one temple as it was built, after some centuries, and as it is found
	romecorner: ( build, numbers, seed ) => whole( build, numbers, seed, 'olddoric', 4.5, { near: CORNER } ),
	romecornerworn: ( build, numbers, seed ) => whole( build, numbers, seed, 'olddoric', 4.5, { age: 0.7, near: CORNER, decay: { worn: 0.75, fallen: 0.28 } } ),
	romecornerruin: ( build, numbers, seed ) => whole( build, numbers, seed, 'olddoric', 4.5, { age: 0.8, near: CORNER, decay: { worn: 0.9, fallen: 0.7 } } ),
	// the porch on its high base
	romepodium: ( build, numbers, seed ) => whole( build, numbers, seed, 'podium', 4, { near: ( [ , , z ] ) => z > 2 } ),
	romestreet: ( build, numbers, seed ) => whole( build, numbers, seed, 'street', 6.6, { near: ( [ x, , z ] ) => ( z > - 28 && x > - 5.2 && x < 5.9 ) || ( z > - 8 && Math.abs( x ) < 7.5 ) } ),
	romearcades: ( build, numbers, seed ) => whole( build, numbers, seed, 'arenafront', 6, { near: ( [ x, y, z ] ) => Math.abs( x ) < 14 && z > 60 && y < 22.3 } ),
	romearch: ( build, numbers, seed ) => whole( build, numbers, seed, 'triumph', 6.5 ),
	// the great round hall from within: what one does not see from there is left out
	romedome: ( build, numbers, seed ) => whole( build, numbers, seed, 'rotunda', 6, { near: ( [ x, , z ] ) => Math.hypot( x, z ) < 24.5, kit: { walls: { ...numbers.lists.rotunda.walls, drum: null, 'dome step': null } } } ),
	// a pair of doors of bronze in a wall of marble
	romedoor: ( build, { lists }, seed ) => housed( build, { age: 0.4, damp: 0.06, coarse: 2.4 }, seed, carried( { on: box( 4.2, 1.1 ), of: [ 'wall', null, null, null ], thick: 1.1, storeys: [ { high: 4.9, opens: [ [ { as: 'bronze door', at: 2.1, wide: 2.1, high: 3.9, ring: 0.45, rests: 0.35 } ] ] } ] } ), lists.marble ),
};
