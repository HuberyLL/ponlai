import type { Act, Land, Recipe } from '../kernel/types.ts';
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

/** the ground round a place that itself stays as it is ( an outline that goes out along one line and back in has a dam there: so there are two of them ) */
const ring = ( at: Place, far: number, uneven: number, near: number, edge: number ): Sketch[] => [ 0, 180 ].map( ( a ) => ( { area: [ ...round( at, far, uneven, a, a + 360, 24 ), ...round( at, near, 0, a + 360, a, 24 ) ], edge, rough: 0.6 * edge } ) );

/** points by the way they lie from the middle of the world ( degrees, from east round by south ) and how far ( kilometres ) */
const about = ( ...points: [ number, number ][] ): Place[] => points.map( ( [ way, far ] ) => [ 1000 * far * Math.cos( way * Math.PI / 180 ), 1000 * far * Math.sin( way * Math.PI / 180 ) ] );
/** where the air of a place lies: all of it from `edge` metres inside on */
const airy = ( area: Place[], edge: number ): Sketch => ( { area, edge, rough: 900 } );

/** all of a country and, over so many metres, what goes over into it */
const fading = ( area: Place[], edge: number ): Sketch => ( { area, edge, rough: 900 } );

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
	[ - 26500, - 12500 ], [ - 27500, - 15500 ], [ - 23500, - 20500 ], [ - 17500, - 19500 ], [ - 13500, - 24500 ], [ - 7500, - 22000 ], [ - 1500, - 25000 ], [ 5500, - 21500 ], [ 11500, - 24500 ], [ 17500, - 20000 ], [ 24000, - 17500 ],
	[ 20500, - 14500 ], [ 15500, - 10500 ], [ 26500, - 8500 ], [ 23500, - 1500 ], [ 29000, 3000 ], [ 22500, 7500 ], [ 26500, 13500 ], [ 19500, 15500 ], [ 21500, 22000 ], [ 14500, 21500 ], [ 10500, 27500 ], [ 5500, 25500 ],
	[ 1500, 29500 ], [ - 4500, 26000 ], [ - 9500, 29500 ], [ - 14500, 24500 ], [ - 20500, 26000 ], [ - 23500, 19500 ], [ - 22500, 15500 ], [ - 28500, 11500 ], [ - 25500, 5500 ], [ - 27500, - 1500 ], [ - 26500, - 6500 ],
], edge: 2600, rough: 4600 };
/** the land beyond the northern sea; that beyond the southern; and the long one beyond the western */
const OUTER = { edge: 2400, rough: 5200 };
const NORTH: Sketch = { ...OUTER, area: about( [ 244, 38.5 ], [ 249, 34 ], [ 257, 37 ], [ 264, 32.5 ], [ 273, 36 ], [ 281, 32 ], [ 290, 36.5 ], [ 296, 34 ], [ 300, 38 ], [ 301, 43.5 ], [ 295, 45 ], [ 288, 46.6 ], [ 277, 45 ], [ 267, 45.6 ], [ 256, 46 ], [ 249, 47.5 ], [ 244, 44 ] ) };
const SOUTH: Sketch = { ...OUTER, area: about( [ 63, 39 ], [ 71, 34 ], [ 79, 37.5 ], [ 87, 33 ], [ 96, 37 ], [ 104, 33.5 ], [ 112, 38 ], [ 111, 45 ], [ 102, 47 ], [ 92, 45 ], [ 83, 48 ], [ 73, 45.5 ], [ 64, 46 ] ) };
const WEST: Sketch = { ...OUTER, area: about( [ 118, 37 ], [ 122, 33 ], [ 129, 35 ], [ 136, 35.5 ], [ 143, 35 ], [ 150, 31 ], [ 157, 35 ], [ 165, 34.5 ], [ 172, 31 ], [ 179, 34 ], [ 187, 31 ], [ 195, 34 ], [ 202, 33.5 ], [ 206, 40 ], [ 200, 46 ], [ 190, 46.5 ], [ 180, 48 ], [ 168, 46 ], [ 158, 48 ], [ 147, 45.5 ], [ 137, 48 ], [ 127, 45.5 ], [ 119, 46 ] ) };

/** The mountain in the north-west of the inner land, and the ring of deep water at its foot. */
const MOUNTAIN: Place = [ - 10500, - 8500 ], MOAT = round( MOUNTAIN, 9800, 0.09 );
/** in that ring an islet, for the tree by which one went up to heaven and came down */
const LADDER: Place = [ - 1100, - 5600 ];
/** From the four corners of that ring the rivers go out to the four seas, as wide as arms of them. */
const REDWATER: Place[] = [ [ - 3600, - 1600 ], [ 1500, 3500 ], [ - 1500, 9000 ], [ 4000, 13500 ], [ 1500, 19500 ], [ 6000, 24500 ], [ 5000, 31500 ] ], EASTERN: Place[] = [ [ - 3600, - 15400 ], [ 2500, - 17500 ], [ 6500, - 13500 ], [ 12500, - 15500 ], [ 16500, - 11500 ], [ 24000, - 12500 ] ];
const BLACKWATER: Place[] = [ [ - 17400, - 15400 ], [ - 20500, - 18500 ], [ - 24000, - 16500 ], [ - 31000, - 18500 ] ], GREENWATER: Place[] = [ [ - 17400, - 1600 ], [ - 20500, 4500 ], [ - 17500, 10500 ], [ - 21500, 16500 ], [ - 17500, 21500 ], [ - 18500, 30000 ] ];
/** Its foot is four-square, with cliffs all round. In the face that looks east are nine gates, clefts by which one comes up, and behind them nine wells. */
const TABLE = 5000, GATES = [ - 4000, - 3050, - 2050, - 1050, 0, 1050, 2050, 3050, 4000 ], WELLS: Place[] = GATES.map( ( z, k ) => [ MOUNTAIN[ 0 ] + TABLE - 2650 - 70 * ( k * 7 % 5 ), MOUNTAIN[ 1 ] + 0.92 * z ] );
/** On its eight corners stand eight crags: one on each of the four, one in each of the two sides that have no gate and no falls, and two beside the great gate. In the side that looks west is the cave of the queen, and she has it high up in the wall. */
const CRAGS_OF_IT: Place[] = ( [ [ - 1, - 1 ], [ 1, - 1 ], [ 1, 1 ], [ - 1, 1 ], [ 0, - 1 ], [ - 1.07, 0.34 ], [ 0.99, - 0.122 ], [ 0.99, 0.122 ] ] as Place[] ).map( ( [ x, z ] ) => [ MOUNTAIN[ 0 ] + 0.93 * TABLE * x, MOUNTAIN[ 1 ] + 0.93 * TABLE * z ] );
/** Behind it, where the flood was dammed three times and three times sank, a pool with a four-square terrace in it and a snake at each corner of that; and in the north-east the terraces of four emperors, two to each. */
const DAMMED: Place = [ MOUNTAIN[ 0 ] - 2100, MOUNTAIN[ 1 ] - 6450 ], COILS: Place[][] = [ 45, 135, 225, 315 ].map( ( from ) => Array.from( { length: 9 }, ( _, s ): Place => { const a = ( from + 9 * s ) * Math.PI / 180, r = 390 + 42 * s + 45 * Math.sin( 1.4 * s ); return [ DAMMED[ 0 ] + r * Math.cos( a ), DAMMED[ 1 ] + r * Math.sin( a ) ]; } ) );
const TERRACES: Place[] = [ - 80, - 70, - 60, - 50 ].flatMap( ( a ): Place[] => [ 6750, 7650 ].map( ( far ) => [ MOUNTAIN[ 0 ] + far * Math.cos( a * Math.PI / 180 ), MOUNTAIN[ 1 ] + far * Math.sin( a * Math.PI / 180 ) ] ) );
/** a great fen in the plain, between the mountain and the wooded ridges, that has its way out by the eastern river */
const FEN: Place[] = [ [ 1500, - 8500 ], [ 5500, - 11000 ], [ 10000, - 9500 ], [ 9500, - 5500 ], [ 5000, - 2500 ], [ 1000, - 4500 ] ], OUTLET: Place[] = [ [ 6000, - 13500 ], [ 7000, - 8500 ] ];
/** the ring is wider round the islet, and goes round behind it */
const BEHIND: Place = [ - 200, - 5350 ];
const WATERS: [ Place[], number ][] = [ [ [ LADDER, BEHIND ], 1100 ], [ OUTLET, 380 ], [ MOAT, 820 ], [ REDWATER, 480 ], [ EASTERN, 460 ], [ BLACKWATER, 360 ], [ GREENWATER, 400 ] ];
/** the four seas, one round the other lands, by where they are deepest, every eight degrees from the east round by the south */
const SEAS: Place[] = about( ...[ 31.4, 31.8, 32.5, 32.8, 32.8, 32.8, 33.1, 33.1, 33.1, 32.8, 32.8, 32.5, 32.5, 32.8, 32.8, 33.1, 33.1, 32.1, 32.1, 31.4, 31.1, 30.7, 30.9, 29, 29.2, 31.1, 32.1, 32.5, 31.8, 31.1, 30.7, 30.4, 30, 29.6, 29.6, 29.6, 29.6, 29.6, 29.6, 29.6, 29.6, 29.6, 30, 30, 30.7 ].map( ( far, k ): [ number, number ] => [ 8 * k, far ] ) );
/** and seven straits from there out to the edge of the world, between the lands beyond */
const STRAITS: Place[][] = [ [ [ 35.5, 31 ], [ 35.5, 75 ] ], [ [ 62.5, 31 ], [ 62.5, 75 ] ], [ [ 113.2, 31 ], [ 113.2, 75 ] ], [ [ 207, 30 ], [ 206, 36 ], [ 205, 39 ], [ 203.5, 42 ], [ 203.5, 75 ] ], [ [ 236.7, 30 ], [ 236.7, 75 ] ], [ [ 308, 28 ], [ 308, 75 ] ], [ [ 333.7, 28 ], [ 333.7, 75 ] ] ].map( ( way ) => about( ...way as [ number, number ][] ) );
/** ( the edge of the world: no mountain is to stand so near to it that it is cut off there ) */
const BRINK_LINE: Place[] = [ [ - 20000, - 49600 ], [ 20000, - 49600 ] ], BRINK: Sketch = { line: BRINK_LINE, width: 3600, rough: 400 };
/** Where the sea was from the first: nothing rises there and nothing stands there. */
const ARMS: { any: Sketch[] } = { any: [ ...WATERS.map( ( [ line, wide ] ) => ( { line, width: 1.6 * wide, rough: 500 } ) ), ...[ [ ...SEAS, SEAS[ 0 ] ], ...STRAITS ].map( ( line ) => ( { line, width: 1500, rough: 500 } ) ), BRINK ] };
const LANES: Sketch = { any: ARMS.any.slice( WATERS.length ) };
/** a country beyond them, from one strait to the next, and out over the edge of the world: ways in degrees */
const beyond = ( from: number, to: number ): Place[] => [ [ 0, 0 ], ...about( ...Array.from( { length: 9 }, ( _, k ): [ number, number ] => [ from + ( to - from ) * k / 8, 75 ] ) ) ];
/** What of it can be grown by itself: borders in the seas, in the ring of water and in three of the rivers. */
const LANDS: Land[] = [
	{ name: 'mountain', within: [ MOAT[ 0 ], [ - 740, - 7400 ], BEHIND, [ - 1450, - 4450 ], ...MOAT.slice( 1, - 1 ) ] },
	{ name: 'inner west', within: [ MOUNTAIN, ...BLACKWATER.slice( 0, 3 ), ...about( [ 212.5, 32.6 ], [ 208, 32.1 ], [ 200, 31.1 ], [ 192, 29.2 ], [ 184, 29 ], [ 176, 30.9 ], [ 168, 30.7 ], [ 160, 31.1 ], [ 152, 31.4 ], [ 144, 32.1 ], [ 136, 32.1 ], [ 128, 33.1 ], [ 123.2, 33.1 ] ), ...GREENWATER.slice( 0, - 1 ).reverse() ] },
	{ name: 'inner south', within: [ MOUNTAIN, ...GREENWATER.slice( 0, - 1 ), ...about( [ 123.2, 33.1 ], [ 120, 33.1 ], [ 112, 32.8 ], [ 104, 32.8 ], [ 96, 32.5 ], [ 88, 32.5 ], [ 80.5, 32.8 ] ), ...REDWATER.slice().reverse() ] },
	{ name: 'inner east', within: SEAS },
	{ name: 'winged', within: beyond( 35.5, 62.5 ) }, { name: 'south', within: beyond( 62.5, 113.2 ) }, { name: 'west', within: [ ...beyond( 113.2, 203.5 ), ...STRAITS[ 3 ].slice( 0, - 1 ).reverse() ] },
	{ name: 'broken', within: beyond( 200, 236.7 ) }, { name: 'north', within: beyond( 236.7, 308 ) }, { name: 'black', within: beyond( 308, 333.7 ) }, { name: 'east' },
];
/** On its southern foot a step has stayed up, and in that an abyss went down: over its rim the water of nine springs falls straight into the ring. */
const STEP: Place[] = [ [ - 7900, - 5400 ], [ - 7500, - 1700 ], [ - 8400, - 300 ], [ - 12400, - 100 ], [ - 13600, - 1300 ], [ - 13000, - 5400 ] ];
const ABYSS: Place[] = [ [ - 9800, - 3100 ], [ - 9250, - 2500 ], [ - 9350, - 1400 ], [ - 9850, - 700 ], [ - 9500, 1700 ], [ - 11200, 1700 ], [ - 11200, - 700 ], [ - 11750, - 1500 ], [ - 11650, - 2600 ], [ - 10800, - 3200 ] ];
const SPRINGS: { at: Place; gives: number }[] = [ [ - 9100, - 3300, 60 ], [ - 8800, - 2400, 260 ], [ - 8900, - 1500, 30 ], [ - 9300, - 800, 90 ], [ - 10000, - 3800, 150 ], [ - 10900, - 3700, 420 ], [ - 11800, - 3300, 40 ], [ - 12200, - 2400, 180 ], [ - 12200, - 1400, 70 ] ].map( ( [ x, z, km2 ] ) => ( { at: [ x, z ], gives: km2 * 1e6 } ) );
/** and beyond the water, in the south-west, the mountain of fire */
const FIRE: Place = [ - 24600, 1600 ];

/** piled crags in the north-east of the inner land */
const CRAGS: Place[] = [ [ - 1500, - 23500 ], [ 11500, - 23500 ], [ 23500, - 18500 ], [ 20500, - 14500 ], [ 10500, - 16500 ], [ 1500, - 18500 ] ];
/** ridge behind ridge of wooded mountains, as water leaves them: the middle mountains, east and south of the plain */
const RIDGES: Place[][] = [
	[ [ 12500, - 7500 ], [ 18500, - 5500 ], [ 25500, - 7500 ] ], [ [ 9500, - 1500 ], [ 16500, 1500 ], [ 27500, 2500 ] ], [ [ 10500, 7500 ], [ 16500, 8500 ], [ 21500, 7500 ] ], [ [ 9500, 13500 ], [ 16500, 14500 ], [ 25500, 13000 ] ],
	[ [ - 14500, 15500 ], [ - 7500, 18500 ], [ - 1500, 21500 ] ], [ [ - 13500, 22500 ], [ - 7500, 24500 ], [ - 500, 27500 ] ],
];
/** each of them has one mountain that is the lord of the others, and how high that is */
const LORDS: [ Place, number ][] = [ [ [ 19500, - 6300 ], 3200 ], [ [ 10500, - 1200 ], 2900 ], [ [ 18500, 8300 ], 1900 ], [ [ 12500, 14300 ], 2600 ], [ [ 10800, 23000 ], 2000 ], [ [ - 5500, 19300 ], 2700 ], [ [ - 12000, 23200 ], 2100 ] ];
const WOODED: Sketch = { any: RIDGES.map( ( line ) => ( { line, width: 5200, rough: 1500 } ) ) };

/** the snow range beyond the northern sea: it lies there in bends, as long as the land is */
const SNOWS: Place[] = about( [ 247, 41.5 ], [ 251, 38.5 ], [ 257, 43 ], [ 264, 38.5 ], [ 272, 43 ], [ 280, 38 ], [ 288, 42.5 ], [ 294, 38.5 ], [ 299, 41 ] );
/** where snow lies down to the sea. It leaves room round the level valley ( VALLEY ), where every fruit grows */
const FROZEN: Place[] = [ [ - 50000, - 50000 ], [ - 50000, - 30500 ], [ - 33500, - 24500 ], [ - 19500, - 28500 ], [ - 17400, - 28600 ], [ - 15700, - 35900 ], [ - 9000, - 36400 ], [ - 7000, - 29200 ], [ 0, - 29500 ], [ 17500, - 29500 ], [ 23500, - 32500 ], [ 29500, - 38500 ], [ 29500, - 50000 ] ];
/** the mountain that does not close: a ring of peaks with a gap */
const BROKEN: Place = about( [ 221, 41.5 ] )[ 0 ], RING = round( BROKEN, 6300, 0.1, 85, 365, 12 );
/** the black land */
const DARKEST: Place = about( [ 322, 41.5 ] )[ 0 ], BLACK: Place[] = round( DARKEST, 8600, 0.3 );
const BURNT: Sketch = { any: [ { area: BLACK, edge: 900, rough: 1800 }, { area: round( FIRE, 5200, 0.12 ), edge: 900, rough: 1200 } ] };

/** level land two kilometres up beyond the western sea, that comes down to it as one wall; in it the gate that the sun goes down through, a cleft from end to end */
const HIGH: Place[] = about( [ 166, 36 ], [ 173, 32.5 ], [ 180, 35 ], [ 187, 32.5 ], [ 194, 35 ], [ 201, 34.5 ], [ 204, 40 ], [ 198, 44.5 ], [ 190, 45.5 ], [ 180, 46.5 ], [ 170, 45 ], [ 165, 41 ] );
const WALL: Place[] = [ ...HIGH, HIGH[ 0 ] ];
/** beside the gate, alone in the sea before the wall, the mountain on which ten went up and came down, where all the herbs are */
const HERBS: Place = [ - 30500, - 4300 ];
/** the running sands, with one green valley open to the sea in them, where what fell from the sky has left a bowl, and the tables left standing in the northern part of them */
const SANDS: Place[] = about( [ 112, 34 ], [ 122, 28.5 ], [ 136, 27 ], [ 150, 28.5 ], [ 161, 33 ], [ 164, 40 ], [ 162, 50 ], [ 147, 49 ], [ 137, 51 ], [ 134, 50 ], [ 133.4, 36.4 ], [ 122.6, 36.4 ], [ 122, 49 ], [ 113, 49 ] );
/** the middle of that bowl */
const CRATER: Place = about( [ 128, 40 ] )[ 0 ];
const TABLES: Place[] = about( [ 141, 33 ], [ 150, 32.5 ], [ 159, 36 ], [ 160, 44 ], [ 150, 45 ], [ 142, 44 ] );

/** a forest of peaks in the far south, and where it walks out into the sea towards the inner land */
const PEAKS: Place[] = about( [ 66, 40 ], [ 74, 36 ], [ 87, 35 ], [ 104, 35.5 ], [ 110, 39 ], [ 109, 44 ], [ 92, 44 ], [ 73, 44.5 ] );
const DROWNED: Place[] = about( [ 60, 36 ], [ 72, 31 ], [ 86, 30 ], [ 101, 30.5 ], [ 114, 34 ], [ 104, 36 ], [ 88, 36 ], [ 72, 37 ], [ 65, 46 ], [ 58, 45 ] );
/** the eastern sea: islands, far apart; a high one; one that lies round a warm bay, open to the west; and in the south-east a hole in the floor of the sea */
const EASTERN_SEA: Place[] = about( [ 326, 31 ], [ 326, 43 ], [ 345, 43 ], [ 0, 42.5 ], [ 15, 43 ], [ 30, 43 ], [ 30, 32 ], [ 15, 31 ], [ 0, 32 ], [ 345, 31 ] );
const ISLAND: Place = about( [ 341, 36.5 ] )[ 0 ], WARM: Place = about( [ 3, 37.5 ] )[ 0 ], HOLE: Place = about( [ 23, 36.5 ] )[ 0 ];
/** the slopes round that bay, down which hot water has built its own bowls */
const BATHS: Place[] = [ ...round( WARM, 1700, 0, - 65, 65, 8 ), ...round( WARM, 3300, 0, 65, - 65, 8 ) ];
/** a wall of rock across the eastern river, with a gate in it that the river goes out by */
const GATE: Place = [ 12500, - 15500 ];
/** where people with wings live, over the sea */
const WINGED: Place[] = round( about( [ 45, 39 ] )[ 0 ], 9500, 0.15 );
/** the seven mountains that the sun comes up from, by themselves in the sea at the end of the world, and the seven that it goes down behind */
const RISING: Place[] = about( [ 330.5, 47.5 ], [ 336, 45.5 ], [ 348, 44.5 ], [ 0, 43.6 ], [ 11, 45 ], [ 22, 46 ], [ 31, 45 ] ), SETTING: Place[] = about( [ 144, 43.5 ], [ 154, 44.5 ], [ 163, 43 ], [ 173, 42.5 ], [ 187, 43 ], [ 197, 42 ], [ 208, 43 ] );

/** The hill of the foxes in the south-east: round and green, and nine long ridges go out from it into the sea as tails do. */
const FOXES: Place = [ 16500, 18600 ], TAILS: Place[][] = Array.from( { length: 9 }, ( _, k ) => Array.from( { length: 7 }, ( _, s ): Place => { const a = ( - 56 + 23 * k + 6 * s ) * Math.PI / 180, r = 500 + 660 * s; return [ FOXES[ 0 ] + r * Math.cos( a ), FOXES[ 1 ] + r * Math.sin( a ) ]; } ) );
/** the hollow mountain on the southern shore where the phoenix is, open to the south */
const NEST: Place = [ - 300, 27300 ];
/** Lakes: a wide one in the southern plain, with a hill in it; a round one in the eastern, where the thunder has its drum; and one in the far south, with nine mountains round it that nobody can tell apart. */
const LAKE: Place = [ - 8200, 10600 ], THUNDER: Place = [ 6200, 9400 ], ALIKE: Place = about( [ 88, 40.5 ] )[ 0 ], NINE = round( ALIKE, 2000, 0.05, 0, 320, 8 );
/** On the tableland a white mountain, a lake at its foot, and the notch in the wall through which that falls into the sea. */
const JADE: Place = [ - 36500, - 5500 ], POOL: Place = [ - 35000, - 5000 ];
/** South of the gate a four-square hill with four snakes of stone round it, and where the tableland ends three peaks that stand together. */
const SQUARE: Place = [ - 36200, 6600 ], SNAKES: Place[][] = [ 45, 135, 225, 315 ].map( ( from ) => Array.from( { length: 13 }, ( _, s ): Place => { const a = ( from + 11 * s ) * Math.PI / 180, r = 1130 + 70 * s + 95 * Math.sin( 1.25 * s ); return [ SQUARE[ 0 ] + r * Math.cos( a ), SQUARE[ 1 ] + r * Math.sin( a ) ]; } ) );
const THREE: Place = about( [ 160, 37.5 ] )[ 0 ];
/** Right behind the great mountain, over the water, stands the level garden: a table so high that one looks from it at the fires over there. */
const GARDEN: Place = [ - 11600, - 21800 ];
/** Of the lords of the ridges one has a town hidden between its towers, one a cave that opens in summer, one is four-square and goes up in three steps, as an altar does. */
const [ [ PEAK_OF_RISING ], [ HIDDEN ], [ DEN ], [ ALTAR ], , [ THORNS ], [ SHORE ] ] = LORDS;
const TOWN: Place[] = ( [ [ - 760, 420 ], [ - 120, - 160 ], [ 640, 60 ] ] as Place[] ).map( ( [ x, z ] ) => [ HIDDEN[ 0 ] + x, HIDDEN[ 1 ] + z ] );
/** far out in the north-east a hill of earth, ploughed by the dragon that could not go up again */
const PLOUGHED: Place = [ 39200, - 41300 ], FURROWS: Place[][] = [ - 3, - 2, - 1, 0, 1, 2, 3 ].map( ( k ) => Array.from( { length: 7 }, ( _, s ): Place => { const u = ( s / 3 - 1 ) * ( 2900 - 190 * k * k ), v = 640 * k + 260 * Math.sin( 1.1 * s + 0.4 ); return [ PLOUGHED[ 0 ] + 0.84 * u - 0.54 * v, PLOUGHED[ 1 ] + 0.54 * u + 0.84 * v ]; } ) );
/** In the far south an abyss that is four-square, and from each of its corners a way goes out; and at the shore there a mountain that the sea runs into. */
const DEEP: Place = about( [ 81, 46 ] )[ 0 ], DRINKER: Place = about( [ 97, 36.5 ] )[ 0 ];
/** In the northern sea, before its far shore, lies the one who ran after the sun until he died of thirst, on his back, his head in the west and one knee drawn up: how far along him, how high he is there and how far to each side he goes, metres. */
const RUNNER: Place = about( [ 294.7, 32.9 ] )[ 0 ], ALONG = 24.7, FALLEN = [ [ - 3150, 60, 200 ], [ - 3040, 430, 330 ], [ - 2850, 720, 360 ], [ - 2690, 640, 330 ], [ - 2540, 1020, 230 ], [ - 2430, 600, 280 ], [ - 2330, 760, 260 ], [ - 2240, 590, 260 ], [ - 2130, 760, 240 ], [ - 1980, 330, 200 ], [ - 1760, 210, 190 ], [ - 1600, 420, 560 ], [ - 1300, 690, 660 ], [ - 950, 720, 620 ], [ - 600, 480, 500 ], [ - 250, 330, 440 ], [ 100, 370, 480 ], [ 400, 440, 440 ], [ 650, 640, 330 ], [ 950, 1010, 260 ], [ 1130, 1150, 230 ], [ 1320, 960, 220 ], [ 1620, 520, 210 ], [ 1900, 240, 200 ], [ 2250, 170, 210 ], [ 2430, 230, 220 ], [ 2530, 480, 230 ], [ 2630, 590, 210 ], [ 2730, 90, 180 ] ], SLICE = 80;
/** a place so far along him */
const onHim = ( x: number, v = 0 ): Place => [ RUNNER[ 0 ] + x * Math.cos( ALONG * Math.PI / 180 ) - v * Math.sin( ALONG * Math.PI / 180 ), RUNNER[ 1 ] + x * Math.sin( ALONG * Math.PI / 180 ) + v * Math.cos( ALONG * Math.PI / 180 ) ];
/** he is laid up in slices, each running out into the next, and every slice in three, one upon the other, so that he is round */
const LAID = Array.from( { length: Math.round( 5850 / SLICE ) + 1 }, ( _, k ) => {

	const x = - 3120 + SLICE * k, n = Math.max( 1, FALLEN.findIndex( ( [ far ] ) => far >= x ) ), [ a, b ] = [ FALLEN[ n - 1 ], FALLEN[ n ] ], t = ( x - a[ 0 ] ) / ( b[ 0 ] - a[ 0 ] );
	return { x, tall: a[ 1 ] + t * ( b[ 1 ] - a[ 1 ] ), wide: a[ 2 ] + t * ( b[ 2 ] - a[ 2 ] ), off: x > 500 && x < 2300 ? 190 : 0 };

} );
/** Out in the eastern sea lives the one whose hide made the drum that was heard for five hundred miles: a hill like a drum, and round it the rock stands in waves, ring after ring, each in pieces that stand before the gaps of the last. */
const DRUM: Place = [ 40000, - 3700 ], LONGS = 12, WAVES: { at: Place; way: number; tall: number }[] = [ 0, 1, 2 ].flatMap( ( ring ) => Array.from( { length: LONGS * ( 4 + 2 * ring ) }, ( _, n ) => {

	const each = 360 / ( 4 + 2 * ring ), t = ( n % LONGS + 0.5 ) / LONGS * 2 - 1, a = each * ( Math.floor( n / LONGS ) + 0.5 * ( ring % 2 ) + 0.43 * t ) + 20, far = 1250 + 520 * ring - 130 * t * t;
	return { at: [ DRUM[ 0 ] + far * Math.cos( a * Math.PI / 180 ), DRUM[ 1 ] + far * Math.sin( a * Math.PI / 180 ) ], way: a + 90, tall: ( 400 - 95 * ring ) * ( 1 - 0.8 * t * t ) * ( 1 + 0.13 * Math.sin( 2.6 * n + ring ) ) };

} ) );
/** the place so far from another in a direction, and so far beside that way */
const outOf = ( [ x, z ]: Place, way: number, far: number, beside = 0 ): Place => { const [ c, d ] = [ Math.cos( way * Math.PI / 180 ), Math.sin( way * Math.PI / 180 ) ]; return [ x + c * far - d * beside, z + d * far + c * beside ]; };
/** An eye, or a stretch of a mouth: a cave that goes straight in, begun well before the rock and from there `deep` metres on. */
const socket = ( at: Place, way: number, beside: number, y: number, half: number, tall: number, [ from, to ]: [ number, number ] ): Act => ( { do: 'burrow', halls: Array.from( { length: Math.ceil( ( from - to ) / ( 0.45 * half ) ) + 1 }, ( _, k ) => { const [ x, z ] = outOf( at, way, from - 0.45 * half * k, beside ); return [ x, y, z, half, tall ]; } ) } );
/** Where the sun sets: beside the dragon's mountain three round waters in a row, and farther south a mountain that is a face to whichever side one stands, and has one arm. Where it rises: a gate from which it comes, that the sea goes through, and at the very end of the east one mountain that has three names and three heads, and a hole for the wind to go in and out by. */
const DOOR = RISING[ 1 ], END = RISING[ 3 ], DRAGON: Place[] = [ [ - 37900, - 10550 ], [ - 37800, - 9300 ], [ - 38800, - 8300 ] ], FACED = SETTING[ 1 ], FACES = [ 30, 150, 270 ], ARM: Place[] = [ [ - 1500, 60 ], [ - 2150, 190 ], [ - 2800, 260 ], [ - 3400, 220 ], [ - 3900, 90 ] ].map( ( [ x, z ] ) => [ FACED[ 0 ] + x, FACED[ 1 ] + z ] );
/** Beside the hole in the sea lies the zither that was thrown away there: how far along it and across it a place is. ( It lies along the cells of the first level, which are hardly narrower than its strings. ) */
const ZITHER: Place = [ 32900, 18520 ], onIt = ( u: number, v: number ): Place => [ ZITHER[ 0 ] + u, ZITHER[ 1 ] + v ], STRINGS = [ - 3, - 2, - 1, 0, 1, 2, 3 ];
/** On the shore of the inner land a valley between two waters that looks at the sunrise, and at its head the eight heads of the lord of the waters; out before it the stones with which a bird means to fill up the sea. */
const DAWN: Place = [ 25100, - 7400 ], TURNED = Array.from( { length: 8 }, ( _, k ) => 98 + 164 * k / 7 ), HEADS = TURNED.map( ( a, k ) => ( { a: a + 180, tall: 830 + 130 * Math.min( k, 7 - k ) + 60 * ( k * 3 % 4 % 2 ), at: outOf( DAWN, a, 1250 ) } ) );
const STONES: Place[] = Array.from( { length: 9 }, ( _, k ) => [ 31200 + 390 * k, - 5400 + 105 * k + 90 * Math.sin( 2.3 * k ) ] );
/** On the plain in the north of the inner land the battle was: bowls where the thunder struck, and across them three furrows of one claw. */
const FIELD: Place = [ 2300, - 13300 ], STRUCK = [ [ - 850, - 620, 900, 96 ], [ 760, - 700, 620, 80 ], [ 90, 380, 1100, 105 ], [ 1230, 330, 500, 72 ], [ - 1050, 560, 560, 76 ] ];

/** a circle, or an oval that lies one way, as an outline: how far it goes along that way and across it */
const oval = ( at: Place, along: number, across: number, way = 0, many = 28 ): Place[] => Array.from( { length: many }, ( _, k ) => { const a = 2 * Math.PI * k / many; return outOf( at, way, along * Math.cos( a ), across * Math.sin( a ) ); } );
/** a band along a line, so far to each side of it at its beginning and at its end, as an outline */
const band = ( line: Place[], from: number, to: number ): Place[] => { const sides = [ 1, - 1 ].map( ( side ) => line.map( ( [ x, z ], k ): Place => { const [ a, b ] = [ line[ Math.max( 0, k - 1 ) ], line[ Math.min( line.length - 1, k + 1 ) ] ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), half = side * ( from + ( to - from ) * k / ( line.length - 1 ) ) / l; return [ x - half * ( b[ 1 ] - a[ 1 ] ), z + half * ( b[ 0 ] - a[ 0 ] ) ]; } ) ); return [ ...sides[ 0 ], ...sides[ 1 ].reverse() ]; };
/** Not far from the place where the river goes round the ladder to heaven lie nine hills with the water woven round them, each as wide as the others leave it room. A hill that was heaped up once is flat; one that was heaped up twice has a step, or a step and a point; that in the middle has three. How far each is from there, and which way; and its steps, metres. */
const HILLS: Place = [ - 2700, 4300 ], NET = 190, ROOM = ( ( [ [ 70, 170, [ 110, 100, 95 ] ], [ 8, 1330, [ 130 ] ], [ 44, 1720, [ 95, 85 ] ], [ 92, 1400, [ 60, 230 ] ], [ 135, 1660, [ 165 ] ], [ 183, 1290, [ 105, 75 ] ], [ 222, 1700, [ 64, 260 ] ], [ 268, 1250, [ 190 ] ], [ 317, 1560, [ 100, 95 ] ] ] as [ number, number, number[] ][] ).map( ( [ way, far, steps ] ) => ( { at: outOf( HILLS, way, far ), steps } ) ) ).map( ( { at, steps }, k, all ) => ( { at, steps, pointed: k === 3 || k === 6, reach: Array.from( { length: 36 }, ( _, q ) => {

	const a = 10 * q, [ c, d ] = [ Math.cos( a * Math.PI / 180 ), Math.sin( a * Math.PI / 180 ) ];
	// ( half the way to each of the others, less half of the water between )
	return Math.max( 260, all.reduce( ( least, o ) => { const [ x, z ] = [ o.at[ 0 ] - at[ 0 ], o.at[ 1 ] - at[ 1 ] ], l = Math.hypot( x, z ), to = ( c * x + d * z ) / ( l || 1 ); return to > 0.05 ? Math.min( least, ( l - NET ) / 2 / to ) : least; }, 700 + 90 * Math.sin( 0.05 * a + 2 * k ) ) );

} ) } ) );
/** ( and no hill has corners ) */
const NINE_HILLS = ROOM.map( ( hill ) => ( { ...hill, reach: hill.reach.map( ( _, q, all ) => [ - 3, - 2, - 1, 0, 1, 2, 3 ].reduce( ( sum, d ) => sum + ( 4 - Math.abs( d ) ) * Math.min( all[ q ] + 90, all[ ( q + d + 36 ) % 36 ] ) / 16, 0 ) ) } ) );
/** On the tableland, beside the gate that the moon goes down by, are the baths in which its mother washed the twelve moons that she bore: a round one, and about it twelve, each as the moon is when its turn comes. */
const BATH: Place = [ - 40350, - 3370 ], MOONS = Array.from( { length: 12 }, ( _, k ) => ( { k, at: outOf( BATH, 30 * k - 90, 1130 ) } ) ), MOON = 235;
/** what is to be seen of the moon in the k-th twelfth of a month, as an outline: its one edge is round, the other an arc that goes over from side to side */
const lit = ( [ x, z ]: Place, k: number ): Place[] => { const side = k <= 6 ? 1 : - 1, seen = 1 - 2 * ( k <= 6 ? k : 12 - k ) / 6; return [ ...Array.from( { length: 15 }, ( _, q ): number[] => { const a = Math.PI * ( q / 14 - 0.5 ); return [ Math.cos( a ), Math.sin( a ) ]; } ), ...Array.from( { length: 13 }, ( _, q ): number[] => { const a = Math.PI * ( 0.5 - ( q + 1 ) / 14 ); return [ seen * Math.cos( a ), Math.sin( a ) ]; } ) ].map( ( [ u, v ] ) => [ x + side * MOON * u, z + MOON * v ] ); };
/** In the desert, across the way of whoever comes through, lie ten who were the bowels of her that made mankind: each of them folded to and fro, so that together they are a maze. How far from one fold to the next. */
const BOWELS: Place = [ - 31100, 26900 ], FOLD = 232, TEN: Place[][] = Array.from( { length: 10 }, ( _, k ) => {

	const c = k % 5 - 2, r = Math.floor( k / 5 ) - 0.5, folds = 5, up = ( k + Math.floor( k / 5 ) ) % 2 === 0, line: Place[] = [];
	for ( let fold = 0; fold < folds; fold ++ ) {

		// ( to and fro, no two folds as long, and round at both ends )
		const side = fold % 2 ? - 1 : 1, long = 2.38 * FOLD + 60 * Math.sin( 2.3 * fold + 1.9 * k ), across = ( fold - ( folds - 1 ) / 2 ) * FOLD, points: Place[] = [ - 1, - 0.5, 0, 0.5, 1 ].map( ( t ) => [ side * t * ( long - FOLD / 2 ), across ] );
		if ( fold < folds - 1 ) points.push( ...[ 0.2, 0.4, 0.6, 0.8 ].map( ( t ): Place => [ side * ( long - FOLD / 2 + FOLD / 2 * Math.sin( Math.PI * t ) ), across + FOLD / 2 * ( 1 - Math.cos( Math.PI * t ) ) ] ) );
		line.push( ...points.map( ( [ u, v ] ): Place => {

			const x = c * folds * FOLD + ( up ? u : v ), z = r * folds * FOLD + ( up ? v : u );
			return [ BOWELS[ 0 ] + x + 170 * Math.sin( 0.0017 * z + 0.0004 * x + 0.8 ) + 36 * Math.sin( 0.0047 * z + 1.7 ), BOWELS[ 1 ] + z + 170 * Math.sin( 0.0015 * x + 0.4 ) + 34 * Math.sin( 0.0049 * x + 0.0011 * z ) ];

		} ) );

	}
	return line;

} );
/** The southernmost mountain in the west is the one whose head was struck off: he took his nipples for eyes and his navel for a mouth, and went on dancing with shield and axe. He looks out over the western sea, the shield on his left and the axe on his right. */
const HEADLESS: Place = SETTING[ 0 ], SHIELD: Place = outOf( HEADLESS, 180, 900, - 2250 ), AXE: Place = outOf( HEADLESS, 180, 900, 2350 );
/** The southernmost in the east is the hall of the giants, where they have their market: one of them squats on it with his arms spread out, and the market is between them. How far before the middle of the hall a place is and how far to his left. */
const HALL: Place = RISING[ 6 ], ofHim = ( far: number, side: number ): Place => outOf( HALL, 180, far, side );
/** Between the high island and the gate of the sunrise the great crab lies in the sea, its claws round a harbour: the way that it looks, and its legs, one side's. */
const CRAB: Place = [ 42000, - 14000 ], LOOKS = 205, onCrab = ( far: number, side: number ): Place => outOf( CRAB, LOOKS, far, side ), LEGS = [ [ 420, 1.16 ], [ 130, 1.3 ], [ - 170, 1.26 ], [ - 440, 1.05 ] ];
/** Under the mountains that nothing carries is the nest of those who are born out of eggs: nine of them, and one of these has been left. */
const EGGS: Place = [ 29000, 32300 ], CLUTCH = [ [ 0, 60, 320, 500 ], [ - 570, - 170, 262, 405 ], [ 530, - 270, 290, 400 ], [ - 130, - 650, 252, 380 ], [ 230, 700, 292, 455 ], [ - 470, 480, 242, 365 ], [ 790, 330, 224, 340 ], [ 420, - 840, 210, 310 ], [ - 890, 190, 210, 315 ] ];
/** the sticks it is made of: each lies along the rim, a little in or out of it, over those before */
const STICKS: Place[][] = Array.from( { length: 34 }, ( _, k ) => { const a = 360 * k / 34 + 7 * Math.sin( 5.1 * k ), far = 1360 + 130 * Math.sin( 2.7 * k ), half = 560 + 130 * Math.sin( 3.3 * k ), turn = 90 + 17 * Math.sin( 4.3 * k ), at = outOf( EGGS, a, far ); return [ outOf( at, a + turn, - half ), at, outOf( at, a + turn, half ) ]; } );
/** The mountain of fire has burst on its western side: from there the last of what ran out of it lies in three tongues down to the sea, and on its other flank it has opened along one line. */
const BURST = 196, TONGUES: Place[][] = [ [ 176, 0.5 ], [ 197, - 0.4 ], [ 219, 0.42 ] ].map( ( [ way, bend ] ) => Array.from( { length: 9 }, ( _, k ) => outOf( FIRE, BURST + ( way - BURST ) * Math.min( 1, 0.25 + k / 5 ), 1700 + 320 * k, 300 * bend * Math.sin( 0.95 * k ) ) ) ), VENTS = Array.from( { length: 7 }, ( _, k ) => ( { at: outOf( FIRE, 38, 1500 + 390 * k, 90 * Math.sin( 2.1 * k ) ), wide: 270 - 24 * Math.abs( k - 2 ) } ) ), YOUNG: Place = outOf( FIRE, BURST, 160 );
/** The high island of the immortals has the shape of a jar: four-square at the foot, narrow in the middle and wide at the top, where it is level and they have their gardens. How wide it is up there and at its waist, half of each, and how high. */
const JAR = { top: 1400, waist: 520, tall: 2600 };

/** The lord of the eastern ridges is the one that kings went up to give thanks to heaven: a stair of eighteen flights in the side that looks south, a gate at its head, and a level top with a round altar on it. Its own water goes round it, from the sea in the north to that in the east. How high its top is, and how far before the middle the stair begins and ends. */
const THANKS = { top: 2560, foot: 170, from: 2450, to: 560, flights: 18 }, ROUND_WATER: Place[] = ( [ [ - 74, 2700 ], [ - 52, 3020 ], [ - 26, 3230 ], [ 0, 3330 ], [ 24, 3560 ], [ 41, 4250 ], [ 50, 5000 ] ] as [ number, number ][] ).map( ( [ way, far ] ) => outOf( PEAK_OF_RISING, way, far ) );
/** Between the southern lake and the red river lies the serpent that ate an elephant and after three years gave its bones out again: the bones, which way they lie, and the serpent about them, from its tail to its neck. */
const BONES: Place = [ - 2500, 13300 ], LYING = 15, onBones = ( u: number, v = 0 ): Place => outOf( BONES, LYING, u - 330, v ), RIBS = Array.from( { length: 8 }, ( _, k ) => ( { u: - 540 + 172 * k, tall: 330 + 190 * Math.sin( Math.PI * ( k + 0.9 ) / 8.8 ) } ) );
const RAISED = LYING + 62, SERPENT: Place[] = Array.from( { length: 100 }, ( _, k ) => outOf( BONES, RAISED - 408 * ( 1 - k / 99 ), 2230 - 510 * k / 99 + 190 * Math.sin( 0.48 * k ) * Math.min( 1, ( 99 - k ) / 14 ) ) );
/** In the far south a gorge goes from sea to sea through a mountain of eight peaks, and in the foot of each is a hall, where the medicine of the gods was kept. How far to each side the water goes, and the way it takes; the third part of that is under the rock. */
const GORGE: Place[] = [ [ 15400, 45300 ], [ 15050, 43800 ], [ 15650, 42500 ], [ 14700, 41350 ], [ 15480, 40150 ], [ 14750, 38950 ], [ 15450, 37750 ], [ 15150, 36500 ], [ 15700, 34900 ] ], HALLS = ( [ [ 42350, 1, 1750 ], [ 42000, - 1, 2050 ], [ 41520, 1, 1500 ], [ 39930, - 1, 1850 ], [ 39600, 1, 2250 ], [ 39100, - 1, 1600 ], [ 38450, 1, 1900 ], [ 38050, - 1, 1450 ] ] as [ number, number, number ][] ).map( ( [ z, side, tall ] ) => {

	const n = GORGE.findIndex( ( [ , far ] ) => far <= z ), [ a, b ] = [ GORGE[ n - 1 ], GORGE[ n ] ], x = a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * ( z - a[ 1 ] ) / ( b[ 1 ] - a[ 1 ] );
	return { at: [ x + 600 * side, z ] as Place, door: [ x + 235 * side, z ] as Place, way: side > 0 ? 180 : 0, tall };

} );
/** In the southern sea the mountain of mushrooms: how far from the middle each stands, how wide its cap and how high it is, and how thick its stalk, half of it. */
const FUNGI: Place = [ 8200, 34250 ], CAPS = [ [ 0, 0, 560, 1080, 150 ], [ - 800, - 160, 410, 760, 112 ], [ 690, - 470, 440, 860, 120 ], [ 470, 700, 340, 600, 98 ], [ - 420, 700, 380, 670, 104 ], [ - 200, - 880, 300, 520, 88 ], [ 1060, 250, 250, 420, 78 ], [ - 1130, 520, 235, 380, 74 ], [ 330, - 1120, 215, 330, 70 ] ];
/** East of the green river the mountain by which one went up to heaven and came down: a ledge goes round it, five times and a half, from its foot to its top. */
const WINDING: Place = [ - 15600, 12700 ], STEM = { wide: 640, tall: 2500, blunt: 0.16, turns: 5.5 };
/** how wide a body still is at a height, as a share of its foot, by how blunt and how round it is */
const girth = ( up: number, blunt: number, bulge: number ): number => blunt + ( 1 - blunt ) * ( 1 - up ) ** ( 2 ** - bulge );
/** In the shallow sea before the green valley of the west stands the one who is like a sack, with six feet and four wings and no face at all, and knows how to sing and dance. */
const SACK: Place = [ - 28700, 38000 ], FRONT = 84, WINGS = [ 66, 116, 244, 294 ].map( ( a ) => a + FRONT );
/** Where the south-west ends, in the open sea, is the field so high that on it the songs of heaven were first sung: three times he had gone up there, and three tables stand there, each higher than the last. The field is level, with a round of seats sunk into it and nine stones in a half circle behind that, each tuned lower than the one before. */
const FIELD_OF_SONGS: Place = [ - 42500, 36500 ], SONGS = 2700, ASCENTS: { at: Place; wide: number; tall: number }[] = [ { at: outOf( FIELD_OF_SONGS, - 50, 5700 ), wide: 640, tall: 1000 }, { at: outOf( FIELD_OF_SONGS, - 21, 3950 ), wide: 900, tall: 1900 } ];
/** The third of the mountains that the sun goes down behind is the beast that has a head on either side: it goes down between them, over his back. How high the ground there is once the tableland has come up. */
const TWOFOLD: Place = SETTING[ 3 ], STANDS = 2330;
/** In the eastern sea the island of the peach tree that winds about itself for three thousand miles: what is left of its trunk, and its root, that goes round it from the shore to the middle. In the north-east it leaves the ground, twice, and under it go the ghosts, in and out; and two stand there who look at each of them. */
const PEACH: Place = [ 39000, 8700 ], GHOSTS = - 45, ROOT = Array.from( { length: 113 }, ( _, k ) => ( { a: GHOSTS + 7 * ( k + 2.6 ), t: k / 112 } ) ).map( ( { a, t } ) => ( { a, t, at: outOf( PEACH, a, 1980 - 1460 * t + 40 * Math.sin( 0.041 * a ) ) } ) );
const ROOTS = ROOT.reduce<{ line: Place[]; t: number }[]>( ( all, { a, t, at } ) => { const off = ( ( a - GHOSTS ) % 360 + 540 ) % 360 - 180; if ( Math.abs( off ) < 17 ) all.push( { line: [], t } ); else { if ( ! all.length ) all.push( { line: [], t } ); all[ all.length - 1 ].line.push( at ); } return all; }, [] ).filter( ( { line } ) => line.length > 1 );
/** and four boughs that it still has: which way each goes and how large it is; and how high the root is there, if it goes by under them */
const BOUGHS = [ [ 38, 1 ], [ 121, 0.86 ], [ 199, 1.07 ], [ 268, 0.93 ] ], rootAt = ( [ x, z ]: Place ): number => ROOT.reduce( ( high, { t, at } ) => Math.hypot( at[ 0 ] - x, at[ 1 ] - z ) < 270 ? Math.max( high, 40 + 125 + 260 * t ) : high, 0 );
const PASSES = [ [ 1960, 560, 860, 105 ], [ 1270, 440, 660, 95 ] ];

/** a way driven through rock along a line: halls so close that no pillar is left between them, so far to each side and so high */
const bore = ( a: Place, b: Place, y: number, half: number, tall: number, apart = 0.55 ): Act => { const n = Math.max( 1, Math.ceil( Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) / ( apart * half ) ) ); return { do: 'burrow', halls: Array.from( { length: n + 1 }, ( _, k ) => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * k / n, y, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * k / n, half, tall ] ) }; };
/** a place by how far it is along a line and how far beside that */
type On = ( u: number, v: number ) => Place;
/** what stands along a line cut clean across, so far to both sides of that: at one height, between two places on it. Small halls make the edges and a large one the middle */
const row = ( on: On, y: number, a: number, b: number, tall: number, beside: number ): Act[] => { const wide = b - a, e = Math.min( Math.max( 62, wide / 8.5 ), wide / 1.7 ), at = ( u: number, half: number, far: number ): Act => bore( on( u, - far ), on( u, far ), y, half, tall ); return wide < 2 * e ? [ at( ( a + b ) / 2, e, beside ) ] : [ at( a + 0.95 * e, e, beside ), at( b - 0.95 * e, e, beside ), ...( wide > 3.4 * e ? [ at( ( a + b ) / 2, wide / 2 - e, 0.65 * beside ) ] : [] ) ]; };
/** the heights to do that at one over the other, so close that no ledge is left between them, each with how high it is there: tall ones where there is room over them, and none that breaks through what it ends under */
const rows = ( from: number, to: number, least = 62, most = 300, apart = 0.36 ): [ number, number ][] => { const all: [ number, number ][] = []; for ( let y = from; y + 0.9 * least < to; ) { const tall = Math.min( most, Math.max( least, ( to - y ) / 1.8 ) ); all.push( [ y, tall ] ); y += apart * tall; } return all; };
/** the same at one place on the line, from a height up to another and no higher */
const stack = ( on: On, u: number, from: number, to: number, half: number, beside: number ): Act[] => { const n = Math.max( 1, Math.ceil( ( to - from ) / 62 ) ), tall = ( to - from ) / ( 1.35 + 0.75 * ( n - 1 ) ); return to - from < 24 ? [] : Array.from( { length: n }, ( _, k ) => bore( on( u, - beside ), on( u, beside ), from + 0.75 * tall * k, half, tall ) ); };
/** a square or an oblong, by half its sides, as an outline */
const oblong = ( at: Place, along: number, across: number, way = 0 ): Place[] => ( [ [ - along, - across ], [ along, - across ], [ along, across ], [ - along, across ] ] as Place[] ).map( ( [ u, v ] ) => outOf( at, way, u, v ) );
/** On the easternmost cape of the inner land stand the two rainbows, each with a head at either end, that drink of the sea on both sides: the great one, and the lesser behind it. How far beside the middle, half how far it is from foot to foot, and how high. */
const BOWS: Place = [ 28150, 1350 ], SPAN = 88, BOW = [ { off: 0, long: 2500, tall: 2050, wide: 300 }, { off: 1080, long: 1780, tall: 1400, wide: 225 } ], SPRUNG = 0.85, onBow = ( off: number, u: number, v = 0 ): Place => outOf( BOWS, SPAN, u, off + v );
/** South of the eastern river the mountain with five bends, out of which come nine waters that join and go north to the river: how far from the middle it goes by in a direction, over the share of its length. */
const BENT: Place = [ 11300, - 9100 ], BENDS = ( t: number ): { a: number; far: number } => ( { a: - 52 + 284 * t, far: 2080 + 330 * Math.cos( 10 * Math.PI * t ) } ), NINE_WATERS = Array.from( { length: 9 }, ( _, k ) => BENDS( ( k + 0.5 ) / 9 ) );
/** On the plain south of the great fen a table with the board of a game on it, thirteen lines each way with water in them, and the stones as they lay when the players rose: at which line each is, from the west and from the north. */
const BOARD: Place = [ 5200, 200 ], LINES = 13, FIELD_OF_IT = 200, TOP = 340, onBoard = ( i: number, j: number ): Place => [ BOARD[ 0 ] + FIELD_OF_IT * ( i - 7 ), BOARD[ 1 ] + FIELD_OF_IT * ( j - 7 ) ];
const PLAYED: [ number, number ][] = [ [ 4, 4 ], [ 10, 4 ], [ 4, 10 ], [ 10, 10 ], [ 3, 6 ], [ 6, 3 ], [ 9, 3 ], [ 11, 5 ], [ 11, 7 ], [ 10, 7 ], [ 9, 8 ], [ 8, 10 ], [ 8, 11 ], [ 9, 11 ], [ 6, 10 ], [ 3, 8 ], [ 4, 7 ], [ 5, 8 ], [ 5, 9 ], [ 7, 7 ], [ 3, 11 ], [ 11, 11 ], [ 7, 4 ] ];
/** what of a line no stone lies on, from where to where, metres from the middle of the board */
const FREE = ( line: number, down: boolean ): [ number, number ][] => { const at = PLAYED.filter( ( q ) => q[ down ? 0 : 1 ] === line ).map( ( q ) => FIELD_OF_IT * ( q[ down ? 1 : 0 ] - 7 ) ).sort( ( a, b ) => a - b ), ends = [ - FIELD_OF_IT * 6 - 122, ...at, FIELD_OF_IT * 6 + 122 ]; return ends.slice( 1 ).map( ( to, k ): [ number, number ] => [ ends[ k ] + 97, to - 97 ] ).filter( ( [ a, b ] ) => b - a > 40 ); };
/** North-west of the great mountain the well of the jade that the first emperor ate: it boils up at the top of a hill, and all that hill it has made itself. */
const JADE_WELL: Place = [ - 23250, - 14850 ];
/** Before the northern coast lies the tree that was a thousand miles long: it has fallen into the sea, its root to the east, and turned to stone, and is hollow from end to end. How far along it, from the root, and which way it bends. */
const TRUNK: Place = [ - 1700, - 25900 ], FELL = 192, LONG = 7400, onTrunk = ( u: number, v = 0 ): Place => outOf( TRUNK, FELL, u, v + 210 * Math.sin( u / 1500 ) ), stout = ( u: number ): number => 1 - 0.32 * u / LONG;
/** its roots stand up like the spokes of a wheel: at what angle over the sea each goes out, degrees, and how far; and what is air between them, that far beside the middle: from how high up to how high */
const SPOKES = [ [ 9, 1180 ], [ 34, 1330 ], [ 58, 1190 ], [ 82, 1400 ], [ 104, 1080 ], [ 127, 1360 ], [ 151, 1230 ], [ 172, 1020 ] ].map( ( [ up, far ] ) => ( { up, far } ) );
const rootsAir = ( v: number ): [ number, number ][] => {

	const all = SPOKES.map( ( { up, far } ) => ( { r: v / Math.cos( up * Math.PI / 180 ), up: up * Math.PI / 180, far } ) ).filter( ( { r, far } ) => r > 0 && r < far + 110 ).map( ( { r, up, far } ) => ( { r: Math.min( r, far ), up } ) ).map( ( { r, up } ) => ( { r, mid: 200 + r * Math.sin( up ) - 0.00016 * r * r * Math.abs( Math.cos( up ) ), half: ( 88 - 0.03 * r ) / Math.max( 0.13, Math.abs( Math.cos( up ) ) ) } ) ).sort( ( a, b ) => a.mid - b.mid );
	return all.map( ( { r, mid, half }, k ): [ number, number ] => { const from = Math.max( - 14, k ? all[ k - 1 ].mid + all[ k - 1 ].half : - 14, r > 470 ? - 14 : 200 + Math.sqrt( Math.max( 0, 470 * 470 - v * v ) ) ); return [ from, mid - half ]; } ).filter( ( [ a, b ] ) => b - a > 34 );

};
/** In the southern land lie the shackles that were taken off the lord of war when he was dead: one is whole, one has burst, and there is a chain between them. Which way they lie, and of each ring how far along that it stands and how large it is. */
const SHACKLES: Place = [ 10900, 41350 ], DRAGGED = 24, onChain = ( u: number, v = 0 ): Place => outOf( SHACKLES, DRAGGED, u, v ), HOOPS = [ { u: - 1420, out: 610, hole: 385, turn: 28 }, { u: 1420, out: 640, hole: 405, turn: - 22 }, { u: - 620, out: 235, hole: 120, turn: 8 }, { u: 40, out: 235, hole: 120, turn: - 6 }, { u: 690, out: 235, hole: 120, turn: 5 } ];
/** On the coast of the west, under the tableland, the bird of many colours that looks up to the sky and sings: which way it sits, and how far before its middle and beside it a place is. */
const SINGER: Place = [ - 43500, 10150 ], SITS = 197, onBird = ( u: number, v = 0 ): Place => outOf( SINGER, SITS, u, v );
/** its outline from the side: how far before the middle its throat is at a height, with the lower half of its beak, and how far its nape; and what is taken out over one place of it from a height to another */
const THROAT = [ [ 0, 1000 ], [ 250, 960 ], [ 490, 895 ], [ 650, 840 ], [ 760, 805 ], [ 980, 785 ], [ 1150, 735 ], [ 1320, 715 ], [ 1460, 745 ], [ 1560, 815 ], [ 1680, 905 ], [ 1820, 1000 ], [ 1960, 1090 ], [ 1995, 1100 ], [ 2010, 935 ], [ 2300, 1172 ] ], NAPE = [ [ 780, 330 ], [ 900, 410 ], [ 1080, 450 ], [ 1260, 440 ], [ 1400, 395 ], [ 1560, 385 ], [ 1640, 365 ], [ 1690, 300 ], [ 1745, 130 ], [ 1810, - 60 ], [ 1960, - 160 ] ];
const along = ( line: number[][], y: number ): number => { const k = Math.max( 1, line.findIndex( ( [ h ] ) => h > y ) ), [ a, b ] = [ line[ k - 1 ], line[ k ] ]; return a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * ( y - a[ 0 ] ) / ( b[ 0 ] - a[ 0 ] ); };
/** Beyond the north-eastern sea, in the sea, the hill in which the lord of the north lies: it, and in its shade the nine hills of his wives. */
const TOMB: Place = [ 33500, - 36300 ];
/** South of the southern lake the nine bells that know when there is frost: they hang in one frame, in a row, each smaller than the last. Which way that goes; the middle of each, half its width at the mouth, and how low that lies. */
const BELLS: Place = [ - 11600, 17500 ], HUNG = 14, onFrame = ( u: number, v = 0 ): Place => outOf( BELLS, HUNG, u, v ), FRAME = { foot: 196, beam: 1060, top: 1270, half: 1560 }, NINE_BELLS = Array.from( { length: 9 }, ( _, k ) => ( { u: - 1560 + 440 * ( k + 0.5 ) - 11 * k * k, wide: 0.375 * ( 440 - 22 * k ), low: FRAME.beam - 60 - 1.2 * ( 440 - 22 * k ) } ) );
/** half as wide as a bell is at a height, metres: nothing under its mouth, there widest, at its shoulder less, and over that no more than what it hangs by */
const bellAt = ( { wide, low }: { wide: number; low: number }, y: number ): number => y < low ? 0 : y > FRAME.beam - 80 ? 0.3 * wide : wide * ( 1 - 0.38 * ( ( y - low ) / ( FRAME.beam - 80 - low ) ) ** 1.7 );

/** what was made, not worn: its blocks are hardly to be told apart */
const BUILT = { wide: 0.5, hold: 0.28, differ: 0.07, cleft: 0.05 };
/** a body of one shape and no other: half as wide as it is at its foot, how high, how much longer, how much of that its top takes up and how round it is */
const hewn = ( at: Place, foot: number, [ wide, tall, long = 1, blunt = 0.2, bulge = 1 ]: number[], way = 0, more: Partial<Bodies> = {} ): Bodies => ( { rock: sound( 0.03, 2400, 5, 28 ), foot, wide: [ 0, wide ], tall: [ 0, tall ], blunt: [ blunt, blunt ], round: [ bulge, bulge ], long: [ long, long ], way, rough: 0.05, at, ...more } );
/** a slab with corners */
const SLAB = { square: 1, rough: 0.03, rock: sound( 0.02, 3000, 7, 34 ) };
/** what is under something that leans, cut away: along its underside, place by place and how high that is there, so far to both sides and down to a floor, or to one of that place's own. It goes in layers that all reach up to the underside, each so much deeper than the last: of a hall only the lower half is cleared from wall to wall, so none may be twice as deep as the one before */
const beneath = ( line: [ Place, number, number? ][], half: number, floor: number, deeps: readonly number[] = Array.from( { length: 9 }, ( _, k ) => 56 * 1.45 ** k ) ): Act[] => deeps.map( ( deep, k ) => line.filter( ( [ , y, low = floor ] ) => y - low > ( deeps[ k - 1 ] ?? deep / 1.45 ) ).map( ( [ [ x, z ], y, low = floor ] ): [ number, number, number, number, number ] => [ x, Math.max( low, y - deep ), z, half, Math.min( deep, y - low ) / 1.8 ] ) ).filter( ( halls ) => halls.length ).map( ( halls ) => ( { do: 'burrow', halls } ) );
/** a ball that nothing carries, cut from what stood there: what is under it, down to a floor, and its lower half round. Of two others that hang beside it along a line, how high their middles are: nothing may be cut out of those */
const ball = ( at: Place, y: number, r: number, floor: number, way: number, beside: ( number | undefined )[] ): Act[] => [
	...rows( floor, y - r - 20, 62, 300, 0.4 ).concat( [ 84, 72, 60, 48, 36, 24 ].map( ( d ): [ number, number ] => [ y - r - d, 30 ] ) ).flatMap( ( [ low, tall ] ) => [ [ 0, 0.9, 1, 0.7 ], ...beside.flatMap( ( n, k ) => ( n !== undefined && low + 1.7 * tall > n - r - 10 && low < n + r ? [ [ 0.6, 0.55, 0.95, 0.75 ], [ 1.12, 0.24, 0.7, 0.9 ] ] : [ [ 0.9, 0.9, 0.8, 0.7 ] ] ).map( ( [ u, ...of ] ) => [ k ? u : - u, ...of ] ) ) ].map( ( [ u, half, v, apart ] ) => bore( outOf( at, way, u * r, - v * r ), outOf( at, way, u * r, v * r ), low, half * r, tall, apart ) ) ),
	...Array.from( { length: Math.floor( r / 17 ) }, ( _, k ) => y - r - 9 + 17 * k ).flatMap( ( low, k ) => [ Math.sqrt( Math.max( 0, r * r - ( y - low - 15 ) ** 2 ) ) + 58, ...( k ? [] : [ r - 10 ] ) ].map( ( off ): Act => { const n = Math.ceil( 2 * Math.PI * off / 41 ); return { do: 'burrow', halls: Array.from( { length: n + 1 }, ( _, q ) => { const [ x, z ] = outOf( at, 360 * q / n, off ); return [ x, low, z, 46, 40 ]; } ) }; } ) ),
];
/** In the north-east of the inner land the abyss three hundred fathoms deep, in which the lord of the river lives: his two dragons have come in over the land, go round in it down to the water, and stand up out of that in the middle, side by side, with his seat between them. How far from the middle a coil of them is, how high it is there and which way from their foremost it lies, over the share of its length. */
const PIT: Place = [ 14300, - 18000 ], COILED = ( t: number ): { a: number; far: number; y: number } => ( { a: 560 * t, far: t < 0.42 ? 2350 - 1130 * t / 0.42 : 1220 - 430 * ( t - 0.42 ) / 0.58, y: t < 0.36 ? 300 + 190 * Math.sin( Math.PI * Math.min( 1, 0.12 + t / 0.72 ) ) : 490 - 560 * ( t - 0.36 ) / 0.64 } ), inPit = ( side: number, u: number, v = 0 ): Place => outOf( PIT, 90, u, side * 360 + v );
/** the horns of each, that go up and back from its brow: how far along its head, how far beside the middle, how thick and how high, in parts of 1.4 m; and between what heights there is air under it, metres */
const HORN = [ [ - 38, 58, 34, 850, 0, 0 ], [ - 100, 66, 32, 896, 650, 1095 ], [ - 165, 78, 28, 930, 400, 1165 ], [ - 230, 92, 22, 955, 60, 1225 ] ], horn = ( s: number, v: number, [ u, far, wide, tall ]: number[] ): Bodies => hewn( inPit( s, 1.4 * u, 1.4 * v * far ), - 330, [ 1.4 * wide, 330 + 1.4 * tall, 1.9, 0.7, 1.6 ], 90 );
/** In the sea beyond the south-eastern shore the water in which the mother of the ten suns bathed them: an island like a sun, and out of its water they go up, one after the other, over the sky and down again. How far along that way each is, and how high its middle. */
const SUNS: Place = [ 22500, 33500 ], SUN = 160, TEN_SUNS = Array.from( { length: 10 }, ( _, k ) => - 1780 + 3560 * k / 9 ).map( ( u ) => ( { at: outOf( SUNS, 6, u ), y: 40 + 1400 * ( 1 - ( u / 1780 ) ** 2 ) } ) );
/** On the field in the south the archer shot the one with teeth like chisels, who had a shield: it stands there, the arrow through it, and behind it is what is left of his jaw. Which way the arrow flew; how high it is over a place on its way. */
const DUEL: Place = [ - 5300, 40400 ], SHOT = 20, onShot = ( u: number, v = 0 ): Place => outOf( DUEL, SHOT, u - 450, v ), arrow = ( u: number ): number => 760 - 0.17 * u;
/** Before the north-eastern coast, in the sea, the terrace in three steps, with a hill to the north of it: half how wide each step is, and how high it lies. */
const TERRACE: Place = [ 22600, - 15000 ], STEPS = [ [ 1500, 110 ], [ 1120, 270 ], [ 740, 440 ] ];
/** In the south-west of the inner land the servant who helped to kill: for that he was bound to the tree on the mountain, his right foot in a fetter and his hands with his hair behind him. Which way he looks. */
const TIED: Place = [ - 21800, 8800 ], TO = 130, onTied = ( u: number, v = 0 ): Place => outOf( TIED, TO, u, v ), SEAT = 330;
/** On the southern side of the snows two mountains with a valley high between them, and in the middle of that two great hills, level at the top, where every fruit grows. */
const VALLEY: Place = [ - 12300, - 34700 ], LEVEL = 610, inValley = ( u: number, v = 0 ): Place => outOf( VALLEY, 8, u, v );
/** By the green river the country that is three hundred miles square, with a way out to each of the four sides and a mountain in the middle. Half how wide it is. */
const COUNTRY: Place = [ - 16850, 6500 ], WALLS = 1420, inCountry = ( u: number, v: number ): Place => [ COUNTRY[ 0 ] + u, COUNTRY[ 1 ] + v ];
/** Across a bay in the east the dam against the flood, of the earth that grows by itself: it swelled the higher the farther it went, and was broken in the middle. At its southern end the mountain where he who had stolen that earth was killed, and cut open. Where the dam is, over the share of its length. */
const DAM = ( t: number ): Place => outOf( [ 24700, 8200 ], - 68 + 140 * t, 3100 ), SPLIT: Place = [ 25250, 12050 ];
/** On the plain south of the great fen what is left of a prince: his hands, his thighs, his breast, his head and his teeth, each in another place. */
const PRINCE: Place = [ 10500, 4500 ], ofPrince = ( x: number, z: number ): Place => [ PRINCE[ 0 ] + x, PRINCE[ 1 ] + z ], HEAD = ofPrince( - 250, - 550 ), RAISED_HAND = ofPrince( 1350, - 1000 ), CLAWING = ofPrince( - 1300, 900 ), BREAST = ofPrince( - 1650, - 850 ), THIGHS: [ Place, number ][] = [ [ ofPrince( 300, 1250 ), 15 ], [ ofPrince( 1750, 500 ), 82 ] ];

/** The lords of the five quarters, as somebody wrote of them: that of the north is as if it walked, that of the east sat, that of the west stood, that of the middle lay down, and only that of the south is as if it flew. That of the east is among the lords of the ridges. This is the one in the west, hewn four-square; what stands on it is like a flower: which way each petal is, and how high. */
const CUT: Place = [ - 24300, - 11200 ], STANDING = 2030, PETALS = [ [ 2, 640 ], [ 74, 780 ], [ 146, 700 ], [ 218, 600 ], [ 290, 560 ] ];
/** That of the middle lies on its side by the great fen: its head, its neck and its shoulder, its waist, its hip, its thighs, its knees and its feet; where along it each is, how wide, how high and how much longer. West of it stand the nine that are round like barns for corn: where each is, how wide and how high. */
const AT_REST: Place = [ 4050, - 2350 ], onRest = ( u: number, v = 0 ): Place => outOf( AT_REST, 2, u, v ), RECLINED = [ [ - 2050, 0, 340, 720, 1.15 ], [ - 1610, 20, 310, 440, 1.4 ], [ - 1150, 0, 540, 1130, 1.25 ], [ - 460, 0, 460, 770, 1.5 ], [ 280, 0, 580, 1230, 1.25 ], [ 960, 0, 470, 930, 1.5 ], [ 1500, 50, 370, 760, 1.25 ], [ 1950, 0, 310, 470, 1.6 ], [ 2320, - 20, 230, 430, 1.1 ] ], BARNS: Place = [ 250, - 2650 ], NINE_BARNS = [ [ 0, 0, 235, 960 ], [ 430, - 60, 190, 720 ], [ 170, 420, 200, 800 ], [ - 300, 330, 180, 640 ], [ - 440, - 90, 200, 760 ], [ - 190, - 440, 175, 600 ], [ 260, - 430, 165, 540 ], [ 590, 350, 150, 460 ], [ - 690, 330, 145, 420 ] ];
/** That of the north goes along the coast: seven, one behind the other, now a little to the left and now to the right, each with a wall before it and a long back behind. Which way they go, where each is and how high. */
const WALKING: Place = [ 2650, - 20750 ], GOING = - 4, onWay = ( u: number, v = 0 ): Place => outOf( WALKING, GOING, u, v ), SEVEN = [ 950, 1350, 1750, 2250, 2000, 1500, 1000 ].map( ( tall, k ) => ( { u: - 1900 + 660 * k, v: k & 1 ? 120 : - 120, tall } ) );
/** what wind and water have been at for long */
const WORN: Partial<Bodies> = { rough: 0.34, rock: sound( 0.05, 900, 3, 26 ), parts: { wide: 0.45, hold: 0.42, differ: 0.24, cleft: 0.2 } };
/** That of the south has its wings up, and its head over the southern sea: of each wing, feather by feather, how high it is. */
const FLYING: Place = [ 10800, 22600 ], onWing = ( u: number, v = 0 ): Place => outOf( FLYING, 90, u, v ), FEATHERS = [ 1250, 1330, 1450, 1600, 1760, 1900, 2010, 2070, 2050, 1930, 1720, 1420 ].map( ( tall, k ) => ( { v: 400 + 205 * k, u: 170 - 26 * k - 2.2 * k * k, tall } ) );
/** On the northern bank of the great river the gate that it came out over: a fall like a horseshoe, the gorge below it between two towers, and two stones in the stream. Which way from the middle of the horseshoe the five waters come. */
const HORSESHOE: Place = [ 8300, - 16900 ], FIVE_WATERS = [ - 134, - 112, - 90, - 68, - 46 ];
/** Before the southern coast an island that is under way: it walked off from the hills that are all alike, and goes north-east. Which way; where on it and behind it a place is. */
const SAILING: Place = [ 13900, 26600 ], BOUND_FOR = - 54, onDeck = ( u: number, v = 0 ): Place => outOf( SAILING, BOUND_FOR, u, v ), beam = ( u: number ): number => u > 250 ? 540 * ( 1 - ( ( u - 250 ) / 1120 ) ** 1.7 ) : u < - 850 ? 540 * Math.sqrt( 1 - 0.82 * ( ( - 850 - u ) / 450 ) ** 2 ) : 540;
/** Cloth, feathers or hair that lies on something and falls over its edge: one fold of it along a line told by its places with their heights, each so wide. Over an edge it hangs straight down. */
const fold = ( on: ( u: number, v: number ) => Place, line: number[][], wide: number, apart = 46, deep = 110 ): Bodies[] => line.slice( 1 ).flatMap( ( [ u, v, y ], k ) => { const [ a, b, h ] = line[ k ], p = on( a, b ), q = on( u, v ), long = Math.hypot( u - a, v - b ), n = Math.max( 1, Math.round( Math.max( long, 0.5 * Math.abs( y - h ) ) / apart ) ), way = Math.round( Math.atan2( q[ 1 ] - p[ 1 ], q[ 0 ] - p[ 0 ] ) * 180e3 / Math.PI ) / 1e3; return Array.from( { length: n }, ( _, i ) => { const s = ( i + 0.5 ) / n; return hewn( [ p[ 0 ] + s * ( q[ 0 ] - p[ 0 ] ), p[ 1 ] + s * ( q[ 1 ] - p[ 1 ] ) ], h + s * ( y - h ) - deep, [ wide, deep, Math.max( 1, 0.5 * long / n / wide + 0.9 ), 0.3, 1.6 ], way, { rough: 0.03 } ); } ); } );
/** A wall that stays when what was before it is cleared away, without a ledge for each layer of hollows: one slot from its foot to its top, or two where it is high. */
const slot = ( on: ( u: number, v: number ) => Place, u: number, from: number, to: number, half: number, beside: number ): Act => bore( on( u, - beside ), on( u, beside ), from, half, ( to - from ) / 1.5 );
/** In the west three rocks, and on each one of the three blue birds that fetch food for the queen: how high the rock is, which way the bird looks, towards her, and how it holds its wings: up, out to both sides, or along its back. */
const PERCHES = ( [ [ - 1250, 420, 1500, - 66, 0 ], [ 80, - 1150, 1750, - 94, 1 ], [ 1250, 560, 1400, - 120, 2 ] ] as number[][] ).map( ( [ x, z, top, way, wings ] ) => ( { at: [ THREE[ 0 ] + x, THREE[ 1 ] + z ] as Place, top, way, wings } ) ), perch = ( top: number, y: number ): number => 400 * girth( Math.min( 1, Math.max( 0, ( y - 40 ) / ( top - 40 ) ) ), 0.62, 1.5 ) + 26;
/** In the desert the one whom the ten suns burnt to death kneels on her mountain in a wide robe, and hides her face behind her sleeve. Which way she looks, and how high the mountain is. */
const BURNT_ONE: Place = [ - 35700, 18100 ], ON_TOP = 760, onHer = ( u: number, v = 0 ): Place => outOf( BURNT_ONE, 62, u, v );
/** How high over the mountain's top her robe lies so far from her: on her hips, on the ground, and over the edge. */
const robe = ( far: number ): number => far < 420 ? 210 - 0.95 * ( far - 300 ) : far < 770 ? 96 - 0.2 * ( far - 420 ) : 26 - 3.4 * ( far - 770 );
/** South-east of her the field of great joy, where the nine dances were danced: in its middle a canopy of clouds in three tiers. How wide each is, and how high. */
const JOY: Place = [ - 31200, 22200 ], TIERS = [ [ 640, 790 ], [ 470, 1110 ], [ 310, 1390 ] ];

/** In the north the mountain that carries heaven, where he lived who ran after the sun and died of thirst: his two hands, held out to the west as one holds them to drink, and heaven lies in the water in them. Which way the fingers point; of each finger, from the little one in the middle, how far before the palm it stands and how high it is over that; where the palm is, and the water in it. And the prints of his feet on the way west, each pressed into a slab of rock and a lake now: which way it goes, which foot it is, and how high the slab is. */
const HANDS: Place = [ 19700, - 39700 ], HELD_OUT = 200, onHands = ( u: number, v = 0 ): Place => outOf( HANDS, HELD_OUT, u, v ), FINGERS = [ [ 430, 620 ], [ 500, 850 ], [ 510, 940 ], [ 430, 820 ] ], PALM = 1330, IN_HAND = 1210;
const PRINTS: [ Place, number, number ][] = [ [ [ 16650, - 41250 ], 212, 1 ], [ [ 14250, - 43150 ], 205, - 1 ], [ [ 11550, - 43750 ], 186, 1 ] ], TRODDEN = 135;
/** how high the back of his arm lies behind the wrist, and how wide the arm is there, half of it */
const armAt = ( back: number ): { y: number; wide: number } => ( { y: 1230 - 0.4 * ( back - 700 ), wide: 225 + 165 * Math.sin( Math.min( 1, ( back - 700 ) / 1900 ) * 2.1 ) } );
/** how high the back of his hands is over the ground: lowest in the middle of each, up to where the fingers begin, and under the wrist down to the ground */
const backAt = ( u: number, v: number ): number => 640 + 90 * ( ( Math.abs( v ) - 430 ) / 430 ) ** 2 + ( u > - 250 ? 360 * ( Math.min( 820, u + 250 ) / 820 ) ** 2 + 2.4 * Math.max( 0, u - 570 ) : - 0.62 * ( - 250 - u ) );
/** On the western coast of the inner land the round god has his palace, who minds the light that comes back when the sun goes down: a ring of jade stands there on its foot, and through it one sees it set. How high its middle is, how large it and the hole are, and how high its foot. */
const JADE_RING: Place = [ - 24640, 5560 ], ROUND_ONE = { mid: 985, out: 880, hole: 255, foot: 320 }, onRing = ( u: number, v = 0 ): Place => outOf( JADE_RING, 90, u, v );
/** South of that the mountain of very strange things: one that stands on its top; a crane on its one leg; and of a leopard under the ground the one horn and the five tails. */
const ODD: Place = [ - 24720, 9450 ], UPSIDE = { foot: 60, top: 1480, tip: 92, wide: 600 }, CRANE: Place = [ - 25950, 9250 ], LOOKS_OUT = 205, onCrane = ( u: number, v = 0 ): Place => outOf( CRANE, LOOKS_OUT, u, v ), ONE_HORN: Place = [ - 24330, 10560 ], RUMP: Place = [ - 25420, 10560 ];
/** how high over the ground the crane is from below: its belly, its breast, its neck and its beak */
const crop = ( u: number ): number => u > 440 ? 1350 : u > 400 ? 1310 : u > 330 ? 1080 + 2 * ( u - 330 ) : u > 180 ? 800 + 1.6 * ( u - 180 ) : 760 + 250 * Math.min( 1, Math.abs( Math.min( 0, u ) ) / 620 ) ** 2;
/** In the west, north of the one whom the ten suns burnt, the mountain by which the shamans went up and came down: it has ten steps, one for each of them, and two snakes lie over it, by one of which they went up and by the other down. Which way the snakes go; of each step how far out it is and how high. */
const TEN_STEPS: Place = [ - 39700, 16000 ], CROSSED = 8, TIERED = Array.from( { length: 10 }, ( _, k ) => ( { far: 1130 - 98 * k, top: 290 + 168 * ( k + 1 ) } ) );
/** In the desert of the west the mountain that always sounds like bells and chimes, and under it are heaps of snakes: an arch of rock, and the one great chime stone hangs in it. How wide and how high the arch is, outside and inside, over the ground there; each heap, how far along and beside the arch it is and how wide. */
const CHIME: Place = [ - 31900, 29520 ], ON_SAND = 300, ARCH = { out: 1090, high: 1520, half: 840, room: 1230 }, onArch = ( u: number, v = 0 ): Place => outOf( CHIME, - 12, u, v ), HEAPS = [ [ - 400, 330, 330 ], [ 330, 250, 400 ], [ 30, - 370, 360 ], [ - 560, - 300, 250 ], [ 620, - 330, 270 ], [ - 30, 760, 290 ] ];
/** the chime from the side: two arms that go down from where it hangs, a short and wide one and a long and narrow one; from how high up to how high it is at a place, over the ground */
const chimeAt = ( u: number ): [ number, number ] | null => { const [ long, wide ] = u < 0 ? [ 500, 300 ] : [ 620, 225 ], far = Math.abs( u ), end = 0.924 * long, in_ = end - 0.383 * wide, top = 1045 - 0.414 * far; return far > end ? null : [ far > in_ ? top - 1.082 * wide * ( end - far ) / ( end - in_ ) - 20 : top - 1.082 * wide + 26 * Math.cos( Math.min( 1, far / 160 ) * Math.PI / 2 ), top ]; };
/** what a beast of stone is made of, as it sits: how far before its middle and beside it each part is, from how high, how wide and how tall it is, and the rest of its shape */
const SITTING: Record<'bear' | 'tiger' | 'ape' | 'crow', number[][]> = {
	bear: [ [ 0, 0, - 30, 125, 270, 1.05, 0.25, 1.6 ], [ 40, 0, 225, 92, 135, 1.05, 0.45, 1.85 ], [ 135, 0, 235, 44, 62, 1.3, 0.5, 1.8 ], [ 10, 68, 320, 34, 84, 1, 0.5, 1.9 ], [ 10, - 68, 320, 34, 84, 1, 0.5, 1.9 ], [ 120, 78, - 30, 42, 110, 1.9, 0.5, 1.85 ], [ 120, - 78, - 30, 42, 110, 1.9, 0.5, 1.85 ] ],
	tiger: [ [ - 110, 0, - 30, 105, 165, 2.1, 0.55, 1.85 ], [ 60, 0, - 30, 92, 250, 1, 0.4, 1.7 ], [ 98, 0, 205, 88, 140, 1, 0.5, 1.9 ], [ 190, 0, 212, 46, 70, 1.1, 0.5, 1.8 ], [ 70, 66, 300, 32, 92, 1, 0.35, 1.7 ], [ 70, - 66, 300, 32, 92, 1, 0.35, 1.7 ], [ 215, 62, - 30, 36, 95, 2.8, 0.6, 1.85 ], [ 215, - 62, - 30, 36, 95, 2.8, 0.6, 1.85 ], [ - 345, 0, - 30, 28, 240, 1.3, 0.5, 1.7 ] ],
	ape: [ [ 0, 0, - 30, 88, 255, 1.05, 0.3, 1.7 ], [ 30, 0, 210, 78, 130, 1, 0.55, 1.9 ], [ 105, 0, 212, 38, 60, 1, 0.5, 1.85 ], [ 70, 84, - 30, 34, 185, 1.6, 0.6, 1.85 ], [ 70, - 84, - 30, 34, 185, 1.6, 0.6, 1.85 ], [ - 150, 0, - 30, 33, 440, 1.3, 0.7, 1.85 ], [ - 112, 34, 360, 20, 96, 2.2, 0.5, 1.5, 24 ], [ - 112, - 34, 360, 20, 96, 2.2, 0.5, 1.5, - 24 ] ],
	crow: [ [ 0, 0, - 30, 56, 120, 1.2, 0.7, 1.8 ], [ - 10, 0, 70, 84, 140, 1.7, 0.2, 1.7 ], [ 62, 0, 120, 48, 176, 1.1, 0.35, 1.8 ], [ 128, 0, 214, 20, 46, 2.4, 0.2, 1.2 ], [ - 170, 0, 90, 44, 80, 2.2, 0.5, 1.5 ], [ - 30, 74, 90, 30, 126, 3, 0.2, 1.4, 8 ], [ - 30, - 74, 90, 30, 126, 3, 0.2, 1.4, - 8 ] ],
};
/** the air under the chin of each: from where to where before it, how far beside its middle, how high its jaw is and how high its paws. */
const CHIN: Partial<Record<keyof typeof SITTING, number[]>> = { bear: [ 142, 215, 44, 232, 84 ], tiger: [ 165, 262, 52, 208, 72 ], ape: [ 104, 158, 36, 208, 66 ] };
/** In the south the mountain with one lord buried on its sunny side and another in its shade: the one under a square mound with three steps, the other under a round one. Which way the sun is; the beasts that sit on both sides of the way to the first, and on the towers of its gate: how far along it and beside it, which way each looks, towards the sun or across, how high its seat is and how large it is. */
const TWO_LORDS: Place = [ - 12750, 37950 ], onWayTo = ( u: number, v = 0 ): Place => outOf( TWO_LORDS, 90, u, v ), BEASTS: { kind: keyof typeof SITTING; on: number; beside: number; across: boolean; seat: number; size: number }[] = [ { kind: 'bear', on: 1310, beside: 480, across: true, seat: 45, size: 1.6 }, { kind: 'tiger', on: 1920, beside: 430, across: false, seat: 45, size: 1.35 }, { kind: 'ape', on: 2400, beside: 440, across: true, seat: 45, size: 1.5 }, { kind: 'crow', on: 2770, beside: 290, across: false, seat: 430, size: 1.15 } ];
/** the line of a snake that lies over the ten steps: how high they are at a distance, and the snake to both sides of its way; on the plain its head lies flat */
const SNAKE = Array.from( { length: 47 }, ( _, k ) => k / 46 ).map( ( t ) => { const u = 60 + 1900 * t, up = u < 1150 ? Math.min( 2000, 510 + 1.714 * ( 1130 - u ) ) : 330; return [ u, ( 60 + 200 * Math.min( 1, 2 * t ) ) * Math.sin( 15.5 * t ), Math.max( 440, up + 70 ) ]; } );

/** what is told of as the springs of rivers: on the foxes' hill, in the hollow mountain, three that run into the southern lake, one at the foot of each of six mountains, and the black one that comes out of the black mountain */
const STREAMS: { at: Place; gives: number }[] = ( [ [ PEAK_OF_RISING, 1500, 700, 80 ], [ HIDDEN, 200, - 2000, 60 ], [ ALTAR, 0, 1900, 70 ], [ THORNS, 1500, 1100, 90 ], [ SHORE, - 1200, 200, 80 ], [ [ - 3000, - 19400 ], 900, 700, 80 ], [ DARKEST, - 1900, 1300, 160 ], [ FOXES, 100, 500, 90 ], [ NEST, 0, - 100, 110 ], [ LAKE, - 4600, 2600, 160 ], [ LAKE, 1500, 5600, 220 ], [ LAKE, 4900, - 1900, 130 ], [ SQUARE, 750, 900, 90 ], [ JADE_WELL, 0, 0, 420 ], [ BELLS, 300, 1150, 12 ], [ TOMB, - 1480, 0, 6 ], ...[ [ 2, 2 ], [ 12, 2 ], [ 2, 12 ], [ 12, 12 ], [ 7, 9 ], [ 5, 5 ] ].map( ( [ i, j ] ): [ Place, number, number, number ] => [ onBoard( i, j ), 0, 100, 14 ] ), ...NINE_WATERS.map( ( { a, far } ): [ Place, number, number, number ] => [ outOf( BENT, a, far - 60 ), 0, 0, 75 ] ), [ VALLEY, 0, 0, 70 ], ...[ 45, 135, 225, 315 ].flatMap( ( a ) => [ 1120, 1590 ].map( ( far ): [ Place, number, number, number ] => [ outOf( COUNTRY, a, far ), 0, 0, 10 ] ) ), [ CUT, 0, 0, 90 ], [ WALKING, 950, 1050, 60 ], ...FIVE_WATERS.map( ( a ): [ Place, number, number, number ] => [ outOf( HORSESHOE, a, 1020 ), 0, 0, 170 ] ), [ HANDS, 0, 0, 130 ], ...PRINTS.map( ( [ at ] ): [ Place, number, number, number ] => [ at, 0, 0, 12 ] ) ] as [ Place, number, number, number ][] ).map( ( [ [ x, z ], dx, dz, km2 ] ) => ( { at: [ x + dx, z + dz ], gives: km2 * 1e6 } ) );
/** in the west of the inner land a mountain cut four-square, as if with a knife; in the snow the great bell of a mountain, whose eyes are day and night; and in the eastern sea an island that its own mountains go round */
const BELL: Place = about( [ 271.5, 42 ] )[ 0 ], FAIR: Place = [ 36400, - 6600 ];

/** Round the foot of the bell lies the one whose eyes are day and night, half about it, in the snow: a spine of rock, joint after joint, thin behind, thick in front, and there its head. How far along it is, from 0 to 1, for each joint. */
const LONG_ONE = Array.from( { length: 40 }, ( _, k ) => k / 39 ), LAIR = ( t: number ): Place => { const a = ( 352 - 178 * t ) * Math.PI / 180, r = 4600 + 560 * Math.sin( 34 * t ); return [ BELL[ 0 ] + r * Math.cos( a ), BELL[ 1 ] + r * Math.sin( a ) ]; };
/** Where the broken mountain stands open two beasts keep watch, one on each side, looking at each other: how far round it is to the back and to the head of each. */
const WATCHERS = [ [ 80, 71 ], [ 10, 19 ] ];

/** what has a shape of its own that nothing else is to break: the great mountain with its walls and terraces, the hollow one, the one cut four-square, the gate of the sun and that of the river, the pool, the snakes, the nine peaks, the warm bay, the long one and the two that keep watch */
const SHAPED: Sketch = { any: [ ...( [ [ MOUNTAIN, 1.5 * TABLE ], [ NEST, 1500 ], [ CUT, 2600 ], [ POOL, 1900 ], [ SQUARE, 2700 ], [ ALIKE, 2900 ], [ WARM, 2600 ], [ GATE, 1700 ], [ GARDEN, 1900 ], [ DEEP, 3200 ], [ DRINKER, 1700 ], [ ALTAR, 2300 ], [ HIDDEN, 1500 ], [ SETTING[ 4 ], 1500 ], [ DRAGON[ 1 ], 1900 ], [ FACED, 2600 ], [ DOOR, 2200 ], [ ZITHER, 1900 ], [ DAWN, 1750 ], [ FIELD, 1900 ], [ FOXES, 2600 ], [ HILLS, 2300 ], [ BATH, 1700 ], [ BOWELS, 3200 ], [ HEADLESS, 3200 ], [ HALL, 2600 ], [ CRAB, 2300 ], [ EGGS, 2100 ], [ ISLAND, 2100 ], [ FIRE, 2200 ], [ PEAK_OF_RISING, 2900 ], [ BONES, 2700 ], [ [ 15100, 40100 ], 2900 ], [ FUNGI, 1600 ], [ WINDING, 1100 ], [ SACK, 1800 ], [ FIELD_OF_SONGS, 2600 ], ...ASCENTS.map( ( { at, wide } ): [ Place, number ] => [ at, 1.3 * wide ] ), [ TWOFOLD, 3300 ], [ PEACH, 2600 ], [ onBow( 540, 0 ), 2600 ], [ onBow( 540, - 2900 ), 1300 ], [ onBow( 540, 2900 ), 1300 ], [ BENT, 3000 ], [ BOARD, 2100 ], [ JADE_WELL, 2300 ], [ SHACKLES, 2500 ], [ SINGER, 2900 ], [ TOMB, 2500 ], [ BELLS, 2700 ], [ PIT, 2600 ], [ SUNS, 3600 ], [ DUEL, 2300 ], [ TERRACE, 2200 ], [ TIED, 2100 ], [ VALLEY, 2700 ], [ COUNTRY, 2300 ], [ SPLIT, 900 ], ...[ 0, 0.14, 0.28, 0.42, 0.58, 0.72, 0.86, 1 ].map( ( t ): [ Place, number ] => [ DAM( t ), 700 ] ), [ PRINCE, 2700 ], [ onRest( - 1300 ), 1300 ], [ AT_REST, 1300 ], [ onRest( 1300 ), 1300 ], [ BARNS, 1300 ], [ onWay( - 1300 ), 1300 ], [ WALKING, 1300 ], [ onWay( 1300 ), 1300 ], [ FLYING, 3100 ], [ HORSESHOE, 2400 ], [ SAILING, 2000 ], [ THREE, 2300 ], [ BURNT_ONE, 2500 ], [ JOY, 2000 ], [ HANDS, 1500 ], [ onHands( - 1300 ), 1000 ], [ onHands( - 2500 ), 1000 ], [ JADE_RING, 1250 ], [ ODD, 950 ], [ CRANE, 750 ], [ ONE_HORN, 500 ], [ RUMP, 800 ], [ TEN_STEPS, 2350 ], [ CHIME, 1400 ], [ onWayTo( 0 ), 1100 ], [ onWayTo( - 700 ), 800 ], [ onWayTo( 1500 ), 950 ], [ onWayTo( 2350 ), 900 ], ...[ 0, 1900, 3800, 5400, 6700 ].map( ( u ): [ Place, number ] => [ onTrunk( u ), 1150 + 0.1 * ( 6700 - u ) ] ), ...WATCHERS.map( ( [ , head ] ) => [ [ BROKEN[ 0 ] + 6100 * Math.cos( head * Math.PI / 180 ), BROKEN[ 1 ] + 6100 * Math.sin( head * Math.PI / 180 ) ], 900 ] ) ] as [ Place, number ][] ).map( ( [ at, wide ] ) => ( { area: round( at, wide ), edge: 10 } ) ), { line: LONG_ONE.map( LAIR ), width: 900 }, { line: [ onHim( - 3000 ), onHim( 2800 ) ], width: 900 }, { line: [ [ - 52500, 0 ], [ - 28500, 0 ] ], width: 2400 } ] };

/** a step of that altar: how far it goes to each side and how high it is */
const ALTAR_OF = ( wide: number, tall: number ): Partial<Bodies> => ( { rock: sound( 0.03, 1200, 3.4, 26 ), foot: 60, wide: [ 0, wide ], tall: [ 0, tall ], blunt: [ 0.9, 0.9 ], round: [ 1.9, 1.9 ], long: [ 1, 1 ], square: 1, way: 14, rough: 0.09, parts: { wide: 0.25, hold: 0.3, differ: 0.08, cleft: 0.1 } } );
/** upright slabs as high as a tower, smaller ones on their faces, and blocks as large as a house */
const JOINTS: Joints = { slabs: [ { wide: 92, tall: 330, deep: 20 }, { wide: 31, tall: 95, deep: 7 }, { wide: 10, tall: 26, deep: 2.4 } ], along: 0.5 };

/** the ground sinks or rises: a hand's work over a whole era */
const rise = ( metres: number, uneven: number, where: Sketch, off?: Sketch ): Act => ( { do: 'uplift', metres, uneven, where, ...( off ? { off } : {} ) } );

/**
 * A realm of nearly ten thousand square kilometres for those who fly. Within the seas a green plain with great rivers, wooded ridges
 * and crags, and over it the mountain that is seen from everywhere. Beyond them the ice, the broken mountain, the black
 * land, a tableland that ends in a wall two kilometres high, a desert, a forest of peaks that walks out into the sea, and
 * mountains that nothing carries.
 */
export const realm: Recipe = {
	seed: 11, size: 98304, start: - 170, lands: LANDS,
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
			{ rock: sound( 0.04, 1500, 3.4, 34 ), foot: 20, wide: [ 0, TABLE ], tall: [ 0, 1500 ], blunt: [ 0.86, 0.86 ], round: [ 1.9, 1.9 ], long: [ 1, 1 ], square: 0.92, way: 0, rough: 0.09, parts: { wide: 0.2, hold: 0.3, differ: 0.16, cleft: 0.12 }, at: MOUNTAIN },
			{ rock: sound( 0.05, 1200, 3, 34 ), foot: 20, wide: [ 0, 3300 ], tall: [ 0, 3900 ], blunt: [ 0.25, 0.25 ], round: [ 0.6, 0.6 ], long: [ 1.3, 1.3 ], rough: 0.55, parts: TOWERS, at: [ MOUNTAIN[ 0 ] - 1500, MOUNTAIN[ 1 ] - 700 ] },
			{ rock: sound( 0.05, 1200, 3, 34 ), foot: 20, wide: [ 0, 2700 ], tall: [ 0, 9200 ], blunt: [ 0.05, 0.05 ], round: [ 0.3, 0.3 ], long: [ 1.35, 1.35 ], rough: 0.5, parts: TOWERS, at: [ MOUNTAIN[ 0 ] - 1700, MOUNTAIN[ 1 ] - 1200 ] },
			// and those that stand on its foot, and a few beyond the water
			{ rock: sound( 0.05, 1000, 3, 30 ), foot: 20, wide: [ 300, 1200 ], tall: [ 900, 4600 ], blunt: [ 0.05, 0.35 ], round: [ 0.2, 1.2 ], long: [ 1, 1.7 ], rough: 0.45, parts: TOWERS, apart: 2300, share: 0.8, where: { area: round( MOUNTAIN, 8000 ), edge: 2500 }, off: { any: [ { line: MOAT, width: 2200 }, { area: STEP, edge: 400 }, { area: round( MOUNTAIN, 1.5 * TABLE, 0, - 135, 225, 4 ), edge: 10 }, { area: round( [ MOUNTAIN[ 0 ] + TABLE, MOUNTAIN[ 1 ] ], 1.35 * TABLE, 0, - 135, 225, 4 ), edge: 10 } ] } },
			{ rock: sound( 0.05, 1000, 3, 30 ), foot: 20, wide: [ 300, 1500 ], tall: [ 600, 3300 ], blunt: [ 0.05, 0.35 ], round: [ 0.2, 1.2 ], long: [ 1, 1.9 ], rough: 0.45, parts: TOWERS, apart: 4200, share: 0.75, where: { line: round( MOUNTAIN, 14500 ), width: 4500 }, off: { any: [ { line: MOAT, width: 2600 }, ...WATERS.map( ( [ line ] ) => ( { line, width: 1300 } ) ) ] } },
			// horns on the snow range
			{ rock: sound( 0.12, 700, 2.1, 30 ), foot: 700, wide: [ 600, 2600 ], tall: [ 900, 6400 ], blunt: [ 0, 0.1 ], round: [ - 0.5, 0.4 ], long: [ 1, 2.2 ], rough: 0.6, parts: { wide: 0.55, hold: 0.4, differ: 0.4, cleft: 0.2 }, apart: 2900, share: 1.1, where: { line: SNOWS, width: 5000, rough: 1500 }, off: BRINK },
			// a ring of them that does not close
			{ rock: sound( 0.05, 1200, 3, 32 ), foot: 0, wide: [ 900, 2900 ], tall: [ 2200, 6400 ], blunt: [ 0.02, 0.2 ], round: [ 0, 0.8 ], long: [ 1, 1.7 ], rough: 0.5, parts: TOWERS, apart: 2300, share: 1.5, where: { line: RING, width: 2600 }, off: LANES },
			// piled crags
			{ rock: sound( 0.12, 500, 2.2, 24 ), foot: 40, wide: [ 250, 1700 ], tall: [ 320, 3000 ], blunt: [ 0, 0.06 ], round: [ - 0.4, 0.3 ], long: [ 1, 2.4 ], rough: 0.55, parts: { wide: 0.6, hold: 0.4, differ: 0.45, cleft: 0.2 }, apart: 1500, share: 1.1, where: { area: CRAGS, edge: 2500, rough: 2000 }, off: { any: [ { line: EASTERN, width: 1300 }, { area: round( PIT, 2700 ), edge: 200 }, LANES ] } },
			// a forest of peaks, and where it has walked into the sea
			{ rock: sound( 0.05, 900, 3.4, 18 ), foot: 10, wide: [ 140, 950 ], tall: [ 220, 2100 ], blunt: [ 0.08, 0.4 ], round: [ 0.2, 1.4 ], long: [ 1, 2 ], rough: 0.4, parts: WHOLE, apart: 1350, share: 0.95, where: { area: PEAKS, edge: 2000, rough: 1800 }, off: { any: [ { area: round( ALIKE, 3000 ), edge: 200 }, { area: oval( SHACKLES, 2500, 1300, DRAGGED ), edge: 200 }, { area: round( DUEL, 2100 ), edge: 200 }, LANES ] } },
			{ rock: sound( 0.05, 900, 3.4, 18 ), foot: - 50, wide: [ 120, 760 ], tall: [ 220, 1500 ], blunt: [ 0.08, 0.45 ], round: [ 0.2, 1.6 ], long: [ 1, 2.2 ], rough: 0.4, parts: WHOLE, apart: 1600, share: 0.75, where: { area: DROWNED, edge: 3000, rough: 1800 }, off: { any: [ { area: round( ALIKE, 3000 ), edge: 200 }, LANES ] } },
			// what is left of a tableland in the desert
			{ rock: { of: 'bedded', wear: 0.03, stands: 3000, rests: 5.5, clears: 0.6, beds: { thick: 34, differ: 0.4, tilt: [ 0.012, - 0.008 ] } }, foot: 20, wide: [ 300, 1500 ], tall: [ 280, 1050 ], blunt: [ 0.45, 0.78 ], round: [ 0.3, 1.1 ], long: [ 1, 2.6 ], rough: 0.5, parts: { wide: 0.45, hold: 0.4, differ: 0.1, cleft: 0.12 }, apart: 2800, share: 0.85, where: { area: TABLES, edge: 1500, rough: 1600 }, off: { any: [ { area: round( BURNT_ONE, 2500 ), edge: 200 }, { area: round( JOY, 2000 ), edge: 200 }, LANES ] } },
			// a mountain that fire came out of
			{ rock: { of: 'bedded', wear: 0.05, stands: 260, rests: 1.5, clears: 0.3, beds: { thick: 9, differ: 0.7, tilt: [ 0, 0 ] } }, foot: 0, wide: [ 0, 3500 ], tall: [ 0, 4400 ], blunt: [ 0, 0 ], round: [ - 0.8, - 0.8 ], long: [ 1.1, 1.1 ], mouth: 0.24, rough: 0.35, parts: { wide: 0.4, hold: 0.12, differ: 0.3, cleft: 0.2 }, at: FIRE },
			// the black mountain, and thorns of black rock at its feet
			{ rock: sound( 0.05, 1200, 3.2, 26 ), foot: 0, wide: [ 0, 3000 ], tall: [ 0, 5200 ], blunt: [ 0.02, 0.02 ], round: [ - 0.4, - 0.4 ], long: [ 1.6, 1.6 ], rough: 0.65, parts: { wide: 0.34, hold: 0.62, differ: 0.6, cleft: 0.45 }, at: DARKEST },
			{ rock: sound( 0.06, 900, 3.6, 14 ), foot: - 20, wide: [ 70, 620 ], tall: [ 190, 1900 ], blunt: [ 0, 0.04 ], round: [ - 0.7, 0.1 ], long: [ 1, 3.4 ], rough: 0.7, parts: { wide: 0.4, hold: 0.45, differ: 0.6, cleft: 0.45 }, apart: 900, share: 0.95, where: { area: BLACK, edge: 2500, rough: 1600 }, off: LANES },
			// where the sun rises, and where it sets
			...[ ...RISING, ...SETTING ].map( ( at, k ): Bodies => ( { ...{ rock: sound( 0.05, 1200, 3, 30 ), foot: - 40, wide: [ 0, [ 1900, 1300, 1600, 2300, 1400, 1700, 1500 ][ k % 7 ] ], tall: [ 0, [ 4300, 5200, 3600, 6200, 4700, 3700, 5000 ][ k % 7 ] ], blunt: [ 0.03, 0.3 ], round: [ 0, 1.1 ], long: [ 1, 1.7 ], rough: 0.5, parts: TOWERS, at },
				// ( the southernmost in the west is one without a head, that in the east a hall; the northernmost in the west is square, and a green tree stands on it )
				...( k === 7 ? { rock: sound( 0.04, 1600, 3.4, 32 ), foot: 0, wide: [ 0, 900 ], tall: [ 0, 2150 ], blunt: [ 0.42, 0.42 ], round: [ 1.25, 1.25 ], long: [ 1.62, 1.62 ], square: 0.4, way: 90, rough: 0.13, parts: { wide: 0.5, hold: 0.28, differ: 0.08, cleft: 0.05 } } : k === 6 ? { rock: sound( 0.04, 1600, 3.4, 30 ), foot: - 60, wide: [ 0, 2150 ], tall: [ 0, 480 ], blunt: [ 0.93, 0.93 ], round: [ 1.9, 1.9 ], long: [ 1.06, 1.06 ], way: 90, rough: 0.12, parts: { wide: 0.2, hold: 0.1, differ: 0.02, cleft: 0.02 } } : k === 8 ? { wide: [ 0, 900 ], tall: [ 0, 2300 ], blunt: [ 0.1, 0.1 ], long: [ 1, 1 ] } : k === 10 ? { rock: sound( 0.04, 1800, 3.6, 30 ), foot: STANDS - 30, wide: [ 0, 445 ], tall: [ 0, 1590 ], blunt: [ 0.3, 0.3 ], round: [ 1.3, 1.3 ], long: [ 2.7, 2.7 ], way: 90, rough: 0.1, parts: BUILT } : k === 13 ? { rock: sound( 0.04, 2400, 3.6, 30 ), tall: [ 0, 1900 ], blunt: [ 0.86, 0.86 ], round: [ 1.9, 1.9 ], long: [ 1, 1 ], square: 1, rough: 0.07, parts: { wide: 0.25, hold: 0.3, differ: 0.1, cleft: 0.1 } } : {} ) } ) ),
			// the high island in the eastern sea, and the stacks there and under the winged people
			{ rock: sound( 0.04, 2400, 3.6, 34 ), foot: 0, wide: [ 0, JAR.top ], tall: [ 0, JAR.tall ], blunt: [ 0.95, 0.95 ], round: [ 1.9, 1.9 ], long: [ 1.05, 1.05 ], square: 0.4, way: 20, rough: 0.2, parts: { wide: 0.25, hold: 0.25, differ: 0.035, cleft: 0.04 }, at: ISLAND },
			...[ EASTERN_SEA, WINGED ].map( ( area, k ): Bodies => ( { rock: sound( 0.06, 700, 3.4, 18 ), foot: - 60, wide: [ 60, 560 ], tall: [ 110, 1150 ], blunt: [ 0.1, 0.5 ], round: [ 0.4, 1.7 ], long: [ 1, 2.4 ], rough: 0.4, parts: WHOLE, apart: 2600, share: 0.4, where: { area, edge: 3000, rough: 1200 }, off: { any: [ { area: round( HOLE, 6200 ), edge: 400 }, ...( [ [ EGGS, 1900 ], [ CRAB, 2500 ], [ ISLAND, 2500 ], ...( k ? [ [ SUNS, 3700 ] ] : [ [ PEACH, 2700 ], [ TERRACE, 2400 ] ] ) ] as [ Place, number ][] ).map( ( [ at, far ] ) => ( { area: round( at, far ), edge: 200 } ) ), LANES ] } } ) ),
			// blades of rock in the sea and at its edge, thin enough for the waves to go through
			...( [ [ DROWNED, [ FUNGI ] ], [ EASTERN_SEA, [ PEACH ] ], [ BLACK, [] ] ] as [ Place[], Place[] ][] ).map( ( [ area, but ] ): Bodies => ( { rock: sound( 0.05, 1000, 3.6, 18 ), foot: - 50, wide: [ 45, 130 ], tall: [ 190, 520 ], blunt: [ 0.35, 0.6 ], round: [ 0.8, 1.8 ], long: [ 2.4, 4.6 ], rough: 0.3, parts: { wide: 0.7, hold: 0.35, differ: 0.25, cleft: 0.1 }, apart: 3000, share: 0.6, where: { area, edge: 2500, rough: 1200 }, off: but.length ? { any: [ ...but.map( ( at ) => ( { area: round( at, 2700 ), edge: 200 } ) ), LANES ] } : LANES } ) ),
			// here and there one alone
			{ rock: sound( 0.05, 900, 3.2, 22 ), foot: - 40, wide: [ 200, 1100 ], tall: [ 350, 2700 ], blunt: [ 0.05, 0.4 ], round: [ 0.2, 1.4 ], long: [ 1, 1.9 ], rough: 0.42, parts: WHOLE, apart: 8600, share: 0.5, where: { area: [ [ - 47500, - 47500 ], [ 47500, - 47500 ], [ 47500, 47500 ], [ - 47500, 47500 ] ], edge: 900 }, off: { any: [ { area: round( MOUNTAIN, 17000 ), edge: 400 }, { area: round( HOLE, 6200 ), edge: 400 }, { area: round( PLOUGHED, 3800 ), edge: 400 }, ...[ EGGS, CRAB, HILLS, BOWELS, JADE_WELL, BELLS, TERRACE ].map( ( at ) => ( { area: round( at, 2700 ), edge: 200 } ) ), ...WATERS.map( ( [ line ] ) => ( { line, width: 1300 } ) ), LANES ] } },
			// ( each family's lots are drawn by its place in this list: these stand last so that they moved none of the others )
			// the islet in the ring of water, the lord of each wooded ridge, the mountain of herbs, and the wall across the eastern river
			{ rock: sound( 0.04, 1400, 3.4, 26 ), foot: - 40, wide: [ 0, 480 ], tall: [ 0, 420 ], blunt: [ 0.8, 0.8 ], round: [ 1.7, 1.7 ], long: [ 1.2, 1.2 ], rough: 0.35, parts: WHOLE, at: LADDER },
			...LORDS.map( ( [ at, tall ], k ): Bodies => ( { rock: sound( 0.06, 900, 2.8, 26 ), foot: 60, wide: [ 0, 0.62 * tall ], tall: [ 0, tall ], blunt: [ 0.04 + 0.05 * ( k % 4 ), 0.3 ], round: [ 0.1 + 0.25 * ( k % 3 ), 0.8 ], long: [ 1.2 + 0.2 * ( k % 3 ), 1.8 ], rough: 0.55, parts: k % 2 ? TOWERS : WHOLE, at, ...( at === ALTAR ? ALTAR_OF( 1650, 640 ) : at === PEAK_OF_RISING ? { rock: sound( 0.05, 1200, 3, 30 ), wide: [ 0, 2350 ], tall: [ 0, THANKS.top + 80 ], blunt: [ 0.29, 0.29 ], round: [ 0.05, 0.05 ], long: [ 1.12, 1.12 ], square: 0.35, way: 0, rough: 0.3, parts: { wide: 0.3, hold: 0.5, differ: 0.16, cleft: 0.16 } } : k === 4 ? { ...hewn( FLYING, 20, [ 400, 1880, 2.1, 0.16, 1 ], 90, { rough: 0.16, parts: BUILT } ) } : {} ) } ) ),
			{ rock: sound( 0.04, 1500, 3.6, 28 ), foot: - 40, wide: [ 0, 1050 ], tall: [ 0, 5400 ], blunt: [ 0.1, 0.1 ], round: [ 0.9, 0.9 ], long: [ 1.15, 1.15 ], rough: 0.45, parts: TOWERS, at: HERBS },
			{ rock: sound( 0.04, 1400, 3.6, 24 ), foot: - 60, wide: [ 0, 170 ], tall: [ 0, 760 ], blunt: [ 0.5, 0.5 ], round: [ 1.4, 1.4 ], long: [ 7, 7 ], rough: 0.3, parts: { wide: 0.7, hold: 0.35, differ: 0.25, cleft: 0.1 }, at: GATE },
			// the hill in the lake, the drum in the other, the nine, the white mountain and the table its lake lies in, the four-square hill, the three, the cut one, the bell, the head that lies beside its mountain, the fair island and the islet in the warm bay, for the tree the suns rest in
			{ rock: sound( 0.06, 700, 2.4, 22 ), foot: - 10, wide: [ 0, 420 ], tall: [ 0, 430 ], blunt: [ 0.1, 0.1 ], round: [ 0.7, 0.7 ], long: [ 1.6, 1.6 ], rough: 0.4, parts: WHOLE, at: LAKE },
			{ rock: sound( 0.04, 900, 3.4, 16 ), foot: - 20, wide: [ 0, 430 ], tall: [ 0, 150 ], blunt: [ 0.88, 0.88 ], round: [ 1.9, 1.9 ], long: [ 1, 1 ], rough: 0.06, parts: { wide: 0.3, hold: 0.2, differ: 0.06, cleft: 0.05 }, at: THUNDER },
			...NINE.map( ( at ): Bodies => ( { rock: sound( 0.05, 900, 3.4, 18 ), foot: 10, wide: [ 0, 430 ], tall: [ 0, 1450 ], blunt: [ 0.18, 0.18 ], round: [ 0.7, 0.7 ], long: [ 1.15, 1.15 ], way: 30, rough: 0.25, parts: WHOLE, at } ) ),
			// ( the tableland comes up by fifteen hundred metres once they are there )
			{ rock: sound( 0.05, 1200, 3, 34 ), foot: 800, wide: [ 0, 1300 ], tall: [ 0, 4000 ], blunt: [ 0.05, 0.05 ], round: [ 0.5, 0.5 ], long: [ 1.2, 1.2 ], rough: 0.5, parts: TOWERS, at: JADE },
			{ rock: sound( 0.03, 1200, 3.4, 24 ), foot: 550, wide: [ 0, 1600 ], tall: [ 0, 330 ], blunt: [ 0.94, 0.94 ], round: [ 1.9, 1.9 ], long: [ 1, 1 ], rough: 0.1, parts: { wide: 0.2, hold: 0.2, differ: 0.03, cleft: 0.02 }, at: POOL },
			{ rock: sound( 0.03, 1200, 3.6, 24 ), foot: 900, wide: [ 0, 2650 ], tall: [ 0, 1560 ], blunt: [ 0.94, 0.94 ], round: [ 1.9, 1.9 ], long: [ 1.05, 1.05 ], rough: 0.13, parts: { wide: 0.2, hold: 0.2, differ: 0.05, cleft: 0.05 }, at: SQUARE },
			...PERCHES.map( ( { at, top, way } ) => hewn( at, 40, [ 440, top - 40, 1.25, 0.62, 1.5 ], way, { rough: 0.2, parts: { wide: 0.5, hold: 0.3, differ: 0.12, cleft: 0.1 } } ) ),
			{ rock: sound( 0.04, 1800, 3.4, 34 ), foot: 20, wide: [ 0, 1150 ], tall: [ 0, STANDING ], blunt: [ 0.86, 0.86 ], round: [ 1.9, 1.9 ], long: [ 1, 1 ], square: 1, way: 20, rough: 0.08, parts: { wide: 0.25, hold: 0.3, differ: 0.1, cleft: 0.1 }, at: CUT },
			{ rock: sound( 0.05, 1400, 3, 34 ), foot: 600, wide: [ 0, 3000 ], tall: [ 0, 7300 ], blunt: [ 0.12, 0.12 ], round: [ 1.1, 1.1 ], long: [ 1.05, 1.05 ], rough: 0.35, parts: TOWERS, at: BELL },
			{ rock: sound( 0.05, 900, 3.2, 26 ), foot: - 60, wide: [ 0, 700 ], tall: [ 0, 900 ], blunt: [ 0.25, 0.25 ], round: [ 1.2, 1.2 ], long: [ 1.2, 1.2 ], rough: 0.35, parts: WHOLE, at: [ SETTING[ 0 ][ 0 ] - 1200, SETTING[ 0 ][ 1 ] + 2900 ] },
			{ rock: sound( 0.05, 1000, 3, 26 ), foot: - 20, wide: [ 0, 560 ], tall: [ 0, 1900 ], blunt: [ 0.06, 0.06 ], round: [ 0.4, 0.4 ], long: [ 1.4, 1.4 ], rough: 0.5, parts: TOWERS, at: [ FAIR[ 0 ] + 700, FAIR[ 1 ] - 900 ] },
			{ rock: sound( 0.04, 900, 3.4, 16 ), foot: - 60, wide: [ 0, 240 ], tall: [ 0, 105 ], blunt: [ 0.85, 0.85 ], round: [ 1.8, 1.8 ], long: [ 1.1, 1.1 ], rough: 0.25, parts: WHOLE, at: WARM },
			{ rock: sound( 0.05, 1100, 3, 28 ), foot: 60, wide: [ 0, 1350 ], tall: [ 0, 1700 ], blunt: [ 0.3, 0.3 ], round: [ 0.9, 0.9 ], long: [ 1.1, 1.1 ], rough: 0.4, parts: TOWERS, at: NEST },
			// the two that keep watch, and the head of the long one
			...WATCHERS.flatMap( ( [ back, head ] ): Bodies[] => [ [ back, 620, 1500, 1.9, 0.42 ], [ head, 430, 2350, 1.15, 0.24 ] ].map( ( [ a, wide, tall, long, blunt ] ) => ( { rock: sound( 0.05, 1100, 3.2, 28 ), foot: - 60, wide: [ 0, wide ], tall: [ 0, tall ], blunt: [ blunt, blunt ], round: [ 1.1, 1.1 ], long: [ long, long ], way: a - 90, rough: 0.35, parts: WHOLE, at: [ BROKEN[ 0 ] + 6100 * Math.cos( a * Math.PI / 180 ), BROKEN[ 1 ] + 6100 * Math.sin( a * Math.PI / 180 ) ] } ) ) ),
			...LONG_ONE.map( ( t, k ): Bodies => {

				// ( each lies along the line, a little into the next; the last is the head, and it is raised )
				const at = LAIR( t ), [ x, z ] = LAIR( t + 0.01 ), head = k === LONG_ONE.length - 1, thick = head ? 1.5 : Math.min( 1, 0.3 + 1.1 * t );
				return { rock: sound( 0.04, 900, 3.4, 20 ), foot: - 40, wide: [ 0, 290 * thick ], tall: [ 0, ( head ? 560 : 430 + 90 * ( k % 2 ) ) * thick + 60 ], blunt: [ 0.2, 0.2 ], round: [ 0.9, 0.9 ], long: [ 1.5, 1.5 ], way: Math.atan2( z - at[ 1 ], x - at[ 0 ] ) * 180 / Math.PI, rough: 0.22, parts: WHOLE, at };

			} ),
			// the eight crags, and the terraces: of these the first is the one in the pool
			...CRAGS_OF_IT.map( ( at, k ): Bodies => ( { rock: sound( 0.04, 1400, 3.4, 28 ), foot: 20, wide: [ 0, k < 6 ? 440 : 210 ], tall: [ 0, k < 6 ? 2500 + 130 * ( k * 5 % 4 ) : 2050 ], blunt: [ 0.16, 0.16 ], round: [ 0.8, 0.8 ], long: [ 1.15, 1.15 ], rough: 0.4, parts: WHOLE, at } ) ),
			...[ DAMMED, ...TERRACES ].map( ( at, k ): Bodies => ( { rock: sound( 0.03, 900, 3.6, 16 ), foot: - 20, wide: [ 0, k ? 270 : 300 ], tall: [ 0, k ? 250 : 190 ], blunt: [ 0.9, 0.9 ], round: [ 1.9, 1.9 ], long: [ 1, 1 ], square: 1, way: 0, rough: 0.04, parts: { wide: 0.3, hold: 0.2, differ: 0.05, cleft: 0.05 }, at } ) ),
			// the level garden, and the two upper steps of the altar
			{ rock: sound( 0.04, 1400, 3.4, 30 ), foot: 40, wide: [ 0, 1200 ], tall: [ 0, 1700 ], blunt: [ 0.8, 0.8 ], round: [ 1.6, 1.6 ], long: [ 1.8, 1.8 ], way: 10, rough: 0.45, parts: { wide: 0.45, hold: 0.35, differ: 0.2, cleft: 0.2 }, at: GARDEN },
			...[ [ 1050, 1240 ], [ 520, 1800 ] ].map( ( [ wide, tall ] ) => ( { ...ALTAR_OF( wide, tall ), at: ALTAR } as Bodies ) ),
			// the table that the abyss is in, the mountain that the sea runs into, and the one who fell
			{ rock: sound( 0.03, 1200, 3.6, 24 ), foot: 10, wide: [ 0, 1900 ], tall: [ 0, 210 ], blunt: [ 0.93, 0.93 ], round: [ 1.8, 1.8 ], long: [ 1.1, 1.1 ], rough: 0.2, parts: { wide: 0.25, hold: 0.2, differ: 0.06, cleft: 0.05 }, at: DEEP },
			{ rock: sound( 0.05, 1200, 3.2, 26 ), foot: - 40, wide: [ 0, 1450 ], tall: [ 0, 2300 ], blunt: [ 0.3, 0.3 ], round: [ 0.9, 0.9 ], long: [ 1.15, 1.15 ], rough: 0.4, parts: TOWERS, at: DRINKER },
			...[ - 2750, - 1500, - 600, 300, 1200, 2100, 2650 ].map( ( x ): Bodies => ( { rock: sound( 0.05, 900, 2.8, 22 ), foot: - 60, wide: [ 0, 780 ], tall: [ 0, 90 ], blunt: [ 0.6, 0.6 ], round: [ 1.4, 1.4 ], long: [ 1.3, 1.3 ], way: ALONG, rough: 0.18, at: onHim( x ) } ) ),
			// the drum, and the waves round it
			{ rock: sound( 0.04, 1200, 3.4, 24 ), foot: - 40, wide: [ 0, 700 ], tall: [ 0, 940 ], blunt: [ 0.74, 0.74 ], round: [ 0.9, 0.9 ], long: [ 1.06, 1.06 ], rough: 0.14, parts: { wide: 0.22, hold: 0.3, differ: 0.05, cleft: 0.08 }, at: DRUM },
			...WAVES.map( ( { at, way, tall } ): Bodies => ( { rock: sound( 0.05, 900, 3, 26 ), foot: - 40, wide: [ 0, 135 ], tall: [ 0, tall + 40 ], blunt: [ 0.03, 0.03 ], round: [ - 0.1, - 0.1 ], long: [ 3.1, 3.1 ], way, rough: 0.16, at } ) ),
			// the three faces and the arm, the posts of the gate, the zither, the eight heads and the bird's stones
			...FACES.map( ( a, k ): Bodies => ( { rock: sound( 0.04, 1600, 3.4, 34 ), foot: 0, wide: [ 0, 1050 ], tall: [ 0, 3300 + 260 * k ], blunt: [ 0.3, 0.3 ], round: [ 0.55, 0.55 ], long: [ 1.65, 1.65 ], square: 0.7, way: a + 90, rough: 0.16, parts: { wide: 0.6, hold: 0.4, differ: 0.12, cleft: 0.04 }, at: [ FACED[ 0 ] + 700 * Math.cos( a * Math.PI / 180 ), FACED[ 1 ] + 700 * Math.sin( a * Math.PI / 180 ) ] } ) ),
			...FACES.map( ( a, k ): Bodies => ( { rock: sound( 0.04, 1600, 3.4, 34 ), foot: 0, wide: [ 0, 230 ], tall: [ 0, 2150 + 120 * k ], blunt: [ 0.2, 0.2 ], round: [ 0.5, 0.5 ], long: [ 1.5, 1.5 ], way: a, rough: 0.08, at: outOf( FACED, a, 1470 ) } ) ),
			...ARM.map( ( at, k ): Bodies => ( { rock: sound( 0.05, 900, 3, 26 ), foot: - 60, wide: [ 0, [ 330, 290, 300, 240, 330 ][ k ] ], tall: [ 0, [ 1300, 980, 900, 640, 560 ][ k ] ], blunt: [ 0.25, 0.25 ], round: [ 0.9, 0.9 ], long: [ 1.7, 1.7 ], way: 175 + 6 * k, rough: 0.2, parts: WHOLE, at } ) ),
			...[ - 1, 1 ].map( ( side ): Bodies => ( { rock: sound( 0.04, 1600, 3.6, 30 ), foot: - 60, wide: [ 0, 430 ], tall: [ 0, 2900 + 120 * side ], blunt: [ 0.42, 0.42 ], round: [ 1.2, 1.2 ], long: [ 1.5, 1.5 ], square: 0.6, way: 0, rough: 0.2, parts: WHOLE, at: [ DOOR[ 0 ], DOOR[ 1 ] + 720 * side ] } ) ),
			{ rock: sound( 0.04, 900, 3.6, 12 ), foot: - 60, wide: [ 0, 420 ], tall: [ 0, 230 ], blunt: [ 0.96, 0.96 ], round: [ 1.8, 1.8 ], long: [ 4.2, 4.2 ], square: 1, way: 0, rough: 0.02, at: ZITHER },
			...HEADS.flatMap( ( { a, at, tall } ): Bodies[] => [
							{ rock: sound( 0.04, 1200, 3.4, 20 ), foot: 20, wide: [ 0, 235 ], tall: [ 0, tall ], blunt: [ 0.4, 0.4 ], round: [ 1.8, 1.8 ], long: [ 1.05, 1.05 ], rough: 0.07, way: a, at },
							{ rock: sound( 0.04, 1200, 3.4, 20 ), foot: 20, wide: [ 0, 60 ], tall: [ 0, 0.6 * tall ], blunt: [ 0.4, 0.4 ], round: [ 0.7, 0.7 ], long: [ 1.6, 1.6 ], rough: 0.05, way: a, at: outOf( at, a, 225 ) },
						] ),
			...STONES.flatMap( ( [ x, z ], k ): Bodies[] => [ [ 0, 0, 1 ], [ 105, 70, 0.7 ], [ - 60, 115, 0.55 ] ].map( ( [ dx, dz, size ] ) => ( { rock: sound( 0.05, 700, 3, 12 ), foot: - 60, wide: [ 0, ( 125 - 8 * k ) * size ], tall: [ 0, 60 + ( 190 - 15 * k ) * size ], blunt: [ 0.35, 0.35 ], round: [ 0.8, 0.8 ], long: [ 1.3, 1.3 ], way: 50 * k + 900 * size, rough: 0.3, at: [ x + dx, z + dz ] } ) ) ),
			// the ground that the nine hills stand on, the table of the baths, and what the ten lie on
			{ rock: sound( 0.05, 240, 1.3, 14 ), foot: - 60, wide: [ 0, 2250 ], tall: [ 0, 70 ], blunt: [ 0.95, 0.95 ], round: [ 1.8, 1.8 ], long: [ 1, 1 ], rough: 0.06, at: HILLS },
			{ rock: sound( 0.03, 1200, 3.4, 24 ), foot: 650, wide: [ 0, 2000 ], tall: [ 0, 400 ], blunt: [ 0.94, 0.94 ], round: [ 1.9, 1.9 ], long: [ 1, 1 ], rough: 0.1, parts: { wide: 0.2, hold: 0.2, differ: 0.03, cleft: 0.02 }, at: BATH },
			{ rock: sound( 0.03, 58, 3.2, 22 ), foot: - 40, wide: [ 0, 1500 ], tall: [ 0, 70 ], blunt: [ 0.95, 0.95 ], round: [ 1.9, 1.9 ], long: [ 2.05, 2.05 ], square: 0.7, way: 0, rough: 0.05, at: BOWELS },
			// he without a head: what is left of his neck, his arms, the shield, and the slab that the axe is cut from
			{ rock: sound( 0.04, 1600, 3.6, 30 ), foot: 0, wide: [ 0, 420 ], tall: [ 0, 2620 ], blunt: [ 0.8, 0.8 ], round: [ 1.7, 1.7 ], long: [ 1.15, 1.15 ], way: 90, rough: 0.12, parts: { wide: 0.5, hold: 0.3, differ: 0.07, cleft: 0.05 }, at: HEADLESS },
			...[ [ 1500, 1520, 290 ], [ - 1500, 1560, 290 ] ].map( ( [ side, tall, wide ] ): Bodies => ( { rock: sound( 0.04, 1600, 3.4, 26 ), foot: 0, wide: [ 0, wide ], tall: [ 0, tall ], blunt: [ 0.3, 0.3 ], round: [ 0.8, 0.8 ], long: [ 2.5, 2.5 ], way: 180 - Math.sign( side ) * 50, rough: 0.16, parts: { wide: 0.6, hold: 0.3, differ: 0.12, cleft: 0.05 }, at: outOf( HEADLESS, 180, 420, side ) } ) ),
			{ rock: sound( 0.04, 2000, 4, 30 ), foot: - 30, wide: [ 0, 150 ], tall: [ 0, 1500 ], blunt: [ 0.1, 0.1 ], round: [ 1.25, 1.25 ], long: [ 5.4, 5.4 ], way: 90, rough: 0.05, at: SHIELD },
			{ rock: sound( 0.03, 4000, 4.5, 30 ), foot: - 30, wide: [ 0, 100 ], tall: [ 0, 2680 ], blunt: [ 0.7, 0.7 ], round: [ 1.4, 1.4 ], long: [ 1.1, 1.1 ], way: 90, rough: 0.04, at: AXE },
			{ rock: sound( 0.04, 2400, 4.5, 30 ), foot: - 30, wide: [ 0, 150 ], tall: [ 0, 2500 ], blunt: [ 0.84, 0.84 ], round: [ 1.9, 1.9 ], long: [ 3.5, 3.5 ], square: 0.6, way: 90, rough: 0.04, at: outOf( AXE, 180, 0, 420 ) },
			// the giant: his back, his shoulders, his head, his knees, his feet and his arms
			...( [ [ - 620, 0, 640, 1900, 1.2, 0.3, 1, 90 ], [ - 560, 0, 440, 2020, 2.2, 0.4, 0.9, 90 ], [ - 430, 0, 390, 3050, 1.1, 0.55, 1.5, 0 ], [ 330, 560, 330, 1480, 1.25, 0.25, 1.1, 0 ], [ 330, - 560, 330, 1520, 1.25, 0.25, 1.1, 0 ], [ - 180, 540, 360, 1150, 1.9, 0.3, 0.9, 0 ], [ - 180, - 540, 360, 1150, 1.9, 0.3, 0.9, 0 ], [ 700, 560, 240, 640, 1.7, 0.4, 1.2, 0 ], [ 700, - 560, 240, 640, 1.7, 0.4, 1.2, 0 ],
				[ - 430, 930, 270, 1830, 2, 0.5, 1.3, - 66 ], [ - 430, - 930, 270, 1830, 2, 0.5, 1.3, 66 ], [ - 290, 1420, 250, 1500, 1.9, 0.5, 1.3, - 58 ], [ - 290, - 1420, 250, 1500, 1.9, 0.5, 1.3, 58 ], [ - 60, 1860, 280, 1060, 1.5, 0.4, 1.3, - 40 ], [ - 60, - 1860, 280, 1060, 1.5, 0.4, 1.3, 40 ] ] as number[][] ).map( ( [ far, side, wide, tall, long, blunt, round, way ] ): Bodies => ( { rock: sound( 0.04, 1800, 3.6, 30 ), foot: 0, wide: [ 0, wide ], tall: [ 0, tall ], blunt: [ blunt, blunt ], round: [ round, round ], long: [ long, long ], way: 180 - way, rough: 0.12, parts: { wide: 0.6, hold: 0.25, differ: 0.08, cleft: 0.04 }, at: ofHim( far, side ) } ) ),
			// what the crab lies on
			{ rock: sound( 0.05, 58, 2.4, 20 ), foot: - 190, wide: [ 0, 1750 ], tall: [ 0, 60 ], blunt: [ 0.9, 0.9 ], round: [ 1.8, 1.8 ], long: [ 1.25, 1.25 ], way: LOOKS + 90, rough: 0.05, at: CRAB },
			// the eggs, and what the nest lies on
			{ rock: sound( 0.05, 58, 2.2, 18 ), foot: - 190, wide: [ 0, 1900 ], tall: [ 0, 60 ], blunt: [ 0.9, 0.9 ], round: [ 1.8, 1.8 ], long: [ 1, 1 ], rough: 0.05, at: EGGS },
			...CLUTCH.map( ( [ x, z, wide, tall ], k ): Bodies => ( { rock: sound( 0.02, 90, 8, 60 ), foot: - 10, wide: [ 0, wide ], tall: [ 0, k === 2 ? 0.72 * tall : tall ], blunt: [ 0, 0 ], round: [ 1.5, 1.5 ], long: [ 1.12, 1.12 ], way: 40 * k, rough: 0.015, ...( k === 2 ? { mouth: 0.74 } : {} ), at: [ EGGS[ 0 ] + x, EGGS[ 1 ] + z ] } ) ),
			// the gate at the head of the stair
			{ rock: sound( 0.04, 1800, 4, 24 ), foot: 60, wide: [ 0, 62 ], tall: [ 0, THANKS.top + 270 ], blunt: [ 0.86, 0.86 ], round: [ 1.8, 1.8 ], long: [ 3.9, 3.9 ], square: 1, way: 0, rough: 0.04, at: outOf( PEAK_OF_RISING, 90, THANKS.to - 75 ) },
			// the bones: the ribs, what they hang from, the skull and the hips; and the neck and the head of the serpent
			...RIBS.flatMap( ( { u, tall } ): Bodies[] => [ [ 44, tall, 0.72 * tall / 44 ], [ 44, tall + 62, 1.1 ] ].map( ( [ wide, high, long ] ) => ( { rock: sound( 0.03, 2400, 5, 26 ), foot: 30, wide: [ 0, wide ], tall: [ 0, high ], blunt: [ 0.1, 0.1 ], round: [ 1.25, 1.25 ], long: [ long, long ], way: LYING + 90, rough: 0.05, at: onBones( u ) } ) ) ),
			...( [ [ 60, 44, 505, 18.5, 0.1, 1.5, 0 ], [ 1120, 250, 500, 1.35, 0.35, 1.2, 0 ], [ - 830, 180, 350, 1.75, 0.35, 1.2, 90 ] ] as number[][] ).map( ( [ u, wide, tall, long, blunt, bulge, turn ] ): Bodies => ( { rock: sound( 0.03, 2400, 5, 26 ), foot: 30, wide: [ 0, wide ], tall: [ 0, tall ], blunt: [ blunt, blunt ], round: [ bulge, bulge ], long: [ long, long ], way: LYING + turn, rough: 0.06, at: onBones( u ) } ) ),
			...( [ [ 1740, - 420, 200, 470, 1.6 ], [ 1755, - 190, 200, 720, 1.4 ], [ 1770, 20, 205, 960, 1.2 ] ] as number[][] ).map( ( [ far, beside, wide, tall, long ] ): Bodies => ( { rock: sound( 0.03, 2400, 5, 26 ), foot: 30, wide: [ 0, wide ], tall: [ 0, tall ], blunt: [ 0.4, 0.4 ], round: [ 1.3, 1.3 ], long: [ long, long ], way: RAISED + 90, rough: 0.07, at: outOf( BONES, RAISED, far, beside ) } ) ),
			...( [ [ 1480, 215, 1010, 1.7, 0.4 ], [ 1130, 150, 930, 1.7, 0.45 ] ] as number[][] ).map( ( [ far, wide, tall, long, blunt ] ): Bodies => ( { rock: sound( 0.03, 2400, 5, 26 ), foot: 30, wide: [ 0, wide ], tall: [ 0, tall ], blunt: [ blunt, blunt ], round: [ 1.5, 1.5 ], long: [ long, long ], way: RAISED, rough: 0.05, at: outOf( BONES, RAISED, far, 20 ) } ) ),
			// what the gorge goes through, and the eight peaks on it
			...[ 38900, 41500 ].map( ( z ): Bodies => ( { rock: sound( 0.05, 1200, 3.2, 28 ), foot: 20, wide: [ 0, 1350 ], tall: [ 0, 900 ], blunt: [ 0.8, 0.8 ], round: [ 1.5, 1.5 ], long: [ 1.35, 1.35 ], way: 90, rough: 0.35, parts: { wide: 0.32, hold: 0.45, differ: 0.16, cleft: 0.16 }, at: [ 15100, z ] } ) ),
			...HALLS.map( ( { at, tall }, k ): Bodies => ( { rock: sound( 0.05, 1200, 3.4, 26 ), foot: 20, wide: [ 0, 540 ], tall: [ 0, tall ], blunt: [ 0.06 + 0.05 * ( k % 3 ), 0.06 + 0.05 * ( k % 3 ) ], round: [ 0.5, 0.5 ], long: [ 1.3, 1.3 ], way: 60 * k, rough: 0.35, parts: WHOLE, at } ) ),
			// the mushrooms, and the meadows that they stand on
			...CAPS.map( ( [ x, z, wide ], k ): Bodies => ( { rock: sound( 0.05, 240, 1.3, 14 ), foot: - 205, wide: [ 0, Math.min( 445, 1.2 * wide ) ], tall: [ 0, 254 + 6 * ( k % 3 ) ], blunt: [ 0.8, 0.8 ], round: [ 1, 1 ], long: [ 1.3, 1.3 ], way: 70 * k, rough: 0.3, at: [ FUNGI[ 0 ] + x, FUNGI[ 1 ] + z ] } ) ),
			...CAPS.map( ( [ x, z, wide, tall ], k ): Bodies => ( { rock: sound( 0.03, 2400, 6, 24 ), foot: - 20, wide: [ 0, wide ], tall: [ 0, tall ], blunt: [ 0.12, 0.12 ], round: [ 1.5, 1.5 ], long: [ 1.06, 1.06 ], way: 40 * k, rough: 0.08, at: [ FUNGI[ 0 ] + x, FUNGI[ 1 ] + z ] } ) ),
			// the mountain with the ledge round it
			{ rock: sound( 0.03, 2400, 4.5, 30 ), foot: 60, wide: [ 0, STEM.wide ], tall: [ 0, STEM.tall ], blunt: [ STEM.blunt, STEM.blunt ], round: [ 0.35, 0.35 ], long: [ 1, 1 ], rough: 0.09, parts: BUILT, at: WINDING },
			// the one like a sack, and his wings
			{ rock: sound( 0.03, 2400, 5, 30 ), foot: - 130, wide: [ 0, 860 ], tall: [ 0, 1480 ], blunt: [ 0.16, 0.16 ], round: [ 1.35, 1.35 ], long: [ 1.12, 1.12 ], way: FRONT + 90, rough: 0.06, parts: BUILT, at: SACK },
			...WINGS.flatMap( ( a ): Bodies[] => [ [ 800, 400, 1430, 0.6, 1.4 ], [ 1150, 400, 1730, 0.6, 1.4 ], [ 1470, 380, 2030, 0.55, 1.3 ], [ 1720, 300, 2350, 0.12, 0.6 ] ].map( ( [ far, half, tall, blunt, bulge ] ) => ( { rock: sound( 0.03, 2400, 5, 26 ), foot: - 130, wide: [ 0, 92 ], tall: [ 0, tall ], blunt: [ blunt, blunt ], round: [ bulge, bulge ], long: [ half / 92, half / 92 ], way: a, rough: 0.05, at: outOf( SACK, a, far ) } ) ) ),
			// the field of the songs, and the two tables before it
			...[ { at: FIELD_OF_SONGS, wide: 2100, tall: SONGS + 340 }, ...ASCENTS ].map( ( { at, wide, tall }, k ): Bodies => ( { rock: sound( 0.03, 3600, 4, 40 ), foot: - 60, wide: [ 0, wide ], tall: [ 0, tall + ( k ? 300 : 60 ) ], blunt: [ 0.88, 0.88 ], round: [ 1.8, 1.8 ], long: [ 1.12, 1.12 ], square: 0.25, way: 30 + 40 * k, rough: 0.22, parts: { wide: k ? 0.35 : 0.2, hold: 0.4, differ: 0.03, cleft: 0.1 }, at } ) ),
			// of the beast with two heads both of these, the ears, the tusks, and the bristles that stand on his back
			...[ - 1, 1 ].flatMap( ( s ): Bodies[] => ( [ [ 640, 190 * s, 430, 1400, 1.6, 0.35, 1.3, BUILT ], [ 640, - 190 * s, 430, 1400, 1.6, 0.35, 1.3, BUILT ], [ 1720, 0, 430, 1860, 1.35, 0.35, 1.3, BUILT ], [ 2330, 0, 285, 1150, 1.35, 0.55, 1.6, BUILT ], ...[ - 1, 1 ].flatMap( ( v ) => [ [ 1530, 270 * v, 150, 2300, 1.35, 0.06, 0.4 ], [ 2380, 330 * v, 58, 1330, 1.2, 0.04, 0.2 ] ] ), ...[ 330, 560, 790, 1020 ].map( ( u, k ) => [ u, 0, 58, 1760 + 80 * k, 2, 0.06, 0.2 ] ) ] as [ number, number, number, number, number, number, number, Bodies[ 'parts' ] ][] ).map( ( [ u, v, wide, tall, long, blunt, bulge, parts ] ) => ( { rock: sound( 0.04, 1800, 4, 30 ), foot: STANDS - 30, wide: [ 0, wide ], tall: [ 0, tall ], blunt: [ blunt, blunt ], round: [ bulge, bulge ], long: [ long, long ], way: 90, rough: 0.08, ...( parts ? { parts } : {} ), at: outOf( TWOFOLD, 90 * s, u, v ) } ) ) ),
			// the island of the peach tree, its trunk and what has broken off at the top of it, where its root leaves the ground, and the two who keep watch there
			{ rock: sound( 0.05, 240, 1.3, 14 ), foot: - 230, wide: [ 0, 2420 ], tall: [ 0, 246 ], blunt: [ 0.88, 0.88 ], round: [ 1.2, 1.2 ], long: [ 1.05, 1.05 ], rough: 0.12, at: PEACH },
			...( [ [ 0, 0, 660, 1750, 0.24, - 0.9 ], [ 110, 40, 120, 2230, 0.1, - 0.1 ], [ - 70, 110, 110, 2040, 0.1, - 0.1 ], [ - 60, - 110, 115, 1930, 0.1, - 0.1 ] ] as number[][] ).map( ( [ x, z, wide, tall, blunt, bulge ], k ): Bodies => ( { rock: sound( 0.03, 2400, 5, 30 ), foot: 0, wide: [ 0, wide ], tall: [ 0, tall ], blunt: [ blunt, blunt ], round: [ bulge, bulge ], long: [ 1.08, 1.08 ], way: 50 * k, rough: 0.22, ...( k ? {} : { parts: { wide: 0.3, hold: 0.4, differ: 0.1, cleft: 0.2 } } ), at: [ PEACH[ 0 ] + x, PEACH[ 1 ] + z ] } ) ),
			...BOUGHS.flatMap( ( [ a, size ] ): Bodies[] => [ [ 520, 360, 95, 1330, 0.6, 1.4 ], [ 800, 350, 92, 1560, 0.6, 1.4 ], [ 1060, 320, 88, 1810, 0.55, 1.3 ], [ 1290, 260, 80, 2100, 0.12, 0.6 ], [ 860, 110, 60, 1980, 0.1, 0.5 ] ].map( ( [ far, half, wide, tall, blunt, bulge ] ) => ( { rock: sound( 0.03, 2400, 5, 26 ), foot: 0, wide: [ 0, wide ], tall: [ 0, size * tall ], blunt: [ blunt, blunt ], round: [ bulge, bulge ], long: [ half / wide, half / wide ], way: a, rough: 0.06, at: outOf( PEACH, a, far ) } ) ) ),
			...PASSES.map( ( [ far, half, tall, wide ] ): Bodies => ( { rock: sound( 0.03, 2400, 5, 26 ), foot: - 30, wide: [ 0, wide ], tall: [ 0, tall + 30 ], blunt: [ 0.12, 0.12 ], round: [ 1.35, 1.35 ], long: [ half / wide, half / wide ], way: GHOSTS + 90, rough: 0.1, at: outOf( PEACH, GHOSTS, far ) } ) ),
			...[ - 1, 1 ].flatMap( ( s ): Bodies[] => ( [ [ 0, 0, 170, 600, 1.3, 0.7, 1.5 ], [ - 10, 0, 125, 705, 2.1, 0.55, 1.5 ], [ 0, 0, 92, 1000, 1, 0.72, 1.7 ], [ 110, 0, 70, 470, 3.3, 0.8, 1.6 ], [ 150, 300 * s, 38, 1130, 1.3, 0.5, 1.2 ] ] as number[][] ).map( ( [ u, v, wide, tall, long, blunt, bulge ] ) => ( { rock: sound( 0.03, 2400, 5, 26 ), foot: - 190, wide: [ 0, wide ], tall: [ 0, tall + 190 ], blunt: [ blunt, blunt ], round: [ bulge, bulge ], long: [ long, long ], way: GHOSTS + 90, rough: 0.05, at: outOf( PEACH, GHOSTS, 2560 + u, 700 * s + v ) } ) ) ),
				// the two rainbows, and at each end of both the head, the snout and the horns
				...BOW.flatMap( ( { off, long, tall, wide: w } ): Bodies[] => [ { rock: sound( 0.02, 3600, 5, 30 ), foot: - 60, wide: [ 0, w ], tall: [ 0, tall + 60 ], blunt: [ 0.1, 0.1 ], round: [ 1.25, 1.25 ], long: [ long / w, long / w ], way: SPAN, rough: 0.03, at: onBow( off, 0 ) },
					...[ - 1, 1 ].flatMap( ( s ) => ( [ [ 60, 0, 300, 800, 1.35, 0.4, 1.4 ], [ 420, 0, 205, 530, 1.7, 0.45, 1.4 ], [ 700, 0, 150, 350, 1.5, 0.5, 1.4 ], [ - 20, 190, 54, 1300, 1.7, 0.08, 0.3 ], [ - 20, - 190, 54, 1300, 1.7, 0.08, 0.3 ] ] as number[][] ).map( ( [ u, v, wide, high, ...rest ] ) => [ u * w / 300, v * w / 300, wide * w / 300, high * w / 300, ...rest ] ).map( ( [ u, v, wide, high, longer, blunt, bulge ] ): Bodies => ( { rock: sound( 0.03, 2400, 5, 26 ), foot: - 60, wide: [ 0, wide ], tall: [ 0, high + 60 ], blunt: [ blunt, blunt ], round: [ bulge, bulge ], long: [ longer, longer ], way: SPAN, rough: 0.05, at: onBow( off, s * ( long + u ), v ) } ) ) ) ] ),
				// the mountain with five bends
				...Array.from( { length: 44 }, ( _, k ): Bodies => { const t = k / 43, { a, far } = BENDS( t ), at = outOf( BENT, a, far ), next = BENDS( t + 0.01 ), [ x, z ] = outOf( BENT, next.a, next.far ), tall = 1130 + 330 * Math.cos( 10 * Math.PI * t ) + 110 * Math.sin( 3.1 * k ); return { rock: sound( 0.04, 1600, 3.4, 28 ), foot: 60, wide: [ 0, 330 ], tall: [ 0, tall * Math.min( 1, 0.62 + 6 * Math.min( t, 1 - t ) ) ], blunt: [ 0.16, 0.16 ], round: [ 0.7, 0.7 ], long: [ 1.35, 1.35 ], way: Math.atan2( z - at[ 1 ], x - at[ 0 ] ) * 180 / Math.PI, rough: 0.3, parts: WHOLE, at }; } ),
				// the table of the board, and the stones
				{ rock: sound( 0.03, 1200, 3.6, 24 ), foot: 10, wide: [ 0, 1530 ], tall: [ 0, TOP + 60 ], blunt: [ 0.95, 0.95 ], round: [ 1.9, 1.9 ], long: [ 1, 1 ], square: 1, way: 0, rough: 0.04, parts: { wide: 0.2, hold: 0.2, differ: 0.04, cleft: 0.04 }, at: BOARD },
				...PLAYED.map( ( [ i, j ], k ): Bodies => ( { rock: sound( 0.02, 2400, 8, 60 ), foot: TOP - 8, wide: [ 0, 84 ], tall: [ 0, 106 + 14 * ( k % 2 ) ], blunt: [ 0, 0 ], round: [ 1.5, 1.5 ], long: [ 1.08, 1.08 ], way: 40 * k, rough: 0.015, at: onBoard( i, j ) } ) ),
				// the fallen tree: its trunk, its root that stands up out of the sea, and three boughs that lie beside it
				...Array.from( { length: 38 }, ( _, k ): Bodies => { const u = LONG * k / 37; return { rock: sound( 0.03, 2400, 4.5, 30 ), foot: - 210, wide: [ 0, 430 * stout( u ) ], tall: [ 0, 210 + ( 520 + 26 * Math.sin( 2.3 * k ) ) * stout( u ) ], blunt: [ 0.04, 0.04 ], round: [ 1.05, 1.05 ], long: [ 1.05, 1.05 ], way: FELL, rough: 0.09, at: onTrunk( u ) }; } ),
				...SPOKES.flatMap( ( { up, far } ) => Array.from( { length: Math.floor( ( far - 260 ) / 88 ) + 1 }, ( _, k ): Bodies => { const r = 260 + 88 * k, v = r * Math.cos( up * Math.PI / 180 ), y = 200 + r * Math.sin( up * Math.PI / 180 ) - 0.00016 * r * r * Math.abs( Math.cos( up * Math.PI / 180 ) ); return { rock: sound( 0.03, 2400, 6, 26 ), foot: - 210, wide: [ 0, 152 - 0.06 * r ], tall: [ 0, 210 + y + 70 ], blunt: [ 0.2, 0.2 ], round: [ 1.3, 1.3 ], long: [ 1.15, 1.15 ], way: FELL + 90, rough: 0.12, at: onTrunk( - 190, v ) }; } ) ),
				...( [ [ 3100, 1, 52, 1500, 250 ], [ 4700, - 1, 44, 1900, 230 ], [ 6000, 1, 38, 1200, 190 ] ] as number[][] ).flatMap( ( [ u, side, turn, long, thick ] ) => Array.from( { length: 9 }, ( _, k ): Bodies => { const t = k / 8, at = outOf( onTrunk( u, side * 200 ), FELL + side * turn, 200 + long * t, side * 160 * t * t ); return { rock: sound( 0.03, 2400, 4.5, 26 ), foot: - 210, wide: [ 0, thick * ( 1 - 0.6 * t ) ], tall: [ 0, 210 + 1.15 * thick * ( 1 - 0.75 * t ) ], blunt: [ 0.2, 0.2 ], round: [ 1.2, 1.2 ], long: [ 1.5, 1.5 ], way: FELL + side * turn, rough: 0.1, at }; } ) ),
				// the shackles and the upright links of their chain; and on both shackles the block of the lock
				...HOOPS.map( ( { u, out, turn } ): Bodies => ( { rock: sound( 0.03, 3600, 6, 26 ), foot: 20, wide: [ 0, 0.3 * out ], tall: [ 0, 2 * out ], blunt: [ 0, 0 ], round: [ 1.5, 1.5 ], long: [ 4.2, 4.2 ], square: 0.3, way: DRAGGED + turn, rough: 0.03, at: onChain( u ) } ) ),
				// the bird: its breast, its body, its neck, its head, the two halves of its beak and its crest; its wings, feather over feather, and its tail
				...( [ [ 560, 0, 440, 820, 1.02, 0.25, 1.2 ], [ 150, 0, 460, 780, 1.3, 0.25, 1.1 ], [ - 300, 0, 410, 690, 1.4, 0.2, 1 ], [ - 720, 0, 290, 560, 1.5, 0.15, 0.8 ], [ 600, 0, 215, 1960, 1.1, 0.45, 1.6 ], [ 700, 0, 150, 1990, 1.2, 0.4, 1.4 ],
					...Array.from( { length: 8 }, ( _, k ) => [ 800 + 56 * k, 0, 104 - 8.5 * k, 2070 + 53 * k, 1.25, 0.2, 1.1 ] ), ...Array.from( { length: 8 }, ( _, k ) => { const d = 20 + 56 * k; return [ 360 - d, 0, 96 - 3 * k, 1930 + 0.5 * d + 46 * ( k % 2 ), 1.25, 0.25, 1.2 ]; } ),
					...[ - 1, 1 ].flatMap( ( s ) => [ [ 130, 430 * s, 118, 740, 3, 0.25, 1.1 ], [ - 150, 475 * s, 108, 860, 3.1, 0.2, 1 ], [ - 430, 500 * s, 98, 960, 3.1, 0.15, 0.9 ], [ - 710, 505 * s, 86, 1040, 3, 0.12, 0.8 ], [ - 980, 490 * s, 74, 1080, 2.9, 0.1, 0.7 ] ] ) ] as number[][] ).map( ( [ u, v, wide, tall, long, blunt, bulge ] ): Bodies => ( { rock: sound( 0.03, 2400, 5, 28 ), foot: 60, wide: [ 0, wide ], tall: [ 0, tall ], blunt: [ blunt, blunt ], round: [ bulge, bulge ], long: [ long, long ], way: SITS, rough: 0.07, at: onBird( u, v ) } ) ),
				...[ - 28, - 14, 0, 14, 28 ].flatMap( ( turn, k ) => Array.from( { length: 7 }, ( _, q ): Bodies => { const t = q / 6, far = 620 + ( 1500 + 160 * ( k % 2 ) ) * t; return { rock: sound( 0.03, 2400, 5, 26 ), foot: 60, wide: [ 0, 92 - 14 * t ], tall: [ 0, 760 - 610 * t ** 0.8 ], blunt: [ 0.15, 0.15 ], round: [ 1, 1 ], long: [ 2.3, 2.3 ], way: SITS + turn, rough: 0.06, at: outOf( SINGER, SITS + 180 + turn, far ) }; } ) ),
				// the island of the tomb, and the three trees without a bough that stand there, a hundred fathoms high
				{ rock: sound( 0.05, 240, 1.3, 14 ), foot: - 230, wide: [ 0, 2300 ], tall: [ 0, 259 ], blunt: [ 0.86, 0.86 ], round: [ 1.2, 1.2 ], long: [ 1.05, 1.05 ], rough: 0.14, at: TOMB },
				...[ [ 1000, 170, 0.68 ], [ 660, 335, 0.6 ], [ 370, 500, 0.2 ] ].map( ( [ wide, tall, blunt ] ): Bodies => ( { rock: sound( 0.03, 2400, 3, 20 ), foot: 10, wide: [ 0, wide ], tall: [ 0, tall ], blunt: [ blunt, blunt ], round: [ 0.6, 0.6 ], long: [ 1, 1 ], rough: 0.02, at: TOMB } ) ),
				...Array.from( { length: 9 }, ( _, k ): Bodies => ( { rock: sound( 0.03, 2400, 3, 20 ), foot: 10, wide: [ 0, 195 ], tall: [ 0, 140 ], blunt: [ 0.12, 0.12 ], round: [ 0.7, 0.7 ], long: [ 1, 1 ], rough: 0.03, at: outOf( TOMB, - 90 + 17.5 * ( k - 4 ), 1480 ) } ) ),
				...[ - 170, 0, 170 ].map( ( v, k ): Bodies => ( { rock: sound( 0.03, 3600, 8, 40 ), foot: - 10, wide: [ 0, 46 ], tall: [ 0, 830 - 90 * k ], blunt: [ 0.72, 0.72 ], round: [ 1.7, 1.7 ], long: [ 1.05, 1.05 ], rough: 0.1, at: outOf( TOMB, 12, 1520, v ) } ) ),
				// what the nine bells are cut from
				{ rock: sound( 0.02, 4000, 7, 34 ), foot: FRAME.foot - 60, wide: [ 0, 98 ], tall: [ 0, FRAME.top - FRAME.foot + 60 ], blunt: [ 0.85, 0.85 ], round: [ 1.9, 1.9 ], long: [ 19, 19 ], square: 1, way: HUNG, rough: 0.05, at: BELLS },
				...[ - 1, 1 ].map( ( s ): Bodies => ( { rock: sound( 0.02, 4000, 7, 34 ), foot: FRAME.foot - 60, wide: [ 0, 205 ], tall: [ 0, FRAME.top - FRAME.foot + 150 ], blunt: [ 0.5, 0.5 ], round: [ 1.6, 1.6 ], long: [ 1.05, 1.05 ], square: 1, way: HUNG, rough: 0.07, at: onFrame( s * ( FRAME.half + 175 ) ) } ) ),
				...NINE_BELLS.map( ( { u, wide } ): Bodies => ( { rock: sound( 0.02, 4000, 7, 34 ), foot: FRAME.foot - 60, wide: [ 0, 1.12 * wide ], tall: [ 0, FRAME.beam - FRAME.foot - 10 ], blunt: [ 0.42, 0.42 ], round: [ 1.8, 1.8 ], long: [ 1, 1 ], way: HUNG, rough: 0.02, at: onFrame( u ) } ) ),
				// the two dragons of the abyss: their coils, the fins along these, their necks, their heads and horns, and the seat
				...[ 0, 180 ].flatMap( ( side ) => Array.from( { length: 118 }, ( _, k ) => k / 117 ).flatMap( ( t, k ): Bodies[] => { const { a, far, y } = COILED( t ), next = COILED( t + 0.005 ), at = outOf( PIT, side + a, far ), to = outOf( PIT, side + next.a, next.far ), way = Math.atan2( to[ 1 ] - at[ 1 ], to[ 0 ] - at[ 0 ] ) * 180 / Math.PI, thick = 45 + 95 * Math.min( 1, 3.5 * t ); return [ hewn( at, - 330, [ thick, 330 + y, Math.max( 2, 240 / thick ), 0.12, 1.5 ], way ), ...( k % 3 === 1 && y > 30 ? [ hewn( at, - 330, [ 34, 330 + y + 50 + 0.7 * thick, 2.4, 0.1, 0.2 ], way ) ] : [] ) ]; } ) ),
				...[ - 1, 1 ].flatMap( ( s ) => ( [ [ - 150, 0, 150, 230, 1.1, 0.3, 1.4 ], [ - 95, 0, 118, 420, 1.1, 0.4, 1.5 ], [ - 40, 0, 104, 600, 1.1, 0.5, 1.6 ], [ 20, 0, 108, 720, 1.15, 0.45, 1.6 ], [ 90, 0, 90, 650, 1.2, 0.5, 1.6 ], [ 160, 0, 76, 595, 1.35, 0.5, 1.6 ], [ 230, 0, 68, 572, 1.35, 0.5, 1.6 ], [ 300, 0, 64, 562, 1.3, 0.5, 1.6 ], [ 350, 0, 62, 584, 1, 0.3, 1.6 ],
					[ 62, 74, 26, 750, 1.8, 0.1, 0.5 ], [ 62, - 74, 26, 750, 1.8, 0.1, 0.5 ] ] as number[][] ).map( ( [ u, v, wide, tall, ...rest ] ) => hewn( inPit( s, 1.4 * u, 1.4 * v ), - 330, [ 1.4 * wide, 330 + 1.4 * tall, ...rest ], 90 ) ).concat( [ horn( s, - 1, HORN[ 0 ] ), horn( s, 1, HORN[ 0 ] ) ] ) ),
				hewn( outOf( PIT, - 90, 60 ), - 330, [ 430, 360, 1.1, 0.8, 1.6 ] ), hewn( outOf( PIT, - 90, 130 ), - 330, [ 120, 330 + 190, 1, 0.88, 1.9 ], 90, SLAB ),
				// the island like a sun, and the ten that bathe there
				...Array.from( { length: 48 }, ( _, k ) => hewn( outOf( SUNS, 7.5 * k, 2270 + 30 * Math.sin( 1.7 * k ) ), - 220, [ 235 + 30 * Math.sin( 2.9 * k ), 292 + 42 * Math.sin( 2.3 * k ), 2.1, 0.28, 1.3 ], 7.5 * k + 90, { rough: 0.12 } ) ),
				...Array.from( { length: 20 }, ( _, k ) => k ).flatMap( ( k ) => Array.from( { length: 4 + k % 2 }, ( _, q ) => hewn( outOf( SUNS, 18 * k, 2480 + 250 * q ), - 220, [ 175 - 27 * q, 220 + ( k % 2 ? 215 : 150 ) * ( 1 - q / ( 4.3 + k % 2 ) ), 2.5, 0.08, 0.6 ], 18 * k, { rough: 0.12 } ) ) ),
				...TEN_SUNS.map( ( { at, y } ) => hewn( at, y, [ 1.25 * SUN, SUN, 1, 0, 1.05 ], 0, { rough: 0.015, rock: sound( 0.02, 3600, 8, 40 ) } ) ),
				// the shield; the arrow, its head and its feathers; the jaw, with the two teeth like chisels
				hewn( onShot( 400 ), 40, [ 84, 1240, 5.4, 0.35, 1.25 ], SHOT + 90, { square: 0.25, rough: 0.03, rock: sound( 0.02, 3600, 7, 30 ) } ),
				...Array.from( { length: 27 }, ( _, k ) => - 1000 + 86 * k ).map( ( u ) => hewn( onShot( u ), 40, [ 64, arrow( u ) + 20, 2, 0.4, 1.7 ], SHOT ) ),
				...[ [ 1190, 150 ], [ 1250, 128 ], [ 1310, 104 ], [ 1370, 80 ], [ 1430, 56 ] ].map( ( [ u, wide ] ) => hewn( onShot( u ), 40, [ wide, arrow( u ) + 22, 1, 0.35, 1.6 ], SHOT ) ),
				...[ - 990, - 910, - 830, - 750 ].flatMap( ( u, k ) => [ hewn( onShot( u ), 40, [ 30, arrow( u ) + 190 - 44 * Math.max( 0, k - 1 ), 1.9, 0.5, 1.6 ], SHOT ), hewn( onShot( u ), 40, [ 48, arrow( u ) - 14, 4.4 - 0.7 * Math.max( 0, k - 1 ), 0.75, 1.8 ], SHOT + 90 ) ] ),
				...Array.from( { length: 13 }, ( _, k ) => ( { a: - 120 + 20 * k, great: Math.abs( k - 6 ) === 1 } ) ).map( ( { a, great } ) => hewn( outOf( onShot( 2050 ), SHOT + a + 180, 430 ), 40, great ? [ 104, 830, 1.25, 0.34, 1.75 ] : [ 74, 210 + 60 * Math.cos( a * Math.PI / 90 ), 1.2, 0.5, 1.7 ], SHOT + a + 90, { square: great ? 0.9 : 0.5, rough: 0.04 } ) ),
				...Array.from( { length: 15 }, ( _, k ) => - 126 + 18 * k ).map( ( a ) => hewn( outOf( onShot( 2050 ), SHOT + a + 180, 470 ), 40, [ 150, 120, 1.3, 0.3, 1.3 ], SHOT + a + 90 ) ),
				// the terrace in the sea: its three steps, the stairs up its southern side, the pier and the two pillars at the end of that, the stone and the round altar on the top, and the hill in the north
				...STEPS.map( ( [ half, high ] ) => hewn( TERRACE, - 280, [ half, 280 + high, 1, 0.95, 1.95 ], 0, SLAB ) ),
				...STEPS.flatMap( ( [ half, high ], k ) => { const low = k ? STEPS[ k - 1 ][ 1 ] : 10, long = k ? 300 : 380; return Array.from( { length: 12 }, ( _, q ) => hewn( outOf( TERRACE, 90, half + long * ( 1 - ( q + 0.5 ) / 10 ) ), - 280, [ 0.8 * long / 10, 280 + low + ( high - low ) * Math.min( 1, ( q + 1 ) / 10 ), ( 210 - 30 * k ) / ( 0.08 * long ), 0.92, 1.95 ], 0, SLAB ) ); } ),
				hewn( outOf( TERRACE, 90, 2040 ), - 280, [ 70, 296, 3.8, 0.9, 1.9 ], 90, SLAB ), ...[ - 1, 1 ].map( ( s ) => hewn( outOf( TERRACE, 90, 2270, 150 * s ), - 280, [ 58, 280 + 330, 1, 0.75, 1.9 ], 0, SLAB ) ),
				...[ 45, 135, 225, 315 ].map( ( a ) => hewn( outOf( TERRACE, a, 1310 * Math.SQRT2 ), - 280, [ 88, 280 + 330, 1, 0.72, 1.9 ], 0, SLAB ) ),
				hewn( TERRACE, - 280, [ 240, 280 + 486, 1, 0.93, 1.95 ], 0, { rough: 0.02, rock: SLAB.rock } ), hewn( outOf( TERRACE, - 90, 520 ), - 280, [ 46, 280 + 800, 2.7, 0.85, 1.9 ], 0, SLAB ),
				hewn( outOf( TERRACE, - 86, 2400 ), - 280, [ 445, 280 + 1260, 1.5, 0.05, 0.6 ], 12, { rough: 0.45, parts: WHOLE, rock: sound( 0.05, 1200, 3.2, 26 ) } ),
				// the bound one: the mountain, the tree, and he, with his hair and his arms drawn back to it
				hewn( TIED, 10, [ 1750, SEAT, 1, 0.62, 0.8 ], 0, { rough: 0.3, parts: WHOLE, rock: sound( 0.05, 900, 3.2, 22 ) } ),
				hewn( onTied( - 430 ), 10, [ 235, 1980, 1, 0.68, 1.4 ], TO, { rough: 0.16 } ), ...Array.from( { length: 7 }, ( _, k ) => hewn( outOf( onTied( - 430 ), 51 * k + 20, 300 ), 10, [ 105, 720 + 130 * Math.sin( 2.1 * k ), 2, 0.05, 0.1 ], 51 * k + 20 ) ),
				...Array.from( { length: 7 }, ( _, k ) => hewn( outOf( onTied( - 430 ), 51 * k, 125 ), 10, [ 135, 2280 + 300 * Math.sin( 2.6 * k + 1 ), 1.3, 0.24, 0.5 ], 51 * k + 90 ) ),
				...( [ [ - 40, 0, 235, 1190, 1.45, 0.5, 1.6 ], [ - 60, 330, 165, 1270, 1.2, 0.35, 1.5 ], [ - 60, - 330, 165, 1270, 1.2, 0.35, 1.5 ], [ 20, 0, 215, 1290, 2.1, 0.4, 1.4 ], [ 110, 0, 125, 1400, 1.1, 0.4, 1.4 ], [ 275, 0, 225, 1620, 1.05, 0.2, 1.6 ], [ 150, 0, 125, 1690, 1.1, 0.3, 1.5 ], [ 448, 0, 36, 1440, 1.5, 0.3, 1.4 ] ] as number[][] ).map( ( [ u, v, wide, y, ...rest ] ) => hewn( onTied( u, v ), 10, [ wide, y, ...rest ], TO + 90 ) ),
				...Array.from( { length: 7 }, ( _, k ) => hewn( onTied( 60 - 50 * k ), 10, [ 62, 1620 + 38 * k, 1.1, 0.3, 1.5 ], TO ) ),
				...[ - 1, 1 ].flatMap( ( s ) => Array.from( { length: 11 }, ( _, k ) => k / 10 ).map( ( t ) => hewn( onTied( - 90 - 610 * t, s * ( 455 - 60 * t - 330 * t ** 4 ) ), 10, [ 112 - 22 * t, 1200 - 430 * t, 1.15, 0.3, 1.5 ], TO ) ) ),
				...Array.from( { length: 15 }, ( _, k ) => k / 14 ).flatMap( ( t ) => [ hewn( onTied( 90 + 1010 * t, 210 + 130 * t ), 10, [ 158 - 44 * t, SEAT + 420 + 60 * Math.sin( Math.PI * Math.min( 1, 1.7 * t ) ) - 250 * t, 1.2, 0.25, 1.5 ], TO ), hewn( onTied( 90 + 600 * t, - 230 - 50 * t ), 10, [ 160 - 36 * t, SEAT + 430 + 330 * Math.sin( Math.PI * Math.min( 1, 0.86 * t ) ) - 240 * t ** 4, 1.2, 0.25, 1.5 ], TO ) ] ),
				hewn( onTied( 1150, 350 ), 10, [ 92, SEAT + 330, 1.4, 0.3, 1.4 ], TO + 90 ), hewn( onTied( 800, - 285 ), 10, [ 100, SEAT + 150, 1.9, 0.3, 1.4 ], TO ), hewn( onTied( 900, 325 ), 10, [ 48, SEAT + 440, 4.6, 0.1, 1.3 ], TO + 90, { rough: 0.02 } ),
				// the two mountains, what fills the valley between them, and the two hills in that
				...[ - 1, 1 ].flatMap( ( s ) => Array.from( { length: 13 }, ( _, k ) => hewn( inValley( - 2050 + 342 * k + 60 * Math.sin( 2 * k + s ), s * ( 1190 + 70 * Math.sin( 1.7 * k + 2 * s ) ) ), 20, [ 440, 1500 + 420 * Math.sin( 1.3 * k + 1.1 * s ) - 500 * Math.abs( k / 6 - 1 ) ** 3, 1.25, 0.06, 0.45 ], 8 + 14 * Math.sin( 3 * k ), { rough: 0.4, parts: WHOLE, rock: sound( 0.05, 1200, 3.2, 26 ) } ) ) ),
				hewn( VALLEY, 20, [ 880, LEVEL + 20, 2.3, 0.93, 1.9 ], 8, { square: 0.7, rough: 0.12, rock: sound( 0.04, 1600, 3.6, 28 ) } ),
				...[ [ - 760, - 90, 345, 250 ], [ 720, 80, 390, 300 ] ].map( ( [ u, v, wide, tall ] ) => hewn( inValley( u, v ), LEVEL - 20, [ wide, tall, 1.1, 0.66, 1.2 ], 8, { rough: 0.1 } ) ),
				// the country: the level ground it is on, its walls, a tower at each corner and two at each gate, the four ways, and the mountain in the middle, on a foot of its own
				hewn( COUNTRY, 20, [ 1490, 46, 1, 0.985, 1.9 ], 0, SLAB ), ...[ 0, 90, 180, 270 ].flatMap( ( a ) => [ ...[ - 1, 1 ].flatMap( ( s ) => [ hewn( outOf( COUNTRY, a, WALLS, s * 780 ), 30, [ 74, 250, 9, 0.62, 1.7 ], a + 90, SLAB ), hewn( outOf( COUNTRY, a, WALLS, s * 190 ), 30, [ 84, 390, 1, 0.68, 1.8 ], a, SLAB ) ] ), hewn( outOf( COUNTRY, a + 45, WALLS * Math.SQRT2 ), 30, [ 150, 430, 1, 0.62, 1.8 ], a, SLAB ), hewn( outOf( COUNTRY, a, 1160 ), 30, [ 44, 48, 17, 0.8, 1.8 ], a, SLAB ) ] ),
				hewn( COUNTRY, 30, [ 560, 130, 1, 0.9, 1.8 ], 0, { rough: 0.05 } ), hewn( COUNTRY, 30, [ 350, 1080, 1.15, 0.08, 0.35 ], 35, { rough: 0.35, parts: WHOLE, rock: sound( 0.05, 1200, 3.4, 26 ) } ),
				// the earth that grows: mound beside mound, and smaller ones that swell out of their sides; two that the water carried off; and the mountain that was cut open
				...Array.from( { length: 61 }, ( _, k ) => k / 60 ).filter( ( t ) => Math.abs( t - 0.5 ) > 0.065 ).flatMap( ( t, k ) => { const grown = ( 1 - 2 * Math.abs( t - 0.5 ) ) ** 0.8, wide = 175 + 215 * grown, high = 110 + 330 * grown, a = - 68 + 140 * t, at = DAM( t ); return [ hewn( at, - 230, [ wide, 230 + high * ( 1 + 0.12 * Math.sin( 2.4 * k ) ), 1.05, 0.04, 1.6 ], a, { rough: 0.03 } ), ...[ - 1, 1 ].map( ( s ) => hewn( outOf( at, a + 25 * Math.sin( 3.7 * k ), s * ( 0.72 + 0.14 * Math.sin( 5 * k + s ) ) * wide ), - 230, [ ( 0.44 + 0.12 * Math.sin( 4.1 * k + s ) ) * wide, 230 + ( 0.52 + 0.14 * Math.sin( 2.9 * k + 2 * s ) ) * high, 1, 0.04, 1.65 ], a, { rough: 0.03 } ) ) ]; } ),
				hewn( outOf( DAM( 0.5 ), 40, 620 ), - 230, [ 260, 330, 1.3, 0.1, 1.6 ], 70, { rough: 0.05 } ), hewn( outOf( DAM( 0.49 ), - 30, 1050 ), - 230, [ 190, 285, 1.4, 0.1, 1.6 ], 20, { rough: 0.05 } ),
				hewn( SPLIT, 0, [ 445, 1480, 1.35, 0.14, 0.95 ], 40, { rough: 0.14, rock: sound( 0.03, 3000, 5, 34 ) } ),
				// what is left of the prince: his head, sunk in to the nose, with his cap on it; one hand stretched up, and one that clawed the ground; his breast; his thighs; his teeth
				...( [ [ 0, 0, 430, 600, 1.12, 0.15, 1.75 ], [ 400, 0, 74, 390, 2, 0.15, 1.2 ], [ 455, 0, 92, 250, 1.1, 0.2, 1.5 ], [ - 30, 425, 60, 380, 1.9, 0.3, 1.5 ], [ - 30, - 425, 60, 380, 1.9, 0.3, 1.5 ] ] as number[][] ).map( ( [ u, v, wide, y, ...rest ] ) => hewn( outOf( HEAD, 150, u, v ), 60, [ wide, y, ...rest ], 150 ) ),
				hewn( outOf( HEAD, 150, - 70 ), 60, [ 135, 760, 1.05, 0.2, 1.75 ], 240 ), hewn( outOf( HEAD, 150, - 70 ), 60, [ 36, 690, 7.4, 0.8, 1.8 ], 240 ), hewn( outOf( HEAD, 150, 300 ), 60, [ 84, 455, 3.6, 0.3, 1.4 ], 240 ),
				hewn( RAISED_HAND, 60, [ 112, 500, 2.75, 0.55, 1.6 ], 290 ), ...[ [ - 228, 830 ], [ - 76, 990 ], [ 76, 1040 ], [ 228, 930 ] ].map( ( [ v, y ] ) => hewn( outOf( RAISED_HAND, 200, 0, v ), 60, [ 60, y, 1.1, 0.5, 1.75 ], 200 ) ), ...[ 0, 1, 2, 3 ].map( ( k ) => hewn( outOf( RAISED_HAND, 200, 60 + 34 * k, 330 + 42 * k ), 60, [ 74, 430 + 70 * k, 1.1, 0.4, 1.7 ], 200 ) ),
				hewn( outOf( CLAWING, 130, 60 ), 60, [ 290, 320, 1.05, 0.25, 1.6 ], 130 ), ...[ - 46, - 23, 0, 23, 62 ].flatMap( ( turn, f ) => Array.from( { length: 12 }, ( _, k ) => k / 11 ).map( ( t ) => hewn( outOf( CLAWING, 130 + turn, 230 + ( f === 4 ? 520 : 760 - 5 * turn * turn / 40 ) * t ), 60, [ 74 - 22 * t, 290 + 190 * Math.sin( Math.PI * Math.min( 1, 0.12 + 0.95 * t ) ) - 300 * t ** 3, 1.2, 0.2, 1.6 ], 130 + turn ) ) ),
				hewn( BREAST, 60, [ 445, 330, 1.5, 0.4, 1.4 ], 60, { rough: 0.08 } ), ...[ - 1, 1 ].flatMap( ( s ) => [ hewn( outOf( BREAST, 60, 90, s * 250 ), 60, [ 270, 450, 1.1, 0.1, 1.5 ], 60 ), ...[ 0, 1, 2, 3 ].map( ( k ) => hewn( outOf( BREAST, 60, - 160 - 130 * k, s * 270 ), 60, [ 42, 330 - 45 * k, 5.6 - 0.7 * k, 0.1, 1.4 ], 150 + 12 * s ) ) ] ),
				...THIGHS.flatMap( ( [ at, way ] ) => [ ...Array.from( { length: 12 }, ( _, k ) => hewn( outOf( at, way, - 640 + 116 * k ), 60, [ 235 - 7 * k, 390 - 11 * k, 1.7, 0.05, 1.5 ], way ) ), ...[ 0, 1, 2 ].map( ( k ) => hewn( outOf( at, way, 800 + 110 * k ), 60, [ 92, 205, 1.3, 0.1, 1.5 ], way ) ), ...[ - 1, 1 ].map( ( s ) => hewn( outOf( at, way, 1130, 80 * s ), 60, [ 128, 285, 1, 0.1, 1.6 ], way ) ) ] ),
				...Array.from( { length: 13 }, ( _, k ) => - 78 + 13 * k ).map( ( a, k ) => hewn( outOf( ofPrince( 250, - 2050 ), a - 60, 480 ), 60, [ k === 3 || k === 9 ? 50 : 58, k === 3 || k === 9 ? 300 : 200 - 24 * Math.cos( a * Math.PI / 60 ), 1, k === 3 || k === 9 ? 0.1 : 0.55, 1.7 ], a - 60, { square: 0.7, rough: 0.04 } ) ),
				// the rest of the dragons' horns
				...[ - 1, 1 ].flatMap( ( s ) => [ - 1, 1 ].flatMap( ( v ) => HORN.slice( 1 ).map( ( part ) => horn( s, v, part ) ) ) ),
				// ( the ninth nine, last in the list for the same reason ) the flower on the one that stands: five petals and five within them, and the ridge that is the only way up
				...PETALS.flatMap( ( [ a, tall ] ) => [ hewn( outOf( CUT, a, 690 ), STANDING - 60, [ 135, 60 + tall, 2.5, 0.05, 0.7 ], a + 90, { rough: 0.07 } ), hewn( outOf( CUT, a + 36, 500 ), STANDING - 60, [ 105, 60 + 0.55 * tall, 2.3, 0.05, 0.7 ], a + 126, { rough: 0.07 } ) ] ), hewn( outOf( CUT, 20, 560 ), 0, [ 470, STANDING - 70, 1.1, 0.95, 1.9 ], 110, SLAB ),
				...Array.from( { length: 17 }, ( _, k ) => hewn( outOf( CUT, 110, 880 + 92 * k, 26 * Math.sin( 0.9 * k ) ), 0, [ 62, STANDING - 20 - 113 * k, 1.7, 0.5, 1.5 ], 110, { rough: 0.1 } ) ),
				// the one that lies, the spurs that run down from it on either side, and the cliff below its hip that is like the leaves of a book; and the nine barns, each with its lid
				...RECLINED.flatMap( ( [ u, v, wide, tall, long ] ) => ( wide > 445 ? [ 445 - wide, wide - 445 ] : [ 0 ] ).map( ( beside ) => hewn( onRest( u + 0.6 * beside, v + beside ), - 60, [ Math.min( 445, wide ), 60 + tall, long * wide / Math.min( 445, wide ), 0.22, 1.25 ], 2, WORN ) ) ),
				...Array.from( { length: 15 }, ( _, k ) => { const [ u, , wide, tall ] = RECLINED[ 1 + Math.floor( k / 2 ) ], s = k & 1 ? 1 : - 1; return hewn( onRest( u + 130 * Math.sin( 2.6 * k ), s * ( 0.8 * wide + 60 ) ), - 60, [ 125, 60 + 0.52 * tall, 2.7, 0.08, 0.3 ], 92 + 22 * Math.sin( 1.9 * k ), WORN ); } ),
				...Array.from( { length: 10 }, ( _, k ) => hewn( onRest( - 20 + 62 * k, 430 + 22 * Math.sin( 2.1 * k ) ), - 60, [ 30, 700 + 70 * Math.sin( 1.7 * k ) - 5 * ( k - 5 ) ** 2, 6, 0.4, 1.5 ], 92, { rough: 0.05, rock: sound( 0.02, 3000, 7, 20 ) } ) ),
				...NINE_BARNS.flatMap( ( [ x, z, wide, tall ] ) => { const at: Place = [ BARNS[ 0 ] + x, BARNS[ 1 ] + z ]; return [ hewn( at, 10, [ 1.18 * wide, tall, 1, 0.97, 1.9 ], 0, { rough: 0.03, rock: SLAB.rock } ), hewn( at, 10, [ 1.16 * wide, tall + 0.95 * wide, 1, 0.02, 0.9 ], 0, { rough: 0.03, rock: SLAB.rock } ) ]; } ),
				// those that walk: each is steep before and long behind
				...SEVEN.flatMap( ( { u, v, tall } ) => [ [ 150, 1, 1, 0.34, 1.5 ], [ - 50, 0.8, 1, 0.25, 1.2 ], [ - 240, 0.56, 0.85, 0.15, 0.8 ], [ - 420, 0.32, 0.7, 0.1, 0.3 ] ].map( ( [ on, high, wide, blunt, bulge ] ) => hewn( onWay( u + on, v ), - 60, [ Math.min( 445, 90 + 0.16 * tall ) * wide, 60 + high * tall, 1.5, blunt, bulge ], GOING + 90, { ...WORN, rough: 0.24 } ) ) ),
				// the one that flies: its neck, its head and its beak, its tail, and of each wing what carries the feathers and the feathers
				...( [ [ 560, 0, - 60, 240, 1700, 1.3, 0.35, 1.5 ], [ 800, 0, - 60, 190, 1900, 1.3, 0.4, 1.5 ], [ 1010, 0, - 60, 190, 2080, 1.3, 0.36, 1.6 ], [ 1180, 0, 1560, 165, 640, 1.3, 0.1, 1.7 ], [ 1400, 0, - 60, 120, 1720, 2, 0.16, 0.5 ], [ 1040, 0, 1900, 62, 460, 2.8, 0.1, 0.6 ] ] as number[][] ).map( ( [ u, v, foot, ...rest ] ) => hewn( onWing( u, v ), foot, rest, 90, { ...WORN, rough: 0.14, parts: BUILT } ) ),
				...[ - 26, - 13, 0, 13, 26 ].flatMap( ( turn ) => [ [ 980, 1050 ], [ 1260, 800 ], [ 1540, 560 ], [ 1800, 330 ] ].map( ( [ far, y ] ) => hewn( outOf( FLYING, 270 + turn, far ), 20, [ 96, y - 2.2 * Math.abs( turn ), 2.3, 0.35, 1.4 ], 270 + turn, { rough: 0.1 } ) ) ),
				...[ - 1, 1 ].flatMap( ( s ) => FEATHERS.flatMap( ( { u, v, tall }, k ) => [
					hewn( onWing( u - 60, s * v ), - 60, [ 250 - 9 * k, 60 + 0.74 * tall, 1.3, 0.45, 1.4 ], 0, WORN ), hewn( onWing( u - 420, s * ( v + 40 ) ), - 60, [ 190 - 6 * k, 60 + 0.5 * tall, 1.3, 0.3, 1.1 ], 0, WORN ),
					...[ [ 0, 1, 3.4 ], [ 330, 0.7, 3.2 ], [ 640, 0.44, 2.8 ] ].map( ( [ back, high, long ] ) => hewn( onWing( u - back, s * ( v + 0.12 * back ) ), - 60 + 0.4 * high * tall, [ 98, 0.6 * high * tall, long, 0.3, 1.3 ], 90 - 7 * s, { ...WORN, rough: 0.16, parts: { wide: 0.6, hold: 0.24, differ: 0.16, cleft: 0.12 } } ) ),
				] ) ),
				// the high ground that the river comes over, the two towers of the gate with a lesser one beside each, and the two stones
				hewn( [ HORSESHOE[ 0 ], HORSESHOE[ 1 ] - 520 ], 10, [ 1080, 372, 1.45, 0.94, 1.9 ], 90, { square: 0.8, rough: 0.12, rock: sound( 0.03, 2000, 4.5, 30 ) } ),
				...[ - 1, 1 ].flatMap( ( s ) => [ hewn( [ HORSESHOE[ 0 ] + 345 * s, HORSESHOE[ 1 ] + 880 ], - 40, [ 165, 1060, 1.25, 0.66, 1.7 ], 90, SLAB ), hewn( [ HORSESHOE[ 0 ] + 640 * s, HORSESHOE[ 1 ] + 860 ], - 40, [ 120, 680, 1.2, 0.66, 1.7 ], 90, SLAB ) ] ),
				hewn( [ HORSESHOE[ 0 ], HORSESHOE[ 1 ] + 1560 ], - 60, [ 84, 250, 2.4, 0.3, 1.5 ], 90 ), hewn( [ HORSESHOE[ 0 ] + 30, HORSESHOE[ 1 ] + 2080 ], - 60, [ 58, 170, 2.4, 0.3, 1.5 ], 90 ),
				// the island under way: its hull, the peaks that it took along, the wave before it and the crumbs behind
				...Array.from( { length: 21 }, ( _, k ) => - 1260 + 128 * k ).map( ( u ) => hewn( onDeck( u ), - 175, [ 150, 175 + 130 + 70 * Math.max( 0, u / 1300 ) ** 2, Math.max( 1, beam( u ) / 150 ), 0.95, 1.9 ], BOUND_FOR + 90, { ...SLAB, rough: 0.05 } ) ),
				...( [ [ - 850, 60, 170, 560 ], [ - 560, - 220, 190, 830 ], [ - 480, 240, 150, 640 ], [ - 150, - 20, 250, 1190 ], [ 190, 270, 165, 770 ], [ 230, - 240, 185, 980 ], [ 570, 50, 195, 880 ], [ 830, - 70, 110, 520 ], [ - 830, - 270, 105, 430 ] ] as number[][] ).map( ( [ u, v, wide, tall ], k ) => hewn( onDeck( u, v ), 60, [ wide, 70 + tall, 1.15, 0.2, 0.8 ], 50 * k, { rough: 0.28, parts: WHOLE, rock: sound( 0.05, 900, 3.4, 18 ) } ) ),
				...[ - 1, 1 ].flatMap( ( s ) => Array.from( { length: 18 }, ( _, k ) => hewn( onDeck( 1330 - 168 * k, s * ( 150 + 88 * k ) ), - 175, [ 84, 175 + 210 * 0.9 ** k, 3, 0.16, 1 ], BOUND_FOR - 27.6 * s, { rough: 0.08 } ) ) ),
				...Array.from( { length: 11 }, ( _, k ) => hewn( onDeck( - 1480 - 175 * k, 75 * Math.sin( 1.9 * k ) ), - 175, [ 92 - 4 * k, 175 + 95 - 7 * k, 1.3, 0.3, 1 ], 70 * k, { rough: 0.3 } ) ),
				// the three birds: the body, the breast, the neck, the head, the beak and the crest, the wings and the tail
				...PERCHES.flatMap( ( { at, top, way, wings } ) => { const on = ( u: number, v: number ): Place => outOf( at, way, u - 110, v ), part = ( [ u, v, foot, wide, tall, long = 1, blunt = 0.1, bulge = 1.6, turn = 0 ]: number[] ): Bodies => hewn( on( u, v ), top + foot, [ wide, tall, long, blunt, bulge ], way + turn, { rough: 0.04 } ); return [
					...[ [ - 40, 0, - 40, 165, 340, 2, 0.05, 1.7 ], [ 130, 0, - 40, 150, 440, 1.1, 0.1, 1.7 ], [ 190, 0, 150, 84, 390, 1.15, 0.3, 1.6 ], [ 230, 0, 300, 68, 330, 1.35, 0.35, 1.6 ], [ 310, 0, 440, 116, 260, 1.2, 0.05, 1.8 ], [ 430, 0, 475, 70, 150, 1.5, 0.1, 1.3 ], [ 540, 0, 470, 50, 96, 2.3, 0.06, 0.9 ], [ 215, 0, 560, 36, 260, 1.8, 0.1, 0.7 ], [ 130, 0, 480, 34, 240, 1.8, 0.1, 0.7 ] ].map( part ),
					...[ - 1, 1 ].flatMap( ( s ) => wings === 0 ? [ 560, 800, 960, 1070, 1130, 1130, 1040, 860 ].map( ( y, k ) => part( [ - 20 - 18 * k, s * ( 120 + 62 * k ), 60 + 62 * k, 52, y - 60 - 62 * k, 1.3, 0.3, 1.1, - 6 * s ] ) )
						: wings === 1 ? [ ...Array.from( { length: 12 }, ( _, k ) => part( [ 110 + 90 * Math.sin( 0.26 * k ) - 200 - ( k & 1 ? 30 : 0 ), s * ( 110 + 62 * k ), 180 + 21 * k, 60, 184 - 4 * k, ( 205 - 7 * k + ( k & 1 ? 30 : 0 ) ) / 60, 0.66, 1.8 ] ) ), ...[ 84, 100, 116, 132, 148 ].map( ( a ) => hewn( outOf( on( 40, s * 690 ), way + a * s, 200 ), top + 420, [ 48, 124, 4.3, 0.34, 1.5 ], way + a * s, { rough: 0.04 } ) ) ]
							: [ [ - 110, 150 * s, - 40, 84, 400, 3.4, 0.15, 1.6, 4 * s ], [ - 320, 104 * s, - 40, 58, 300, 4, 0.15, 1.5, 6 * s ] ].map( part ) ),
					...( wings === 2 ? [ - 2, - 1, 0, 1, 2 ].flatMap( ( j ) => fold( on, [ [ - 230, 26 * j, top + 250 - 20 * Math.abs( j ) ], [ - 400, 40 * j, top + 60 ], [ - 470, 50 * j, top - 130 ], [ - 560, 64 * j, top - 620 - 70 * Math.abs( j ) ] ], 38 ) ) : [ - 24, - 12, 0, 12, 24 ].map( ( turn ) => hewn( outOf( on( 0, 0 ), way + 180 + turn, 460 ), top + 80, [ 54, 120, 4.6, 0.5, 1.5 ], way + turn, { rough: 0.04 } ) ) ),
				]; } ),
				// her mountain; she: her hips, her breast and her shoulders in the robe, her knees before her, her head with the nose and the knot of hair, and the step where the sash is
				hewn( BURNT_ONE, 200, [ 445, ON_TOP - 200, 1, 0.88, 1.85 ], 0, { rough: 0.16, parts: BUILT } ), ...Array.from( { length: 7 }, ( _, k ) => hewn( outOf( BURNT_ONE, 51 * k + 20, 440 ), 200, [ 400, ON_TOP - 200 - 14 * ( k % 3 ), 1, 0.86, 1.8 ], 51 * k, { rough: 0.18, parts: BUILT } ) ),
				...( [ [ - 110, 0, - 20, 300, 430, 1.1, 0.2, 1.6 ], [ - 70, 0, - 20, 205, 830, 1.25, 0.25, 1.5, 90 ], [ - 60, 158, 480, 105, 265, 1, 0.05, 1.8 ], [ - 60, - 158, 480, 105, 265, 1, 0.05, 1.8 ], [ - 70, 0, 380, 245, 150, 1.2, 0.86, 1.9, 90 ], [ 170, 105, - 20, 175, 345, 1.75, 0.3, 1.9 ], [ 170, - 105, - 20, 175, 345, 1.75, 0.3, 1.9 ],
					[ - 30, 0, 720, 128, 345, 1.1, 0.5, 1.9 ], [ 104, 0, 900, 17, 80, 1.3, 0.1, 0.9 ], [ - 92, 0, 1000, 80, 138, 1, 0.5, 1.9 ] ] as number[][] ).map( ( [ u, v, foot, wide, tall, long, blunt, bulge, turn = 0 ] ) => hewn( onHer( u, v ), ON_TOP + foot, [ wide, tall, long, blunt, bulge ], 62 + turn, { rough: 0.03 } ) ),
				// ( the edges of the robe, one laid over the other; her hair down her back; the upper arms, and the left one down to her knee )
				...[ - 1, 1 ].flatMap( ( s ) => [ fold( onHer, [ [ - 30, 118 * s, ON_TOP + 790 ], [ 52, 40 * s, ON_TOP + 705 ], [ 84, - 52 * s, ON_TOP + 600 + 12 * s ] ], 24, 30 ) ].flat() ),
				...Array.from( { length: 7 }, ( _, k ) => k - 3 ).flatMap( ( j ) => fold( onHer, [ [ - 100, 22 * j, ON_TOP + 1046 - 7 * j * j ], [ - 190, 32 * j, ON_TOP + 860 - 9 * j * j ], [ - 262, 40 * j, ON_TOP + 610 ], [ - 372, 56 * j, ON_TOP + 330 ], [ - 520, 78 * j, ON_TOP + 130 ], [ - 680, 92 * j + 20 * Math.sin( 2 * j ), ON_TOP + 60 ] ].map( ( [ u, v, y ] ) => [ u, v, y + ( j & 1 ? 18 : 0 ) ] ), 27, 40 ) ),
				...fold( onHer, [ [ - 55, 215, ON_TOP + 745 ], [ 60, 275, ON_TOP + 760 ], [ 150, 300, ON_TOP + 790 ] ], 62, 50, 260 ), ...fold( onHer, [ [ - 55, - 215, ON_TOP + 740 ], [ - 15, - 300, ON_TOP + 560 ], [ 90, - 290, ON_TOP + 460 ], [ 230, - 205, ON_TOP + 395 ] ], 60, 50, 260 ),
				// the sleeve that she holds up before her face, fold by fold from her elbow over her hand, down to her knees; that of the left arm; and the robe, that lies round her and falls over the edge before and behind her
				...Array.from( { length: 10 }, ( _, k ) => { const t = k / 9; return hewn( onHer( 150 + 66 * t + ( k & 1 ? 20 : - 12 ), 345 - 350 * t ), ON_TOP - 20, [ 37 + 7 * Math.sin( 2.3 * k ), 20 + 775 + 215 * Math.sin( 1.7 * t ) + ( k & 1 ? 12 : 0 ), 1.25, 0.7, 1.8 ], 62, { rough: 0.03 } ); } ),
				...Array.from( { length: 10 }, ( _, k ) => { const t = k / 9; return hewn( onHer( - 40 + 250 * t, - 350 + 90 * t * t + ( k & 1 ? 14 : - 8 ) ), ON_TOP - 20, [ 29, 20 + 530 - 150 * t, 1.5, 0.7, 1.8 ], 152, { rough: 0.02 } ); } ),
				...Array.from( { length: 40 }, ( _, k ) => 9 * k ).flatMap( ( a ) => { const before = Math.abs( a - 180 ) > 108, far = before || Math.abs( a - 180 ) < 40 ? 915 - 50 * Math.abs( Math.sin( 2.7 * a ) ) : 640; return fold( ( u, v ) => outOf( BURNT_ONE, 62 + a + 2.2 * Math.sin( 0.011 * u + a ), u, v ), [ 330, 420, 560, 700, 770, 830, 880, 915 ].filter( ( r ) => r <= far ).map( ( r ) => [ r, 0, ON_TOP + robe( r ) + ( before ? 60 * Math.max( 0, 1 - ( r - 330 ) / 260 ) : 0 ) + ( a % 18 ? 20 : 0 ) ] ), 52, 62 ); } ),
				// the field: the canopy, tier by tier, with its knob; nine drums to dance on; and the mountain round its southern side, like a half ring of jade
				hewn( JOY, 0, [ 2050, 300, 1, 0.97, 1.9 ], 0, { rough: 0.1 } ), ...TIERS.flatMap( ( [ wide, y ], q ) => [ hewn( JOY, 200, [ 1.1 * wide, y - 200, 1, 0.9, 1.9 ], 0, { rough: 0.02 } ), ...Array.from( { length: 10 }, ( _, k ) => hewn( outOf( JOY, 36 * k + 18 * q, 0.9 * wide ), 200, [ 0.31 * wide, y - 232, 1, 0.55, 1.7 ], 0, { rough: 0.02 } ) ) ] ), hewn( JOY, 200, [ 84, 1430, 1, 0.1, 1.4 ], 0, { rough: 0.02 } ),
				...Array.from( { length: 9 }, ( _, k ) => hewn( outOf( JOY, 180 + 22.5 * k, 1080 ), 200, [ 158, 440 - 26 * k, 1, 0.95, 1.9 ], 0, { rough: 0.02 } ) ),
				...Array.from( { length: 19 }, ( _, k ) => 18 + 8 * k ).map( ( a ) => hewn( outOf( JOY, a, 1560 ), 200, [ 140, 680, 1.75, 0.94, 1.9 ], a, { square: 0.9, rough: 0.03, rock: SLAB.rock } ) ),
				// ( the last six, last in the list for the same reason ) his hands: where the one lies against the other, the palms, the heels of the hands, the fingers joint by joint, the thumbs; the arms, and round each wrist the yellow snake
				...[ [ 330, 270, 1290 ], [ 480, 190, 1330 ], [ - 440, 240, 1320 ] ].map( ( [ u, wide, top ] ) => hewn( onHands( u ), 60, [ wide, top - 60, 1.1, 0.88, 1.9 ], HELD_OUT, { rough: 0.04 } ) ),
				...[ - 1, 1 ].flatMap( ( s ) => [
					hewn( onHands( - 120, 330 * s ), 60, [ 445, PALM - 60, 1.15, 0.9, 1.9 ], HELD_OUT, { rough: 0.04 } ), hewn( onHands( 130, 470 * s ), 60, [ 420, PALM - 60, 1, 0.9, 1.9 ], HELD_OUT, { rough: 0.04 } ), hewn( onHands( - 560, 300 * s ), 60, [ 285, PALM - 20, 1.3, 0.5, 1.8 ], HELD_OUT, { rough: 0.05 } ),
					...FINGERS.flatMap( ( [ on, tall ], k ) => ( [ [ 130, 0.1, 122 ], [ 105, 0.46, 116 ], [ 30, 0.77, 107 ], [ - 70, 1, 94 ] ] as number[][] ).map( ( [ out, up, wide ] ) => hewn( onHands( on + out, s * ( 122 + 236 * k ) ), PALM - 500, [ wide, 500 + up * tall, 1.25, 0.35, 1.9 ], HELD_OUT, { rough: 0.03 } ) ) ),
					...( [ [ - 430, 740, 200, 90 ], [ - 270, 870, 172, 230 ], [ - 90, 925, 150, 350 ], [ 90, 905, 128, 420 ], [ 205, 860, 105, 440 ] ] as number[][] ).map( ( [ u, v, wide, up ] ) => hewn( onHands( u, v * s ), 60, [ wide, PALM - 60 + up, 1.1, 0.35, 1.85 ], HELD_OUT - 20 * s, { rough: 0.03 } ) ),
					...Array.from( { length: 21 }, ( _, k ) => 720 + 135 * k ).map( ( back ) => { const { y, wide } = armAt( back ); return hewn( onHands( - back, s * ( 320 + 0.13 * ( back - 700 ) ) ), 40, [ wide, y - 40, 1.5, 0.3, 1.8 ], HELD_OUT - 7 * s, { rough: 0.03 } ); } ),
					...[ 900, 1075 ].flatMap( ( back ) => { const { y, wide } = armAt( back ); return fold( onHands, Array.from( { length: 13 }, ( _, k ) => { const a = Math.PI * ( k / 12 ), v = 0.98 * wide * Math.cos( a ); return [ - back - 60 * k / 12, s * ( 345 + v ), 60 + y * ( 0.42 + 0.58 * Math.sin( a ) ** 0.6 ) ]; } ), 54, 46, 300 ); } ),
				] ),
				// the ring of jade, its foot, and the three steps that it all stands on
				{ ...hewn( JADE_RING, 30, [ 0.17 * ROUND_ONE.out, ROUND_ONE.mid + ROUND_ONE.out - 30, 7.7, 0.12, 1.55 ], 90, { square: 0.3, rough: 0.02, rock: sound( 0.02, 3600, 7, 30 ) } ) }, hewn( JADE_RING, 30, [ 225, ROUND_ONE.foot - 30, 3.4, 0.96, 1.9 ], 90, SLAB ),
				...[ [ 860, 70 ], [ 700, 118 ], [ 540, 166 ] ].flatMap( ( [ far, top ] ) => [ hewn( JADE_RING, - 150, [ 440, 150 + top, 1, 0.96, 1.9 ], 0, { rough: 0.02 } ), ...Array.from( { length: 12 }, ( _, k ) => hewn( outOf( JADE_RING, 30 * k, far - 260 ), - 150, [ 320, 150 + top, 1, 0.96, 1.9 ], 30 * k, { rough: 0.02 } ) ) ] ),
				// the mountain that stands on its top: what was its foot is above, uneven; the crane, part by part; the horn and the five tails
				hewn( ODD, 30, [ 440, UPSIDE.top - 30, 1, 0.9, 1.8 ], 0, { rough: 0.12 } ), ...Array.from( { length: 9 }, ( _, k ) => hewn( outOf( ODD, 40 * k, 390 + 40 * Math.sin( 2.3 * k ) ), 30, [ 300, UPSIDE.top - 60 + 70 * Math.sin( 1.7 * k ), 1, 0.8, 1.7 ], 40 * k, { rough: 0.16, parts: WHOLE } ) ), ...Array.from( { length: 6 }, ( _, k ) => hewn( outOf( ODD, 61 * k + 15, 120 + 300 * ( k & 1 ) ), UPSIDE.top - 60, [ 74, 150 + 90 * Math.sin( 2.9 * k ), 1.3, 0.1, 0.4 ], 50 * k, { rough: 0.2 } ) ),
				...( [ [ 0, 0, 30, 60, 760, 1, 0.9, 1.9 ], [ - 20, 0, 30, 185, 1010, 1.75, 0.2, 1.75 ], [ 190, 0, 30, 120, 1030, 1.3, 0.25, 1.75 ], [ 285, 0, 30, 70, 1190, 1.2, 0.3, 1.75 ], [ 320, 0, 30, 58, 1370, 1.2, 0.35, 1.8 ], [ 360, 0, 30, 74, 1485, 1.3, 0.3, 1.85 ], [ 470, 0, 30, 58, 1462, 1.6, 0.4, 1.5 ], [ 590, 0, 30, 42, 1440, 2.4, 0.3, 1.3 ], [ 310, 0, 1420, 30, 170, 1.6, 0.1, 0.6 ], [ - 330, 0, 30, 104, 900, 1.6, 0.35, 1.6 ], [ - 480, 0, 30, 84, 830, 1.5, 0.35, 1.5 ], [ - 40, 130, 30, 70, 950, 3.2, 0.35, 1.7, 5 ], [ - 40, - 130, 30, 70, 950, 3.2, 0.35, 1.7, - 5 ] ] as number[][] ).map( ( [ u, v, foot, wide, tall, long, blunt, bulge, turn = 0 ] ) => hewn( onCrane( u, v ), foot, [ wide, tall, long, blunt, bulge ], LOOKS_OUT + turn, { rough: 0.03 } ) ),
				...Array.from( { length: 7 }, ( _, k ) => hewn( outOf( ONE_HORN, - 30, 46 * k + 5 * k * k ), 20, [ 150 - 16 * k, 260 + 130 * k + 9 * k * k, 1.2, 0.2, 1.5 ], - 30, { rough: 0.04 } ) ),
				...[ - 2, - 1, 0, 1, 2 ].flatMap( ( j ) => Array.from( { length: 11 }, ( _, k ) => { const t = k / 10; return hewn( outOf( RUMP, 180 + 21 * j + 16 * t * Math.sign( j ), 130 + 600 * t ), 20, [ 84 - 52 * t, 170 + 900 * t ** 1.7 * ( 1 - 0.11 * Math.abs( j ) ), 1.5, 0.3, 1.6 ], 180 + 21 * j, { rough: 0.04 } ); } ) ), hewn( RUMP, 20, [ 260, 230, 1.5, 0.3, 1.7 ], 0, WORN ),
				// the ten steps, and on the highest ten stones about one; the two snakes, with their heads
				...TIERED.flatMap( ( { far, top }, k ) => far > 420 ? Array.from( { length: Math.ceil( 2 * Math.PI * ( far - 300 ) / 230 ) + 2 }, ( _, n, many = Math.ceil( 2 * Math.PI * ( far - 300 ) / 230 ) + 2 ) => hewn( outOf( TEN_STEPS, 360 * ( n + 0.37 * k ) / many, far - 310 + 9 * Math.sin( 2.7 * n + k ) ), 200, [ 385, top - 200, 1, 0.96, 1.9 ], 50 * n, { rough: 0.04 } ) ) : [ hewn( TEN_STEPS, 200, [ 1.2 * far, top - 200, 1, 0.96, 1.9 ], 30 * k, { rough: 0.04 } ) ] ),
				hewn( TEN_STEPS, 1900, [ 42, 420, 1, 0.3, 1.6 ], 0, { rough: 0.04 } ), ...Array.from( { length: 10 }, ( _, k ) => hewn( outOf( TEN_STEPS, 36 * k + 18, 185 ), 1900, [ 24, 210, 1, 0.5, 1.7 ], 36 * k, { rough: 0.04 } ) ),
				...[ 0, 180 ].flatMap( ( turn ) => { const on = ( u: number, v: number ): Place => outOf( TEN_STEPS, CROSSED + turn, u, v ); return [ ...fold( on, SNAKE, 104, 50, 300 ), ...( [ [ 2160, 50, 260, 195, 272, 1.25, 0.4, 1.85 ], [ 2330, 50, 260, 155, 235, 1.3, 0.4, 1.8 ], [ 2465, 50, 260, 102, 190, 1.5, 0.35, 1.7 ], [ 2265, 162, 430, 44, 150, 1.5, 0.5, 1.85 ], [ 2265, - 62, 430, 44, 150, 1.5, 0.5, 1.85 ] ] as number[][] ).map( ( [ u, v, foot, ...rest ] ) => hewn( on( u, v ), foot, rest, CROSSED + turn, { rough: 0.03 } ) ) ]; } ),
				// the arch, stone by stone, and under it the heaps: each a snake that lies round and round, with its head on top
				...Array.from( { length: 23 }, ( _, k ) => - 1040 + 94.5 * k ).map( ( u, k ) => hewn( onArch( u, 16 * Math.sin( 2.1 * k ) ), ON_SAND - 120, [ 132 + 56 * ( Math.abs( u ) / 1040 ) ** 3, 120 + ARCH.high * Math.sqrt( 1 - ( u / 1110 ) ** 2 ) * ( 1 + 0.035 * Math.sin( 3.1 * k ) ), 1.1, 0.5, 1.85 ], - 12, { rough: 0.1, parts: BUILT } ) ),
				...HEAPS.flatMap( ( [ u, v, wide ], h ) => { const turns = 3.1, n = 64, body = wide / 6.6, line = Array.from( { length: n + 1 }, ( _, k ) => { const t = k / n, a = 2 * Math.PI * turns * ( 1 - ( 1 - t ) ** 1.6 ) + h, r = ( wide - body ) * ( 1 - 0.8 * t ); return [ u + r * Math.cos( a ), v + r * Math.sin( a ), ON_SAND + 1.5 * body + 0.5 * wide * t ]; } ), [ a, b, y ] = line[ n ]; return [ ...fold( onArch, line, body, 1.1 * body, 1.5 * body + 60 ), hewn( onArch( a + 0.9 * body, b ), y - 90, [ 1.15 * body, 90 + 0.35 * body, 1.9, 0.5, 1.8 ], 50 * h, { rough: 0.03 } ) ]; } ),
				// the mountain between the two lords; the square mound with its three steps and the round one; the beasts two by two and the gate before them, and a gate in the north
				...( [ [ 0, 0, 300, 1120 ], [ 40, - 390, 260, 890 ], [ - 30, 400, 270, 960 ], [ 20, - 720, 200, 610 ], [ 0, 740, 210, 680 ] ] as number[][] ).map( ( [ u, v, wide, tall ] ) => hewn( onWayTo( u, v ), - 20, [ wide, 20 + tall, 1.1, 0.25, 1.1 ], 0, { ...WORN, rough: 0.28 } ) ),
				...[ [ 350, 150 ], [ 255, 285 ], [ 160, 415 ] ].flatMap( ( [ wide, top ] ) => [ hewn( onWayTo( 690 ), - 20, [ wide, 70 + top, 1, 0.97, 1.9 ], 0, { ...SLAB, rough: 0.01 } ), hewn( onWayTo( - 690 ), - 20, [ 1.08 * wide, 70 + top, 1, 0.9, 1.85 ], 0, { rough: 0.02 } ) ] ), hewn( onWayTo( - 690 ), - 20, [ 120, 560, 1, 0.1, 1.6 ], 0, { rough: 0.02 } ),
				...BEASTS.flatMap( ( { kind, on, beside, across, seat, size } ) => [ - 1, 1 ].flatMap( ( s ) => { const way = across ? 90 - 90 * s : 90; return SITTING[ kind ].map( ( [ u, v, foot, wide, tall, long = 1, blunt = 0.2, bulge = 1.6, turn = 0 ] ) => hewn( outOf( onWayTo( on, beside * s ), way, size * u, size * v ), seat + size * foot, [ size * wide, size * tall, long, blunt, bulge ], way + turn, { rough: 0.03 } ) ); } ) ),
				...[ 2770, - 1220 ].flatMap( ( u ) => [ - 1, 1 ].flatMap( ( s ) => [ hewn( onWayTo( u, 290 * s ), - 20, [ 105, 450, 1.5, 0.85, 1.85 ], 0, { ...SLAB } ), hewn( onWayTo( u, 460 * s ), - 20, [ 74, 290, 1.4, 0.8, 1.8 ], 0, { ...SLAB } ) ] ) ),
				// the slabs his feet stood on
				...PRINTS.flatMap( ( [ at, way ] ) => [ - 330, 0, 330 ].map( ( u ) => hewn( outOf( at, way, u ), - 20, [ 440, 20 + TRODDEN, 1, 0.95, 1.9 ], way, { rough: 0.1 } ) ) ),
		],
	},
	lays: { sand: { of: 'grains', wear: 3, rests: 0.62 } },
	laws: { down: [ 0, - 1, 0 ], fall: true, sea: 0, snow: 2800, dry: { area: SANDS, edge: 2200, rough: 1800 }, cold: { area: FROZEN, edge: 2800, rough: 1500 }, burnt: BURNT },
	// ( each reaches so far beyond its ground that who sees all of a place from outside stands in its air already, and comes into it over kilometres )
	airs: {
		high: airy( round( MOUNTAIN, 15000 ), 6500 ), burnt: airy( round( [ FIRE[ 0 ] + 2000, FIRE[ 1 ] + 500 ], 10000, 0.1 ), 5000 ), sands: airy( SANDS, 5000 ),
		ice: airy( [ [ - 22500, - 60000 ], [ - 22500, - 31500 ], [ - 19500, - 28500 ], [ 0, - 28500 ], [ 17500, - 28500 ], [ 24500, - 32000 ], [ 29500, - 38500 ], [ 29500, - 60000 ] ], 5500 ),
		gloom: airy( round( [ DARKEST[ 0 ] + 800, DARKEST[ 1 ] - 2000 ], 15000, 0.12 ), 6000 ), rent: airy( round( BROKEN, 15500, 0.1 ), 7000 ),
		dusk: airy( [ [ - 60000, - 21000 ], [ - 31500, - 21000 ], [ - 28000, - 9000 ], [ - 28000, 2000 ], [ - 30500, 13000 ], [ - 38000, 16500 ], [ - 60000, 14000 ] ], 5000 ),
		jade: airy( [ [ - 17000, 25000 ], [ 23000, 25000 ], [ 27000, 36000 ], [ 22000, 60000 ], [ - 18000, 60000 ], [ - 20500, 40000 ] ], 7000 ),
		pearl: airy( round( ISLAND, 14500, 0.1 ), 6500 ), dawn: airy( round( about( [ 2, 41 ] )[ 0 ], 14000, 0.1 ), 6500 ), abyss: airy( round( HOLE, 12500 ), 6000 ),
		thunder: airy( round( THUNDER, 8000 ), 4000 ), ink: airy( round( [ LAKE[ 0 ], LAKE[ 1 ] + 700 ], 6300 ), 3000 ), foxes: airy( round( FOXES, 9000 ), 4500 ),
		winged: airy( round( about( [ 45, 39 ] )[ 0 ], 10500, 0.1 ), 4000 ), field: airy( [ [ - 18000, 900 ], [ - 10500, 200 ], [ - 2500, - 200 ], [ 300, 4500 ], [ - 2000, 9000 ], [ - 9000, 7600 ], [ - 16500, 9000 ] ], 2200 ),
		dew: airy( round( CRATER, 9000 ), 4500 ),
	},
	liquids: {
		// the ring round the great mountain holds nothing up, not even a feather; the river from each of its corners has a colour of its own; where the flood was dammed three times stands what ran out of the one with nine heads
		sea: {
			weak: { line: [ ...MOAT, MOAT[ 0 ] ], width: 1900, rough: 200 }, red: { line: REDWATER, width: 1300, rough: 200 }, silt: { line: EASTERN, width: 1300, rough: 200 }, green: { line: GREENWATER, width: 1200, rough: 200 },
			ink: { any: [ { line: BLACKWATER, width: 1100, rough: 200 }, fading( round( DARKEST, 14500, 0.12 ), 5000 ), { area: round( LAKE, 3200 ), edge: 300 } ] }, thunder: { area: round( THUNDER, 3400 ), edge: 300 }, blood: { area: round( DAMMED, 1500 ), edge: 300 },
			cold: fading( FROZEN, 4000 ), pearl: fading( round( ISLAND, 14500, 0.1 ), 6500 ), stars: fading( round( HOLE, 9500 ), 4500 ), dawn: fading( round( about( [ 2, 41 ] )[ 0 ], 13000, 0.1 ), 5500 ),
		},
		// the brooks round that place he has made bitter; the sweet springs are on the mountain, and in the lake of the queen; the bowls that hot water has built hold the milk of the stone; out of the mountain of fire runs what it is made of
		land: {
			lava: { area: round( FIRE, 6500 ), edge: 200 }, venom: { area: round( DAMMED, 2800 ), edge: 200 },
			// ( its nine wells are springs with power in them, each as wide as one of the map's places at least; the brooks round them are blue )
			well: { any: TERRACES.map( ( at ) => ( { area: round( at, 700 ), edge: 100 } ) ) },
			spirit: { any: WELLS.map( ( at ) => ( { area: round( at, 420 ), edge: 60 } ) ) }, azure: { area: round( MOUNTAIN, 8000 ), edge: 200 }, jade: { area: round( POOL, 2300 ), edge: 200 },
			milk: { area: round( WARM, 4600 ), edge: 200 },
			thunder: { area: round( THUNDER, 4000 ), edge: 200 }, ink: { any: [ { area: round( LAKE, 5200 ), edge: 200 }, { area: round( DARKEST, 12000 ), edge: 200 } ] }, cold: { any: [ { area: FROZEN, edge: 200 }, { area: round( BROKEN, 9000 ), edge: 200 } ] },
			gold: { area: round( CRATER, 5000 ), edge: 200 },
		},
	},
	levels: [
		{ cell: 16, eras: [
			{ years: 3e6, steps: 44, cell: 64, acts: [
				// ( the arms of the sea stay as they were )
				...[ INNER, NORTH, SOUTH, WEST ].map( ( land ) => rise( 340, 0.45, land, ARMS ) ),
				// the plains are not flat: low hills lie on them
				rise( 330, 0.8, { spots: { apart: 3800, share: 0.45, wide: [ 900, 3400 ] }, within: { any: [ INNER, NORTH, SOUTH, WEST ] }, rough: 1900 }, ARMS ),
				rise( 1900, 0.6, { line: SNOWS, width: 6500, rough: 2200 }, BRINK ),
				rise( 8400, 0.6, { spots: { apart: 3400, share: 1.2, wide: [ 1000, 3400 ] }, within: { line: SNOWS, width: 7000, rough: 2200 }, rough: 1900 }, BRINK ),
				...RIDGES.map( ( line ) => rise( 2900, 0.8, { line, width: 3700, rough: 3000 }, ARMS ) ),
				rise( 1100, 0.5, { line: RING, width: 4600, rough: 2500 }, LANES ),
				rise( 900, 0.12, { area: HIGH, edge: 900, rough: 2000 } ),
				rise( 420, 0.5, { area: BLACK, edge: 1800, rough: 3200 }, LANES ),
				rise( 420, 0.5, { area: round( FIRE, 4200 ), edge: 1800, rough: 1800 }, LANES ),
				// islands: a few that are large, and many that are not
				rise( 1700, 0.7, { spots: { apart: 7500, share: 0.6, wide: [ 900, 3600 ], rings: 0.3 }, within: { any: [ { area: EASTERN_SEA, edge: 2500, rough: 1500 }, { area: WINGED, edge: 2500, rough: 1500 } ] }, rough: 2600 }, LANES ),
				rise( 900, 0.6, { line: [ [ ISLAND[ 0 ] - 2400, ISLAND[ 1 ] + 1500 ], [ ISLAND[ 0 ] + 2400, ISLAND[ 1 ] - 1200 ] ], width: 4600, rough: 2600 }, LANES ),
				rise( 1500, 0.6, { line: round( WARM, 3300, 0.1, - 130, 130, 10 ), width: 2100, rough: 1600 }, LANES ),
				rise( 1000, 0.6, { line: round( FAIR, 1500, 0.1, 160, 470, 12 ), width: 1000, rough: 900 }, LANES ),
				rise( - 330, 0.6, { line: MOAT, width: 1900, rough: 700 } ),
				rise( - 260, 0.8, { area: FEN, edge: 1500, rough: 2600 } ),
				rise( - 250, 0.8, { area: DROWNED, edge: 3500, rough: 2400 } ),
				{ do: 'water', cut: 3e-6 },
				{ do: 'collapse' },
			] },
			{ years: 4e5, steps: 10, cell: 32, acts: [
				// lately the land has come up once more: hills on the plains, with valleys that are young, and wide ones where the great rivers run
				...[ INNER, NORTH, SOUTH, WEST ].map( ( land ) => rise( 90, 0.5, land, ARMS ) ),
				rise( 280, 0.8, { spots: { apart: 2700, share: 0.4, wide: [ 600, 2800 ] }, within: { any: [ INNER, NORTH, SOUTH, WEST ] }, rough: 1500 }, ARMS ),
				rise( 420, 0.1, { area: round( FOXES, 1500 ), edge: 1500, rough: 260 }, ARMS ),
				// ( and he lies on a bank of his own )
				rise( 190, 0.15, { line: [ onHim( - 2700 ), onHim( 2700 ) ], width: 800, rough: 160 }, LANES ),
				rise( 760, 0.12, { area: round( PLOUGHED, 2400, 0.1 ), edge: 1500, rough: 400 }, LANES ),
				// ( the two sides of the valley of the dawn, and its floor )
				...[ - 800, 790 ].map( ( z ) => rise( 420, 0.35, { line: [ [ DAWN[ 0 ] - 500, DAWN[ 1 ] + z ], [ DAWN[ 0 ] + 2250, DAWN[ 1 ] + 0.9 * z ] ], width: 460, rough: 300 }, ARMS ) ),
				rise( 90, 0.2, { line: [ DAWN, [ DAWN[ 0 ] + 2400, DAWN[ 1 ] ] ], width: 700, rough: 200 }, ARMS ),
				...TAILS.map( ( line ) => rise( 400, 0.15, { line, width: 560, rough: 240 }, ARMS ) ),
				// ( and the tableland most of its way )
				rise( 1500, 0.05, { area: HIGH, edge: 500, rough: 2000 } ),
				...WATERS.map( ( [ line, wide ] ) => rise( - 110, 0.3, { line, width: Math.min( 7 * wide, 3400 ), rough: 1400 } ) ),
				rise( - 190, 0.9, { area: FEN, edge: 1500, rough: 2600 } ),
				// a shelf of sand and reefs round the hole in the sea
				rise( 128, 0.12, { area: round( HOLE, 6200, 0.1 ), edge: 2200, rough: 2000 }, LANES ),
				rise( 46, 1.4, { line: round( HOLE, 3900, 0.1, 0, 360, 18 ), width: 1100, rough: 2200 }, LANES ),
				// ( the floors of the sea that the island of the suns and the terrace stand on, and low ground for the country )
				{ do: 'subside', where: { area: round( SUNS, 3700 ), edge: 400, rough: 200 }, floor: - 175, uneven: 10 }, { do: 'subside', where: { area: round( TERRACE, 1900 ), edge: 400, rough: 200 }, floor: - 210, uneven: 10 }, { do: 'subside', where: { area: oblong( COUNTRY, 1700, 1700 ), edge: 300, rough: 160 }, floor: 40, uneven: 3 },
				{ do: 'uncover', least: 450 },
				{ do: 'water', cut: 3e-6 },
				{ do: 'collapse' },
			] },
			{ years: 6e4, steps: 4, acts: [
				...WATERS.map( ( [ line, wide ] ) => rise( - 190, 0.2, { line, width: wide, rough: 500 } ) ),
				rise( 640, 0.1, { area: STEP, edge: 260, rough: 900 } ),
				...FURROWS.map( ( line ) => rise( 230, 0.12, { line, width: 320, rough: 70 }, LANES ) ),
				{ do: 'subside', where: { area: round( DAMMED, 980, 0.06 ), edge: 120, rough: 160 }, floor: - 20, uneven: 6 },
				// ( the foxes' hill and the roots of their tails, so late that hardly any water has cut them up )
				rise( 1050, 0.05, { area: round( FOXES, 2000 ), edge: 1900, rough: 140 }, ARMS ),
				...TAILS.map( ( line ) => rise( 150, 0.1, { line, width: 420, rough: 90 }, ARMS ) ),
				rise( 130, 0.06, { area: round( FIELD, 1750, 0.16 ), edge: 900, rough: 420 }, ARMS ),
				...COILS.map( ( line ) => rise( 62, 0.1, { line, width: 130, rough: 40 } ) ),
				// ( what the mountains shed at the edge of the world lies under the sea there, and is not cut off )
				{ do: 'subside', where: { line: BRINK_LINE, width: 2600, rough: 500 }, floor: - 70, uneven: 14 },
				// ( the floors of the sea that the crab and the nest lie on )
				...[ CRAB, EGGS ].map( ( at ): Act => ( { do: 'subside', where: { area: round( at, 2600, 0.05 ), edge: 500, rough: 200 }, floor: - 130, uneven: 14 } ) ),
				// ( and the ground that the beast with two heads stands on, and that where the bones lie )
				{ do: 'subside', where: { area: oval( TWOFOLD, 3400, 2300, 90 ), edge: 300, rough: 240 }, floor: STANDS, uneven: 6 },
				{ do: 'subside', where: { area: round( BONES, 2450, 0.05 ), edge: 420, rough: 420 }, floor: 40, uneven: 6 },
					// ( and what the bird sits on, where the bells hang and the shackles lie, and the top of the board )
				{ do: 'subside', where: { area: oblong( onBow( 540, 0 ), 2300, 1150, SPAN ), edge: 420, rough: 320 }, floor: 20, uneven: 5 },
				{ do: 'subside', where: { area: oval( SINGER, 2700, 1500, SITS ), edge: 420, rough: 260 }, floor: 96, uneven: 14 },
				{ do: 'subside', where: { area: oval( onFrame( 0, 420 ), 2450, 1500, HUNG ), edge: 380, rough: 260 }, floor: FRAME.foot, uneven: 5 },
				{ do: 'subside', where: { area: oval( SHACKLES, 2350, 1000, DRAGGED ), edge: 300, rough: 200 }, floor: 42, uneven: 7 },
				{ do: 'subside', where: { area: oblong( BOARD, 1800, 1800 ), edge: 40 }, floor: TOP, uneven: 1 },
				// ( the land that the abyss is in, higher than what is round it, and the abyss; and level ground for the shield and the prince; and the floor of the high valley )
				rise( 620, 0.03, { area: round( PIT, 1950, 0.05 ), edge: 1300, rough: 300 } ), { do: 'subside', where: { area: round( PIT, 2500, 0.05 ), edge: 900, rough: 260 }, floor: 330, uneven: 14 }, { do: 'subside', where: { area: round( PIT, 1080, 0.03 ), edge: 40, rough: 90 }, floor: - 420, uneven: 20 },
				{ do: 'subside', where: { area: oval( DUEL, 2300, 1300, SHOT ), edge: 420, rough: 300 }, floor: 46, uneven: 9 },
				{ do: 'subside', where: { area: round( PRINCE, 2700, 0.08 ), edge: 700, rough: 500 }, floor: 78, uneven: 14 },
				{ do: 'subside', where: { area: oblong( VALLEY, 2150, 760, 8 ), edge: 160, rough: 200 }, floor: LEVEL, uneven: 20 },
				// ( and the plain that she lies over, and the field; and what stood where the lords of the middle and of the north are )
				{ do: 'subside', where: { area: oval( AT_REST, 2700, 1000, 2 ), edge: 250, rough: 300 }, floor: 105, uneven: 24 }, { do: 'subside', where: { area: oval( WALKING, 2500, 1250, GOING ), edge: 300, rough: 300 }, floor: 135, uneven: 24 },
				{ do: 'subside', where: { area: round( BURNT_ONE, 2300, 0.06 ), edge: 500, rough: 300 }, floor: 290, uneven: 12 }, { do: 'subside', where: { area: round( JOY, 2100, 0.04 ), edge: 400, rough: 200 }, floor: 300, uneven: 6 },
				// ( level ground for the last six )
				{ do: 'subside', where: { area: round( HANDS, 1700, 0.05 ), edge: 400, rough: 260 }, floor: 84, uneven: 16 }, { do: 'subside', where: { area: oval( onHands( - 2200 ), 1700, 900, HELD_OUT ), edge: 400, rough: 260 }, floor: 110, uneven: 20 },
				{ do: 'subside', where: { area: round( JADE_RING, 1150, 0.05 ), edge: 300, rough: 200 }, floor: 42, uneven: 8 }, { do: 'subside', where: { area: oval( [ - 25150, 9850 ], 1650, 1250 ), edge: 400, rough: 260 }, floor: 52, uneven: 12 },
				{ do: 'subside', where: { area: oval( TEN_STEPS, 2500, 1450, CROSSED ), edge: 400, rough: 300 }, floor: 292, uneven: 9 }, { do: 'subside', where: { area: oval( CHIME, 1650, 1300, - 12 ), edge: 400, rough: 300 }, floor: ON_SAND, uneven: 9 },
				{ do: 'subside', where: { area: oblong( onWayTo( 650 ), 2150, 950, 90 ), edge: 300, rough: 200 }, floor: 50, uneven: 7 },
				{ do: 'uncover', most: 450 },
				...GATES.map( ( z, k ): Act => ( { do: 'cleave', from: [ MOUNTAIN[ 0 ] + TABLE + 400, MOUNTAIN[ 1 ] + z ], to: [ MOUNTAIN[ 0 ] + TABLE - 2000, MOUNTAIN[ 1 ] + 0.95 * z ], wide: k === 4 ? 760 : 420 + 70 * ( k * 5 % 3 ), floor: [ - 130, 1440 ] } ) ),
				{ do: 'cleave', from: [ NEST[ 0 ], NEST[ 1 ] - 500 ], to: [ NEST[ 0 ], NEST[ 1 ] + 2700 ], wide: 460, floor: [ 330, 20 ] },
				// ( the ways out of the abyss, and the one that the sea goes in by )
				...[ 45, 135, 225, 315 ].map( ( a ): Act => { const [ c, d ] = [ Math.cos( a * Math.PI / 180 ), Math.sin( a * Math.PI / 180 ) ]; return { do: 'cleave', from: [ DEEP[ 0 ] + 380 * c, DEEP[ 1 ] + 380 * d ], to: [ DEEP[ 0 ] + 3100 * c, DEEP[ 1 ] + 3100 * d ], wide: 130, floor: [ - 30, - 30 ] }; } ),
				{ do: 'cleave', from: [ DRINKER[ 0 ], DRINKER[ 1 ] + 900 ], to: [ DRINKER[ 0 ], DRINKER[ 1 ] - 2500 ], wide: 380, floor: [ - 40, - 40 ] },
				// ( the hinge of heaven, as it is called: a gate from east to west through the whole mountain, for the sun and the moon to go down by )
				{ do: 'cleave', from: [ SETTING[ 4 ][ 0 ] - 3200, SETTING[ 4 ][ 1 ] ], to: [ SETTING[ 4 ][ 0 ] + 3200, SETTING[ 4 ][ 1 ] ], wide: 620, floor: [ 2350, 2350 ] },
				// ( the gate that it rises by, and the two gaps between the three heads )
				{ do: 'cleave', from: [ DOOR[ 0 ] - 3200, DOOR[ 1 ] ], to: [ DOOR[ 0 ] + 3200, DOOR[ 1 ] ], wide: 520, floor: [ - 45, - 45 ] },
				...[ - 1050, 1250 ].map( ( x ): Act => ( { do: 'cleave', from: [ END[ 0 ] + x, - 2600 ], to: [ END[ 0 ] + x + 200, 2400 ], wide: 560, floor: [ 1500, 1500 ] } ) ),
				{ do: 'subside', where: { area: [ [ - 420, - 300 ], [ 2500, - 380 ], [ 2500, 380 ], [ - 420, 300 ] ].map( ( [ x, z ] ): Place => [ DAWN[ 0 ] + x, DAWN[ 1 ] + z ] ), edge: 90, rough: 130 }, floor: 34, uneven: 5 },
				{ do: 'subside', where: { line: TOWN, width: 880, rough: 160 }, floor: 460, uneven: 10 },
				{ do: 'cleave', from: [ HIDDEN[ 0 ] + 350, HIDDEN[ 1 ] + 100 ], to: [ HIDDEN[ 0 ] + 700, HIDDEN[ 1 ] + 3000 ], wide: 170, floor: [ 448, 300 ] },
				{ do: 'cleave', from: [ - 52500, 0 ], to: [ - 28500, 0 ], wide: 1250, floor: [ - 60, - 60 ] },
				// ( the burst side of the mountain of fire, down to the floor of its mouth )
				{ do: 'cleave', from: outOf( FIRE, BURST, - 760 ), to: outOf( FIRE, BURST, 3100 ), wide: 1500, floor: [ 1990, 330 ] },
				{ do: 'strike', at: CRATER, wide: 6400, deep: 18, rim: 230, hill: 300 },
				{ do: 'water', cut: 3e-6 },
				{ do: 'collapse' },
			] },
			// then, all at once, the abyss went down and springs opened round it, and the floor of a sea fell in
			{ years: 300, steps: 2, acts: [
				// ( the mountains have shelves in their sides, where a school of those who cultivate has room; not where a place has a shape of its own )
				{ do: 'shelve', off: SHAPED, apart: 1500, share: 0.75, wide: [ 190, 430 ], least: 170 },
				// ( the rivers have made themselves floors, wide enough to live on )
				{ do: 'meander', gathers: 1.5e6, reach: 130, most: 900, side: 0.02, holds: 80 },
				rise( - 50, 0, { area: ABYSS, edge: 1500 } ),
				{ do: 'subside', where: { area: ABYSS, edge: 40, rough: 420 }, floor: - 60, uneven: 9 },
				{ do: 'subside', where: { area: round( HOLE, 3100, 0.07 ), edge: 160, rough: 700 }, floor: - 900, uneven: 60 },
				{ do: 'burrow', halls: [ [ - 760, 690, 0, 120, 150 ], [ - 200, 700, 40, 90, 130 ], [ 300, 712, - 60, 150, 200 ], [ 760, 700, 90, 60, 80 ], [ 1130, 690, - 40, 110, 170 ] ].map( ( [ x, y, z, half, tall ] ) => [ MOUNTAIN[ 0 ] - TABLE + x, y, MOUNTAIN[ 1 ] + 3150 + z, half, tall ] ) },
				{ do: 'burrow', halls: [ [ 20, 400, 1040, 70, 95 ], [ - 60, 402, 800, 110, 140 ], [ 60, 392, 500, 160, 210 ], [ 0, 384, 200, 90, 120 ] ].map( ( [ x, y, z, half, tall ] ) => [ DEN[ 0 ] + x, y, DEN[ 1 ] + z, half, tall ] ) },
				...WELLS.map( ( at ): Act => ( { do: 'subside', where: { area: round( at, 110, 0.06, 0, 360, 10 ), edge: 16, rough: 20 }, floor: 900, uneven: 6 } ) ),
				// ( between the three peaks lies a dell, level enough to land in )
				// ( the four-square hill and its snakes stand on a level floor )
				{ do: 'subside', where: { area: round( SQUARE, 2300, 0.05 ), edge: 220, rough: 240 }, floor: 2380, uneven: 1.5 },
				{ do: 'cleave', from: [ SQUARE[ 0 ] + 300, SQUARE[ 1 ] + 1900 ], to: [ SQUARE[ 0 ] + 500, SQUARE[ 1 ] + 4200 ], wide: 260, floor: [ 2374, 2340 ] },
				rise( 400, 0.05, { area: [ [ - 560, - 560 ], [ 560, - 560 ], [ 560, 560 ], [ - 560, 560 ] ].map( ( [ x, z ] ): Place => [ SQUARE[ 0 ] + x, SQUARE[ 1 ] + z ] ), edge: 70, rough: 36 } ),
				...SNAKES.flatMap( ( line ) => [ rise( 125, 0.12, { line, width: 190, rough: 40 } ), rise( 60, 0.1, { area: round( line[ 0 ], 130 ), edge: 90, rough: 30 } ) ] ),
				...DRAGON.map( ( at, k ): Act => ( { do: 'subside', where: { area: round( at, 520 - 40 * k, 0.05 ), edge: 40, rough: 50 }, floor: 2380 - 25 * k, uneven: 8 } ) ),
				// ( the eyes and the mouth of each of the three faces, and of the eight heads )
				...FACES.flatMap( ( a ) => [ ...[ - 400, 400 ].map( ( v ) => socket( FACED, a, v, 1900, 175, 160, [ 1700, 760 ] ) ), ...[ - 360, - 120, 120, 360 ].map( ( v ) => socket( FACED, a, v, 860, 150, 115, [ 2000, 950 ] ) ) ] ),
				...HEADS.flatMap( ( { a, at, tall } ) => [ ...[ - 95, 95 ].map( ( v ) => socket( at, a, v, 20 + 0.56 * tall, 52, 80, [ 290, 90 ] ) ), ...[ - 60, 0, 60 ].map( ( v ) => socket( at, a, v, 20 + 0.24 * tall, 44, 55, [ 300, 110 ] ) ) ] ),
				// ( the nine hills in their net of water, which has it from the river )
				{ do: 'subside', where: { area: round( HILLS, 2150, 0.16 ), edge: 240, rough: 620 }, floor: - 9, uneven: 3 },
				{ do: 'cleave', from: [ HILLS[ 0 ] + 1700, HILLS[ 1 ] - 500 ], to: [ 1700, 3300 ], wide: 230, floor: [ - 9, - 14 ] },
				...NINE_HILLS.flatMap( ( { at, reach, steps, pointed } ) => steps.map( ( metres, k ) => rise( metres + ( k ? 0 : 9 ), 0.06, { area: reach.map( ( far, q ) => outOf( at, 10 * q, far * ( 1 - 0.34 * k ) - 25 * k ) ), edge: pointed && k ? 330 : 0.55 * metres + 24, rough: 230 } ) ) ),
				// ( the baths: the table is made level first; and in the round one lies the moon whose turn it is )
				{ do: 'subside', where: { area: oval( BATH, 1500, 1500 ), edge: 60, rough: 90 }, floor: 2492, uneven: 1 },
				{ do: 'subside', where: { area: oval( BATH, 560, 560 ), edge: 34 }, floor: 2462, uneven: 3 },
				rise( 64, 0, { area: oval( BATH, 235, 235 ), edge: 150 } ),
				...MOONS.flatMap( ( { k, at } ): Act[] => k ? [ { do: 'subside', where: { area: lit( at, k ), edge: 20 }, floor: 2466, uneven: 1 } ] : [ { do: 'subside', where: { any: ring( at, MOON, 0, MOON - 62, 18 ).map( ( s ) => ( { ...s, rough: 0 } ) ) }, floor: 2466, uneven: 1 } ] ),
				// ( the ten in the desert, round as they are: a wide low back and a narrower one on it )
				{ do: 'subside', where: { area: [ [ - 3150, - 1550 ], [ 3150, - 1550 ], [ 3150, 1550 ], [ - 3150, 1550 ] ].map( ( [ x, z ] ): Place => [ BOWELS[ 0 ] + x, BOWELS[ 1 ] + z ] ), edge: 300, rough: 500 }, floor: 34, uneven: 4 },
				// ( what rains on them runs out to the sea by a ravine: no lake stands between them in the desert )
				{ do: 'cleave', from: [ - 33100, 28050 ], to: [ - 35500, 28850 ], wide: 210, floor: [ 26, - 12 ] },
				...TEN.flatMap( ( line, k ) => [ rise( 118 + 8 * ( k % 3 ), 0.12, { line, width: 138, rough: 14 } ), rise( 88, 0.1, { line, width: 98, rough: 14 } ) ] ),
				// ( his eyes, his mouth, what is cut away on both sides of the shaft of his axe, and a ring on his shield )
				...[ - 560, 560 ].map( ( v ) => socket( HEADLESS, 180, v, 1480, 230, 230, [ 1700, 520 ] ) ), ...[ - 420, - 210, 0, 210, 420 ].map( ( v ) => socket( HEADLESS, 180, v, 690 - 0.00016 * v * v * 2, 170, 150, [ 1700, 560 ] ) ),
				...[ [ 170, 60, 2000 ], [ 290, 70, 2080 ], [ 420, 70, 2210 ], [ 545, 65, 2350 ] ].map( ( [ v, half, floor ] ): Act => ( { do: 'subside', where: { area: [ outOf( AXE, 180, - 320, v - half ), outOf( AXE, 180, 320, v - half ), outOf( AXE, 180, 320, v + half ), outOf( AXE, 180, - 320, v + half ) ], edge: 25 }, floor, uneven: 6 } ) ),
				...Array.from( { length: 25 }, ( _, k ) => { const y = - 60 + 55 * k; return y < 860 ? [ 585, y, 440, 240 ] : [ 395 - 0.28 * ( y - 860 ), y, 250 - 0.28 * ( y - 860 ), 210 ]; } ).map( ( [ v, y, half, tall ] ) => socket( AXE, 180, v, y, half, tall, [ 560, - 560 ] ) ),
				{ do: 'burrow', halls: Array.from( { length: 34 }, ( _, k ) => { const a = Math.PI * ( - 0.5 + 2 * k / 33 ), v = 440 * Math.cos( a ), y = 640 + 440 * Math.sin( a ), thick = Math.sqrt( Math.max( 0, ( 0.1 + 0.9 * ( 1 - y / 1500 ) ** 0.44 ) ** 2 - ( v / 810 ) ** 2 ) ), [ x, z ] = outOf( SHIELD, 180, 150 * thick, v ); return [ x, y - 60, z, 66, 120 ]; } ) },
				// ( under each of the giant's arms one can go through; his neck, his eyes and his mouth )
				...[ - 1240, 1240 ].map( ( v ) => socket( HALL, 180, v, 415, 250, 640, [ 700, - 1300 ] ) ),
				...[ - 430, 430 ].map( ( v ) => socket( HALL, 180, v, 2030, 165, 230, [ 300, - 1100 ] ) ),
				...[ - 165, 165 ].map( ( v ) => socket( HALL, 180, v, 2690, 78, 90, [ 260, - 220 ] ) ), ...[ - 120, 0, 120 ].map( ( v ) => socket( HALL, 180, v, 2440, 76, 66, [ 260, - 230 ] ) ),
				// ( the crab: its back in three layers, its claws and its legs )
				...[ [ 1120, 790, 250 ], [ 960, 640, 110 ], [ 640, 400, 60 ] ].map( ( [ across, along, metres ] ) => rise( metres, 0.05, { area: oval( CRAB, along, across, LOOKS ), edge: 0.34 * along + 60, rough: 40 } ) ),
				...[ - 1, 1 ].flatMap( ( side ) => [
					...LEGS.flatMap( ( [ far, long ], k ) => { const out = ( u: number, v: number ): Place => onCrab( far + u, side * v * long ), turn = ( 1.5 - k ) * 170; return [ rise( 250, 0.08, { line: [ out( 0, 820 ), out( 0.5 * turn, 1230 ), out( 0.8 * turn, 1500 ) ], width: 190, rough: 30 } ), rise( 175, 0.08, { line: [ out( 0.8 * turn, 1450 ), out( 0.4 * turn - 40, 1760 ), out( - 0.2 * turn - 60, 1980 ) ], width: 130, rough: 24 } ) ]; } ),
					rise( 260, 0.06, { line: [ onCrab( 520, side * 720 ), onCrab( 960, side * 1120 ), onCrab( 1330, side * 1130 ) ], width: 280, rough: 30 } ),
					rise( 330, 0.05, { area: oval( onCrab( 1560, side * 1010 ), 470, 270, LOOKS - side * 14 ), edge: 190, rough: 30 } ),
					rise( 260, 0.05, { line: [ onCrab( 1800, side * 1120 ), onCrab( 2110, side * 1020 ), onCrab( 2330, side * 780 ) ], width: 200, rough: 20 } ),
					rise( 250, 0.05, { line: [ onCrab( 1800, side * 830 ), onCrab( 2000, side * 700 ), onCrab( 2160, side * 560 ) ], width: 150, rough: 20 } ),
					rise( 230, 0, { area: oval( onCrab( 800, side * 210 ), 85, 85 ), edge: 60 } ),
				] ),
				// ( the nest, stick over stick, and a level floor in it )
				rise( 142, 0, { area: round( EGGS, 1330, 0.03 ), edge: 260, rough: 60 } ),
				...STICKS.flatMap( ( line, k ) => [ rise( 58, 0.1, { line, width: 160, rough: 40 } ), rise( 34 + 9 * ( k % 3 ), 0.1, { line, width: 96, rough: 30 } ) ] ),
				// ( the tongues: two banks each and lower ground between them, and where they came to the sea land that was not there before; the young cone; and those along one line on the other flank )
				...TONGUES.flatMap( ( line, k ) => [ rise( 72, 0.12, { area: band( line, 130, 350 - 40 * k ), edge: 80, rough: 130 } ), rise( - 36, 0.1, { area: band( line, 60, 170 - 25 * k ), edge: 60, rough: 130 } ), ...[ 5, 6, 7 ].map( ( from ) => rise( 48, 0.1, { area: band( line.slice( from - 1 ), 190, 390 - 40 * k ), edge: 150, rough: 220 } ) ) ] ),
				...[ { at: YOUNG, wide: 420 }, ...VENTS ].flatMap( ( { at, wide } ): Act[] => [ rise( 0.62 * wide, 0, { area: round( at, wide ), edge: 0.8 * wide, rough: 50 } ), { do: 'strike', at, wide: 0.62 * wide, deep: 0.24 * wide, rim: 0.05 * wide, hill: 0 } ] ),
				// ( the level top with its altar, the flights of the stair, the way through the gate, and the water round the mountain )
				{ do: 'subside', where: { area: round( PEAK_OF_RISING, 400, 0.05 ), edge: 60, rough: 60 }, floor: THANKS.top, uneven: 4 },
				rise( 46, 0, { area: round( PEAK_OF_RISING, 175 ), edge: 16 } ), rise( 40, 0, { area: round( PEAK_OF_RISING, 105 ), edge: 16 } ),
				...Array.from( { length: THANKS.flights }, ( _, k ): Act => { const { from, to, top, foot, flights } = THANKS, long = ( from - to ) / flights, z = from - long * ( k + 0.5 ), half = 135 - 2 * k; return { do: 'subside', where: { area: ( [ [ - half, - 0.62 * long ], [ half, - 0.62 * long ], [ half, 0.62 * long ], [ - half, 0.62 * long ] ] as Place[] ).map( ( [ u, v ] ): Place => [ PEAK_OF_RISING[ 0 ] + u, PEAK_OF_RISING[ 1 ] + z + v ] ), edge: 10 }, floor: foot + ( top - foot ) * ( k + 1 ) / flights, uneven: 1 }; } ),
				socket( PEAK_OF_RISING, 90, 0, THANKS.top - 4, 92, 118, [ THANKS.to + 40, 330 ] ),
				{ do: 'subside', where: { area: band( ROUND_WATER, 150, 210 ), edge: 150, rough: 160 }, floor: - 18, uneven: 5 },
				// ( the way out for the water of the ground that the bones lie on; the serpent, thin behind; and the bones that have come apart )
				{ do: 'cleave', from: [ - 600, 13500 ], to: [ 4300, 13250 ], wide: 300, floor: [ 36, - 12 ] },
				...[ [ 128, 480, 0 ], [ 105, 340, 9 ], [ 74, 200, 18 ] ].flatMap( ( [ metres, wide, from ] ) => [ 0, 1, 2 ].map( ( k ) => rise( metres / 3, 0.06, { area: band( SERPENT.slice( from + 15 * k ), 0.12 * wide, 0.62 * wide ), edge: 0.28 * wide, rough: 26 } ) ) ),
				...[ - 1, 1 ].flatMap( ( s ) => [ 0, 1, 2 ].map( ( k ) => rise( 46, 0, { line: ( [ [ 1330, 130 ], [ 1500, 215 ], [ 1690, 245 ], [ 1860, 205 ], [ 1980, 110 ] ] as Place[] ).slice( 0, 5 - k ).map( ( [ u, v ] ) => onBones( u, s * v ) ), width: 118 - 16 * k, rough: 6 } ) ) ),
				...( [ [ - 330, - 700, 34 ], [ 480, - 760, - 14 ], [ - 760, 620, 74 ] ] as number[][] ).flatMap( ( [ u, v, turn ] ) => { const [ a, b ] = [ - 230, 230 ].map( ( far ) => outOf( onBones( u, v ), LYING + turn, far ) ); return [ rise( 58, 0, { line: [ a, b ], width: 96, rough: 6 } ), ...[ a, b ].map( ( at ) => rise( 44, 0, { area: round( at, 82 ), edge: 50, rough: 12 } ) ) ]; } ),
				// ( what is between the ribs; the sockets of the skull and the holes in the hips; under the serpent's head, its mouth and its eyes )
				{ do: 'burrow', halls: Array.from( { length: 17 }, ( _, k ) => { const u = - 700 + 95 * k, tall = 330 + 190 * Math.sin( Math.PI * Math.min( 1, Math.max( 0, ( ( u + 540 ) / 172 + 0.9 ) / 8.8 ) ) ), [ x, z ] = onBones( u ); return [ x, 38, z, 0.4 * tall, 0.45 * tall ]; } ) },
				...[ - 90, 90 ].map( ( a ) => socket( onBones( 1210 ), LYING + a, 0, 190, 58, 62, [ 330, 70 ] ) ), socket( onBones( 1120 ), LYING, 0, 250, 66, 70, [ 430, 150 ] ), ...[ - 130, 130 ].map( ( v ) => socket( onBones( - 830 ), LYING, v, 70, 66, 92, [ 300, - 300 ] ) ),
				...[ [ 24, 320, 290 ], [ 330, 260, 190 ] ].map( ( [ y, half, tall ] ) => socket( BONES, RAISED, 20, y, half, tall, [ 1420, 760 ] ) ),
				socket( BONES, RAISED + 180, - 20, 745, 230, 44, [ - 800, - 1330 ] ), ...[ - 90, 90 ].map( ( a ) => socket( outOf( BONES, RAISED, 1420, 20 ), RAISED + a, 0, 845, 50, 56, [ 280, 110 ] ) ),
				// ( the gorge; where it goes on under the rock; and the eight halls, with a level place before each )
				...[ GORGE.slice( 0, 4 ), GORGE.slice( 4 ) ].map( ( line ): Act => ( { do: 'subside', where: { area: band( line, 150, 150 ), edge: 60, rough: 110 }, floor: - 26, uneven: 5 } ) ),
				{ do: 'burrow', halls: Array.from( { length: 21 }, ( _, k ) => { const t = - 0.06 + 1.12 * k / 20, [ a, b ] = [ GORGE[ 3 ], GORGE[ 4 ] ]; return [ a[ 0 ] + t * ( b[ 0 ] - a[ 0 ] ), - 30, a[ 1 ] + t * ( b[ 1 ] - a[ 1 ] ), 185, 260 ]; } ) },
				...HALLS.map( ( { door } ): Act => ( { do: 'subside', where: { area: round( door, 125, 0.06 ), edge: 24, rough: 30 }, floor: 385, uneven: 2 } ) ),
				...HALLS.map( ( { at, way } ) => socket( at, way, 0, 383, 128, 150, [ 420, - 140 ] ) ),
				// ( under the caps )
				...CAPS.flatMap( ( [ x, z, wide, tall, stalk ] ) => [ 0, 1, 2, 3, 4 ].map( ( k ) => [ 62 + 0.056 * k * tall, 0.18 ] ).map( ( [ y, high ] ): Act => { const half = ( 1.12 * wide - stalk ) / 2, many = Math.ceil( 2 * Math.PI * ( stalk + half ) / ( 0.45 * half ) ); return { do: 'burrow', halls: Array.from( { length: many + 1 }, ( _, k ) => { const [ u, v ] = outOf( [ FUNGI[ 0 ] + x, FUNGI[ 1 ] + z ], 360 * k / many, stalk + 1.1 * half ); return [ u, y, v, 1.1 * half, high * tall ]; } ) }; } ) ),
				// ( the ledge )
				{ do: 'burrow', halls: Array.from( { length: 340 }, ( _, k ) => { const t = ( k / 339 ) ** 0.86, up = 0.02 + 0.93 * t, [ x, z ] = outOf( WINDING, 360 * STEM.turns * t, STEM.wide * girth( up, STEM.blunt, 0.35 ) + 4 ); return [ x, 60 + STEM.tall * up, z, 116 - 36 * t, 124 - 20 * t ]; } ) },
				// ( his six feet, and nothing under his wings )
				...[ 0, 1, 2, 3, 4, 5 ].flatMap( ( k ) => [ [ - 140, 180, 260 ], [ - 60, 180, 240 ], [ 20, 180, 230 ], [ 95, 180, 220 ], [ 170, 180, 180 ] ].map( ( [ y, half, tall ] ) => socket( SACK, FRONT + 60 * k, 0, y, half, tall, [ 1050, 0 ] ) ) ),
				...[ [ - 140, 260 ], [ - 60, 240 ], [ 20, 230 ], [ 95, 220 ], [ 160, 180 ] ].map( ( [ y, tall ] ): Act => ( { do: 'burrow', halls: Array.from( { length: 49 }, ( _, k ) => { const [ x, z ] = outOf( SACK, 7.5 * k, 1020 ); return [ x, y, z, 310, tall ]; } ) } ) ),
				...WINGS.flatMap( ( a ) => Array.from( { length: 11 }, ( _, k ) => socket( SACK, a, 0, - 140 + 125 * k, 170, 190, [ 2400, Math.max( 830, 830 + 1.05 * ( 125 * k - 480 ) ) ] ) ) ),
				// ( the field is level; the seats go down in it by three steps; and the nine stones )
				...[ { at: FIELD_OF_SONGS, wide: 2100, tall: SONGS }, ...ASCENTS ].map( ( { at, wide, tall } ): Act => ( { do: 'subside', where: { area: round( at, 1.4 * wide ), edge: 60 }, floor: tall, uneven: 3 } ) ),
				...[ [ 660, 26 ], [ 510, 52 ], [ 360, 78 ] ].map( ( [ far, deep ] ): Act => ( { do: 'subside', where: { area: oval( FIELD_OF_SONGS, far, far ), edge: 14 }, floor: SONGS - deep, uneven: 0.5 } ) ),
				{ do: 'cleave', from: outOf( FIELD_OF_SONGS, - 35, - 200 ), to: outOf( FIELD_OF_SONGS, - 35, 2900 ), wide: 190, floor: [ SONGS - 80, SONGS - 110 ] },
				...Array.from( { length: 9 }, ( _, k ) => { const a = 135 + 20.5 * ( k - 4 ), at = outOf( FIELD_OF_SONGS, a, 1060 ), half = 112 + 5 * k; return rise( 210 + 52 * k, 0, { area: ( [ [ - 44, - half ], [ 44, - half ], [ 44, half ], [ - 44, half ] ] as Place[] ).map( ( [ u, v ] ) => outOf( at, a, u, v ) ), edge: 12 } ); } ),
				// ( under the belly of the beast with two heads, between his feet and under both chins; his mouths, his eyes and his nostrils )
				socket( TWOFOLD, 0, 0, STANDS - 14, 470, 400, [ 900, - 900 ] ), socket( TWOFOLD, 90, 0, STANDS - 14, 165, 260, [ 2900, - 2900 ] ),
				...[ - 1, 1 ].flatMap( ( s ) => [
					socket( TWOFOLD, 90 * s, 0, STANDS - 14, 430, 250, [ 2950, 1980 ] ), socket( TWOFOLD, 90 * s, 0, STANDS + 545, 380, 48, [ 2950, 2220 ] ),
					...[ 0, 180 ].map( ( a ) => socket( outOf( TWOFOLD, 90 * s, 1900 ), a, 0, STANDS + 1120, 80, 90, [ 560, 200 ] ) ), ...[ - 105, 105 ].map( ( v ) => socket( TWOFOLD, 90 * s, v, STANDS + 820, 46, 56, [ 2800, 2520 ] ) ),
				] ),
				// ( the root of the peach tree, higher and thicker towards the trunk; the ways under it; and what winds up the trunk )
				...ROOTS.flatMap( ( { line, t } ) => [ [ 0.46, 1 ], [ 0.32, 0.7 ], [ 0.22, 0.42 ] ].map( ( [ part, share ] ) => rise( part * ( 125 + 260 * t ), 0.1, { area: band( line, share * ( 88 + 85 * t ), share * ( 105 + 95 * t ) ), edge: 60, rough: 40 } ) ) ),
				...PASSES.map( ( [ far, half, tall ] ) => socket( PEACH, GHOSTS, 0, 8, 0.6 * half, 0.41 * tall, [ far + 260, far - 260 ] ) ),
				...BOUGHS.flatMap( ( [ a, size ] ) => Array.from( { length: 13 }, ( _, k ): Act => { const y = 14 + 118 * k, to = 330 + Math.max( 0, ( y + 200 ) / size - 950 ) / 0.8; return { do: 'burrow', halls: Array.from( { length: Math.max( 2, Math.ceil( ( 1660 - to ) / 68 ) + 1 ) }, ( _, q ) => { const at = outOf( PEACH, a, Math.max( to, 1660 - 68 * q ) ); return [ at[ 0 ], Math.max( y, rootAt( at ) ), at[ 1 ], 160, 160 ]; } ) }; } ) ),
				...[ - 1, 1 ].flatMap( ( s ) => { const at = outOf( PEACH, GHOSTS, 2560, 700 * s ); return [ ...[ - 40, 40 ].map( ( v ) => socket( at, GHOSTS, v, 870, 26, 34, [ 160, 50 ] ) ), socket( at, GHOSTS, 0, 775, 42, 26, [ 160, 50 ] ) ]; } ),
				...[ 0, 120, 240 ].map( ( from ): Act => ( { do: 'burrow', halls: Array.from( { length: 46 }, ( _, k ) => { const up = 0.04 + 0.84 * k / 45, [ x, z ] = outOf( PEACH, from + 250 * k / 45, 660 * girth( up, 0.24, - 0.9 ) + 12 ); return [ x, 1750 * up, z, 58 - 16 * up, 120 ]; } ) } ) ),
					// ( under both rainbows, row over row; their eyes and their mouths )
				...BOW.flatMap( ( { off, long, tall, wide } ) => [
					...Array.from( { length: Math.ceil( ( SPRUNG * tall - 90 ) / 46 ) }, ( _, k ) => 14 + 46 * k ).map( ( y ) => ( { y, to: SPRUNG * long * girth( Math.min( 1, ( y + 50 ) / ( SPRUNG * tall ) ), 0.1, 1.25 ) } ) ).flatMap( ( { y, to } ) => to > 700 ? [ bore( onBow( off, 1.35 * wide - to ), onBow( off, to - 1.35 * wide ), y, 1.45 * wide, 112 ), ...[ - 1, 1 ].map( ( s ) => bore( onBow( off, s * ( to - 95 ), - 1.3 * wide ), onBow( off, s * ( to - 95 ), 1.3 * wide ), y, 100, 112 ) ) ] : row( ( u, v ) => onBow( off, u, v ), y, - to, to, 112, 1.3 * wide ) ),
					...[ - 1, 1 ].flatMap( ( s ) => [ ...[ - 90, 90 ].map( ( a ) => socket( onBow( off, s * ( long + 130 ) ), SPAN + a, 0, 0.32 * tall, 0.2 * wide, 64, [ 1.1 * wide, 0.5 * wide ] ) ), socket( onBow( off, s * long ), SPAN + 90 - 90 * s, 0, 0.05 * tall, 0.75 * wide, 60, [ 3.1 * wide, 1.3 * wide ] ) ] ),
				] ),
				// ( the floor between the five bends and the pool there; a notch for each of the nine waters, from which it falls; and the way that all of them go together )
				{ do: 'subside', where: { area: Array.from( { length: 48 }, ( _, k ): Place => { const t = ( 7.5 * k + 0.5 ) / 284; return outOf( BENT, - 52 + 284 * t, t < 1 ? BENDS( t ).far - 210 : 1500 ); } ), edge: 200, rough: 100 }, floor: 138, uneven: 8 },
				{ do: 'subside', where: { area: round( BENT, 700, 0.2 ), edge: 80, rough: 160 }, floor: 108, uneven: 6 },
				{ do: 'cleave', from: outOf( BENT, - 90, 300 ), to: [ 10700, - 14900 ], wide: 330, floor: [ 134, - 8 ] },
				...NINE_WATERS.map( ( { a, far }, k ): Act => ( { do: 'cleave', from: outOf( BENT, a, far + 130 ), to: outOf( BENT, a, far - 700 ), wide: 190, floor: [ 800 - 40 * ( k % 3 ), 770 - 40 * ( k % 3 ) ] } ) ),
				// ( the lines of the board, and where two of them run over its edge )
				...[ false, true ].flatMap( ( down ) => Array.from( { length: LINES }, ( _, k ) => k + 1 ).flatMap( ( line ) => FREE( line, down ).map( ( [ a, b ] ): Act => { const v = FIELD_OF_IT * ( line - 7 ), u = ( a + b ) / 2; return { do: 'subside', where: { area: oblong( [ BOARD[ 0 ] + ( down ? v : u ), BOARD[ 1 ] + ( down ? u : v ) ], ( down ? 0 : ( b - a ) / 2 ) + ( down ? 27 : 0 ), down ? ( b - a ) / 2 : 27 ), edge: 8 }, floor: TOP - 18, uneven: 1 }; } ) ) ),
				...[ [ 1, 1 ], [ - 1, 13 ] ].map( ( [ s, line ] ): Act => ( { do: 'subside', where: { area: oblong( [ BOARD[ 0 ] + s * 1600, BOARD[ 1 ] + FIELD_OF_IT * ( line - 7 ) ], 420, 24 ), edge: 6 }, floor: TOP - 7, uneven: 0 } ) ),
				// ( the hill that the jade has made, and its well )
				{ do: 'subside', where: { area: round( JADE_WELL, 2300, 0.08 ), edge: 500, rough: 300 }, floor: 16, uneven: 6 },
				rise( 268, 0.04, { area: round( JADE_WELL, 1700, 0.08 ), edge: 1660, rough: 170 } ),
				{ do: 'subside', where: { area: round( JADE_WELL, 105, 0.08 ), edge: 20, rough: 30 }, floor: 246, uneven: 3 },
				// ( through the fallen tree, with the holes that light comes in by, and between its roots )
				{ do: 'burrow', halls: Array.from( { length: 108 }, ( _, k ) => { const u = - 520 + ( LONG + 1150 ) * k / 107, [ x, z ] = onTrunk( u ); return [ x, 46, z, 182 * stout( Math.max( 0, u ) ), 262 * stout( Math.max( 0, u ) ) ]; } ) },
				...[ 900, 2150, 3500, 4250, 5500, 6700 ].map( ( u, k ): Act => ( { do: 'subside', where: { area: oval( onTrunk( u, 50 * ( k % 3 - 1 ) ), 105 + 25 * ( k % 2 ), 70, FELL ), edge: 14, rough: 20 }, floor: 50, uneven: 4 } ) ),
				...( [ [ 1500, 1 ], [ 2700, - 1 ], [ 5200, 1 ] ] as number[][] ).map( ( [ u, s ] ) => bore( onTrunk( u ), onTrunk( u, 520 * s ), 78, 88, 120 ) ),
				...Array.from( { length: 27 }, ( _, k ) => - 1352 + 104 * k ).flatMap( ( v ) => rootsAir( v ).flatMap( ( [ from, to ] ) => stack( ( a, b ) => onTrunk( - 190 + b, a ), v, from, to, 64, 200 ) ) ),
				// ( the hoops are round and stand on the ground, and one of the two has burst; the links between the upright ones lie flat )
				...HOOPS.flatMap( ( { u, out, hole, turn } ) => {

					const at = onChain( u ), way = DRAGGED + turn, mid = 20 + out, on: On = ( a, b ) => outOf( at, way, a, b );
					return [
						...Array.from( { length: 19 }, ( _, k ) => mid - hole + hole * k / 9.5 ).map( ( y ) => ( { y, to: Math.min( ...[ 0.08, 0.3 ].map( ( up ) => Math.sqrt( Math.max( 0, hole * hole - ( y + up * hole - mid ) ** 2 ) ) ) ) } ) ).filter( ( { to } ) => to > 0.2 * hole ).flatMap( ( { y, to } ) => row( on, y, - to, to, 0.27 * hole, 0.42 * out ) ),
						...Array.from( { length: 13 }, ( _, k ) => 16 + out * k / 13 ).flatMap( ( y ) => { const from = Math.sqrt( out * out - ( y + 0.07 * out - mid ) ** 2 ); return [ [ from, 1.42 * out ], [ - 1.42 * out, - from ] ].flatMap( ( [ a, b ] ) => row( on, y, a, b, 0.18 * out, 0.42 * out ) ); } ),
					];

				} ),
				...[ 0, 1, 2 ].map( ( k ) => bore( outOf( onChain( HOOPS[ 1 ].u ), DRAGGED + HOOPS[ 1 ].turn, 300, - 330 ), outOf( onChain( HOOPS[ 1 ].u ), DRAGGED + HOOPS[ 1 ].turn, 300, 330 ), 980 + 90 * k, 105, 150 ) ),
				...[ - 960, - 290, 365, 1010 ].flatMap( ( u ) => [ 0, 1 ].map( ( k ) => rise( 44, 0, { any: ring( onChain( u ), 330, 0, 175, 40 + 25 * k ).map( ( q ) => ( 'area' in q ? { ...q, area: q.area.map( ( [ x, z ] ): Place => { const c = onChain( u ), [ d, e ] = [ x - c[ 0 ], z - c[ 1 ] ], w = DRAGGED * Math.PI / 180, across = - d * Math.sin( w ) + e * Math.cos( w ); return [ x + 0.42 * across * Math.sin( w ), z - 0.42 * across * Math.cos( w ) ]; } ) } : q ) ) } ) ) ),
				// ( the wind goes through the throat of the bird; and its eyes )
				...[ ...rows( 92, 1560 ), ...Array.from( { length: 16 }, ( _, k ): [ number, number ] => [ 1500 + 50 * k, 112 ] ) ].flatMap( ( [ y, tall ] ) => row( onBird, y, Math.max( along( THROAT, y ), along( THROAT, y + 0.5 * tall ) ), 1290, tall, 260 ) ),
				...Array.from( { length: 25 }, ( _, k ) => 840 + 46 * k ).flatMap( ( y ) => row( onBird, y, - 460, along( NAPE, y ), 104, 250 ) ),
				...Array.from( { length: 8 }, ( _, k ) => 850 + 50 * k ).flatMap( ( u ) => stack( onBird, u, u < 1090 ? 1800 + 0.68 * ( u - 850 ) : 1900, 1905 + 1.2 * ( u - 850 ), 38, 170 ) ),
				...[ 960, 1170, 1370 ].map( ( y, k ) => bore( onBird( 592 + 8 * k, - 330 ), onBird( 592 + 8 * k, 330 ), y, 62 - 6 * k, 120 - 10 * k ) ),
				...[ - 90, 90 ].map( ( a ) => socket( onBird( 650 ), SITS + a, 0, 1770, 44, 58, [ 340, 125 ] ) ),
				// ( the tomb: an even island, the hill in three steps with a door in its southern side and the chamber behind that, the nine others in its shade, the way that leads up between standing stones, the deep pool in the west where he bathed, and the red one in the south )
				...Array.from( { length: 7 }, ( _, k ) => 1080 + 140 * k ).flatMap( ( far, k ) => [ - 1, 1 ].map( ( s ) => rise( k === 6 ? 300 : 120, 0, { area: oblong( outOf( TOMB, 90, far, s * ( k === 6 ? 150 : 115 ) ), k === 6 ? 52 : 28, k === 6 ? 52 : 28 ), edge: 8 } ) ) ),
				bore( outOf( TOMB, 90, 1040 ), outOf( TOMB, 90, 260 ), 25, 66, 104 ), bore( outOf( TOMB, 90, 170 ), outOf( TOMB, - 90, 170 ), 25, 190, 215 ),
				{ do: 'subside', where: { area: round( outOf( TOMB, 180, 1480 ), 330, 0.08 ), edge: 24, rough: 60 }, floor: - 260, uneven: 16 },
				{ do: 'subside', where: { area: oval( outOf( TOMB, 128, 1500 ), 300, 170, 30 ), edge: 40, rough: 90 }, floor: 14, uneven: 3 },
				// ( what is not bell and not frame; and before them the clear pool in which he goes about who shines )
				...NINE_BELLS.flatMap( ( { u, wide, low }, k ) => {

					// ( the great ones hang lowest: under the small ones, at the other end, there is nothing; and beside each as far as to the one before it, up to the beam )
					const before = NINE_BELLS[ k - 1 ], last = NINE_BELLS[ 8 ], left = before ? before.u + before.wide : - FRAME.half, end = last.u + last.wide + 40;
					const under = rows( before ? before.low - 20 : FRAME.foot - 6, low + 20, 40, 260 ).flatMap( ( [ y, tall ] ) => end - left > 700 ? [ bore( onFrame( left + 300 ), onFrame( end - 300 ), y, 330, tall ), ...[ left + 58, end - 58 ].map( ( at ) => bore( onFrame( at, - 260 ), onFrame( at, 260 ), y, 62, tall ) ) ] : row( onFrame, y, left, end, tall, 260 ) );
					const beside = ( a: ( y: number ) => number, b: ( y: number ) => number ): Act[] => rows( low - 20, FRAME.beam + 20, 60, 130 ).map( ( [ y, tall ] ) => { const [ p, q ] = [ a( y + 0.4 * tall ), b( y + 0.4 * tall ) ]; return bore( onFrame( ( p + q ) / 2, - 230 ), onFrame( ( p + q ) / 2, 230 ), y, Math.max( 20, ( q - p ) / 2.3 ), tall ); } );
					return [ ...under, ...beside( ( y ) => before ? before.u + bellAt( before, y ) : - FRAME.half, ( y ) => u - bellAt( { wide, low }, y ) ), ...( k === 8 ? beside( ( y ) => u + bellAt( { wide, low }, y ), () => end ) : [] ) ];

				} ),
				{ do: 'subside', where: { area: oval( onFrame( 100, 1150 ), 620, 380, HUNG ), edge: 60, rough: 160 }, floor: FRAME.foot - 26, uneven: 5 },
				{ do: 'cleave', from: onFrame( - 600, 1200 ), to: [ - 15100, 20900 ], wide: 230, floor: [ FRAME.foot - 6, 52 ] },
				// ( under the heads of the dragons, with their mouths and their eyes )
				...[ - 1, 1 ].flatMap( ( s ) => [ ...rows( 24, 618 ).flatMap( ( [ low, tall ] ) => row( ( a, b ) => inPit( s, a, b ), low, 192, 650, tall, 180 ) ), bore( inPit( s, 250 ), inPit( s, 660 ), 676, 62, 34 ), ...[ - 90, 90 ].map( ( a ) => socket( inPit( s, 122 ), 90 + a, 0, 818, 36, 44, [ 230, 88 ] ) ), ...[ - 1, 1 ].flatMap( ( v ) => HORN.slice( 1 ).flatMap( ( [ u, far, , , from, to ], k ) => rows( from, to ).map( ( [ low, high ] ) => bore( inPit( s, 1.4 * u, v * ( 1.4 * far - 60 ) ), inPit( s, 1.4 * u, v * ( 1.4 * far + 60 ) ), low, k > 1 ? 74 : 62, high, 0.8 ) ) ) ) ] ),
				// ( the water that the suns bathe in, and its two ways out; and nothing under those that have gone up, but a low round stone in the water under each )
				...[ 96, - 84 ].map( ( a ): Act => ( { do: 'cleave', from: outOf( SUNS, a, 1500 ), to: outOf( SUNS, a, 3500 ), wide: 420, floor: [ - 60, - 60 ] } ) ),
				...TEN_SUNS.flatMap( ( { at, y }, k ) => y > 300 ? ball( at, y, SUN, 28, 6, [ TEN_SUNS[ k - 1 ]?.y, TEN_SUNS[ k + 1 ]?.y ] ) : [] ),
				// ( the shield is narrow at the foot; nothing carries the arrow but the shield )
				...Array.from( { length: 12 }, ( _, k ) => 34 + 50 * k ).flatMap( ( y ) => { const half = 455 * Math.sqrt( Math.max( 0, 1 - ( ( 660 - y - 30 ) / 690 ) ** 2 ) ); return [ [ half, 700 ], [ - 700, - half ] ].flatMap( ( [ a, b ] ) => row( ( u, v ) => onShot( 400 + v, u ), y, a, b, 118, 190 ) ); } ),
				...( [ [ - 1090, 300, 110 ], [ 500, 1500, 110 ], [ - 1090, - 690, 250 ], [ 1130, 1480, 170 ] ] as number[][] ).flatMap( ( [ from, to, half ] ) => { const n = Math.ceil( ( to - from ) / ( 0.5 * half ) ); return beneath( Array.from( { length: n + 1 }, ( _, k ): [ Place, number ] => { const u = from + ( to - from ) * k / n; return [ onShot( u ), arrow( u ) - 62 ]; } ), half, 34 ); } ),
				// ( under the bowed head of the bound one, under his hair, between his ankle and the fetter; and the ropes: what is cut in over and under each )
				...rows( SEAT + 440, 1210 ).flatMap( ( [ low, tall ] ) => row( onTied, low, 244, 580, tall, 270 ) ), ...[ - 1, 1 ].flatMap( ( s ) => rows( SEAT + 12, 960 ).flatMap( ( [ low, tall ] ) => row( ( a, b ) => onTied( b - 60, s * a ), low, 360, 590, tall, 220 ) ) ), ...[ - 24, 24 ].map( ( a ) => socket( onTied( 265 ), TO + a, 0, 1380, 30, 34, [ 235, 130 ] ) ), ...[ - 1, 1 ].flatMap( ( s ) => beneath( [ 0.22, 0.32, 0.42, 0.52, 0.62, 0.72, 0.82 ].map( ( t ): [ Place, number ] => [ onTied( - 90 - 610 * t, s * ( 455 - 60 * t - 330 * t ** 4 ) ), 1200 - 430 * t - 215 ] ), 125, SEAT + 14 ) ),
				...[ - 95, - 145, - 190 ].map( ( u ) => bore( onTied( u, - 120 ), onTied( u, 120 ), 1330, 46, 175 ) ),
				...[ 175, 475 ].flatMap( ( v ) => stack( ( a, b ) => onTied( 900 + b, a ), v, SEAT + 20, SEAT + 300, 40, 90 ) ),
				...[ 760, 875 ].map( ( y ): Act => ( { do: 'burrow', halls: Array.from( { length: 73 }, ( _, k ) => { const a = 5 * k * Math.PI / 180, at = outOf( onTied( - 50 ), TO, 262 * Math.cos( a ), 372 * Math.sin( a ) ); return [ at[ 0 ], y, at[ 1 ], 40, 30 ]; } ) } ) ),
				// ( the pool between the two hills of the high valley, and the brook out of it to both ends )
				{ do: 'subside', where: { area: oval( VALLEY, 300, 210, 8 ), edge: 50, rough: 90 }, floor: LEVEL - 32, uneven: 5 },
				...( [ [ [ 0, 0 ], [ - 330, 230 ], [ - 760, 330 ], [ - 1180, 120 ], [ - 1600, - 140 ], [ - 2350, 60 ] ], [ [ 0, 0 ], [ 320, - 260 ], [ 740, - 400 ], [ 1200, - 130 ], [ 1620, 170 ], [ 2350, - 40 ] ] ] as Place[][] ).map( ( line ): Act => ( { do: 'subside', where: { line: line.map( ( [ u, v ] ) => inValley( u, v ) ), width: 90, rough: 120 }, floor: LEVEL - 17, uneven: 5 } ) ),
				// ( the water in the country: two rounds of it inside the walls, that stop for the four ways )
				...[ [ 800, 16, 40 ], [ 1130, 16, 40 ] ].flatMap( ( [ far, half, gap ] ) => [ 45, 135, 225, 315 ].flatMap( ( a ) => [ - 1, 1 ].map( ( s ): Act => { const [ x, z ] = outOf( [ 0, 0 ], a, Math.SQRT2 ), long = ( far + half - gap ) / 2; return { do: 'subside', where: { area: s < 0 ? oblong( inCountry( Math.sign( x ) * far, Math.sign( z ) * ( gap + long ) ), half, long ) : oblong( inCountry( Math.sign( x ) * ( gap + long ), Math.sign( z ) * far ), long, half ), edge: 8 }, floor: 52, uneven: 0 }; } ) ) ),
				// ( where the dam broke; and the cut through the mountain )
				{ do: 'subside', where: { line: [ outOf( DAM( 0.5 ), 2, - 700 ), outOf( DAM( 0.5 ), 2, 700 ) ], width: 640, rough: 120 }, floor: - 90, uneven: 10 }, { do: 'cleave', from: outOf( SPLIT, - 62, 1000 ), to: outOf( SPLIT, - 62, - 1000 ), wide: 190, floor: [ 26, 70 ] },
				// ( the eyes in the head, the joints of the fingers, the wound in the breast, and through the thighs where the marrow was )
				...[ - 24, 24 ].map( ( a ) => socket( HEAD, 150 + a, 0, 275, 78, 112, [ 590, 250 ] ) ), ...[ 640, 800 ].map( ( y ) => bore( outOf( RAISED_HAND, 200, 78, - 330 ), outOf( RAISED_HAND, 200, 78, 330 ), y, 34, 30 ) ),
				{ do: 'subside', where: { area: round( outOf( BREAST, 60, 60, - 190 ), 95, 0.1 ), edge: 26, rough: 40 }, floor: 190, uneven: 8 }, ...THIGHS.map( ( [ at, way ] ) => bore( outOf( at, way, - 860 ), outOf( at, way, 560 ), 88, 88, 130 ) ),
				// ( of the one that stands: the garden in the flower and the well in that, and where its water goes over the edge )
				{ do: 'subside', where: { area: round( CUT, 330, 0.05 ), edge: 30, rough: 40 }, floor: STANDING - 8, uneven: 5 }, { do: 'subside', where: { area: round( CUT, 96, 0.06 ), edge: 20, rough: 24 }, floor: STANDING - 34, uneven: 3 }, { do: 'cleave', from: CUT, to: outOf( CUT, 182, 1250 ), wide: 84, floor: [ STANDING - 22, STANDING - 40 ] },
				// ( under the lids of the barns )
				...NINE_BARNS.map( ( [ x, z, wide, tall ] ): Act => { const n = Math.ceil( 2 * Math.PI * wide / 17 ); return { do: 'burrow', halls: Array.from( { length: n + 1 }, ( _, k ) => { const [ u, v ] = outOf( [ BARNS[ 0 ] + x, BARNS[ 1 ] + z ], 360 * k / n, wide + 12 ); return [ u, tall - 34, v, 32, 30 ]; } ) }; } ),
				// ( two ways through under each wing of the one that flies )
				...[ - 1, 1 ].flatMap( ( s ) => [ [ 1010, 190, 560 ], [ 1830, 330, 860 ] ].flatMap( ( [ v, half, tall ] ) => [ bore( onWing( 700, s * v ), onWing( - 1300, s * v ), 30, half, tall ), bore( onWing( 700, s * v ), onWing( - 1300, s * v ), 0.45 * tall, 0.6 * half, 0.85 * tall ) ] ) ),
				// ( the water above the gate, the five ways that it goes over, what it has cut away below and the gorge )
				{ do: 'subside', where: { area: oval( [ HORSESHOE[ 0 ], HORSESHOE[ 1 ] - 1000 ], 720, 330 ), edge: 40, rough: 90 }, floor: 334, uneven: 3 }, { do: 'subside', where: { area: round( HORSESHOE, 430, 0.06 ), edge: 16, rough: 40 }, floor: 44, uneven: 8 },
				...FIVE_WATERS.map( ( a ): Act => ( { do: 'cleave', from: outOf( HORSESHOE, a, 1050 ), to: outOf( HORSESHOE, a, 360 ), wide: 130, floor: [ 349, 342 ] } ) ), { do: 'cleave', from: HORSESHOE, to: [ HORSESHOE[ 0 ], HORSESHOE[ 1 ] + 2100 ], wide: 360, floor: [ 40, - 24 ] },
				// ( the birds: what is under their heads, under the wings that they hold up or out, and under their tails; and their eyes )
				...PERCHES.flatMap( ( { at, top, way, wings } ) => { const on = ( u: number, v: number ): Place => outOf( at, way, u - 110, v ); return [
					slot( on, 402, top + 30, top + 400, 62, 140 ), ...[ [ 410, 270, 425 ], [ 485, 20, 438 ], [ 570, 10, 440 ], [ 655, 10, 444 ] ].flatMap( ( [ u, from, to ] ) => stack( on, u, top + from, top + to, 62, 140 ) ), ...rows( 120, top + 215, 62, 560, 0.4 ).flatMap( ( [ y, tall ] ) => row( on, y, 585, 740, tall, 130 ) ), ...[ - 90, 90 ].map( ( a ) => socket( on( 345, 0 ), way + a, 0, top + 565, 28, 36, [ 150, 54 ] ) ),
					...( wings === 2 ? [] : rows( 120, top + 40, 62, 560, 0.4 ).flatMap( ( [ y, tall ] ) => row( ( a, b ) => outOf( at, way, - a, b ), y, 1.25 * perch( top, y ), 860, tall, 470 ) ) ), ...( wings === 2 ? [] : rows( 120, top + 20, 300, 560, 0.4 ).map( ( [ y, tall ] ) => bore( outOf( at, way, - 690, - 470 ), outOf( at, way, - 690, 470 ), y, 190, tall ) ) ),
					...( wings === 2 ? [] : [ - 1, 1 ].flatMap( ( s ) => { const under = ( u: number, b: number ): Place => on( b - 60, s * u ); return [ ...rows( 120, top + ( wings ? 215 : 120 ), 62, 560, 0.4 ).flatMap( ( [ y, tall ] ) => row( under, y, perch( top, 120 ), wings ? 1150 : 740, tall, 440 ) ), ...[ 120, 0.5 * top ].map( ( y ) => slot( under, perch( top, 120 ) + 50, y, top + ( wings ? 200 : 110 ), 86, 440 ) ),
						...( wings ? rows( top + 150, top + 345, 62, 300, 0.3 ).flatMap( ( [ y, tall ] ) => row( under, y, 650, 1150, tall, 320 ) ) : [] ),
						...Array.from( { length: wings ? 10 : 5 }, ( _, k ) => 372 + 80 * k ).flatMap( ( v ) => stack( under, v, top + ( wings ? ( v > 640 ? 270 : 150 ) : 60 ), top + ( wings ? Math.min( 412, 130 + 0.34 * v ) : v - 90 ), 64, wings ? 290 : 430 ) ) ]; } ) ),
				]; } ),
				// ( beside her neck and under her chin, below the hem of the sleeve, and where the ten suns stood over her )
				...[ - 1, 1 ].map( ( s ) => bore( onHer( - 150, 122 * s ), onHer( 130, 122 * s ), ON_TOP + 806, 56, 62 ) ), bore( onHer( 112, - 130 ), onHer( 112, 90 ), ON_TOP + 806, 50, 58 ),
				bore( onHer( 178, 420 ), onHer( 178, - 60 ), ON_TOP + 350, 92, 66 ), bore( onHer( 178, 470 ), onHer( 178, 322 ), ON_TOP + 40, 92, 250 ),
				...Array.from( { length: 10 }, ( _, k ): Act => ( { do: 'strike', at: outOf( BURNT_ONE, 36 * k + 10, 1980 + 110 * Math.sin( 2.2 * k ) ), wide: 640, deep: 120, rim: 70, hill: 0 } ) ),
				// ( the water in his hands and where it runs out between them; and the prints of his feet: the sole, the heel and five toes )
				{ do: 'subside', where: { area: oval( onHands( - 40 ), 380, 560, HELD_OUT ), edge: 50, rough: 30 }, floor: IN_HAND - 60, uneven: 4 }, { do: 'cleave', from: onHands( 0 ), to: onHands( 1050 ), wide: 74, floor: [ IN_HAND + 22, IN_HAND - 16 ] },
				// ( and all that is under them )
				...Array.from( { length: 47 }, ( _, k ) => - 1265 + 55 * k ).flatMap( ( v ) => beneath( Array.from( { length: 40 }, ( _, k ): [ Place, number ] => { const u = - 1110 + 55 * k; return [ onHands( u, v ), backAt( u, v ) ]; } ), 56, 102 ) ), ...Array.from( { length: 12 }, ( _, k ) => - 1210 + 220 * k ).map( ( v ) => bore( onHands( - 340, v ), onHands( 1000, v ), 102, 200, 300 ) ),
				...PRINTS.flatMap( ( [ at, way, side ] ): Act[] => { const on = ( u: number, v: number ): Place => outOf( at, way, u, v * side ), [ ball, heel ] = [ oval( on( 170, 0 ), 250, 190, way ), oval( on( - 260, 20 ), 230, 140, way ) ]; return [ { do: 'subside', where: { any: [ { area: ball, edge: 50, rough: 20 }, { area: heel, edge: 50, rough: 20 }, { area: oblong( on( - 60, 20 ), 260, 120, way ), edge: 50, rough: 20 }, ...( [ [ 500, - 130, 88 ], [ 520, - 10, 64 ], [ 490, 80, 56 ], [ 440, 155, 50 ], [ 370, 215, 46 ] ] as number[][] ).map( ( [ u, v, r ] ) => ( { area: round( on( u, v ), r ), edge: 24 } ) ) ] }, floor: TRODDEN - 42, uneven: 3 } ]; } ),
				// ( the ring of jade: its hole, and what is round about it over its foot )
				...Array.from( { length: 15 }, ( _, k ) => ROUND_ONE.mid - ROUND_ONE.hole + ROUND_ONE.hole * k / 7.5 ).map( ( y ) => ( { y, to: Math.min( ...[ 0.08, 0.3 ].map( ( up ) => Math.sqrt( Math.max( 0, ROUND_ONE.hole ** 2 - ( y + up * ROUND_ONE.hole - ROUND_ONE.mid ) ** 2 ) ) ) ) } ) ).filter( ( { to } ) => to > 0.2 * ROUND_ONE.hole ).flatMap( ( { y, to } ) => row( onRing, y, - to, to, 0.27 * ROUND_ONE.hole, 330 ) ),
				...Array.from( { length: 14 }, ( _, k ) => ROUND_ONE.foot + ( ROUND_ONE.mid - ROUND_ONE.foot ) * k / 14 ).flatMap( ( y ) => { const from = Math.sqrt( ROUND_ONE.out ** 2 - ( y + 50 - ROUND_ONE.mid ) ** 2 ); return [ [ from, 1.5 * ROUND_ONE.out ], [ - 1.5 * ROUND_ONE.out, - from ] ].flatMap( ( [ a, b ] ) => row( onRing, y, a, b, 130, 330 ) ); } ),
				// ( all that is under the mountain on its top, from its tip outwards; and under the crane, but for its leg )
				...( [ [ 5, 0, 26, 52, 56 ], [ 5, 2.5, 38, 52, 104 ], [ 5, 0, 44, 60, 190 ], [ 7.5, 2, 50, 75, 340 ], [ 7.5, 5, 64, 95, 600 ], [ 10, 0, 74, 125, 1060 ] ] as const ).flatMap( ( [ turn, off, apart, half, deep ] ) => Array.from( { length: 360 / turn }, ( _, k ) => k ).flatMap( ( k ) => { const from = ( k % 3 === 0 ? 0 : k % 2 ? 190 : 90 ) + k % 2 * apart / 2 + half - 52; return beneath( Array.from( { length: Math.floor( ( 750 + 1.4 * half - from ) / apart ) + 1 }, ( _, q ) => UPSIDE.tip + 46 + from + apart * q ).map( ( far ): [ Place, number ] => [ outOf( ODD, turn * k + off, far ), UPSIDE.foot + ( UPSIDE.top - UPSIDE.foot - 190 ) * Math.min( 1, ( far - UPSIDE.tip ) / ( UPSIDE.wide - UPSIDE.tip ) ) ** 0.8 ] ), half, 68, [ deep ] ); } ) ),
				...[ [ 325, 185, 330 ], [ 680, 260, 420 ] ].map( ( [ far, half, tall ] ): Act => { const n = Math.ceil( 2 * Math.PI * far / ( 0.45 * half ) ); return { do: 'burrow', halls: Array.from( { length: n + 1 }, ( _, k ) => { const [ x, z ] = outOf( ODD, 360 * k / n, far ); return [ x, 68, z, half, tall ]; } ) }; } ),
				...Array.from( { length: 17 }, ( _, k ) => - 400 + 50 * k ).flatMap( ( v ) => [ [ - 820, - 88 ], [ 88, 920 ] ].map( ( [ a, b ] ) => Math.abs( v ) < 90 ? [ a, b ] : a < 0 ? [ a, b + 88 ] : [ a - 88, b ] ).flatMap( ( [ a, b ] ) => beneath( Array.from( { length: Math.ceil( ( b - a ) / 50 ) + 1 }, ( _, k ): [ Place, number ] => { const u = Math.min( b, a + 50 * k ); return [ onCrane( u, v ), crop( u ) + 90 * ( v / 200 ) ** 2 ]; } ), 52, 68 ) ) ), ...[ - 380, - 185, 185, 380 ].map( ( v ) => bore( onCrane( - 800, v ), onCrane( 900, v ), 68, 110, 370 ) ), ...[ - 1, 1 ].map( ( s ) => bore( onCrane( 190 * s ), onCrane( 860 * s ), 68, 110, 370 ) ),
				// ( and the one large stone that all those halls left hanging under its rim )
				bore( outOf( ODD, 103, 634 ), outOf( ODD, 118, 634 ), 1255, 60, 100 ),
				// ( what is air in the arch: all of it before and behind the chime, and between those what is over the chime and under it, but for what it hangs by )
				...Array.from( { length: 9 }, ( _, k ) => - 200 + 50 * k ).flatMap( ( v ) => { const at = Array.from( { length: 35 }, ( _, k ) => - 799 + 47 * k ).map( ( u ) => ( { u, place: onArch( u, v ), roof: ON_SAND + ARCH.room * Math.sqrt( 1 - ( u / ( ARCH.half + 15 ) ) ** 2 ) * ( 1 + 0.03 * Math.sin( 0.011 * u ) ), stone: Math.abs( v ) < 80 ? chimeAt( u ) : null } ) ); return [
					...beneath( at.map( ( { place, roof, stone } ): [ Place, number, number? ] => [ place, stone ? ON_SAND + stone[ 0 ] : roof ] ), 52, ON_SAND + 9 ),
					...[ - 1, 1 ].flatMap( ( s ) => beneath( at.filter( ( { u, stone } ) => stone && u * s > ( Math.abs( v ) < 80 ? 62 : 0 ) ).map( ( { place, roof, stone } ): [ Place, number, number? ] => [ place, roof, ON_SAND + stone![ 1 ] ] ), 46, ON_SAND ) ),
				]; } ), ...[ - 200, - 65, 65, 200 ].map( ( v ) => bore( onArch( - 680, v ), onArch( 680, v ), ON_SAND + 9, 100, 320 ) ),
				// ( under the jaws of the beasts on both sides of the way )
				...BEASTS.flatMap( ( { kind, on, beside, across, seat, size } ) => [ - 1, 1 ].flatMap( ( s ) => { const way = across ? 90 - 90 * s : 90, chin = CHIN[ kind ]; if ( ! chin ) return []; const [ from, to, half, jaw, paws ] = chin.map( ( n ) => size * n ), at = onWayTo( on, beside * s ); return [ - 1, 0, 1 ].flatMap( ( v ) => beneath( Array.from( { length: 5 }, ( _, k ): [ Place, number ] => [ outOf( at, way, from + ( to - from ) * k / 4, v * half ), seat + jaw ] ), 40, seat + paws ) ); } ) ),
				// ( under each tier of the canopy, and under the lowest a round mere; and through both ends of the half ring )
				...TIERS.flatMap( ( [ wide, y ], q ) => { const low = q ? TIERS[ q - 1 ][ 1 ] + 6 : 236, rim = 1.32 * ( q ? TIERS[ q - 1 ][ 0 ] : wide ); return rows( low, y - 76, 40, 130, 0.3 ).flatMap( ( [ h, tall ] ) => [ [ 92 - 8 * q, 0.56 * wide ], [ 0.44 * wide, Math.min( rim, 1.3 * wide ) ] ].map( ( [ a, b ] ): Act => { const half = ( b - a ) / 2, far = ( a + b ) / 2, n = Math.ceil( 2 * Math.PI * far / ( 0.58 * half ) ); return { do: 'burrow', halls: Array.from( { length: n + 1 }, ( _, k ) => { const [ u, v ] = outOf( JOY, 360 * k / n, far ); return [ u, h, v, half, tall ]; } ) }; } ) ); } ),
				...[ 26, 154 ].map( ( a ) => bore( outOf( JOY, a, 1100 ), outOf( JOY, a, 2000 ), 590, 66, 120 ) ),
				// ( the jar stands in the sea; its top is level, with a lake in the middle that runs out over the rim on three sides; and its waist )
				{ do: 'subside', where: { any: ring( ISLAND, 2900, 0.34, 1720, 190 ).map( ( s ) => ( { ...s, rough: 520 } ) ) }, floor: - 46, uneven: 8 },
				{ do: 'cleave', from: outOf( ISLAND, 38, 2100 ), to: outOf( ISLAND, 38, 5200 ), wide: 620, floor: [ - 40, - 60 ] },
				{ do: 'subside', where: { area: round( ISLAND, 1330, 0.08 ), edge: 120, rough: 200 }, floor: JAR.tall - 130, uneven: 16 },
				{ do: 'subside', where: { area: round( ISLAND, 430, 0.2 ), edge: 60, rough: 120 }, floor: JAR.tall - 190, uneven: 8 },
				// ( and nothing stands out so far beyond its rim that the waist would cut it off to hang by itself )
				{ do: 'subside', where: { any: ring( ISLAND, 1700, 0, 940, 30 ) }, floor: 700, uneven: 30 },
				...[ 15, 128, 255 ].map( ( a ): Act => ( { do: 'cleave', from: outOf( ISLAND, a, 250 ), to: outOf( ISLAND, a, 1900 ), wide: 110, floor: [ JAR.tall - 156, JAR.tall - 170 ] } ) ),
				...[ [ JAR.waist + 520, 620, 520, 1400 ], [ JAR.waist + 800, 1300, 380, 1080 ], [ JAR.waist + 1080, 520, 420, 1750 ] ].map( ( [ far, y, half, tall ] ): Act => ( { do: 'burrow', halls: Array.from( { length: 42 }, ( _, k ) => { const [ x, z ] = outOf( ISLAND, 360 * k / 41, far ); return [ x, y, z, half, tall ]; } ) } ) ),
				{ do: 'burrow', halls: [ - 1700, - 1250, - 800, - 350, 100, 550, 1000, 1450 ].map( ( z, k ) => [ END[ 0 ] + 180 + 50 * Math.sin( 1.7 * k ), 1330 + 12 * k, z, 165, 250 ] ) },
				{ do: 'subside', where: { area: [ [ - 1800, - 460 ], [ 1800, - 460 ], [ 1800, 460 ], [ - 1800, 460 ] ].map( ( [ u, v ] ) => onIt( u, v ) ), edge: 20, rough: 8 }, floor: 90, uneven: 1 },
				// ( its neck and its waist, drawn in from both sides )
				...[ - 1, 1 ].flatMap( ( side ) => [ [ - 1000, 560 ], [ 850, 575 ] ].map( ( [ u, v ] ): Act => ( { do: 'subside', where: { area: round( onIt( u, side * v ), 310 ), edge: 16, rough: 8 }, floor: - 50, uneven: 3 } ) ) ),
				// ( the strings of the zither, and the bridge that they go over at its head and at its tail )
				...STRINGS.map( ( k ) => rise( 60, 0, { line: [ onIt( - 1315, 64 * k ), onIt( 1560, 64 * k ) ], width: 24, rough: 2 } ) ),
				...[ [ - 1430, 120, 62 ], [ 1650, 70, 46 ] ].map( ( [ u, tall, width ] ) => rise( tall, 0, { line: [ onIt( u, - 300 ), onIt( u, 300 ) ], width, rough: 4 } ) ),
				...STRUCK.map( ( [ x, z, wide, deep ] ): Act => ( { do: 'strike', at: [ FIELD[ 0 ] + x, FIELD[ 1 ] + z ], wide, deep, rim: 0.36 * deep, hill: wide > 1000 ? 40 : 0 } ) ),
				...[ - 330, 0, 330 ].map( ( off, k ): Act => ( { do: 'cleave', from: [ FIELD[ 0 ] + 1250 + 0.7 * off, FIELD[ 1 ] - 1150 + 0.72 * off ], to: [ FIELD[ 0 ] - 1150 + 0.7 * off, FIELD[ 1 ] + 1000 + 0.72 * off ], wide: 130 + 40 * ( k % 2 ), floor: [ 90, 34 ] } ) ),
				// ( the bank that he lies on is even, and there he lies: slice by slice, one arm beside him, one leg stretched out )
				{ do: 'subside', where: { line: [ onHim( - 2950 ), onHim( 2650 ) ], width: 1000, rough: 160 }, floor: 24, uneven: 6 },
				...LAID.flatMap( ( { x, tall, wide, off } ) => [ 1, 0.86, 0.68, 0.44 ].map( ( part ) => rise( tall / 4, 0.12, { area: [ [ - SLICE, - part * wide - 45 ], [ SLICE, - part * wide - 45 ], [ SLICE, part * wide + 45 ], [ - SLICE, part * wide + 45 ] ].map( ( [ u, v ] ) => onHim( x + u, off + v ) ), edge: SLICE, rough: 45 } ) ) ),
				rise( 260, 0.1, { line: [ onHim( 350, - 230 ), onHim( 2500, - 240 ) ], width: 190, rough: 30 } ),
				rise( 330, 0.1, { line: [ onHim( - 1420, 690 ), onHim( - 500, 760 ), onHim( 250, 560 ) ], width: 210, rough: 30 } ),
				{ do: 'subside', where: { area: round( THREE, 340, 0.2 ), edge: 50, rough: 90 }, floor: 100, uneven: 5 },
				{ do: 'subside', where: { area: [ [ DEEP[ 0 ] - 520, DEEP[ 1 ] - 520 ], [ DEEP[ 0 ] + 520, DEEP[ 1 ] - 520 ], [ DEEP[ 0 ] + 520, DEEP[ 1 ] + 520 ], [ DEEP[ 0 ] - 520, DEEP[ 1 ] + 520 ] ], edge: 16, rough: 24 }, floor: - 260, uneven: 20 },
				{ do: 'subside', where: { area: round( DRINKER, 640, 0.12 ), edge: 40, rough: 110 }, floor: - 60, uneven: 12 },
				{ do: 'subside', where: { area: round( NEST, 430, 0.12 ), edge: 40, rough: 90 }, floor: 330, uneven: 14 },
				{ do: 'cleave', from: [ POOL[ 0 ] + 200, POOL[ 1 ] ], to: [ POOL[ 0 ] + 2600, POOL[ 1 ] - 100 ], wide: 300, floor: [ 2540, 2525 ] },
				{ do: 'subside', where: { area: round( POOL, 800, 0.12 ), edge: 60, rough: 120 }, floor: 2450, uneven: 14 },
				{ do: 'subside', where: { any: [ ...ring( LAKE, 2500, 0.28, 880, 320 ), ...ring( THUNDER, 1750, 0.05, 620, 160 ), { area: round( ALIKE, 1050, 0.12 ), edge: 160, rough: 260 } ] }, floor: - 20, uneven: 7 },
				{ do: 'water', cut: 3e-6, lakes: 4, springs: [ ...SPRINGS, ...STREAMS, ...DRAGON.map( ( at ) => ( { at, gives: 7e6 } ) ), { at: [ POOL[ 0 ] - 500, POOL[ 1 ] ], gives: 260e6 }, { at: ISLAND, gives: 240e6 }, { at: outOf( BATH, 0, 400 ), gives: 5e6 }, ...MOONS.map( ( { k, at } ) => ( { at: outOf( at, 0, ( k > 6 ? - 1 : 1 ) * ( MOON - 30 ) ), gives: 1.2e6 } ) ) ] },
				...[ DROWNED, EASTERN_SEA, BLACK ].map( ( area ): Act => ( { do: 'pierce', where: { area, edge: 2000 }, apart: 2300, share: 0.7, thick: 330, least: 110 } ) ),
				{ do: 'pierce', where: { area: round( GATE, 1500 ), edge: 400 }, apart: 700, share: 1, thick: 460, least: 110 },
				// and hot water full of lime came up round the warm bay
				{ do: 'terrace', where: { area: BATHS, edge: 260, rough: 300 }, apart: 26, step: 4, wide: [ 10, 46 ], long: [ 0.3, 1.8 ] },
				// ( and what the well of the jade has laid down round it, bowl under bowl )
				{ do: 'terrace', where: { area: round( JADE_WELL, 1650, 0.1 ), edge: 200, rough: 260 }, apart: 30, step: 14, wide: [ 30, 120 ], long: [ 0.4, 1.7 ] },
			] },
			// and in the desert the wind has had the sand in hand since
			{ years: 400, steps: 1, acts: [
				{ do: 'blow', of: 'sand', carries: 40, turns: 8, winds: [ { to: [ 1, 0.35 ], share: 0.75 }, { to: [ 0.5, 1 ], share: 0.25 } ], lies: { thick: 32, uneven: 1.7, where: { area: SANDS, edge: 2200, rough: 1800 } } },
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
