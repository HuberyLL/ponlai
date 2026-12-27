// Dissolving: water that has sunk into the rock goes the easiest way through it to the rivers that run
// lowest, and takes the rock along. The more water comes together, the wider the way.
//
// The way is found from those rivers inwards, like that of water over the ground; but down there it is
// no matter what is steep, only how readily the rock gives way: the cheapest path through the rock, as
// Paris and others ( 2021 ) grow cave networks.
//
// Seen closely, it takes most from the soft beds, and where the water turns it scoops the walls out: bowls
// side by side that meet in sharp edges.
import type { Chart, Hollow, Process, Setting, Spot } from '../kernel/types.ts';
import { cellAt, cellX, cellZ, DI, DIAGONAL, DJ } from '../kernel/chart.ts';
import { addHollow, POINT } from '../kernel/hollow.ts';
import { hash, layered, mix } from '../kernel/maths.ts';
import { newQueue } from '../kernel/queue.ts';

export interface DissolveNumbers {
	/** how fast a way widens */
	take: number;
	/** the rivers it comes out at: the ground whose water they carry at least, m² */
	out: number;
	/** the ground whose water has to come together before there is a way at all, m² */
	gathers: number;
	/** how much it falls on its way out, rise over run */
	fall: number;
	/** how wide the ground dips at most where the water goes down, metres, and how deep, as a share of that */
	dips: [ number, number ];
}

/** How deep the walls are scooped out, and how far apart their hardest and softest beds stand, metres. */
export interface ScoopNumbers { scoops: number; ledges: number }

/** Where water goes down from the ground to the head of a way. */
interface Head { x: number; z: number; wide: number; deep: number }

/** points to each cell that a way passes */
const POINTS = 2;

/** On the last level it needs only the numbers of the walls. */
export function dissolve( p: DissolveNumbers & Partial<ScoopNumbers> ): Process {

	const { scoops = 0, ledges = 0 } = p;

	/** the water that passes each point, as a root of the ground it comes from, metres */
	let carries: Float64Array[] = [], ways: Hollow[] = [], heads: Head[] = [];
	return {
		name: 'dissolve',
		begin( chart, set, above ) {

			// the finer levels have it from the first
			if ( above ) return;
			const found = trace( chart, set, p );
			carries = found.map( ( f ) => f.carries );
			ways = found.map( ( f ) => addHollow( chart, f.line ) );
			heads = ways.map( ( { id, line } ) => {

				// it goes down through a shaft
				const [ x, floor, z ] = line, lot = ( f: number ): number => hash( id, f, 33, set.seed ), half = 4 + 3 * lot( 2 ), end = [ x, floor, z, half, half, 0 ];
				addHollow( chart, Float64Array.from( [ ...end, ...end ] ) );
				const wide = p.dips[ 0 ] * ( 0.4 + 0.6 * lot( 0 ) );
				return { x, z, wide, deep: p.dips[ 1 ] * wide * ( 0.3 + 0.7 * lot( 1 ) ) };

			} );
			for ( const { x, z } of heads ) chart.sinks[ cellAt( chart, x, z ) ] = 1;

		},
		step( chart, set, years, era ) {

			const { cell } = chart;
			for ( const { x, z, wide, deep } of heads ) {

				const a = cellAt( chart, x - 1.5 * wide, z - 1.5 * wide ), b = cellAt( chart, x + 1.5 * wide, z + 1.5 * wide );
				for ( let j = Math.floor( a / chart.w ); j <= Math.floor( b / chart.w ); j ++ ) for ( let i = a % chart.w; i <= b % chart.w; i ++ ) {

					const k = j * chart.w + i, dx = cellX( chart, k ) - x, dz = cellZ( chart, k ) - z;
					const r = ( 1 + 0.5 * layered( cellX( chart, k ), cellZ( chart, k ), 130, 2, set.seed + 104 ) ) / wide, s = 1 - ( dx * dx + dz * dz ) * r * r;
					if ( s > 0 ) chart.rock[ k ] -= deep * years / era * s * s;

				}

			}
			ways.forEach( ( { line }, l ) => {

				for ( let q = 0, o = 0; o < line.length; q ++, o += POINT ) {

					const x = line[ o ], z = line[ o + 2 ];
					line[ o + 3 ] += p.take * years * carries[ l ][ q ] * set.rock.wear( x, line[ o + 1 ], z, cell ) * ( 1 + 0.8 * layered( x, z, 170, 2, set.seed + 103 ) );
					// higher than wide in some stretches, wider than high in others
					line[ o + 4 ] = line[ o + 3 ] * ( 1.6 + 0.9 * layered( x, z, 260, 2, set.seed + 101 ) );

				}

			} );

		},
		at: scoops || ledges ? ( set, spot, width ) => spot.inside ? worn( set, spot, width, scoops, ledges ) : 0 : undefined,
	};

}

/** how long the bowls are, metres: large ones, and in them small ones; they are as deep as they are long, in a measure */
const BOWLS = [ 7.5, 2.4 ];

/** Metres of rock lost at one spot of a wall. */
function worn( set: Setting, { x, y, z }: Spot, width: number, scoops: number, ledges: number ): number {

	const [ long, short ] = BOWLS;
	return ledges * ( 0.5 - between( set, x, y, z ) ) + scoops * bowl( x, y, z, long, set.seed + 141 ) + ( width < 0.8 * short ? scoops * short / long * bowl( x, y, z, short, set.seed + 142 ) : 0 );

}

/** metres over which one bed passes into the next */
const PASSES = 1.2;

/** how hard the rock is at a place, 0 to 1, without a step from bed to bed */
function between( { rock }: Setting, x: number, y: number, z: number ): number {

	const own = rock.bed( x, y, z ), up = rock.bed( x, y + PASSES / 2, z ), down = rock.bed( x, y - PASSES / 2, z ), hard = rock.hardness( own );
	if ( up !== own ) return mix( hard, rock.hardness( up ), 0.5 - ( rock.floor( x, y + PASSES / 2, z ) - y ) / PASSES );
	if ( down !== own ) return mix( hard, rock.hardness( down ), 0.5 - ( y - rock.floor( x, y, z ) ) / PASSES );
	return hard;

}

/** how deep the bowls of a length are at a place: 1 in the middle of one, least where they meet. They lie flat, a little longer than they are high */
function bowl( x: number, y: number, z: number, long: number, seed: number ): number {

	const a = x / long, b = y / ( 0.7 * long ), c = z / long, i = Math.floor( a ), j = Math.floor( b ), k = Math.floor( c );
	let near = 1;
	for ( let w = k - 1; w <= k + 1; w ++ ) for ( let v = j - 1; v <= j + 1; v ++ ) for ( let u = i - 1; u <= i + 1; u ++ ) {

		const s = seed + w * 7919, dx = u + hash( u, v, 1, s ) - a, dy = v + hash( u, v, 2, s ) - b, dz = w + hash( u, v, 3, s ) - c;
		near = Math.min( near, dx * dx + dy * dy + dz * dz );

	}
	return 1 - near;

}

/** Finds the ways of the water that sinks on a chart, each from its head to where it joins another or comes out. */
function trace( chart: Chart, set: Setting, p: DissolveNumbers ): { line: Float64Array; carries: Float64Array }[] {

	const { w, h, cell, rock, flow } = chart, n = rock.length, next = new Int32Array( n ).fill( - 1 ), floor = new Float64Array( n ), cost = new Float64Array( n ), queue = newQueue( cost ), order: number[] = [];
	const visit = ( k: number ): void => {

		order.push( k );
		const i = k % w, j = ( k - i ) / w;
		for ( let d = 0; d < 8; d ++ ) {

			const a = i + DI[ d ], b = j + DJ[ d ], c = b * w + a, far = cell * ( d < 4 ? 1 : DIAGONAL );
			if ( a < 0 || b < 0 || a >= w || b >= h || next[ c ] >= 0 ) continue;
			floor[ c ] = floor[ k ] + p.fall * far;
			next[ c ] = k;
			// ground that is lower than the way is where it comes out
			if ( rock[ c ] < floor[ c ] ) {

				floor[ c ] = rock[ c ];
				next[ c ] = c;

			}
			// a little easier goes a long way: water keeps to the weakest rock, and which cracks let it through is a lot of each stretch
			const x = cellX( chart, c ), z = cellZ( chart, c ), ease = set.rock.wear( x, floor[ c ], z, cell ) * ( 1 + 0.9 * layered( x, z, 230, 3, set.seed + 102 ) ) * ( 0.8 + 0.4 * hash( chart.i0 + a, chart.j0 + b, 32, set.seed ) );
			cost[ c ] = cost[ k ] + far / ( ease * ease * ease );
			queue.push( c );

		}

	};
	for ( let k = 0; k < n; k ++ ) if ( flow[ k ] >= p.out ) {

		next[ k ] = k;
		floor[ k ] = rock[ k ];

	}
	for ( let k = 0; k < n; k ++ ) if ( next[ k ] === k ) visit( k );
	while ( queue.size() ) visit( queue.pop() );

	const under = new Float64Array( n ), joined = new Uint8Array( n ), feeds = new Uint8Array( n );
	for ( let q = order.length - 1; q >= 0; q -- ) {

		const k = order[ q ];
		if ( rock[ k ] > floor[ k ] + 20 ) under[ k ] += cell * cell;
		if ( next[ k ] === k ) continue;
		under[ next[ k ] ] += under[ k ];
		if ( under[ k ] >= p.gathers ) feeds[ next[ k ] ] = 1;

	}
	const nudge = ( k: number, f: number ): number => 0.7 * cell * ( hash( chart.i0 + k % w, chart.j0 + Math.floor( k / w ), 30 + f, set.seed ) - 0.5 );
	const found: { line: Float64Array; carries: Float64Array }[] = [];
	// from the furthest head inwards, so that the longest way is the one that others join
	for ( let q = order.length - 1; q >= 0; q -- ) {

		let k = order[ q ];
		if ( next[ k ] === k || under[ k ] < p.gathers || feeds[ k ] ) continue;
		const way = [ k ];
		while ( next[ k ] !== k && ! joined[ k ] ) {

			joined[ k ] = 1;
			k = next[ k ];
			way.push( k );

		}
		const at = way.map( ( c ) => [ cellX( chart, c ) + nudge( c, 0 ), floor[ c ], cellZ( chart, c ) + nudge( c, 1 ), Math.sqrt( next[ c ] === c ? under[ way[ way.length - 2 ] ] : under[ c ] ) ] );
		const line: number[] = [], carries: number[] = [];
		const put = ( v: number[] ): void => {

			line.push( v[ 0 ], v[ 1 ], v[ 2 ], 0, 0, - 1 );
			carries.push( v[ 3 ] );

		};
		// smooth: from the middle of one link, round the cell between, to the middle of the next
		put( at[ 0 ] );
		for ( let c = 1; c < at.length - 1; c ++ ) for ( let s = 0; s < POINTS; s ++ ) {

			const t = s / POINTS, a = 0.5 * ( 1 - t ) * ( 1 - t ), b = 0.5 * t * t;
			put( at[ c ].map( ( v, f ) => a * at[ c - 1 ][ f ] + ( 1 - a - b ) * v + b * at[ c + 1 ][ f ] ) );

		}
		put( at[ at.length - 1 ] );
		found.push( { line: Float64Array.from( line ), carries: Float64Array.from( carries ) } );

	}
	return found;

}
