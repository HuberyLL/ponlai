// The things a list of those who cultivate has by name: each one of the general makings ( ../RoundWork.ts, Faces.ts,
// Shine.ts, Cells.ts, making/Crag.ts ) with its numbers. A new one is a few numbers more here, and no code.
import type { Cells } from '../Cells.ts';
import { leavesOf, pillarOf, slabOf } from '../Faces.ts';
import { type Ring, type RoundWork, platformOf, rimmedHoop } from '../RoundWork.ts';
import { COATED } from '../china/Paints.ts';
import { STONES } from '../china/Stones.ts';
import type { Extras } from './Building.ts';
import { DARK, GREAT_BRONZE, GREY, type Look, PALE, WARM_BRONZE, glow } from './Looks.ts';
import { LAMP_OUT, SOUL_LAMP, beastly, cords, curtain, grounded, motif, rays, rockOf, row, shafted, shell } from './Stuffs.ts';

const at = ( look: Look, fine: number ): Look => ( { ...look, fine } ), BRONZE = at( GREAT_BRONZE, 0.007 ), WARM = at( WARM_BRONZE, 0.006 );
// ---- a floor in rings: bands of ornament, light in one of them, two steps
const FLOOR = platformOf( {
	look: at( GREY, 0.006 ), light: { look: glow( 'water', 0.028 ), deep: 0.014 }, thick: 0.18,
	hub: { radius: 0.9, deep: 0.036, lit: true, of: [ { from: 0.8, to: 0.8, count: 8, as: 'lines', wide: 0.02 }, { from: 0, to: 0.74, count: 8, as: 'star', skip: 3, wide: 0.014 } ] },
	bands: [
		{ wide: 0.42, pieces: 8, of: [ motif( 'fret', 0.018, 0.016 ) ], times: 16 }, { wide: 0.5, pieces: 12, of: [ motif( 'signs', 0.018, 0.034, { cut: true, first: 40 } ) ], times: 12, lit: true, look: at( DARK, 0.006 ) },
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
	// ---- light in a frame
	jamb: slabOf( at( DARK, 0.007 ), [ 0.62, 5, 1.1 ], { front: shafted( 0.016, 0.022 ), edges: shafted( 0.02, 0.022 ) } ), headstone: slabOf( at( DARK, 0.007 ), [ 4, 0.74, 1.24 ], { front: grounded( 'hooks', 0.03, 0.03 ) } ), sill: slabOf( at( DARK, 0.007 ), [ 4.2, 0.2, 1.5 ], {} ),
	goldLight: curtain( 'metal', 0.55 ), fallingRays: rays( 'metal', 0.42, 0.7 ), skyCord: cords( 'water', 1, 0, 0.012 ),
	// ---- rock
	stack: { as: 'rock', of: rockOf( [ [ - 1, 3.6 ], [ 3, 2.9 ], [ 7, 2.5 ], [ 10.6, 3 ], [ 12.4, 3.5 ], [ 13, 3.3 ] ], { level: true, fine: 0.06 } ) },
	adrift: { as: 'rock', of: rockOf( [ [ - 5.4, 0.1 ], [ - 4.2, 0.8 ], [ - 2, 1.9 ], [ - 0.6, 2.5 ], [ 0, 2.3 ] ], { level: true, fine: 0.045, uneven: { share: 0.2, high: 4 } } ) },
	// ---- the same as large as a mountain asks for
	greatFloor: platformOf( {
		look: at( PALE, 0.012 ), light: { look: glow( 'metal', 0.03 ), deep: 0.02 }, thick: 0.24,
		hub: { radius: 1.6, deep: 0.05, lit: true, of: [ { from: 1.45, to: 1.45, count: 8, as: 'lines', wide: 0.03 }, { from: 0, to: 1.34, count: 8, as: 'star', skip: 3, wide: 0.022 } ] },
		bands: [
			{ wide: 0.9, pieces: 12, of: [ motif( 'signs', 0.034, 0.05, { cut: true, first: 11 } ) ], times: 12, lit: true, look: at( DARK, 0.012 ) }, { wide: 0.7, pieces: 16, of: [ motif( 'fret', 0.03, 0.026 ) ], times: 32 },
			{ wide: 3.6, pieces: 32, rows: 3, times: 8, of: [ motif( 'wisps', 0.055, 0.045, { every: 1.15 } ) ] }, { wide: 0.45, pieces: 32, sunk: 0.2 }, { wide: 1.1, pieces: 36, of: [ motif( 'hooks', 0.036, 0.034 ) ], times: 36 }, { wide: 1.6, pieces: 48, rows: 2 },
		],
		steps: [ ...Array.from( { length: 3 }, () => ( { high: 0.17, out: 0.36, pieces: 60 } ) ), { high: 1.2, out: 0.7, pieces: 60, look: at( PALE, 0.01 ), frieze: [ motif( 'wisps', 0.024, 0.04 ) ], times: 60 } ],
	} ),
	greatHoop: hoopOf( 11, 1, 0.42, 36, [ { on: 'up', between: [ 10.16, 10.84 ], of: [ motif( 'hooks', 0.03, 0.03 ) ], times: 72 }, { on: 'down', between: [ 10.16, 10.84 ], of: [ motif( 'hooks', 0.03, 0.03 ) ], times: 72 }, { on: 'out', between: [ - 0.14, 0.14 ], of: [ motif( 'beads', 0.02, 0.05, { every: 1.6 } ) ], times: 36 } ], at( WARM_BRONZE, 0.014 ), 0.035 ),
	broadHoop: hoopOf( 8.6, 0.7, 0.36, 30, [ { on: 'up', between: [ 8, 8.5 ], of: [ motif( 'fret', 0.026, 0.03 ) ], times: 90 }, { on: 'down', between: [ 8, 8.5 ], of: [ motif( 'fret', 0.026, 0.03 ) ], times: 90 } ], at( WARM_BRONZE, 0.014 ), 0.03 ),
	/** a ring of stone that stands on its edge, for a gate that leads far away */
	stoneRing: { as: 'round', high: 1, rings: [ { look: at( DARK, 0.012 ), section: rimmedHoop( [ 2.5, 3.5 ], [ - 0.55, 0.55 ], 0.05 ), pieces: 16, joint: 0.006, bands: ( [ 'up', 'down' ] as const ).map( ( on ) => ( { on, between: [ 2.68, 3.32 ], of: [ motif( 'signs', 0.026, 0.05, { first: 60 } ) ], times: 16 } ) ) } ] },
	ringLight: { as: 'light', of: 'disc', look: { surface: 'lightVeil', colour: [ 0.1, 0.42, 0.95 ], fine: 0.08 }, even: 0.42, rim: 0.7 },
	greatPillar: pillarOf( at( GREY, 0.014 ), { wide: 1.9, high: 13, blocks: 6, shaft: shafted( 0.036, 0.05 ), foot: [ { high: 0.6, out: 0.42 }, { high: 0.24, out: 0.42, to: 0.12 }, { high: 0.6, out: 0.12, of: row( 'fret', 0.034, 0.036 ) }, { high: 0.16, out: 0.12, to: 0.001 } ], cap: [ { high: 0.2, out: 0.001, to: 0.14 }, { high: 0.6, out: 0.14, of: row( 'hooks', 0.034, 0.036 ) }, { high: 0.34, out: 0.14, to: 0.5 }, { high: 0.42, out: 0.5 }, { high: 0.3, out: 0.12 } ] } ),
	greatLeaves: leavesOf( at( GREAT_BRONZE, 0.012 ), [ 6.4, 9.6, 0.5 ], beastly( 0.042, 0.06 ) ),
	greatLintel: slabOf( at( GREY, 0.014 ), [ 12.6, 1.7, 2 ], { front: grounded( 'hooks', 0.06, 0.055 ) } ), capstone: slabOf( at( GREY, 0.02 ), [ 14, 0.7, 2.8 ], {} ),
	post: pillarOf( at( DARK, 0.01 ), { wide: 0.62, high: 3.4, blocks: 1, shaft: shafted( 0.014, 0.02 ), foot: [ { high: 0.26, out: 0.12 }, { high: 0.1, out: 0.12, to: 0.001 } ], cap: [ { high: 0.1, out: 0.001, to: 0.1 }, { high: 0.16, out: 0.1 }, { high: 0.3, out: 0.02, to: - 0.2 } ] } ),
	gateLight: curtain( 'metal', 0.69, { rim: 0.9 } ), sideLight: curtain( 'metal', 0.56, { rim: 0.7 } ), blueLight: curtain( 'water', 0.5 ), wardShell: shell( 'water', 1.2 ), wardCords: cords( 'water', 8, 0.72, 0.02 ),
	hoopCords: cords( 'metal', 12, 1.6, 0.016 ), hoopRays: rays( 'metal', 1.2, 1.3, 0.4 ), lampRays: rays( 'metal', 0.1, 0.16, 0.35 ),
	peak: { as: 'rock', of: rockOf( [ [ - 34, 17 ], [ - 24, 13.6 ], [ - 12, 11.6 ], [ - 4, 11.4 ], [ - 1, 12.4 ], [ 0, 12 ] ], { level: true, fine: 0.13 } ) },
	islet: { as: 'rock', of: rockOf( [ [ - 13, 0.4 ], [ - 10, 2.2 ], [ - 5, 5 ], [ - 1.4, 6.8 ], [ 0, 6.4 ] ], { level: true, fine: 0.09, uneven: { share: 0.2, high: 6 } } ) },
	cliff: { as: 'rock', of: rockOf( [ [ - 1, 24 ], [ 8, 22.6 ], [ 17, 21.4 ], [ 26, 19.6 ], [ 32, 15 ], [ 35, 9 ] ], { fine: 0.15 } ) },
	chainPost: slabOf( at( DARK, 0.012 ), [ 0.6, 2, 0.6 ], {} ),
};
// ---- a wall of cells: an arch with a point, a lamp in each
const ogee = ( w: number, h: number ): Array<[ number, number ]> => { const out: Array<[ number, number ]> = [ [ - w, - h ], [ - w, - h ] ], up = h * 0.12; for ( let k = 0; k <= 6; k ++ ) { const t = k / 6; out.push( [ - w * Math.cos( t * 1.05 ) ** 1.4 * ( 1 - 0.0 * t ), up + ( h - up ) * 0.72 * Math.sin( t * 1.05 ) ] ); } out.push( [ - 0.16 * w, 0.83 * h ], [ 0, h ] ); return [ ...out, [ 0, h ], ...out.slice( 2, - 1 ).reverse().map( ( [ x, y ] ): [ number, number ] => [ - x, y ] ), [ w, - h ], [ w, - h ] ]; };
const LAMP_CELLS: Cells = {
	cell: [ 0.34, 0.42, 0.26 ], thick: 0.022, board: { ...COATED, fine: 0.004 }, back: { ...STONES.step, size: [ 0.9, 0.42, 0.05 ], surface: 'lacquer', skin: COATED.skin, layers: COATED.layers, fine: 0.006 },
	front: { ...COATED, fine: 0.0024, form: { kind: 'sawn', straight: false, thick: 0.024, line: [ [ - 0.17, - 0.21 ], [ 0.17, - 0.21 ], [ 0.17, 0.21 ], [ - 0.17, 0.21 ] ].flatMap( ( p ) => [ p, p ] ) as Array<[ number, number ]>, holes: [ ogee( 0.135, 0.168 ) ] } },
	holds: [ { name: 'burning', of: SOUL_LAMP, share: 0.8, high: 0.56 }, { name: 'out', of: LAMP_OUT, share: 0.1, high: 0.56 } ],
	foot: { ...STONES.step, size: [ 1.1, 0.3, 0.42 ], fine: 0.005 }, head: { ...STONES.step, size: [ 1.4, 0.16, 0.34 ], surface: 'lacquer', skin: COATED.skin, layers: COATED.layers, fine: 0.005 },
};
export const CELLS: NonNullable<Extras[ 'cells' ]> = { lamps: LAMP_CELLS };
