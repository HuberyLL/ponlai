// What holds plants is of: earth, felt that is always wet, fibre concrete, clay from a pottery, sheet steel that is
// meant to rust, the bark of what was led and tied while it lived, leaves of cells that drink the sun. Their surfaces
// have names of their own, so that the same beds and pots can be put on a building of any age beside its own table.
import type { Colour } from '../../../../packages/render/making.ts';
import type { Look } from '../Drawn.ts';
import type { CoatedTimber } from '../Laying.ts';
import { JOINER, plainSkin } from '../Making.ts';
import { CAST_DARK, CAST_GREY, CAST_WHITE, STONE_GREY, dyed } from '../city/Looks.ts';

const about = ( c: Colour, k: number ): Colour[] => [ 1, 1 - k, 1 + k, 1 - 0.5 * k ].map( ( m ) => c.map( ( v ) => v * m ) as unknown as Colour );
type Coats = Look[ 'skin' ][ 'coats' ];
const looks = ( surface: string, c: Colour, k = 0.12, rough = 0.9, more: Partial<Look[ 'skin' ]> = {} ): Look => ( { surface, skin: plainSkin( about( c, k ), { differ: k, mottle: [ [ 0.06, 0.12 ], [ 0.012, 0.14 ] ], roughness: [ rough, 0.3 ], ...more } ) } );
/** Patches of something that has grown or run over it: the first pale, the second dark. */
const patch = ( a: Colour, b: Colour, share: number, length: number, cover = 0.6 ): Coats[ number ] => ( { colour: [ a, b ], share, cover, length, roughness: 0.92 } );
const ALGAE = patch( [ 0.09, 0.12, 0.045 ], [ 0.05, 0.075, 0.028 ], 0.36, 0.16, 0.55 ), PALE = patch( [ 0.27, 0.255, 0.2 ], [ 0.2, 0.19, 0.145 ], 0.2, 0.4, 0.5 );

/** A board of larch that the rain has turned to silver. */
export const BOARD = ( high: number, thick: number ): CoatedTimber => ( { ...JOINER, wood: 'larch', end: 'larchEnd', size: [ 1, high, thick ], fine: [ 0.016, 0.006 ], edge: [ Math.min( JOINER.edge[ 0 ], high / 9 ), Math.min( JOINER.edge[ 1 ], high / 5 ) ] } );
/** Earth as a gardener leaves it, the chips of bark he strews on it, small burnt balls of clay on a roof, a turf from below. */
export const SOIL = looks( 'soil', [ 0.052, 0.036, 0.024 ], 0.25, 0.96, { mottle: [ [ 0.05, 0.3 ], [ 0.012, 0.35 ] ] } ), CHIP = looks( 'soil', [ 0.15, 0.085, 0.048 ], 0.35, 0.92 ), SOD = looks( 'soil', [ 0.105, 0.072, 0.04 ], 0.22, 0.97, { mottle: [ [ 0.03, 0.3 ], [ 0.008, 0.35 ] ], coats: [ patch( [ 0.1, 0.115, 0.04 ], [ 0.14, 0.12, 0.055 ], 0.42, 0.07, 0.7 ) ] } );
/** What lies under a lawn, seen between its blades. */
export const THATCH = looks( 'soil', [ 0.075, 0.08, 0.03 ], 0.2, 0.96, { mottle: [ [ 0.09, 0.28 ], [ 0.02, 0.32 ] ], coats: [ patch( [ 0.05, 0.075, 0.02 ], [ 0.035, 0.05, 0.016 ], 0.5, 0.5, 0.7 ) ] } );
const inCement = ( l: Look ): Look => ( { ...l, surface: 'concrete' } );
export const FIBRE = { white: inCement( CAST_WHITE ), grey: inCement( CAST_GREY ), dark: inCement( CAST_DARK ), warm: inCement( dyed( CAST_GREY, [ 0.35, 0.3, 0.24 ] ) ) } as const;
export const TERRACOTTA = looks( 'potClay', [ 0.36, 0.15, 0.078 ], 0.14, 0.88, { coats: [ patch( [ 0.48, 0.42, 0.34 ], [ 0.42, 0.33, 0.25 ], 0.3, 0.09, 0.5 ), { ...ALGAE, share: 0.2 } ] } );
/** Steel that rusts once and then no more; sheet with a coat of paint; cables. */
export const WEATHERED = looks( 'steel', [ 0.2, 0.085, 0.04 ], 0.2, 0.86, { mottle: [ [ 0.05, 0.18 ], [ 0.008, 0.2 ] ], coats: [ patch( [ 0.27, 0.12, 0.05 ], [ 0.12, 0.055, 0.032 ], 0.4, 0.2, 0.6 ) ] } );
export const SPRAYED = ( c: Colour ): Look => looks( 'enamel', c, 0.04, 0.42, { mottle: [ [ 0.2, 0.05 ] ] } ), CABLE = looks( 'steel', [ 0.5, 0.49, 0.47 ], 0.05, 0.3 ), HOSE = looks( 'plastic', [ 0.018, 0.018, 0.019 ], 0.05, 0.55 );
/** The great roots of an old fig that has the sun on it: silver, brown where they rub. */
export const SILVER_ROOT = looks( 'livingBark', [ 0.285, 0.235, 0.18 ], 0.14, 0.8, { mottle: [ [ 0.35, 0.16 ], [ 0.05, 0.14 ], [ 0.012, 0.16 ] ], coats: [ { ...PALE, share: 0.3 }, { ...ALGAE, share: 0.2, length: 0.4 } ] } );
/** A fig's roots in the light, grey and smooth; the stems of trees that were led; rods of willow with their bark on. */
export const ROOT = looks( 'livingBark', [ 0.24, 0.195, 0.145 ], 0.16, 0.84, { mottle: [ [ 0.2, 0.2 ], [ 0.04, 0.18 ] ], coats: [ ALGAE, PALE ] } ), MOSSY_ROOT = looks( 'livingBark', [ 0.15, 0.118, 0.08 ], 0.18, 0.9, { mottle: [ [ 0.2, 0.2 ], [ 0.04, 0.18 ] ], coats: [ patch( [ 0.075, 0.1, 0.028 ], [ 0.1, 0.11, 0.045 ], 0.6, 0.3, 0.85 ), PALE ] } ), TRUNK = looks( 'livingBark', [ 0.125, 0.096, 0.066 ], 0.2, 0.86, { mottle: [ [ 0.3, 0.22 ], [ 0.05, 0.2 ] ], coats: [ { ...ALGAE, share: 0.42, length: 0.3 }, { ...PALE, share: 0.18 } ] } ), WITHY = looks( 'livingBark', [ 0.2, 0.125, 0.068 ], 0.3, 0.7, { mottle: [ [ 0.05, 0.16 ] ] } ), STEM = looks( 'livingBark', [ 0.13, 0.092, 0.062 ], 0.2, 0.88 );
export const FELT = looks( 'fleece', [ 0.075, 0.07, 0.06 ], 0.12, 0.9, { mottle: [ [ 0.05, 0.18 ], [ 0.006, 0.25 ] ], coats: [ { ...ALGAE, share: 0.5, length: 0.12, cover: 0.65 } ] } );
/** Earth beside a stream, dark, moss over most of it. */
export const BANK = looks( 'soil', [ 0.062, 0.046, 0.028 ], 0.25, 0.97, { mottle: [ [ 0.05, 0.3 ], [ 0.012, 0.35 ] ], coats: [ patch( [ 0.055, 0.078, 0.022 ], [ 0.085, 0.1, 0.034 ], 0.66, 0.22, 0.8 ) ] } );
/** Clay and chopped straw, smoothed with the hand and limed. */
export const DAUB = looks( 'potClay', [ 0.56, 0.47, 0.34 ], 0.06, 0.92, { mottle: [ [ 0.3, 0.08 ], [ 0.02, 0.07 ] ] } );
export const WATER: Look = { surface: 'water', skin: { beds: [ [ 0.022, 0.03, 0.022 ] ], band: 40, differ: 0, drift: [ 1, 0 ], mottle: [], grime: { colour: [ 0.03, 0.028, 0.024 ], most: 0, from: 1 }, edge: 0, top: 0, coats: [], roughness: [ 0.04, 0 ] } };
/** A blade of a leaf that drinks the sun, and one of its cells. */
export const BLADE = looks( 'sunlitLeaf', [ 0.1, 0.17, 0.055 ], 0.08, 0.4 ), CELL = looks( 'solarCell', [ 0.008, 0.028, 0.034 ], 0.2, 0.2 );
export const GILT = looks( 'steel', [ 0.78, 0.49, 0.14 ], 0.06, 0.3 ), GLAZED = ( c: Colour ): Look => looks( 'enamel', c, 0.14, 0.14 );
export const SHINGLE = looks( 'livingBark', [ 0.21, 0.15, 0.088 ], 0.24, 0.86, { mottle: [ [ 0.05, 0.16 ] ], coats: [ patch( [ 0.235, 0.215, 0.18 ], [ 0.165, 0.15, 0.122 ], 0.6, 0.6, 0.75 ), { ...ALGAE, share: 0.22, length: 0.8 } ] } );
/** Stone that has stood in the damp for hundreds of years: its own greys and browns, moss, pale and black lichen over them. */
export const LICHENED = ( l: Look ): Look => ( { ...l, skin: { ...l.skin, beds: [ [ 0.3, 0.285, 0.24 ], [ 0.25, 0.24, 0.2 ], [ 0.34, 0.32, 0.27 ], [ 0.27, 0.235, 0.18 ] ], coats: [ { colour: [ [ 0.14, 0.165, 0.09 ], [ 0.08, 0.1, 0.05 ] ], share: 0.42, cover: 0.55, length: 0.35, roughness: 0.94 }, { colour: [ [ 0.46, 0.48, 0.42 ], [ 0.38, 0.41, 0.34 ] ], share: 0.24, cover: 0.65, length: 0.09, roughness: 0.92 }, { colour: [ [ 0.09, 0.085, 0.07 ], [ 0.055, 0.05, 0.042 ] ], share: 0.3, cover: 0.6, length: 0.5, roughness: 0.9 } ] } } );
/** What a stream has rolled: dark where it is wet, green above. */
export const BOULDER = dyed( LICHENED( STONE_GREY ), [ 0.15, 0.142, 0.122 ] );
