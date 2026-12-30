import type { Act, Recipe } from '../kernel/types.ts';
import type { Sketch } from '../kernel/sketch.ts';
import type { Joints } from '../processes/split.ts';
import type { Bodies } from '../rocks/country.ts';

type Place = [ number, number ];

/** rock that holds what no rock on Earth does: walls of hundreds of metres, on mountains of thousands */
const sound = ( wear: number, stands: number, rests: number, thick: number ): Bodies[ 'rock' ] => ( { of: 'bedded', wear, stands, rests, clears: 0.6, beds: { thick, differ: 0.6, tilt: [ 0.14, - 0.1 ], alike: 0.64 } } );
/** a mountain in one piece with its spurs, and one that has come apart into towers */
const WHOLE = { wide: 0.6, hold: 0.45, differ: 0.35, cleft: 0.25 }, TOWERS = { wide: 0.5, hold: 0.58, differ: 0.4, cleft: 0.3 };
/** points round a place, from one way to another ( degrees, from east round by south ), not all as far from it */
const round = ( [ x, z ]: Place, far: number, uneven = 0, from = 0, to = 360, many = 14 ): Place[] => Array.from( { length: many + 1 }, ( _, k ) => {

	const a = ( from + ( to - from ) * k / many ) * Math.PI / 180, r = far * ( 1 + uneven * ( 0.6 * Math.sin( 2 * a + 1.3 ) + 0.4 * Math.sin( 3 * a + 4.1 ) ) );
	return [ x + r * Math.cos( a ), z + r * Math.sin( a ) ];

} );

/** points by the way they lie from the middle of the world ( degrees, from east round by south ) and how far ( kilometres ) */
const about = ( ...points: [ number, number ][] ): Place[] => points.map( ( [ way, far ] ) => [ 1000 * far * Math.cos( way * Math.PI / 180 ), 1000 * far * Math.sin( way * Math.PI / 180 ) ] );
/** where the air of a place lies: all of it from `edge` metres inside on */
const airy = ( area: Place[], edge: number ): Sketch => ( { area, edge, rough: 900 } );

// The lie of the land is that of the Classic of Mountains and Seas: a country within the four seas, and beyond these, round about,
// the outer lands and the great wilds, to where the sun comes up and goes down. Each has its quarter there: the mountain of the
// gods in the north-west of the inner land, with deep water round its foot and rivers from its corners; the broken mountain that
// does not close beyond the north-western sea; the black mountain in the north; the running sands in the west; seven mountains in the
// far east where the sun rises, and seven in the far west where it sets. How it looks is our own.
//
// Whoever flies sees some thirty kilometres. So each country is as wide as that or has a sea before it, and what lies behind that is
// a rim on the horizon, no more.

/** the land within the seas, with bays that go far in */
const INNER: Sketch = { area: [
	[ - 26500, - 12500 ], [ - 29500, - 16500 ], [ - 23500, - 20500 ], [ - 17500, - 19500 ], [ - 13500, - 24500 ], [ - 7500, - 22000 ], [ - 1500, - 25000 ], [ 5500, - 21500 ], [ 11500, - 24500 ], [ 17500, - 20000 ], [ 24000, - 17500 ],
	[ 20500, - 14500 ], [ 15500, - 10500 ], [ 26500, - 8500 ], [ 23500, - 1500 ], [ 29000, 3000 ], [ 22500, 7500 ], [ 26500, 13500 ], [ 19500, 15500 ], [ 21500, 22000 ], [ 14500, 21500 ], [ 10500, 27500 ], [ 5500, 25500 ],
	[ 1500, 29500 ], [ - 4500, 26000 ], [ - 9500, 29500 ], [ - 14500, 24500 ], [ - 20500, 26000 ], [ - 25500, 20500 ], [ - 22500, 15500 ], [ - 28500, 11500 ], [ - 25500, 5500 ], [ - 30000, - 1500 ], [ - 26500, - 6500 ],
], edge: 2600, rough: 4600 };
/** the land beyond the northern sea; that beyond the southern; and the long one beyond the western */
const OUTER = { edge: 2400, rough: 5200 };
const NORTH: Sketch = { ...OUTER, area: about( [ 244, 38.5 ], [ 249, 34 ], [ 257, 37 ], [ 264, 32.5 ], [ 273, 36 ], [ 281, 32 ], [ 290, 36.5 ], [ 296, 34 ], [ 300, 38 ], [ 301, 43.5 ], [ 295, 45 ], [ 288, 47.5 ], [ 277, 46 ], [ 267, 48 ], [ 256, 46 ], [ 249, 47.5 ], [ 244, 44 ] ) };
const SOUTH: Sketch = { ...OUTER, area: about( [ 63, 39 ], [ 71, 34 ], [ 79, 37.5 ], [ 87, 33 ], [ 96, 37 ], [ 104, 33.5 ], [ 112, 38 ], [ 111, 45 ], [ 102, 47 ], [ 92, 45 ], [ 83, 48 ], [ 73, 45.5 ], [ 64, 46 ] ) };
const WEST: Sketch = { ...OUTER, area: about( [ 118, 37 ], [ 122, 31 ], [ 129, 34 ], [ 136, 29.5 ], [ 143, 33.5 ], [ 150, 31 ], [ 157, 35 ], [ 165, 34.5 ], [ 172, 31 ], [ 179, 34 ], [ 187, 31 ], [ 195, 34 ], [ 202, 33.5 ], [ 206, 40 ], [ 200, 46 ], [ 190, 46.5 ], [ 180, 48 ], [ 168, 46 ], [ 158, 48 ], [ 147, 45.5 ], [ 137, 48 ], [ 127, 45.5 ], [ 119, 46 ] ) };

/** The mountain in the north-west of the inner land, and the ring of deep water at its foot. */
const MOUNTAIN: Place = [ - 10500, - 8500 ], MOAT = round( MOUNTAIN, 9800, 0.09 );
/** From the four corners of that ring the rivers go out to the four seas, as wide as arms of them. */
const REDWATER: Place[] = [ [ - 3600, - 1600 ], [ 1500, 3500 ], [ - 1500, 9000 ], [ 4000, 13500 ], [ 1500, 19500 ], [ 6000, 24500 ], [ 5000, 31500 ] ], EASTERN: Place[] = [ [ - 3600, - 15400 ], [ 2500, - 17500 ], [ 6500, - 13500 ], [ 12500, - 15500 ], [ 16500, - 11500 ], [ 24000, - 12500 ] ];
const BLACKWATER: Place[] = [ [ - 17400, - 15400 ], [ - 20500, - 18500 ], [ - 24000, - 16500 ], [ - 31000, - 18500 ] ], GREENWATER: Place[] = [ [ - 17400, - 1600 ], [ - 20500, 4500 ], [ - 17500, 10500 ], [ - 21500, 16500 ], [ - 17500, 21500 ], [ - 18500, 30000 ] ];
/** a great fen in the plain, between the mountain and the wooded ridges, that has its way out by the eastern river */
const FEN: Place[] = [ [ 1500, - 8500 ], [ 5500, - 11000 ], [ 10000, - 9500 ], [ 9500, - 5500 ], [ 5000, - 2500 ], [ 1000, - 4500 ] ], OUTLET: Place[] = [ [ 6000, - 13500 ], [ 7000, - 8500 ] ];
const WATERS: [ Place[], number ][] = [ [ OUTLET, 380 ], [ MOAT, 820 ], [ REDWATER, 480 ], [ EASTERN, 460 ], [ BLACKWATER, 360 ], [ GREENWATER, 400 ] ];
/** On its southern foot a step has stayed up, and in that an abyss went down: over its rim the water of nine springs falls straight into the ring. */
const STEP: Place[] = [ [ - 7900, - 5400 ], [ - 7500, - 1700 ], [ - 8400, - 300 ], [ - 12400, - 100 ], [ - 13600, - 1300 ], [ - 13000, - 5400 ] ];
const ABYSS: Place[] = [ [ - 9800, - 3100 ], [ - 9250, - 2500 ], [ - 9350, - 1400 ], [ - 9850, - 700 ], [ - 9500, 1700 ], [ - 11200, 1700 ], [ - 11200, - 700 ], [ - 11750, - 1500 ], [ - 11650, - 2600 ], [ - 10800, - 3200 ] ];
const SPRINGS: { at: Place; gives: number }[] = [ [ - 9100, - 3300, 60 ], [ - 8800, - 2400, 260 ], [ - 8900, - 1500, 30 ], [ - 9300, - 800, 90 ], [ - 10000, - 3800, 150 ], [ - 10900, - 3700, 420 ], [ - 11800, - 3300, 40 ], [ - 12200, - 2400, 180 ], [ - 12200, - 1400, 70 ] ].map( ( [ x, z, km2 ] ) => ( { at: [ x, z ], gives: km2 * 1e6 } ) );
/** and beyond the water, in the south-west, the mountain of fire */
const FIRE: Place = [ - 25500, 1500 ];

/** piled crags in the north-east of the inner land */
const CRAGS: Place[] = [ [ - 1500, - 23500 ], [ 11500, - 23500 ], [ 23500, - 18500 ], [ 20500, - 14500 ], [ 10500, - 16500 ], [ 1500, - 18500 ] ];
/** ridge behind ridge of wooded mountains, as water leaves them: the middle mountains, east and south of the plain */
const RIDGES: Place[][] = [
	[ [ 12500, - 7500 ], [ 18500, - 5500 ], [ 25500, - 7500 ] ], [ [ 9500, - 1500 ], [ 16500, 1500 ], [ 27500, 2500 ] ], [ [ 10500, 7500 ], [ 16500, 8500 ], [ 21500, 7500 ] ], [ [ 9500, 13500 ], [ 16500, 14500 ], [ 25500, 13000 ] ], [ [ 9500, 19500 ], [ 15500, 20000 ], [ 20500, 21000 ] ],
	[ [ - 14500, 15500 ], [ - 7500, 18500 ], [ - 1500, 21500 ] ], [ [ - 13500, 22500 ], [ - 7500, 24500 ], [ - 500, 27500 ] ],
];
const WOODED: Sketch = { any: RIDGES.map( ( line ) => ( { line, width: 5200, rough: 1500 } ) ) };

/** the snow range beyond the northern sea: it lies there in bends, as long as the land is */
const SNOWS: Place[] = about( [ 247, 41.5 ], [ 251, 38.5 ], [ 257, 43 ], [ 264, 38.5 ], [ 272, 43 ], [ 280, 38 ], [ 288, 42.5 ], [ 294, 38.5 ], [ 299, 41 ] );
const FROZEN: Place[] = [ [ - 50000, - 50000 ], [ - 50000, - 30500 ], [ - 33500, - 24500 ], [ - 19500, - 28500 ], [ 0, - 29500 ], [ 17500, - 29500 ], [ 23500, - 32500 ], [ 29500, - 38500 ], [ 29500, - 50000 ] ];
/** the mountain that does not close: a ring of peaks with a gap */
const BROKEN: Place = about( [ 221, 41.5 ] )[ 0 ], RING = round( BROKEN, 6300, 0.1, 85, 365, 12 );
/** the black land */
const DARKEST: Place = about( [ 322, 41.5 ] )[ 0 ], BLACK: Place[] = round( DARKEST, 8600, 0.3 );
const BURNT: Sketch = { any: [ { area: BLACK, edge: 900, rough: 1800 }, { area: round( FIRE, 5200, 0.12 ), edge: 900, rough: 1200 } ] };

/** level land two kilometres up beyond the western sea, that comes down to it as one wall; in it the gate that the sun goes down through, a cleft from end to end */
const HIGH: Place[] = about( [ 166, 36 ], [ 173, 32.5 ], [ 180, 35 ], [ 187, 32.5 ], [ 194, 35 ], [ 201, 34.5 ], [ 204, 40 ], [ 198, 44.5 ], [ 190, 45.5 ], [ 180, 46.5 ], [ 170, 45 ], [ 165, 41 ] );
const WALL: Place[] = [ ...HIGH, HIGH[ 0 ] ];
/** the running sands, and the tables left standing in the northern part of them */
const SANDS: Place[] = about( [ 112, 34 ], [ 122, 28.5 ], [ 136, 27 ], [ 150, 28.5 ], [ 161, 33 ], [ 164, 40 ], [ 162, 50 ], [ 147, 49 ], [ 137, 51 ], [ 127, 49 ], [ 113, 49 ] );
const TABLES: Place[] = about( [ 141, 33 ], [ 150, 32.5 ], [ 159, 36 ], [ 160, 44 ], [ 150, 45 ], [ 142, 44 ] );

/** a forest of peaks in the far south, and where it walks out into the sea towards the inner land */
const PEAKS: Place[] = about( [ 66, 40 ], [ 74, 36 ], [ 87, 35 ], [ 104, 35.5 ], [ 110, 39 ], [ 109, 44 ], [ 92, 44 ], [ 73, 44.5 ] );
const DROWNED: Place[] = about( [ 60, 36 ], [ 72, 31 ], [ 86, 30 ], [ 101, 30.5 ], [ 114, 34 ], [ 104, 36 ], [ 88, 36 ], [ 72, 37 ], [ 65, 46 ], [ 58, 45 ] );
/** the eastern sea: islands, far apart; a high one; one that lies round a warm bay, open to the west; and in the south-east a hole in the floor of the sea */
const EASTERN_SEA: Place[] = about( [ 326, 31 ], [ 326, 43 ], [ 345, 43 ], [ 0, 42.5 ], [ 15, 43 ], [ 30, 43 ], [ 30, 32 ], [ 15, 31 ], [ 0, 32 ], [ 345, 31 ] );
const ISLAND: Place = about( [ 337, 35.5 ] )[ 0 ], WARM: Place = about( [ 3, 36 ] )[ 0 ], HOLE: Place = about( [ 23, 36.5 ] )[ 0 ];
/** where people with wings live, over the sea */
const WINGED: Place[] = round( about( [ 45, 39 ] )[ 0 ], 9500, 0.15 );
/** the seven mountains that the sun comes up from, by themselves in the sea at the end of the world, and the seven that it goes down behind */
const RISING: Place[] = about( [ 325, 45 ], [ 336, 45.5 ], [ 348, 44.5 ], [ 0, 46 ], [ 11, 45 ], [ 22, 46 ], [ 33, 45 ] ), SETTING: Place[] = about( [ 144, 43.5 ], [ 154, 44.5 ], [ 163, 43 ], [ 173, 42.5 ], [ 187, 43 ], [ 197, 42 ], [ 208, 43 ] );

/** upright slabs as high as a tower, smaller ones on their faces, and blocks as large as a house */
const JOINTS: Joints = { slabs: [ { wide: 92, tall: 330, deep: 20 }, { wide: 31, tall: 95, deep: 7 }, { wide: 10, tall: 26, deep: 2.4 } ], along: 0.5 };

/** the ground sinks or rises: a hand's work over a whole era */
const rise = ( metres: number, uneven: number, where: Sketch ): Act => ( { do: 'uplift', metres, uneven, where } );

/**
 * A realm of nearly ten thousand square kilometres for those who fly. Within the seas a green plain with great rivers, wooded ridges
 * and crags, and over it the mountain that is seen from everywhere. Beyond them the ice, the broken mountain, the black
 * land, a tableland that ends in a wall two kilometres high, a desert, a forest of peaks that walks out into the sea, and
 * mountains that nothing carries.
 */
export const realm: Recipe = {
	seed: 11, size: 98304, start: - 170,
	rock: {
		of: 'country', clears: 0.4,
		ground: { of: 'bedded', wear: 3, stands: 4, rests: 0.42, clears: 0.3, beds: { thick: 12, differ: 0.4, tilt: [ 0.01, 0.008 ] } },
		regions: [
			{ where: WOODED, rock: { of: 'bedded', wear: 0.85, stands: 45, rests: 0.85, clears: 0.35, beds: { thick: 18, differ: 0.6, tilt: [ 0.16, 0.1 ], alike: 0.55 } } },
			{ where: { line: SNOWS, width: 7600, rough: 1500 }, rock: { of: 'bedded', wear: 0.33, stands: 130, rests: 1.5, clears: 0.15, beds: { thick: 26, differ: 0.5, tilt: [ 0.14, 0.22 ], alike: 0.62 } } },
			{ where: { area: HIGH, edge: 1200, rough: 2000 }, rock: { of: 'strata', clears: 0.6, tilt: [ 0.006, 0.004 ], kinds: [
				{ thick: [ 50, 90 ], wear: 1.2, stands: 20, rests: 0.75 },
				{ thick: [ 90, 190 ], wear: 0.25, stands: 500, rests: 1.6 },
			] } },
			{ where: { line: WALL, width: 2400, rough: 2000 }, rock: sound( 0.05, 1500, 3, 38 ) },
			{ where: { area: STEP, edge: 500, rough: 900 }, rock: sound( 0.06, 1300, 3, 30 ) },
			{ where: { any: [ { area: EASTERN_SEA, edge: 2500, rough: 1500 }, { area: WINGED, edge: 2500, rough: 1500 } ] }, rock: { of: 'bedded', wear: 0.8, stands: 40, rests: 0.85, clears: 0.3, beds: { thick: 14, differ: 0.6, tilt: [ 0.12, - 0.08 ] } } },
		],
		bodies: [
			// the one that is seen from everywhere: a table, a second on it, and the peak
			{ rock: sound( 0.05, 1200, 3, 34 ), foot: 20, wide: [ 0, 5200 ], tall: [ 0, 1500 ], blunt: [ 0.45, 0.45 ], round: [ 0.7, 0.7 ], long: [ 1.2, 1.2 ], rough: 0.5, parts: TOWERS, at: MOUNTAIN },
			{ rock: sound( 0.05, 1200, 3, 34 ), foot: 20, wide: [ 0, 3300 ], tall: [ 0, 3900 ], blunt: [ 0.25, 0.25 ], round: [ 0.6, 0.6 ], long: [ 1.3, 1.3 ], rough: 0.55, parts: TOWERS, at: [ MOUNTAIN[ 0 ] - 400, MOUNTAIN[ 1 ] - 900 ] },
			{ rock: sound( 0.05, 1200, 3, 34 ), foot: 20, wide: [ 0, 2700 ], tall: [ 0, 9200 ], blunt: [ 0.05, 0.05 ], round: [ 0.3, 0.3 ], long: [ 1.35, 1.35 ], rough: 0.5, parts: TOWERS, at: [ MOUNTAIN[ 0 ] - 700, MOUNTAIN[ 1 ] - 1400 ] },
			// and those that stand on its foot, and a few beyond the water
			{ rock: sound( 0.05, 1000, 3, 30 ), foot: 20, wide: [ 300, 1200 ], tall: [ 900, 4600 ], blunt: [ 0.05, 0.35 ], round: [ 0.2, 1.2 ], long: [ 1, 1.7 ], rough: 0.45, parts: TOWERS, apart: 2300, share: 0.8, where: { area: round( MOUNTAIN, 8000 ), edge: 2500 }, off: { any: [ { line: MOAT, width: 2200 }, { area: STEP, edge: 400 } ] } },
			{ rock: sound( 0.05, 1000, 3, 30 ), foot: 20, wide: [ 300, 1500 ], tall: [ 600, 3300 ], blunt: [ 0.05, 0.35 ], round: [ 0.2, 1.2 ], long: [ 1, 1.9 ], rough: 0.45, parts: TOWERS, apart: 4200, share: 0.75, where: { line: round( MOUNTAIN, 14500 ), width: 4500 }, off: { any: [ { line: MOAT, width: 2600 }, ...WATERS.map( ( [ line ] ) => ( { line, width: 1300 } ) ) ] } },
			// horns on the snow range
			{ rock: sound( 0.12, 700, 2.1, 30 ), foot: 700, wide: [ 600, 2600 ], tall: [ 900, 6400 ], blunt: [ 0, 0.1 ], round: [ - 0.5, 0.4 ], long: [ 1, 2.2 ], rough: 0.6, parts: { wide: 0.55, hold: 0.4, differ: 0.4, cleft: 0.2 }, apart: 2900, share: 1.1, where: { line: SNOWS, width: 5000, rough: 1500 } },
			// a ring of them that does not close
			{ rock: sound( 0.05, 1200, 3, 32 ), foot: 0, wide: [ 900, 2900 ], tall: [ 2200, 6400 ], blunt: [ 0.02, 0.2 ], round: [ 0, 0.8 ], long: [ 1, 1.7 ], rough: 0.5, parts: TOWERS, apart: 2300, share: 1.5, where: { line: RING, width: 2600 } },
			// piled crags
			{ rock: sound( 0.12, 500, 2.2, 24 ), foot: 40, wide: [ 250, 1700 ], tall: [ 320, 3000 ], blunt: [ 0, 0.06 ], round: [ - 0.4, 0.3 ], long: [ 1, 2.4 ], rough: 0.55, parts: { wide: 0.6, hold: 0.4, differ: 0.45, cleft: 0.2 }, apart: 1500, share: 1.1, where: { area: CRAGS, edge: 2500, rough: 2000 }, off: { line: EASTERN, width: 1300 } },
			// a forest of peaks, and where it has walked into the sea
			{ rock: sound( 0.05, 900, 3.4, 18 ), foot: 10, wide: [ 140, 950 ], tall: [ 220, 2100 ], blunt: [ 0.08, 0.4 ], round: [ 0.2, 1.4 ], long: [ 1, 2 ], rough: 0.4, parts: WHOLE, apart: 1350, share: 0.95, where: { area: PEAKS, edge: 2000, rough: 1800 } },
			{ rock: sound( 0.05, 900, 3.4, 18 ), foot: - 50, wide: [ 120, 760 ], tall: [ 220, 1500 ], blunt: [ 0.08, 0.45 ], round: [ 0.2, 1.6 ], long: [ 1, 2.2 ], rough: 0.4, parts: WHOLE, apart: 1600, share: 0.75, where: { area: DROWNED, edge: 3000, rough: 1800 } },
			// what is left of a tableland in the desert
			{ rock: { of: 'bedded', wear: 0.03, stands: 3000, rests: 5.5, clears: 0.6, beds: { thick: 34, differ: 0.4, tilt: [ 0.012, - 0.008 ] } }, foot: 20, wide: [ 300, 1500 ], tall: [ 280, 1050 ], blunt: [ 0.45, 0.78 ], round: [ 0.3, 1.1 ], long: [ 1, 2.6 ], rough: 0.5, parts: { wide: 0.45, hold: 0.4, differ: 0.1, cleft: 0.12 }, apart: 2800, share: 0.85, where: { area: TABLES, edge: 1500, rough: 1600 } },
			// a mountain that fire came out of
			{ rock: { of: 'bedded', wear: 0.05, stands: 260, rests: 1.5, clears: 0.3, beds: { thick: 9, differ: 0.7, tilt: [ 0, 0 ] } }, foot: 0, wide: [ 0, 3500 ], tall: [ 0, 4400 ], blunt: [ 0, 0 ], round: [ - 0.8, - 0.8 ], long: [ 1.1, 1.1 ], mouth: 0.24, rough: 0.35, parts: { wide: 0.4, hold: 0.12, differ: 0.3, cleft: 0.2 }, at: FIRE },
			// the black mountain, and thorns of black rock at its feet
			{ rock: sound( 0.05, 1200, 3.2, 26 ), foot: 0, wide: [ 0, 3000 ], tall: [ 0, 5200 ], blunt: [ 0.02, 0.02 ], round: [ - 0.4, - 0.4 ], long: [ 1.6, 1.6 ], rough: 0.65, parts: { wide: 0.34, hold: 0.62, differ: 0.6, cleft: 0.45 }, at: DARKEST },
			{ rock: sound( 0.06, 900, 3.6, 14 ), foot: - 20, wide: [ 70, 620 ], tall: [ 190, 1900 ], blunt: [ 0, 0.04 ], round: [ - 0.7, 0.1 ], long: [ 1, 3.4 ], rough: 0.7, parts: { wide: 0.4, hold: 0.45, differ: 0.6, cleft: 0.45 }, apart: 900, share: 0.95, where: { area: BLACK, edge: 2500, rough: 1600 } },
			// where the sun rises, and where it sets
			...[ ...RISING, ...SETTING ].map( ( at, k ): Bodies => ( { rock: sound( 0.05, 1200, 3, 30 ), foot: - 40, wide: [ 0, [ 1900, 1300, 1600, 2300, 1400, 1700, 1500 ][ k % 7 ] ], tall: [ 0, [ 4300, 5200, 3600, 6200, 4700, 3700, 5000 ][ k % 7 ] ], blunt: [ 0.03, 0.3 ], round: [ 0, 1.1 ], long: [ 1, 1.7 ], rough: 0.5, parts: TOWERS, at } ) ),
			// the high island in the eastern sea, and the stacks there and under the winged people
			{ rock: sound( 0.05, 1000, 3, 30 ), foot: 0, wide: [ 0, 2300 ], tall: [ 0, 3600 ], blunt: [ 0.12, 0.12 ], round: [ 0.5, 0.5 ], long: [ 1.5, 1.5 ], rough: 0.5, parts: TOWERS, at: ISLAND },
			...[ EASTERN_SEA, WINGED ].map( ( area ): Bodies => ( { rock: sound( 0.06, 700, 3.4, 18 ), foot: - 60, wide: [ 60, 560 ], tall: [ 110, 1150 ], blunt: [ 0.1, 0.5 ], round: [ 0.4, 1.7 ], long: [ 1, 2.4 ], rough: 0.4, parts: WHOLE, apart: 2600, share: 0.4, where: { area, edge: 3000, rough: 1200 }, off: { area: round( HOLE, 6200 ), edge: 400 } } ) ),
			// blades of rock in the sea and at its edge, thin enough for the waves to go through
			...[ DROWNED, EASTERN_SEA, BLACK ].map( ( area ): Bodies => ( { rock: sound( 0.05, 1000, 3.6, 18 ), foot: - 50, wide: [ 45, 130 ], tall: [ 190, 520 ], blunt: [ 0.35, 0.6 ], round: [ 0.8, 1.8 ], long: [ 2.4, 4.6 ], rough: 0.3, parts: { wide: 0.7, hold: 0.35, differ: 0.25, cleft: 0.1 }, apart: 3000, share: 0.6, where: { area, edge: 2500, rough: 1200 } } ) ),
			// here and there one alone
			{ rock: sound( 0.05, 900, 3.2, 22 ), foot: - 40, wide: [ 200, 1100 ], tall: [ 350, 2700 ], blunt: [ 0.05, 0.4 ], round: [ 0.2, 1.4 ], long: [ 1, 1.9 ], rough: 0.42, parts: WHOLE, apart: 8600, share: 0.5, where: { area: [ [ - 47500, - 47500 ], [ 47500, - 47500 ], [ 47500, 47500 ], [ - 47500, 47500 ] ], edge: 900 }, off: { any: [ { area: round( MOUNTAIN, 17000 ), edge: 400 }, { area: round( HOLE, 6200 ), edge: 400 }, ...WATERS.map( ( [ line ] ) => ( { line, width: 1300 } ) ) ] } },
		],
	},
	lays: { sand: { of: 'grains', wear: 3, rests: 0.62 } },
	laws: { down: [ 0, - 1, 0 ], fall: true, sea: 0, snow: 2800, dry: { area: SANDS, edge: 2200, rough: 1800 }, cold: { area: FROZEN, edge: 2800, rough: 1500 }, burnt: BURNT },
	// ( each reaches so far beyond its ground that who sees all of a place from outside stands in its air already, and comes into it over kilometres )
	airs: {
		high: airy( round( MOUNTAIN, 17500 ), 8000 ), burnt: airy( round( [ FIRE[ 0 ] + 1700, FIRE[ 1 ] + 500 ], 11000, 0.1 ), 5500 ), sands: airy( SANDS, 5000 ),
		ice: airy( [ [ - 22500, - 60000 ], [ - 22500, - 31500 ], [ - 19500, - 28500 ], [ 0, - 28500 ], [ 17500, - 28500 ], [ 24500, - 32000 ], [ 29500, - 38500 ], [ 29500, - 60000 ] ], 5500 ),
		gloom: airy( round( [ DARKEST[ 0 ] + 800, DARKEST[ 1 ] - 2000 ], 15000, 0.12 ), 6000 ), rent: airy( round( BROKEN, 15500, 0.1 ), 7000 ),
		dusk: airy( [ [ - 60000, - 21000 ], [ - 31500, - 21000 ], [ - 28000, - 9000 ], [ - 28000, 2000 ], [ - 30500, 13000 ], [ - 38000, 16500 ], [ - 60000, 14000 ] ], 5000 ),
		jade: airy( [ [ - 17000, 25000 ], [ 23000, 25000 ], [ 27000, 36000 ], [ 22000, 60000 ], [ - 18000, 60000 ], [ - 20500, 40000 ] ], 7000 ),
		pearl: airy( round( ISLAND, 14500, 0.1 ), 6500 ), dawn: airy( round( about( [ 2, 41 ] )[ 0 ], 14000, 0.1 ), 6500 ), abyss: airy( round( HOLE, 12500 ), 6000 ),
	},
	levels: [
		{ cell: 16, eras: [
			{ years: 3e6, steps: 44, cell: 64, acts: [
				...[ INNER, NORTH, SOUTH, WEST ].map( ( land ) => rise( 340, 0.45, land ) ),
				// the plains are not flat: low hills lie on them
				rise( 330, 0.8, { spots: { apart: 3800, share: 0.45, wide: [ 900, 3400 ] }, within: { any: [ INNER, NORTH, SOUTH, WEST ] }, rough: 1900 } ),
				rise( 1900, 0.6, { line: SNOWS, width: 6500, rough: 2200 } ),
				rise( 8400, 0.6, { spots: { apart: 3400, share: 1.2, wide: [ 1000, 3400 ] }, within: { line: SNOWS, width: 7000, rough: 2200 }, rough: 1900 } ),
				...RIDGES.map( ( line ) => rise( 2900, 0.8, { line, width: 3700, rough: 3000 } ) ),
				rise( 1100, 0.5, { line: RING, width: 4600, rough: 2500 } ),
				rise( 900, 0.12, { area: HIGH, edge: 900, rough: 2000 } ),
				rise( 420, 0.5, { area: BLACK, edge: 1800, rough: 3200 } ),
				rise( 420, 0.5, { area: round( FIRE, 4200 ), edge: 1800, rough: 1800 } ),
				// islands: a few that are large, and many that are not
				rise( 1700, 0.7, { spots: { apart: 7500, share: 0.6, wide: [ 900, 3600 ], rings: 0.3 }, within: { any: [ { area: EASTERN_SEA, edge: 2500, rough: 1500 }, { area: WINGED, edge: 2500, rough: 1500 } ] }, rough: 2600 } ),
				rise( 900, 0.6, { line: [ [ ISLAND[ 0 ] - 2400, ISLAND[ 1 ] + 1500 ], [ ISLAND[ 0 ] + 2400, ISLAND[ 1 ] - 1200 ] ], width: 4600, rough: 2600 } ),
				rise( 1500, 0.6, { line: round( WARM, 3300, 0.1, - 130, 130, 10 ), width: 2100, rough: 1600 } ),
				rise( - 330, 0.6, { line: MOAT, width: 1900, rough: 700 } ),
				rise( - 260, 0.8, { area: FEN, edge: 1500, rough: 2600 } ),
				rise( - 250, 0.8, { area: DROWNED, edge: 3500, rough: 2400 } ),
				{ do: 'water', cut: 3e-6 },
				{ do: 'collapse' },
			] },
			{ years: 4e5, steps: 10, cell: 32, acts: [
				// lately the land has come up once more: hills on the plains, with valleys that are young, and wide ones where the great rivers run
				...[ INNER, NORTH, SOUTH, WEST ].map( ( land ) => rise( 90, 0.5, land ) ),
				rise( 280, 0.8, { spots: { apart: 2700, share: 0.4, wide: [ 600, 2800 ] }, within: { any: [ INNER, NORTH, SOUTH, WEST ] }, rough: 1500 } ),
				// ( and the tableland most of its way )
				rise( 1500, 0.05, { area: HIGH, edge: 500, rough: 2000 } ),
				...WATERS.map( ( [ line, wide ] ) => rise( - 110, 0.3, { line, width: Math.min( 7 * wide, 3400 ), rough: 1400 } ) ),
				rise( - 190, 0.9, { area: FEN, edge: 1500, rough: 2600 } ),
				// a shelf of sand and reefs round the hole in the sea
				rise( 128, 0.12, { area: round( HOLE, 6200, 0.1 ), edge: 2200, rough: 2000 } ),
				rise( 46, 1.4, { line: round( HOLE, 3900, 0.1, 0, 360, 18 ), width: 1100, rough: 2200 } ),
				{ do: 'uncover', least: 450 },
				{ do: 'water', cut: 3e-6 },
				{ do: 'collapse' },
			] },
			{ years: 6e4, steps: 4, acts: [
				...WATERS.map( ( [ line, wide ] ) => rise( - 190, 0.2, { line, width: wide, rough: 500 } ) ),
				rise( 640, 0.1, { area: STEP, edge: 260, rough: 900 } ),
				{ do: 'uncover', most: 450 },
				{ do: 'cleave', from: [ - 52500, 0 ], to: [ - 28500, 0 ], wide: 1250, floor: [ - 60, - 60 ] },
				{ do: 'strike', at: about( [ 128, 40 ] )[ 0 ], wide: 6400, deep: 380, rim: 190, hill: 560 },
				{ do: 'water', cut: 3e-6 },
				{ do: 'collapse' },
			] },
			// then, all at once, the abyss went down and springs opened round it, and the floor of a sea fell in
			{ years: 300, steps: 2, acts: [
				rise( - 50, 0, { area: ABYSS, edge: 1500 } ),
				{ do: 'subside', where: { area: ABYSS, edge: 40, rough: 420 }, floor: - 60, uneven: 9 },
				{ do: 'subside', where: { area: round( HOLE, 3100, 0.07 ), edge: 160, rough: 700 }, floor: - 900, uneven: 60 },
				{ do: 'water', cut: 3e-6, springs: SPRINGS },
				...[ DROWNED, EASTERN_SEA, BLACK ].map( ( area ): Act => ( { do: 'pierce', where: { area, edge: 2000 }, apart: 2300, share: 0.7, thick: 330, least: 110 } ) ),
			] },
			// and in the desert the wind has had the sand in hand since
			{ years: 400, steps: 8, acts: [
				{ do: 'blow', of: 'sand', carries: 40, winds: [ { to: [ 1, 0.35 ], share: 0.75 }, { to: [ 0.5, 1 ], share: 0.25 } ], lies: { thick: 32, uneven: 1.7, where: { area: SANDS, edge: 2200, rough: 1800 } } },
			] },
		] },
		{ cell: 4, eras: [
			{ years: 4e4, steps: 10, acts: [ { do: 'water', cut: 4e-6, gathers: 900 }, { do: 'collapse' }, { do: 'terrace' } ] },
		] },
		{ cell: 0, eras: [
			{ years: 0, steps: 0, acts: [ { do: 'collapse' }, { do: 'terrace' }, { do: 'split', ...JOINTS, holds: [ 60, 260 ] }, { do: 'hover', joints: JOINTS, groups: [
				// mountains that nothing carries, wide enough to live on; some over the great mountain, as gardens hung there; and here and there one in the eastern sea
				{ where: { area: WINGED, edge: 4500 }, apart: 2700, share: 0.85, wide: [ 90, 1500 ], high: [ 700, 3800 ] },
				{ where: { area: round( MOUNTAIN, 9500 ), edge: 3000 }, apart: 2600, share: 0.5, wide: [ 90, 700 ], high: [ 2600, 5600 ] },
				{ where: { area: EASTERN_SEA, edge: 4500 }, apart: 7000, share: 0.4, wide: [ 80, 600 ], high: [ 500, 1700 ] },
			] } ] },
		] },
	],
};
