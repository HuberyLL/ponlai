// What Europe built with from 1500 to 1900: the same quarries as before under other tools. Blocks left rough or with
// wide grooves between them, which makes the foot of a palace heavy; plaster painted to look like cut stone, or
// yellow; pale limestone sawn so well that a street is one face; brick black with smoke; iron under oil paint.
//
// A wall whose stones stand out of their joints is one table: how wide a groove is, how deep, and how round or how
// rough what stands between two of them. Colours are reflectances told from photographs of what still stands.
import type { MasonryBlock as Block, Colour, PartMaterial } from '../../../../packages/render/building.ts';
import { type Look } from '../Drawn.ts';
import { TONES, bright } from '../Making.ts';
import type { Band, Masonry } from '../Masonry.ts';
import type { Stone } from '../Orders.ts';
import type { Spread } from '../Skins.ts';
import { CITY_SURFACES, COLOURS, PANES, paint, plateSkin, renderOf } from '../city/Looks.ts';
import { ROME_ROOFS } from '../rome/Roofs.ts';
import { type Quarry, ROME_STONES } from '../rome/Stones.ts';
import { ROME_WALLS } from '../rome/Walls.ts';
import { EUROPE_WORKS } from '../europe/Works.ts';
import { solid } from '../others/Lists.ts';
import { OTHERS_MATERIALS } from '../others/Stuffs.ts';

export const MATERIALS_1500: Readonly<Record<string, PartMaterial>> = { ...OTHERS_MATERIALS, ...CITY_SURFACES, ...EUROPE_WORKS.materials, ...ROME_ROOFS.materials, ...ROME_WALLS.materials };

/** A quarry's stone in other colours. */
const inColours = ( { cut, block, bed }: Quarry, beds: readonly Colour[], more: Partial<Block> = {} ): Quarry => ( { cut: { ...cut, skin: { ...cut.skin, beds } }, block: { ...block, skin: { ...block.skin, beds }, ...more }, bed: { ...bed, skin: { ...bed.skin, beds: beds.map( ( c ) => c.map( ( v ) => 0.6 * v ) as unknown as Colour ) } } } );
const { limestone, travertine } = ROME_STONES;
export const QUARRIES_1500 = {
	/** the brown sandstone of a town on a river in the south */
	brown: inColours( limestone, [ [ 0.43, 0.325, 0.19 ], [ 0.385, 0.285, 0.165 ], [ 0.48, 0.37, 0.225 ], [ 0.34, 0.26, 0.165 ] ] ),
	/** a pale one that a city saws its fronts from; the same whiter, for a country house */
	pale: inColours( limestone, [ [ 0.6, 0.54, 0.43 ], [ 0.56, 0.5, 0.395 ], [ 0.64, 0.585, 0.475 ] ] ), white: inColours( limestone, [ [ 0.62, 0.57, 0.47 ], [ 0.57, 0.52, 0.42 ], [ 0.67, 0.625, 0.53 ], [ 0.54, 0.485, 0.385 ] ] ),
	/** one as warm as a honeycomb */
	honey: inColours( limestone, [ [ 0.6, 0.5, 0.35 ], [ 0.55, 0.45, 0.31 ], [ 0.65, 0.55, 0.4 ], [ 0.51, 0.42, 0.29 ] ] ),
	travertine,
	/** the red and the yellow sandstone of a northern canal and of a station */
	buff: inColours( limestone, [ [ 0.46, 0.38, 0.27 ], [ 0.42, 0.345, 0.245 ], [ 0.5, 0.42, 0.31 ] ] ),
} satisfies Record<string, Quarry>;

/** How a wall's stones stand out of their joints. `groove`: how wide, `deep`: how far back what lies in it is; `edge`: how far round the stones' own edges go; `rough`: how high their faces swell, metres, and over what length. */
export interface Rusticated { groove: number; deep: number; edge: readonly [ number, number ]; rough?: readonly [ high: number, length: number ]; high: readonly number[]; long: number }
export const RUSTICATED = {
	/** as they came from the quarry, a hand's breadth out of the wall */
	rough: { groove: 0.05, deep: 0.13, edge: [ 0.05, 0.085 ], rough: [ 0.042, 0.5 ], high: [ 0.62, 0.52, 0.66, 0.48 ], long: 1.35 },
	/** smooth cushions with a groove round each */
	channelled: { groove: 0.034, deep: 0.03, edge: [ 0.012, 0.018 ], high: [ 0.48, 0.44, 0.5 ], long: 1.05 },
	/** sawn faces with a square groove, the foot of a town house of later days */
	grooved: { groove: 0.026, deep: 0.026, edge: [ 0.004, 0.007 ], high: [ 0.42 ], long: 1.7 },
	/** joints a knife would not go in */
	fine: { groove: 0.004, deep: 0.004, edge: [ 0.001, 0.003 ], high: [ 0.4, 0.42 ], long: 1.15 },
} as const satisfies Readonly<Record<string, Rusticated>>;
export const rusticated = ( { block, bed }: Quarry, { groove, deep, edge, rough, high, long }: Rusticated, name = 'faced block' ): Masonry => {

	const own: Block = { ...block, size: [ long, high[ 0 ], 0.3 ], edge, ...rough ? { face: { ...block.face, grain: { length: rough[ 1 ], high: rough[ 0 ], fall: 0.6, least: 0.006 } }, fine: 0.008, ragged: { size: 0.05, high: 0.006 } } : {} };
	const band: Band = { name, block: own, bed, joint: groove, back: deep, loose: rough ? [ 0.004, 0.012, 0.008 ] : [ 0.0005, 0.0012, 0.001 ], variants: rough ? 22 : 14, older: 0.2, stones: { long: [ 0.7, 0.85, 1, 1.2, 1.4 ], high } };
	return { bands: [ band ], lintel: { ...own, size: [ 1, high[ 0 ], 0.3 ] }, voussoir: { ...block, edge: rough ? [ 0.02, 0.035 ] : edge, size: [ 0.7, 0.5, 0.5 ] }, wedges: { joint: Math.max( 0.004, 0.8 * groove ), deep: 0.5, variants: 3 } };

};

/** Plaster painted a colour, on a wall and as what an order's parts are run in. */
export const plastered = ( c: Colour ): { wall: Spread; stone: Stone } => ( { wall: { ...renderOf( c ), wear: { rain: 0.3 }, drips: 0.45, foot: 0.25 }, stone: { ...limestone.cut, surface: 'wash', skin: { ...limestone.cut.skin, beds: [ c, c.map( ( v ) => 0.95 * v ) as unknown as Colour, c.map( ( v ) => 1.04 * v ) as unknown as Colour ] }, fine: 0.006 } } );
export const HUES_1500 = { cream: [ 0.66, 0.58, 0.43 ], white: [ 0.7, 0.67, 0.6 ], yellow: [ 0.72, 0.52, 0.27 ], paleyellow: [ 0.68, 0.53, 0.29 ], rose: [ 0.52, 0.31, 0.22 ] } as const satisfies Record<string, Colour>;

/** Iron as a carver takes it: poured, painted, its edges soft with coats of paint. */
export const poured = ( c: Colour, gone = 0.03, fine = 0.01 ): Stone => ( { ...solid( paint( c, gone ) as Parameters<typeof solid>[ 0 ], fine, 0.004 ), face: {} } );
export const IRONS = {
	black: paint( COLOURS.black, 0.03 ), dark: paint( [ 0.035, 0.045, 0.045 ], 0.03 ), green: paint( [ 0.03, 0.085, 0.055 ], 0.03 ), white: paint( [ 0.66, 0.66, 0.62 ], 0.03 ), blue: paint( [ 0.2, 0.36, 0.5 ], 0.03 ), red: paint( [ 0.24, 0.05, 0.03 ], 0.05 ), brown: paint( [ 0.11, 0.055, 0.035 ], 0.05 ),
	/** tarred plate, rust through it at the seams */
	tarred: paint( [ 0.05, 0.047, 0.045 ], 0.16 ), rusty: paint( [ 0.13, 0.085, 0.062 ], 0.34 ),
	/** copper after a century of rain, and in its first dark years; lead; slate cut to scales, for a dome */
	verdigris: bright( [ [ 0.22, 0.38, 0.31 ], [ 0.19, 0.34, 0.275 ], [ 0.26, 0.43, 0.35 ] ], { gone: 0.1, rough: 0.7, under: undefined } ), darkcopper: bright( [ [ 0.075, 0.075, 0.06 ], [ 0.06, 0.058, 0.048 ], [ 0.1, 0.105, 0.082 ] ], { gone: 0.02, rough: 0.6 } ), lead: bright( TONES.lead, { gone: 0, rough: 0.6 } ), gold: bright( [ [ 0.75, 0.52, 0.16 ], [ 0.7, 0.47, 0.13 ], [ 0.8, 0.57, 0.2 ] ], { gone: 0.01, rough: 0.35 } ),
	bronze: bright( [ [ 0.1, 0.075, 0.045 ], [ 0.085, 0.063, 0.038 ], [ 0.12, 0.09, 0.055 ] ], { gone: 0, rough: 0.45 } ), rail: bright( [ [ 0.3, 0.26, 0.23 ], [ 0.27, 0.23, 0.2 ], [ 0.34, 0.3, 0.27 ] ], { gone: 0.3, rough: 0.4 } ),
} satisfies Record<string, Look>;

/** What is seen of a room by day: nothing. */
export const DUSK: Spread = plateSkin( paint( [ 0.022, 0.02, 0.018 ], 0, 0.9 ), 'room dark', { cell: 0.4 } );
export const OLD_PANE = { ...PANES.bare, surface: 'glass', bow: 0.0014, tilt: 0.004, dust: 0.5 } as const;
