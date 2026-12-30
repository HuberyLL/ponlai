// Blowing: wind picks up what lies loose, carries it a way and lets it fall where it is weak.
//
// Grains go in hops. Where one comes down it settles, more readily on grains than on hard ground, and
// always behind something that keeps the wind off; what then lies steeper than it can rest slides.
// That alone heaps a sheet of it up, and the heaps walk with the wind ( Werner 1995 ). How the wind
// fares over the ground is taken from its shape: it is quicker over what stands higher than the ground
// before and behind it, most so a little before the top, and so digs where the ground rises and drops
// what it has where the rise ends; and behind a top it is weak, down a line between 5 and 15 degrees
// ( Paris and others 2019 ).
//
// The shapes come from how much there is and from how the winds turn. No shape is named here.
//
// On a finer level the wind goes on for a short time, and only what is smaller than the coarser level
// could tell is new to it. Sand and wind cross from part to part, so each part is worked out some way
// round as well, and takes from the coarser level what comes from beyond that.
import type { Chart, Process, Setting } from '../kernel/types.ts';
import { cellX, cellZ, DI, DIAGONAL, DJ, newChart, smoothAt } from '../kernel/chart.ts';
import { lay } from '../kernel/laid.ts';
import { clamp, layered } from '../kernel/maths.ts';
import { weigh, type Sketch } from '../kernel/sketch.ts';

export interface BlowNumbers {
	/** which of the recipe's kinds of rock the wind can carry */
	of: string;
	/** how thick that lies before the wind comes, metres, give or take the share `uneven`, and where; without a sketch everywhere */
	lies: { thick: number; uneven: number; where?: Sketch };
	/** the ways the winds blow, along x and z, each with its share of all that is carried. They take turns within each step */
	winds: { to: [ number, number ]; share: number }[];
	/** how much they carry together over open ground of it, m³ a year across each metre */
	carries: number;
}

/** how much goes up from a cell in one round where the ground is level, as a share of the cell's width; a hop goes one cell */
const UP = 0.08;

/** the chance that a grain settles where it comes down, on its like and on hard ground */
const SETTLES = 0.6, HARD = 0.25;

/** the slopes of the lines behind a top between which the wind comes back: under the steep one there is none, over the gentle one it is whole */
const STEEP = 0.26, GENTLE = 0.08;

/** over so many cells the wind feels the ground before and behind it, near and far */
const WIDE = [ 3, 9, 27 ];

/** how much quicker it is for each metre in a metre that the ground stands higher than that, and how much of this comes before the top */
const TOP = 1.77, RISE = 1;

/** no more than so many times as much goes up as where the ground is level */
const MOST = 6;

/** no wind keeps to one line: so much of it, and of what it carries, strays to each side while it goes one cell */
const STRAYS = 0.12;

/** after so many rounds it finds its way anew */
const ANEW = 4;

/** what slopes across the wind lose to their foot, as a share of what goes up */
const CREEP = 0.6;

/** how often in a round what lies too steep slides */
const SLIDES = 2;

/** the parts are squares of so many coarse cells, and a finer level looks so many cells round one. A heap moves on by what is carried over it for each metre that it is high: so one that comes in at the edge, where nobody knows what was beyond, and is higher than this, does not get as far as the part, metres */
const SQUARE = 32, ROUND = 48, HIGH = 0.8;

/** the height of a line that nothing has drawn yet, metres under the ground */
const FAR = 1e6;

/** what stands out more than so many cells over what the coarser level has told is a wall, which that has reckoned with */
const WALL = 2;

/** the lines that go down behind the tops, as heights over each cell, and by them how far a cell lies out of the wind, 0 to 1 */
interface Lines { gentle: Float64Array; steep: Float64Array; shade: Float64Array }

/** what the wind has to do with a chart: `floor` is what the grains lie on, `air` what is on its way down to a cell, `pull` how much goes up there against level ground, and `beyond`, on a finer level, each wind's lines as the coarser one has them */
interface Scratch extends Lines { floor: Float64Array; beyond: Lines[] | null; air: Float64Array; rests: Float32Array; own: Float64Array; past: Float64Array; pull: Float64Array; up: Float64Array }

/** so many cells round where there is anything to carry it is blown on: what goes farther is gone */
const ROUND_IT = 64;

/** The piece of a whole world's chart that has something for the wind in it, as a chart of its own, or the chart itself where that is all of it. */
function pieceOf( chart: Chart, where: Sketch | undefined, seed: number ): Chart {

	const { cell, w, h } = chart, step = 8;
	if ( ! where ) return chart;
	let i0 = w, j0 = h, i1 = 0, j1 = 0;
	for ( let j = 0; j < h; j += step ) for ( let i = 0; i < w; i += step ) {

		const k = j * w + i;
		if ( weigh( where, cellX( chart, k ), cellZ( chart, k ), seed ) > 0 ) { i0 = Math.min( i0, i ); j0 = Math.min( j0, j ); i1 = Math.max( i1, i ); j1 = Math.max( j1, j ); }

	}
	if ( i1 < i0 ) return chart;
	i0 = Math.max( 0, i0 - ROUND_IT );
	j0 = Math.max( 0, j0 - ROUND_IT );
	i1 = Math.min( w, i1 + ROUND_IT );
	j1 = Math.min( h, j1 + ROUND_IT );
	if ( i1 - i0 === w && j1 - j0 === h ) return chart;
	return newChart( cell, chart.i0 + i0, chart.j0 + j0, i1 - i0, j1 - j0 );

}

/** Copies what the wind reads and changes from one chart to another that lies in it or round it. */
function pass( from: Chart, to: Chart, what: 'rock' | 'pool' | 'loose' ): void {

	const i0 = Math.max( from.i0, to.i0 ), i1 = Math.min( from.i0 + from.w, to.i0 + to.w ), j0 = Math.max( from.j0, to.j0 ), j1 = Math.min( from.j0 + from.h, to.j0 + to.h );
	for ( let j = j0; j < j1; j ++ ) { const o = ( j - from.j0 ) * from.w - from.i0; to[ what ].set( from[ what ].subarray( o + i0, o + i1 ), ( j - to.j0 ) * to.w + i0 - to.i0 ); }

}

/** how deep the open sea is for the wind, metres */
const DEEP = 200;
/** Beyond the border of a land there is nothing for the wind but open sea: `chart` is the piece of it that is blown over. */
function openSea( whole: Chart, chart: Chart, floor: Float64Array, sea: number ): void {

	const di = chart.i0 - whole.i0, dj = chart.j0 - whole.j0;
	for ( let k = 0; k < chart.rock.length; k ++ ) if ( whole.part[ ( Math.floor( k / chart.w ) + dj ) * whole.w + k % chart.w + di ] < 0 ) chart.rock[ k ] = floor[ k ] = sea - DEEP;

}

export function blow( p: BlowNumbers ): Process {

	const { of, lies, winds, carries } = p;
	let s: Scratch, piece: Chart;
	return {
		name: 'blow',
		within( land ) { const where = lies.where && land.trim( lies.where ); return where ? { ...p, lies: { ...lies, where } } : lies.where ? null : p; },
		halo: ( cell, years ) => Math.max( ROUND * cell, carries * years / HIGH ),
		begin( whole, set, above ) {

			const chart = piece = above ? whole : pieceOf( whole, lies.where, set.seed );
			if ( chart !== whole ) pass( whole, chart, 'rock' );
			const n = chart.rock.length, floats = ( c = chart ): Float64Array => new Float64Array( c.rock.length ), nowhere = ( c = chart ): Float64Array => floats( c ).fill( - FAR ), grains = set.lays[ of ];
			s = { floor: floats(), beyond: null, air: floats(), rests: new Float32Array( n ), gentle: nowhere(), steep: nowhere(), own: floats(), past: floats(), pull: floats(), shade: floats(), up: floats() };
			for ( let k = 0; k < n; k ++ ) s.rests[ k ] = grains.rests( cellX( chart, k ), 0, cellZ( chart, k ), chart.cell );
			if ( above ) {

				const at = ( v: Float64Array ): Float64Array => Float64Array.from( chart.rock, ( _, k ) => smoothAt( above, v, cellX( chart, k ), cellZ( chart, k ) ) );
				s.beyond = winds.map( ( { to } ) => {

					const all = { gentle: nowhere( above ), steep: nowhere( above ), shade: floats( above ) };
					draw( above, courseOf( above, to ), all, null );
					return { gentle: at( all.gentle ), steep: at( all.steep ), shade: all.shade };

				} );
				for ( let k = 0; k < n; k ++ ) s.floor[ k ] = chart.rock[ k ] - chart.loose[ k ];
				return;

			}
			lay( whole, of, true );
			s.floor.set( chart.rock );
			for ( let k = 0; k < n; k ++ ) {

				const x = cellX( chart, k ), z = cellZ( chart, k );
				chart.rock[ k ] += Math.max( 0, lies.thick * ( lies.where ? weigh( lies.where, x, z, set.seed ) : 1 ) * ( 1 + lies.uneven * layered( x, z, 900, 4, set.seed + 121 ) ) );

			}
			if ( chart !== whole ) pass( chart, whole, 'rock' );

		},
		step( whole, set, years ) {

			const chart = piece, { rock, cell } = chart, { floor, air } = s;
			if ( chart !== whole ) { pass( whole, chart, 'rock' ); pass( whole, chart, 'pool' ); if ( set.laws.sea !== null ) openSea( whole, chart, s.floor, set.laws.sea ); }
			// what other processes have cut away since is gone from under it too
			for ( let k = 0; k < rock.length; k ++ ) if ( rock[ k ] < floor[ k ] ) floor[ k ] = rock[ k ];
			winds.forEach( ( { to, share }, q ) => {

				const rounds = Math.max( 1, Math.round( carries * share * years / ( UP * cell * cell / SETTLES ) ) ), course = courseOf( chart, to );
				for ( let r = 0; r < rounds; r ++ ) {

					if ( r % ANEW === 0 ) feel( chart, set, s, course, s.beyond?.[ q ] ?? null );
					gust( chart, s, course );

				}

			} );
			for ( let k = 0; k < rock.length; k ++ ) {

				rock[ k ] += air[ k ];
				chart.loose[ k ] = Math.max( 0, rock[ k ] - floor[ k ] );

			}
			air.fill( 0 );
			if ( chart !== whole ) { pass( chart, whole, 'rock' ); pass( chart, whole, 'loose' ); }

		},
		// ( where it blows over a piece of the world only, the parts are those that another process makes )
		divide: lies.where ? undefined : ( chart ) => {

			return Int32Array.from( chart.rock, ( _, k ) => {

				const i = k % chart.w, j = ( k - i ) / chart.w;
				return ( j - j % SQUARE ) * chart.w + i - i % SQUARE;

			} );

		},
	};

}

/** A chart as a wind goes over it: in columns across the wind, each from the ones before it. */
interface Course {
	along: number;
	across: number;
	/** from a cell to the next one across the wind */
	side: number;
	/** the way from a column to the next, metres */
	far: number;
	/** the first cell of a column, counted down the wind */
	column( m: number ): number;
	/** the wind from a cell reaches four of the next column, from so many cells to the side on, each with its share */
	fore: number;
	shares: [ number, number, number, number ];
}

function courseOf( { w, h, cell }: Chart, [ x, z ]: [ number, number ] ): Course {

	const byX = Math.abs( x ) >= Math.abs( z ), along = byX ? w : h, on = byX ? 1 : w, forward = ( byX ? x : z ) > 0, slant = byX ? z / Math.abs( x ) : x / Math.abs( z ), fore = Math.floor( slant ), b = slant - fore, a = 1 - b, s = STRAYS;
	return {
		along, across: byX ? h : w, side: byX ? w : 1, far: cell * Math.sqrt( 1 + slant * slant ),
		column: ( m ) => ( forward ? m : along - 1 - m ) * on,
		fore: fore - 1, shares: [ a * s, a * ( 1 - 2 * s ) + b * s, b * ( 1 - 2 * s ) + a * s, b * s ],
	};

}

/** Draws the lines behind the tops of a chart. What stands before its first column and beside it is told by `beyond`; a whole world begins again where it ends. */
function draw( { rock }: Chart, { along, across, side, far, column, fore, shares: [ s0, s1, s2, s3 ] }: Course, { gentle, steep, shade }: Lines, beyond: Lines | null ): void {

	const held = ( n: number ): number => ( n < 0 ? 0 : n >= across ? across - 1 : n ) * side;
	for ( let m = 0; m < along; m ++ ) {

		const o = column( m ), last = column( m ? m - 1 : along - 1 );
		for ( let n = 0; n < across; n ++ ) {

			const k = o + n * side, y = rock[ k ], from = n - fore;
			let a: number, b: number;
			if ( beyond && ( m === 0 || from >= across || from < 3 ) ) {

				a = beyond.gentle[ k ];
				b = beyond.steep[ k ];

			} else {

				const p = last + held( from ), q = last + held( from - 1 ), r = last + held( from - 2 ), t = last + held( from - 3 );
				a = s0 * gentle[ p ] + s1 * gentle[ q ] + s2 * gentle[ r ] + s3 * gentle[ t ] - GENTLE * far;
				b = s0 * steep[ p ] + s1 * steep[ q ] + s2 * steep[ r ] + s3 * steep[ t ] - STEEP * far;

			}
			gentle[ k ] = y > a ? y : a;
			steep[ k ] = y > b ? y : b;
			shade[ k ] = a > y && a > b ? Math.min( 1, ( a - y ) / ( a - b ) ) : 0;

		}

	}

}

/** How the wind fares over a chart. */
function feel( chart: Chart, set: Setting, s: Scratch, course: Course, beyond: Lines | null ): void {

	const { rock, pool, cell } = chart, { steep, own, pull, shade, past } = s, { along, across, side, far, column, fore, shares: [ s0, s1, s2, s3 ] } = course, sea = set.laws.sea ?? - Infinity;
	draw( chart, course, s, beyond );
	// it goes over the still air behind a top as if that were ground
	for ( let k = 0; k < rock.length; k ++ ) own[ k ] = beyond ? clamp( steep[ k ] - beyond.steep[ k ], - WALL * cell, WALL * cell ) : steep[ k ];
	pull.fill( 1 );
	const held = ( n: number ): number => ( n < 0 ? 0 : n >= across ? across - 1 : n ) * side;
	WIDE.forEach( ( wide, r ) => {

		// what lies before a cell and what lies behind it, the further off the less
		const keeps = 1 - 1 / wide, step = 1 / ( wide * far ), sides = [ ( TOP + ( r ? 0 : RISE ) ) * step, ( TOP - ( r ? 0 : RISE ) ) * step ];
		sides.forEach( ( much, back ) => {

			for ( let q = 0; q < along; q ++ ) {

				const m = back ? along - 1 - q : q, o = column( m ), last = q ? column( back ? m + 1 : m - 1 ) : - 1;
				for ( let n = 0; n < across; n ++ ) {

					const k = o + n * side, y = own[ k ];
					if ( last < 0 ) past[ k ] = beyond ? 0 : y;
					else {

						const from = back ? n + fore : n - fore, on = back ? 1 : - 1;
						past[ k ] = y + ( s0 * past[ last + held( from ) ] + s1 * past[ last + held( from + on ) ] + s2 * past[ last + held( from + 2 * on ) ] + s3 * past[ last + held( from + 3 * on ) ] - y ) * keeps;

					}
					pull[ k ] += much * ( y - past[ k ] );

				}

			}

		} );

	} );
	for ( let k = 0; k < rock.length; k ++ ) {

		// what it carries grows faster than its pull does; and nothing goes up out of water
		const f = pull[ k ] > 0 ? pull[ k ] * Math.sqrt( pull[ k ] ) : 0;
		if ( rock[ k ] < sea || rock[ k ] < pool[ k ] ) shade[ k ] = 1;
		pull[ k ] = ( f > MOST ? MOST : f ) * ( 1 - shade[ k ] );

	}

}

/** One round of a wind over a chart: up, along and down again, and then what lies too steep slides. */
function gust( { rock, w, h, cell }: Chart, s: Scratch, course: Course ): void {

	const { floor, beyond, air, rests, pull, shade, up } = s, { along, across, side, column, fore, shares } = course, most = UP * cell;
	for ( let m = 0; m < along; m ++ ) {

		const o = column( m ), edge = m === along - 1, next = column( edge ? 0 : m + 1 );
		for ( let n = 0; n < across; n ++ ) {

			const k = o + n * side, loose = Math.max( 0, rock[ k ] - floor[ k ] );
			const chance = loose > most ? SETTLES : HARD + ( SETTLES - HARD ) * loose / most, stays = chance + ( 1 - chance ) * shade[ k ];
			const goes = Math.min( loose, most * pull[ k ] );
			// a part's ground goes on beyond its edges as it is there; over a whole world's what blows out on one side comes in on the other
			const falls = m === 0 && beyond ? goes / stays : air[ k ];
			air[ k ] = 0;
			up[ k ] = stays * falls - goes;
			const flies = falls - stays * falls + goes;
			if ( flies === 0 || ( edge && beyond ) ) continue;
			for ( let q = 0; q < 4; q ++ ) {

				let a = n + fore + q;
				if ( a < 0 ) a = beyond ? 0 : a + across; else if ( a >= across ) a = beyond ? across - 1 : a - across;
				air[ next + a * side ] += shares[ q ] * flies;

			}

		}

	}
	for ( let k = 0; k < rock.length; k ++ ) rock[ k ] += up[ k ];
	creep( rock, cell, s, course );
	for ( let q = 0; q < SLIDES; q ++ ) slide( rock, w, h, cell, floor, rests, course );

}

/** Across the wind grains come down a little lower than they went up. */
function creep( rock: Float64Array, cell: number, { floor, up }: Scratch, { along, across, side, column }: Course ): void {

	const share = CREEP * UP, most = UP * cell;
	for ( let m = 0; m < along; m ++ ) {

		let last = 0;
		for ( let n = 0; n < across - 1; n ++ ) {

			const k = column( m ) + n * side, o = k + side, d = rock[ k ] - rock[ o ], from = d > 0 ? k : o;
			// only what the wind can take up
			const passes = clamp( ( rock[ from ] - floor[ from ] ) / most, 0, 1 ) * share * d;
			up[ k ] = last - passes;
			last = passes;

		}
		up[ column( m ) + ( across - 1 ) * side ] = last;

	}
	for ( let k = 0; k < rock.length; k ++ ) rock[ k ] += up[ k ];

}

const over = new Float64Array( 8 );

/** What lies steeper than it can rest slides down to its neighbours, from the windward side on, so that a whole side comes to rest at once. */
function slide( rock: Float64Array, w: number, h: number, cell: number, floor: Float64Array, rests: Float32Array, { along, across, side, column }: Course ): void {

	for ( let m = 0; m < along; m ++ ) {

		const o = column( m );
		for ( let n = 0; n < across; n ++ ) {

			const k = o + n * side, loose = rock[ k ] - floor[ k ];
			if ( ! ( loose > 0 ) ) continue;
			const i = k % w, j = ( k - i ) / w, rise = rests[ k ] * cell;
			let all = 0, top = 0;
			for ( let d = 0; d < 8; d ++ ) {

				over[ d ] = 0;
				const a = i + DI[ d ], b = j + DJ[ d ];
				if ( a < 0 || b < 0 || a >= w || b >= h ) continue;
				const e = rock[ k ] - rock[ b * w + a ] - ( d < 4 ? rise : rise * DIAGONAL );
				if ( ! ( e > 0 ) ) continue;
				over[ d ] = e;
				all += e;
				if ( e > top ) top = e;

			}
			if ( all === 0 ) continue;
			const goes = Math.min( loose, 0.5 * top );
			rock[ k ] -= goes;
			for ( let d = 0; d < 8; d ++ ) if ( over[ d ] > 0 ) rock[ ( j + DJ[ d ] ) * w + i + DI[ d ] ] += goes * over[ d ] / all;

		}

	}

}
