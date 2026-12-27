// The palette of white and flowing buildings: metal under a works' white coat, concrete with fibres of glass in it,
// concrete painted white, glazed tiles set in lids, sawn marble, foil blown up to cushions, and strips that shine.
// Everything else they are of is the palette of the modern city.
import type { Colour, ThinSheet } from '../../../../packages/render/making.ts';
import type { Look } from '../Drawn.ts';
import { plainSkin } from '../Making.ts';
import { sheeted } from '../city/Glass.ts';
import { dyed } from '../city/Looks.ts';

const near = ( c: Colour, k: number ): Colour[] => [ c, c.map( ( v ) => v * ( 1 - k ) ) as unknown as Colour, c.map( ( v ) => v * ( 1 + k ) ) as unknown as Colour ];
/** Coated metal of a colour, and as matt as it was ordered. */
export const coated = ( c: Colour, rough = 0.34 ): Look => ( { surface: 'coilCoat', skin: plainSkin( near( c, 0.012 ), { differ: 0.01, drift: [ 1.6, 0.02 ], mottle: [], grime: { colour: [ 0.3, 0.27, 0.22 ], most: 0.12, from: 0.3 }, roughness: [ rough, 0.05 ] } ) } );
export const WHITE_METAL = coated( [ 0.76, 0.765, 0.76 ] ), WARM_WHITE = coated( [ 0.76, 0.745, 0.71 ] ), GREY_METAL = coated( [ 0.3, 0.31, 0.32 ] ), DARK_METAL = coated( [ 0.05, 0.053, 0.058 ], 0.4 );
/** Concrete with glass fibres: never one white, a little cloudy as the mould let it dry. */
export const fibred = ( c: Colour ): Look => ( { surface: 'fibreConcrete', skin: plainSkin( near( c, 0.03 ), { differ: 0.03, drift: [ 0.7, 0.05 ], mottle: [ [ 0.12, 0.035 ], [ 0.01, 0.02 ] ], grime: { colour: [ 0.32, 0.29, 0.235 ], most: 0.3, from: 0.2 }, roughness: [ 0.74, 0.14 ] } ) } );
export const FIBRE_WHITE = fibred( [ 0.71, 0.695, 0.655 ] ), FIBRE_GREY = fibred( [ 0.42, 0.415, 0.395 ] ), FIBRE_SAND = fibred( [ 0.55, 0.47, 0.35 ] ), FIBRE_ROSE = fibred( [ 0.44, 0.325, 0.255 ] );
/** Masonry paint on concrete that was poured against boards or steel, a few coats over one another. */
export const PAINTED: Look = { surface: 'render', skin: plainSkin( near( [ 0.71, 0.7, 0.665 ], 0.02 ), { differ: 0.03, drift: [ 0.9, 0.05 ], mottle: [ [ 0.2, 0.04 ], [ 0.02, 0.02 ] ], grime: { colour: [ 0.3, 0.27, 0.215 ], most: 0.35, from: 0.2 }, roughness: [ 0.66, 0.16 ] } ) };
/** Concrete left as it was poured, pale: rubbed smooth by hand, and with the marks of the form. */
export const POURED = dyed( { surface: 'concrete', skin: plainSkin( near( [ 0.5, 0.49, 0.46 ], 0.05 ), { drift: [ 0.8, 0.12 ], mottle: [ [ 0.3, 0.1 ], [ 0.06, 0.05 ], [ 0.012, 0.03 ] ], roughness: [ 0.82, 0.2 ] } ) }, [ 0.53, 0.515, 0.48 ] );
/** A glaze as bright as a cup, and the matt one beside it. */
export const TILE_GLOSS: Look = { surface: 'coilCoat', skin: plainSkin( near( [ 0.74, 0.725, 0.67 ], 0.03 ), { differ: 0.02, drift: [ 0.6, 0.03 ], mottle: [ [ 0.12, 0.025 ] ], grime: { colour: [ 0.35, 0.3, 0.23 ], most: 0.12, from: 0.3 }, roughness: [ 0.2, 0.08 ] } ) }, TILE_MATT: Look = { surface: 'fibreConcrete', skin: plainSkin( near( [ 0.66, 0.6, 0.49 ], 0.03 ), { drift: [ 0.6, 0.04 ], roughness: [ 0.6, 0.1 ] } ) };
/** White marble sawn thin and left matt: grey clouds and thin veins. */
export const WHITE_MARBLE: Look = { surface: 'fibreConcrete', skin: { ...plainSkin( near( [ 0.72, 0.71, 0.685 ], 0.035 ), { differ: 0.05, drift: [ 0.45, 0.09 ], mottle: [ [ 0.16, 0.05 ], [ 0.03, 0.03 ] ], roughness: [ 0.5, 0.14 ] } ), coats: [ { colour: [ [ 0.5, 0.5, 0.49 ], [ 0.42, 0.42, 0.415 ] ], share: 0.18, cover: 0.35, length: 0.14, roughness: 0.52 } ] } };
export const FOIL: Look = { surface: 'foil', skin: plainSkin( near( [ 0.72, 0.735, 0.74 ], 0.01 ), { differ: 0.01, drift: [ 1, 0.02 ], mottle: [], grime: { colour: [ 0.35, 0.33, 0.28 ], most: 0.1, from: 0.3 }, roughness: [ 0.22, 0.1 ] } ) };
const lit = ( surface: string, c: Colour ): Look => ( { surface, skin: plainSkin( [ c ], { differ: 0, drift: [ 1, 0.02 ], mottle: [], grime: { colour: [ 0.2, 0.15, 0.1 ], most: 0.05, from: 0.3 }, roughness: [ 0.3, 0 ] } ) } );
export const stripOf = ( c: Colour ) => lit( 'stripLight', c ), sheetOf = ( c: Colour ) => lit( 'sheetLight', c ), foilOf = ( c: Colour ) => lit( 'foilLight', c );
/** a skin that goes over a whole surface: how the wind of a trowel left it */
export const TROWELLED: Partial<ThinSheet> = { waves: [ { long: 2.2, wide: 1.8, high: 0.003 }, { long: 0.5, wide: 0.4, high: 0.0006 } ] };
export { sheeted };
