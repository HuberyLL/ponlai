// What stands in the bands of these ages: which figures follow one another, in which colours, how they are cut.
//
// Along the Nile rows of people who carry things to one who sits, sunk into the stone and, where it is young, painted;
// between the two rivers borders of flowers and beasts of glazed brick; in the forest lords with feathers, snakes and
// signs in blocks, raised, on red. All of it is made up from the same few figures ( render/building/Figures.ts ).
import { type Carved, type Colour, type Figure, type Palette, type PictureRow, figures } from '../../../render/building.ts';
import { type Picture, alone, tablet } from '../Pictures.ts';
import { GLAZED, LAPIS, TURQUOISE, WHITE, YELLOW } from '../desert/Stuffs.ts';
import { LIMESTONE } from './Stones.ts';

const { bird, bull, cobra, dragon, fret, jaguar, lion, man, palmette, plainBand, plant, reed, rosette, serpent, square, star, sun, wings, zigzagBand } = figures;
type Look = Omit<Carved, 'form'>;

// ---- the Nile
const SUNK = { as: 'sunk', deep: 0.022 } as const, bearers: Figure[] = [ man( { arms: 'gives', holds: 'bowl' } ), man( { arms: 'gives', holds: 'flower' } ), man( { arms: 'down', holds: 'staff' } ), man( { arms: 'gives', holds: 'sheaf', dress: 'robe' } ) ], god = man( { arms: 'gives', holds: 'staff', head: 'disc', dress: 'robe' } ), king = man( { arms: 'raised', head: 'tall' } );
export const NILE_COLOURS: Palette = [ [ 0.6, 0.47, 0.31 ], [ 0.33, 0.115, 0.055 ], [ 0.72, 0.66, 0.54 ], [ 0.045, 0.05, 0.06 ], [ 0.56, 0.31, 0.07 ], [ 0.055, 0.2, 0.28 ] ];
/** Round a column one metre thick, a drum about two fifths of that high: a row of people, a row of signs, a border. */
const DRUM = 0.39, SKIRT = Math.PI / 2, drum = ( rows: readonly PictureRow[] ): Picture => ( { size: [ SKIRT, DRUM ], rows, relief: { as: 'sunk', deep: 0.009 }, step: 0.003 } );
const people = drum( [ { high: 1, of: [ god, king, man( { arms: 'gives', holds: 'bowl', head: 'tall' } ) ], size: 0.8, apart: 0.32, foot: 0.05, head: 0.04, signs: 0.12 } ] ), words: Picture = { size: [ SKIRT, DRUM ], signs: 0.105, relief: { as: 'sunk', deep: 0.007 }, step: 0.003 }, snakes = drum( [ { high: 0.3, of: [ square( 'cool', 0.7 ), square( 'warm', 0.7 ) ], size: 0.7 }, { high: 1, of: [ cobra() ], size: 0.86, apart: 0.02, foot: 0.05 }, { high: 0.3, of: [ square( 'cool', 0.7 ), square( 'warm', 0.7 ) ], size: 0.7 } ] ), leaves = drum( [ { high: 1, of: [ plant(), reed() ], size: 0.9, apart: 0.04, foot: 0.04 } ] );
export const COLUMN_PICTURES = { times: 2, of: [ leaves, words, people, people, words, people, snakes, people, words ] };
/** A wall of the temple: the king large, the others in rows behind him; the joints of the blocks run through them. */
export const TEMPLE_WALL: Picture = { size: [ 7.2, 7.8 ], relief: { as: 'sunk', deep: 0.045 }, step: 0.012, joints: [ 0.62, 1.4 ], rows: [ { high: 0.12, of: [ star() ], size: 0.7, apart: 0.3, foot: 0.06 }, { high: 0.62, of: [ man( { arms: 'strikes', holds: 'mace', head: 'tall' } ), man( { arms: 'raised', seated: true, head: 'disc' } ) ], size: 0.84, apart: 0.12, foot: 0.02, signs: 0.075 }, { high: 0.26, of: bearers, size: 0.84, apart: 0.12, foot: 0.05, signs: 0.13 } ] };
export const TEMPLE_ROWS: Picture = { size: [ 4.8, 3.9 ], relief: SUNK, step: 0.008, joints: [ 0.65, 1.2 ], rows: [ { high: 0.5, of: bearers, size: 0.84, apart: 0.14, foot: 0.04, signs: 0.12 }, { high: 0.5, of: [ king, bearers[ 0 ], bird(), bearers[ 1 ], bull() ], size: 0.8, apart: 0.14, foot: 0.04, signs: 0.12 } ] };
/** along a beam: signs between two lines */
export const BEAM_SIGNS: Picture = { size: [ 2.4, 1.3 ], signs: 0.42, relief: { as: 'sunk', deep: 0.018 }, step: 0.006 };
const TALL_BAND: Picture = { size: [ 0.42, 4.2 ], signs: 0.36, relief: { as: 'sunk', deep: 0.012 }, step: 0.004 };
/** down the middle of a needle, drawn on a slab: the needle itself is one stone */
export const NEEDLE_SIGNS = TALL_BAND;
/** a disc with wings over a door */
export const WINGED = ( look: Look ): Carved => tablet( look, { size: [ 5.2, 1.1 ], rows: [ { high: 1, of: [ wings( 4.6 ) ], size: 0.92, apart: 0.02 } ], relief: { as: 'raised', deep: 0.06 }, colours: NILE_COLOURS, step: 0.006 }, 0.12 );

// ---- between the rivers
const first = ( all: readonly Colour[] ): Colour => all[ 0 ], GLAZES: Palette = [ first( LAPIS ), first( YELLOW ), first( WHITE ), [ 0.02, 0.022, 0.03 ], [ 0.62, 0.36, 0.06 ], first( TURQUOISE ) ], glazed: Look = { ...GLAZED, skin: { ...GLAZED.skin, differ: 0.06 }, fine: 0.005 };
const RELIEF = { as: 'raised', deep: 0.007 } as const, checks: Figure[] = [ square( 'warm' ), square( 'dark' ), square( 'light' ), square( 'dark' ) ], edge = ( high: number ): PictureRow => ( { high, of: [ plainBand( 'cool', 4 ) ], size: 0.8, apart: 0 } ), check = ( high: number ): PictureRow => ( { high, of: checks, size: 0.9, apart: 0.02 } );
const flowers = ( long: number, petals = 12 ): Picture => ( { size: [ long, 0.62 ], relief: RELIEF, colours: GLAZES, step: 0.003, joints: [ 0.0886, 0.31 ], rows: [ edge( 0.1 ), check( 0.17 ), { high: 0.5, of: [ rosette( petals ) ], size: 0.74, apart: 0.5 }, check( 0.17 ), edge( 0.1 ) ] } );
const strip: Picture = { size: [ 0.84, 0.26 ], relief: RELIEF, colours: GLAZES, step: 0.003, rows: [ edge( 0.22 ), check( 0.5 ), edge( 0.22 ) ] };
/** `arch`: bent over an arch of this radius to its middle */
export const GATE_BORDERS = { flowers: tablet( glazed, flowers( 0.93 ), 0.06 ), strip: tablet( glazed, strip, 0.06 ), arch: ( radius: number, long: number ) => tablet( glazed, flowers( long ), 0.06, { over: radius } ), size: { flowers: [ 0.93, 0.62 ], strip: [ 0.84, 0.26 ] } } as const;
const beast = ( figure: Figure, high: number, colours: Partial<Record<1 | 2 | 3 | 4 | 5, Colour>>, flip: boolean ): Carved => alone( { ...glazed, fine: 0.006 }, figure, high, { colours: GLAZES.map( ( c, i ) => colours[ i as 1 ] ?? c ) as unknown as Palette, relief: { as: 'raised', deep: 0.05 }, thick: 0.05, joints: [ 0.087, 0.33 ], flip } );
const HIDE: Colour = [ 0.62, 0.5, 0.31 ], BLUE: Colour = [ 0.03, 0.11, 0.32 ];
/** The beasts of the gate and of the street before it, to the right and to the left, each so wide and so high. */
export const GATE_BEASTS = Object.fromEntries( ( [ [ 'bull', bull(), 1.24, { 1: [ 0.56, 0.33, 0.08 ], 5: BLUE } ], [ 'dragon', dragon(), 1.34, { 1: HIDE, 4: [ 0.6, 0.36, 0.09 ], 5: [ 0.5, 0.28, 0.06 ] } ], [ 'lion', lion( { mane: 'warm' } ), 1.18, { 1: [ 0.66, 0.6, 0.48 ], 4: [ 0.5, 0.24, 0.05 ] } ] ] as const ).flatMap( ( [ name, figure, high, colours ] ) => ( [ 'right', 'left' ] as const ).map( ( way ) => [ `${ name } ${ way }`, { of: beast( figure, high, colours, way === 'left' ), wide: figure.wide * high / figure.high, high } ] as const ) ) );

// ---- the forest
export const FOREST_COLOURS: Palette = [ [ 0.33, 0.085, 0.045 ], [ 0.58, 0.44, 0.27 ], [ 0.68, 0.6, 0.46 ], [ 0.07, 0.055, 0.045 ], [ 0.52, 0.29, 0.07 ], [ 0.06, 0.22, 0.17 ] ];
const lord = man( { arms: 'gives', holds: 'staff', head: 'plumes', dress: 'cloth' } ), captive = man( { arms: 'folded', dress: 'cloth' } ), RAISED = { as: 'raised', deep: 0.03, worn: 0.35 } as const;
/** One lord and one who sits before him, signs in blocks between them: the panel over a door. */
export const LORDS: Picture = { size: [ 2.4, 1.5 ], relief: RAISED, step: 0.006, rows: [ { high: 0.12, of: [ fret() ], size: 0.8, apart: 0.1 }, { high: 0.88, of: [ lord, man( { arms: 'gives', holds: 'bowl', head: 'plumes', dress: 'cloth', seated: true } ) ], size: 0.88, apart: 0.16, foot: 0.03, signs: 0.13, boxed: true, flip: 'meet' } ] };
/** A row of cats, birds and hearts between borders: round a platform. */
export const CATS: Picture = { size: [ 3.2, 1.1 ], relief: RAISED, colours: FOREST_COLOURS, step: 0.006, rows: [ { high: 0.14, of: [ sun( 8 ), square( 'cool' ) ], size: 0.8 }, { high: 0.72, of: [ jaguar(), bird( { long: true } ) ], size: 0.84, apart: 0.12, foot: 0.05 }, { high: 0.14, of: [ zigzagBand() ], size: 0.9, apart: 0 } ] };
/** Snakes with feathers in a wave: the panel of a platform, on red plaster. */
export const SNAKES: Picture = { size: [ 4.2, 1.2 ], relief: { ...RAISED, deep: 0.05, worn: 0.45 }, colours: FOREST_COLOURS, step: 0.008, rows: [ { high: 1, of: [ serpent( 3.6 ) ], size: 0.72, apart: 0.02 } ] };
/** Blocks of signs, for a standing stone's sides or the risers of a stair. */
export const FOREST_SIGNS: Picture = { size: [ 1.4, 1.4 ], signs: 0.33, boxed: true, relief: { ...RAISED, deep: 0.02 }, step: 0.005 };
/** All of them on one wall, for whoever wants to see what there is: a row of plants, people, beasts, the sky. */
export const SAMPLER: Picture = { size: [ 3.6, 2.4 ], relief: SUNK, colours: NILE_COLOURS, step: 0.005, rows: [ { high: 0.12, of: [ star(), sun( 10 ) ], size: 0.8, apart: 0.2, foot: 0.05 }, { high: 0.36, of: [ man( { arms: 'raised' } ), god, man( { arms: 'folded', head: 'beard', dress: 'robe' } ), lord, captive, king ], size: 0.82, apart: 0.2, foot: 0.03, signs: 0.1 }, { high: 0.3, of: [ lion(), bird(), cobra(), dragon(), bird( { long: true } ) ], size: 0.84, apart: 0.12, foot: 0.04 }, { high: 0.22, of: [ palmette(), plant() ], size: 0.88, apart: 0.1, foot: 0.05 } ] };
/** the lord on his seat as the comb of a temple shows him, as large as a house */
export const COMB_LORD: Picture = { size: [ 6.2, 4.6 ], relief: { as: 'raised', deep: 0.22, worn: 0.5 }, step: 0.02, joints: [ 0.29, 0.7 ], rows: [ { high: 1, of: [ man( { arms: 'gives', holds: 'staff', head: 'plumes', dress: 'cloth', seated: true } ) ], size: 0.9, apart: 0.7, signs: 0.2, boxed: true } ] };
export const FOREST_PANEL: Carved = tablet( LIMESTONE.cut, LORDS, 0.16 );
