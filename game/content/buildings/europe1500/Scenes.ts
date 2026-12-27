// What one stands before: a corner of one of the buildings of Wholes.ts, or the parts that only this age has, side
// by side on a wall or on the ground. For looking at them with their materials; nothing new is planned here.
import { SPANS, type Skeleton, bones, box, carried, drum, ironLadder, mainOn, moved, pieces, ringWalk, spanned, skeletonsTogether as together } from '../../../../packages/render/building.ts';
import type { Sample } from '../Laying.ts';
import { shoppingArcade, trainShed } from './Halls.ts';
import { SHOWN } from './Lists.ts';
import { merchantPalace, townRow } from './Palaces.ts';
import { bayTerrace, canalRow } from './Streets.ts';
import { EUROPE1500_WHOLES, type EUROPE1500_WORKS, type Seen, asSample } from './Wholes.ts';

type Laid = Sample<typeof EUROPE1500_WORKS>;
const { porchvilla, scrollchurch, towerchurch, countryhouse, boulevard, palmhouse, gasworks: gasyard } = EUROPE1500_WHOLES;

/** A strip of plastered wall with openings side by side, each a name of its own. */
const windowWall = ( names: readonly string[], apart: number, wide: number, rows: readonly number[] ): Skeleton => { const n = names.length / rows.length, W = n * apart; return carried( { on: box( W, 1.2, [ 0, - 0.6 ] ), of: 'table', thick: 0.42, storeys: rows.map( ( high, r ) => ( { high, bands: r ? [ { of: 'string', at: - 0.05, size: 1.1 } ] : [], opens: [ names.slice( r * n, ( r + 1 ) * n ).map( ( as, k ) => ( { as, at: ( k + 0.5 ) * apart, wide, high: 1.95 * wide, foot: 0.95, ring: 0, rests: 0.12 } ) ) ] } ) ) } ); };
/** Railings hung on a wall one over another, each on a slab of its own. */
const railWall = ( rows: ReadonlyArray<readonly string[]>, long: number, high: number ): Skeleton => {

	const n = rows[ 0 ].length, W = n * ( long + 0.45 ) + 0.3;
	return together( carried( { on: box( W, 1, [ 0, - 0.5 ] ), of: 'table', thick: 0.42, storeys: [ { high: rows.length * high + 0.25 } ] } ), ...rows.flatMap( ( row, r ) => row.map( ( of, k ) => { const x = ( k - ( n - 1 ) / 2 ) * ( long + 0.45 ), y = 0.3 + r * high; return bones( { rails: [ { as: 'rail', of, line: [ [ x - long / 2, y, 0.34 ], [ x + long / 2, y, 0.34 ] ], high: 0.95 } ], floors: [ { as: 'floor', of: 'balcony', corners: box( long + 0.2, 0.5, [ x, 0.24 ] ), holes: [], top: y, thick: 0.13, way: [ 1, 0, 0 ] } ] } ); } ) ) );

};
/** Riveted iron: a lattice girder on two columns with brackets, a tank on a stand, a boiler, a pipe with its flanges. */
function ironYard(): Skeleton {

	const all: Skeleton[] = [], h = 3.6, long = 7;
	for ( const e of [ - 1, 1 ] ) all.push( bones( { posts: [ { of: 'tier 2 column', foot: [ e * long / 2 - 1.5, 0, - 1.6 ], head: [ e * long / 2 - 1.5, h, - 1.6 ], radius: 0.2, corner: false, way: [ 1, 0, 0 ] } ] } ) );
	all.push( bones( { bars: spanned( { ...SPANS.latticed, upper: { as: 'level', foot: 0.8 / long }, panels: 12, chord: [ 0.014, 0.022 ], brace: [ 0.008, 0.003 ] }, [ - long / 2 - 1.5, h + 0.12, - 1.6 ], [ long / 2 - 1.5, h + 0.12, - 1.6 ], { of: 'girder' } ) } ) );
	all.push( drum( { at: [ 4.6, 0.55, - 0.8 ], radius: 1.35, long: 3.1, foot: 'flat', head: [ 'dished', 0.3 ], course: 1.05, plate: 1.5, of: 'tar tank' } ), bones( { floors: [ { as: 'floor', of: 'footing', corners: box( 3, 3, [ 4.6, - 0.8 ] ), holes: [], top: 0.55, thick: 0.55, way: [ 1, 0, 0 ] } ] } ) );
	all.push( moved( drum( { at: [ 0, 0, 0 ], radius: 0.72, long: 4.2, foot: [ 'dished', 0.2 ], head: [ 'dished', 0.2 ], course: 1, plate: 1.6, of: 'cooler', axis: [ 1, 0, 0 ] } ), [ - 4.4, 0.95, 0.3 ] ) );
	all.push( mainOn( [ [ - 5.4, 0.42, 1.9 ], [ 1.6, 0.42, 1.9 ], [ 1.6, 1.9, 1.9 ], [ 1.6, 1.9, - 0.8 ], [ 3.3, 1.9, - 0.8 ] ], { radius: 0.22, bend: 0.5, every: 1.8, of: 'main', stands: { every: 2.4, size: [ 0.14, 0.14 ] } } ) );
	all.push( ringWalk( [ 4.6, - 0.8 ], 3.35, 1.37, { wide: 0.65, n: 10, open: 9 } ), ironLadder( [ 4.6 - 1.99 * Math.sin( Math.PI / 10 ), 0, - 0.8 + 1.99 * Math.cos( Math.PI / 10 ) ], [ - Math.sin( Math.PI / 10 ), 0, Math.cos( Math.PI / 10 ) ], 4.2, { off: 0.06, every: 40 } ) );
	return together( ...all );

}

export const EUROPE1500_SCENES: Readonly<Record<string, Seen>> = {
	// ---- stone and stucco
	palacecorner: { list: 'florentine', plan: () => merchantPalace( { front: 15.6, side: 15.6, bays: [ 4, 4 ], storeys: [ 8.8, 7.3, 6.3 ], cornice: 2.3 } ), coarse: 5, near: ( [ x, , z ] ) => x > - 6 && z > - 3 },
	porches: { ...porchvilla, coarse: 4 },
	churchfront: { ...scrollchurch, coarse: 8, near: ( [ , , z ] ) => z > 28 },
	twintowers: { ...towerchurch, coarse: 6 },
	canalgables: { list: 'canal', plan: () => canalRow( [ { wide: 6.6, storeys: [ 3.9, 3.4, 3 ], gable: 'steps', of: 'house a' }, { wide: 5.9, storeys: [ 4.2, 3.5, 3.1 ], gable: 'neck', of: 'house b' }, { wide: 6.3, storeys: [ 4, 3.4, 3 ], gable: 'bell', of: 'house c' } ] ), coarse: 3, near: ( [ , , z ] ) => z > - 3.5 },
	windowtable: { list: 'villa', plan: () => windowWall( [ 'table eared', 'table level', 'table gabled', 'table bowed', 'table templed', 'table broken', 'table blocked', 'table keyed' ], 2.55, 1.05, [ 4.05, 4 ] ), coarse: 2, age: 0.25, more: SHOWN },
	carvings: { list: 'villa', plan: () => together( carried( { on: box( 7.6, 1.2, [ 0, - 0.6 ] ), of: 'table', thick: 0.42, storeys: [ { high: 5.4 } ] } ), pieces( 'shield', [ [ [ - 2.45, 3.4, 0.05 ], [ 0, 0, 1 ] ] ] ), pieces( 'garland', [ [ [ - 0.2, 4.6, 0.02 ], [ 0, 0, 1 ] ], [ [ 1.4, 4.6, 0.02 ], [ 0, 0, 1 ] ] ] ), pieces( 'shell head', [ [ [ 0.6, 2.55, 0.02 ], [ 0, 0, 1 ] ] ], 1.7 ), pieces( 'long balcony bracket', [ [ [ - 0.75, 3.1, 0 ], [ 0, 0, 1 ] ], [ [ 1.95, 3.1, 0 ], [ 0, 0, 1 ] ] ], 1.2 ), pieces( 'corner scroll', [ [ [ 2.7, 0, 0.6 ], [ 0, 0, 1 ] ] ], 0.85 ), pieces( 'figure', [ [ [ 0.6, 0, 0.75 ], [ 0, 0, 1 ] ] ] ), pieces( 'roof urn', [ [ [ - 1.05, 0, 0.8 ], [ 0, 0, 1 ] ] ] ), pieces( 'chimney pot', [ [ [ - 2.2, 0, 0.8 ], [ 0, 0, 1 ] ], [ [ - 2.75, 0, 0.7 ], [ 0, 0, 1 ] ] ], 1.2 ) ), coarse: 2 },
	lucarnes: { ...countryhouse, coarse: 4, near: ( [ x, y, z ] ) => x > 18 && y > 7.6 && z > - 4 },
	blockeddoor: { list: 'georgian', plan: () => townRow( { n: 2, wide: 7.2, deep: 12, storeys: [ 3.6, 4, 3, 2.2 ], doors: 'blocks' } ), coarse: 2, near: ( [ x, y, z ] ) => x > - 0.2 && x < 7.6 && y < 7.8 && z > 5 },
	// ---- steam, iron and glass
	stationinside: { list: 'station', plan: () => trainShed( { wide: 73.2, bay: 8.92, bays: 5, platforms: [ [ - 36.6, - 27 ], [ - 19.6, - 10.4 ], [ - 3, 4.6 ], [ 12, 20.6 ], [ 28, 36.6 ] ] } ), coarse: 4 },
	arcadeinside: { list: 'arcade', plan: () => shoppingArcade( { wide: 8, bay: 3.6, bays: 9, storeys: [ 5.6, 4.8, 3.8 ] } ), coarse: 4 },
	boulevardcorner: { ...boulevard, coarse: 6, near: ( [ x, y, z ] ) => ( z > 3 || x > 6 ) && ( y > 0 ) },
	gasholder: { ...gasyard, plan: () => { const yard = gasyard.plan(); return { ...together( yard, pieces( 'gas lamp', [ [ [ - 15.5, 0, 38 ], [ 0, 0, 1 ] ], [ [ 2, 0, 27 ], [ 0, 0, 1 ] ] ] ) ), leads: yard.leads }; }, coarse: 4, near: ( [ x, , z ] ) => x > - 30 && z > - 20 },
	palms: { ...palmhouse, coarse: 4 },
	ironyard: { list: 'gasworks', plan: ironYard, coarse: 2.5, age: 0.5 },
	publichouse: { list: 'victorian', plan: () => bayTerrace( { n: 1, wide: 5.2, deep: 9, storeys: [ 3.3, 3.2 ] } ), coarse: 4.8, near: ( [ , , z ] ) => z > - 0.6 },
	railings: { list: 'boulevard', plan: () => railWall( [ [ 'stone', 'spears' ], [ 'bars', 'loops' ], [ 'scrolls', 'scrolls' ] ], 2.1, 1.42 ), coarse: 1.5, more: SHOWN },
	lampsandclock: { list: 'victorian', plan: () => together( carried( { on: box( 4.2, 1, [ 0, - 0.5 ] ), of: 'brick', thick: 0.34, storeys: [ { high: 4.6 } ] } ), pieces( 'clock', [ [ [ 0.35, 3.1, 0.07 ], [ 0, 0, 1 ] ] ] ), pieces( 'wall lamp', [ [ [ - 1.35, 3, 0 ], [ 0, 0, 1 ] ] ] ), pieces( 'gas lamp', [ [ [ 1.75, 0, 1.1 ], [ 0, 0, 1 ] ] ] ) ), coarse: 1.5 },
};

const scene = ( name: string, ...by: Parameters<Laid> ): void => asSample( EUROPE1500_SCENES[ name ] )( ...by );
// ( each is written out: the tool that grows samples looks for the file that lays one by its name )
export const EUROPE1500_SCENE_SAMPLES: Readonly<Record<string, Laid>> = {
	eu15palacecorner: ( build, works, seed ) => scene( 'palacecorner', build, works, seed ),
	eu15porches: ( build, works, seed ) => scene( 'porches', build, works, seed ),
	eu15churchfront: ( build, works, seed ) => scene( 'churchfront', build, works, seed ),
	eu15twintowers: ( build, works, seed ) => scene( 'twintowers', build, works, seed ),
	eu15canalgables: ( build, works, seed ) => scene( 'canalgables', build, works, seed ),
	eu15windowtable: ( build, works, seed ) => scene( 'windowtable', build, works, seed ),
	eu15carvings: ( build, works, seed ) => scene( 'carvings', build, works, seed ),
	eu15lucarnes: ( build, works, seed ) => scene( 'lucarnes', build, works, seed ),
	eu15blockeddoor: ( build, works, seed ) => scene( 'blockeddoor', build, works, seed ),
	eu15stationinside: ( build, works, seed ) => scene( 'stationinside', build, works, seed ),
	eu15arcadeinside: ( build, works, seed ) => scene( 'arcadeinside', build, works, seed ),
	eu15boulevardcorner: ( build, works, seed ) => scene( 'boulevardcorner', build, works, seed ),
	eu15gasholder: ( build, works, seed ) => scene( 'gasholder', build, works, seed ),
	eu15palms: ( build, works, seed ) => scene( 'palms', build, works, seed ),
	eu15ironyard: ( build, works, seed ) => scene( 'ironyard', build, works, seed ),
	eu15publichouse: ( build, works, seed ) => scene( 'publichouse', build, works, seed ),
	eu15railings: ( build, works, seed ) => scene( 'railings', build, works, seed ),
	eu15lampsandclock: ( build, works, seed ) => scene( 'lampsandclock', build, works, seed ),
};
