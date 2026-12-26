// What buildings of medieval Europe are made of: one list for each way of building, over one common stock of
// parts.
//
// A list says nothing of a building's size or shape ( Houses.ts, Churches.ts, Castles.ts ), only what is taken
// for a wall, a foot, a gable, a tower, a roof, so any building may be laid under any list. Most lists are
// another one with a few entries changed.
import type { Block, Carved, Point } from '../../../render/building.ts';
import { oblong, strip } from '../Drawn.ts';
import type { FloorKit } from '../Floors.ts';
import type { CoatedTimber } from '../Laying.ts';
import { THIN, plainSkin, sharp } from '../Making.ts';
import type { Masonry } from '../Masonry.ts';
import type { RailKit } from '../Rails.ts';
import type { Lines, Skin, Spread } from '../Skins.ts';
import type { StairKit } from '../Stairs.ts';
import type { CopingKit, Course } from '../Stones.ts';
import type { Cladding } from '../Walled.ts';
import type { Column, EuropeKit, Finial, Limed } from './Building.ts';
import { COVERS, CRESTS, type RoofKit } from './Coverings.ts';
import { EUROPE_BRICKS } from './Bricks.ts';
import { DAUBED, EUROPE_FRAMES, type FrameKit, PATTERNS } from './Frames.ts';
import { EUROPE_MASONRIES } from './Masonries.ts';
import { EUROPE_METALS } from './Metals.ts';
import { OPENINGS, type OpeningKit } from './Openings.ts';
import { EUROPE_ROOFS } from './Roofs.ts';
import { EUROPE_STONES } from './Stones.ts';
import { EUROPE_STONEWORK } from './Stonework.ts';
import { EUROPE_VAULTINGS } from './Vaultings.ts';

const { rubble, ashlar, brick } = EUROPE_MASONRIES, { cut, squared, pier } = EUROPE_STONES, { string, plinth, cornice, corbel, cover, coping, winder } = EUROPE_STONEWORK, { wood, bent, peg } = EUROPE_FRAMES;
type Stone = Omit<Carved, 'form'>;
type Rgb = readonly [ number, number, number ];
/** A piece of oak hewn to a size. */
const oak = ( high: number, wide: number, long = 1 ): CoatedTimber => ( { ...wood, size: [ long, high, wide ] } );

// ---- walls
const PLAIN_ASHLAR: Masonry = { ...ashlar, bands: ashlar.bands.slice( 1 ) };
/** Fields of clay under lime in a frame; or of bricks; `pattern`: whose way of framing it is. */
const framing = ( pattern: FrameKit[ 'pattern' ], fill: FrameKit[ 'fill' ] = DAUBED ): FrameKit => ( { pattern, wood, bent, peg, fill } );
const ENGLISH = framing( PATTERNS.hall ), PANELLED = framing( PATTERNS.panels ), CLOSE = framing( PATTERNS.close ), GERMAN = framing( PATTERNS.german );
/** Crosses in every field, so that the whole wall is a net of timber. */
const NETTED = framing( { ...PATTERNS.french, bays: 2.4, apart: 0.72, rails: [ 0.34, 0.68 ], braces: undefined, low: 'cross', all: true, gable: { apart: 0.72, every: 0.95, low: 'cross', all: true } } );
const NOGGED = framing( PATTERNS.panels, { as: 'laid', masonry: { ...brick, bands: [ { ...brick.bands[ 0 ], block: EUROPE_BRICKS.small.brick as Block, joint: 0.011 } ] }, sunk: 0.008 } );
/** Boards that stand side by side, or lie with the lower edge of each over the next. */
const boards = ( name: string, thick: number, broad: number, level = false, finish: Partial<CoatedTimber> = {} ): Lines => ( { as: 'lines', name, timber: { ...oak( thick, broad ), ...finish }, thick, shows: level ? broad - 0.035 : broad, level, lean: level ? 0.8 * thick : 0, most: 3.4, older: 0.16, variants: 6 } );
const clad = ( front: Skin, back: Skin = front ): Cladding => ( { as: 'skins', front, back } );
/** Tar, put on every few years. */
const TARRED: Stone = { ...EUROPE_METALS.cresset.grate, surface: 'lacquer', skin: { ...EUROPE_METALS.cresset.grate.skin, beds: [ [ 0.022, 0.02, 0.019 ], [ 0.03, 0.027, 0.025 ], [ 0.017, 0.016, 0.0155 ] ] } };
const lime = ( beds: Rgb[] ): Spread => ( { as: 'spread', name: 'lime coat', look: { ...THIN, surface: 'lime', waves: [ { long: 0.5, wide: 0.4, high: 0.004 }, { long: 0.12, wide: 0.1, high: 0.0012 } ], skin: plainSkin( beds, { differ: 0.06, drift: [ 0.5, 0.1 ], mottle: [ [ 0.09, 0.08 ], [ 0.012, 0.05 ] ], grime: { colour: [ 0.36, 0.31, 0.23 ], most: 0.4, from: 0.15 } } ), fine: 0.012 }, thick: 0.012, cell: 0.03, foot: 0.35, drips: 0.3 } );
const limed = ( masonry: Masonry, beds: Rgb[] ): Limed => ( { as: 'limed', masonry, coat: lime( beds ) } );
const WHITE: Rgb[] = [ [ 0.62, 0.6, 0.54 ], [ 0.57, 0.545, 0.48 ], [ 0.66, 0.64, 0.585 ] ], OCHRE: Rgb[] = [ [ 0.52, 0.38, 0.2 ], [ 0.47, 0.335, 0.17 ], [ 0.56, 0.42, 0.24 ] ];

// ---- roofs
const rafter = { wood: oak( 0.12, 0.13 ), apart: 0.5, wide: 0.12 }, barge = oak( 0.2, 0.035 );
const TILED: RoofKit = { cover: COVERS.plain, rafter, crest: CRESTS.clay, verge: barge }, SLATED: RoofKit = { cover: COVERS.stone, rafter, crest: { look: cut, long: 0.55, leg: 0.19, thick: 0.05 } }, SHINGLED: RoofKit = { cover: COVERS.shingle, rafter, verge: oak( 0.24, 0.045 ) }, THATCHED: RoofKit = { cover: COVERS.straw, rafter: { ...rafter, apart: 0.6 } }, HOLLOW: RoofKit = { cover: COVERS.hollow, rafter, crest: CRESTS.round };
/** Sheets of lead side by side, each folded over the next on a roll of wood. */
const LEADED: RoofKit = { rafter, cover: { as: 'skin', kit: { cover: { as: 'lines', name: 'lead', thick: 0.028, shows: 0.62, most: 2.3, older: 0.12, variants: 4, member: [ strip( EUROPE_ROOFS.lead.sheet, [ [ - 0.026, 0 ], [ - 0.024, 0.02 ], [ - 0.01, 0.034 ], [ 0, 0.038 ], [ 0.01, 0.034 ], [ 0.024, 0.02 ], [ 0.028, 0.006 ], [ 0.05, 0.001 ], [ 0.6, 0.001 ], [ 0.6, - 0.002 ], [ - 0.026, - 0.002 ] ].map( ( [ x, y ] ): Point => [ y - 0.028, x ] ), undefined, 0.001, { fine: 0.006, along: 0.05 } ) ] } } } };
/** Squared stones flush with one another: a spire. */
const SPIRED: RoofKit = { cover: { as: 'scales', name: 'spire stone', piece: { stone: { ...squared, size: [ 0.4, 0.3, 0.12 ], fine: 0.0024 } as unknown as Block }, courses: [ [ 0.3, 0.52, 0.11, 0.3 ] ], breadths: [ 0.75, 0.9, 1, 1.15 ], gap: 0.005, flush: true, variants: 4 }, hip: { look: cut, round: true, long: 0.6, leg: 0.07, thick: 0.05 } };
/** Stones set in a road. */
const PAVED: RoofKit = { cover: { ...SPIRED.cover, name: 'road stone', courses: [ [ 0.24, 0.3, 0.1, 0.24 ] ] } as RoofKit[ 'cover' ] };

// ---- what stands free
/** The foot and the capital of a round column 0.15 thick to its middle. */
const base = ( r: number ): Stone & Pick<Carved, 'form'> => ( { ...cut, fine: 0.002, form: { kind: 'joined', of: [ { form: { kind: 'box', size: [ 2.9 * r, 0.09, 2.9 * r ] }, at: [ 0, 0.045, 0 ] }, { form: { kind: 'turned', line: [ ...sharp( [ 0.09, 0 ], [ 0.09, 1.36 * r ] ), [ 0.1, 1.43 * r ], [ 0.118, 1.43 * r ], [ 0.13, 1.34 * r ], ...sharp( [ 0.134, 1.2 * r ] ), [ 0.145, 1.13 * r ], [ 0.16, 1.14 * r ], ...sharp( [ 0.168, 1.2 * r ] ), [ 0.177, 1.24 * r ], [ 0.187, 1.2 * r ], ...sharp( [ 0.194, 1.02 * r ], [ 0.21, r ], [ 0.21, 0 ] ) ] }, turn: [ 0, 0, Math.PI / 2 ] } ] } } );
const bell = ( r: number ): Stone & Pick<Carved, 'form'> => ( { ...cut, fine: 0.002, form: { kind: 'joined', of: [ { form: { kind: 'turned', line: [ ...sharp( [ 0, 0 ], [ 0, 1.02 * r ] ), [ 0.008, 1.14 * r ], [ 0.022, 1.14 * r ], ...sharp( [ 0.03, 1.02 * r ] ), [ 0.1, 1.06 * r ], [ 0.17, 1.24 * r ], [ 0.21, 1.5 * r ], ...sharp( [ 0.22, 1.56 * r ], [ 0.22, 0 ] ) ] }, turn: [ 0, 0, Math.PI / 2 ] }, { form: { kind: 'sawn', thick: 3.4 * r, line: [ ...sharp( [ - 1.5 * r, 0.21 ] ), [ - 1.62 * r, 0.24 ], ...sharp( [ - 1.7 * r, 0.255 ], [ - 1.7 * r, 0.31 ], [ 1.7 * r, 0.31 ], [ 1.7 * r, 0.255 ] ), [ 1.62 * r, 0.24 ], ...sharp( [ 1.5 * r, 0.21 ] ) ] } } ] } } );
const COLUMN: Column = { as: 'column', look: { ...cut, fine: 0.003 }, radius: 0.15, foot: base( 0.15 ), head: bell( 0.15 ), high: [ 0.21, 0.31 ], drum: 0.62 }, PIER: Column = { as: 'column', look: { ...cut, fine: 0.003 }, radius: 0.24, foot: pier.foot, head: pier.head, high: [ 0.24, pier.high ], drum: 0.4 };
const PINNACLED: Finial = { as: 'finial', of: EUROPE_STONES.pinnacle, high: 1.3 }, COCK: Finial = { as: 'finial', of: EUROPE_METALS.cock.body, high: 0.6 }, CROSS: Finial = { as: 'finial', high: 0.7, of: { ...cut, fine: 0.003, form: { kind: 'joined', soft: 0.004, of: [ { form: { kind: 'box', size: [ 0.1, 0.7, 0.09 ] }, at: [ 0, 0.35, 0 ] }, { form: { kind: 'box', size: [ 0.42, 0.1, 0.09 ] }, at: [ 0, 0.46, 0 ] } ] } } };

// ---- floors, stairs, rails
const BOARDED: FloorKit = { joists: { timber: oak( 0.17, 0.15 ), apart: 0.42, drop: 0 }, cover: { ...boards( 'floor board', 0.034, 0.26 ), most: 4 }, trim: undefined };
const LADDER: StairKit = { wood: { tread: oak( 0.045, 0.24 ), string: oak( 0.24, 0.07 ), nose: 0.02 } }, RAILED: RailKit = { hand: oak( 0.09, 0.1 ), lines: { member: [ strip( cut, oblong( - 0.01, 0.01, - 0.01, 0.01 ) ) ], at: [] }, bars: { timber: oak( 0.05, 0.05 ), apart: 0.19, from: 0.02, under: 0.08 } };

/** What is the same in every list. */
const COMMON = {
	openings: { ...OPENINGS } as Record<string, OpeningKit | null>, posts: { other: oak( 0.3, 0.3 ), column: COLUMN, colonnette: COLUMN, pier: PIER, pinnacle: PINNACLED, cock: COCK, cross: CROSS } as EuropeKit[ 'posts' ], bars: { other: wood }, floors: { other: BOARDED }, flights: { other: LADDER }, rails: { other: RAILED },
	vaults: { other: { ...EUROPE_VAULTINGS.stone }, ribs: EUROPE_VAULTINGS.ribbed }, bands: { string, plinth, cornice, other: string } as Record<string, Course>, corbels: { other: corbel }, covers: { other: cover }, windings: { other: winder }, copings: { other: coping } as Record<string, CopingKit>,
} as const satisfies Partial<EuropeKit>;
const list = ( walls: EuropeKit[ 'walls' ], roofs: EuropeKit[ 'roofs' ], more: Partial<EuropeKit> = {} ): EuropeKit => ( { ...COMMON, ...more, walls, roofs } );
const STONY = { chimney: brick, pillar: brick } as const;

export const EUROPE_LISTS = {
	/** oak framed as in the south of England, clay and lime between, tiles of clay */
	weald: list( { other: ENGLISH, chimney: brick }, { other: TILED } ),
	/** great square panels under straw */
	thatch: list( { other: PANELLED, chimney: brick }, { other: THATCHED } ),
	/** stones of the field with squared ones at the corners, under slates of stone or straw */
	cotswold: list( { other: rubble, ...STONY, buttress: PLAIN_ASHLAR, upper: rubble, gable: rubble }, { other: SLATED, spire: SPIRED } ),
	crofter: list( { other: rubble, ...STONY }, { other: THATCHED } ),
	german: list( { other: GERMAN, foot: PLAIN_ASHLAR, back: limed( rubble, WHITE ), chimney: brick, turret: clad( boards( 'turret board', 0.025, 0.12 ) ) }, { other: TILED, turret: { ...TILED, verge: undefined } } ),
	french: list( { other: NETTED, foot: PLAIN_ASHLAR, chimney: brick }, { other: { ...TILED, cover: COVERS.shingle } } ),
	close: list( { other: CLOSE, chimney: brick }, { other: TILED } ),
	nogged: list( { other: NOGGED, chimney: brick }, { other: TILED } ),
	/** the great bricks of the north */
	hansa: list( { other: brick }, { other: TILED, spirelet: { cover: COVERS.shingle } }, { copings: { other: null } } ),
	/** squared stone below, field stone above, hollow tiles */
	tuscan: list( { other: rubble, foot: PLAIN_ASHLAR, upper: PLAIN_ASHLAR, tower: rubble }, { other: HOLLOW } ),
	ochre: list( { other: limed( rubble, OCHRE ), foot: PLAIN_ASHLAR, tower: rubble }, { other: HOLLOW } ),
	/** squared stone all through, lead on the roofs */
	minster: list( { other: PLAIN_ASHLAR, tower: PLAIN_ASHLAR }, { other: LEADED, spire: SPIRED, aisle: LEADED } ),
	/** white monks': squared stone, hollow tiles, a spire of stone */
	abbey: list( { other: PLAIN_ASHLAR }, { other: HOLLOW, spire: SPIRED } ),
	castle: list( { other: ashlar, parapet: PLAIN_ASHLAR, wall: ashlar }, { other: LEADED, cap: TILED } ),
	borders: list( { other: rubble, upper: PANELLED, gable: PANELLED, wall: rubble, cheek: rubble, chimney: rubble }, { other: SLATED } ),
	/** boards that stand between sills and plates, tarred shingles */
	stave: list( { other: clad( boards( 'stave', 0.055, 0.28 ) ), gable: clad( boards( 'stave', 0.055, 0.28 ) ), foot: rubble }, { other: SHINGLED }, { posts: { ...COMMON.posts, mast: oak( 0.3, 0.3 ) } } ),
	/** a body of tarred boards over a round house washed white */
	mill: list( { other: clad( boards( 'weather board', 0.024, 0.2, true, { coat: TARRED } ), boards( 'inner board', 0.022, 0.24 ) ), foot: limed( brick, WHITE ), chimney: brick }, { other: { cover: { ...COVERS.shingle, piece: COVERS.shingle.piece } } } ),
	/** a road over a river */
	bridge: list( { other: { ...PLAIN_ASHLAR } }, { other: PAVED, cap: SPIRED } ),
} as const satisfies Readonly<Record<string, EuropeKit>>;
