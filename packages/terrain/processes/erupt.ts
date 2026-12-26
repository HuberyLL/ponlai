// Erupting: matter comes up through a vent and is laid on the ground round it, each kind as a layer of its own.
//
// Lava runs downhill: a cell passes on what it cannot hold back, and it holds back the more the less
// steep it is, so a flow is thin on a slope and thick on level ground, and ends in a steep front. Ash
// falls from the air on all of it, thickest at the vent. The vent blows itself clear: a hollow open to
// the sky, with what has slid off its walls at the slope it rests at.
import type { Chart, Hollow, Process, Setting } from '../kernel/types.ts';
import { cellAt, cellX, cellZ, DI, DIAGONAL, DJ } from '../kernel/chart.ts';
import { addHollow, cutOpen, POINT } from '../kernel/hollow.ts';
import { lay } from '../kernel/laid.ts';
import { hash, layered } from '../kernel/maths.ts';
import { newQueue, type Queue } from '../kernel/queue.ts';

export interface EruptNumbers {
	/** where it breaks out: x and z, how wide the mouth is there and how far into the ground it blows, metres, and the share of all that comes up there */
	vents: { at: [ number, number ]; wide: number; deep: number; share: number }[];
	/** what runs from the vents over the whole era: which of the recipe's kinds of rock, m³ in all and in one flow, and how thick it stands on level ground, metres */
	lava?: { of: string; volume: number; flow: number; stiff: number };
	/** what falls round them over the whole era: which kind, m³, and how far from a vent it is half as thick, metres */
	ash: { of: string; volume: number; half: number };
	/** the room under the first vent that it all comes from, if that is not filled again: how wide, and how far under the ground there, metres */
	chamber?: { wide: number; under: number };
}

/**
 * What lava needs on its way over a chart: how much comes to each cell, how much higher or lower a cell
 * counts, the run that passed it last, and queues that give back the highest cell first and the lowest first.
 */
interface Way { chart: Chart; sea: number; comes: Float64Array; wander: Float64Array; passed: Int32Array; runs: number; depth: Float64Array; high: Queue; height: Float64Array; low: Queue }

/** how many holes a flow can fill on its way before it is spent */
const SPILLS = 60;

/** The open top of a vent: half the width at each of its points, and how low it may lie. */
interface Mouth { hollow: Hollow; x: number; z: number; wide: number; halves: number[]; lowest: number }

/** how uneven the ground is that lava finds its way over, as a slope: on an even one it would keep to the lines of the grid */
const WANDER = 0.5;

export function erupt( { vents, ash, lava, chamber }: EruptNumbers ): Process {

	let way: Way, mouths: Mouth[], room: Hollow | null = null, flows = 0, owed = 0;
	return {
		name: 'erupt',
		begin( chart, set, above ) {

			// the finer levels have it from the first
			if ( above ) return;
			const n = chart.rock.length, depth = new Float64Array( n ), height = new Float64Array( n );
			way = { chart, sea: set.laws.sea ?? - Infinity, comes: new Float64Array( n ), wander: new Float64Array( n ), passed: new Int32Array( n ), runs: 0, depth, high: newQueue( depth ), height, low: newQueue( height ) };
			for ( let k = 0; k < n; k ++ ) way.wander[ k ] = WANDER * chart.cell * layered( cellX( chart, k ), cellZ( chart, k ), 7 * chart.cell, 3, set.seed + 112 );
			mouths = vents.map( ( { at: [ x, z ], wide, deep }, v ) => {

				// longer one way than the other, and wider at one end
				const lot = ( k: number ): number => hash( v, k, 111, set.seed ), a = 0.4 * wide * ( lot( 0 ) - 0.5 ), b = 0.4 * wide * ( lot( 1 ) - 0.5 );
				const hollow = addHollow( chart, Float64Array.from( [ x - a, 0, z - b, 0, 0, 0, x + a, 0, z + b, 0, 0, 0 ] ) );
				return { hollow, x, z, wide, halves: [ 0.4 * wide, wide * ( 0.28 + 0.12 * lot( 2 ) ) ], lowest: chart.rock[ cellAt( chart, x, z ) ] - deep };

			} );
			if ( ! chamber ) return;
			const { x, z } = mouths[ 0 ], point = [ x, chart.rock[ cellAt( chart, x, z ) ] - chamber.under, z, 0.5 * chamber.wide, 0, - 1 ];
			room = addHollow( chart, Float64Array.from( [ ...point, ...point ] ) );

		},
		step( chart, set, years, era ) {

			if ( lava ) {

				lay( chart, lava.of );
				owed += lava.volume * years / era;
				for ( ; owed > 0; flows ++ ) {

					const lot = ( k: number ): number => hash( flows, k, 110, set.seed );
					let v = 0, pick = lot( 0 );
					while ( v < vents.length - 1 && pick >= vents[ v ].share ) pick -= vents[ v ++ ].share;
					// a few large ones carry most of it, and each comes over the rim where that is lowest
					const volume = lava.flow * ( 0.25 + 3 * lot( 1 ) * lot( 1 ) * lot( 1 ) ), { over } = pond( way, cellAt( chart, mouths[ v ].x, mouths[ v ].z ), Infinity );
					if ( over ) run( way, over[ 0 ], volume / ( chart.cell * chart.cell ), lava.stiff );
					owed -= volume;

				}

			}
			lay( chart, ash.of );
			for ( const { at: [ x, z ], share } of vents ) fallOut( chart, x, z, ash.volume * share * years / era, ash.half * Math.sqrt( share ) );
			for ( const m of mouths ) blowClear( chart, set, m );
			// it is as high as what has come out of it takes
			if ( room ) for ( let o = 0; o < room.line.length; o += POINT ) room.line[ o + 4 ] += ( ash.volume + ( lava?.volume ?? 0 ) ) * years / era / ( 3.141592653589793 * room.line[ o + 3 ] * room.line[ o + 3 ] );

		},
	};

}

/** how deep a mouth is, as a share of half its width */
const DEEP = 0.8;

/** Lets a volume fall round a place, half as thick `half` metres from it as there. */
function fallOut( chart: Chart, x: number, z: number, volume: number, half: number ): void {

	// 1 / ( 1 + ( d / s )² )² falls off fast near by and slowly far away, and has a volume of pi s²
	const s = 1.554 * half, most = volume / ( 3.141592653589793 * s * s );
	for ( let k = 0; k < chart.rock.length; k ++ ) {

		const dx = cellX( chart, k ) - x, dz = cellZ( chart, k ) - z, f = 1 / ( 1 + ( dx * dx + dz * dz ) / ( s * s ) );
		chart.rock[ k ] += most * f * f;

	}

}

/** the cell beside a cell, or - 1 beyond the chart */
function beside( { w, h }: Chart, k: number, d: number ): number {

	const i = k % w + DI[ d ], j = Math.floor( k / w ) + DJ[ d ];
	return i < 0 || j < 0 || i >= w || j >= h ? - 1 : j * w + i;

}

/** how thick lava can stand on a cell, metres: thin where that is steep. Water chills it, and it piles up until it is out of that */
function thickness( { chart, sea }: Way, k: number, stiff: number ): number {

	const { rock, cell } = chart;
	let steep = 0;
	for ( let d = 0; d < 8; d ++ ) {

		const c = beside( chart, k, d );
		if ( c >= 0 ) steep = Math.max( steep, ( rock[ k ] - rock[ c ] ) / ( d < 4 ? cell : cell * DIAGONAL ) );

	}
	const dry = stiff / ( 1 + 4 * steep );
	const deep = Math.max( sea, chart.pool[ k ] ) - rock[ k ];
	return deep > 0 ? Math.min( 3 * dry, deep + dry ) : dry;

}

/**
 * Lets lava run from a cell and stand where it stops, as many metres as it would stand on one cell. From
 * the highest cell down each keeps what it can hold back and shares the rest among those its surface
 * looks down on. What comes to a cell with none of those left spreads from there.
 */
function run( way: Way, from: number, metres: number, stiff: number ): void {

	const { chart, comes, wander, passed, depth, high } = way, { rock } = chart, drop = new Float64Array( 8 ), sources: [ number, number ][] = [ [ from, metres ] ];
	const give = ( k: number, m: number ): void => {

		if ( ! comes[ k ] ) {

			depth[ k ] = - rock[ k ];
			high.push( k );

		}
		comes[ k ] += m;

	};
	for ( let q = 0; q < sources.length && q < SPILLS; q ++ ) {

		const kept: [ number, number ][] = [], stuck: [ number, number ][] = [];
		way.runs ++;
		give( ...sources[ q ] );
		while ( high.size() ) {

			const k = high.pop(), m = comes[ k ], thick = thickness( way, k, stiff ), keep = Math.min( m, thick );
			comes[ k ] = 0;
			passed[ k ] = way.runs;
			kept.push( [ k, keep ] );
			if ( m === keep ) continue;
			let all = 0;
			for ( let d = 0; d < 8; d ++ ) {

				const c = beside( chart, k, d ), down = c < 0 || passed[ c ] === way.runs ? 0 : rock[ k ] + thick - rock[ c ];
				// the slope to it, times the width of the way there: cells meet more broadly at a side than at a corner
				drop[ d ] = down > 0 ? Math.max( 0.01, down + wander[ k ] - wander[ c ] ) * ( d < 4 ? 1 : 0.5 ) : 0;
				all += drop[ d ];

			}
			if ( all === 0 ) stuck.push( [ k, m - keep ] );
			for ( let d = 0; d < 8; d ++ ) if ( drop[ d ] > 0 ) give( beside( chart, k, d ), ( m - keep ) * drop[ d ] / all );

		}
		for ( const [ k, m ] of kept ) rock[ k ] += m;
		for ( const [ k, m ] of stuck ) {

			const over = spread( way, k, m, stiff );
			if ( over ) sources.push( over );

		}

	}

}

/**
 * Lets lava spread from a cell, always over the lowest ground it has reached, and stand there as thick as
 * it can. Shut in by higher ground it rises, and gives back where it runs over the edge and how much of it.
 */
function spread( way: Way, from: number, metres: number, stiff: number ): [ number, number ] | null {

	const { chart, height, low } = way, { rock } = chart, seen = new Set( [ from ] ), kept: [ number, number ][] = [];
	let left = metres;
	height[ from ] = rock[ from ];
	low.push( from );
	while ( low.size() && left > 0 ) {

		const c = low.pop(), thick = Math.min( left, thickness( way, c, stiff ) );
		kept.push( [ c, thick ] );
		left -= thick;
		// every other cell passes nothing on over its corners, or lava would get further that way than along the sides
		for ( let d = 0; d < ( hash( chart.i0 + c % chart.w, chart.j0 + Math.floor( c / chart.w ), 113, 0 ) < 0.5 ? 4 : 8 ); d ++ ) {

			const o = beside( chart, c, d );
			if ( o < 0 || seen.has( o ) || rock[ o ] >= rock[ c ] + thick ) continue;
			seen.add( o );
			height[ o ] = rock[ o ];
			low.push( o );

		}

	}
	low.clear();
	for ( const [ k, m ] of kept ) rock[ k ] += m;
	if ( left <= 0 ) return null;
	const { inside, level, over } = pond( way, from, left );
	for ( const c of inside ) rock[ c ] = level;
	return over;

}

/**
 * Lava that stands level in a hole and rises until it is all in or runs over the edge: which cells it
 * covers, how high it stands, and where it runs over and how much of it, if it does.
 */
function pond( { chart, height, low }: Way, k: number, metres: number ): { inside: number[]; level: number; over: [ number, number ] | null } {

	const { rock } = chart, inside: number[] = [], seen = new Set( [ k ] );
	let level = rock[ k ], left = metres, over: [ number, number ] | null = null;
	height[ k ] = level;
	low.push( k );
	while ( low.size() ) {

		const c = low.pop(), room = inside.length * ( rock[ c ] - level );
		if ( rock[ c ] < level ) { over = [ c, left ]; break; }
		if ( room >= left ) { level += left / inside.length; break; }
		left -= room;
		level = rock[ c ];
		inside.push( c );
		for ( let d = 0; d < 8; d ++ ) {

			const o = beside( chart, c, d );
			if ( o < 0 || seen.has( o ) ) continue;
			seen.add( o );
			height[ o ] = rock[ o ];
			low.push( o );

		}

	}
	low.clear();
	return { inside, level, over };

}

/**
 * Clears a mouth: its floor lies as deep under the lowest side of its rim as its width allows, or as low
 * as it may, and up to the walls lies what has slid off them. While the rim is no higher than that it is choked.
 */
function blowClear( chart: Chart, set: Setting, { hollow: { line }, x, z, wide, halves, lowest }: Mouth ): void {

	const { rock, sinks, w, cell } = chart, from = 0.6 * wide, to = from + 2.5 * cell, a = cellAt( chart, x - to, z - to ), b = cellAt( chart, x + to, z + to ), near: number[] = [];
	for ( let j = Math.floor( a / w ); j <= Math.floor( b / w ); j ++ ) for ( let i = a % w; i <= b % w; i ++ ) near.push( j * w + i );
	let rim = Infinity;
	for ( const k of near ) {

		const dx = cellX( chart, k ) - x, dz = cellZ( chart, k ) - z, d = Math.sqrt( dx * dx + dz * dz );
		if ( d > from && d < to ) rim = Math.min( rim, rock[ k ] );

	}
	halves.forEach( ( half, q ) => {

		const o = q * POINT, deep = Math.max( 0, Math.min( DEEP * half, rim - lowest ) );
		line[ o + 1 ] = rim - deep;
		line[ o + 3 ] = deep > 0 ? half : 0;
		line[ o + 4 ] = line[ o + 5 ] = deep;

	} );
	cutOpen( chart, set );
	// the cells that its wall runs through are its rim, and no higher than the ground outside
	const all = [ 0, 1, 2, 3, 4, 5, 6, 7 ], edge = new Set( near.filter( ( k ) => ! sinks[ k ] && all.some( ( d ) => sinks[ beside( chart, k, d ) ] ) ) );
	for ( const k of edge ) {

		const out = all.map( ( d ) => beside( chart, k, d ) ).filter( ( c ) => c >= 0 && ! sinks[ c ] && ! edge.has( c ) );
		rock[ k ] = Math.min( rock[ k ], out.length ? out.reduce( ( sum, c ) => sum + rock[ c ], 0 ) / out.length : rim );

	}
	for ( const k of edge ) sinks[ k ] = 1;

}
