// The things a list of those who cultivate has by name: each one of the general makings ( ../RoundWork.ts, Faces.ts,
// Cells.ts ) with its numbers. A new one is a few numbers more here, and no code.
import type { Cells } from '../Cells.ts';
import { leavesOf, pillarOf, slabOf } from '../Faces.ts';
import { type Ring, type RoundWork, drumOf, platformOf, rimmedHoop } from '../RoundWork.ts';
import { STONES } from '../china/Stones.ts';
import type { Extras } from './Building.ts';
import { DARK, GREAT_BRONZE, GREY, type Look, PALE, WARM_BRONZE } from './Looks.ts';
import { BOOKS, ROLLS, ROSEWOOD, SLIPS, beastly, grounded, motif, row, shafted } from './Stuffs.ts';

const at = ( look: Look, fine: number ): Look => ( { ...look, fine } ), BRONZE = at( GREAT_BRONZE, 0.007 ), WARM = at( WARM_BRONZE, 0.006 );
// ---- a floor in rings: bands of ornament, two steps
const FLOOR = platformOf( {
	look: at( GREY, 0.006 ), thick: 0.18,
	hub: { radius: 0.9, deep: 0.036, of: [ { from: 0.8, to: 0.8, count: 8, as: 'lines', wide: 0.02 }, { from: 0, to: 0.74, count: 8, as: 'star', skip: 3, wide: 0.014 } ] },
	bands: [
		{ wide: 0.42, pieces: 8, of: [ motif( 'fret', 0.018, 0.016 ) ], times: 16 }, { wide: 0.5, pieces: 12, of: [ motif( 'signs', 0.018, 0.034, { cut: true, first: 40 } ) ], times: 12, look: at( DARK, 0.006 ) },
		{ wide: 2, pieces: 24, rows: 2, times: 8, of: [ motif( 'wisps', 0.03, 0.026, { every: 1.1 } ) ] }, { wide: 0.3, pieces: 24, sunk: 0.14 }, { wide: 0.56, pieces: 24, of: [ motif( 'hooks', 0.02, 0.018 ) ], times: 24 }, { wide: 0.5, pieces: 24 },
	],
	steps: [ { high: 0.17, out: 0.36, pieces: 30 }, { high: 0.52, out: 0.3, pieces: 30, frieze: [ motif( 'petals', 0.012, 0.03 ) ], times: 90 } ],
} );
// ---- hoops one in the other, as on the instrument that shows the heavens
const hoopOf = ( radius: number, wide: number, thick: number, pieces: number, of: Ring[ 'bands' ] = [], look: Look = WARM, deep = 0.012 ): RoundWork => ( { as: 'round', high: 1, rings: [ { look, section: rimmedHoop( [ radius - wide, radius ], [ - thick / 2, thick / 2 ], deep ), pieces, joint: 0, bands: of } ] } );
const marked = ( radius: number, wide: number, times: number, line: number ): Ring[ 'bands' ] => ( [ 'up', 'down' ] as const ).map( ( on ) => ( { on, between: [ radius - 0.84 * wide, radius - 0.16 * wide ], of: [ motif( 'wisps', line, 0.012 ) ], times } ) );
export const WORKS: Extras[ 'things' ] = {
	floor: FLOOR,
	hoopGreat: hoopOf( 2.3, 0.26, 0.12, 12, marked( 2.3, 0.26, 24, 0.012 ) ), hoopMiddle: hoopOf( 1.95, 0.2, 0.1, 12, marked( 1.95, 0.2, 24, 0.01 ) ), hoopSmall: hoopOf( 1.66, 0.14, 0.08, 12 ),
	altar: platformOf( { look: at( DARK, 0.006 ), hub: { radius: 0.4, deep: 0.014, of: [ { from: 0.33, to: 0.33, count: 8, as: 'lines', wide: 0.014 } ] }, bands: [ { wide: 0.5, pieces: 8, of: [ motif( 'coil', 0.014, 0.014 ) ], times: 8 } ], steps: [ { high: 0.62, out: 0.1, pieces: 8, frieze: [ motif( 'wisps', 0.012, 0.016 ) ], times: 16 }, { high: 0.16, out: 0.4, pieces: 12 }, { high: 0.16, out: 0.4, pieces: 12 } ] } ),
	// ---- a gate of bronze between two pillars
	leaves: leavesOf( BRONZE, [ 3.4, 6, 0.22 ], beastly( 0.024, 0.036 ) ),
	pillar: pillarOf( at( GREY, 0.008 ), { wide: 1, high: 7.2, blocks: 4, shaft: shafted( 0.02, 0.028 ), foot: [ { high: 0.34, out: 0.2 }, { high: 0.14, out: 0.2, to: 0.06 }, { high: 0.3, out: 0.06, of: row( 'fret', 0.018, 0.02 ) }, { high: 0.1, out: 0.06, to: 0.001 } ], cap: [ { high: 0.12, out: 0.001, to: 0.08 }, { high: 0.3, out: 0.08, of: row( 'hooks', 0.018, 0.02 ) }, { high: 0.18, out: 0.08, to: 0.26 }, { high: 0.22, out: 0.26 } ] } ),
	lintel: slabOf( at( GREY, 0.008 ), [ 5.5, 0.9, 0.9 ], { front: grounded( 'hooks', 0.036, 0.034 ) } ),
	// ---- the same as large as a mountain asks for
	greatFloor: platformOf( {
		look: at( PALE, 0.012 ), thick: 0.24,
		hub: { radius: 1.6, deep: 0.05, of: [ { from: 1.45, to: 1.45, count: 8, as: 'lines', wide: 0.03 }, { from: 0, to: 1.34, count: 8, as: 'star', skip: 3, wide: 0.022 } ] },
		bands: [
			{ wide: 0.9, pieces: 12, of: [ motif( 'signs', 0.034, 0.05, { cut: true, first: 11 } ) ], times: 12, look: at( DARK, 0.012 ) }, { wide: 0.7, pieces: 16, of: [ motif( 'fret', 0.03, 0.026 ) ], times: 32 },
			{ wide: 3.6, pieces: 32, rows: 3, times: 8, of: [ motif( 'wisps', 0.055, 0.045, { every: 1.15 } ) ] }, { wide: 0.45, pieces: 32, sunk: 0.2 }, { wide: 1.1, pieces: 36, of: [ motif( 'hooks', 0.036, 0.034 ) ], times: 36 }, { wide: 1.6, pieces: 48, rows: 2 },
		],
		steps: [ ...Array.from( { length: 3 }, () => ( { high: 0.17, out: 0.36, pieces: 60 } ) ), { high: 1.2, out: 0.7, pieces: 60, look: at( PALE, 0.01 ), frieze: [ motif( 'wisps', 0.024, 0.04 ) ], times: 60 } ],
	} ),
	greatHoop: hoopOf( 11, 1, 0.42, 36, [ { on: 'up', between: [ 10.16, 10.84 ], of: [ motif( 'hooks', 0.03, 0.03 ) ], times: 72 }, { on: 'down', between: [ 10.16, 10.84 ], of: [ motif( 'hooks', 0.03, 0.03 ) ], times: 72 }, { on: 'out', between: [ - 0.14, 0.14 ], of: [ motif( 'beads', 0.02, 0.05, { every: 1.6 } ) ], times: 36 } ], at( WARM_BRONZE, 0.014 ), 0.035 ),
	broadHoop: hoopOf( 8.6, 0.7, 0.36, 30, [ { on: 'up', between: [ 8, 8.5 ], of: [ motif( 'fret', 0.026, 0.03 ) ], times: 90 }, { on: 'down', between: [ 8, 8.5 ], of: [ motif( 'fret', 0.026, 0.03 ) ], times: 90 } ], at( WARM_BRONZE, 0.014 ), 0.03 ),
	/** a ring of stone that stands on its edge, for a gate that leads far away */
	stoneRing: { as: 'round', high: 1, rings: [ { look: at( DARK, 0.012 ), section: rimmedHoop( [ 2.5, 3.5 ], [ - 0.55, 0.55 ], 0.05 ), pieces: 16, joint: 0.006, bands: ( [ 'up', 'down' ] as const ).map( ( on ) => ( { on, between: [ 2.68, 3.32 ], of: [ motif( 'signs', 0.026, 0.05, { first: 60 } ) ], times: 16 } ) ) } ] },
	greatPillar: pillarOf( at( GREY, 0.014 ), { wide: 1.9, high: 13, blocks: 6, shaft: shafted( 0.036, 0.05 ), foot: [ { high: 0.6, out: 0.42 }, { high: 0.24, out: 0.42, to: 0.12 }, { high: 0.6, out: 0.12, of: row( 'fret', 0.034, 0.036 ) }, { high: 0.16, out: 0.12, to: 0.001 } ], cap: [ { high: 0.2, out: 0.001, to: 0.14 }, { high: 0.6, out: 0.14, of: row( 'hooks', 0.034, 0.036 ) }, { high: 0.34, out: 0.14, to: 0.5 }, { high: 0.42, out: 0.5 }, { high: 0.3, out: 0.12 } ] } ),
	greatLeaves: leavesOf( at( GREAT_BRONZE, 0.012 ), [ 6.4, 9.6, 0.5 ], beastly( 0.042, 0.06 ) ),
	greatLintel: slabOf( at( GREY, 0.014 ), [ 12.6, 1.7, 2 ], { front: grounded( 'hooks', 0.06, 0.055 ) } ), capstone: slabOf( at( GREY, 0.02 ), [ 14, 0.7, 2.8 ], {} ),
	post: pillarOf( at( DARK, 0.01 ), { wide: 0.62, high: 3.4, blocks: 1, shaft: shafted( 0.014, 0.02 ), foot: [ { high: 0.26, out: 0.12 }, { high: 0.1, out: 0.12, to: 0.001 } ], cap: [ { high: 0.1, out: 0.001, to: 0.1 }, { high: 0.16, out: 0.1 }, { high: 0.3, out: 0.02, to: - 0.2 } ] } ),
	/** what carries a floor high in the air: a trunk of masonry on a broad foot, a few deep courses that step out under the floor, their faces carved */
	greatTrunk: drumOf( { look: at( GREY, 0.02 ), course: 0.86, stone: 1.7, thick: 1, line: [ [ 0, 9 ], [ 1.3, 9 ], [ 1.3, 8.4 ], [ 2.6, 8.4 ], [ 2.6, 4.6 ], [ 16.6, 4.6 ], [ 16.6, 7.6 ], [ 18.2, 7.6 ], [ 18.2, 9.2 ], [ 19.8, 9.2 ], [ 19.8, 10.6 ], [ 20.6, 10.9 ] ], bands: [ { at: 1.3, high: 1.3, times: 24, look: at( GREY, 0.014 ), of: [ motif( 'fret', 0.05, 0.05 ) ] }, { at: 16.6, high: 1.6, times: 20, look: at( GREY, 0.014 ), of: [ motif( 'hooks', 0.044, 0.05 ) ] }, { at: 18.2, high: 1.6, times: 40, look: at( GREY, 0.014 ), of: [ motif( 'petals', 0.03, 0.08 ) ] } ] } ),
	trunk: drumOf( { look: at( GREY, 0.018 ), course: 0.7, stone: 1.3, thick: 0.8, line: [ [ 0, 5 ], [ 1, 5 ], [ 1, 4.5 ], [ 2, 4.5 ], [ 2, 2.4 ], [ 15, 2.4 ], [ 15, 3.9 ], [ 16.2, 3.9 ], [ 16.2, 5 ], [ 17.4, 5 ] ], bands: [ { at: 1, high: 1, times: 16, look: at( GREY, 0.012 ), of: [ motif( 'fret', 0.04, 0.04 ) ] }, { at: 15, high: 1.2, times: 14, look: at( GREY, 0.012 ), of: [ motif( 'hooks', 0.034, 0.04 ) ] }, { at: 16.2, high: 1.2, times: 28, look: at( GREY, 0.012 ), of: [ motif( 'petals', 0.024, 0.06 ) ] } ] } ),
	/** the outer wall of a round house, with its door */
	roundWall: drumOf( { look: at( PALE, 0.02 ), course: 0.52, stone: 1, thick: 0.9, line: [ [ 0, 9.9 ], [ 1.2, 9.9 ], [ 1.2, 9.4 ], [ 11, 9.1 ], [ 11, 9.5 ], [ 12, 9.5 ], [ 12, 9.2 ], [ 12.4, 9.2 ] ], bands: [ { at: 11, high: 1, times: 36, look: at( GREY, 0.012 ), of: [ motif( 'wisps', 0.026, 0.035 ) ] } ], way: { wide: 3.4, high: 6 } } ),
	chainPost: slabOf( at( DARK, 0.012 ), [ 0.6, 2, 0.6 ], {} ),
};
// ---- a wall of shelves for books: slender frames of dark wood, a small bracket in each upper corner
const [ W, H ] = [ 0.31, 0.205 ], corners = ( w: number, h: number ): Array<[ number, number ]> => [ [ - w, - h ], [ w, - h ], [ w, h ], [ - w, h ] ].flatMap( ( p ) => [ p, p ] ) as Array<[ number, number ]>;
const opening = ( w: number, h: number ): Array<[ number, number ]> => { const half: Array<[ number, number ]> = [ [ w, - h ], [ w, - h ], [ w, h - 0.06 ], [ w, h - 0.06 ], [ w - 0.014, h - 0.034 ], [ w - 0.04, h - 0.026 ], [ w - 0.056, h - 0.008 ], [ w - 0.09, h ], [ w - 0.09, h ] ]; return [ ...half, ...half.map( ( [ x, y ] ): [ number, number ] => [ - x, y ] ).reverse() ]; };
const SHELVES: Cells = {
	cell: [ 2 * W, 2 * H, 0.34 ], thick: 0.022, board: { ...ROSEWOOD, fine: 0.005 }, back: { ...STONES.step, size: [ 1, 0.5, 0.03 ], surface: 'lacquer', skin: ROSEWOOD.skin, layers: ROSEWOOD.layers, fine: 0.006 },
	front: { ...ROSEWOOD, fine: 0.003, form: { kind: 'sawn', straight: false, thick: 0.026, line: corners( W, H ), holes: [ opening( W - 0.017, H - 0.015 ) ] } },
	holds: [ ...BOOKS.map( ( of, k ) => ( { name: `books ${ k }`, of, share: 0.17, high: [ 0.54, 0.53, 0.66 ][ k ] } ) ), ...ROLLS.map( ( of, k ) => ( { name: `rolls ${ k }`, of, share: 0.14, high: [ 0.54, 0.46 ][ k ] } ) ), { name: 'slips', of: SLIPS, share: 0.12, high: 0.6 } ],
	foot: { ...STONES.step, size: [ 1.4, 0.2, 0.4 ], surface: 'lacquer', skin: ROSEWOOD.skin, layers: ROSEWOOD.layers, fine: 0.006 }, head: { ...STONES.step, size: [ 1.4, 0.16, 0.42 ], surface: 'lacquer', skin: ROSEWOOD.skin, layers: ROSEWOOD.layers, fine: 0.005 },
};
export const CELLS: NonNullable<Extras[ 'cells' ]> = { shelves: SHELVES };
