// The plate from which a formation is governed: old bronze as broad as two hands, turned, with the eight signs of the
// changes and two rings of writing let into it in gold; five of the stones it lives on are set round it, one of each
// phase, and a boss of white jade in the middle turns.
import { type HeldItem as Item, type Placed, type DrawnRound as Round, crystalOf, roundOf, socketsOf } from '../../../../packages/render/making.ts';
import { sharp } from '../../buildings/Making.ts';
import { OLD_BRONZE, PHASES, crystal, jade, wire } from '../../buildings/cultivation/Looks.ts';

const FACE = { high: 0.0004 }, BANDS: Round[] = [
	{ from: 0.0225, to: 0.0255, count: 1, as: 'lines', rings: 2, wide: 0.0004 }, { from: 0.028, to: 0.041, count: 8, as: 'changes', wide: 0.00115 }, { from: 0.0435, to: 0.0445, count: 1, as: 'lines', rings: 2, wide: 0.0003 },
	{ from: 0.0462, to: 0.0575, count: 24, as: 'signs', wide: 0.00042, first: 100 }, { from: 0.0592, to: 0.0602, count: 1, as: 'lines', rings: 2, wide: 0.0003 }, { from: 0.0612, to: 0.0662, count: 60, as: 'ticks', skip: 5, wide: 0.0003 },
	{ from: 0.0675, to: 0.0675, count: 1, as: 'lines', wide: 0.0005 }, { from: 0.0755, to: 0.0815, count: 60, as: 'waves', wide: 0.0004 }, { from: 0.0785, to: 0.0845, count: 60, as: 'waves', wide: 0.0004, shift: 0.5 },
], SOCKETS: Round = { from: 0.071, to: 0.0885, count: 5, as: 'sockets', r: 0.0068, wide: 0.0012 };
const R = 0.095, THICK = 0.011;

export const arrayPlate: Item = {
	pieces: {
		plate: { by: 'forming', of: { ...OLD_BRONZE, fine: 0.00045, form: { kind: 'joined', of: [
			{ form: { kind: 'turned', line: [ [ - THICK, 0 ], ...sharp( [ - THICK, 0.082 ] ), [ - 0.007, 0.0925 ], ...sharp( [ - 0.0035, R ], [ 0, R ], [ 0, R - 0.004 ], [ - 0.0016, R - 0.0052 ], [ - 0.0016, 0.0195 ] ), [ - 0.004, 0.0185 ], [ - 0.004, 0 ] ], straight: true }, turn: [ 0, - Math.PI / 2, 0 ] },
			...socketsOf( [ SOCKETS ] ).map( ( { at, r } ): Placed => ( { form: { kind: 'turned', line: [ [ - 0.002, 0 ], [ - 0.002, r + 0.0034 ], [ 0.0008, r + 0.0022 ], [ 0.0016, r + 0.0012 ], [ 0.0008, r ], [ - 0.0012, r - 0.0006 ], [ - 0.0012, 0 ] ] }, at: [ at[ 0 ], at[ 1 ], - 0.0016 ], turn: [ 0, - Math.PI / 2, 0 ] } ) ),
		] }, carved: [ wire( 'front', roundOf( BANDS, FACE ) ) ] } },
		boss: { by: 'forming', of: { ...jade( 'fat', { fine: 0.0006 } ), form: { kind: 'joined', of: [
			{ form: { kind: 'turned', line: [ [ - 0.0025, 0 ], ...sharp( [ - 0.0025, 0.018 ] ), [ 0.001, 0.018 ], [ 0.0052, 0.0138 ], [ 0.0074, 0.008 ], [ 0.0079, 0 ] ] }, turn: [ 0, - Math.PI / 2, 0 ] },
		] }, carved: [ { on: 'front', of: roundOf( [ { from: 0.0035, to: 0.0155, count: 9, as: 'petals', wide: 0.0005 } ], { high: 0.0006, cut: true } ) } ] }, at: [ 0, 0, - 0.0016 ] },
		...Object.fromEntries( socketsOf( [ SOCKETS ] ).map( ( { at, r }, k ) => [ `stone${ k }`, { by: 'forming', of: { ...crystal( PHASES[ k ], { fine: 0.0005 } ), form: crystalOf( { long: 0.0075, thick: 2.05 * r, sides: 8, steep: 0.62, uneven: 0.06 }, k + 3 ) }, at: [ at[ 0 ], at[ 1 ], - 0.0024 ], turn: [ 0, - Math.PI / 2, 0 ] } as const ] ) ),
	},
	grips: { hand: { from: [ 0, - 0.04, - THICK ], to: [ 0, 0.04, - THICK ], palm: [ 0, 0, - 1 ], worn: 0.1 } },
	down: [ 0, 0, - 1 ],
};
