// What houses are made of: one list for each way of building old China had, over one common stock of parts.
//
// A list says nothing of a house's size or shape ( Houses.ts, Storeys.ts, Gates.ts, Works.ts ), so any of them
// may be laid under any list, and a new material gives a new kind of building as soon as it has a list. Most
// lists are another one with a few entries changed.
import type { MasonryBlock as Block, StructureBuild as Build, Carved, PlasterCoat as Coat, ThinSheet, Timber } from '../../../../packages/render/making.ts';
import { coffered, frameOf, ringOf } from '../../../../packages/render/building.ts';
import { COMMON } from '../Common.ts';
import { type CoatedTimber, type Finish, type Sample, treated } from '../Laying.ts';
import { FIRED, THIN } from '../Making.ts';
import type { Band, Masonry } from '../Masonry.ts';
import type { Rough } from '../Rubble.ts';
import type { Lines, Set, Spread } from '../Skins.ts';
import type { VaultKit } from '../Vaults.ts';
import { COVERS } from '../europe/Coverings.ts';
import { EUROPE_ROOFS } from '../europe/Roofs.ts';
import { BAMBOOS, straight } from './Bamboos.ts';
import { SETS } from './Brackets.ts';
import { BRICKS } from './Bricks.ts';
import { type HouseKit, housed } from './Building.ts';
import { CAPS, type Coped } from './Caps.ts';
import { CEILINGS } from './Ceilings.ts';
import type { Inlay, Trim } from './Fixed.ts';
import { GREY_COPING } from './Gables.ts';
import { BASE, type GroundKit } from './Grounds.ts';
import { NANCHAN, courtHouse } from './Houses.ts';
import { JOINERIES, type Joinery } from './Joinery.ts';
import { MASONRIES } from './Masonries.ts';
import { COATED, PAINTINGS, VERMILION, lacquered } from './Paints.ts';
import { MARBLE_RAIL, type WoodRail } from './Railings.ts';
import { ROOFS, type RidgeKit, type RoofWood, edged, reroofed } from './Roofs.ts';
import { STONES } from './Stones.ts';
import { TILES } from './Tiles.ts';
import { WALLS } from './Walls.ts';
import { PIECE, WOODS, of } from './Woods.ts';

const finished = ( beds: Parameters<typeof lacquered>[ 0 ], old: Parameters<typeof lacquered>[ 1 ] ): Finish => ( { ...COATED, layers: lacquered( beds, old ) } );
/** The red of a palace, not new; the green of its rafters' ends and lattices; the brown oil of a house in the south. */
const RED = finished( VERMILION, { gesso: 0, lacquer: 0, dull: 0.3, rough: 0.3 } ), GREEN = finished( [ [ 0.03, 0.14, 0.085 ], [ 0.026, 0.12, 0.074 ], [ 0.036, 0.16, 0.098 ] ], { gesso: 0, lacquer: 0.03, dull: 0.35, rough: 0.4 } ), BROWN = finished( [ [ 0.062, 0.027, 0.0135 ], [ 0.05, 0.021, 0.011 ], [ 0.076, 0.034, 0.017 ] ], { gesso: 0, lacquer: 0, dull: 0.3, rough: 0.36 } );
export const wooden = ( wood: RoofWood, main: Finish, rafters: Finish = main ): RoofWood => ( { ...wood, round: treated( wood.round, rafters ), square: treated( wood.square, rafters ), board: treated( wood.board, main ), strip: treated( wood.strip, main ), purlin: treated( wood.purlin, main ), post: treated( wood.post, main ) } );
export const joined = ( n: Joinery, coat: Finish ): Joinery => { const on = ( t: Timber ) => treated( t, coat ); return { ...n, frame: on( n.frame ), stile: on( n.stile ), stick: on( n.stick ), plank: on( n.plank ), bench: { seat: on( n.bench.seat ), rail: on( n.bench.rail ), rib: on( n.bench.rib ) } }; };
const washed = ( band: Band, coat: Coat ): Band => ( { ...band, name: 'brick under a coat', inset: 0, coat } );

const { courtyard, plain } = MASONRIES, [ footing, fitted, brick ] = courtyard.bands, yard = { ...BRICKS.fitted, size: [ 0.28, 0.06, 0.28 ] } as typeof BRICKS.fitted, marble = { ...STONES.step, surface: 'marble', skin: STONES.sill.skin } as typeof STONES.step;
const STONE_GROUND: GroundKit = { face: { ...courtyard, bands: [ fitted ] }, cap: { ...STONES.step, size: [ 1.1, 0.13, 0.4 ] }, paving: yard, step: STONES.step, cheek: STONES.cheek, base: BASE, plinth: STONES.plinth };
/** A floor of boards on joists, a board along its edge; a stair of boards; a rail of wood. */
export const carpentered = ( coat?: Finish ): Pick<HouseKit, 'floor' | 'stair' | 'rails'> => {

	const on = ( n: CoatedTimber ) => coat ? treated( n, coat ) : n, sawn = ( high: number, wide: number ): CoatedTimber => ( { ...PIECE, size: [ 1, high, wide ] } );
	return {
		floor: { joists: { timber: on( sawn( 0.09, 0.07 ) ), apart: 0.6, drop: 0 }, cover: { as: 'lines', name: 'floor board', timber: { ...ROOFS.grey.wood.board, size: [ 1, 0.03, 0.2 ] }, thick: 0.03, shows: 0.2, most: 3.2 }, trim: on( sawn( 0.18, 0.04 ) ) },
		stair: { wood: { tread: { ...sawn( 0.04, 0.3 ) }, riser: sawn( 0.02, 0.17 ), string: on( sawn( 0.3, 0.06 ) ) } },
		rails: { terrace: MARBLE_RAIL, other: { as: 'wood', post: on( { ...PIECE, size: [ 1, 0.11, 0.11 ] } ), hand: on( { ...PIECE, size: [ 1, 0.07, 0.08 ] } ), stile: on( { ...WOODS.stile, size: [ 1, 0.045, 0.05 ] } ), stick: on( WOODS.stick ), lattice: 'steps', long: 1.7 } as WoodRail },
	};

};
/** A barrel over a gate or a passage, its bricks along it. */
const BARREL: VaultKit = { stone: { ...BRICKS.city, size: [ 0.4, 0.105, 0.2 ] }, bed: BRICKS.cityBed, joint: 0.008, back: 0.006, loose: [ 0.001, 0.0015, 0.003 ] };

// ---- what a house of any list may stand on, in or beside
/** Boards that stand side by side, or lie. */
export const boards = ( wood: Timber, level = false ): Lines => ( { as: 'lines', name: 'wall board', timber: { ...wood, size: [ 1, 0.024, 0.19 ] }, thick: 0.024, shows: level ? 0.17 : 0.19, level, most: 3.2, older: 0.15, variants: 6 } );
/** Lime on a lath between posts, as thin as a hand is broad. */
export const limed = ( skin: ThinSheet[ 'skin' ] ): Spread => ( { as: 'spread', name: 'limed panel', look: { ...THIN, surface: 'lime', waves: [ { long: 0.35, wide: 0.3, high: 0.0022 }, { long: 0.07, wide: 0.06, high: 0.0006 } ], skin, fine: 0.012 }, thick: 0.004, cell: 0.012, foot: 0.2 } );
const { form: _course, warped: _warped, edge: _edge, ...beaten } = WALLS.course;
/** Earth rammed between boards, a course at a time, on a foot of stones; it leans in as it goes up. */
const LIFT: Block = { ...COMMON.mudBrick, ...beaten, straw: undefined, size: [ 1.62, 0.1, 0.4 ], edge: [ 0.0015, 0.005 ], chips: { ...COMMON.mudBrick.chips, per: 9, deep: [ 0.004, 0.022 ], long: [ 2.4, 7 ], corners: 0.1, broken: 0 } } as Block;
const FIELDSTONE: Rough = { stone: { ...STONES.cheek, chips: { per: 5, deep: [ 0.002, 0.012 ], long: [ 3, 8 ] }, fine: 0.003 }, colours: [ [ [ 0.3, 0.275, 0.235 ], [ 0.36, 0.335, 0.29 ] ], [ [ 0.25, 0.235, 0.21 ], [ 0.3, 0.285, 0.255 ] ], [ [ 0.38, 0.33, 0.26 ], [ 0.32, 0.27, 0.205 ] ], [ [ 0.215, 0.205, 0.19 ], [ 0.265, 0.255, 0.235 ] ] ], knocked: [ 0.16, 0.2 ], round: 0.02, breaks: 2.2, leans: [ 0.1, 0.38 ] };
const FIELD_BED: Block = { ...COMMON.mortar, face: { ...COMMON.mortar.face, grain: { length: 0.05, high: 0.005, fall: 0.8, least: 0.002 } }, skin: { ...COMMON.mortar.skin, beds: [ [ 0.33, 0.28, 0.215 ], [ 0.27, 0.225, 0.17 ] ] } };
const FIELD_BAND: Band = { name: 'field stone', block: { ...STONES.step, size: [ 0.26, 0.15, 0.18 ] }, rough: FIELDSTONE, bed: FIELD_BED, joint: 0.01, back: 0.014, loose: [ 0.006, 0.006, 0.03 ], variants: 24, older: 0.25, stones: { long: [ 0.6, 0.8, 1, 1.3, 1.7 ], high: [ 0.16, 0.12, 0.19, 0.14, 0.1 ] } };
const RAMMED: Masonry = { ...courtyard, bands: [ { ...FIELD_BAND, upto: 0.9, batter: 0.04 }, { name: 'rammed course', block: LIFT, bed: { ...COMMON.mortar, skin: LIFT.skin }, joint: 0.0015, back: 0.003, batter: 0.22, loose: [ 0.02, 0.003, 0.001 ], variants: 8, older: 0.2 } ] };
/** A city's wall and what a gate stands on: great bricks, the foot further out than the head. */
const CITY: Masonry = { ...CAPS.city, bands: [ { ...CAPS.city.bands[ 0 ], batter: 0.35 } ] }, PAVED: Set = { as: 'set', name: 'terrace brick', block: { ...BRICKS.city, size: [ 0.42, 0.21, 0.1 ] }, thick: 0.1, back: 0.004, joint: [ 0.006, 0.006 ], shift: 0.5, loose: [ 0.001, 0.0015, 0.004 ], variants: 12, older: 0.2 };
/** Square bricks rubbed to fit, on their corners, on the face of a screen: a frame round them, peonies in the middle. */
const FIELD: Inlay = { as: 'field', face: { as: 'set', name: 'square brick', block: { ...BRICKS.fitted, size: [ 0.3, 0.3, 0.05 ] }, thick: 0.05, back: 0.002, joint: [ 0.002, 0.002 ], askew: true, loose: [ 0.0004, 0.0004, 0.002 ], variants: 8 }, frame: BRICKS.frame, middle: BRICKS.panel };
/** Peonies carved in boards between short posts, as over the way through a memorial arch. */
const PANELS = ( panel: Finish = of( 'pine' ), post: Finish = panel ): Inlay => ( { as: 'row', panel: treated( WOODS.waist, panel ), long: 0.56, high: 0.4, post: treated( { ...PIECE, size: [ 1, 0.08, 0.08 ] }, post ) } );
/** The wings under a tie. */
const wings = ( finish: Finish ): NonNullable<Trim[ 'brace' ]> => ( { of: treated( WOODS.brace, finish ), long: 0.62, high: 0.27 } );
const { batter: _batter, ...upright } = CITY.bands[ 0 ], EAVE: Band = { ...upright, name: 'eave course', block: { ...BRICKS.city, size: [ 0.36, 0.069, 0.19 ] }, joint: 0.005 };
/** Granite cut to one height, and an arch of long wedges; a barrel of the same, and the slabs of a road. */
const ASHLAR: Block = { ...STONES.step, size: [ 0.95, 0.34, 0.3 ] }, BRIDGE: Masonry = { ...plain, sill: undefined, lintel: ASHLAR, voussoir: { ...ASHLAR, size: [ 0.6, 0.42, 0.5 ] }, wedges: { joint: 0.006, deep: 0.5, variants: 3 }, bands: [ { ...footing, name: 'bridge stone', block: ASHLAR, upto: undefined, fits: true, variants: 10 } ] };
const STONE_BARREL: VaultKit = { stone: { ...ASHLAR, size: [ 0.95, 0.4, 0.3 ] }, bed: BRICKS.cityBed, joint: 0.008, back: 0.008, loose: [ 0.002, 0.003, 0.003 ] }, ROAD: VaultKit = { ...STONE_BARREL, stone: { ...STONES.step, size: [ 1.1, 0.42, 0.11 ] }, joint: 0.01, loose: [ 0.004, 0.003, 0.004 ] };
/** The slabs of a road through a gate. */
const FLAGS: Set = { as: 'set', name: 'road slab', block: { ...STONES.step, size: [ 1.1, 0.46, 0.14 ] }, thick: 0.14, back: 0.006, joint: [ 0.01, 0.012 ], shift: 0.5, loose: [ 0.002, 0.004, 0.004 ], variants: 8, older: 0.25 };
/** Twigs cut to one length and laid with their ends out, painted a dark red; what is under a flat roof of beaten earth. */
const TWIGS: Block = { ...COMMON.mudBrick, straw: undefined, size: [ 0.42, 0.1, 0.24 ], face: { ...COMMON.mudBrick.face, grain: { length: 0.012, high: 0.006, fall: 0.5, least: 0.003 } }, skin: { ...COMMON.mudBrick.skin, beds: [ [ 0.075, 0.021, 0.014 ], [ 0.058, 0.016, 0.011 ], [ 0.092, 0.028, 0.018 ] ] } } as Block;
const BEATEN: Spread = { ...limed( { ...WALLS.white.skin, beds: LIFT.skin.beds } ), name: 'beaten earth', thick: 0.03 };
const BRUSH: Masonry = { ...plain, bands: [ { name: 'brushwood', block: TWIGS, bed: { ...COMMON.mortar, skin: TWIGS.skin }, joint: 0.002, back: 0.003, loose: [ 0.004, 0.004, 0.004 ], variants: 8, older: 0.2, upto: 0.62 }, { ...brick, name: 'white course', inset: - 0.05, coat: { ...WALLS.white, thick: 0.012 } } ] };
/** Slabs of slate that hang over a wall's head, and earth beaten down on them. */
const SLATED: Coped = { courses: [ { of: { ...plain, bands: [ { ...fitted, name: 'slate', block: { ...STONES.step, size: [ 0.46, 0.045, 0.34 ], differ: 0.03 }, joint: 0.006, loose: [ 0.012, 0.003, 0.01 ], fits: true } ] }, high: 0.05, out: 0.1 }, { of: { ...plain, bands: [ { name: 'beaten head', block: { ...LIFT, size: [ 0.9, 0.09, 0.3 ] }, bed: { ...COMMON.mortar, skin: LIFT.skin }, joint: 0.0015, back: 0.003, loose: [ 0.004, 0.004, 0.003 ], variants: 6, older: 0.2 } ] }, high: 0.09, out: 0.02 } ] };
const EARTHEN: Masonry = { ...plain, bands: [ washed( brick, { ...WALLS.daub, layers: WALLS.daub.layers } ) ] };
const NAMED: NonNullable<HouseKit[ 'named' ]> = {
	base: { walls: CITY, floor: { cover: PAVED } }, flat: { floor: { cover: PAVED } }, rammed: { walls: RAMMED }, face: { walls: plain }, pagoda: { walls: { ...CITY, bands: [ upright ] } }, eave: { walls: { ...CITY, bands: [ EAVE ] } }, teeth: { walls: { ...CITY, bands: [ { ...EAVE, name: 'tooth', teeth: true, block: { ...EAVE.block, size: [ 0.27, 0.069, 0.19 ] } } ] } },
	bridge: { walls: BRIDGE, vault: STONE_BARREL }, road: { vault: ROAD, floor: { cover: FLAGS } }, crown: { walls: BRUSH, cap: SLATED, floor: { cover: BEATEN } }, border: { walls: { as: 'skins', front: limed( { ...WALLS.white.skin, beds: [ [ 0.022, 0.02, 0.019 ], [ 0.017, 0.016, 0.015 ], [ 0.03, 0.027, 0.024 ] ] } ), thick: 0.06 } }, cave: { walls: EARTHEN }, screen: { walls: { ...courtyard, bands: [ { ...fitted, upto: undefined } ] } }, field: { inlay: FIELD },
	under: ( { joinery } ) => ( { joinery: { ...joinery, hanging: undefined }, trim: {} } ), board: { inlay: PANELS() }, way: ( { trim, joinery, roof } ) => ( { joinery: { ...joinery, hanging: undefined }, trim: { brace: trim?.brace ?? wings( { wood: roof.wood.post.wood, end: roof.wood.post.end } ) } } ),
};
const WALLED = { teeth: { masonry: CAPS.city, cap: CAPS.tooth }, vault: BARREL, ceiling: CEILINGS.plain( BROWN ), named: NAMED };

const FIRST = {
	materials: { ...EUROPE_ROOFS.materials, ...ROOFS.materials, ...JOINERIES.materials, ...MASONRIES.materials, ...SETS.materials, ...PAINTINGS.materials, ...CEILINGS.materials, ...STONES.materials, ...WALLS.materials, ...BAMBOOS.materials, ...COMMON.materials },
	/** a courtyard's house in the north: grey tile, grey brick, bare fir */
	north: { ...WALLED, ...carpentered(), cap: CAPS.grey, roof: ROOFS.grey, sets: { style: 'palace' }, walls: courtyard, below: plain, coping: GREY_COPING, joinery: JOINERIES.plain, ground: STONE_GROUND, between: COMMON.lime, trim: { drum: STONES.drum } } as HouseKit,
	/** a hall of the Tang: grey tile, timber washed red, great brackets with lime between them, red walls */
	old: { ...WALLED, ...carpentered( of( 'washed' ) ), cap: CAPS.grey, roof: { ...ROOFS.old, wood: wooden( ROOFS.old.wood, of( 'washed' ) ) }, sets: { style: 'hall', arm: of( 'washed' ), block: of( 'washed' ) }, walls: { ...courtyard, bands: [ { ...brick, upto: 0.6, inset: 0 }, washed( brick, WALLS.red ) ] }, coping: GREY_COPING, joinery: { ...joined( JOINERIES.plain, of( 'washed' ) ), lattice: 'bars', hanging: undefined, fixed: true, stud: undefined }, ground: STONE_GROUND, between: COMMON.lime, trim: { spout: STONES.spout, bells: true } } as HouseKit,
	/** a palace: yellow glaze, red lacquer, red walls on fitted brick, marble */
	palace: {
		...WALLED, ...carpentered( of( 'red' ) ), ceiling: CEILINGS.painted, cap: CAPS.yellow, roof: { ...ROOFS.yellow, wood: wooden( ROOFS.yellow.wood, RED, GREEN ) }, ties: 'whorls', sets: { style: 'palace', arm: of( 'blue' ), block: of( 'green' ) }, walls: { ...courtyard, bands: [ { ...fitted, upto: 0.9 }, washed( brick, WALLS.red ) ] }, below: { ...courtyard, bands: [ fitted ] }, coping: GREY_COPING,
		trim: { spout: STONES.spout, ramp: STONES.sill, brace: wings( of( 'green' ) ), board: true, bells: true, hood: { of: { ...STONES.hood, ...TILES.glazes.yellow }, board: STONES.cloudBoard } }, named: { ...NAMED, board: { inlay: PANELS( of( 'gilt' ), of( 'blue' ) ) } },
		joinery: { ...joined( JOINERIES.plain, RED ), lattice: 'petals', leaf: 3.2, hanging: undefined }, ground: { ...STONE_GROUND, face: { ...courtyard, bands: [ { ...footing, upto: undefined, block: { ...marble, size: [ 0.9, 0.2, 0.26 ] } } ] }, cap: { ...marble, size: [ 1.1, 0.13, 0.4 ] }, step: marble, cheek: { ...STONES.cheek, surface: 'marble', skin: STONES.sill.skin } }, between: COMMON.lime,
	} as HouseKit,
	/** a house in the south: small tiles, white walls, brown oiled wood, windows like cracked ice */
	south: {
		...WALLED, ...carpentered( of( 'washed' ) ), cap: CAPS.small, roof: { ...ROOFS.small, wood: wooden( ROOFS.small.wood, BROWN ) }, sets: { style: 'palace', arm: of( 'washed' ), block: of( 'washed' ) }, walls: { ...courtyard, bands: [ { ...brick, upto: 0.45, inset: 0 }, washed( brick, WALLS.white ) ] }, below: { ...plain, bands: [ washed( brick, WALLS.white ) ] }, coping: GREY_COPING, joinery: { ...joined( JOINERIES.plain, BROWN ), lattice: 'ice', hanging: 'grid' }, ground: STONE_GROUND, between: COMMON.lime, trim: { drum: STONES.drum },
	} as HouseKit,
};
/** A brick of the loess, burnt until it is buff: what a tower or a cliff's face is built of where the earth is yellow. */
const buff = ( b: Block ): Block => ( { ...b, skin: { ...b.skin, beds: [ [ 0.4, 0.29, 0.17 ], [ 0.34, 0.24, 0.135 ], [ 0.46, 0.345, 0.21 ], [ 0.3, 0.205, 0.12 ], [ 0.41, 0.275, 0.15 ] ] } } );
const loess = ( m: Masonry ): Masonry => ( { ...m, voussoir: m.voussoir && buff( m.voussoir ), bands: m.bands.map( ( b ) => ( { ...b, name: `buff ${ b.name }`, block: buff( b.block ) } ) ) } );
const ofLoess = ( { walls, ...rest }: Partial<HouseKit> ): Partial<HouseKit> => ( { ...rest, walls: loess( walls as Masonry ) } );
/** What is carved of a palace's marble, cut from the stone of the place instead. */
const quarried = ( one: Carved ): Carved => ( { ...one, ...HEWN } ), { form: _cheek, ...HEWN } = STONES.cheek;
/** A house of a village: no gilt nails and no drums at its doors, and its posts stand on the stone of the place. */
export const plainly = ( { joinery, trim, ground, ...rest }: HouseKit, drum = false ): HouseKit => ( { ...rest, ground: { ...ground, base: quarried( ground.base ) }, joinery: { ...joinery, stud: undefined }, trim: { ...trim, ...drum ? {} : { drum: undefined } } } );
/** Everything of wood in a list brought to another finish. */
export const inWood = ( { roof, joinery, floor, stair, rails, sets, ...rest }: HouseKit, coat: Finish, small: Finish = coat ): HouseKit => ( { ...rest, ...carpentered( coat ), floor: { ...floor, ...carpentered( coat ).floor }, stair, rails: { ...rails, other: carpentered( small ).rails.other }, roof: { ...roof, wood: wooden( roof.wood, coat ) }, joinery: joined( joinery, small ), sets: { ...sets, arm: coat, block: coat } } );
const { palace, south } = FIRST, { blue, green } = TILES.glazes;

// ---- red brick and granite under a ridge like a swallow's tail
const TERRACOTTA = { ...FIRED, burnt: { colour: [ 0.16, 0.05, 0.035 ], share: 0.12, shaded: 0 }, skin: { ...FIRED.skin, beds: [ [ 0.4, 0.125, 0.06 ], [ 0.35, 0.1, 0.048 ], [ 0.46, 0.165, 0.085 ], [ 0.31, 0.088, 0.044 ] ] } } as Omit<Carved, 'form' | 'marks'>;
/** It leaves the crest level and goes up in one sweep, thinner and thinner. Along x from the end inward. */
const SWALLOW: Carved = { ...TILES.grey.cover, marks: [], fine: 0.003, form: { kind: 'sawn', thick: 0.1, line: [ [ 1.5, - 0.06 ], [ 1.5, - 0.06 ], [ 1.5, 0.03 ], [ 1.5, 0.03 ], [ 0.9, 0.075 ], [ 0.4, 0.2 ], [ 0, 0.42 ], [ - 0.32, 0.72 ], [ - 0.32, 0.72 ], [ - 0.27, 0.6 ], [ - 0.02, 0.29 ], [ 0.12, 0.13 ], [ 0.12, - 0.06 ], [ 0.12, - 0.06 ] ] } };
const RED_BRICK: Block = { ...COMMON.brick, size: [ 0.25, 0.055, 0.12 ] }, GRANITE: Block = { ...STONES.step, size: [ 0.9, 0.3, 0.2 ] }, MINNAN: Masonry = { ...courtyard, bands: [ { ...footing, block: GRANITE, upto: 0.9 }, { ...brick, name: 'red brick', block: RED_BRICK, inset: 0 } ] };
const SOUTH_RIDGE: RidgeKit = { ...ROOFS.grey.ridge!, ends: undefined, tails: SWALLOW };

// ---- stone through and through: each timber is a stone cut to the same form
const { long, foot, lower, waist, upper } = STONES.plinth, PLINTH: GroundKit[ 'plinth' ] = { long, foot: quarried( foot ), lower: quarried( lower ), waist: quarried( waist ), upper: quarried( upper ) };
const STONEWORK: Finish = { ...HEWN, chips: { per: 4, deep: [ 0.001, 0.008 ], long: [ 3, 8 ] } }, SQUARED: Masonry = { ...courtyard, lintel: GRANITE, bands: [ { ...footing, block: { ...STONES.step, size: [ 0.8, 0.32, 0.24 ] }, upto: undefined, fits: true, variants: 8 } ] };

// ---- canes, matting and boards
const CANE: Finish = { culm: straight( BAMBOOS.cured ) }, SPLIT: Lines = { as: 'lines', name: 'split cane', timber: { ...PIECE, size: [ 1, 0.03, 0.09 ], culm: straight( BAMBOOS.worn ) } as CoatedTimber, thick: 0.03, shows: 0.09, most: 3, older: 0.2, variants: 6 };

// ---- stone laid dry, limed over, black round the openings, a flat roof of earth: a house of the high plateau
const PLATEAU: Masonry = { ...courtyard, bands: [ { ...FIELD_BAND, upto: 0.5, batter: 0.03 }, { ...FIELD_BAND, name: 'stone under lime', coat: { ...WALLS.white, thick: 0.016, waves: { length: 0.2, high: 0.009 } }, batter: 0.3 } ] };

// ---- slabs of slate as they split, on the roof and in the wall; boards split from a trunk, an arm long
const SLABS = { ...COVERS.stone, name: 'roof slab', courses: [ [ 0.62, 0.52, 0.026, 0.36 ], [ 0.56, 0.46, 0.024, 0.32 ] ], breadths: [ 0.6, 0.85, 1, 1.25, 1.5 ], gap: 0.008, loose: 2 } as const;
const CLEFT = { ...COVERS.shingle, name: 'cleft board', courses: [ [ 1.3, 0.2, 0.022, 0.62 ] ], breadths: [ 0.7, 0.9, 1, 1.2 ], gap: 0.006, loose: 1.6 } as const;
const PLATED: Masonry = { ...plain, sill: { ...plain.sill!, block: { ...STONES.step, size: [ 1, 0.07, 0.3 ] } }, lintel: GRANITE, bands: [ { ...FIELD_BAND, name: 'flat stone', block: { ...STONES.step, size: [ 0.36, 0.07, 0.24 ], differ: 0.08 }, rough: undefined, stones: undefined, joint: 0.006, back: 0.012, loose: [ 0.01, 0.003, 0.02 ], variants: 16, older: 0.3, upto: undefined } ] };
export const HOUSES = {
	...FIRST,
	/** a hall of the Liao or the Song: grey tile, its eaves and its ridges glazed green */
	liao: { ...FIRST.old, roof: { ...edged( ROOFS.old, green ), wood: FIRST.old.roof.wood } } as HouseKit,
	/** a tower or a dwelling of buff brick, where the earth is yellow */
	loess: { ...FIRST.north, below: loess( plain ), named: { ...NAMED, base: ofLoess( NAMED.base as Partial<HouseKit> ), face: ofLoess( NAMED.face as Partial<HouseKit> ), pagoda: ofLoess( NAMED.pagoda as Partial<HouseKit> ), eave: ofLoess( NAMED.eave as Partial<HouseKit> ), teeth: ofLoess( NAMED.teeth as Partial<HouseKit> ) } } as HouseKit,
	/** a round temple to the sky: glazed blue, its trimmings gold */
	heaven: { ...palace, roof: { ...reroofed( ROOFS.yellow, blue ), wood: palace.roof.wood, finial: ROOFS.yellow.finial } } as HouseKit,
	/** a gate of a palace: what it stands on is washed as red as its walls */
	imperial: { ...palace, named: { ...palace.named, base: { walls: { ...CITY, bands: [ washed( CITY.bands[ 0 ], WALLS.red ) ] }, floor: { cover: PAVED } }, edge: { walls: { ...plain, bands: [ washed( brick, WALLS.red ) ] } } } } as HouseKit,
	/** a temple or a garden of the court: green glaze */
	green: { ...palace, roof: { ...reroofed( ROOFS.grey, green ), wood: palace.roof.wood } } as HouseKit,
	/** a house of the hills: posts and boards left bare, small tiles */
	hills: plainly( { ...south, ...inWood( south, of( 'pine' ) ), walls: { as: 'skins', front: boards( ROOFS.grey.wood.board ), thick: 0.052 }, below: { as: 'skins', front: boards( ROOFS.grey.wood.board ), thick: 0.052 } } as HouseKit ),
	/** a house of posts with lime between them, each post and each tie to be seen */
	framed: plainly( { ...south, walls: { as: 'skins', front: limed( WALLS.white.skin ), thick: 0.06 } } as HouseKit ),
	/** a house of the coast: red brick on granite, red tiles, the ridge a swallow's tail */
	coast: plainly( { ...south, roof: { ...reroofed( { ...ROOFS.grey, ridge: SOUTH_RIDGE, beasts: undefined }, TERRACOTTA ), wood: south.roof.wood }, walls: MINNAN, below: MINNAN, joinery: { ...south.joinery, lattice: 'bars', hanging: undefined, fixed: true }, ground: { ...STONE_GROUND, face: { ...courtyard, bands: [ { ...footing, block: GRANITE, upto: undefined } ] } } } as HouseKit, true ),
	/** a house of the river's mouth in the far south: grey brick rubbed smooth on granite, gables like the ears of a wok */
	delta: plainly( { ...south, roof: { ...south.roof, ridge: SOUTH_RIDGE }, walls: { ...courtyard, bands: [ { ...footing, block: GRANITE, upto: 0.9 }, { ...fitted, upto: undefined, inset: 0 } ] }, below: { ...courtyard, bands: [ { ...fitted, upto: undefined } ] } } as HouseKit, true ),
	/** a pavilion, an arch, a hall of stone */
	stone: { ...FIRST.north, ...inWood( FIRST.north, STONEWORK ), walls: SQUARED, below: SQUARED, ground: { ...STONE_GROUND, base: quarried( BASE ), plinth: PLINTH, paving: { ...STONES.step, size: [ 0.62, 0.1, 0.42 ] }, face: { ...courtyard, bands: [ { ...footing, block: GRANITE, upto: undefined } ] } }, trim: { brace: wings( STONEWORK ), hood: { of: quarried( STONES.hood ), board: quarried( STONES.cloudBoard ) } }, named: { ...NAMED, board: { inlay: PANELS( STONEWORK ) } } } as HouseKit,
	/** a house of canes */
	bamboo: plainly( { ...south, ...inWood( south, CANE, of( 'pine' ) ), roof: { ...ROOFS.small, wood: { ...wooden( ROOFS.small.wood, CANE ), board: ROOFS.small.wood.board, strip: ROOFS.small.wood.strip } }, walls: { as: 'skins', front: SPLIT, thick: 0.062 }, below: { as: 'skins', front: SPLIT, thick: 0.062 } } as HouseKit ),
	/** a farmer's house: straw on poles and boards, walls of earth */
	straw: plainly( { ...FIRST.north, roof: { ...ROOFS.small, cover: { cover: COVERS.straw } }, walls: EARTHEN, below: EARTHEN } as HouseKit ),
	/** a house of the stony hills: slabs of slate as they split, walls of the same laid flat */
	slab: plainly( { ...FIRST.north, ...inWood( FIRST.north, of( 'pine' ) ), roof: { ...ROOFS.small, wood: wooden( ROOFS.small.wood, of( 'pine' ) ), cover: { cover: SLABS } }, walls: PLATED, below: PLATED } as HouseKit ),
	/** a house of the snowy mountains: long cleft boards on the roof, logs or boards below */
	cleft: plainly( { ...south, ...inWood( south, of( 'pine' ) ), roof: { ...ROOFS.small, wood: wooden( ROOFS.small.wood, of( 'pine' ) ), cover: { cover: CLEFT } }, walls: { as: 'skins', front: boards( ROOFS.grey.wood.board ), thick: 0.052 }, below: { as: 'skins', front: boards( ROOFS.grey.wood.board ), thick: 0.052 } } as HouseKit ),
	/** a house of the high plateau: limed stone that leans in */
	plateau: { ...FIRST.north, ...inWood( FIRST.north, of( 'washed' ) ), walls: PLATEAU, below: PLATEAU, named: { ...NAMED, base: { walls: PLATEAU } } } as HouseKit,
};

/** The same bones for all three. */
const three = ( kit: HouseKit, build: Build, seed: number, age: number ): void => { const house = frameOf( courtHouse( [ 3 ] ), 0 ); housed( build, { age, damp: 0.08, coarse: 2.4 }, seed, house, kit, { open: [ [ 0, 0, 0.9, 0 ] ] } ); };
/** One front corner of a hall from the middle of its posts up, laid as part of the whole: `side` 1 the right one, - 1 the left. */
const corner = ( kit: HouseKit, build: Build, seed: number, side: number ): void => {

	housed( build, { age: 0.6, damp: 0.05, coarse: 2.8 }, seed, frameOf( NANCHAN, 0 ), kit );
	const near = build.lines.filter( ( { at } ) => side * at[ 0 ] > 1.2 && at[ 1 ] > 3 && at[ 2 ] > 0.4 );
	build.lines.splice( 0, build.lines.length, ...near );

};
export const HOUSE_SAMPLES: Readonly<Record<string, Sample<typeof HOUSES>>> = {
	// one skeleton, three lists; a palace is kept up better
	northhouse: ( build, { north }, seed ) => three( north, build, seed, 0.45 ),
	palacehouse: ( build, { palace }, seed ) => three( palace, build, seed, 0.2 ),
	hallleft: ( build, { old }, seed ) => corner( old, build, seed, - 1 ),
	hallright: ( build, { old }, seed ) => corner( old, build, seed, 1 ),
	southhouse: ( build, { south }, seed ) => three( south, build, seed, 0.4 ),
	// what hangs over a throne, seen from the floor
	throneceiling: ( build, { palace }, seed ) => housed( build, { age: 0.3, damp: 0.02, coarse: 1.8 }, seed, coffered( ringOf( 4, 5.4 ), [ [ 5.4 ], [ 5.4 ] ], 3.6, { well: { bay: [ 0, 0 ], share: 0.75 } } ), palace ),
};
