// Freezing: above some height more snow falls in a year than melts. It turns to ice, and ice runs downhill
// until it has come so low that it melts away.
//
// Ice bears its own weight up to a point and then gives way ( Nye 1951 ), so along its way it lies the thicker
// the less steep its surface is: the one times the other is the same everywhere. From where it ends that gives
// the height of its surface up every valley, and to both sides it is level until it meets the walls. How far
// down it reaches is a matter of its keep: what falls on it and on the walls over it runs down the valley, and
// dwindles below the line.
//
// Where it slides it wears its bed, the more the faster it goes ( Cook and others 2020 ). It bears on what
// stands up into it and passes over what lies narrow and deep, so a gorge becomes a trough. It goes where its
// surface falls and not where its bed does, so it digs hollows too, and the bed of a small stream of ice ends
// high over that of the large one it joins. What it has worn off it carries to where it melts, and some of
// that stays there.
import type { Chart, Process, Rock } from '../kernel/types.ts';
import { cellX, cellZ, DI, DIAGONAL, DJ } from '../kernel/chart.ts';
import { lay } from '../kernel/laid.ts';
import { clamp } from '../kernel/maths.ts';
import { newQueue, type Queue } from '../kernel/queue.ts';

export interface FreezeNumbers {
	/** which of the recipe's kinds of rock the ice is */
	of: string;
	/** above `line` more snow falls in a year than melts, metres; from `full` up it is `falls`, metres of ice a year. Below the line it melts the faster the lower it is, as it gathers above it */
	snow: { line: number; full: number; falls: number };
	/** how much it wears common rock for each metre that it slides, metres */
	cut: number;
	/** what it carries: which kind of rock that is where it is left, and the share of it that is. Water takes the rest */
	leaves: { of: string; share: number };
}

/** how thick ice lies times the slope of its surface, metres, where it goes `PACE` metres a year, in a valley whose walls bear some of it */
const STIFF = 17, PACE = 40;

/** snow does not stay on a hillside steeper than this, so many cells to each side taken together: it comes down onto what lies below */
const HOLDS = 0.65, SIDE = 2;

/** the snow of so much ground has to come together before it runs as ice, m² */
const GATHERS = 6000;

/** thinner than this it is not there, metres */
const LEAST = 1;

/** ice floats, and breaks up, where this share of the water's depth is more than what stands out of it */
const FLOATS = 0.12;

/** how often its reach is found anew when an era begins, and in each later step */
const FIRST = 12, AGAIN = 2;

/** ice goes as one: how fast it is, is the same for so many cells round about, and its surface is even over so many */
const ONE = 6, SURFACE = 2;

/** what stands up into the ice over the bed round it, so many cells to each side, by this share of how thick it is there wears twice as fast, and what lies so much lower not at all */
const ROUND = 4, STANDS = 0.3;

/** a hollow that is so many times as deep as the ice over its brim is thick is as deep as it gets: under that the ice lies still */
const HOLLOW = 0.5;

/** its end moves to and fro within a step, and what it leaves there is strewn over so many cells to each side */
const STREWN = 3;

/** ice is never thinner than this where it slides, metres, and in one step it wears its bed by no more than such a share of what it is thick */
const THIN = 10, MOST = 0.08;

/**
 * `top` is the surface of the ice, where there is `ice`, or the bare ground's. `order` has the cells from the
 * lowest up, `leads` the one each runs to, and `brim` how high a hollow is filled before it runs over. What
 * passes through a cell in a year is `runs`, m³ of ice, and `load`, m³ of rock; `worn` is what its bed loses
 * in a year, metres, and `left` the rock that is dropped there, m³.
 */
interface Scratch { bed: Float64Array; steep: Uint8Array; ice: Uint8Array; top: Float64Array; brim: Float64Array; queue: Queue; order: Int32Array; leads: Int32Array; runs: Float64Array; comes: Float64Array; speed: Float64Array; load: Float64Array; worn: Float64Array; left: Float64Array; steps: number }

export function freeze( { of, snow, cut, leaves }: FreezeNumbers ): Process {

	let s: Scratch;
	return {
		name: 'freeze',
		begin( chart, _set, above ) {

			// the finer levels have it from the first
			if ( above ) return;
			const n = chart.rock.length, floats = (): Float64Array => new Float64Array( n ), brim = floats();
			s = { bed: floats(), steep: new Uint8Array( n ), ice: new Uint8Array( n ), top: floats(), brim, queue: newQueue( brim ), order: new Int32Array( n ), leads: new Int32Array( n ), runs: floats(), comes: floats(), speed: floats(), load: floats(), worn: floats(), left: floats(), steps: 0 };
			// what is left lies under the ice, and that is there from now on
			for ( let k = 0; k < n; k ++ ) chart.rock[ k ] -= chart.loose[ k ];
			chart.loose.fill( 0 );
			lay( chart, leaves.of );
			lay( chart, of, true );

		},
		step( chart, set, years ) {

			const { rock, loose, laid, cell } = chart, { bed, ice, top, worn, left } = s, n = rock.length, sea = set.laws.sea ?? - Infinity;
			const under = laid[ laid.length - 2 ].floor, floor = laid[ laid.length - 1 ].floor;
			for ( let k = 0; k < n; k ++ ) {

				// what others have cut away since is gone from the ice first
				bed[ k ] = loose[ k ] > 0 ? Math.min( floor[ k ], rock[ k ] ) : rock[ k ];
				if ( ! ice[ k ] ) top[ k ] = Math.max( bed[ k ], sea );

			}
			valleys( chart, s );
			hillsides( chart, s );
			for ( let r = s.steps ++ ? AGAIN : FIRST; r > 0; r -- ) {

				run( chart, snow, sea, s );
				lie( chart, snow.falls * GATHERS, sea, s );

			}
			wear( chart, set.rock, cut, years, s );
			even( chart, left, STREWN );
			for ( let k = 0; k < n; k ++ ) {

				bed[ k ] -= worn[ k ] * years;
				under[ k ] = Math.min( under[ k ], bed[ k ] );
				bed[ k ] += leaves.share * left[ k ] * years / ( cell * cell );
				floor[ k ] = bed[ k ];
				rock[ k ] = ice[ k ] ? Math.max( bed[ k ], top[ k ] ) : bed[ k ];
				loose[ k ] = rock[ k ] - bed[ k ];

			}

		},
	};

}

/** Finds where what falls on each cell goes next. */
function valleys( { w, h }: Chart, { bed, brim, queue, order, leads }: Scratch ): void {

	const seen = new Uint8Array( w * h );
	let m = 0;
	const reach = ( k: number, from: number ): void => {

		seen[ k ] = 1;
		leads[ k ] = from;
		brim[ k ] = from < 0 ? bed[ k ] : Math.max( bed[ k ], brim[ from ] + 1e-4 );
		queue.push( k );

	};
	for ( let i = 0; i < w; i ++ ) { reach( i, - 1 ); reach( ( h - 1 ) * w + i, - 1 ); }
	for ( let j = 1; j < h - 1; j ++ ) { reach( j * w, - 1 ); reach( j * w + w - 1, - 1 ); }
	while ( queue.size() ) {

		const k = queue.pop(), i = k % w, j = ( k - i ) / w;
		order[ m ++ ] = k;
		for ( let d = 0; d < 8; d ++ ) {

			const a = i + DI[ d ], b = j + DJ[ d ], c = b * w + a;
			if ( a >= 0 && b >= 0 && a < w && b < h && ! seen[ c ] ) reach( c, k );

		}

	}

}

/** Finds where the ground is too steep for snow to stay, a hillside at a time. */
function hillsides( chart: Chart, { bed, steep }: Scratch ): void {

	const { w, h, cell } = chart, y = bed.slice(), most = 4 * HOLDS * HOLDS * cell * cell;
	even( chart, y, SIDE );
	for ( let j = 1; j < h - 1; j ++ ) for ( let i = 1; i < w - 1; i ++ ) {

		const k = j * w + i, x = y[ k + 1 ] - y[ k - 1 ], z = y[ k + w ] - y[ k - w ];
		steep[ k ] = x * x + z * z > most ? 1 : 0;

	}

}

/** Lets what falls in a year run down the valleys, with the rock it carries. */
function run( { cell }: Chart, { line, full, falls }: FreezeNumbers[ 'snow' ], sea: number, { bed, ice, top, order, leads, runs, comes, load, worn, left }: Scratch ): void {

	const area = cell * cell;
	comes.fill( 0 );
	load.fill( 0 );
	for ( let q = order.length - 1; q >= 0; q -- ) {

		const k = order[ q ], grows = falls * Math.min( 1, ( top[ k ] - line ) / ( full - line ) ) * area, all = comes[ k ] + grows;
		// on bare ground no more can melt than has come there, but the sides of the ice are kept by its middle
		const goes = ice[ k ] ? all : bed[ k ] > sea ? Math.max( 0, all ) : 0;
		const rocks = load[ k ] + ( ice[ k ] ? worn[ k ] * area : 0 ), melts = goes > 0 ? Math.max( 0, - grows ) / ( goes - Math.min( 0, grows ) ) : 1;
		// (halfway from what it was, or ice that has grown too far would then draw back too far)
		runs[ k ] = 0.5 * ( runs[ k ] + goes );
		left[ k ] = rocks * melts;
		const to = leads[ k ];
		if ( to < 0 ) continue;
		comes[ to ] += goes;
		load[ to ] += rocks - left[ k ];

	}

}

/** ice gives way with about the fourth power of what it bears ( 4.1 where it was measured: Millstein and others 2022 ), so to go faster it has to lie only a little thicker */
const stiff = ( speed: number ): number => STIFF * Math.sqrt( Math.sqrt( Math.max( 0.06, speed / PACE ) ) );

/** how high ice stands on a bed one step up from a surface, where thickness times slope times the length of that step is r */
const next = ( surface: number, bed: number, r: number ): number => 0.5 * ( surface + bed + Math.sqrt( ( surface - bed ) * ( surface - bed ) + 4 * r ) );

/** Finds where the ice lies and how high, from where it ends upwards, and how fast it goes. */
function lie( chart: Chart, enough: number, sea: number, { bed, steep, ice, top, order, leads, runs, speed }: Scratch ): void {

	const { w, h, cell } = chart, n = order.length;
	for ( let q = 0; q < n; q ++ ) {

		const k = order[ q ], from = leads[ k ];
		ice[ k ] = 0;
		top[ k ] = Math.max( bed[ k ], sea );
		if ( from < 0 ) continue;
		if ( runs[ k ] > enough && ! steep[ k ] ) {

			const y = next( top[ from ], bed[ k ], stiff( speed[ k ] ) * cell );
			if ( y - sea < FLOATS * ( sea - bed[ k ] ) ) continue;
			ice[ k ] = 1;
			top[ k ] = y;

		} else if ( ice[ from ] && top[ from ] > top[ k ] ) {

			ice[ k ] = 1;
			top[ k ] = top[ from ];

		}

	}
	even( chart, top, SURFACE, ice );
	for ( let k = 0; k < n; k ++ ) if ( ice[ k ] && top[ k ] < bed[ k ] + LEAST ) {

		ice[ k ] = 0;
		top[ k ] = Math.max( bed[ k ], sea );

	}
	// beside lower ground that is bare it comes down to that
	for ( let r = 0; r < 4; r ++ ) for ( let q = 0; q < n; q ++ ) {

		const k = r % 2 ? n - 1 - q : q;
		if ( ! ice[ k ] ) continue;
		const i = k % w, j = ( k - i ) / w, much = stiff( speed[ k ] ) * cell;
		for ( let d = 0; d < 8; d ++ ) {

			const a = i + DI[ d ], b = j + DJ[ d ];
			if ( a >= 0 && b >= 0 && a < w && b < h ) top[ k ] = Math.min( top[ k ], next( top[ b * w + a ], bed[ k ], d < 4 ? much : much * DIAGONAL ) );

		}

	}
	for ( let k = 0; k < n; k ++ ) {

		// as fast as what runs through a cell has to go to get through there
		speed[ k ] = ice[ k ] ? Math.max( 0, runs[ k ] ) / ( cell * Math.max( THIN, top[ k ] - bed[ k ] ) ) : 0;

	}
	even( chart, speed, ONE, ice );

}

/** Finds how much the ice wears its bed in a year. */
function wear( chart: Chart, rock: Rock, cut: number, years: number, { bed, ice, top, speed, brim, worn }: Scratch ): void {

	const round = bed.slice();
	even( chart, round, ROUND, ice );
	for ( let k = 0; k < worn.length; k ++ ) {

		const thick = top[ k ] - bed[ k ], over = top[ k ] - brim[ k ];
		worn[ k ] = 0;
		if ( ! ice[ k ] || over <= 0 ) continue;
		const digs = Math.max( 0, 1 - ( brim[ k ] - bed[ k ] ) / ( HOLLOW * over ) ), bears = clamp( 1 + ( bed[ k ] - round[ k ] ) / ( STANDS * thick ), 0, 3 );
		worn[ k ] = Math.min( MOST * thick / years, speed[ k ] * digs * bears * cut * rock.wear( cellX( chart, k ), bed[ k ] - 1, cellZ( chart, k ), chart.cell ) );

	}

}

/** Evens a value out over so many cells to each side, among the cells of a kind only if one is given. */
function even( { w, h }: Chart, v: Float64Array, far: number, of: Uint8Array | null = null ): void {

	const n = w * h, sum = new Float64Array( n ), count = new Float64Array( n );
	// a mean over a square is one along its rows and one along its columns, and twice over it has no corners
	const along = ( a: Float64Array, from: number, step: number, size: number ): void => {

		const line = new Float64Array( size );
		let all = 0;
		for ( let q = 0; q < size; q ++ ) line[ q ] = a[ from + q * step ];
		for ( let q = - far; q < size; q ++ ) {

			if ( q + far < size ) all += line[ q + far ];
			if ( q > far ) all -= line[ q - far - 1 ];
			if ( q >= 0 ) a[ from + q * step ] = all;

		}

	};
	for ( let r = 0; r < 2; r ++ ) {

		for ( let k = 0; k < n; k ++ ) {

			count[ k ] = of ? of[ k ] : 1;
			sum[ k ] = count[ k ] ? v[ k ] : 0;

		}
		for ( const a of [ sum, count ] ) {

			for ( let j = 0; j < h; j ++ ) along( a, j * w, 1, w );
			for ( let i = 0; i < w; i ++ ) along( a, i, w, h );

		}
		for ( let k = 0; k < n; k ++ ) if ( ! of || of[ k ] ) v[ k ] = sum[ k ] / count[ k ];

	}

}
