// What the five small kinds of buildings are made of: one list for each way of building, most of them the desert's
// or medieval Europe's common stock with a few entries of their own.
import { woodOf } from '../../materials/index.ts';
import type { MasonryBlock as Block, Carved, Colour, Form, Placed, Point, DrawnStroke as Stroke, ThinSheet } from '../../../../packages/render/making.ts';
import { oblong, strip } from '../Drawn.ts';
import type { FloorKit } from '../Floors.ts';
import type { CoatedTimber, Finish } from '../Laying.ts';
import { ADZED, TONES, bright, hoop, madeOf, sharp } from '../Making.ts';
import type { Masonry } from '../Masonry.ts';
import type { RailKit } from '../Rails.ts';
import type { Course } from '../Stones.ts';
import type { Lines } from '../Skins.ts';
import { TRIBE } from '../Tribe.ts';
import type { Cladding } from '../Walled.ts';
import { CAPS } from '../china/Caps.ts';
import { HOUSES, inWood, joined, limed, plainly, wooden } from '../china/Lists.ts';
import { COATED, lacquered } from '../china/Paints.ts';
import { ROOFS } from '../china/Roofs.ts';
import type { TileSet } from '../china/Tiles.ts';
import type { Rough } from '../Rubble.ts';
import { WALLS } from '../china/Walls.ts';
import { clapboards } from '../Sheets.ts';
import type { Faced } from '../Coated.ts';
import { DESERT_LISTS } from '../desert/Lists.ts';
import type { MudKit } from '../Mud.ts';
import type { By } from '../Named.ts';
import type { Column, Finial } from '../Columns.ts';
import { type RoofKit } from '../Coverings.ts';
import { COVERS } from '../europe/Covers.ts';
import { EUROPE_LISTS } from '../europe/Lists.ts';
import { EUROPE_MASONRIES } from '../europe/Masonries.ts';
import { EUROPE_ROUGH } from '../europe/Rough.ts';
import { EUROPE_METALS } from '../europe/Metals.ts';
import { type OpeningKit } from '../Openings.ts';
import { OPENINGS } from '../europe/Openings.ts';
import type { HouseKit } from '../china/Building.ts';
import type { ClothKit, CordKit, Folding, OthersKit } from './Building.ts';
import { JAPAN } from '../japan/Lists.ts';
import { lettered } from './Letters.ts';
import { HOUSE_PAINT } from './Paints.ts';
import type { Rows, Shaped } from './Rows.ts';
import type { Braced, Lace, Sash, Swinging } from './Windows.ts';
import { ADOBE_WHITE, BLUE_CLOTH, BOARD, CANVAS, GOAT_HAIR, GRASS_ROPE, HAIR_ROPE, HEMP, HIDES, HUES, IRON_HOOP, IRON_SHEET, KOREAN_CLAY, LONG_ROPE, OCHRE_CLOTH, PALE_MUD, PEELED, RED_CLOTH, RED_EARTH, SAVANNA_MUD, SHINGLE_WOOD, SMOKED_HIDE, STRAW_ROPE, TWINE, WHITE_COTTON, WHITE_FELT, WHITE_LIME, WILLOW, domeSheet, laidOn, painted } from './Stuffs.ts';

const { straw } = DESERT_LISTS;
const turned = ( line: Point[], at: Placed[ 'at' ] = [ 0, 0, 0 ] ): Placed => ( { form: { kind: 'turned', line }, at, turn: [ 0, 0, Math.PI / 2 ] } ), standing = ( ...of: Placed[] ): Form => ( { kind: 'joined', soft: 0.003, of } ), finial = ( look: Omit<Carved, 'form'>, high: number, ...of: Placed[] ): Finial => ( { as: 'finial', high, of: { ...look, form: standing( ...of ) } } );
/** The look of a coat as a carver takes it. */
export const solid = ( { surface, skin, layers }: Pick<Carved, 'surface' | 'skin' | 'layers'>, fine = 0.008, edge = 0.006 ): Omit<Carved, 'form'> => ( { surface, skin, layers, face: { grain: { length: 0.05, high: 0.0015, fall: 0.8, least: 0.004 } }, torn: {}, marks: [], fresh: { colour: [ 0.3, 0.24, 0.16 ], share: 0 }, edge, wears: 0.02, fine } );
const boards = ( thick: number, broad: number ): CoatedTimber => ( { ...BOARD, size: [ 1, thick, broad ] } ), FLOORED: FloorKit = { joists: { timber: { ...BOARD, size: [ 1, 0.14, 0.1 ] }, apart: 0.5, drop: 0 }, cover: { as: 'lines', name: 'floor board', timber: boards( 0.03, 0.18 ), thick: 0.03, shows: 0.18, most: 3.6, older: 0.14, variants: 6 } };
export const kit = ( walls: OthersKit[ 'walls' ], more: Partial<OthersKit> = {} ): OthersKit => ( {
	...straw, panels: { other: null }, ...more, walls: { ...straw.walls, ...walls }, openings: { ...straw.openings, ...more.openings }, posts: { ...straw.posts, ...more.posts }, bars: { ...straw.bars, ...more.bars }, floors: { ...straw.floors, ...more.floors },
	cords: { other: { look: HEMP, laid: LONG_ROPE }, band: { look: HAIR_ROPE, laid: LONG_ROPE }, ...more.cords } as By<CordKit>,
} );

/** Stones of the field in lime. */
function rubbleOf(): Masonry { return EUROPE_MASONRIES.rubble; }

// ---- tents
const cloth = ( ...looks: ClothKit[ 'looks' ][ number ][] ): ClothKit => ( { looks } ), RODS: Folding = { as: 'folding', look: WILLOW, thick: 0.026, apart: 0.2, leans: 1.15, tie: 0.03 };
const ORANGE = painted( [ [ 0.42, 0.115, 0.03 ], [ 0.38, 0.1, 0.027 ] ], 0.04 ), VERMILION = painted( [ [ 0.4, 0.06, 0.028 ], [ 0.36, 0.052, 0.025 ] ], 0.05 );
/** The ring at the top of a round tent: a hoop, two bows that cross over it, between them a cross of lighter ones. */
const CROWN: Finial = ( () => {

	const r = 0.66, bow = ( a: number, thick: number, high: number ): Placed => ( { form: { kind: 'limb', line: Array.from( { length: 13 }, ( _, k ) => { const t = - 1 + k / 6; return [ r * t, high * ( 1 - t * t ), 0, thick ] as const; } ) }, at: [ 0, 0.05, 0 ], turn: [ 0, a, 0 ] } );
	return finial( { ...VERMILION, fine: 0.012 }, 0.3, { form: hoop( r, 0.042 ), at: [ 0, 0.03, 0 ], turn: [ Math.PI / 2, 0, 0 ] }, { form: hoop( 0.36, 0.018 ), at: [ 0, 0.18, 0 ], turn: [ Math.PI / 2, 0, 0 ] }, ...[ 0, 1, 2, 3 ].map( ( k ) => bow( k * Math.PI / 4, k % 2 ? 0.018 : 0.03, 0.2 ) ) );

} )();
const WOODEN_DOOR = { frame: { wood: { ...boards( 0.08, 0.09 ), coat: ORANGE }, broad: 0.09, deep: 0.1 }, set: 0.02, door: { ...OPENINGS.door.door, board: { ...boards( 0.03, 0.18 ), coat: ORANGE } as CoatedTimber, ledge: { ...boards( 0.03, 0.09 ), coat: VERMILION } as CoatedTimber, straps: 0 } } as OpeningKit;
const TENT_WOOD: By<CoatedTimber> = { other: PEELED, pin: { ...PEELED, size: [ 1, 0.016, 0.016 ], edge: [ 0.003, 0.005 ], bowed: 0, fine: [ 0.005, 0.002 ] }, 'roof pole': { ...PEELED, coat: VERMILION }, cap: PEELED };
const CLOTHS: By<ClothKit> = {
	other: cloth( CANVAS ), 'felt roof': { looks: [ WHITE_FELT ], strip: { wide: 1.6, along: true, lap: 0.08 }, creased: 0 }, 'felt wall': { looks: [ WHITE_FELT ], strip: { wide: 2.4, along: false, lap: 0.1 }, creased: 0 }, frieze: { looks: [ RED_CLOTH ], creased: 0, scallop: { wide: 0.24, deep: 0.05 } }, 'crown flap': { looks: [ { ...WHITE_FELT, thick: 0.014 } ], creased: 0 },
	hides: { looks: [ SMOKED_HIDE, HIDES[ 0 ], HIDES[ 1 ], HIDES[ 0 ], HIDES[ 1 ] ], strip: { wide: 1.25, along: true, lap: 0.03 }, creased: 0 }, flap: { looks: [ SMOKED_HIDE ], creased: 0.02 }, 'door flap': cloth( HIDES[ 1 ] ),
	'black roof': { looks: [ GOAT_HAIR[ 0 ], GOAT_HAIR[ 1 ], GOAT_HAIR[ 0 ] ], strip: { wide: 0.66, along: true, lap: 0.03 }, creased: 0.024 }, 'back wall': { looks: [ GOAT_HAIR[ 1 ] ] }, 'end wall': { looks: [ GOAT_HAIR[ 0 ] ] }, divider: { looks: [ RED_CLOTH, WHITE_COTTON, RED_CLOTH, GOAT_HAIR[ 0 ] ], strip: { wide: 0.42, along: true, lap: 0.01 } },
	awning: { looks: [ WHITE_COTTON, BLUE_CLOTH ], strip: { wide: 0.3, along: false, lap: 0.01 } }, 'awning skirt': { looks: [ BLUE_CLOTH ], scallop: { wide: 0.3, deep: 0.08 } }, 'stall roof': { looks: [ OCHRE_CLOTH, WHITE_COTTON ], strip: { wide: 0.33, along: false, lap: 0.01 } }, 'stall skirt': { looks: [ OCHRE_CLOTH ], scallop: { wide: 0.33, deep: 0.08 } }, shade: { looks: [ CANVAS ], strip: { wide: 0.9, along: true, lap: 0.03 }, creased: 0.03 }, sail: { looks: [ CANVAS, WHITE_COTTON ], strip: { wide: 0.6, along: true, lap: 0.03 }, creased: 0.02 }, banner: { looks: [ RED_CLOTH, OCHRE_CLOTH, RED_CLOTH ], strip: { wide: 0.34, along: true, lap: 0.01 } },
};
/** A carpet: bands of red, blue and white wool. */
const RUG: FloorKit = { cover: { as: 'spread', name: 'rug', look: { ...RED_CLOTH, surface: 'woolFelt', waves: [ { long: 0.8, wide: 0.6, high: 0.006 } ] }, thick: 0.02, cell: 0.05 } };
const TENT = kit( { lattice: RODS }, { cloths: CLOTHS, posts: { other: PEELED, crown: CROWN, 'crown post': { ...PEELED, coat: VERMILION } }, bars: TENT_WOOD, floors: { other: FLOORED, rug: RUG, table: FLOORED }, openings: { feltdoor: WOODEN_DOOR } } );

// ---- Africa
const smooth = ( name: string, look: typeof SAVANNA_MUD ): Faced => ( { as: 'faced', of: laidOn( name, { ...look, waves: [ { long: 0.5, wide: 0.4, high: 0.004 } ] } ), lining: look, faces: 'front' } );
const SOFT: MudKit = { as: 'mud', look: SAVANNA_MUD, swells: [ { long: 1.3, high: 0.024 }, { long: 0.4, high: 0.008 } ], lean: 0.03, round: 0.12, head: 0.15, lip: 0.05, sunk: 0.2 };
/** Straw laid from the eave up on poles, and the bunch in which its last row is tied. */
const STRAW_HAT: RoofKit = { cover: { ...COVERS.straw, band: 0.5 }, rafter: { wood: PEELED, apart: 0.5, wide: 0.06 } }, STRAW = solid( { surface: 'clayPlaster', skin: GRASS_ROPE.skin }, 0.01 );
const KNOT: Finial = finial( STRAW, 0.6, { form: { kind: 'turned', ribs: { count: 22, deep: 0.02 }, line: [ [ - 0.3, 0 ], [ - 0.3, 0.3 ], [ - 0.12, 0.22 ], [ 0.02, 0.105 ], [ 0.09, 0.075 ], [ 0.15, 0.078 ], [ 0.3, 0.12 ], [ 0.47, 0.15 ], [ 0.6, 0.13 ], [ 0.58, 0.05 ], [ 0.52, 0 ] ] }, at: [ 0, 0, 0 ], turn: [ 0, 0, Math.PI / 2 ] } as Placed, { form: hoop( 0.085, 0.024 ), at: [ 0, 0.11, 0 ], turn: [ Math.PI / 2, 0, 0 ] } );
const { cut: _cut, ...FIELDSTONE } = { cut: 0, ...solid( { surface: 'clayPlaster', skin: { ...SAVANNA_MUD.skin, beds: [ [ 0.24, 0.17, 0.115 ], [ 0.2, 0.135, 0.09 ], [ 0.28, 0.2, 0.14 ] ] } }, 0.014, 0.03 ) };
const FOOTSTONE: Finial = finial( FIELDSTONE, 0.5, { form: { kind: 'ball', size: [ 0.46, 0.62, 0.4 ] }, at: [ 0, 0.2, 0 ] } );
const HATCH = { set: 0.03, shutters: undefined, door: { ...OPENINGS.door.door, board: boards( 0.03, 0.2 ), ledge: boards( 0.03, 0.08 ), straps: 0 } } as OpeningKit;
/** A door like a keyhole in a frame of mud: broad where the shoulders go through, narrow at the feet. */
const keyhole = ( o: number ): Point[] => { const right: Point[] = [ ...sharp( [ 0.27 + o, - 0.02 ], [ 0.27 + o, 0.62 ] ), ...Array.from( { length: 13 }, ( _, k ): Point => { const a = - 0.72 + k / 12 * ( Math.PI / 2 + 0.72 ); return [ ( 0.43 + o ) * Math.cos( a ), 1.02 + ( 0.43 + o ) * Math.sin( a ) ]; } ) ]; return [ ...right, ...right.map( ( [ x, y ] ): Point => [ - x, y ] ).reverse().slice( 1 ) ]; }, keyPlate = ( o: number, thick: number, z: number, less = false ): Placed => ( { form: { kind: 'sawn', line: keyhole( o ), thick }, at: [ 0, 0, z ], less } );
const KEYHOLE: Finial = finial( solid( PALE_MUD, 0.014, 0.05 ), 1.9, keyPlate( 0.2, 0.56, 0.16 ), keyPlate( 0, 0.9, 0.5, true ) );
const RIM: Finial = finial( solid( PALE_MUD, 0.012, 0.02 ), 0.26, turned( [ [ - 0.16, 0 ], [ - 0.16, 0.42 ], [ 0.02, 0.33 ], [ 0.18, 0.3 ], [ 0.24, 0.27 ], [ 0.23, 0.2 ], [ 0.05, 0.17 ], [ 0.05, 0 ] ] ) );
const ARROWED: Shaped = { as: 'shaped', looks: [ PALE_MUD ], relief: { as: 'spears', count: 19, up: 9, high: 0.13, wide: 0.15 } };
/** Tufts of long grass, pressed flat by a net of ropes; three thick skirts of it at the foot. */
const GRASSED: Rows = { as: 'rows', piece: { as: 'tuft', of: { ...TRIBE.thatch.tuft, blades: 150, stalks: 110, cut: undefined }, thick: 0.09 }, long: 1.05, wide: 0.1, shows: 0.16, variants: 6, skirt: { rows: 3, shows: 0.26, lean: 0.2 }, net: { look: TWINE, thick: 0.02, apart: 0.24, off: 0.21, aslant: false, from: 0.85 } };
/** What one sees of a room through its low door. */
const DARK_EARTH = { ...SAVANNA_MUD, skin: { ...SAVANNA_MUD.skin, beds: [ [ 0.05, 0.043, 0.036 ] ] } } as typeof SAVANNA_MUD;
/** the dark of the room, which stands before the strokes on the shell and behind the lip of its door */
const KEYHOLE_DARK: Finial = finial( solid( DARK_EARTH ), 1.9, keyPlate( 0.05, 0.05, 0.39 ) );
const MAT_DOOR: Finial = { as: 'finial', high: 0.86, of: { ...solid( DARK_EARTH ), form: { kind: 'sawn', thick: 0.05, line: [ ...sharp( [ - 0.6, 0 ], [ 0.6, 0 ] ), ...Array.from( { length: 15 }, ( _, k ): Point => { const a = Math.PI * k / 14; return [ 0.62 * Math.cos( a ), 0.1 + 0.76 * Math.sin( a ) ]; } ) ] } } };
/** Granite that splits into slabs of a hand's height, laid dry. */
const { rubble } = EUROPE_MASONRIES, GRANITE: Block = { ...rubble.bands[ 0 ].corners!.block, size: [ 0.3, 0.125, 0.24 ], edge: [ 0.004, 0.012 ], surface: 'drystone', skin: { ...rubble.bands[ 0 ].corners!.block.skin, beds: [ [ 0.3, 0.275, 0.24 ], [ 0.25, 0.225, 0.195 ], [ 0.35, 0.32, 0.275 ], [ 0.27, 0.22, 0.17 ] ] } };
const DRY: Masonry = { ...rubble, bands: [ { name: 'dry stone', block: GRANITE, bed: { ...rubble.bands[ 0 ].bed, surface: 'drystone', skin: { ...rubble.bands[ 0 ].bed.skin, beds: [ [ 0.05, 0.043, 0.036 ] ] } } as Block, joint: 0.005, back: 0.035, loose: [ 0.003, 0.012, 0.02 ], variants: 26, older: 0.25, batter: 0.5, stones: { long: [ 0.6, 0.75, 0.9, 1.05, 1.25, 1.45 ], high: [ 0.115, 0.1, 0.135, 0.12, 0.105, 0.145 ] } } ] }, STRAIGHT: Masonry = { ...DRY, bands: [ { ...DRY.bands[ 0 ], batter: 0 } ] };
const EARTHEN = { bars: { other: PEELED, toron: PEELED }, posts: { other: PEELED, knot: KNOT, footstone: FOOTSTONE, keyhole: KEYHOLE, 'keyhole dark': KEYHOLE_DARK, rim: RIM, 'mat door': MAT_DOOR, palisade: { ...PEELED, wood: 'sawnPine' } }, roofs: { other: STRAW_HAT }, openings: { hatch: HATCH }, panels: HOUSE_PAINT } as const satisfies Partial<OthersKit>;

// ---- Korea
type Coats = Parameters<typeof lacquered>[ 0 ];
const oiled = ( beds: Coats ): Finish => ( { ...COATED, layers: lacquered( beds, { gesso: 0, lacquer: 0.02, dull: 0.4, rough: 0.42 } ) } );
/** The dark red of a palace's posts, the green of all that is over them. */
const RUSSET = oiled( [ [ 0.115, 0.03, 0.018 ], [ 0.1, 0.026, 0.016 ], [ 0.13, 0.036, 0.021 ] ] ), VERDURE = oiled( [ [ 0.05, 0.13, 0.085 ], [ 0.043, 0.115, 0.076 ], [ 0.058, 0.145, 0.095 ] ] );
/** Stones out of a brook in courses of red mud, nearly as much of it as of them; the same closer together under a house. */
const BROOK: Rough = { ...rubble.bands[ 0 ].rough!, colours: [ [ [ 0.2, 0.18, 0.155 ], [ 0.25, 0.225, 0.195 ] ], [ [ 0.15, 0.145, 0.135 ], [ 0.19, 0.18, 0.165 ] ], [ [ 0.28, 0.215, 0.15 ], [ 0.23, 0.17, 0.115 ] ], [ [ 0.31, 0.29, 0.255 ], [ 0.27, 0.25, 0.22 ] ] ], knocked: [ 0.26, 0.3 ], round: 0.03, breaks: 1 };
const inMud = ( beds: Colour[], joint: number, more: Partial<Masonry[ 'bands' ][ number ]> = {} ): Masonry => { const [ band ] = rubble.bands, bed = band.bed as Block; return { ...rubble, bands: [ { ...band, name: 'stone in mud', rough: BROOK, bed: { ...bed, grit: undefined, skin: { ...bed.skin, beds } } as Block, joint, back: 0.012, corners: undefined, ...more } ] }; };
const LANE = inMud( [ [ 0.31, 0.175, 0.09 ], [ 0.275, 0.152, 0.077 ], [ 0.345, 0.2, 0.106 ] ], 0.034, { stones: { long: [ 0.8, 1, 1.2, 1.45 ], high: [ 0.16, 0.13, 0.19 ] } } ), FOOT = inMud( [ [ 0.26, 0.21, 0.15 ], [ 0.22, 0.175, 0.125 ] ], 0.013, { name: 'stone of the foot', stones: { long: [ 0.8, 1.05, 1.35, 1.7 ], high: [ 0.19, 0.15, 0.22 ] } } );
/** Grey tiles with a round plug of lime in the end of every row, which keeps the wind out of it: the white beads along an eave. It is a band over a joint, pushed one tile down, so all but the lowest are inside the tile below. */
const PLUGGED: TileSet = ( () => {

	const { grey: { set } } = ROOFS, { long, radius } = set.row, wide = 0.04, x = wide / 2 - long;
	return { ...set, joint: { wide, of: { ...solid( WHITE_LIME, 0.006, 0.003 ), form: { kind: 'joined', soft: 0.002, of: [ { form: { kind: 'turned', line: [ [ x - 0.026, 0 ], [ x - 0.022, 0.026 ], [ x - 0.01, 0.045 ], [ x + 0.004, radius - 0.002 ], [ x + 0.016, radius - 0.004 ], [ x + 0.016, 0 ] ] }, at: [ 0, - radius, 0 ] } ] } } } };

} )();
const { house: PAPERED } = JAPAN.garden, KOREAN: HouseKit = ( () => {

	const base = plainly( inWood( HOUSES.framed, woodOf( 'pine' ) ) ), foot = FOOT;
	return { ...base, roof: { ...ROOFS.grey, set: PLUGGED, beasts: undefined, ridge: { ...ROOFS.grey.ridge!, ends: undefined }, wood: wooden( ROOFS.grey.wood, woodOf( 'pine' ) ) }, walls: { as: 'skins', front: limed( WALLS.white.skin ), thick: 0.08 }, below: { as: 'skins', front: limed( WALLS.white.skin ), thick: 0.08 }, joinery: { ...PAPERED.joinery, paper: PAPERED.joinery.paper && { ...PAPERED.joinery.paper, surface: 'whitePaper' }, lattice: 'grid', leaf: 2.7 }, cap: CAPS.grey, ground: { ...base.ground, face: foot },
		named: { ...base.named, lane: { walls: LANE }, chimney: { walls: LANE }, hearth: { walls: foot } } };

} )();
/** Rice straw, new every autumn, combed smooth: pale from its heads to its butts, with only a narrow band at the ridge. */
const RICE = ( () => { const { straw } = COVERS, gold = ( of: typeof straw.of ) => ( { ...of, laths: 0.11, tuft: { ...of.tuft, blade: 'newStrawLeaf', stalk: 'newStraw', broken: 0.05, stray: 0.014, age: [ 0.02, 0.22 ], tipAge: 0, motley: 0.3 }, uneven: 0.008, aged: 0.02 } as typeof of ); return { ...straw, of: gold( straw.of ), ridge: gold( straw.ridge ), band: 0.42 }; } )();
/** what a farmer has at hand: brown stones in pale mud */
const FARM = inMud( [ [ 0.37, 0.27, 0.165 ], [ 0.33, 0.24, 0.145 ], [ 0.41, 0.305, 0.19 ] ], 0.022, { rough: { ...BROOK, colours: [ [ [ 0.3, 0.22, 0.14 ], [ 0.36, 0.27, 0.175 ] ], [ [ 0.23, 0.17, 0.115 ], [ 0.28, 0.21, 0.14 ] ], [ [ 0.35, 0.29, 0.21 ], [ 0.3, 0.25, 0.18 ] ] ] }, stones: { long: [ 0.8, 1, 1.25, 1.5 ], high: [ 0.13, 0.1, 0.16 ] } } );
const COTTAGE: HouseKit = { ...KOREAN, named: { ...KOREAN.named, lane: { walls: FARM }, chimney: { walls: FARM } }, roof: { ...KOREAN.roof, cover: { cover: RICE } }, walls: { as: 'skins', front: limed( KOREAN_CLAY.skin ), thick: 0.08 }, below: { as: 'skins', front: limed( KOREAN_CLAY.skin ), thick: 0.08 } };
/** the same grey clay where the air is drier: hardly any lichen on it */
const DRIER = { clay: 'cleanClay' } as const;
const PAINTED_HALL: HouseKit = ( () => {

	const { palace } = HOUSES;
	return { ...palace, roof: { ...ROOFS.grey, wood: { ...wooden( ROOFS.grey.wood, VERDURE ), post: wooden( ROOFS.grey.wood, RUSSET ).post } }, sets: { ...palace.sets, arm: VERDURE, block: VERDURE }, joinery: { ...joined( palace.joinery, VERDURE ), lattice: 'lantern' }, ground: { ...HOUSES.stone.ground, plinth: palace.ground.plinth }, trim: { board: true } };

} )();

// ---- the American west
const hue = ( name: keyof typeof HUES, gone = 0.1 ) => painted( HUES[ name ], gone ), lap = ( name: keyof typeof HUES, gone?: number, shows = 0.135 ): Cladding => ( { as: 'skins', front: { ...clapboards( hue( name, gone ), shows ), name: `${ name } clapboard` }, back: INNER } );
const INNER: Lines = { as: 'lines', name: 'inner board', timber: boards( 0.02, 0.22 ), thick: 0.02, shows: 0.22, most: 3.4, older: 0.12, variants: 5 }, SHOW: Lines = { ...INNER, name: 'weathered board', level: true, lean: 0.014, shows: 0.15, timber: boards( 0.02, 0.185 ), variants: 8, older: 0.2 }, UPRIGHT: Lines = { ...INNER, name: 'barn board', timber: { ...boards( 0.024, 0.2 ), coat: hue( 'brick', 0.22 ) }, thick: 0.024, shows: 0.203, most: 4.2, variants: 8, older: 0.16 }, STAVE: Lines = { ...INNER, name: 'stave', timber: boards( 0.05, 0.13 ), thick: 0.05, shows: 0.132, most: 4, variants: 8, older: 0.2 };
const trimmed = ( name: keyof typeof HUES, gone = 0.08 ): CoatedTimber => ( { ...BOARD, coat: hue( name, gone ) } ), TRIM = trimmed( 'white' ), ZINC: Omit<Carved, 'form'> = { ...painted( HUES.dark ), ...bright( TONES.zinc, { gone: 0.24, flake: 0.02, length: 0.2, rubbed: 0.4 } ), fine: 0.012 }, IRON: CoatedTimber = { ...BOARD, coat: ZINC };
const PANE = { surface: 'glass', thick: 0.003, dust: 0.7, bow: 0.0012 }, sash = ( panes: Sash[ 'panes' ], wood: CoatedTimber, more: Partial<Sash> = {} ): Sash => ( { as: 'sash', casing: { wood, broad: 0.11, thick: 0.024 }, sash: { wood, broad: 0.055, thin: 0.022, deep: 0.035 }, panes, glass: PANE, ...more } );
/** Turned on a lathe: square where it is nailed at its foot and its head, between them a vase, rings, a long taper. */
const TURNED: Finial = finial( hue( 'white', 0.14 ), 2.7, { form: { kind: 'box', size: [ 0.13, 0.62, 0.13 ] }, at: [ 0, 0.31, 0 ] }, { form: { kind: 'box', size: [ 0.13, 0.42, 0.13 ] }, at: [ 0, 2.49, 0 ] }, turned( [ [ 0.6, 0 ], [ 0.6, 0.05 ], [ 0.64, 0.062 ], [ 0.68, 0.05 ], [ 0.72, 0.038 ], [ 0.78, 0.056 ], [ 0.9, 0.062 ], [ 1.05, 0.05 ], [ 1.15, 0.038 ], [ 1.18, 0.056 ], [ 1.21, 0.038 ], [ 1.4, 0.05 ], [ 1.9, 0.044 ], [ 2.1, 0.036 ], [ 2.14, 0.056 ], [ 2.18, 0.036 ], [ 2.22, 0.056 ], [ 2.3, 0.05 ], [ 2.3, 0 ] ] ) );
/** Sawn from an inch board with a fine blade, a pair of them back to back at the head of a post. */
const FRET: Finial = { as: 'finial', high: 0.42, of: { ...hue( 'white', 0.14 ), form: { kind: 'sawn', thick: 0.028, line: [ - 1, 1 ].flatMap( ( e ) => { const half: Point[] = [ [ 0.02, 0 ], [ 0.075, 0.02 ], [ 0.1, 0.09 ], [ 0.08, 0.15 ], [ 0.12, 0.2 ], [ 0.19, 0.2 ], [ 0.22, 0.26 ], [ 0.2, 0.31 ], [ 0.26, 0.345 ], [ 0.38, 0.35 ], ...sharp( [ 0.42, 0.42 ] ) ]; return ( e > 0 ? half : [ ...half ].reverse() ).map( ( [ x, y ] ): Point => [ e * x, y ] ); } ), holes: [ - 1, 1 ].map( ( e ) => Array.from( { length: 9 }, ( _, k ): Point => { const a = 2 * Math.PI * k / 9; return [ e * 0.14 + 0.032 * Math.cos( a ), 0.29 + 0.032 * Math.sin( a ) ]; } ) ) } } };
/** Under a moulding: seen from the side a scroll, along x out of the wall. */
const SCROLL: Finial = { as: 'finial', high: 0.42, of: { ...hue( 'white' ), form: { kind: 'sawn', thick: 0.09, line: [ ...sharp( [ 0, 0 ] ), [ 0.05, 0.01 ], [ 0.075, 0.07 ], [ 0.06, 0.13 ], [ 0.09, 0.2 ], [ 0.15, 0.24 ], [ 0.21, 0.32 ], ...sharp( [ 0.22, 0.42 ], [ 0, 0.42 ] ) ] } } };
const signs = Object.fromEntries( ( [ [ 'ASSAY OFFICE', 0.55, HUES.cream, HUES.dark, 4.8 ], [ 'LAZY ELK SALOON', 0.6, HUES.dark, HUES.gold, 4.7 ], [ 'BARBER', 0.5, HUES.white, HUES.brick, 2.7 ], [ 'SALOON', 0.56, HUES.white, HUES.brick, 2.9 ], [ 'DRY GOODS & FEED', 0.62, HUES.green, HUES.cream, 6.6 ] ] as const ).map( ( [ text, high, ground, ink, long ] ) => { const { of } = lettered( painted( ground, 0.05 ), text, high, ground[ 0 ], ink[ 0 ], long ); return [ `sign ${ text }`, { as: 'finial', of, high } satisfies Finial ]; } ) );
/** The wheel of a wind pump: blades bent and set aslant between two rings, an arm to every third. */
const WINDWHEEL: Finial = ( () => {

	const n = 18, R = 1.25, blade = ( a: number ): Placed => ( { form: { kind: 'sawn', thick: 0.02, straight: true, line: [ [ - 0.085, 0.42 ], [ 0.085, 0.42 ], [ 0.19, R ], [ - 0.19, R ] ] }, at: [ 0, R, 0 ], turn: [ 0, 0.6, a ] } );
	return finial( { ...ZINC, edge: 0.001, fine: 0.006 }, 2.5, ...Array.from( { length: n }, ( _, k ) => blade( 2 * Math.PI * k / n ) ), { form: hoop( 0.98, 0.014 ), at: [ 0, R, 0 ] }, { form: hoop( 0.46, 0.014 ), at: [ 0, R, 0 ] }, ...Array.from( { length: 6 }, ( _, k ): Placed => ( { form: { kind: 'box', size: [ 2 * 1.02, 0.03, 0.03 ] }, at: [ 0, R, - 0.05 ], turn: [ 0, 0, Math.PI * k / 6 ] } ) ), { form: { kind: 'turned', line: [ [ - 0.12, 0 ], [ - 0.12, 0.1 ], [ 0.12, 0.1 ], [ 0.12, 0 ] ] }, at: [ 0, R, - 0.05 ], turn: [ 0, Math.PI / 2, 0 ] } );

} )(), VANE: Finial = { as: 'finial', high: 0.85, of: { ...ZINC, form: { kind: 'sawn', thick: 0.008, straight: true, line: [ [ 0, 0.3 ], [ 0.25, 0.42 ], [ 0.35, 0.08 ], [ 1.35, 0 ], [ 1.2, 0.42 ], [ 1.35, 0.85 ], [ 0.35, 0.78 ], [ 0.25, 0.48 ], [ 0, 0.55 ] ] } } };
const SHINGLED: RoofKit = { cover: { ...COVERS.shingle, piece: { wood: SHINGLE_WOOD } } as RoofKit[ 'cover' ], rafter: { wood: boards( 0.12, 0.05 ), apart: 0.6, wide: 0.05 }, verge: trimmed( 'white', 0.14 ) }, POLE_ROOF: RoofKit = { ...SHINGLED, verge: undefined };
/** Waves of sheet iron nailed on laths. */
const CORRUGATED: RoofKit = { cover: { as: 'skin', kit: { cover: { as: 'lines', name: 'waved iron', thick: 0.022, shows: 0.61, most: 2.4, older: 0.24, variants: 6, member: [ strip( IRON_SHEET, [ ...Array.from( { length: 34 }, ( _, k ): Point => [ - 0.011 + 0.0095 * Math.cos( 2 * Math.PI * k / 4 ), 0.68 * k / 33 ] ), ...Array.from( { length: 34 }, ( _, k ): Point => [ - 0.0125 + 0.0095 * Math.cos( 2 * Math.PI * ( 33 - k ) / 4 ), 0.68 * ( 33 - k ) / 33 ] ) ], undefined, 0.001, { fine: 0.012, along: 0.1 } ) ] } } }, rafter: { wood: boards( 0.09, 0.05 ), apart: 0.75, wide: 0.05 } };
const PLANKS: FloorKit = { joists: { timber: boards( 0.12, 0.06 ), apart: 0.7, drop: 0 }, cover: { as: 'lines', name: 'plank', timber: boards( 0.045, 0.24 ), thick: 0.045, shows: 0.248, most: 3.6, older: 0.22, variants: 8 }, trim: boards( 0.15, 0.03 ) };
const SPINDLES: RailKit = { hand: { ...trimmed( 'white', 0.14 ), size: [ 1, 0.06, 0.09 ] }, posts: { timber: { ...trimmed( 'white', 0.14 ), size: [ 1, 0.09, 0.09 ] }, every: 2.4 }, bars: { timber: { ...trimmed( 'white', 0.14 ), size: [ 1, 0.035, 0.035 ] }, apart: 0.13, from: 0.09, under: 0.05 }, lines: { member: [ strip( hue( 'white', 0.14 ), oblong( - 0.025, 0.025, - 0.02, 0.02 ) ) ], at: [ 0.09 ] } };
const { bell: BELL } = EUROPE_METALS, BRONZE: Finial = finial( { ...( BELL.body as Carved ), fine: 0.008 }, 0.78, turned( [ [ 0, 0.38 ], [ 0.05, 0.362 ], [ 0.15, 0.288 ], [ 0.33, 0.225 ], [ 0.55, 0.196 ], [ 0.622, 0.172 ], [ 0.64, 0.08 ], [ 0.78, 0.05 ], [ 0.78, 0 ], [ 0.6, 0 ], [ 0.55, 0.14 ], [ 0.2, 0.236 ], [ 0.02, 0.34 ] ] ), turned( [ [ - 0.06, 0 ], [ - 0.06, 0.03 ], [ 0.05, 0.05 ], [ 0.1, 0.02 ], [ 0.6, 0.015 ], [ 0.6, 0 ] ] ) ), { cross: STONE_CROSS } = EUROPE_LISTS.minster.posts as Record<string, Finial>, IRON_CROSS: Finial = { ...STONE_CROSS, of: { ...( STONE_CROSS.of as Carved ), ...hue( 'dark', 0.05 ), form: ( STONE_CROSS.of as Carved ).form } };
const LIMED: MudKit = { ...SOFT, look: ADOBE_WHITE, swells: [ { long: 1.6, high: 0.02 }, { long: 0.45, high: 0.006 } ], lean: 0.02, round: 0.07, head: 0.14, sunk: 0.5 }, HOLLOW = EUROPE_LISTS.tuscan.roofs!.other!;
/** The same where a wall's head is drawn as a line. */
const WASHED: MudKit = { ...LIMED, drawn: true, head: 0.09, round: 0.05 };
const batwings: Swinging = { as: 'swinging', casing: { wood: TRIM, broad: 0.13, thick: 0.026 }, wood: trimmed( 'cream', 0.14 ), slat: trimmed( 'cream', 0.14 ), foot: 0.5, high: 1.15, ajar: 0.24 };
const sliding = ( shove: number, leaves: 1 | 2, cross: Braced[ 'cross' ] ): Braced => ( { as: 'braced', leaves, board: { ...boards( 0.024, 0.19 ), coat: hue( 'brick', 0.2 ) } as CoatedTimber, border: TRIM, broad: 0.16, cross, shove } );
const STRAP: Carved = { ...EUROPE_METALS.hinge.strap, form: { kind: 'sawn', straight: true, thick: 0.005, line: [ [ 0, - 0.024 ], [ 0.8, - 0.018 ], [ 0.88, 0 ], [ 0.8, 0.018 ], [ 0, 0.024 ] ] } };
const PLANK_DOOR = { frame: { wood: { ...boards( 0.08, 0.09 ) }, broad: 0.09, deep: 0.1 }, set: 0.03, door: { ...OPENINGS.door.door, strap: STRAP, board: boards( 0.03, 0.2 ), ledge: boards( 0.03, 0.1 ), straps: 2 } } as OpeningKit, ROOM_DOOR = { ...PLANK_DOOR, set: 0.3 } as OpeningKit;
const TOWN = kit( { other: { as: 'skins', front: SHOW, back: INNER }, 'front bare': { as: 'skins', front: SHOW, back: INNER }, 'front red': lap( 'brick', 0.12 ), 'front white': lap( 'white', 0.1, 0.115 ), 'front ochre': lap( 'ochre', 0.12 ), barn: { as: 'skins', front: UPRIGHT, back: { ...INNER, name: 'barn inside' } }, lantern: lap( 'white', 0.1, 0.1 ), tank: { as: 'skins', front: STAVE, thick: 0.11 }, pad: rubbleOf() }, {
	roofs: { other: SHINGLED, porch: POLE_ROOF }, floors: { other: PLANKS, deck: { ...PLANKS, trim: undefined } }, rails: { other: SPINDLES }, flights: { other: { wood: { tread: boards( 0.045, 0.28 ), string: boards( 0.2, 0.05 ), nose: 0.03 } } },
	posts: { other: BOARD, 'turned post': TURNED, fretwork: FRET, 'cornice bracket': SCROLL, stump: BOARD, 'rough post': PEELED, leg: { ...BOARD, broad: ADZED, narrow: ADZED } as CoatedTimber, windwheel: WINDWHEEL, vane: VANE, knob: { as: 'finial', high: 0.5, of: { ...hue( 'white' ), form: { kind: 'turned', line: [ [ - 0.2, 0 ], [ - 0.2, 0.09 ], [ 0.1, 0.07 ], [ 0.16, 0.12 ], [ 0.28, 0.16 ], [ 0.4, 0.1 ], [ 0.5, 0 ] ] } } }, ...signs },
	bars: { other: BOARD, cornice: TRIM, trim: TRIM, rough: PEELED, iron: IRON, pipe: IRON, plate: BOARD }, openings: { sashwindow: sash( [ 2, 4 ], TRIM, { slides: true } ), shopwindow: sash( [ 2, 2 ], TRIM ), glassdoor: sash( [ 2, 2 ], trimmed( 'green', 0.1 ), { kicks: 0.4, casing: { wood: TRIM, broad: 0.11, thick: 0.024 } } ), batwings, plankdoor: PLANK_DOOR, slidingdoors: sliding( 0.42, 2, 'x' ), haydoor: sliding( 0, 1, 'z' ), slats: { set: 0.02, louvres: OPENINGS.louvres.louvres } as OpeningKit }, cords: { hoop: { look: IRON_HOOP } },
} );

// ---- the north
const rounded = ( x: number, y: number, r: number, n = 10 ): Point[] => Array.from( { length: n }, ( _, k ): Point => { const a = 2 * Math.PI * k / n; return [ x + r * Math.cos( a ), y + r * Math.sin( a ) ]; } ), both = ( half: readonly Point[] ): Point[] => [ ...half, ...half.filter( ( [ x ] ) => x > 1e-4 ).reverse().map( ( [ x, y ] ): Point => [ - x, y ] ) ];
/** Shingles on what is round: cleft from aspen, stepped at the foot like a stair, so that rain leaves by the point. */
const SCALED: Rows = { as: 'rows', piece: { as: 'shingle', of: SHINGLE_WOOD, thick: 0.014, line: [ [ - 0.2, - 0.012 ], [ - 0.2, 0.012 ], [ - 0.175, 0.012 ], [ - 0.175, 0.028 ], [ - 0.15, 0.028 ], [ - 0.15, 0.046 ], [ 0.2, 0.046 ], [ 0.2, - 0.046 ], [ - 0.15, - 0.046 ], [ - 0.15, - 0.028 ], [ - 0.175, - 0.028 ], [ - 0.175, - 0.012 ] ] }, long: 0.4, wide: 0.1, shows: 0.17, variants: 6 };
const NECK: Cladding = { as: 'skins', front: { ...INNER, name: 'neck shingle', timber: { ...SHINGLE_WOOD, size: [ 1, 0.014, 0.11 ] }, thick: 0.014, shows: 0.112, most: 0.3, variants: 6 } }, GREY_BOARDS: Cladding = { as: 'skins', front: { ...INNER, name: 'grey board', timber: { ...BOARD, wood: 'aspen', end: 'aspenEnd', size: [ 1, 0.03, 0.2 ] }, thick: 0.03, shows: 0.2, most: 3.6, variants: 6 } };
const PLANKED: RoofKit = { cover: { as: 'skin', kit: { cover: { ...INNER, name: 'roof board', timber: { ...BOARD, wood: 'aspen', end: 'aspenEnd', size: [ 1, 0.035, 0.21 ] }, thick: 0.035, shows: 0.212, most: 5, older: 0.24, variants: 8 } } }, rafter: { wood: PEELED, apart: 0.8, wide: 0.1 }, verge: { ...BOARD, wood: 'aspen', end: 'aspenEnd', size: [ 1, 0.03, 0.2 ] } };
/** A cross with three bars, the lowest aslant. */
const THREE_BARRED = ( look: Omit<Carved, 'form'>, thick = 0.035 ): Finial => { const rod = ( l: number, x: number, y: number, a = 0 ): Placed => ( { form: { kind: 'box', size: [ l, thick, thick ] }, at: [ x, y, 0 ], turn: [ 0, 0, a ] } ); return finial( { ...look, fine: 0.01 }, 1, rod( 1.05, 0, 0.475, Math.PI / 2 ), rod( 0.24, 0, 0.86 ), rod( 0.52, 0, 0.7 ), rod( 0.28, 0, 0.4, - 0.5 ), ...[ [ - 0.26, 0.7 ], [ 0.26, 0.7 ], [ 0, 0.99 ] ].map( ( [ x, y ] ): Placed => ( { form: { kind: 'ball', size: [ 1.7 * thick, 1.7 * thick, 1.7 * thick ] }, at: [ x, y, 0 ] } ) ) ); };
const FAT_POST: Finial = finial( painted( HUES.white, 0.2 ), 2.2, turned( [ [ 0, 0 ], [ 0, 0.075 ], [ 0.42, 0.075 ], [ 0.47, 0.045 ], [ 0.52, 0.09 ], [ 0.57, 0.05 ], [ 0.7, 0.085 ], [ 0.95, 0.105 ], [ 1.2, 0.085 ], [ 1.36, 0.05 ], [ 1.41, 0.09 ], [ 1.46, 0.045 ], [ 1.52, 0.075 ], [ 2.2, 0.075 ], [ 2.2, 0 ] ] ) );
const LOGGED = { ...EUROPE_ROUGH.logs, joint: undefined, tuft: undefined }, ICON = painted( HUES.white, 0.12 ), petals = ( x: number, y: number, r: number, n: number, from = 0, to = 2 * Math.PI ): Stroke[] => Array.from( { length: n }, ( _, k ): Stroke => { const a = from + ( to - from ) * ( n > 1 ? k / ( n - ( to - from > 6 ? 0 : 1 ) ) : 0 ); return { line: [ [ x + 0.28 * r * Math.cos( a ), y + 0.28 * r * Math.sin( a ) ], [ x + r * Math.cos( a ), y + r * Math.sin( a ) ] ], wide: 0.2 * r, high: 0.006, swell: 'round', paint: [ [ 1, 1 ] ] }; } );
/** The board over a window, under it: sawn, with a sun and rays laid on in white over blue. */
const CROWNED: Sash[ 'over' ] = { wide: 0.98, of: { ...ICON, fine: 0.005, form: { kind: 'sawn', thick: 0.035, line: both( [ [ 0, 0.46 ], [ 0.035, 0.4 ], [ 0.1, 0.35 ], [ 0.2, 0.33 ], [ 0.27, 0.27 ], [ 0.29, 0.2 ], [ 0.37, 0.2 ], [ 0.43, 0.23 ], [ 0.49, 0.2 ], [ 0.5, 0.13 ], [ 0.44, 0.1 ], [ 0.54, 0.09 ], [ 0.54, 0.03 ], [ 0.5, 0 ] ] ), holes: [ rounded( - 0.41, 0.155, 0.022 ), rounded( 0.41, 0.155, 0.022 ) ] }, carved: [ { on: 'front', ground: 0, paints: [ { colour: HUES.blue[ 0 ] }, { colour: HUES.white[ 0 ] } ], of: [ ...petals( 0, 0.13, 0.17, 9, 0, Math.PI ), ...[ 0.045, 0.012 ].map( ( y ): Stroke => ( { line: [ [ - 0.52, y ], [ 0.52, y ] ], straight: true, wide: 0.012, high: 0.008, paint: [ [ 1, 1 ] ] } ) ), ...[ - 1, 1 ].map( ( e ): Stroke => ( { line: [ [ e * 0.28, 0.24 ], [ e * 0.18, 0.29 ], [ e * 0.08, 0.31 ], [ 0, 0.38 ] ], wide: 0.018, high: 0.007, paint: [ [ 1, 1 ] ] } ) ) ] } ] } };
const APRON: Sash[ 'under' ] = { wide: 0.98, of: { ...ICON, fine: 0.005, form: { kind: 'sawn', thick: 0.03, line: both( [ [ 0, - 0.24 ], [ 0.05, - 0.19 ], [ 0.13, - 0.17 ], [ 0.17, - 0.11 ], [ 0.25, - 0.15 ], [ 0.33, - 0.1 ], [ 0.41, - 0.19 ], [ 0.48, - 0.1 ], [ 0.49, 0.02 ] ] ), holes: [ rounded( 0, - 0.1, 0.024 ), rounded( - 0.25, - 0.075, 0.016 ), rounded( 0.25, - 0.075, 0.016 ) ] }, carved: [ { on: 'front', ground: 0, paints: [ { colour: HUES.blue[ 0 ] }, { colour: HUES.white[ 0 ] } ], of: [ { line: [ [ - 0.47, - 0.02 ], [ 0.47, - 0.02 ] ], straight: true, wide: 0.016, high: 0.007, paint: [ [ 1, 1 ] ] }, ...petals( 0, - 0.1, 0.075, 8 ) ] } ] } };
const FRAMED_WINDOW: Sash = { as: 'sash', casing: { wood: trimmed( 'white', 0.12 ), broad: 0.13, thick: 0.05 }, sash: { wood: trimmed( 'white', 0.12 ), broad: 0.05, thin: 0.026, deep: 0.04 }, panes: [ 2, 3 ], glass: PANE, set: 0.02, over: CROWNED, under: APRON, leaves: { wood: trimmed( 'blue', 0.14 ), ledge: trimmed( 'white', 0.14 ) } };
/** Linden sawn with a fine blade: along the edge of a gable, under an eave, the board that hangs from the point like a towel. */
const VERGE_LACE: Lace = { as: 'lace', of: ICON, thick: 0.025, wide: 0.24, edge: [ [ 0, 0.17 ], [ 0.1, 0.2 ], [ 0.2, 0.27 ], [ 0.3, 0.27 ], [ 0.38, 0.22 ], [ 0.5, 0.33 ], [ 0.62, 0.22 ], [ 0.7, 0.27 ], [ 0.8, 0.27 ], [ 0.9, 0.2 ], [ 1, 0.17 ] ], holes: [ [ [ 0.5, 0.1 ], [ 0.6, 0.15 ], [ 0.5, 0.2 ], [ 0.4, 0.15 ] ], [ [ 0.12, 0.09 ], [ 0.18, 0.13 ], [ 0.12, 0.17 ], [ 0.06, 0.13 ] ] ] }, EAVE_LACE: Lace = { as: 'lace', of: ICON, thick: 0.022, wide: 0.17, edge: [ [ 0, 0.09 ], [ 0.14, 0.12 ], [ 0.2, 0.17 ], [ 0.35, 0.18 ], [ 0.5, 0.23 ], [ 0.65, 0.18 ], [ 0.8, 0.17 ], [ 0.86, 0.12 ], [ 1, 0.09 ] ], holes: [ [ [ 0.5, 0.07 ], [ 0.6, 0.11 ], [ 0.5, 0.15 ], [ 0.4, 0.11 ] ] ] };
const TOWEL: Finial = { as: 'finial', high: 1, of: { ...ICON, form: { kind: 'sawn', thick: 0.03, line: both( [ [ 0, 0 ], [ 0.045, 0.07 ], [ 0.1, 0.1 ], [ 0.07, 0.17 ], [ 0.11, 0.24 ], [ 0.13, 0.34 ], [ 0.09, 0.42 ], [ 0.13, 0.5 ], [ 0.13, 0.8 ], [ 0.09, 0.86 ], [ 0.13, 0.94 ], [ 0.13, 1 ] ] ), holes: [ rounded( 0, 0.3, 0.05 ), [ [ 0, 0.52 ], [ 0.06, 0.64 ], [ 0, 0.76 ], [ - 0.06, 0.64 ] ] ] } } };
const YARD_GATE = ( leaves: 1 | 2 ): Braced => ( { as: 'braced', leaves, board: { ...boards( 0.028, 0.17 ), coat: hue( 'sage', 0.2 ) } as CoatedTimber, border: trimmed( 'white', 0.2 ), broad: 0.13, cross: 'z' } );
/** Squared stone gone as white as lime; a moulding, a column, a coat of the same. */
const PALE_STONE: readonly Colour[] = [ [ 0.62, 0.585, 0.5 ], [ 0.57, 0.53, 0.445 ], [ 0.67, 0.635, 0.56 ] ], pale = <T extends { skin: Carved[ 'skin' ] }>( n: T ): T => ( { ...n, skin: { ...n.skin, beds: PALE_STONE } } ), paled = ( { bands, voussoir, ...m }: Masonry ): Masonry => ( { ...m, voussoir: pale( voussoir ), bands: bands.map( ( b ) => ( { ...b, batter: undefined, block: pale( b.block ) } ) ) } );
const WHITE_STONE = paled( EUROPE_MASONRIES.ashlar ), minster = EUROPE_LISTS.minster, white = ( name: string ): Column => { const one = ( minster.posts as Record<string, Column> )[ name ]; return { ...one, look: pale( one.look ), foot: pale( one.foot ), head: pale( one.head ) }; }, moulding = ( { stone, ...n }: Course ): Course => ( { ...n, stone: pale( stone ) } ), BANDS = minster.bands as Record<string, Course>;
/** Sheets joined by standing seams. */
const seamed = ( colours: readonly Colour[], count: number, rough?: number ): Shaped => ( { as: 'shaped', looks: [ domeSheet( colours, rough ) ], relief: { as: 'ribs', count, up: 0, high: 0.02 } } ), LEAD_GREY: readonly Colour[] = [ [ 0.23, 0.24, 0.235 ], [ 0.2, 0.21, 0.205 ] ], GILT: readonly Colour[] = [ [ 0.72, 0.42, 0.09 ], [ 0.68, 0.39, 0.08 ] ];
/** Brick under a coat of lime tinted rose. */
const PLASTERED: Masonry = { ...EUROPE_MASONRIES.brick, bands: EUROPE_MASONRIES.brick.bands.map( ( b ) => ( { ...b, block: { ...b.block, skin: { ...b.block.skin, beds: [ [ 0.56, 0.4, 0.34 ], [ 0.6, 0.47, 0.41 ], [ 0.5, 0.33, 0.27 ] ] } } } ) ) };
/** Domes in two colours: ribs that turn, bands that go up and down, points. */
const dome = ( relief: Shaped[ 'relief' ], ...colours: Array<keyof typeof HUES> ): Shaped => ( { as: 'shaped', looks: colours.map( ( c ) => domeSheet( HUES[ c ], 0.45, 0.05 ) ), relief } );
const PAINTED_BRICK: Course = { ...BANDS.string, stone: painted( HUES.white, 0.1 ), long: 0.5 }, SLIT: OpeningKit = { set: 0.3, back: { look: painted( HUES.dark, 0 ), thick: 0.05 } }, BLIND: OpeningKit = { set: 0.16, back: { look: painted( HUES.brick, 0.06 ), thick: 0.1 } };

export const OTHERS_LISTS = {
	/** logs gone grey, boards, shingles of aspen on all that is round */
	shingled: kit( { other: LOGGED, drum: NECK, 'keel gable': GREY_BOARDS }, { vaults: { other: SCALED }, roofs: { other: PLANKED }, posts: { cross: THREE_BARRED( { ...solid( WINDWHEEL.of as Carved ), ...painted( HUES.dark, 0.3 ) }, 0.07 ), 'porch post': PEELED, other: PEELED }, bars: { other: PEELED, 'keel rim': { ...BOARD, wood: 'aspen', end: 'aspenEnd' } }, openings: { churchwindow: { ...FRAMED_WINDOW, casing: { wood: { ...BOARD, wood: 'aspen', end: 'aspenEnd' }, broad: 0.11, thick: 0.05 }, over: undefined, under: undefined, leaves: undefined }, churchdoor: PLANK_DOOR }, flights: { other: { wood: { tread: boards( 0.05, 0.3 ), string: boards( 0.24, 0.07 ), nose: 0.03 } } }, rails: { other: SPINDLES } } ),
	/** logs, white and blue woodwork */
	izba: kit( { other: LOGGED, gable: { as: 'skins', front: { ...SHOW, name: 'gable board' }, back: INNER } }, { roofs: { other: PLANKED }, posts: { towel: TOWEL, 'porch post': FAT_POST, 'gate post': { ...PEELED, size: [ 1, 0.24, 0.24 ] }, stump: PEELED }, bars: { 'verge lace': VERGE_LACE, 'eave lace': EAVE_LACE, trim: trimmed( 'white', 0.14 ), other: PEELED }, openings: { 'carved window': FRAMED_WINDOW, 'small window': { ...FRAMED_WINDOW, panes: [ 2, 2 ], over: undefined, under: undefined, leaves: undefined }, housedoor: PLANK_DOOR, yardgate: YARD_GATE( 2 ), yarddoor: YARD_GATE( 1 ) }, flights: { other: { wood: { tread: boards( 0.05, 0.28 ), string: boards( 0.22, 0.06 ), nose: 0.03 } } }, rails: { other: SPINDLES }, floors: { other: { ...PLANKS } } } ),
	/** white stone, grey sheets, one gilded cross */
	whitestone: kit( { other: WHITE_STONE }, { copings: { other: null }, vaults: { other: seamed( LEAD_GREY, 14 ), apse: seamed( LEAD_GREY, 12 ), leads: seamed( LEAD_GREY, 5 ) }, roofs: { other: EUROPE_LISTS.minster.roofs!.other! }, posts: { column: white( 'column' ), colonnette: white( 'colonnette' ), cross: THREE_BARRED( solid( domeSheet( GILT, 0.3, 0 ) ) ) }, bands: { other: moulding( BANDS.string ), plinth: moulding( BANDS.plinth ) }, openings: { portal: { ...OPENINGS.portal, hood: undefined, orders: OPENINGS.portal.orders.map( ( o ) => ( { ...o, of: { ...o.of, stone: pale( o.of.stone ) } } ) ) } as OpeningKit, slit: SLIT } } ),
	/** brick with white mouldings, every dome in colours of its own */
	coloured: kit( { other: EUROPE_MASONRIES.brick, gallery: PLASTERED, 'keel gable': { as: 'skins', front: laidOn( 'keel coat', { ...ADOBE_WHITE, ...painted( HUES.brick, 0.05 ), marks: [] } as ThinSheet, 0.02, 0.05 ) } }, {
		copings: { other: null }, roofs: { other: { cover: { as: 'skin', kit: { cover: { as: 'lines', name: 'green sheet', thick: 0.02, shows: 0.5, most: 2, variants: 5, member: [ strip( hue( 'green', 0.08 ), [ [ 0, 0 ], [ 0.012, 0 ], [ 0.012, 0.47 ], [ 0.03, 0.48 ], [ 0.03, 0.495 ], [ 0, 0.5 ] ], undefined, 0.001, { fine: 0.03, along: 0.2 } ) ] } } }, rafter: { wood: boards( 0.12, 0.08 ), apart: 0.8, wide: 0.08 } } },
		vaults: { other: seamed( HUES.green, 5 ), porch: dome( { as: 'points', count: 7, up: 8, high: 0.05 }, 'green', 'jade' ), tent: dome( { as: 'points', count: 2, up: 9, high: 0.05 }, 'brick', 'red' ), gold: seamed( GILT, 12, 0.28 ), 'dome a': dome( { as: 'ribs', count: 22, up: 0, high: 0.17 }, 'azure', 'white' ), 'dome b': dome( { as: 'ribs', count: 20, up: 0.5, high: 0.2 }, 'green', 'white' ), 'dome c': dome( { as: 'points', count: 15, up: 11, high: 0.3 }, 'brick', 'green' ), 'dome d': dome( { as: 'folds', count: 14, up: 13, high: 0.1 }, 'brick', 'white' ), 'dome e': dome( { as: 'points', count: 14, up: 11, high: 0.16 }, 'gold', 'green' ), 'dome f': dome( { as: 'ribs', count: 18, up: 0.4, high: 0.12 }, 'green', 'jade' ), 'dome g': dome( { as: 'folds', count: 10, up: 10, high: 0.08 }, 'green', 'gold' ), 'dome h': dome( { as: 'points', count: 12, up: 9, high: 0.2 }, 'gold', 'jade' ) },
		posts: { cross: THREE_BARRED( solid( domeSheet( GILT, 0.3, 0 ) ) ) }, bars: { 'keel rim': TRIM, white: TRIM }, bands: { other: PAINTED_BRICK }, openings: { slit: SLIT, niche: BLIND },
	} ),
	/** sawn boards nailed up, painted on the side of the street */
	frontier: TOWN,
	/** the same under sheets of waved iron */
	ironroofed: { ...TOWN, roofs: { other: CORRUGATED } } as OthersKit,
	/** adobe under lime, hollow tiles */
	mission: kit( { other: LIMED, front: WASHED, bells: WASHED }, { roofs: { other: HOLLOW }, posts: { bell: BRONZE, 'iron cross': IRON_CROSS }, bars: { other: BOARD }, openings: { plankdoor: ROOM_DOOR, deepwindow: { ...sash( [ 2, 3 ], trimmed( 'dark' ), { set: 0.45 } ), casing: { wood: trimmed( 'dark' ), broad: 0.03, thick: 0.004 } } as Sash, churchdoor: { set: 0.55, door: { ...OPENINGS.door.door, strap: STRAP, leaves: 2, straps: 3 } } as OpeningKit } } ),
	/** a gentleman's house: pine, white clay, paper, grey tiles */
	hanok: kit( {}, { framed: madeOf( KOREAN, DRIER ) } ),
	/** a farmer's: clay as it is dug, straw under a net of ropes */
	choga: kit( {}, { framed: madeOf( COTTAGE, DRIER ), nets: { other: null, straw: { look: STRAW_ROPE, thick: 0.022, apart: 0.42, off: - 0.018, aslant: true, upon: RICE } } } ),
	/** a king's hall: dark red posts, green above them, granite */
	throne: kit( {}, { framed: madeOf( PAINTED_HALL, DRIER ) } ),
	/** felt, hides, goat's hair and canvas on poles */
	tent: TENT,
	/** red brown mud painted red, black and white; straw */
	painted: kit( { other: smooth( 'mud', SAVANNA_MUD ), parapet: SOFT, yard: SOFT }, EARTHEN ),
	/** ochre mud, unpainted, on stones */
	granary: kit( { other: smooth( 'ochre mud', PALE_MUD ), fieldstone: STRAIGHT, parapet: { ...SOFT, look: PALE_MUD } }, { ...EARTHEN, panels: { other: null } } ),
	/** one shell of pale mud */
	shell: kit( { other: { ...SOFT, look: PALE_MUD } }, { ...EARTHEN, vaults: { other: ARROWED } } ),
	grass: kit( {}, { ...EARTHEN, vaults: { other: GRASSED, porch: { ...GRASSED, skirt: undefined, net: undefined, wide: 0.1, long: 0.7, piece: { ...GRASSED.piece, of: { ...TRIBE.thatch.tuft, blades: 120, stalks: 90, length: [ 0.66, 0.74 ], cut: undefined } } } as Rows } } ),
	drystone: kit( { other: DRY, tower: { ...DRY, bands: [ { ...DRY.bands[ 0 ], batter: 1.1 } ] }, 'drystone head': STRAIGHT, core: { ...SOFT, look: DARK_EARTH }, chevron: { as: 'slanted', block: { ...GRANITE, size: [ 0.46, 0.1, 0.24 ] }, rows: 2, lean: 0.7 } }, { ...EARTHEN, copings: { other: null }, floors: { earth: { cover: laidOn( 'bare earth', { ...RED_EARTH, waves: [ { long: 3, wide: 2.2, high: 0.03 }, { long: 0.6, wide: 0.5, high: 0.008 } ] }, 0.02, 0.09 ) } } } ),
} as const satisfies Readonly<Record<string, OthersKit>>;
