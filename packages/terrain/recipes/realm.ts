import type { Act, Recipe } from '../kernel/types.ts';
import type { Sketch } from '../kernel/sketch.ts';
import type { Joints } from '../processes/split.ts';
import type { Bodies } from '../rocks/country.ts';

type Place = [ number, number ];

/** rock that holds what no rock on Earth does: walls of hundreds of metres, on mountains of thousands */
const sound = ( wear: number, stands: number, rests: number, thick: number ): Bodies[ 'rock' ] => ( { of: 'bedded', wear, stands, rests, clears: 0.6, beds: { thick, differ: 0.6, tilt: [ 0.14, - 0.1 ], alike: 0.64 } } );
/** a mountain in one piece with its spurs, and one that has come apart into towers */
const WHOLE = { wide: 0.6, hold: 0.45, differ: 0.35, cleft: 0.25 }, TOWERS = { wide: 0.5, hold: 0.58, differ: 0.4, cleft: 0.3 };

const LAND: Sketch = { area: [
	[ - 20300, - 12500 ], [ - 19300, - 16300 ], [ - 16600, - 19000 ], [ - 13500, - 20800 ], [ - 9500, - 19500 ], [ - 6500, - 22300 ], [ - 2000, - 21500 ], [ 500, - 19800 ], [ 4000, - 21800 ], [ 8500, - 22300 ], [ 12000, - 19800 ],
	[ 16500, - 21800 ], [ 20500, - 18500 ], [ 19000, - 14500 ], [ 21800, - 10500 ], [ 19500, - 7500 ], [ 21000, - 4000 ], [ 17500, - 500 ], [ 15500, 3800 ], [ 10500, 3300 ], [ 9000, 6800 ], [ 5500, 7000 ], [ 7300, 10800 ],
	[ 3800, 12500 ], [ 4500, 16800 ], [ 500, 15800 ], [ - 1500, 20800 ], [ - 4500, 18500 ], [ - 6500, 21800 ], [ - 11500, 21600 ], [ - 13500, 19600 ], [ - 17500, 21000 ], [ - 20300, 17000 ], [ - 18600, 13500 ],
	[ - 21800, 10500 ], [ - 19300, 7600 ], [ - 21800, 5500 ], [ - 22000, 1500 ], [ - 20200, - 1500 ], [ - 22000, - 5500 ], [ - 20000, - 8800 ],
], edge: 2400, rough: 3400 };
/** all of it but the outermost of the sea, and the corner where the volcano stands */
const WITHIN: Sketch = { area: [ [ - 23600, - 12500 ], [ - 15500, - 16500 ], [ - 12500, - 23600 ], [ 23600, - 23600 ], [ 23600, 23600 ], [ - 23600, 23600 ] ], edge: 900 };
const SNOWS: Place[] = [ [ - 17500, - 9500 ], [ - 12500, - 14800 ], [ - 4000, - 17000 ], [ 4500, - 15000 ], [ 10000, - 16200 ] ];
const TABLE: Place[] = [ [ - 20200, - 5500 ], [ - 14500, - 7000 ], [ - 10000, - 2500 ], [ - 10500, 4000 ], [ - 15500, 7000 ], [ - 20600, 3500 ] ];
const PEAKS: Place[] = [ [ 9000, - 8500 ], [ 15000, - 9500 ], [ 18000, - 5000 ], [ 14500, 1500 ], [ 9000, 1500 ] ];
const DROWNED: Place[] = [ [ 14500, - 8500 ], [ 23000, - 7500 ], [ 22500, 1500 ], [ 15500, 6500 ], [ 12500, 1000 ] ];
const WILDS: Place[] = [ [ 11500, - 20500 ], [ 18000, - 19500 ], [ 19500, - 11500 ], [ 13000, - 10500 ] ];
const WASTE: Place[] = [ [ - 21500, 9500 ], [ - 12500, 7800 ], [ - 6500, 10500 ], [ - 6200, 17500 ], [ - 8500, 21500 ], [ - 19500, 20500 ] ];
const FROZEN: Place[] = [ [ - 15800, - 24500 ], [ - 15500, - 13000 ], [ - 12000, - 13400 ], [ - 4000, - 15600 ], [ 4500, - 13600 ], [ 10000, - 14800 ], [ 15000, - 14300 ], [ 24500, - 11500 ], [ 24500, - 24500 ] ];
/** where the fire of the volcano has been, and the land of it: a corner of black rock and thorns */
const BURNT: Place[] = [ [ - 24500, - 24500 ], [ - 17000, - 24500 ], [ - 15200, - 20800 ], [ - 14600, - 16500 ], [ - 15400, - 12900 ], [ - 18000, - 11900 ], [ - 21500, - 12600 ], [ - 24500, - 15500 ] ];
const THORNS: Place[] = [ [ - 20600, - 12800 ], [ - 19700, - 16500 ], [ - 16600, - 19600 ], [ - 15300, - 19300 ], [ - 15300, - 13200 ], [ - 18000, - 12300 ] ];
const ISLES: Place[] = [ [ 9500, 9500 ], [ 16500, 6500 ], [ 23000, 2500 ], [ 23000, 22000 ], [ 4500, 22500 ], [ 5500, 15500 ] ];

/** The great rivers, as wide as arms of the sea: one from under the snow through the lake to the south, one that winds through the forest of peaks, by the gaps between them. */
const UPPER: Place[] = [ [ - 9800, - 9800 ], [ - 8000, - 6500 ], [ - 9300, - 3000 ], [ - 6500, 2500 ] ], LOWER: Place[] = [ [ - 4500, 4500 ], [ - 2800, 8800 ], [ - 5200, 12300 ], [ - 1600, 15600 ], [ - 2600, 22500 ] ];
const WINDING: Place[] = [ [ 7300, - 12000 ], [ 10800, - 9500 ], [ 9900, - 7400 ], [ 9850, - 6200 ], [ 11200, - 5800 ], [ 12600, - 5720 ], [ 13250, - 5450 ], [ 12950, - 4800 ], [ 13200, - 3600 ], [ 12960, - 2950 ], [ 12930, - 2400 ], [ 12780, - 1650 ], [ 12450, - 1150 ], [ 12750, - 400 ], [ 12400, 900 ], [ 11600, 2600 ], [ 10800, 7500 ] ];
const LAKE: Place[] = [ [ - 8500, 1500 ], [ - 5500, 300 ], [ - 1800, 3200 ], [ - 2500, 6200 ], [ - 6500, 5600 ] ];

/** A stretch of the tableland by the lake that stayed up, and the bay in it that went down: over its rim the water of nine springs falls straight into the lake. */
const RAMPART: Place[] = [ [ - 13000, - 900 ], [ - 9300, - 1300 ], [ - 7900, - 400 ], [ - 7700, 3600 ], [ - 8900, 4800 ], [ - 13000, 4200 ] ];
const BAY: Place[] = [ [ - 10700, 1000 ], [ - 10100, 450 ], [ - 9000, 550 ], [ - 8300, 1050 ], [ - 6800, 700 ], [ - 6800, 2400 ], [ - 8300, 2400 ], [ - 9100, 2950 ], [ - 10200, 2850 ], [ - 10800, 2000 ] ];
const SPRINGS: { at: Place; gives: number }[] = [ [ - 10900, 300, 60 ], [ - 10000, 0, 260 ], [ - 9100, 100, 30 ], [ - 8400, 500, 90 ], [ - 11400, 1200, 150 ], [ - 11300, 2100, 420 ], [ - 10900, 3000, 40 ], [ - 10000, 3400, 180 ], [ - 9000, 3400, 70 ] ].map( ( [ x, z, km2 ] ) => ( { at: [ x, z ], gives: km2 * 1e6 } ) );
/** the valley among the peaks where the water has built its own bowls, from its spring down to the river */
const STAIR: Place[] = [ [ 11700, - 8700 ], [ 13000, - 8700 ], [ 13100, - 7300 ], [ 12500, - 6200 ], [ 11600, - 6300 ], [ 11500, - 7300 ] ];

/** upright slabs as high as a tower, smaller ones on their faces, and blocks as large as a house */
const JOINTS: Joints = { slabs: [ { wide: 92, tall: 330, deep: 20 }, { wide: 31, tall: 95, deep: 7 }, { wide: 10, tall: 26, deep: 2.4 } ], along: 0.5 };

/** the ground sinks or rises: a hand's work over a whole era */
const rise = ( metres: number, uneven: number, where: Sketch ): Act => ( { do: 'uplift', metres, uneven, where } );

/**
 * A realm of two and a half thousand square kilometres for those who fly. In the middle a mountain that is seen from
 * everywhere, by a lake; a snow range in the north and a wilderness of crags beside it; a forest of peaks that
 * walks out into the sea; a tableland that one stroke has split; a desert of dunes with its last towers and the bowl that
 * something fell into; a coast in the north where snow lies down to the sea; plains and great rivers, wide enough to show how high all that is; and a sea of islands.
 */
export const realm: Recipe = {
	seed: 11, size: 49152, start: - 170,
	rock: {
		of: 'country', clears: 0.4,
		ground: { of: 'bedded', wear: 3, stands: 4, rests: 0.42, clears: 0.3, beds: { thick: 12, differ: 0.4, tilt: [ 0.01, 0.008 ] } },
		regions: [
			{ where: { line: SNOWS, width: 7600, rough: 1500 }, rock: { of: 'bedded', wear: 0.33, stands: 130, rests: 1.5, clears: 0.15, beds: { thick: 26, differ: 0.5, tilt: [ 0.14, 0.22 ], alike: 0.62 } } },
			{ where: { area: TABLE, edge: 900, rough: 2200 }, rock: { of: 'strata', clears: 0.6, tilt: [ 0.006, 0.004 ], kinds: [
				{ thick: [ 50, 90 ], wear: 1.4, stands: 20, rests: 0.75 },
				{ thick: [ 90, 190 ], wear: 0.3, stands: 500, rests: 1.6 },
			] } },
			{ where: { area: RAMPART, edge: 500, rough: 900 }, rock: sound( 0.06, 1100, 3, 30 ) },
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
			{ rock: sound( 0.12, 700, 2.1, 30 ), foot: 900, wide: [ 500, 2100 ], tall: [ 700, 5200 ], blunt: [ 0, 0.1 ], round: [ - 0.5, 0.4 ], long: [ 1, 2.2 ], rough: 0.6, parts: { wide: 0.55, hold: 0.4, differ: 0.4, cleft: 0.2 }, apart: 2300, share: 1, where: { line: SNOWS, width: 5600, rough: 1500 } },
			// crags without end
			{ rock: sound( 0.12, 500, 2.2, 24 ), foot: 40, wide: [ 200, 1400 ], tall: [ 260, 2500 ], blunt: [ 0, 0.06 ], round: [ - 0.4, 0.3 ], long: [ 1, 2.4 ], rough: 0.55, parts: { wide: 0.6, hold: 0.4, differ: 0.45, cleft: 0.2 }, apart: 1150, share: 1.1, where: { area: WILDS, edge: 2200, rough: 1500 } },
			// a forest of peaks, and where it has walked into the sea
			{ rock: sound( 0.05, 900, 3.4, 18 ), foot: 10, wide: [ 120, 650 ], tall: [ 200, 1600 ], blunt: [ 0.08, 0.4 ], round: [ 0.2, 1.4 ], long: [ 1, 2 ], rough: 0.4, parts: WHOLE, apart: 1000, share: 0.95, where: { area: PEAKS, edge: 1800, rough: 1500 } },
			{ rock: sound( 0.05, 900, 3.4, 18 ), foot: - 50, wide: [ 110, 560 ], tall: [ 200, 1100 ], blunt: [ 0.08, 0.45 ], round: [ 0.2, 1.6 ], long: [ 1, 2.2 ], rough: 0.4, parts: WHOLE, apart: 1000, share: 0.8, where: { area: DROWNED, edge: 1800, rough: 1200 } },
			// what is left of a tableland in the desert
			{ rock: { of: 'bedded', wear: 0.03, stands: 3000, rests: 5.5, clears: 0.6, beds: { thick: 34, differ: 0.4, tilt: [ 0.012, - 0.008 ] } }, foot: 20, wide: [ 240, 1100 ], tall: [ 260, 880 ], blunt: [ 0.45, 0.78 ], round: [ 0.3, 1.1 ], long: [ 1, 2.6 ], rough: 0.5, parts: { wide: 0.45, hold: 0.4, differ: 0.1, cleft: 0.12 }, apart: 1900, share: 0.8, where: { area: WASTE, edge: 1500, rough: 1200 } },
			// a mountain that fire came out of, in the sea
			{ rock: { of: 'bedded', wear: 0.05, stands: 260, rests: 1.5, clears: 0.3, beds: { thick: 9, differ: 0.7, tilt: [ 0, 0 ] } }, foot: - 160, wide: [ 0, 3300 ], tall: [ 0, 4600 ], blunt: [ 0, 0 ], round: [ - 0.8, - 0.8 ], long: [ 1.1, 1.1 ], mouth: 0.26, rough: 0.35, parts: { wide: 0.4, hold: 0.12, differ: 0.3, cleft: 0.2 }, at: [ - 20000, - 20000 ] },
			// thorns of black rock at its feet
			{ rock: sound( 0.06, 900, 3.6, 14 ), foot: - 20, wide: [ 60, 460 ], tall: [ 170, 1400 ], blunt: [ 0, 0.04 ], round: [ - 0.7, 0.1 ], long: [ 1, 3.4 ], rough: 0.7, parts: { wide: 0.4, hold: 0.45, differ: 0.6, cleft: 0.45 }, apart: 500, share: 1, where: { area: THORNS, edge: 1500, rough: 1200 } },
			// blades of rock in the sea and at its edge, thin enough for the waves to go through
			...[ DROWNED, ISLES, THORNS ].map( ( area ): Bodies => ( { rock: sound( 0.05, 1000, 3.6, 18 ), foot: - 50, wide: [ 45, 130 ], tall: [ 190, 520 ], blunt: [ 0.35, 0.6 ], round: [ 0.8, 1.8 ], long: [ 2.4, 4.6 ], rough: 0.3, parts: { wide: 0.7, hold: 0.35, differ: 0.25, cleft: 0.1 }, apart: 2000, share: 0.6, where: { area, edge: 2000, rough: 1200 } } ) ),
			// here and there one alone, in the plains and in the sea
			{ rock: sound( 0.05, 900, 3.2, 22 ), foot: - 40, wide: [ 160, 900 ], tall: [ 300, 2500 ], blunt: [ 0.05, 0.4 ], round: [ 0.2, 1.4 ], long: [ 1, 1.9 ], rough: 0.42, parts: WHOLE, apart: 4300, share: 0.55, where: WITHIN },
			{ rock: sound( 0.06, 700, 3.4, 18 ), foot: - 60, wide: [ 60, 480 ], tall: [ 110, 1000 ], blunt: [ 0.1, 0.5 ], round: [ 0.4, 1.7 ], long: [ 1, 2.4 ], rough: 0.4, parts: WHOLE, apart: 1500, share: 0.5, where: { area: ISLES, edge: 2000, rough: 1200 } },
		],
	},
	lays: { sand: { of: 'grains', wear: 3, rests: 0.62 } },
	laws: { down: [ 0, - 1, 0 ], fall: true, sea: 0, snow: 2600, dry: { area: WASTE, edge: 2600, rough: 1500 }, cold: { area: FROZEN, edge: 2800, rough: 1300 }, burnt: { area: BURNT, edge: 900, rough: 900 } },
	levels: [
		{ cell: 16, eras: [
			{ years: 3e6, steps: 44, cell: 64, acts: [
				rise( 340, 0.45, LAND ),
				// the plains are not flat: low hills lie on them
				rise( 330, 0.8, { spots: { apart: 2600, share: 0.55, wide: [ 700, 2600 ] }, within: LAND, rough: 1500 } ),
				rise( 1900, 0.6, { line: SNOWS, width: 6500, rough: 2200 } ),
				rise( 9400, 0.6, { spots: { apart: 3000, share: 1.2, wide: [ 900, 3200 ] }, within: { line: SNOWS, width: 7200, rough: 2200 }, rough: 1800 } ),
				rise( 1450, 0.12, { area: TABLE, edge: 700, rough: 2200 } ),
				rise( 2500, 0.7, { spots: { apart: 2700, share: 1, wide: [ 700, 3600 ], rings: 0.2 }, within: { area: ISLES, edge: 1800, rough: 1200 }, rough: 2300 } ),
				// a lake at the foot of the great mountain, and a bay among the peaks
				rise( - 330, 0.4, { area: LAKE, edge: 1600, rough: 1600 } ),
				rise( - 300, 0.8, { area: DROWNED, edge: 2600, rough: 1800 } ),
				{ do: 'water', cut: 3e-6 },
				{ do: 'collapse' },
			] },
			{ years: 4e5, steps: 10, cell: 32, acts: [
				// lately the land has come up once more: hills on the plains, with valleys that are young, and wide ones where the great rivers run
				rise( 90, 0.5, { ...LAND, edge: 5000 } ),
				rise( 300, 0.8, { spots: { apart: 1900, share: 0.5, wide: [ 500, 2300 ] }, within: { ...LAND, edge: 4000 }, rough: 1200 } ),
				rise( - 240, 0.3, { area: LAKE, edge: 1300, rough: 1600 } ),
				...[ UPPER, LOWER, WINDING ].map( ( line ) => rise( - 80, 0.3, { line, width: 2400, rough: 900 } ) ),
				{ do: 'uncover', least: 450 },
				{ do: 'water', cut: 3e-6 },
				{ do: 'collapse' },
			] },
			{ years: 6e4, steps: 4, acts: [
				rise( - 145, 0.2, { line: UPPER, width: 320, rough: 900 } ),
				rise( - 110, 0.2, { line: LOWER, width: 420, rough: 900 } ),
				rise( - 160, 0.2, { line: WINDING, width: 300, rough: 300 } ),
				rise( 430, 0.12, { area: RAMPART, edge: 260, rough: 900 } ),
				{ do: 'uncover', most: 450 },
				{ do: 'cleave', from: [ - 22500, 3600 ], to: [ - 8200, - 4600 ], wide: 620, floor: [ - 45, 40 ] },
				{ do: 'strike', at: [ - 11800, 15600 ], wide: 4200, deep: 330, rim: 150, hill: 460 },
				{ do: 'water', cut: 3e-6 },
				{ do: 'collapse' },
			] },
			// then, all at once, a bay went down, springs opened round it, and water full of lime came up among the peaks
			{ years: 300, steps: 2, acts: [
				rise( - 50, 0, { area: BAY, edge: 1500 } ),
				rise( 110, 0.12, { line: [ [ 12350, - 9500 ], [ 12300, - 8500 ] ], width: 2300 } ),
				{ do: 'subside', where: { area: BAY, edge: 40, rough: 420 }, floor: - 22, uneven: 9 },
				{ do: 'water', cut: 3e-6, springs: SPRINGS },
				{ do: 'terrace', where: { area: STAIR, edge: 260, rough: 300 }, apart: 26, step: 4, wide: [ 10, 46 ], long: [ 0.3, 1.8 ] },
				...[ DROWNED, ISLES, THORNS ].map( ( area ): Act => ( { do: 'pierce', where: { area, edge: 2000 }, apart: 2300, share: 0.7, thick: 330, least: 110 } ) ),
			] },
			// and in the desert the wind has had the sand in hand since
			{ years: 400, steps: 8, acts: [
				{ do: 'blow', of: 'sand', carries: 40, winds: [ { to: [ 1, 0.35 ], share: 0.75 }, { to: [ 0.5, 1 ], share: 0.25 } ], lies: { thick: 26, uneven: 1.7, where: { area: WASTE, edge: 2600, rough: 1500 } } },
			] },
		] },
		{ cell: 4, eras: [
			{ years: 4e4, steps: 10, acts: [ { do: 'water', cut: 4e-6, gathers: 900 }, { do: 'collapse' }, { do: 'terrace' } ] },
		] },
		{ cell: 0, eras: [
			{ years: 0, steps: 0, acts: [ { do: 'collapse' }, { do: 'terrace' }, { do: 'split', ...JOINTS, holds: [ 60, 260 ] }, { do: 'hover', joints: JOINTS, groups: [
				{ where: { area: [ [ - 6500, - 9000 ], [ 0, - 11500 ], [ 6000, - 9000 ], [ 6000, 500 ], [ - 1000, 3500 ], [ - 7500, - 1000 ] ], edge: 3500 }, apart: 1900, share: 0.5, wide: [ 60, 480 ], high: [ 1500, 3800 ] },
				{ where: { area: DROWNED, edge: 2500 }, apart: 2300, share: 0.45, wide: [ 50, 380 ], high: [ 600, 1500 ] },
				{ where: { area: ISLES, edge: 2500 }, apart: 3600, share: 0.5, wide: [ 60, 420 ], high: [ 450, 1200 ] },
			] } ] },
		] },
	],
};
