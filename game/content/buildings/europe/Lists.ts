// What buildings of medieval Europe are made of: one list for each way of building, over one common stock of
// parts.
//
// A list says nothing of a building's size or shape ( Houses.ts, Churches.ts, Castles.ts ), only what is taken
// for a wall, a foot, a gable, a tower, a roof, so any building may be laid under any list. Most lists are
// another one with a few entries changed.
import type { MasonryBlock as Block, Carved, PlasterCoat as Coat, Point } from '../../../../packages/render/making.ts';
import { oblong, strip } from '../Drawn.ts';
import type { FloorKit } from '../Floors.ts';
import type { CoatedTimber } from '../Laying.ts';
import { sharp } from '../Making.ts';
import type { Masonry } from '../Masonry.ts';
import type { RailKit } from '../Rails.ts';
import type { Lines, Skin } from '../Skins.ts';
import type { StairKit } from '../Stairs.ts';
import type { CopingKit, Course } from '../Stones.ts';
import type { Cladding } from '../Walled.ts';
import type { CarriedKit } from '../Carried.ts';
import type { Column, Finial } from '../Columns.ts';
import { type RoofKit } from '../Coverings.ts';
import { COVERS, CRESTS } from './Covers.ts';
import { EUROPE_BRICKS } from './Bricks.ts';
import { type FrameKit } from '../Frames.ts';
import { DAUBED, EUROPE_FRAMES, PATTERNS } from './Frames.ts';
import { LEAD } from '../Leaded.ts';
import { EUROPE_HUNG } from './Hung.ts';
import { EUROPE_MASONRIES } from './Masonries.ts';
import { EUROPE_METALS } from './Metals.ts';
import { type OpeningKit } from '../Openings.ts';
import { OPENINGS } from './Openings.ts';
import { EUROPE_ROOFS } from './Roofs.ts';
import { EUROPE_ROUGH, riven } from './Rough.ts';
import { EUROPE_STONES } from './Stones.ts';
import { EUROPE_STONEWORK } from './Stonework.ts';
import { EUROPE_VAULTINGS } from './Vaultings.ts';
import { EUROPE_WALLS } from './Walls.ts';

const { trunk, crooked, pole, logs, clayedLogs, palisade, daubed, hurdles, poleFence, splitFence, turf } = EUROPE_ROUGH, { chain, lantern, rope, signs, tackle } = EUROPE_HUNG, { rubble, flint, ashlar, brick } = EUROPE_MASONRIES, { cut, pier } = EUROPE_STONES, { string, plinth, cornice, corbel, cover, coping, winder } = EUROPE_STONEWORK, { wood, bent, peg } = EUROPE_FRAMES;
type Stone = Omit<Carved, 'form'>;
/** A piece of oak hewn to a size. */
const oak = ( high: number, wide: number, long = 1 ): CoatedTimber => ( { ...wood, size: [ long, high, wide ] } );

// ---- walls
const PLAIN_ASHLAR: Masonry = { ...ashlar, bands: ashlar.bands.slice( 1 ) };
/** Fields of clay under lime in a frame; or of bricks; `pattern`: whose way of framing it is. */
const framing = ( pattern: FrameKit[ 'pattern' ], fill: FrameKit[ 'fill' ] = DAUBED ): FrameKit => ( { pattern, wood, bent, peg, fill } );
const ENGLISH = framing( PATTERNS.hall ), PANELLED = framing( PATTERNS.panels ), CLOSE = framing( PATTERNS.close ), GERMAN = framing( PATTERNS.german );
/** Timbers that cross in every field, so that the whole wall is a net of them. */
const NETTED = framing( { ...PATTERNS.french, bays: 1.9, apart: 2, rails: [ 0.36 ], braces: undefined, low: 'net', all: true, gable: { apart: 2, every: 1.5, low: 'net', all: true } } );
const NOGGED = framing( PATTERNS.panels, { as: 'laid', masonry: { ...brick, bands: [ { ...brick.bands[ 0 ], block: EUROPE_BRICKS.small.brick as Block, joint: 0.011 } ] }, sunk: 0.008 } );
/** Boards that stand side by side, or lie with the lower edge of each over the next. */
const boards = ( name: string, thick: number, broad: number, level = false, finish: Partial<CoatedTimber> = {} ): Lines => ( { as: 'lines', name, timber: { ...oak( thick, broad ), ...finish }, thick, shows: level ? broad - 0.035 : broad, level, lean: level ? 0.8 * thick : 0, most: 3.4, older: 0.16, variants: 6 } );
/** Cleft boards a hand broad hung on a wall like the shingles of a roof. */
const SHINGLES: Lines = { as: 'lines', name: 'wall shingle', timber: { ...oak( 0.013, 0.108 ), wood: 'roofOak', end: 'roofOakEnd' }, thick: 0.03, shows: 0.111, most: 0.24, lap: 0.07, step: 0.013, bond: 0.5, older: 0.2, variants: 10 };
const clad = ( front: Skin, back: Skin = front ): Cladding => ( { as: 'skins', front, back } );
/** Oak under tar, put on every few years. */
const TARRED: Partial<CoatedTimber> = { wood: 'char', end: 'charEnd' };
/** A wall under a coat of lime: washed with an ochre, with a red earth, or white. */
const limed = ( masonry: Masonry, coat: Coat ): Masonry => ( { ...masonry, bands: masonry.bands.map( ( b ) => ( { ...b, coat } ) ) } );
const [ OCHRE, , WHITE ] = EUROPE_WALLS.render.coats;

// ---- roofs
const rafter = { wood: oak( 0.12, 0.13 ), apart: 0.5, wide: 0.12 }, barge = oak( 0.2, 0.035 );
const TILED: RoofKit = { cover: COVERS.plain, rafter, crest: CRESTS.clay, verge: barge }, SLATED: RoofKit = { cover: COVERS.stone, rafter, crest: { look: cut, long: 0.55, leg: 0.19, thick: 0.05 } }, SHINGLED: RoofKit = { cover: COVERS.shingle, rafter, verge: oak( 0.24, 0.045 ) }, THATCHED: RoofKit = { cover: COVERS.straw, rafter: { ...rafter, apart: 0.6 } }, HOLLOW: RoofKit = { cover: COVERS.hollow, rafter, crest: CRESTS.round };
/** Sheets of lead side by side, each folded over the next on a roll of wood. */
const LEADED: RoofKit = { rafter, cover: { as: 'skin', kit: { cover: { as: 'lines', name: 'lead', thick: 0.028, shows: 0.62, most: 2.3, older: 0.12, variants: 4, member: [ strip( EUROPE_ROOFS.lead.sheet, [ [ - 0.026, 0 ], [ - 0.024, 0.02 ], [ - 0.01, 0.034 ], [ 0, 0.038 ], [ 0.01, 0.034 ], [ 0.024, 0.02 ], [ 0.028, 0.006 ], [ 0.05, 0.001 ], [ 0.6, 0.001 ], [ 0.6, - 0.002 ], [ - 0.026, - 0.002 ] ].map( ( [ x, y ] ): Point => [ y - 0.028, x ] ), undefined, 0.001, { fine: 0.006, along: 0.05 } ) ] } } } };
/** Squared stones flush with one another: a spire. */
const SPIRED: RoofKit = { cover: { as: 'scales', name: 'spire stone', piece: { stone: { ...EUROPE_STONES.ashlar, size: [ 0.4, 0.3, 0.12 ], fine: 0.0024 } }, courses: [ [ 0.3, 0.52, 0.11, 0.3 ] ], breadths: [ 0.75, 0.9, 1, 1.15 ], gap: 0.005, flush: true, variants: 4 }, hip: { look: cut, round: true, long: 0.6, leg: 0.07, thick: 0.05 } };
/** Stones set in a road. */
const PAVED: RoofKit = { cover: { ...SPIRED.cover, name: 'road stone', piece: { stone: { ...EUROPE_STONES.flag, size: [ 0.4, 0.3, 0.12 ], fine: 0.0024 } }, courses: [ [ 0.24, 0.3, 0.1, 0.24 ] ] } as RoofKit[ 'cover' ] };

// ---- what stands free
/** The foot and the capital of a round column 0.15 thick to its middle. */
const base = ( r: number ): Stone & Pick<Carved, 'form'> => ( { ...cut, fine: 0.002, form: { kind: 'joined', of: [ { form: { kind: 'box', size: [ 2.9 * r, 0.09, 2.9 * r ] }, at: [ 0, 0.045, 0 ] }, { form: { kind: 'turned', line: [ ...sharp( [ 0.09, 0 ], [ 0.09, 1.36 * r ] ), [ 0.1, 1.43 * r ], [ 0.118, 1.43 * r ], [ 0.13, 1.34 * r ], ...sharp( [ 0.134, 1.2 * r ] ), [ 0.145, 1.13 * r ], [ 0.16, 1.14 * r ], ...sharp( [ 0.168, 1.2 * r ] ), [ 0.177, 1.24 * r ], [ 0.187, 1.2 * r ], ...sharp( [ 0.194, 1.02 * r ], [ 0.21, r ], [ 0.21, 0 ] ) ] }, turn: [ 0, 0, Math.PI / 2 ] } ] } } );
const bell = ( r: number ): Stone & Pick<Carved, 'form'> => ( { ...cut, fine: 0.002, form: { kind: 'joined', of: [ { form: { kind: 'turned', line: [ ...sharp( [ 0, 0 ], [ 0, 1.02 * r ] ), [ 0.008, 1.14 * r ], [ 0.022, 1.14 * r ], ...sharp( [ 0.03, 1.02 * r ] ), [ 0.1, 1.06 * r ], [ 0.17, 1.24 * r ], [ 0.21, 1.5 * r ], ...sharp( [ 0.22, 1.56 * r ], [ 0.22, 0 ] ) ] }, turn: [ 0, 0, Math.PI / 2 ] }, { form: { kind: 'sawn', thick: 3.4 * r, line: [ ...sharp( [ - 1.5 * r, 0.21 ] ), [ - 1.62 * r, 0.24 ], ...sharp( [ - 1.7 * r, 0.255 ], [ - 1.7 * r, 0.31 ], [ 1.7 * r, 0.31 ], [ 1.7 * r, 0.255 ] ), [ 1.62 * r, 0.24 ], ...sharp( [ 1.5 * r, 0.21 ] ) ] } } ] } } );
/** A dragon's head on its neck, sawn from a plank: it stands on a ridge's end and looks out from it. */
const DRAGON_HEAD: CoatedTimber = ( () => {

	const neck = [ [ - 0.12, - 0.12, 0.2 ], [ 0.02, 0.16, 0.19 ], [ 0.13, 0.42, 0.17 ], [ 0.19, 0.68, 0.15 ], [ 0.27, 0.88, 0.15 ], [ 0.42, 1, 0.17 ] ], back: Point[] = [], throat: Point[] = [];
	neck.forEach( ( [ x, y, w ], i ) => { const [ u, v ] = neck[ Math.min( neck.length - 1, i + 1 ) ], [ p, q ] = neck[ Math.max( 0, i - 1 ) ], l = Math.hypot( u - p, v - q ), n = [ - ( v - q ) / l, ( u - p ) / l ]; back.push( [ x + n[ 0 ] * w / 2, y + n[ 1 ] * w / 2 ] ); throat.push( [ x - n[ 0 ] * w / 2, y - n[ 1 ] * w / 2 ] ); } );
	// (a comb of teeth down the back, an ear, jaws that gape round a tongue)
	const comb = back.slice( 0, - 1 ).flatMap( ( [ x, y ], i ): Point[] => { const [ u, v ] = back[ i + 1 ]; return [ [ x, y ], ...sharp( [ ( x + 2 * u ) / 3 - 0.085, ( y + 2 * v ) / 3 + 0.06 ] ), [ ( x + 5 * u ) / 6, ( y + 5 * v ) / 6 ] ]; } ), head: Point[] = [ back[ 5 ], ...sharp( [ 0.31, 1.22 ] ), [ 0.45, 1.13 ], [ 0.6, 1.14 ], [ 0.74, 1.17 ], ...sharp( [ 0.86, 1.28 ] ), [ 0.84, 1.13 ], [ 0.74, 1.07 ], [ 0.6, 1.035 ], [ 0.72, 1.03 ], ...sharp( [ 0.85, 0.99 ] ), [ 0.7, 0.975 ], [ 0.58, 0.985 ], [ 0.68, 0.93 ], ...sharp( [ 0.8, 0.84 ] ), [ 0.64, 0.86 ], [ 0.5, 0.87 ] ];
	return { ...oak( 0.2, 0.09, 1 ), form: { kind: 'sawn', line: [ ...comb, ...head, ...throat.reverse() ].reverse(), thick: 0.09 } };

} )();
const CROSS_OF_OAK: CoatedTimber = { ...oak( 0.12, 0.05, 1 ), form: { kind: 'sawn', thick: 0.05, line: sharp( [ - 0.06, 0 ], [ 0.06, 0 ], [ 0.045, 0.5 ], [ 0.24, 0.47 ], [ 0.24, 0.65 ], [ 0.045, 0.62 ], [ 0.07, 1 ], [ - 0.07, 1 ], [ - 0.045, 0.62 ], [ - 0.24, 0.65 ], [ - 0.24, 0.47 ], [ - 0.045, 0.5 ] ) } };
const COLUMN: Column = { as: 'column', look: { ...cut, fine: 0.003 }, radius: 0.15, foot: base( 0.15 ), head: bell( 0.15 ), high: [ 0.21, 0.31 ], drum: 0.62 }, PIER: Column = { as: 'column', look: { ...cut, fine: 0.003 }, radius: 0.24, foot: pier.foot, head: pier.head, high: [ 0.24, pier.high ], drum: 0.4 };
/** A hood of lead over the point of a spire, a ball and a spike on it. */
const KNOB: Finial = { as: 'finial', high: 0.9, of: { ...LEAD, fine: 0.003, form: { kind: 'joined', of: [ { form: { kind: 'turned', line: [ ...sharp( [ - 0.02, 0 ], [ - 0.02, 0.235 ], [ 0.012, 0.225 ] ), [ 0.1, 0.2 ], [ 0.2, 0.125 ], [ 0.31, 0.06 ], [ 0.36, 0.05 ], ...sharp( [ 0.375, 0.062 ], [ 0.395, 0.062 ] ), [ 0.41, 0.045 ], [ 0.44, 0.075 ], [ 0.49, 0.095 ], [ 0.54, 0.075 ], [ 0.57, 0.035 ], [ 0.66, 0.024 ], ...sharp( [ 0.9, 0.006 ], [ 0.9, 0 ] ) ] }, turn: [ 0, 0, Math.PI / 2 ] } ] } } };
const PINNACLED: Finial = { as: 'finial', of: EUROPE_STONES.pinnacle, high: 1.3 }, DRAGON: Finial = { as: 'finial', of: DRAGON_HEAD, high: 1.24 }, WOODEN_CROSS: Finial = { as: 'finial', of: CROSS_OF_OAK, high: 1 }, COCK: Finial = { as: 'finial', of: EUROPE_METALS.cock.body, high: 0.6 }, CROSS: Finial = { as: 'finial', high: 0.7, of: { ...cut, fine: 0.003, form: { kind: 'joined', soft: 0.004, of: [ { form: { kind: 'box', size: [ 0.1, 0.7, 0.09 ] }, at: [ 0, 0.35, 0 ] }, { form: { kind: 'box', size: [ 0.42, 0.1, 0.09 ] }, at: [ 0, 0.46, 0 ] } ] } } };

// ---- floors, stairs, rails
const BOARDED: FloorKit = { joists: { timber: oak( 0.17, 0.15 ), apart: 0.42, drop: 0 }, cover: { ...boards( 'floor board', 0.034, 0.26 ), most: 4 }, trim: undefined };
/** Slabs of stone on a bed of earth and lime. */
const FLAGGED: FloorKit = { slab: { look: { ...cut, ...EUROPE_STONES.dirt, form: undefined } as unknown as Stone }, cover: { as: 'set', name: 'flagstone', block: { ...EUROPE_STONES.flag, size: [ 0.7, 0.5, 0.07 ] }, thick: 0.07, back: 0.008, joint: [ 0.012, 0.012 ], shift: 0.5, loose: [ 0.002, 0.0016, 0.004 ], variants: 8, older: 0.2 } };
const LADDER: StairKit = { wood: { tread: oak( 0.045, 0.24 ), string: oak( 0.24, 0.07 ), nose: 0.02 } }, RAILED: RailKit = { hand: oak( 0.09, 0.1 ), lines: { member: [ strip( cut, oblong( - 0.01, 0.01, - 0.01, 0.01 ) ) ], at: [] }, bars: { timber: oak( 0.05, 0.05 ), apart: 0.19, from: 0.02, under: 0.08 } };

// ---- what is built without a saw
/** Boards riven and never planed: standing side by side with a second row over their joints, or lying. */
const rough = ( thick: number, broad: number, level = false ): Lines => { const b = boards( level ? 'rough weather board' : 'rough board', thick, broad, level ); return { ...b, timber: riven( wood, thick, broad ), older: 0.34, variants: 12 }; };
const ROUGH = clad( rough( 0.032, 0.24 ) ), HEADED: Partial<RoofKit> = { verge: riven( wood, 0.24, 0.05 ), heads: { of: DRAGON_HEAD, drawn: 1.24, high: 0.95 } }, DECKED: FloorKit = { joists: { timber: oak( 0.17, 0.15 ), apart: 0.7, drop: 0 }, cover: { ...rough( 0.05, 0.27 ), most: 3.2 }, trim: undefined };
/** Straw that nobody was paid to lay: sticks cross over its ridge and keep the wind out of it. */
const RIDDEN: RoofKit = { ...THATCHED, cover: { ...COVERS.straw, riders: { of: EUROPE_ROUGH.stake, long: 1, apart: 0.75 } } };
const TURFED: RoofKit = { cover: turf, rafter: { ...rafter, apart: 0.7 }, eave: riven( wood, 0.16, 0.12 ), ...HEADED };
const BOARDS_ON: RoofKit = { cover: COVERS.shingle, rafter: { ...rafter, apart: 0.7 }, verge: riven( wood, 0.2, 0.04 ) };
/** Fences, stockades and what is on trunks are the same whoever builds them. */
const ROUND = { hurdle: hurdles, palisade, breast: ROUGH, crib: { ...logs, joint: undefined, tuft: undefined } } as const;
const UNCOPED = { hurdle: null, palisade: null, breast: null, crib: null, cap: null } as const;

/** A door of cleft boards that a smith who makes nails has hung on two flat straps. */
const HEWN: NonNullable<OpeningKit[ 'door' ]> = { ...OPENINGS.door.door, board: riven( wood, 0.05, 0.24 ), strap: { ...EUROPE_METALS.hinge.strap, form: { kind: 'sawn', straight: true, thick: 0.005, line: [ [ 0, - 0.026 ], [ 0.8, - 0.019 ], [ 0.9, 0 ], [ 0.8, 0.019 ], [ 0, 0.026 ] ] } } };

/** What is the same in every list. */
const COMMON = {
	openings: { ...OPENINGS, portal: { ...OPENINGS.portal, shafts: { of: COLUMN, radius: 0.058 } }, stockadegate: { set: 0.1, door: { ...HEWN, leaves: 2, straps: 3 } } } as Record<string, OpeningKit | null>, posts: { other: oak( 0.3, 0.3 ), column: COLUMN, colonnette: COLUMN, pier: PIER, pinnacle: PINNACLED, knob: KNOB, cock: COCK, cross: CROSS, trunk, crooked, pole, sign: signs.shield, jug: signs.jug, boot: signs.boot, fish: signs.fish, lantern, tackle } as CarriedKit[ 'posts' ], bars: { other: wood, trunk, crooked, pole, chain, rope } as CarriedKit[ 'bars' ], floors: { other: BOARDED, paved: FLAGGED, deck: DECKED }, flights: { other: LADDER }, rails: { other: RAILED, fence: splitFence, poles: poleFence } as CarriedKit[ 'rails' ],
	vaults: { other: { ...EUROPE_VAULTINGS.stone }, ribs: EUROPE_VAULTINGS.ribbed }, bands: { string, plinth, cornice, other: string } as Record<string, Course>, corbels: { other: corbel }, covers: { other: cover }, windings: { other: winder }, copings: { other: coping } as Record<string, CopingKit | null>,
} as const satisfies Partial<CarriedKit>;
const list = ( walls: CarriedKit[ 'walls' ], roofs: CarriedKit[ 'roofs' ], more: Partial<CarriedKit> = {} ): CarriedKit => ( { ...COMMON, ...more, walls: { ...ROUND, ...walls }, copings: { ...UNCOPED, ...more.copings ?? COMMON.copings }, roofs } );
const ROUGHLY = { openings: { ...COMMON.openings, housedoor: { ...OPENINGS.housedoor, door: HEWN } } };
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
	hansa: list( { other: brick }, { other: TILED, spirelet: { cover: COVERS.shingle } }, { copings: { other: EUROPE_STONEWORK.brickCoping } } ),
	/** squared stone below, field stone above, hollow tiles */
	tuscan: list( { other: rubble, foot: PLAIN_ASHLAR, upper: PLAIN_ASHLAR, tower: rubble }, { other: HOLLOW } ),
	ochre: list( { other: limed( rubble, OCHRE ), foot: PLAIN_ASHLAR, tower: rubble }, { other: HOLLOW } ),
	/** squared stone all through, lead on the roofs */
	minster: list( { other: PLAIN_ASHLAR, tower: PLAIN_ASHLAR }, { other: LEADED, spire: SPIRED, aisle: LEADED } ),
	/** where the ground gives no stone but flint: squared stone from far away only at the corners and round the openings */
	norfolk: list( { other: flint, buttress: PLAIN_ASHLAR, turret: PLAIN_ASHLAR, chimney: brick, parapet: PLAIN_ASHLAR }, { other: TILED, spire: SHINGLED, aisle: LEADED } ),
	/** white monks': squared stone, hollow tiles, a spire of stone */
	abbey: list( { other: PLAIN_ASHLAR }, { other: HOLLOW, spire: SPIRED } ),
	castle: list( { other: ashlar, parapet: PLAIN_ASHLAR, wall: ashlar }, { other: LEADED, cap: TILED } ),
	borders: list( { other: rubble, upper: PANELLED, gable: PANELLED, wall: rubble, cheek: rubble, chimney: rubble }, { other: SLATED } ),
	/** boards that stand between sills and plates, tarred shingles */
	stave: list( { other: clad( boards( 'stave', 0.055, 0.28 ) ), gable: clad( SHINGLES ), body: clad( SHINGLES, boards( 'stave', 0.055, 0.28 ) ), turret: clad( boards( 'turret board', 0.025, 0.12 ) ), foot: rubble }, { other: SHINGLED }, { posts: { ...COMMON.posts, mast: oak( 0.3, 0.3 ), dragon: DRAGON, cross: WOODEN_CROSS } } ),
	/** a body of tarred boards over a round house washed white */
	mill: list( { other: clad( boards( 'weather board', 0.024, 0.2, true, TARRED ), boards( 'inner board', 0.022, 0.24 ) ), foot: limed( brick, WHITE ), chimney: brick }, { other: { cover: { ...COVERS.shingle, piece: COVERS.shingle.piece } } } ),
	/** logs with moss in their joints under deep straw; with clay in them under cleft boards */
	logs: list( { other: logs, gable: ROUGH, chimney: rubble, foot: rubble }, { other: RIDDEN }, ROUGHLY ),
	alpine: list( { other: clayedLogs, gable: ROUGH, chimney: rubble, foot: rubble }, { other: BOARDS_ON }, ROUGHLY ),
	/** hazel and clay between crooked posts */
	hovel: list( { other: daubed, chimney: rubble }, { other: RIDDEN }, ROUGHLY ),
	/** the north: boards that stand side by side, turf or cleft boards over them, heads where the boards of a gable cross; where no tree grows, low walls of stone under the turf */
	north: list( { other: clad( rough( 0.05, 0.3 ) ), foot: rubble }, { other: TURFED }, ROUGHLY ),
	skerry: list( { other: rubble, gable: clad( rough( 0.05, 0.3 ) ) }, { other: TURFED }, ROUGHLY ),
	norse: list( { other: clad( rough( 0.05, 0.3 ) ), foot: rubble }, { other: { ...BOARDS_ON, ...HEADED } }, ROUGHLY ),
	/** whatever was at hand: boards on trunks */
	camp: list( { other: ROUGH }, { other: BOARDS_ON }, ROUGHLY ),
	/** a road over a river */
	bridge: list( { other: { ...PLAIN_ASHLAR } }, { other: PAVED, cap: SPIRED } ),
} as const satisfies Readonly<Record<string, CarriedKit>>;
