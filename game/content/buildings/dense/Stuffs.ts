// The palette of the crowded city: what shines by itself, the plastics and paints of cheap things, leaves, card and
// cloth. Everything else its houses are of is the palette of the modern city.
import type { Colour, PartMaterial } from '../../../../packages/render/building.ts';
import { COMMON } from '../Common.ts';
import type { Look } from '../Drawn.ts';
import { METAL, type Mineral, plainSkin } from '../Making.ts';
import { plastic } from '../city/Glass.ts';
import { CITY_SURFACES, COLOURS, paint } from '../city/Looks.ts';

const enamel = METAL.enamel as Mineral, soft = CITY_SURFACES.plastic as Mineral, canvas = CITY_SURFACES.canvas as Mineral, clay = COMMON.materials.clay as Mineral;
/** What shines: how bright, against white paper out in the shade as 1. Its colour stands in its mesh. */
const shining = ( glows: number ): PartMaterial => ( { ...soft, shine: 0.5, finish: { shine: 0.5, grain: 0 }, glows } );
export const DENSE_MATERIALS: Readonly<Record<string, PartMaterial>> = {
	/** a sheet of plastic with lamps behind it; a tube full of gas; a sheet that shines all over; a bare lamp */
	lightbox: shining( 3 ), tubelight: shining( 14 ), screenlight: shining( 3.4 ), lamplight: shining( 26 ),
	leafage: { ...soft, shine: 0.35, finish: { shine: 0.45, grain: 0.3 }, through: { colour: [ 0.7, 1, 0.25 ], share: 0.3 } },
	tarpaulin: { ...canvas, shine: 0.3 },
	card: { ...clay, shine: 0.12 },
	/** water that stands on a road, and on it a film of oil and dust */
	water: { ...enamel, shine: 0.5, finish: { shine: 0.5, grain: 0 } },
};

const lit = ( surface: string, c: Colour ): Look => ( { surface, skin: plainSkin( [ c ], { differ: 0, drift: [ 1, 0.03 ], mottle: [], grime: { colour: [ 0.2, 0.15, 0.1 ], most: 0.1, from: 0.3 }, roughness: [ 0.3, 0 ] } ) } );
export const boxLight = ( c: Colour ) => lit( 'lightbox', c ), tubeLight = ( c: Colour ) => lit( 'tubelight', c ), lampLight = ( c: Colour ) => lit( 'lamplight', c );
const near = ( c: Colour, k = 0.06 ): Colour[] => [ c, c.map( ( v ) => v * ( 1 - k ) ) as unknown as Colour, c.map( ( v ) => v * ( 1 + k ) ) as unknown as Colour ];
const matt = ( surface: string, c: Colour, k = 0.08, rough = 0.88 ): Look => ( { surface, skin: plainSkin( near( c, k ), { roughness: [ rough, 0.12 ] } ) } );
export const CARD = matt( 'card', [ 0.36, 0.235, 0.13 ] ), CARD_OLD = matt( 'card', [ 0.3, 0.21, 0.13 ] ), FOAM = matt( 'card', [ 0.72, 0.72, 0.7 ], 0.03 ), EARTH = matt( 'card', [ 0.05, 0.035, 0.024 ], 0.3 ), FIRED = matt( 'card', [ 0.36, 0.15, 0.08 ], 0.12 ), BAMBOO = matt( 'card', [ 0.5, 0.35, 0.17 ], 0.14, 0.6 ), PLANK = matt( 'card', [ 0.34, 0.215, 0.12 ], 0.14, 0.7 );
export const PLASTICS = { red: plastic( near( [ 0.52, 0.03, 0.02 ] ), 0.36 ), blue: plastic( near( [ 0.03, 0.12, 0.4 ] ), 0.36 ), green: plastic( near( [ 0.03, 0.24, 0.13 ] ), 0.4 ), white: plastic( near( [ 0.7, 0.7, 0.67 ], 0.02 ), 0.38 ), yellow: plastic( near( [ 0.7, 0.42, 0.03 ] ), 0.4 ), grey: plastic( near( [ 0.24, 0.25, 0.26 ] ), 0.45 ), black: plastic( near( [ 0.022, 0.022, 0.024 ] ), 0.45 ), sky: plastic( near( [ 0.16, 0.36, 0.5 ] ), 0.4 ), pink: plastic( near( [ 0.6, 0.2, 0.24 ] ), 0.4 ) } as const;
export const tarpaulin = ( c: Colour ): Look => ( { surface: 'tarpaulin', skin: plainSkin( near( c, 0.05 ), { drift: [ 0.4, 0.1 ], grime: { colour: [ 0.2, 0.18, 0.13 ], most: 0.45, from: 0.15 }, roughness: [ 0.62, 0.2 ] } ) } );
export const cloth = ( c: Colour ): Look => ( { surface: 'canvas', skin: plainSkin( near( c, 0.04 ), { roughness: [ 0.9, 0.08 ] } ) } );
export const leaf = ( c: Colour ): Look => ( { surface: 'leafage', skin: plainSkin( near( c, 0.16 ), { differ: 0.12, drift: [ 0.1, 0.1 ], roughness: [ 0.45, 0.2 ] } ) } );
/** Sheets of iron that somebody had: bare, and in the paints they are sold in. */
export const IRONS = { bare: paint( [ 0.3, 0.31, 0.31 ], 0.22, 0.5 ), rust: paint( [ 0.28, 0.13, 0.07 ], 0.42, 0.7 ), blue: paint( [ 0.09, 0.2, 0.32 ], 0.12, 0.5 ), green: paint( [ 0.1, 0.24, 0.17 ], 0.14, 0.5 ), cream: paint( [ 0.5, 0.46, 0.36 ], 0.1, 0.5 ) } as const;
/** Paint that a works lays on, whole; and the yellow of what moves. */
export const FACTORY = { white: paint( [ 0.66, 0.67, 0.67 ], 0, 0.34 ), graphite: paint( [ 0.05, 0.053, 0.058 ], 0, 0.4 ), yellow: paint( [ 0.72, 0.36, 0.02 ], 0.02, 0.4 ), steel: paint( [ 0.22, 0.235, 0.24 ], 0.04, 0.46 ), green: paint( COLOURS.green, 0.06, 0.42 ) } as const;
