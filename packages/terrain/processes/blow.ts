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
import { beside, cellX, cellZ, DI, DIAGONAL, DJ, newChart, smoothAt, type Memory } from '../kernel/chart.ts';
import { eachCell, shared } from '../kernel/crew.ts';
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
	/** into how many turns it parts each step of its era: where it has that to itself it does as much in one step, and need not be asked again while the ground that it blows over is the same */
	turns?: number;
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

/** the lines that go down behind the tops, as heights over each cell */
interface Lines { gentle: Float64Array; steep: Float64Array }

/** what the wind has to do with a chart: `floor` is what the grains lie on, `air` what is on its way down to a cell, and `beyond`, on a finer level, each wind's lines as the coarser one has them, in the order of its course */
interface Scratch extends Lines { floor: Float64Array; beyond: Lines[] | null; air: Float64Array; rests: Float32Array }

/** The same, and the ground, while one wind blows, all in the order of its course: `shade` tells how far a cell lies out of the wind, 0 to 1, and `pull` how much goes up there against level ground, of which `sides` holds the part that is being worked out */
interface Blown extends Lines { cell: number; rock: Float64Array; floor: Float64Array; pool: Float64Array; air: Float64Array; rests: Float32Array; shade: Float64Array; pull: Float64Array; sides: [ Float64Array, Float64Array ]; beyond: Lines | null }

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
	return newChart( cell, chart.i0 + i0, chart.j0 + j0, i1 - i0, j1 - j0, chart.rock.buffer.constructor as Memory );

}

/** Copies what the wind reads and changes from one chart to another that lies in it or round it. */
function pass( from: Chart, to: Chart, what: 'rock' | 'pool' | 'loose' ): void {

	const i0 = Math.max( from.i0, to.i0 ), i1 = Math.min( from.i0 + from.w, to.i0 + to.w ), j0 = Math.max( from.j0, to.j0 ), j1 = Math.min( from.j0 + from.h, to.j0 + to.h );
	for ( let j = j0; j < j1; j ++ ) { const o = ( j - from.j0 ) * from.w - from.i0; to[ what ].set( from[ what ].subarray( o + i0, o + i1 ), ( j - to.j0 ) * to.w + i0 - to.i0 ); }

}

/** Lays it out as it is before any wind has blown. */
const strews = shared<BlowNumbers[ 'lies' ]>( 'what lies loose before the wind', ( chart, { seed }, { thick, uneven, where }, from, to ) => eachCell( chart, from, to, ( k, x, z ) => {

	const much = where ? weigh( where, x, z, seed ) : 1;
	if ( much > 0 ) chart.rock[ k ] += Math.max( 0, thick * much * ( 1 + uneven * layered( x, z, 900, 4, seed + 121 ) ) );

} ) );

/** how deep the open sea is for the wind, metres */
const DEEP = 200;

export function blow( p: BlowNumbers ): Process {

	const { of, lies, winds, carries, turns = 1 } = p;
	let s: Scratch, piece: Chart;
	/** All the winds, one after another. `open` is 1 for cells that are open sea to them, whatever lies there. */
	const turn = ( chart: Chart, set: Setting, years: number, open: Uint8Array | null ): void => {

		const { rock, cell } = chart, { floor, air } = s, n = rock.length;
		if ( open ) for ( let k = 0; k < n; k ++ ) if ( open[ k ] ) rock[ k ] = floor[ k ] = set.laws.sea! - DEEP;
		// what other processes have cut away since is gone from under it too
		for ( let k = 0; k < n; k ++ ) if ( rock[ k ] < floor[ k ] ) floor[ k ] = rock[ k ];
		const shade = beside( chart, Float64Array ), pull = beside( chart, Float64Array ), sides: Blown[ 'sides' ] = [ beside( chart, Float64Array ), beside( chart, Float64Array ) ];
		winds.forEach( ( { to, share }, q ) => {

			const rounds = Math.max( 1, Math.round( carries * share * years / ( UP * cell * cell / SETTLES ) ) ), course = courseOf( chart, to );
			const b: Blown = { cell, rock: inCourse( rock, course ), floor: inCourse( floor, course ), pool: inCourse( chart.pool, course ), air: inCourse( air, course ), rests: inCourse( s.rests, course ), gentle: inCourse( s.gentle, course ), steep: inCourse( s.steep, course ), shade, pull, sides, beyond: s.beyond?.[ q ] ?? null };
			for ( let r = 0; r < rounds; r ++ ) {

				if ( r % ANEW === 0 ) feel( chart, set, b, course );
				gust( b, course );

			}
			fromCourse( b.rock, course, rock );
			fromCourse( b.air, course, air );
			fromCourse( b.gentle, course, s.gentle );
			fromCourse( b.steep, course, s.steep );

		} );
		for ( let k = 0; k < n; k ++ ) {

			rock[ k ] += air[ k ];
			chart.loose[ k ] = Math.max( 0, rock[ k ] - floor[ k ] );

		}
		air.fill( 0 );

	};
	return {
		name: 'blow',
		within( land ) { const where = lies.where && land.trim( lies.where ); return where ? { ...p, lies: { ...lies, where } } : lies.where ? null : p; },
		halo: ( cell, years ) => Math.max( ROUND * cell, carries * years / HIGH ),
		begin( whole, set, above ) {

			const chart = piece = above ? whole : pieceOf( whole, lies.where, set.seed );
			if ( chart !== whole ) pass( whole, chart, 'rock' );
			const n = chart.rock.length, nowhere = ( c = chart ): Float64Array => beside( c, Float64Array ).fill( - FAR ), grains = set.lays[ of ];
			s = { floor: new Float64Array( n ), beyond: null, air: new Float64Array( n ), rests: new Float32Array( n ), gentle: nowhere(), steep: nowhere() };
			for ( let k = 0; k < n; k ++ ) s.rests[ k ] = grains.rests( cellX( chart, k ), 0, cellZ( chart, k ), chart.cell );
			if ( above ) {

				const at = ( v: Float64Array ): Float64Array => Float64Array.from( chart.rock, ( _, k ) => smoothAt( above, v, cellX( chart, k ), cellZ( chart, k ) ) );
				s.beyond = winds.map( ( { to } ) => {

					const wide = courseOf( above, to ), own = courseOf( chart, to ), all = { gentle: nowhere( above ), steep: nowhere( above ) };
					draw( inCourse( above.rock, wide ), wide, all, null, null );
					return { gentle: inCourse( at( fromCourse( all.gentle, wide ) ), own ), steep: inCourse( at( fromCourse( all.steep, wide ) ), own ) };

				} );
				for ( let k = 0; k < n; k ++ ) s.floor[ k ] = chart.rock[ k ] - chart.loose[ k ];
				return;

			}
			lay( whole, of, true );
			s.floor.set( chart.rock );
			strews( chart, set, lies );
			if ( chart !== whole ) pass( chart, whole, 'rock' );

		},
		step( whole, set, years, all ) {

			const chart = piece, { rock, loose } = chart, di = chart.i0 - whole.i0, dj = chart.j0 - whole.j0;
			if ( chart !== whole ) { pass( whole, chart, 'rock' ); pass( whole, chart, 'pool' ); }
			// ( beyond the border of a land there is nothing for the wind but open sea )
			const sea = set.laws.sea, open = chart === whole || sea === null ? null : Uint8Array.from( rock, ( _, k ) => whole.part[ ( Math.floor( k / chart.w ) + dj ) * whole.w + k % chart.w + di ] < 0 ? 1 : 0 );
			const work = (): Float64Array[] => { for ( let q = 0; q < turns; q ++ ) turn( chart, set, years / turns, open ); return [ rock, loose ]; };
			// ( what it has in mind from one step to the next is not kept, so only all of it at once is )
			if ( chart === whole || ! set.keeper || years < all ) work();
			else set.keeper.again( [ 'blow', p, years, sea, chart.cell, chart.i0, chart.j0, chart.w, rock, chart.pool, s.floor, s.rests, open ], work ).forEach( ( v, q ) => { if ( v !== [ rock, loose ][ q ] ) [ rock, loose ][ q ].set( v ); } );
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

/**
 * How a wind goes over a chart: in columns across it, each from the ones before. While it blows the cells lie in memory as it
 * comes to them, column after column, for it goes over them hundreds of times: the cell n of the column m at m * across + n.
 */
interface Course {
	along: number;
	across: number;
	/** the way from a column to the next, metres */
	far: number;
	/** where that cell lies in the chart: at first + m * on + n * side */
	first: number;
	on: number;
	side: number;
	/** the wind from a cell reaches four of the next column, from so many cells to the side on, each with its share */
	fore: number;
	shares: [ number, number, number, number ];
}

function courseOf( { w, h, cell }: Chart, [ x, z ]: [ number, number ] ): Course {

	const byX = Math.abs( x ) >= Math.abs( z ), along = byX ? w : h, step = byX ? 1 : w, forward = ( byX ? x : z ) > 0, slant = byX ? z / Math.abs( x ) : x / Math.abs( z ), fore = Math.floor( slant ), b = slant - fore, a = 1 - b, s = STRAYS;
	return {
		along, across: byX ? h : w, far: cell * Math.sqrt( 1 + slant * slant ),
		first: forward ? 0 : ( along - 1 ) * step, on: forward ? step : - step, side: byX ? w : 1,
		fore: fore - 1, shares: [ a * s, a * ( 1 - 2 * s ) + b * s, b * ( 1 - 2 * s ) + a * s, b * s ],
	};

}

/** whether a chart's own order is the course's */
const asItLies = ( { first, side, on }: Course ): boolean => first === 0 && side === 1 && on > 0;
/** so many columns, and as many cells of each, are put into another order at a time */
const TURNED = 64;
/** What there is for each cell of a chart, in the order of a course; the same array where that is the chart's own. */
function inCourse<A extends Float64Array | Float32Array>( v: A, course: Course ): A {

	if ( asItLies( course ) ) return v;
	const out = new ( v.constructor as new ( memory: ArrayBufferLike ) => A )( new ( v.buffer.constructor as Memory )( v.byteLength ) );
	inTurn( course, ( o, k ) => { out[ o ] = v[ k ]; } );
	return out;

}
/** And back in the order of the chart. */
function fromCourse( v: Float64Array, course: Course, out: Float64Array = new Float64Array( v.length ) ): Float64Array {

	if ( v === out ) return out;
	if ( asItLies( course ) ) out.set( v ); else inTurn( course, ( o, k ) => { out[ k ] = v[ o ]; } );
	return out;

}
function inTurn( { along, across, first, on, side }: Course, tell: ( o: number, k: number ) => void ): void {

	for ( let m0 = 0; m0 < along; m0 += TURNED ) for ( let n0 = 0; n0 < across; n0 += TURNED ) for ( let m = m0; m < Math.min( along, m0 + TURNED ); m ++ ) for ( let n = n0; n < Math.min( across, n0 + TURNED ); n ++ ) tell( m * across + n, first + m * on + n * side );

}

/** A column with a few cells more at both ends, which are as its last ones are: the wind comes from up to three cells to the side. */
const PAD = 4;
function ended( v: Float64Array, across: number ): void { v.fill( v[ PAD ], 0, PAD ); v.fill( v[ PAD + across - 1 ], PAD + across ); }

/** Draws the lines behind the tops, and by them how far each cell lies out of the wind. What stands before the first column and beside the chart is told by `beyond`; a whole world begins again where it ends. */
function draw( rock: Float64Array, { along, across, far, fore, shares: [ s0, s1, s2, s3 ] }: Course, { gentle, steep }: Lines, shade: Float64Array | null, beyond: Lines | null ): void {

	const lastA = new Float64Array( across + 2 * PAD ), lastB = new Float64Array( across + 2 * PAD ), downA = GENTLE * far, downB = STEEP * far;
	for ( let m = 0, k = 0; m < along; m ++ ) {

		const last = ( m ? m - 1 : along - 1 ) * across;
		lastA.set( gentle.subarray( last, last + across ), PAD ); ended( lastA, across );
		lastB.set( steep.subarray( last, last + across ), PAD ); ended( lastB, across );
		for ( let n = 0; n < across; n ++, k ++ ) {

			const y = rock[ k ], from = n - fore, p = PAD + from;
			let a: number, b: number;
			if ( beyond && ( m === 0 || from >= across || from < 3 ) ) {

				a = beyond.gentle[ k ];
				b = beyond.steep[ k ];

			} else {

				a = s0 * lastA[ p ] + s1 * lastA[ p - 1 ] + s2 * lastA[ p - 2 ] + s3 * lastA[ p - 3 ] - downA;
				b = s0 * lastB[ p ] + s1 * lastB[ p - 1 ] + s2 * lastB[ p - 2 ] + s3 * lastB[ p - 3 ] - downB;

			}
			gentle[ k ] = y > a ? y : a;
			steep[ k ] = y > b ? y : b;
			if ( shade ) shade[ k ] = a > y && a > b ? Math.min( 1, ( a - y ) / ( a - b ) ) : 0;

		}

	}

}

/** What comes of the ground before each cell, on the way there, and of the ground behind it, on the way back: how far the cell stands out over that, the further off the less, over the width `r`. Where nothing is known beyond the chart, `open`, it is taken to go on as its first column is. */
const sweeps = shared<{ course: Course; own: Float64Array; r: number; open: boolean; sides: [ Float64Array, Float64Array ] }>( 'the ground before and behind each cell', ( _, __, { course: { along, across, far, fore, shares: [ s0, s1, s2, s3 ] }, own, r, open, sides }, first, end ) => {

	for ( let back = first; back < end; back ++ ) {

		const out = sides[ back ], rise = r ? 0 : RISE, much = ( back ? TOP - rise : TOP + rise ) * ( 1 / ( WIDE[ r ] * far ) ), keeps = 1 - 1 / WIDE[ r ], from = PAD + ( back ? fore : - fore ), on = back ? 1 : - 1;
		let past = new Float64Array( across + 2 * PAD ), last = new Float64Array( across + 2 * PAD );
		for ( let q = 0; q < along; q ++ ) {

			[ last, past ] = [ past, last ];
			for ( let n = 0, k = ( back ? along - 1 - q : q ) * across, p = from; n < across; n ++, k ++, p ++ ) {

				const y = own[ k ], v = q ? y + ( s0 * last[ p ] + s1 * last[ p + on ] + s2 * last[ p + 2 * on ] + s3 * last[ p + 3 * on ] - y ) * keeps : open ? y : 0;
				past[ PAD + n ] = v;
				out[ k ] = much * ( y - v );

			}
			ended( past, across );

		}

	}

} );

/** How the wind fares over the ground. */
function feel( chart: Chart, set: Setting, { rock, pool, cell, gentle, steep, pull, shade, sides, beyond }: Blown, course: Course ): void {

	const sea = set.laws.sea ?? - Infinity;
	draw( rock, course, { gentle, steep }, shade, beyond );
	// it goes over the still air behind a top as if that were ground
	const own = beyond ? steep.map( ( y, k ) => clamp( y - beyond.steep[ k ], - WALL * cell, WALL * cell ) ) : steep;
	pull.fill( 1 );
	WIDE.forEach( ( _, r ) => {

		sweeps( chart, set, { course, own, r, open: ! beyond, sides }, 0, 2, own.length );
		const [ before, behind ] = sides;
		for ( let k = 0; k < pull.length; k ++ ) pull[ k ] = pull[ k ] + before[ k ] + behind[ k ];

	} );
	for ( let k = 0; k < rock.length; k ++ ) {

		// what it carries grows faster than its pull does; and nothing goes up out of water
		const f = pull[ k ] > 0 ? pull[ k ] * Math.sqrt( pull[ k ] ) : 0;
		if ( rock[ k ] < sea || rock[ k ] < pool[ k ] ) shade[ k ] = 1;
		pull[ k ] = ( f > MOST ? MOST : f ) * ( 1 - shade[ k ] );

	}

}

/**
 * One round of a wind: up, along and down again, and then what lies too steep slides. Column after column, all of it: what is
 * done to a column reaches no further than the ones beside it, so the next thing can follow two columns behind.
 */
function gust( b: Blown, course: Course ): void {

	const { along, across, on, side } = course, up = new Float64Array( across ), over = new Float64Array( 8 ), forward = on > 0 ? 1 : - 1;
	// ( the eight round a cell, always taken in the same turn, as the wind sees them )
	const ahead = DI.map( ( i, d ) => forward * ( side === 1 ? DJ[ d ] : i ) ), beside = DI.map( ( i, d ) => side === 1 ? i : DJ[ d ] );
	for ( let m = 0; m < along + 2 * SLIDES - 1; m ++ ) {

		if ( m < along ) carry( b, course, m, up );
		for ( let q = 0; q < SLIDES; q ++ ) { const at = m - 1 - 2 * q; if ( at >= 0 && at < along ) slide( b, course, at, ahead, beside, over ); }

	}

}

/** What goes up from a column and what comes down in it. `up` is only written in. */
function carry( { rock, cell, floor, beyond, air, pull, shade }: Blown, { along, across, fore, shares }: Course, m: number, up: Float64Array ): void {

	const [ s0, s1, s2, s3 ] = shares, most = UP * cell, o = m * across, edge = m === along - 1, next = edge ? 0 : o + across;
	/** the stretch of it where anything lies or comes down */
	let first = across, end = 0;
	for ( let n = 0; n < across; n ++ ) {

		const k = o + n, loose = Math.max( 0, rock[ k ] - floor[ k ] ), comes = air[ k ];
		up[ n ] = 0;
		if ( loose === 0 && comes === 0 ) continue;
		if ( n < first ) first = n;
		end = n + 1;
		const chance = loose > most ? SETTLES : HARD + ( SETTLES - HARD ) * loose / most, stays = chance + ( 1 - chance ) * shade[ k ];
		const goes = Math.min( loose, most * pull[ k ] );
		// a part's ground goes on beyond its edges as it is there; over a whole world's what blows out on one side comes in on the other
		const falls = m === 0 && beyond ? goes / stays : comes;
		air[ k ] = 0;
		up[ n ] = stays * falls - goes;
		const flies = falls - stays * falls + goes, a = n + fore;
		if ( flies === 0 || ( edge && beyond ) ) continue;
		if ( a >= 0 && a + 3 < across ) {

			air[ next + a ] += s0 * flies; air[ next + a + 1 ] += s1 * flies; air[ next + a + 2 ] += s2 * flies; air[ next + a + 3 ] += s3 * flies;

		} else for ( let q = 0; q < 4; q ++ ) {

			let c = a + q;
			if ( c < 0 ) c = beyond ? 0 : c + across; else if ( c >= across ) c = beyond ? across - 1 : c - across;
			air[ next + c ] += shares[ q ] * flies;

		}

	}
	if ( ! end ) return;
	for ( let n = first; n < end; n ++ ) rock[ o + n ] += up[ n ];
	// across the wind grains come down a little lower than they went up
	const share = CREEP * UP;
	first = Math.max( 0, first - 1 );
	end = Math.min( across - 1, end );
	let last = 0;
	for ( let n = first; n < end; n ++ ) {

		const k = o + n, d = rock[ k ] - rock[ k + 1 ], from = d > 0 ? k : k + 1;
		// only what the wind can take up
		const passes = clamp( ( rock[ from ] - floor[ from ] ) / most, 0, 1 ) * share * d;
		up[ n ] = last - passes;
		last = passes;

	}
	up[ end ] = last;
	for ( let n = first; n <= end; n ++ ) rock[ o + n ] += up[ n ];

}

/** What lies steeper in a column than it can rest slides down to its neighbours. That goes from the windward side on, so that a whole side comes to rest at once. */
function slide( { rock, cell, floor, rests }: Blown, { along, across }: Course, m: number, ahead: number[], beside: number[], over: Float64Array ): void {

	const [ o0, o1, o2, o3, o4, o5, o6, o7 ] = ahead.map( ( a, d ) => a * across + beside[ d ] ), within = m > 0 && m < along - 1;
	for ( let n = 0, k = m * across; n < across; n ++, k ++ ) {

		const y = rock[ k ], loose = y - floor[ k ];
		if ( ! ( loose > 0 ) ) continue;
		const rise = rests[ k ] * cell, far = rise * DIAGONAL;
		// ( nearly all of it lies still )
		if ( within && n > 0 && n < across - 1 && ! ( y - rock[ k + o0 ] - rise > 0 || y - rock[ k + o1 ] - rise > 0 || y - rock[ k + o2 ] - rise > 0 || y - rock[ k + o3 ] - rise > 0 || y - rock[ k + o4 ] - far > 0 || y - rock[ k + o5 ] - far > 0 || y - rock[ k + o6 ] - far > 0 || y - rock[ k + o7 ] - far > 0 ) ) continue;
		let all = 0, top = 0;
		for ( let d = 0; d < 8; d ++ ) {

			over[ d ] = 0;
			const a = m + ahead[ d ], c = n + beside[ d ];
			if ( a < 0 || c < 0 || a >= along || c >= across ) continue;
			const e = y - rock[ a * across + c ] - ( d < 4 ? rise : far );
			if ( ! ( e > 0 ) ) continue;
			over[ d ] = e;
			all += e;
			if ( e > top ) top = e;

		}
		if ( all === 0 ) continue;
		const goes = Math.min( loose, 0.5 * top );
		rock[ k ] -= goes;
		for ( let d = 0; d < 8; d ++ ) if ( over[ d ] > 0 ) rock[ ( m + ahead[ d ] ) * across + n + beside[ d ] ] += goes * over[ d ] / all;

	}

}
