import type { Act, Recipe } from '../kernel/types.ts';
import type { Sketch } from '../kernel/sketch.ts';
import type { Bodies } from '../rocks/country.ts';

type Place = [ number, number ];

/** rock that holds what no rock on Earth does: walls of hundreds of metres, on mountains of thousands */
const sound = ( wear: number, stands: number, rests: number, thick: number ): Bodies[ 'rock' ] => ( { of: 'bedded', wear, stands, rests, clears: 0.6, beds: { thick, differ: 0.6, tilt: [ 0.03, - 0.02 ] } } );
/** a mountain in one piece with its spurs, and one that has come apart into towers */
const WHOLE = { wide: 0.6, hold: 0.45, differ: 0.35, cleft: 0.25 }, TOWERS = { wide: 0.5, hold: 0.58, differ: 0.4, cleft: 0.3 };

const LAND: Sketch = { area: [
	[ - 19500, - 12500 ], [ - 17000, - 17500 ], [ - 13500, - 20800 ], [ - 9500, - 19500 ], [ - 6500, - 22300 ], [ - 2000, - 21500 ], [ 500, - 19800 ], [ 4000, - 21800 ], [ 8500, - 22300 ], [ 12000, - 19800 ],
	[ 16500, - 21800 ], [ 20500, - 18500 ], [ 19000, - 14500 ], [ 21800, - 10500 ], [ 19500, - 7500 ], [ 21000, - 4000 ], [ 17500, - 500 ], [ 15500, 3800 ], [ 10500, 3300 ], [ 9000, 6800 ], [ 5500, 7000 ], [ 7300, 10800 ],
	[ 3800, 12500 ], [ 4500, 16800 ], [ 500, 15800 ], [ - 1500, 20800 ], [ - 4500, 18500 ], [ - 6500, 21800 ], [ - 11500, 21600 ], [ - 13500, 19600 ], [ - 17500, 21000 ], [ - 20300, 17000 ], [ - 18600, 13500 ],
	[ - 21800, 10500 ], [ - 19300, 7600 ], [ - 21800, 5500 ], [ - 22000, 1500 ], [ - 20200, - 1500 ], [ - 22000, - 5500 ], [ - 20000, - 8800 ],
], edge: 2400, rough: 3400 };
/** all of it but the outermost of the sea */
const WITHIN: Sketch = { area: [ [ - 23600, - 23600 ], [ 23600, - 23600 ], [ 23600, 23600 ], [ - 23600, 23600 ] ], edge: 900 };
const SNOWS: Place[] = [ [ - 17500, - 9500 ], [ - 12500, - 14800 ], [ - 4000, - 17000 ], [ 4500, - 15000 ], [ 10000, - 16200 ] ];
const TABLE: Place[] = [ [ - 20200, - 5500 ], [ - 14500, - 7000 ], [ - 10000, - 2500 ], [ - 10500, 4000 ], [ - 15500, 7000 ], [ - 20600, 3500 ] ];
const PEAKS: Place[] = [ [ 9000, - 8500 ], [ 15000, - 9500 ], [ 18000, - 5000 ], [ 14500, 1500 ], [ 9000, 1500 ] ];
const DROWNED: Place[] = [ [ 14500, - 8500 ], [ 23000, - 7500 ], [ 22500, 1500 ], [ 15500, 6500 ], [ 12500, 1000 ] ];
const WILDS: Place[] = [ [ 11500, - 20500 ], [ 18000, - 19500 ], [ 19500, - 11500 ], [ 13000, - 10500 ] ];
const WASTE: Place[] = [ [ - 20800, 10500 ], [ - 12000, 9000 ], [ - 7000, 12500 ], [ - 9000, 19500 ], [ - 18500, 19000 ] ];
const ISLES: Place[] = [ [ 9500, 9500 ], [ 16500, 6500 ], [ 23000, 2500 ], [ 23000, 22000 ], [ 4500, 22500 ], [ 5500, 15500 ] ];

/** the ground sinks or rises: a hand's work over a whole era */
const rise = ( metres: number, uneven: number, where: Sketch ): Act => ( { do: 'uplift', metres, uneven, where } );

/**
 * A realm of two and a half thousand square kilometres for those who fly. In the middle a mountain that is seen from
 * everywhere, by a lake; a snow range in the north and a wilderness of crags beside it; a forest of peaks that
 * walks out into the sea; a tableland that one stroke has split; a desert with its last towers and the bowl that
 * something fell into; plains wide enough to show how high all that is; and a sea of islands.
 */
export const realm: Recipe = {
	seed: 11, size: 49152, start: - 170,
	rock: {
		of: 'country', clears: 0.4,
		ground: { of: 'bedded', wear: 3, stands: 4, rests: 0.42, clears: 0.3, beds: { thick: 12, differ: 0.4, tilt: [ 0.01, 0.008 ] } },
		regions: [
			{ where: { line: SNOWS, width: 7600, rough: 1500 }, rock: { of: 'bedded', wear: 0.33, stands: 130, rests: 1.5, clears: 0.15, beds: { thick: 26, differ: 0.5, tilt: [ 0.14, 0.22 ] } } },
			{ where: { area: TABLE, edge: 900, rough: 2200 }, rock: { of: 'strata', clears: 0.6, tilt: [ 0.006, 0.004 ], kinds: [
				{ thick: [ 50, 90 ], wear: 1.4, stands: 20, rests: 0.75 },
				{ thick: [ 90, 190 ], wear: 0.3, stands: 500, rests: 1.6 },
			] } },
			{ where: { area: ISLES, edge: 2500, rough: 1500 }, rock: { of: 'bedded', wear: 0.8, stands: 40, rests: 0.85, clears: 0.3, beds: { thick: 14, differ: 0.6, tilt: [ 0.12, - 0.08 ] } } },
		],
		bodies: [
			// the one that is seen from everywhere: a table, a second on it, and the peak
			{ rock: sound( 0.05, 1200, 3, 34 ), foot: 20, wide: [ 0, 3300 ], tall: [ 0, 1500 ], blunt: [ 0.45, 0.45 ], round: [ 0.7, 0.7 ], long: [ 1.35, 1.35 ], rough: 0.55, parts: TOWERS, at: [ 500, - 4300 ] },
			{ rock: sound( 0.05, 1200, 3, 34 ), foot: 20, wide: [ 0, 2000 ], tall: [ 0, 3400 ], blunt: [ 0.25, 0.25 ], round: [ 0.6, 0.6 ], long: [ 1.4, 1.4 ], rough: 0.55, parts: TOWERS, at: [ - 200, - 5000 ] },
			{ rock: sound( 0.05, 1200, 3, 34 ), foot: 20, wide: [ 0, 1700 ], tall: [ 0, 7200 ], blunt: [ 0.05, 0.05 ], round: [ 0.3, 0.3 ], long: [ 1.4, 1.4 ], rough: 0.5, parts: TOWERS, at: [ - 500, - 5400 ] },
			// and those that stand round it
			{ rock: sound( 0.05, 1000, 3, 30 ), foot: 20, wide: [ 260, 1300 ], tall: [ 600, 3600 ], blunt: [ 0.05, 0.35 ], round: [ 0.2, 1.2 ], long: [ 1, 2 ], rough: 0.45, parts: TOWERS, apart: 1900, share: 1, where: { area: [ [ - 5500, - 9000 ], [ - 500, - 11500 ], [ 5500, - 10000 ], [ 7500, - 5000 ], [ 5000, 500 ], [ - 1000, 2500 ], [ - 6500, - 1500 ] ], edge: 3000, rough: 900 } },
			// horns on the snow range
			{ rock: sound( 0.12, 700, 2.1, 30 ), foot: 900, wide: [ 500, 2100 ], tall: [ 700, 4300 ], blunt: [ 0, 0.1 ], round: [ - 0.5, 0.4 ], long: [ 1, 2.2 ], rough: 0.6, parts: { wide: 0.55, hold: 0.4, differ: 0.4, cleft: 0.2 }, apart: 2300, share: 1, where: { line: SNOWS, width: 5600, rough: 1500 } },
			// crags without end
			{ rock: sound( 0.12, 500, 2.2, 24 ), foot: 40, wide: [ 200, 1400 ], tall: [ 260, 2500 ], blunt: [ 0, 0.06 ], round: [ - 0.4, 0.3 ], long: [ 1, 2.4 ], rough: 0.55, parts: { wide: 0.6, hold: 0.4, differ: 0.45, cleft: 0.2 }, apart: 1150, share: 1.1, where: { area: WILDS, edge: 2200, rough: 1500 } },
			// a forest of peaks, and where it has walked into the sea
			{ rock: sound( 0.05, 900, 3.4, 18 ), foot: 10, wide: [ 120, 650 ], tall: [ 200, 1600 ], blunt: [ 0.08, 0.4 ], round: [ 0.2, 1.4 ], long: [ 1, 2 ], rough: 0.4, parts: WHOLE, apart: 1000, share: 0.95, where: { area: PEAKS, edge: 1800, rough: 1500 } },
			{ rock: sound( 0.05, 900, 3.4, 18 ), foot: - 50, wide: [ 110, 560 ], tall: [ 200, 1100 ], blunt: [ 0.08, 0.45 ], round: [ 0.2, 1.6 ], long: [ 1, 2.2 ], rough: 0.4, parts: WHOLE, apart: 1000, share: 0.8, where: { area: DROWNED, edge: 1800, rough: 1200 } },
			// what is left of a tableland in the desert
			{ rock: { of: 'strata', clears: 0.8, tilt: [ 0.004, - 0.003 ], kinds: [ { thick: [ 60, 110 ], wear: 1.2, stands: 60, rests: 0.9 }, { thick: [ 60, 160 ], wear: 0.2, stands: 700, rests: 2 } ] }, foot: 20, wide: [ 90, 1500 ], tall: [ 180, 860 ], blunt: [ 0.55, 0.85 ], round: [ 0.6, 2 ], long: [ 1, 2.6 ], rough: 0.5, parts: { wide: 0.45, hold: 0.5, differ: 0.12, cleft: 0.3 }, apart: 1700, share: 0.75, where: { area: WASTE, edge: 1500, rough: 1200 } },
			// a mountain that fire came out of, in the sea
			{ rock: { of: 'bedded', wear: 0.3, stands: 60, rests: 1.1, clears: 0.3, beds: { thick: 9, differ: 0.7, tilt: [ 0, 0 ] } }, foot: - 160, wide: [ 0, 3300 ], tall: [ 0, 2300 ], blunt: [ 0, 0 ], round: [ - 0.8, - 0.8 ], long: [ 1.1, 1.1 ], mouth: 0.2, rough: 0.3, at: [ 18300, 17200 ] },
			// here and there one alone, in the plains and in the sea
			{ rock: sound( 0.05, 900, 3.2, 22 ), foot: - 40, wide: [ 160, 900 ], tall: [ 300, 2500 ], blunt: [ 0.05, 0.4 ], round: [ 0.2, 1.4 ], long: [ 1, 1.9 ], rough: 0.42, parts: WHOLE, apart: 4300, share: 0.55, where: WITHIN },
			{ rock: sound( 0.06, 700, 3.4, 18 ), foot: - 60, wide: [ 60, 480 ], tall: [ 110, 1000 ], blunt: [ 0.1, 0.5 ], round: [ 0.4, 1.7 ], long: [ 1, 2.4 ], rough: 0.4, parts: WHOLE, apart: 1500, share: 0.5, where: { area: ISLES, edge: 2000, rough: 1200 } },
		],
	},
	laws: { down: [ 0, - 1, 0 ], fall: true, sea: 0 },
	levels: [
		{ cell: 16, eras: [
			{ years: 3e6, steps: 44, cell: 64, acts: [
				rise( 340, 0.45, LAND ),
				// the plains are not flat: low hills lie on them
				rise( 330, 0.8, { spots: { apart: 2600, share: 0.55, wide: [ 700, 2600 ] }, within: LAND, rough: 1500 } ),
				rise( 1900, 0.6, { line: SNOWS, width: 6500, rough: 2200 } ),
				rise( 7800, 0.6, { spots: { apart: 3000, share: 1.2, wide: [ 900, 3200 ] }, within: { line: SNOWS, width: 7200, rough: 2200 }, rough: 1800 } ),
				rise( 1450, 0.12, { area: TABLE, edge: 700, rough: 2200 } ),
				rise( 2500, 0.7, { spots: { apart: 2700, share: 1, wide: [ 700, 3600 ], rings: 0.2 }, within: { area: ISLES, edge: 1800, rough: 1200 }, rough: 2300 } ),
				// a lake at the foot of the great mountain, and a bay among the peaks
				rise( - 330, 0.4, { area: [ [ - 8500, 1500 ], [ - 5500, 300 ], [ - 1800, 3200 ], [ - 2500, 6200 ], [ - 6500, 5600 ] ], edge: 1600, rough: 1600 } ),
				rise( - 300, 0.8, { area: DROWNED, edge: 2600, rough: 1800 } ),
				{ do: 'water', cut: 3e-6 },
				{ do: 'collapse' },
			] },
			{ years: 4e5, steps: 10, cell: 32, acts: [ { do: 'bare', least: 450 }, { do: 'water', cut: 3e-6 }, { do: 'collapse' } ] },
			{ years: 6e4, steps: 4, acts: [
				{ do: 'bare', most: 450 },
				{ do: 'cleave', from: [ - 22500, 3600 ], to: [ - 8200, - 4600 ], wide: 620, floor: [ - 45, 40 ] },
				{ do: 'strike', at: [ - 11800, 15600 ], wide: 4200, deep: 380, rim: 130, hill: 300 },
				{ do: 'water', cut: 3e-6 },
				{ do: 'collapse' },
			] },
		] },
		{ cell: 4, eras: [
			{ years: 4e4, steps: 10, acts: [ { do: 'water', cut: 4e-6, gathers: 900 }, { do: 'collapse' } ] },
		] },
		{ cell: 0, eras: [
			{ years: 0, steps: 0, acts: [ { do: 'collapse' } ] },
		] },
	],
};
