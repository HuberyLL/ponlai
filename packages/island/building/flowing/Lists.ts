// What white and flowing buildings are of: a list for each, and what several of them share.
import type { CellPane } from '../../../render/building.ts';
import { oblong, tube } from '../Drawn.ts';
import type { FloorKit } from '../Floors.ts';
import type { Cover, NetKit, Panelled, RibKit, SurfaceKit } from '../Surfaced.ts';
import type { By } from '../city/Building.ts';
import { ALLOY, CASTS, CAST_GREY, PLASTER, STONE_GREY, WHITE_FACE } from '../city/Looks.ts';
import { FLIGHTS, RAILS } from '../city/Stairs.ts';
import type { FlowingKit } from './Building.ts';
import { DARK_METAL, FIBRE_ROSE, FIBRE_SAND, FIBRE_WHITE, FOIL, GREY_METAL, PAINTED, POURED, TILE_GLOSS, TROWELLED, WHITE_MARBLE, WHITE_METAL } from './Stuffs.ts';

// ---- what is laid all over, in panels, along an edge

const PAINT: Cover = { look: PAINTED, fine: 0.09, wear: { rain: 0.45, dust: 0.3, worn: 0.5 }, marks: 0.8, more: TROWELLED }, RAW: Cover = { look: POURED, fine: 0.09, wear: { rain: 0.35, dust: 0.25, worn: 0.6 }, marks: 0.7, more: TROWELLED };
const METALLIC: Panelled = { look: WHITE_METAL, long: 3.6, tall: 1.5, joint: 0.02, thick: 0.05, fine: 0.14, round: 0.012, wear: { rain: 0.3, dust: 0.25 }, marks: 0.5 };
const GLASS: CellPane = { surface: 'clear', thick: 0.012, dust: 0.3, fine: 0.3 }, DARK_GLASS: CellPane = { ...GLASS, surface: 'coated', dust: 0.25 };
const bar = ( look: RibKit[ 'look' ], high: number, wide: number, more: Partial<NonNullable<NetKit[ 'bar' ]>> = {} ) => ( { look, high, wide, ...more } );
const glazedNet = ( look: RibKit[ 'look' ], high = 0.12, wide = 0.06, glass = GLASS ): NetKit => ( { bar: bar( look, high, wide ), cell: { as: 'pane', glass, at: - 0.02, gap: wide / 2 - 0.008 } } );

const CAST_FLOOR: FloorKit = { slab: { look: CAST_GREY, round: 0.01 }, under: { ...PLASTER, name: 'flat ceiling', cell: 0.12 } }, WATER: FloorKit = { slab: { look: DARK_METAL } }, PLAIN = { front: { ...WHITE_FACE, cell: 0.05 }, back: PLASTER } as const;
const FLOORS_OF: By<FloorKit> = { pool: WATER, floor: CAST_FLOOR, ceiling: CAST_FLOOR, other: CAST_FLOOR };

const list = ( surfaces: By<SurfaceKit>, more: Partial<FlowingKit> = {} ): FlowingKit => ( { surfaces, floors: FLOORS_OF, walls: { other: PLAIN }, posts: { other: { look: PAINTED, wear: { rain: 0.3 }, round: 0.03 } }, bars: { other: { look: PAINTED, wear: { rain: 0.3 } } }, rails: { other: RAILS.glass }, flights: { other: FLIGHTS.cast }, ...more } );
const TILES: Panelled = { look: TILE_GLOSS, long: 4, tall: 2.3, joint: 0.045, thick: 0.05, fine: 0.2, arrow: 0.42, round: 0.012, differ: 0.7, wear: { rain: 0.22, worn: 0.25 }, marks: 0.3 };

export const FLOWING_LISTS: Readonly<Record<string, FlowingKit>> = {
	saucer: list( { shell: { face: PAINT }, window: { nets: { window: glazedNet( FIBRE_SAND, 0.24, 0.12, DARK_GLASS ) } }, ramp: { face: PAINT }, way: { face: { look: { ...FIBRE_SAND, skin: { ...FIBRE_SAND.skin, beds: [ [ 0.42, 0.07, 0.045 ], [ 0.38, 0.06, 0.04 ], [ 0.46, 0.08, 0.05 ] ] } }, fine: 0.08, wear: { dust: 0.35, worn: 0.5 } } }, rail: { nets: { 'rail panel': { bar: bar( PAINTED, 0.05, 0.05 ), cell: { as: 'pane', glass: { ...DARK_GLASS, thick: 0.01 }, at: - 0.01, gap: 0.02 } } }, trails: { 'hand rail': { look: PAINTED, line: tube( 0.06, 0, 0, 14 ), fine: 0.03, round: 0 } } } } ),
	wound: list( { band: { face: { ...PAINT, fine: 0.12 } }, drum: { face: { ...PAINT, look: FIBRE_WHITE, fine: 0.2 } }, slot: { nets: { other: glazedNet( DARK_METAL, 0.1, 0.06, DARK_GLASS ) } } }, { walls: { behind: { front: { ...CASTS.granite, size: [ 1.5, 1.5 ], fits: true, name: 'behind' }, back: PLASTER }, other: PLAIN } } ),
	towers: list( { band: { panels: { ...METALLIC, long: 2.4, tall: 0.8, fine: 0.2 } }, glass: { nets: { other: glazedNet( DARK_METAL, 0.12, 0.05, DARK_GLASS ) } } } ),
	turned: list( { balconies: { ribs: { slab: { look: FIBRE_WHITE, round: 0.02, fine: 0.2, most: 6, joint: 0.01, wear: { rain: 0.4 } } }, trails: { rail: { look: { ...ALLOY }, line: oblong( - 0.45, 0.45, - 0.012, 0.012 ), fine: 0.3, most: 3, joint: 0.03 } } }, inner: { nets: { panes: glazedNet( DARK_METAL, 0.1, 0.06, DARK_GLASS ) }, ribs: { divide: { look: FIBRE_WHITE, fine: 0.3 } } }, core: { face: { look: FIBRE_WHITE, fine: 0.5 } } } ),
	arena: list( { foil: { nets: { foil: { bar: bar( GREY_METAL, 0.16, 0.12 ), cell: { as: 'cushion', look: FOIL, full: [ 0.24, 0.14 ], at: 0, gap: 0.05, fine: 0.3, wear: { rain: 0.15, dust: 0.2 } } } }, rim: { look: GREY_METAL, roll: 0.3 } }, behind: { face: { look: FIBRE_WHITE, fine: 0.6 } }, foot: { nets: { gates: glazedNet( GREY_METAL, 0.14, 0.08, DARK_GLASS ) } } } ),
	sails: list( { podium: { panels: { look: FIBRE_ROSE, long: 1.83, tall: 6, joint: 0.02, thick: 0.05, fine: 0.4, round: 0.01, wear: { rain: 0.4, worn: 0.3 }, marks: 0.5 } }, sail: { panels: TILES, inside: { look: POURED, fine: 0.2 }, rim: { look: POURED, roll: 0.05, fine: 0.12, wear: { rain: 0.3 } }, ribs: { fan: { look: POURED, round: 0.05, fine: 0.2 } } }, 'side sail': { panels: { ...TILES, arrow: 0, long: 2.3 }, inside: { look: POURED, fine: 0.2 }, rim: { look: POURED, roll: 0.05, fine: 0.12 } }, mouth: { nets: { mouth: glazedNet( DARK_METAL, 0.3, 0.09, DARK_GLASS ) } } }, { rails: { other: RAILS.zinc } } ),
	wave: list( { sheet: { panels: { ...METALLIC, long: 3.4, tall: 1.9, fine: 0.2, joint: 0.03 }, inside: { look: PAINTED, fine: 0.3 }, rim: { look: WHITE_METAL, roll: 0.5, fine: 0.12 } } }, { nets: { front: glazedNet( GREY_METAL, 0.22, 0.08, DARK_GLASS ) } } ),
	drop: list( { drop: { face: RAW, inside: { look: POURED, fine: 0.09, wear: { worn: 0.5 }, more: TROWELLED }, rim: { look: POURED, roll: 0.03 } } }, { floors: { floor: { slab: { look: CAST_GREY } } } } ),
	flower: list( { leaf: { panels: { look: WHITE_MARBLE, long: 1.3, tall: 0.75, joint: 0.012, thick: 0.03, fine: 0.16, round: 0.004, shift: 0.5, apart: true, differ: 0.6, wear: { rain: 0.35, dust: 0.2 } }, inside: { look: FIBRE_WHITE, fine: 0.2 }, rim: { look: WHITE_MARBLE, roll: 0.04, fine: 0.06 } }, steps: { face: { look: WHITE_MARBLE, fine: 0.1 } } }, { floors: { podium: { slab: { look: STONE_GREY } }, pool: WATER } } ),
	crown: list( { ribs: { ribs: { rib: { look: PAINTED, line: [ [ 0, - 0.3 ], [ 0, 0.3 ], [ - 0.32, 0.5 ], [ - 1, 0.24 ], [ - 1, - 0.24 ], [ - 0.32, - 0.5 ] ], round: 0.12, fine: 0.12, wear: { rain: 0.5, worn: 0.5, dust: 0.2 } } } }, glass: { nets: { glass: { ...glazedNet( DARK_METAL, 0.05, 0.03 ), some: [ [ 0.2, 0.3, 0.42 ], [ 0.12, 0.3, 0.26 ] ].map( () => ( { share: 0.12, cell: { as: 'pane' as const, glass: DARK_GLASS, at: - 0.02, gap: 0.01 } } ) ) }, 'high glass': glazedNet( DARK_METAL, 0.08, 0.06, DARK_GLASS ) }, ribs: { spine: { look: GREY_METAL, fine: 0.2 } } }, ring: { face: PAINT }, kerb: { face: { ...RAW, fine: 0.12 } } } ),
	wings: list( { hall: { ribs: { rib: { look: WHITE_METAL, round: 0.03, fine: 0.12, wear: { rain: 0.25, dust: 0.3 } } }, nets: { glass: glazedNet( WHITE_METAL, 0.14, 0.06 ) }, trails: { arch: { look: WHITE_METAL, line: oblong( - 0.6, 0.6, - 0.5, 0.9 ), round: 0.08, fine: 0.12 }, base: { look: WHITE_METAL, line: oblong( - 0.8, 0.8, - 0.5, 0.1 ), round: 0.08, fine: 0.12 } } } } ),
	bubbles: list( { foot: { face: RAW } }, { nets: { cells: { bar: bar( GREY_METAL, 0.2, 0.2, { as: 'round' } ), cell: { as: 'cushion', glass: { surface: 'clear', thick: 0.0004, dust: 0.5, fine: 0.3 }, full: [ 0.16, 0.1 ], at: 0.12, gap: 0.12, fine: 0.35 } }, under: { bar: bar( GREY_METAL, 0.12, 0.12, { as: 'round' } ), cell: { as: 'open' } }, braces: { bar: bar( GREY_METAL, 0.09, 0.09, { as: 'round' } ), cell: { as: 'open' } } } } ),
};
