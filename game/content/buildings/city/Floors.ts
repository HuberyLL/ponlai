// Floors of a city's buildings, from the slab of a block of flats to the ribbed steel under a store, and what
// keeps the rain off a flat roof: felt in lengths, gravel, slabs, sheet metal, and the edge of each.
// ( how they are laid: ../Floors.ts )
import { bones, moved, rectangle, stairs, skeletonsTogether as together, walledIn } from '../../../../packages/render/building.ts';
import { type Member, strip } from '../Drawn.ts';
import type { FloorKit } from '../Floors.ts';
import type { Sample } from '../Laying.ts';
import type { Lines, Set } from '../Skins.ts';
import { CITY_BOARDS } from './Boards.ts';
import { type StoreyedKit, built } from '../Storeyed.ts';
import { PAVER, PEBBLE } from './Concrete.ts';
import { ALLOY, CAST_GREY, COLOURS, GREY_FACE, PALE_FACE, PLASTER, RENDERS, SCREED, STONE_GREY, ZINC, paint, plateSkin } from '../Finishes.ts';
import { beam, coping, flatBar, folded, frameBar, lineBar, planed } from '../Sections.ts';
import { CASTS, TILED, PANES } from './Looks.ts';
import { CITY_PLASTICS } from './Plastics.ts';
import { FLIGHTS, RAILS } from './Stairs.ts';

const { felt } = CITY_PLASTICS, { surface, skin, layers } = felt.sheet, FELT = { surface, skin, layers }, BITUMEN = { surface: 'bitumen', skin: felt.bead.skin }, shows = 0.9;
/** Felt a metre broad, each length lapping over the one below, a line of melted tar along its edge. */
export const FELTED: Lines = { as: 'lines', name: 'felt', thick: 0.006, shows, level: true, most: 7.5, older: 0.15, variants: 5, member: [ strip( FELT, [ [ 0.0055, 0 ], [ 0.0052, 0.085 ], [ 0.0008, 0.12 ], [ 0.0003, shows + 0.06 ], [ - 0.004, shows + 0.06 ], [ - 0.004, 0 ] ], { dust: 0.35, worn: 0.5 }, 0.001, { fine: 0.016, along: 0.03 } ), strip( BITUMEN, [ [ 0.006, - 0.007 ], [ 0.0066, 0.002 ], [ 0, 0.004 ], [ 0.0002, - 0.012 ] ], undefined, 0.001, { fine: 0.004, along: 0.02 } ) ] };
/** The felt turned up against a wall, held by a bar of metal. */
export const UPSTAND: Member = [ strip( FELT, [ [ 0.006, 0 ], [ 0.006, 0.26 ], [ 0, 0.26 ], [ 0, 0 ] ], { rain: 0.3 }, 0.002, { fine: 0.02, along: 0.04 } ), strip( FELT, [ [ 0.05, 0 ], [ 0.006, 0.045 ], [ 0.004, 0 ] ], { dust: 0.4 }, 0.003 ), strip( ALLOY, [ [ 0.009, 0.215 ], [ 0.009, 0.25 ], [ 0.0055, 0.252 ], [ 0.0055, 0.213 ] ], { dust: 0.3 } ) ];
/** Slabs of concrete half a metre square, laid dry; and a deck of larch. */
export const SLABBED: Set = { as: 'set', name: 'roof slab', block: { ...PAVER, size: [ 0.5, 0.5, 0.05 ], fine: 0.006 }, thick: 0.052, back: 0.02, joint: [ 0.005, 0.005 ], from: 'middle', loose: [ 0.001, 0.0012, 0.003 ], variants: 12, older: 0.2 }, DECKED: Lines = { as: 'lines', name: 'deck board', timber: { ...CITY_BOARDS.deck.boards[ 0 ], fine: [ 0.012, 0.004 ] }, thick: 0.03, shows: 0.153, most: 3.6, older: 0.15 }, PLANKED: Lines = { as: 'lines', name: 'floor board', timber: { ...CITY_BOARDS.parquet.oak, size: [ 1, 0.018, 0.14 ], fine: [ 0.012, 0.004 ] }, thick: 0.02, shows: 0.1405, most: 1.8, older: 0.12 };
/** Small stones of concrete laid dry, their joints swept with sand. */
export const PAVED: Set = { as: 'set', name: 'paver', block: { ...PAVER, size: [ 0.1975, 0.0975, 0.06 ], fine: 0.004 }, thick: 0.062, back: 0.03, joint: [ 0.003, 0.003 ], shift: 0.5, from: 'side', loose: [ 0.0006, 0.0011, 0.004 ], variants: 14, older: 0.2 };
/** Steel folded into ribs that carries a poured floor, or a roof with felt on it. */
const RIBBED: Member = [ strip( ZINC, [ [ 0, 0 ], [ 0, 0.07 ], [ - 0.055, 0.09 ], [ - 0.055, 0.13 ], [ 0, 0.15 ], [ 0, 0.151 ], [ - 0.0562, 0.131 ], [ - 0.0562, 0.089 ], [ - 0.0012, 0.069 ], [ - 0.0012, 0 ] ], { dust: 0.2 }, 0.0006, { fine: 0.01, along: 0.08 } ) ];
const METAL = paint( COLOURS.grey );
export const FLOORS = {
	/** tiled above, painted below; bare; boards on joists of wood */
	flat: { slab: { look: CAST_GREY }, cover: TILED.largefloor, under: PLASTER }, bare: { slab: { look: CAST_GREY }, cover: SCREED, under: GREY_FACE }, terrazzo: { slab: { look: CAST_GREY }, cover: CASTS.terrazzo, under: PLASTER }, oak: { slab: { look: CAST_GREY }, cover: PLANKED, under: PLASTER },
	timber: { joists: { timber: planed( [ 1, 0.2, 0.05 ] ), apart: 0.4 }, cover: PLANKED },
	/** concrete on ribbed steel on beams */
	composite: { slab: { look: CAST_GREY }, cover: SCREED, under: { as: 'lines', name: 'ribbed deck', member: RIBBED, thick: 0.057, shows: 0.15, most: 6 }, joists: { member: beam( METAL, 0.3, 0.15, 0.0071, 0.0107, { dust: 0.3 } ).map( ( n ) => ( { ...n, line: n.line.map( ( [ a, b ] ) => [ a, b - 0.15 ] as const ) } ) ), apart: 2.6, drop: 0.18 } },
	deck: { joists: { timber: planed( [ 1, 0.14, 0.05 ] ), apart: 0.5 }, cover: DECKED },
	/** a slab as it came out of its form, its edge left to be seen */
	slab: { slab: { look: CAST_GREY, wear: { rain: 0.5, dust: 0.4 } } },
	felted: { slab: { look: CAST_GREY }, cover: FELTED, under: PLASTER }, slabbed: { slab: { look: CAST_GREY }, cover: SLABBED, under: PLASTER },
	gravel: { slab: { look: CAST_GREY }, cover: { as: 'strewn', name: 'pebble', of: { ...PEBBLE, fine: 0.003 }, apart: 0.024, size: [ 1.2, 2.6 ], thick: 0.03, under: { ...SCREED, name: 'fines', look: { ...SCREED.look, skin: { ...SCREED.look.skin, beds: [ [ 0.2, 0.19, 0.165 ], [ 0.16, 0.15, 0.13 ], [ 0.24, 0.225, 0.2 ] ] } } } }, under: PLASTER },
	/** a road, and what is painted on one; slabs and small stones of concrete on a bed of sand; bars of iron over a drain */
	road: { slab: { look: CAST_GREY }, cover: CASTS.asphalt }, painted: { cover: plateSkin( paint( [ 0.6, 0.59, 0.56 ], 0.25, 0.7 ), 'road paint', { wear: { dust: 0.5, worn: 0.4 } } ) }, pavement: { slab: { look: CAST_GREY }, cover: SLABBED }, paved: { slab: { look: CAST_GREY }, cover: PAVED },
	drain: { joists: { member: flatBar( paint( [ 0.05, 0.045, 0.04 ], 0.3 ), - 0.007, 0.007, - 0.04, 0, { rust: 0.4, dust: 0.4 } ), apart: 0.036 }, edge: flatBar( paint( [ 0.05, 0.045, 0.04 ], 0.3 ), - 0.03, 0, - 0.05, 0, { rust: 0.4, dust: 0.4 } ) },
	/** hung under a slab */
	ceiling: { under: CASTS.ceiling },
	/** a flat roof without a parapet: a trim of folded metal round its edge */
	trimmed: { slab: { look: CAST_GREY }, cover: FELTED, under: PLASTER, edge: folded( ALLOY, 0.12, 0.16, 0.012 ) },
} as const satisfies Record<string, FloorKit>;

const kerb = frameBar( ALLOY, 0.06, 0.05 );
export const CITY_FLOORS = {
	/** the roof of a block: felt between low walls, a glass light over the stair */
	roof: { floors: { other: FLOORS.felted }, walls: { parapet: { front: RENDERS.cream, back: { ...PALE_FACE, wear: { rain: 0.6 } }, lines: [ { at: 0, member: UPSTAND, side: 'back' } ], coping: coping( STONE_GREY, 0.2 ) }, kerb: { front: RENDERS.grey, back: PLASTER, lines: [ { at: 0, member: UPSTAND, side: 'front' } ] } }, fronts: { other: { rim: kerb, upright: lineBar( ALLOY, 0.05, 0.05 ), cells: {}, other: { as: 'pane', glass: PANES.wired, at: 0.02 } } } } as StoreyedKit,
	gravelled: { floors: { other: FLOORS.gravel }, walls: { other: { front: CASTS.pebbles, bed: GREY_FACE, back: PALE_FACE, lines: [ { at: 0, member: UPSTAND, side: 'back' } ], coping: folded( ZINC, 0.2, 0.08 ) } } } as StoreyedKit,
	/** one storey of a hall: steel, ribbed deck, a hole with a rail round it and a stair */
	hall: { floors: { landing: { slab: { look: CAST_GREY } }, other: { ...FLOORS.composite, edge: flatBar( METAL, 0, 0.008, - 0.2, 0.02, { rust: 0.1 } ) } }, flights: { other: FLIGHTS.plate }, rails: { other: RAILS.tubes } } as StoreyedKit,
	terrace: { floors: { other: { ...FLOORS.deck, trim: planed( [ 1, 0.16, 0.027 ] ) } } } as StoreyedKit,
};
export const CITY_FLOOR_SAMPLES: Readonly<Record<string, Sample<typeof CITY_FLOORS>>> = {
	flatroof: ( build, { roof }, seed ) => {

		// ( an outline with a corner that goes in, and a light in the middle )
		const corners = [ [ - 2.2, 1.7 ], [ 2.2, 1.7 ], [ 2.2, - 1.7 ], [ 0.6, - 1.7 ], [ 0.6, - 2.6 ], [ - 2.2, - 2.6 ] ] as const, light = [ [ - 1.3, - 0.1 ], [ 0.1, - 0.1 ], [ 0.1, - 1.2 ], [ - 1.3, - 1.2 ] ] as const, within = corners.map( ( [ x, z ] ) => [ x - Math.sign( x + 0.8 ) * 0.2, z - Math.sign( z + 0.4 ) * 0.2 ] as [ number, number ] );
		built( build, { age: 0.5, damp: 0.1, coarse: 1.6 }, seed, together( walledIn( corners, 0, 0.62, 0.2, { of: 'parapet' } ), walledIn( light, 0.2, 0.2, 0.1, { of: 'kerb' } ), bones( { floors: [ { as: 'roof', corners: within, holes: [ light.map( ( [ x, z ] ) => [ x, z ] ) ], top: 0.2, thick: 0.18, way: [ 1, 0, 0 ] } ], fronts: [ { from: [ - 1.3, 0.43, - 0.1 ], to: [ 0.1, 0.43, - 0.1 ], out: [ 0, 1, 0 ], across: [ 0, 0.7, 1.4 ], up: [ 0, 1.1 ], cells: [ { as: 'pane', col: [ 0, 1 ], row: [ 0, 1 ] }, { as: 'pane', col: [ 1, 2 ], row: [ 0, 1 ] } ] } ] } ) ), roof );

	},
	gravelroof: ( build, { gravelled }, seed ) => built( build, { age: 0.4, damp: 0.1, coarse: 1.6 }, seed, together( walledIn( rectangle( 3.4, 2.4 ), 0, 0.55, 0.2, { none: [ 0, 3 ] } ), bones( { floors: [ { as: 'roof', corners: rectangle( 3, 2 ), holes: [], top: 0.2, thick: 0.18, way: [ 1, 0, 0 ] } ] } ) ), gravelled ),
	hallfloor: ( build, { hall }, seed ) => {

		const high = 3, hole = [ [ - 1.4, 0.9 ], [ 1.6, 0.9 ], [ 1.6, - 0.2 ], [ - 1.4, - 0.2 ] ] as const;
		built( build, { age: 0.35, damp: 0.04, coarse: 1.6 }, seed, together( moved( stairs( { high, wide: 0.9, room: [ 5.4, 1 ], turn: 'straight', open: true, most: 20, rail: { high: 0.95, outer: true } } ), [ - 3.1, 0, 0.8 ] ), bones( { floors: [ { as: 'floor', corners: rectangle( 5.4, 4 ).map( ( [ x, z ] ) => [ x + 0.3, z - 0.6 ] ), holes: [ hole.map( ( [ x, z ] ) => [ x, z ] ) ], top: high, thick: 0.14, way: [ 0, 0, 1 ] } ], rails: [ { as: 'rail', line: [ [ - 1.4, high, 0.98 ], [ - 1.48, high, - 0.28 ], [ 1.6, high, - 0.28 ] ], high: 1.05 } ] } ) ), hall );

	},
	terracedeck: ( build, { terrace }, seed ) => built( build, { age: 0.5, damp: 0.1, coarse: 1.6 }, seed, bones( { floors: [ { as: 'floor', corners: [ [ - 1.8, 1.3 ], [ 1.2, 1.3 ], [ 1.9, 0.4 ], [ 1.9, - 1.3 ], [ - 1.8, - 1.3 ] ], holes: [ [ [ - 0.4, 0 ], [ 0.3, 0 ], [ 0.3, - 0.7 ], [ - 0.4, - 0.7 ] ] ], top: 0.35, thick: 0.17, way: [ 0, 0, 1 ] } ] } ), terrace ),
};
