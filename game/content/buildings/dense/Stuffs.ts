// The palette of the crowded city: what shines by itself, the plastics and paints of cheap things, leaves, card and
// cloth. Everything else its houses are of is the palette of the modern city.
import type { Colour } from '../../../../packages/render/making.ts';
import type { Look } from '../Drawn.ts';
import { plainSkin } from '../Making.ts';
import { plastic } from '../city/Glass.ts';
import { COLOURS, paint } from '../city/Looks.ts';

const lit = ( surface: string, c: Colour ): Look => ( { surface, skin: plainSkin( [ c ], { differ: 0, drift: [ 1, 0.03 ], mottle: [], grime: { colour: [ 0.2, 0.15, 0.1 ], most: 0.1, from: 0.3 }, roughness: [ 0.3, 0 ] } ) } );
export const boxLight = ( c: Colour ) => lit( 'lightBox', c ), tubeLight = ( c: Colour ) => lit( 'tubeLight', c ), lampLight = ( c: Colour ) => lit( 'lampLight', c );
const near = ( c: Colour, k = 0.06 ): Colour[] => [ c, c.map( ( v ) => v * ( 1 - k ) ) as unknown as Colour, c.map( ( v ) => v * ( 1 + k ) ) as unknown as Colour ];
const matt = ( surface: string, c: Colour, k = 0.08, rough = 0.88 ): Look => ( { surface, skin: plainSkin( near( c, k ), { roughness: [ rough, 0.12 ] } ) } );
export const CARD = matt( 'cardboard', [ 0.36, 0.235, 0.13 ] ), CARD_OLD = matt( 'cardboard', [ 0.3, 0.21, 0.13 ] ), FOAM = matt( 'cardboard', [ 0.72, 0.72, 0.7 ], 0.03 ), EARTH = matt( 'cardboard', [ 0.05, 0.035, 0.024 ], 0.3 ), FIRED = matt( 'cardboard', [ 0.36, 0.15, 0.08 ], 0.12 ), BAMBOO = matt( 'cardboard', [ 0.5, 0.35, 0.17 ], 0.14, 0.6 ), PLANK = matt( 'cardboard', [ 0.34, 0.215, 0.12 ], 0.14, 0.7 );
export const PLASTICS = { red: plastic( near( [ 0.52, 0.03, 0.02 ] ), 0.36 ), blue: plastic( near( [ 0.03, 0.12, 0.4 ] ), 0.36 ), green: plastic( near( [ 0.03, 0.24, 0.13 ] ), 0.4 ), white: plastic( near( [ 0.7, 0.7, 0.67 ], 0.02 ), 0.38 ), yellow: plastic( near( [ 0.7, 0.42, 0.03 ] ), 0.4 ), grey: plastic( near( [ 0.24, 0.25, 0.26 ] ), 0.45 ), black: plastic( near( [ 0.022, 0.022, 0.024 ] ), 0.45 ), sky: plastic( near( [ 0.16, 0.36, 0.5 ] ), 0.4 ), pink: plastic( near( [ 0.6, 0.2, 0.24 ] ), 0.4 ) } as const;
export const tarpaulin = ( c: Colour ): Look => ( { surface: 'tarpaulin', skin: plainSkin( near( c, 0.05 ), { drift: [ 0.4, 0.1 ], grime: { colour: [ 0.2, 0.18, 0.13 ], most: 0.45, from: 0.15 }, roughness: [ 0.62, 0.2 ] } ) } );
export const cloth = ( c: Colour ): Look => ( { surface: 'canvas', skin: plainSkin( near( c, 0.04 ), { roughness: [ 0.9, 0.08 ] } ) } );
export const leaf = ( c: Colour ): Look => ( { surface: 'plasticLeaf', skin: plainSkin( near( c, 0.16 ), { differ: 0.12, drift: [ 0.1, 0.1 ], roughness: [ 0.45, 0.2 ] } ) } );
/** Sheets of iron that somebody had: bare, and in the paints they are sold in. */
export const IRONS = { bare: paint( [ 0.3, 0.31, 0.31 ], 0.22, 0.5 ), rust: paint( [ 0.28, 0.13, 0.07 ], 0.42, 0.7 ), blue: paint( [ 0.09, 0.2, 0.32 ], 0.12, 0.5 ), green: paint( [ 0.1, 0.24, 0.17 ], 0.14, 0.5 ), cream: paint( [ 0.5, 0.46, 0.36 ], 0.1, 0.5 ) } as const;
/** Paint that a works lays on, whole; and the yellow of what moves. */
export const FACTORY = { white: paint( [ 0.66, 0.67, 0.67 ], 0, 0.34 ), graphite: paint( [ 0.05, 0.053, 0.058 ], 0, 0.4 ), yellow: paint( [ 0.72, 0.36, 0.02 ], 0.02, 0.4 ), steel: paint( [ 0.22, 0.235, 0.24 ], 0.04, 0.46 ), green: paint( COLOURS.green, 0.06, 0.42 ) } as const;
