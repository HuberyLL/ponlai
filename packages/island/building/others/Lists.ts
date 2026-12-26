// What the five small kinds of buildings are made of: one list for each way of building, most of them the desert's
// or medieval Europe's common stock with a few entries of their own.
import type { Block, Carved, Form, Placed, Point } from '../../../render/building.ts';
import type { FloorKit } from '../Floors.ts';
import type { CoatedTimber } from '../Laying.ts';
import { GREAT_STEM, box, hoop, sharp } from '../Making.ts';
import type { Masonry } from '../Masonry.ts';
import { TRIBE } from '../Tribe.ts';
import type { Faced } from '../desert/Building.ts';
import { DESERT_LISTS } from '../desert/Lists.ts';
import type { MudKit } from '../desert/Mud.ts';
import type { By } from '../europe/Building.ts';
import { COVERS, type RoofKit } from '../europe/Coverings.ts';
import { EUROPE_LISTS } from '../europe/Lists.ts';
import { EUROPE_MASONRIES } from '../europe/Masonries.ts';
import { OPENINGS, type OpeningKit } from '../europe/Openings.ts';
import type { ClothKit, CordKit, Folding, OthersKit } from './Building.ts';
import { HOUSE_PAINT } from './Paints.ts';
import type { Rows, Shaped } from './Rows.ts';
import { BLUE_CLOTH, BOARD, CANVAS, GOAT_HAIR, GRASS_ROPE, HAIR_ROPE, HEMP, HIDES, HUES, LONG_ROPE, OCHRE_CLOTH, PALE_MUD, PEELED, RED_CLOTH, RED_EARTH, SAVANNA_MUD, SMOKED_HIDE, WHITE_COTTON, WHITE_FELT, WILLOW, laidOn, painted } from './Stuffs.ts';

/** What crowns a post: carved whole. */
type Finial = Extract<NonNullable<OthersKit[ 'posts' ]>[ string ], { as: 'finial' }>;
const { straw } = DESERT_LISTS;
const turned = ( line: Point[], at: Placed[ 'at' ] = [ 0, 0, 0 ] ): Placed => ( { form: { kind: 'turned', line }, at, turn: [ 0, 0, Math.PI / 2 ] } ), standing = ( ...of: Placed[] ): Form => ( { kind: 'joined', soft: 0.003, of } ), finial = ( look: Omit<Carved, 'form'>, high: number, ...of: Placed[] ): Finial => ( { as: 'finial', high, of: { ...look, form: standing( ...of ) } } );
/** The look of a coat as a carver takes it. */
export const solid = ( { surface, skin, layers }: Pick<Carved, 'surface' | 'skin' | 'layers'>, fine = 0.008, edge = 0.006 ): Omit<Carved, 'form'> => ( { surface, skin, layers, face: { grain: { length: 0.05, high: 0.0015, fall: 0.8, least: 0.004 } }, torn: {}, marks: [], fresh: { colour: [ 0.3, 0.24, 0.16 ], share: 0 }, edge, wears: 0.02, fine } );
const boards = ( thick: number, broad: number ): CoatedTimber => ( { ...BOARD, size: [ 1, thick, broad ] } ), FLOORED: FloorKit = { joists: { timber: { ...BOARD, size: [ 1, 0.14, 0.1 ] }, apart: 0.5, drop: 0 }, cover: { as: 'lines', name: 'floor board', timber: boards( 0.03, 0.18 ), thick: 0.03, shows: 0.18, most: 3.6, older: 0.14, variants: 6 } };
export const kit = ( walls: OthersKit[ 'walls' ], more: Partial<OthersKit> = {} ): OthersKit => ( {
	...straw, panels: { other: null }, ...more, walls: { ...straw.walls, ...walls }, openings: { ...straw.openings, ...more.openings }, posts: { ...straw.posts, ...more.posts }, bars: { ...straw.bars, ...more.bars }, floors: { ...straw.floors, ...more.floors },
	cords: { other: { look: HEMP, laid: LONG_ROPE }, band: { look: HAIR_ROPE, laid: LONG_ROPE }, ...more.cords } as By<CordKit>,
} );

// ---- tents
const cloth = ( ...looks: ClothKit[ 'looks' ][ number ][] ): ClothKit => ( { looks } ), RODS: Folding = { as: 'folding', look: WILLOW, thick: 0.026, apart: 0.2, leans: 1.15, tie: 0.03 };
const ORANGE = painted( [ [ 0.42, 0.115, 0.03 ], [ 0.38, 0.1, 0.027 ] ], 0.04 ), VERMILION = painted( [ [ 0.4, 0.06, 0.028 ], [ 0.36, 0.052, 0.025 ] ], 0.05 );
/** The ring at the top of a round tent: a hoop, two bows that cross over it, between them a cross of lighter ones. */
const CROWN: Finial = ( () => {

	const r = 0.66, bow = ( a: number, thick: number, high: number ): Placed => ( { form: { kind: 'limb', line: Array.from( { length: 13 }, ( _, k ) => { const t = - 1 + k / 6; return [ r * t, high * ( 1 - t * t ), 0, thick ] as const; } ) }, at: [ 0, 0.05, 0 ], turn: [ 0, a, 0 ] } );
	return finial( { ...VERMILION, fine: 0.012 }, 0.3, { form: hoop( r, 0.042 ), at: [ 0, 0.03, 0 ], turn: [ Math.PI / 2, 0, 0 ] }, { form: hoop( 0.36, 0.018 ), at: [ 0, 0.18, 0 ], turn: [ Math.PI / 2, 0, 0 ] }, ...[ 0, 1, 2, 3 ].map( ( k ) => bow( k * Math.PI / 4, k % 2 ? 0.018 : 0.03, 0.2 ) ) );

} )();
const WOODEN_DOOR = { frame: { wood: { ...boards( 0.08, 0.09 ), coat: ORANGE }, broad: 0.09, deep: 0.1 }, set: 0.02, door: { ...OPENINGS.door.door, board: { ...boards( 0.03, 0.18 ), coat: ORANGE } as CoatedTimber, ledge: { ...boards( 0.03, 0.09 ), coat: VERMILION } as CoatedTimber, straps: 2 } } as OpeningKit;
const TENT_WOOD: By<CoatedTimber> = { other: PEELED, 'roof pole': { ...PEELED, coat: VERMILION }, cap: PEELED };
const CLOTHS: By<ClothKit> = {
	other: cloth( CANVAS ), 'felt roof': { looks: [ WHITE_FELT ], strip: { wide: 1.6, along: true, lap: 0.08 }, creased: 0 }, 'felt wall': { looks: [ WHITE_FELT ], strip: { wide: 2.4, along: false, lap: 0.1 }, creased: 0 }, frieze: { looks: [ RED_CLOTH ], creased: 0, scallop: { wide: 0.24, deep: 0.05 } }, 'crown flap': { looks: [ { ...WHITE_FELT, thick: 0.014 } ], creased: 0 },
	hides: { looks: [ SMOKED_HIDE, HIDES[ 0 ], HIDES[ 1 ], HIDES[ 0 ], HIDES[ 1 ] ], strip: { wide: 1.25, along: true, lap: 0.03 }, creased: 0 }, flap: { looks: [ SMOKED_HIDE ], creased: 0.02 }, 'door flap': cloth( HIDES[ 1 ] ),
	'black roof': { looks: [ GOAT_HAIR[ 0 ], GOAT_HAIR[ 1 ], GOAT_HAIR[ 0 ] ], strip: { wide: 0.66, along: true, lap: 0.03 }, creased: 0.024 }, 'back wall': { looks: [ GOAT_HAIR[ 1 ] ] }, 'end wall': { looks: [ GOAT_HAIR[ 0 ] ] }, divider: { looks: [ RED_CLOTH, WHITE_COTTON, RED_CLOTH, GOAT_HAIR[ 0 ] ], strip: { wide: 0.42, along: true, lap: 0.01 } },
	awning: { looks: [ WHITE_COTTON, BLUE_CLOTH ], strip: { wide: 0.3, along: false, lap: 0.01 } }, 'awning skirt': { looks: [ BLUE_CLOTH ], scallop: { wide: 0.3, deep: 0.08 } }, 'stall roof': { looks: [ OCHRE_CLOTH, WHITE_COTTON ], strip: { wide: 0.33, along: false, lap: 0.01 } }, 'stall skirt': { looks: [ OCHRE_CLOTH ], scallop: { wide: 0.33, deep: 0.08 } }, shade: { looks: [ CANVAS ], strip: { wide: 0.9, along: true, lap: 0.03 }, creased: 0.03 }, sail: { looks: [ CANVAS, WHITE_COTTON ], strip: { wide: 0.6, along: true, lap: 0.03 }, creased: 0.02 }, banner: { looks: [ RED_CLOTH, OCHRE_CLOTH, RED_CLOTH ], strip: { wide: 0.34, along: true, lap: 0.01 } },
};
/** A carpet: bands of red, blue and white wool. */
const RUG: FloorKit = { cover: { as: 'spread', name: 'rug', look: { ...RED_CLOTH, surface: 'felt', waves: [ { long: 0.8, wide: 0.6, high: 0.006 } ] }, thick: 0.02, cell: 0.05 } };
const TENT = kit( { lattice: RODS }, { cloths: CLOTHS, posts: { other: PEELED, crown: CROWN, 'crown post': { ...PEELED, coat: VERMILION } }, bars: TENT_WOOD, floors: { other: FLOORED, rug: RUG, table: FLOORED }, openings: { feltdoor: WOODEN_DOOR } } );

// ---- Africa
const smooth = ( name: string, look: typeof SAVANNA_MUD ): Faced => ( { as: 'faced', of: laidOn( name, { ...look, waves: [ { long: 0.5, wide: 0.4, high: 0.004 } ] } ), lining: look, faces: 'front' } );
const SOFT: MudKit = { as: 'mud', look: SAVANNA_MUD, swells: [ { long: 1.3, high: 0.024 }, { long: 0.4, high: 0.008 } ], lean: 0.03, round: 0.12, head: 0.15, lip: 0.05, sunk: 0.2 };
/** Straw laid from the eave up on poles, and the bunch in which its last row is tied. */
const STRAW_HAT: RoofKit = { cover: { ...COVERS.straw, band: 0.5 }, rafter: { wood: PEELED, apart: 0.5, wide: 0.06 } }, STRAW = solid( { surface: 'clayearth', skin: GRASS_ROPE.skin }, 0.01 );
const KNOT: Finial = finial( STRAW, 0.6, { form: { kind: 'turned', ribs: { count: 22, deep: 0.02 }, line: [ [ - 0.3, 0 ], [ - 0.3, 0.3 ], [ - 0.12, 0.22 ], [ 0.02, 0.105 ], [ 0.09, 0.075 ], [ 0.15, 0.078 ], [ 0.3, 0.12 ], [ 0.47, 0.15 ], [ 0.6, 0.13 ], [ 0.58, 0.05 ], [ 0.52, 0 ] ] }, at: [ 0, 0, 0 ], turn: [ 0, 0, Math.PI / 2 ] } as Placed, { form: hoop( 0.085, 0.024 ), at: [ 0, 0.11, 0 ], turn: [ Math.PI / 2, 0, 0 ] } );
const { cut: _cut, ...FIELDSTONE } = { cut: 0, ...solid( { surface: 'clayearth', skin: { ...SAVANNA_MUD.skin, beds: [ [ 0.24, 0.17, 0.115 ], [ 0.2, 0.135, 0.09 ], [ 0.28, 0.2, 0.14 ] ] } }, 0.014, 0.03 ) };
const FOOTSTONE: Finial = finial( FIELDSTONE, 0.5, { form: { kind: 'ball', size: [ 0.46, 0.62, 0.4 ] }, at: [ 0, 0.2, 0 ] } );
const HATCH = { set: 0.03, shutters: undefined, door: { ...OPENINGS.door.door, board: boards( 0.03, 0.2 ), ledge: boards( 0.03, 0.08 ), straps: 0 } } as OpeningKit;
/** A door like a keyhole in a frame of mud: broad where the shoulders go through, narrow at the feet. */
const KEYHOLE: Finial = ( () => {

	const outline = ( o: number ): Point[] => { const right: Point[] = [ ...sharp( [ 0.27 + o, - 0.02 ], [ 0.27 + o, 0.62 ] ), ...Array.from( { length: 13 }, ( _, k ): Point => { const a = - 0.72 + k / 12 * ( Math.PI / 2 + 0.72 ); return [ ( 0.43 + o ) * Math.cos( a ), 1.02 + ( 0.43 + o ) * Math.sin( a ) ]; } ) ]; return [ ...right, ...right.map( ( [ x, y ] ): Point => [ - x, y ] ).reverse().slice( 1 ) ]; }, plate = ( o: number, thick: number, z: number, less = false ): Placed => ( { form: { kind: 'sawn', line: outline( o ), thick }, at: [ 0, 0, z ], less } );
	return finial( solid( PALE_MUD, 0.014, 0.05 ), 1.9, plate( 0.2, 0.56, 0.16 ), plate( 0, 0.9, 0.5, true ) );

} )();
const RIM: Finial = finial( solid( PALE_MUD, 0.012, 0.02 ), 0.26, turned( [ [ - 0.16, 0 ], [ - 0.16, 0.42 ], [ 0.02, 0.33 ], [ 0.18, 0.3 ], [ 0.24, 0.27 ], [ 0.23, 0.2 ], [ 0.05, 0.17 ], [ 0.05, 0 ] ] ) );
const ARROWED: Shaped = { as: 'shaped', looks: [ PALE_MUD ], relief: { as: 'chevrons', count: 17, up: 11, high: 0.085, wide: 0.085 } };
/** Tufts of long grass, pressed flat by a net of ropes. */
const GRASSED: Rows = { as: 'rows', piece: { as: 'tuft', of: { ...TRIBE.thatch.tuft, blades: 150, stalks: 110, cut: undefined }, thick: 0.09 }, long: 1.05, wide: 0.1, shows: 0.16, variants: 6, net: { look: GRASS_ROPE, thick: 0.028, apart: 0.36, off: 0.13 } };
const MAT_DOOR: Finial = { as: 'finial', high: 0.86, of: { ...STRAW, form: { kind: 'sawn', thick: 0.05, line: [ ...sharp( [ - 0.6, 0 ], [ 0.6, 0 ] ), ...Array.from( { length: 15 }, ( _, k ): Point => { const a = Math.PI * k / 14; return [ 0.62 * Math.cos( a ), 0.1 + 0.76 * Math.sin( a ) ]; } ) ] } } };
/** Granite that splits into slabs of a hand's height, laid dry. */
const { rubble } = EUROPE_MASONRIES, GRANITE: Block = { ...rubble.bands[ 0 ].corners!.block, size: [ 0.3, 0.125, 0.24 ], edge: [ 0.004, 0.012 ], surface: 'drystone', skin: { ...rubble.bands[ 0 ].corners!.block.skin, beds: [ [ 0.3, 0.275, 0.24 ], [ 0.25, 0.225, 0.195 ], [ 0.35, 0.32, 0.275 ], [ 0.27, 0.22, 0.17 ] ] } };
const DRY: Masonry = { ...rubble, bands: [ { name: 'dry stone', block: GRANITE, bed: { ...rubble.bands[ 0 ].bed, surface: 'drystone', skin: { ...rubble.bands[ 0 ].bed.skin, beds: [ [ 0.05, 0.043, 0.036 ] ] } } as Block, joint: 0.005, back: 0.035, loose: [ 0.003, 0.012, 0.02 ], variants: 26, older: 0.25, batter: 0.5, stones: { long: [ 0.6, 0.75, 0.9, 1.05, 1.25, 1.45 ], high: [ 0.115, 0.1, 0.135, 0.12, 0.105, 0.145 ] } } ] }, STRAIGHT: Masonry = { ...DRY, bands: [ { ...DRY.bands[ 0 ], batter: 0 } ] };
const EARTHEN = { bars: { other: PEELED, toron: PEELED }, posts: { other: PEELED, knot: KNOT, footstone: FOOTSTONE, keyhole: KEYHOLE, rim: RIM, 'mat door': MAT_DOOR, palisade: { ...PEELED, wood: 'sawn' } }, roofs: { other: STRAW_HAT }, openings: { hatch: HATCH }, panels: HOUSE_PAINT } as const satisfies Partial<OthersKit>;

export const OTHERS_LISTS = {
	/** felt, hides, goat's hair and canvas on poles */
	tent: TENT,
	/** red brown mud painted red, black and white; straw */
	painted: kit( { other: smooth( 'mud', SAVANNA_MUD ), parapet: SOFT, yard: SOFT }, EARTHEN ),
	/** ochre mud, unpainted, on stones */
	granary: kit( { other: smooth( 'ochre mud', PALE_MUD ), fieldstone: STRAIGHT, parapet: { ...SOFT, look: PALE_MUD } }, { ...EARTHEN, panels: { other: null } } ),
	/** one shell of pale mud */
	shell: kit( { other: { ...SOFT, look: PALE_MUD } }, { ...EARTHEN, vaults: { other: ARROWED } } ),
	grass: kit( {}, { ...EARTHEN, vaults: { other: GRASSED, porch: { ...GRASSED, wide: 0.1, long: 0.7, piece: { ...GRASSED.piece, of: { ...TRIBE.thatch.tuft, blades: 120, stalks: 90, length: [ 0.66, 0.74 ], cut: undefined } } } as Rows } } ),
	drystone: kit( { other: DRY, chevron: { as: 'slanted', block: { ...GRANITE, size: [ 0.4, 0.1, 0.24 ] }, rows: 2, lean: 0.72 } }, { ...EARTHEN, copings: { other: null }, floors: { earth: { cover: laidOn( 'bare earth', { ...RED_EARTH, waves: [ { long: 3, wide: 2.2, high: 0.03 }, { long: 0.6, wide: 0.5, high: 0.008 } ] }, 0.02, 0.09 ) } } } ),
} as const satisfies Readonly<Record<string, OthersKit>>;
void GREAT_STEM; void box; void HUES; void EUROPE_LISTS;
