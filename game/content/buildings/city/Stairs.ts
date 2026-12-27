// Stairs of a city and what keeps one from falling off them: cast in one, bare or with a tile on every step;
// steel with treads of plate or of bars; boards between two strings. Rails of tube, of bars, of glass, of mesh.
// ( how a flight, a rail and a landing are laid: ../Stairs.ts, ../Rails.ts, ../Floors.ts )
import { type Skeleton, moved, stairs } from '../../../../packages/render/building.ts';
import { type Strip, memberAt, oblong, strip } from '../Drawn.ts';
import type { FloorKit } from '../Floors.ts';
import type { Sample } from '../Laying.ts';
import type { RailKit } from '../Rails.ts';
import type { StairKit } from '../Stairs.ts';
import { type StoreyedKit, built } from '../Storeyed.ts';
import { ALLOY, CAST_GREY, COLOURS, INOX, PLASTER, REDDISH, STONE_GREY, ZINC, paint } from '../Finishes.ts';
import { beam, flatBar, pipe, planed, trough } from '../Sections.ts';
import { PANES, TILED } from './Looks.ts';

const USED = { dust: 0.45, worn: 0.5 }, GREY = paint( COLOURS.grey, 0.02 ), GREEN = paint( COLOURS.green, 0.03 ), BLACK = paint( COLOURS.dark, 0.03 );
/** How a flight is made. */
export const FLIGHTS = {
	cast: { slab: { look: CAST_GREY, thick: 0.16, wear: { dust: 0.5, worn: 0.6 }, round: 0.006 } },
	/** with a slab of terrazzo or of stone on each step, its nose rounded */
	faced: { slab: { look: CAST_GREY, thick: 0.15 }, tread: { look: STONE_GREY, thick: 0.03, nose: 0.02, round: 0.008, wear: USED }, riser: { look: STONE_GREY, thick: 0.015, wear: { worn: 0.4 } } },
	red: { slab: { look: CAST_GREY, thick: 0.15 }, tread: { look: REDDISH, thick: 0.03, nose: 0.02, round: 0.01, wear: USED }, riser: { look: REDDISH, thick: 0.015, wear: { worn: 0.4 } } },
	/** folded plate between two channels, open behind */
	plate: { tread: { look: GREY, thick: 0.005, lip: 0.05, nose: 0.015, round: 0.0015, wear: { dust: 0.6, rust: 0.25 } }, string: { member: trough( GREY, 0.24, 0.075, 0.008, { dust: 0.3, rust: 0.18, rain: 0.3 } ), under: 0.07 } },
	grating: { grate: { bar: { look: ZINC, thick: 0.004, wear: { dust: 0.35 } }, high: 0.03, apart: 0.034 }, string: { member: trough( ZINC, 0.2, 0.07, 0.007, { rain: 0.2 } ), under: 0.06 } },
	/** the iron stair of a fire escape: bars again, and strings of flat iron */
	iron: { grate: { bar: { look: BLACK, thick: 0.008, wear: { rust: 0.3 } }, high: 0.01, apart: 0.045 }, string: { member: flatBar( BLACK, 0, 0.01, - 0.09, 0.09, { rust: 0.3, dust: 0.3 } ), under: 0.05 } },
	boards: { wood: { tread: planed( [ 1, 0.035, 0.28 ] ), riser: planed( [ 1, 0.018, 0.14 ], COLOURS.white ), string: planed( [ 1, 0.26, 0.035 ], COLOURS.white ), nose: 0.025 } },
	/** thick treads that seem to stand on nothing */
	floating: { tread: { look: STONE_GREY, thick: 0.06, nose: 0, round: 0.002, wear: { worn: 0.3 } } },
} as const satisfies Record<string, StairKit>;

const HAND = 0.0212, tubes = ( look: typeof GREY, r: number, every: number, at: readonly number[], sunk = 0.12, aside = - 0.045 ): RailKit => ( { posts: { member: pipe( look, r, 0, 0, { rust: 0.15 } ), every, sunk, aside, under: r }, top: pipe( look, HAND, aside, 0, { dust: 0.4 } ), lines: { member: pipe( look, 0.8 * r, 0, 0, { dust: 0.4 } ), at, aside } } );
/** `aside`: a rail stands a little within the edge it guards. */
const barred = ( look: typeof GREY, thick: number, apart: number, top: Strip[], every = 1.2 ): RailKit => ( { posts: { member: flatBar( look, - 0.02, 0.02, - 0.02, 0.02, { rust: 0.15 } ), every, sunk: 0.14, aside: - 0.05, under: 0.01 }, top: memberAt( top, - 0.05 ), lines: { member: memberAt( flatBar( look, - 0.006, 0.006, - 0.02, 0.02, { dust: 0.4 } ), - 0.05 ), at: [ 0.1 ] }, bars: { member: flatBar( look, - thick / 2, thick / 2, - thick / 2, thick / 2, { rust: 0.12 } ), apart, from: 0.1, under: 0.02, aside: - 0.05 } } );
export const RAILS = {
	tubes: { ...tubes( GREY, 0.019, 1.2, [] ), lines: { member: memberAt( pipe( GREY, 0.013, 0, 0, { dust: 0.4 } ), - 0.045 ), at: [ 0.36, 0.68 ] } }, zinc: { ...tubes( ZINC, 0.021, 1.5, [] ), lines: { member: memberAt( pipe( ZINC, 0.017 ), - 0.045 ), at: [ 0.55 ] } },
	bars: barred( GREEN, 0.014, 0.11, flatBar( GREEN, - 0.025, 0.025, - 0.008, 0, { dust: 0.4 } ) as Strip[] ), black: barred( BLACK, 0.012, 0.11, flatBar( BLACK, - 0.025, 0.025, - 0.01, 0, { dust: 0.4 } ) as Strip[] ), white: barred( paint( COLOURS.white, 0.03 ), 0.016, 0.11, flatBar( paint( COLOURS.white, 0.03 ), - 0.025, 0.025, - 0.012, 0, { dust: 0.4 } ) as Strip[] ),
	/** steel bars under a wooden hand rail, as in the stairs of old blocks */
	wooden: { ...barred( GREEN, 0.014, 0.12, flatBar( GREEN, - 0.02, 0.02, - 0.014, - 0.006 ) as Strip[] ), top: [ strip( { surface: 'enamel', skin: paint( [ 0.17, 0.05, 0.028 ], 0.05 ).skin, layers: paint( [ 0.17, 0.05, 0.028 ], 0.05 ).layers }, oblong( - 0.08, - 0.02, - 0.008, 0.032 ), { dust: 0.3, worn: 0.5 }, 0.012 ) ] },
	glass: { posts: { member: flatBar( INOX, - 0.03, - 0.01, - 0.025, 0.025 ), every: 1.4, sunk: 0.1, aside: - 0.05, under: 0.02 }, top: pipe( INOX, HAND, - 0.07, 0, { dust: 0.2 } ), glass: { ...PANES.safe, from: 0.06, under: 0.07, gap: 0.035, aside: - 0.07 } },
	/** glass alone, held in a shoe along its foot */
	bare: { glass: { ...PANES.safe, from: - 0.02, under: 0, gap: 0.006, aside: - 0.05 }, lines: { member: memberAt( flatBar( ALLOY, - 0.03, 0.03, - 0.06, 0.06, { dust: 0.4 } ), - 0.05 ), at: [ 0 ] }, posts: { every: 1.3 } },
	sheet: { ...tubes( GREY, 0.019, 1, [] ), lines: undefined, panel: { member: flatBar( GREY, - 0.052, - 0.049, 0.09, 0.88, { rust: 0.2, rain: 0.4 } ) } },
	/** plain bars of iron on a landing hung before a house */
	iron: { posts: { member: flatBar( BLACK, - 0.02, 0.02, - 0.005, 0.005, { rust: 0.3 } ), every: 0.9, sunk: 0.08, aside: - 0.02 }, top: flatBar( BLACK, - 0.04, 0, - 0.01, 0, { rust: 0.25, dust: 0.4 } ), lines: { member: flatBar( BLACK, - 0.024, - 0.016, - 0.02, 0.02, { rust: 0.3 } ), at: [ 0.45 ] }, bars: { member: pipe( BLACK, 0.006 ), apart: 0.13, from: 0, under: 0.01, aside: - 0.02 } },
	// ---- round a yard and along a street
	/** wire woven into diamonds between tubes; upright bars of iron as high as a man; sheets round a building site; a kerb, a length at a time */
	woven: { posts: { member: pipe( ZINC, 0.024, 0, 0, { dust: 0.3 } ), every: 3, sunk: 0.05 }, top: pipe( ZINC, 0.016 ), lines: { member: pipe( ZINC, 0.0016 ), at: [ 0.06, 0.9 ] }, lattice: { member: pipe( ZINC, 0.0015 ), apart: 0.05, from: 0.05, under: 0.02 } },
	railings: { posts: { member: flatBar( BLACK, - 0.025, 0.025, - 0.025, 0.025, { rust: 0.15 } ), every: 2.4, sunk: 0.05 }, lines: { member: flatBar( BLACK, - 0.006, 0.006, - 0.02, 0.02, { rust: 0.15 } ), at: [ 0.15, 1.5 ] }, bars: { member: pipe( BLACK, 0.009 ), apart: 0.12, from: 0.08, under: 0 } },
	hoarding: { posts: { member: flatBar( ZINC, - 0.06, - 0.01, - 0.025, 0.025, { rust: 0.2 } ), every: 2, sunk: 0.05 }, lines: { member: memberAt( pipe( ZINC, 0.021 ), - 0.03 ), at: [ 0.4, 1.7 ] }, panel: { member: flatBar( paint( COLOURS.blue, 0.05 ), 0, 0.003, 0.03, 1.95, { rust: 0.15, rain: 0.4 } ) } },
	kerb: { top: [ strip( STONE_GREY, [ [ 0, - 0.3 ], [ 0.15, - 0.3 ], [ 0.15, 0 ], [ 0.018, 0 ], [ 0, - 0.02 ] ], { dust: 0.5, rain: 0.2, worn: 0.3 }, 0.004 ) ], most: 1, joint: 0.006 },
} as const satisfies Record<string, RailKit>;

/** What a landing is made of, to go with each. */
export const LANDINGS = {
	cast: { slab: { look: CAST_GREY, wear: { worn: 0.5, dust: 0.4 } } }, faced: { slab: { look: CAST_GREY }, cover: TILED.floor, under: PLASTER }, red: { slab: { look: CAST_GREY }, cover: TILED.redfloor, under: PLASTER },
	plate: { slab: { look: GREY, wear: { dust: 0.6, rust: 0.2 } }, edge: memberAt( trough( GREY, 0.2, 0.06, 0.008, { rust: 0.2 } ), 0.008, - 0.1, - 1 ) },
	grating: { joists: { member: flatBar( ZINC, - 0.002, 0.002, - 0.03, 0, { dust: 0.3 } ), apart: 0.034 }, edge: memberAt( trough( ZINC, 0.2, 0.06, 0.007 ), 0.007, - 0.1, - 1 ) },
	iron: { joists: { member: flatBar( BLACK, - 0.005, 0.005, - 0.02, 0, { rust: 0.3 } ), apart: 0.04 }, edge: flatBar( BLACK, - 0.01, 0, - 0.08, 0.02, { rust: 0.3, dust: 0.3 } ) },
} as const satisfies Record<string, FloorKit>;

export const CITY_STAIRS = {
	/** a stair in a block of flats, an escape at the back of a hall, one for engineers, one in a villa */
	block: { flights: { other: FLIGHTS.faced }, floors: { other: LANDINGS.faced }, rails: { other: RAILS.wooden } } as StoreyedKit,
	escape: { flights: { other: FLIGHTS.plate }, floors: { other: LANDINGS.plate }, rails: { other: RAILS.bars }, posts: { other: { member: beam( GREY, 0.14, 0.14, 0.007, 0.012, { rust: 0.2, rain: 0.3 } ) } } } as StoreyedKit,
	works: { flights: { other: FLIGHTS.grating }, floors: { other: LANDINGS.grating }, rails: { other: RAILS.zinc } } as StoreyedKit,
	villa: { flights: { other: FLIGHTS.floating }, floors: { other: LANDINGS.cast }, rails: { other: RAILS.bare } } as StoreyedKit,
	bare: { flights: { other: FLIGHTS.cast }, floors: { other: LANDINGS.cast }, rails: { other: RAILS.tubes } } as StoreyedKit,
};
/** One storey of a stair that turns back, its middle at 0. */
const turned = ( high: number, wide: number, room: readonly [ number, number ], open: boolean, turn = 0 ): Skeleton => moved( stairs( { high, wide, room, open, turn: 'back', rail: { high: open ? 1.05 : 0.95, outer: open } } ), [ - room[ 0 ] / 2, 0, room[ 1 ] / 2 ], turn );

export const CITY_STAIR_SAMPLES: Readonly<Record<string, Sample<typeof CITY_STAIRS>>> = {
	blockstair: ( build, { block }, seed ) => built( build, { age: 0.4, damp: 0.02, coarse: 1.4 }, seed, turned( 2.8, 1.1, [ 4.6, 2.35 ], false ), block ),
	escapestair: ( build, { escape }, seed ) => built( build, { age: 0.5, damp: 0.1, coarse: 1.4 }, seed, turned( 3, 0.9, [ 4.8, 1.95 ], true ), escape ),
	workstair: ( build, { works }, seed ) => built( build, { age: 0.4, damp: 0.05, coarse: 1.4 }, seed, turned( 2.4, 0.8, [ 4.4, 1.75 ], true ), works ),
	villastair: ( build, { villa }, seed ) => built( build, { age: 0.1, damp: 0.02, coarse: 1.4 }, seed, moved( stairs( { high: 2.8, wide: 1, room: [ 5, 1 ], open: true, turn: 'straight', rail: { high: 0.95 } } ), [ - 2.3, 0, 0.5 ] ), villa ),
	barestair: ( build, { bare }, seed ) => built( build, { age: 0.5, damp: 0.1, coarse: 1.4 }, seed, moved( stairs( { high: 1.9, wide: 1.6, room: [ 5, 2 ], rail: { high: 1, outer: true } } ), [ - 1.4, 0, 0.8 ], 0.5 ), bare ),
};
