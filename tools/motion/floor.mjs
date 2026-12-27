// Reads the floor a take was captured on from the feet that stand on it, and each foot from how it stands there.
//
// A room is captured in axes of its own, and its floor is up to a degree off level in them: whoever crosses it sinks into
// a level ground, or floats over it, by some centimetres. And a solver's foot is not the person's: it is bent, tipped and
// raised a little against that, by the same the whole take long. Both are read from the feet as they stand, which is flat
// on the floor: the take is turned so that this is level, and each foot, and its toes, so that they lie on it. Whoever
// goes somewhere has a foot on it at each step, for as short a time as that takes and however high the solver has it: a foot
// that he goes by and that is still, or as slow as none in the air is, is on the floor.
//
// Over uneven ground (`floors`) each foot has a ground of its own, which is as high as it stands; a level one is read from
// those stands alone that are as high as the ones about them.
//
// A module of the library's build (tools/motion/README.md).
import { SOLE, smooth } from '../../packages/motion/Feet.ts';
import { COUNT, J, STANDARD } from '../../packages/motion/Skeleton.ts';
import { between, from, mul, normalize, seenFrom, turn } from '../../packages/motion/quat.ts';
import { FPS, lowPass } from './signal.mjs';

/** how high the joint of a planted foot's toes is over the ground: the performer's (m), and the standard body's (legs) */
export const TOE = 0.02;
const TOES = STANDARD[ J.leftToes * 3 + 1 ] - SOLE[ 1 ][ 1 ];
/** how slow the ball of a foot is that stands (m/s), for how long (s), and one that somebody goes by (`GOES`); how upright one is (the
 * cosine of its lean), and one that can be flat for all the solver has it otherwise */
const STILL = 0.2, STANDS = 1 / 6, STEPS = 1 / 10, UPRIGHT = 0.7, FLAT = 0.89;
/** how long a stand counts at most, for how that foot stands (s) */
const LONG = 1;
/** how much alike the ways are that a foot lies flat (rad) */
const ALIKE = 0.06;
/** how far a room's floor is off level (m a metre), how far a stand is off that (m), and how far from flat one says no more
 * where the floor is (rad) */
const TILTS = 0.012, OFF = 0.005, LEANS = 0.3;
/** how far before the ankle the middle of the sole is, its ball and its heel (legs) */
const MIDDLE = 0.07, BALL = 0.184, HEEL = - 0.05;
const FEET = [ J.leftFoot, J.rightFoot ], UP = [ 0, 1, 0 ];

const middle = ( list, u = 0.5 ) => list.toSorted( ( a, b ) => a - b )[ Math.floor( ( list.length - 1 ) * u ) ];

/** Levels a take in place. `place` writes a frame's turns and places (m) into `turns` and `places`; `ankle`: how high the
 * performer's is over the ball of his foot (m). Returns how high the floor is (m), and how much higher than that
 * each foot has it; null if no foot ever stands, or the ground is `uneven`. */
export function levelFloor( { count, good, local, hips }, place, turns, places, ankle, leg, uneven ) {

	const o = ( f, j ) => ( f * COUNT + j ) * 4, v = [ 0, 0, 0 ], q = [ 0, 0, 0, 1 ];
	let ground = 0, off = [ 0, 0 ];
	for ( let time = 0; time < 3; time ++ ) {

		for ( let f = 0; f < count; f ++ ) place( f );
		const stood = FEET.map( ( j ) => standsOf( count, good, turns, places, j ) ), trod = FEET.map( ( j ) => uneven || stood.some( ( s ) => s.length ) ? [] : treadsOf( count, good, places, j, [] ) );
		if ( ! [ ...stood, ...trod ].some( ( s ) => s.length ) ) return null;
		const level = uneven ? levelOnes( stood, places ) : stood;
		FEET.forEach( ( foot, i ) => {

			for ( const j of [ foot, foot + 1 ] ) {

				// which way up is, as the foot has it
				const ups = [];
				for ( const [ start, end ] of level[ i ] ) for ( let f = start; f < Math.min( end, start + LONG * FPS ); f ++ ) {

					seenFrom( v, 0, turns, o( f, j ), UP, 0 );
					if ( v[ 1 ] > FLAT ) ups.push( [ ...v ] );

				}
				if ( ! ups.length ) continue;
				between( q, 0, UP, 0, most( ups ), 0 );
				for ( let f = 0; f < count; f ++ ) {

					mul( local, o( f, j ), local, o( f, j ), q, 0 );
					normalize( local, o( f, j ) );
					if ( j === foot ) from( local, o( f, j + 1 ), q, 0, local, o( f, j + 1 ) );

				}

			}

		} );
		for ( let f = 0; f < count; f ++ ) place( f );
		if ( uneven ) continue;
		// where the floor is under each stand: under the middle of the sole
		const rows = stood.flatMap( ( list, i ) => list.map( ( [ start, end ] ) => {

			const at = [ [], [], [] ], leans = [];
			for ( let f = start; f < end; f ++ ) {

				turn( v, 0, turns, o( f, FEET[ i ] ), [ 0, - ankle - TOE, MIDDLE * leg ], 0 );
				for ( let k = 0; k < 3; k ++ ) at[ k ].push( places[ ( f * COUNT + FEET[ i ] ) * 3 + k ] + v[ k ] );
				turn( v, 0, turns, o( f, FEET[ i ] ), UP, 0 );
				leans.push( Math.acos( Math.min( v[ 1 ], 1 ) ) );

			}
			return { i, long: end - start, at: at.map( ( a ) => middle( a ) ), off: OFF, weight: Math.max( 1 - ( middle( leans ) / LEANS ) ** 2, 0 ) ** 2 };

		} ) ).filter( ( r ) => r.weight );
		// (and where one only runs, under the ball of his foot)
		trod.forEach( ( list, i ) => list.forEach( ( f ) => rows.push( { i, long: 1, at: [ 0, 1, 2 ].map( ( k ) => places[ ( f * COUNT + FEET[ i ] + 1 ) * 3 + k ] - ( k === 1 ? TOE : 0 ) ), weight: 1, off: ROUGH } ) ) );
		if ( ! rows.length ) return null;
		const { rises, high } = planeOf( rows );
		ground = ( high[ 0 ] + high[ 1 ] ) / 2;
		off = high.map( ( h ) => h - ground );
		const l = Math.hypot( rises[ 0 ], 1, rises[ 1 ] );
		between( q, 0, [ - rises[ 0 ] / l, 1 / l, - rises[ 1 ] / l ], 0, UP, 0 );
		for ( let f = 0; f < count; f ++ ) {

			turn( hips, f * 3, q, 0, hips, f * 3 );
			mul( local, o( f, 0 ), q, 0, local, o( f, 0 ) );
			normalize( local, o( f, 0 ) );

		}

	}
	for ( let f = 0; f < count; f ++ ) place( f );
	return uneven ? null : { ground, off };

}

/** how much higher or lower the ground is on a slope or a step, from one stand to the next (m) */
const RISES = 0.02;

/** Those of both feet's stands that are on a level bit of ground: as high as the ones before and after. */
function levelOnes( stood, places ) {

	const all = stood.flatMap( ( list, i ) => list.map( ( [ start, end ] ) => ( { i, start, end, high: places[ ( ( start + end >> 1 ) * COUNT + FEET[ i ] + 1 ) * 3 + 1 ] } ) ) ).sort( ( a, b ) => a.start - b.start );
	const level = all.filter( ( s, k ) => [ all[ k - 1 ], all[ k + 1 ] ].every( ( o ) => ! o || Math.abs( o.high - s.high ) < RISES ) );
	return FEET.map( ( _, i ) => level.filter( ( s ) => s.i === i ).map( ( { start, end } ) => [ start, end ] ) );

}

/** The direction most of these agree on. A foot that stands on its toes, or lies on its side as somebody sits, is each
 * time turned otherwise; a flat one is not. */
function most( ways ) {

	const near = ( a, b ) => Math.exp( - ( ( a[ 0 ] - b[ 0 ] ) ** 2 + ( a[ 1 ] - b[ 1 ] ) ** 2 + ( a[ 2 ] - b[ 2 ] ) ** 2 ) / ALIKE ** 2 / 2 );
	// (a few hundred of them say it as well as all)
	const some = ways.filter( ( _, i ) => i % Math.ceil( ways.length / 400 ) === 0 );
	let best = some[ 0 ], most = 0;
	for ( const a of some ) {

		const agree = some.reduce( ( sum, b ) => sum + near( a, b ), 0 );
		if ( agree > most ) [ best, most ] = [ a, agree ];

	}
	for ( let time = 0; time < 5; time ++ ) {

		const sum = [ 0, 0, 0 ];
		for ( const b of ways ) {

			const by = near( best, b );
			for ( let k = 0; k < 3; k ++ ) sum[ k ] += b[ k ] * by;

		}
		const l = Math.hypot( ...sum );
		best = sum.map( ( x ) => x / l );

	}
	return best;

}

/** how far over the floor a foot can be that stands on it for all that (m), and the low-pass of what puts it there (Hz) */
const HIGH = 0.045, EASES = 3;
/** how far it is tipped to a side at most (the sine), and how steeply it is on its toes for all that (the cosine) not to be
 * bent any more, less and less from twice that */
const ROLLED = 0.3, STEEP = 0.35;

/** Puts the feet of a take on its floor, in place: none is in it, and one that stands, or is on it in a run, has its ball on it. A foot
 * whose toes alone are in the floor is bent up from it; what is wrong with its height is left to the leg. Returns by how much
 * each foot (left, right; frame by frame) is to be raised for that (m). `floor`: how high it is for each. */
export function stand( { count, good, local }, place, turns, places, ankle, leg, floor ) {

	const raised = new Float64Array( count * 2 ), bent = new Float64Array( count ), up = new Float64Array( count ), on = new Uint8Array( count ), v = [ 0, 0, 0 ], w = [ 0, 0, 0 ], q = [ 0, 0, 0, 1 ];
	FEET.forEach( ( foot, i ) => {

		const o = ( f ) => ( f * COUNT + foot ) * 4, flat = - Math.atan2( ankle, BALL * leg ), long = Math.hypot( ankle, BALL * leg );
		// how high the ball (as thick as a toe is, all round its joint) and the heel are with the foot bent up by so much more, and
		// which way the foot points then
		const sole = ( f, by, high ) => {

			turn( v, 0, turns, o( f ), [ 0, - ankle, BALL * leg ], 0 );
			turn( w, 0, turns, o( f ), [ 0, - ankle - TOE, HEEL * leg ], 0 );
			const along = Math.hypot( v[ 0 ], v[ 2 ] ), back = w[ 0 ] * v[ 0 ] / ( along || 1 ) + w[ 2 ] * v[ 2 ] / ( along || 1 ), s = Math.sin( by ), c = Math.cos( by );
			return [ high + v[ 1 ] * c + along * s - TOE, high + w[ 1 ] * c + back * s, Math.atan2( v[ 1 ] * c + along * s, along * c - v[ 1 ] * s ) ];

		};
		const high = ( f ) => places[ ( f * COUNT + foot ) * 3 + 1 ] - floor[ i ], reach = ( h ) => Math.asin( Math.min( Math.max( ( TOE - h ) / long, - 1 ), 1 ) );
		on.fill( 0 );
		const goes = ( f ) => speedOf( places, count, J.hips, f ) > GOES, stood = standsOf( count, good, turns, places, foot );
		for ( const f of treadsOf( count, good, places, foot, stood ) ) on[ f ] = 1;
		for ( const [ start, end ] of stood ) for ( let f = start; f < end; f ++ ) {

			// (one that lies on its side, as somebody sits, does not stand on its ball)
			turn( v, 0, turns, o( f ), [ 1, 0, 0 ], 0 );
			on[ f ] = Math.abs( v[ 1 ] ) < ROLLED || goes( f ) ? 2 : 0;

		}
		// (from one time it is on the floor to the next as evenly as that takes)
		const evenly = ( a ) => {

			const were = a.slice();
			for ( let f = 0, last = - 1; f <= count; f ++ ) {

				if ( f < count && ! on[ f ] ) continue;
				const from = last < 0 ? f < count ? were[ f ] : 0 : were[ last ], to = f < count ? were[ f ] : from;
				for ( let k = last + 1; k < f; k ++ ) {

					const way = from + ( to - from ) * smooth( ( k - last ) / ( f - last ) );
					a[ k ] = were[ k ] > 0 ? Math.max( were[ k ], way ) : way;

				}
				last = f;

			}
			lowPass( a, 1, count, EASES, FPS );

		};
		for ( let f = 0; f < count; f ++ ) {

			// bent up while its toes are in the floor and its heel is not, but no further than flat; the steeper it stands on its
			// toes the less, for that lifts them the less; and a runner, who is on them most of the time, not at all
			const h = high( f );
			let [ ball, heel, way ] = sole( f, 0, h );
			bent[ f ] = ball < Math.min( heel, 0 ) && speedOf( places, count, J.hips, f ) < RUNS ? ( Math.min( Math.max( reach( h ), way ), Math.max( flat, way ) ) - way ) * smooth( ( Math.cos( way ) - STEEP ) / STEEP ) : 0;
			[ ball, heel, way ] = sole( f, bent[ f ], h );
			const low = Math.min( ball, heel );
			// (nor does one that is over the floor, or lies on its heel as somebody sits with the legs stretched out, stand)
			if ( on[ f ] > 1 && ( low > HIGH || ball - low > HIGH ) && ! goes( f ) ) on[ f ] = 0;
			// and down with its heel on it, but for a runner's
			if ( on[ f ] > 1 ) bent[ f ] += Math.min( reach( h - low ) - way, 0 );

		}
		evenly( bent );
		for ( let f = 0; f < count; f ++ ) {

			const [ ball, heel ] = sole( f, bent[ f ], high( f ) ), low = Math.min( ball, heel );
			up[ f ] = on[ f ] ? - low : Math.max( - low, 0 );

		}
		evenly( up );
		for ( let f = 0; f < count; f ++ ) {

			raised[ f * 2 + i ] = up[ f ];
			// bent about the axis across the way to its ball, the toes as they are
			turn( v, 0, turns, o( f ), [ 0, - ankle, BALL * leg ], 0 );
			const l = Math.hypot( v[ 0 ], v[ 2 ] );
			if ( l < long / 10 ) continue;
			const s = Math.sin( bent[ f ] / 2 );
			q[ 0 ] = - v[ 2 ] / l * s;
			q[ 1 ] = 0;
			q[ 2 ] = v[ 0 ] / l * s;
			q[ 3 ] = Math.cos( bent[ f ] / 2 );
			mul( q, 0, q, 0, turns, o( f ) );
			from( local, o( f ), turns, o( f ) - 4, q, 0 );
			from( local, o( f ) + 4, q, 0, turns, o( f ) + 4 );
			for ( const k of [ 0, 4 ] ) normalize( local, o( f ) + k );

		}

	} );
	for ( let f = 0; f < count; f ++ ) place( f );
	return raised;

}

/** Where a foot stands: [ first, end ) of each time. One that somebody goes by does so for as short as his steps are. */
function standsOf( count, good, turns, places, foot ) {

	const out = [], v = [ 0, 0, 0 ], high = ( f ) => places[ ( f * COUNT + foot + 1 ) * 3 + 1 ];
	const stands = ( f ) => {

		if ( ! good[ f ] ) return false;
		const a = Math.max( f - 1, 0 ), b = Math.min( f + 1, count - 1 );
		turn( v, 0, turns, ( f * COUNT + foot ) * 4, UP, 0 );
		return v[ 1 ] > UPRIGHT && Math.hypot( speedOf( places, count, foot + 1, f ), ( high( b ) - high( a ) ) * FPS / ( b - a ) ) < STILL;

	};
	for ( let f = 0; f < count; f ++ ) {

		const start = f;
		while ( f < count && stands( f ) ) f ++;
		if ( f - start >= ( speedOf( places, count, J.hips, start + f >> 1 ) > GOES ? STEPS : STANDS ) * FPS ) out.push( [ start, f ] );

	}
	return out;

}

/** how fast somebody goes whom a foot that is still must be carrying, however high the capture has it, and how fast one runs at least
 * (m/s); how much slower the ball of his foot is while it is on the ground, and how far off that it is then where it is lowest (m) */
const GOES = 1, RUNS = 2, TREADS = 0.25, ROUGH = 0.015;

/** Where a foot that somebody goes by is on the ground, for too short a time to stand: the lowest frame of each step in which it does not. */
function treadsOf( count, good, places, foot, stood ) {

	const out = [], ball = ( f ) => places[ ( f * COUNT + foot + 1 ) * 3 + 1 ];
	for ( let f = 1; f < count - 1; f ++ ) {

		const start = f;
		let low = f;
		for ( let fast; f < count - 1 && good[ f ] && ( fast = speedOf( places, count, J.hips, f ) ) > GOES && speedOf( places, count, foot + 1, f ) < fast * TREADS; f ++ ) if ( ball( f ) < ball( low ) ) low = f;
		// (one that still goes down where the take ends says nothing)
		if ( f - start > 1 && ! stood.some( ( [ a, b ] ) => a < f && b > start ) && Math.abs( ball( low + 1 ) - ball( low - 1 ) ) * FPS / 2 < STILL ) out.push( low );

	}
	return out;

}

/** how fast a joint goes over the ground (m/s) */
function speedOf( places, count, j, f ) {

	const a = Math.max( f - 1, 0 ), b = Math.min( f + 1, count - 1 ), by = ( k ) => places[ ( b * COUNT + j ) * 3 + k ] - places[ ( a * COUNT + j ) * 3 + k ];
	return Math.hypot( by( 0 ), by( 2 ) ) * FPS / ( b - a );

}

/** The floor through the stands: how it rises along x and z (m a metre), and how high it is for each foot (m). A stand far
 * off it (a foot on a rung, one held still in the air) counts for little, and where the stands say
 * little about how it rises, it is as level as rooms are. */
function planeOf( rows ) {

	const { length } = rows, mean = [ 0, 2 ].map( ( k ) => rows.reduce( ( sum, r ) => sum + r.at[ k ], 0 ) / length );
	const low = middle( rows.flatMap( ( r ) => Array( r.long ).fill( r.at[ 1 ] ) ) ), has = [ 0, 1 ].map( ( i ) => rows.some( ( r ) => r.i === i ) );
	const x = ( r ) => [ r.i === 0 ? 1 : 0, r.i === 1 ? 1 : 0, r.at[ 0 ] - mean[ 0 ], r.at[ 2 ] - mean[ 1 ] ];
	let w = [ low, low, 0, 0 ];
	for ( let time = 0; time < 16; time ++ ) {

		const near = Math.max( 10 - time, 2 ), A = Array.from( { length: 4 }, () => [ 0, 0, 0, 0, 0 ] );
		for ( const r of rows ) {

			const row = x( r ), away = Math.abs( r.at[ 1 ] - row.reduce( ( sum, v, k ) => sum + v * w[ k ], 0 ) ), by = r.weight / ( 1 + ( away / near / r.off ) ** 2 ) / r.off ** 2;
			for ( let a = 0; a < 4; a ++ ) for ( let b = 0; b < 5; b ++ ) A[ a ][ b ] += by * row[ a ] * ( b < 4 ? row[ b ] : r.at[ 1 ] );

		}
		for ( const k of [ 2, 3 ] ) A[ k ][ k ] += 1 / TILTS ** 2;
		for ( const k of [ 0, 1 ] ) if ( ! has[ k ] ) A[ k ][ k ] = 1;
		w = solved( A );
		for ( const k of [ 0, 1 ] ) if ( ! has[ k ] ) w[ k ] = w[ 1 - k ];

	}
	return { rises: [ w[ 2 ], w[ 3 ] ], high: [ 0, 1 ].map( ( i ) => w[ i ] - w[ 2 ] * mean[ 0 ] - w[ 3 ] * mean[ 1 ] ) };

}

/** The unknowns of a few linear equations, each a row with its right side last (Gauss and Jordan). */
function solved( A ) {

	const n = A.length;
	for ( let i = 0; i < n; i ++ ) {

		let p = i;
		for ( let k = i + 1; k < n; k ++ ) if ( Math.abs( A[ k ][ i ] ) > Math.abs( A[ p ][ i ] ) ) p = k;
		[ A[ i ], A[ p ] ] = [ A[ p ], A[ i ] ];
		for ( let k = 0; k < n; k ++ ) {

			if ( k === i ) continue;
			const s = A[ k ][ i ] / A[ i ][ i ];
			for ( let c = i; c <= n; c ++ ) A[ k ][ c ] -= s * A[ i ][ c ];

		}

	}
	return A.map( ( row, i ) => row[ n ] / row[ i ] );

}

/** how fast a foot's toes go in the take (m/s) */
function toeSpeed( places, count, leg, j, f ) {

	const a = ( Math.max( f - 1, 0 ) * COUNT + j ) * 3, b = ( Math.min( f + 1, count - 1 ) * COUNT + j ) * 3;
	return Math.hypot( places[ b ] - places[ a ], places[ b + 1 ] - places[ a + 1 ], places[ b + 2 ] - places[ a + 2 ] ) * leg * FPS / 2;

}

/** The ground of a take that goes up and down, from where its feet stand: per frame (legs) the ground
 * under the root, and the ground each foot (the left, the right) stands on or is on its way to. */
export function floors( places, count, leg ) {

	const out = new Float64Array( count * 3 ), under = new Float64Array( count );
	[ J.leftToes, J.rightToes ].forEach( ( j, side ) => {

		const y = ( f ) => places[ ( f * COUNT + j ) * 3 + 1 ] - TOES;
		// where it stands for a fifth of a second and more, and how high
		const stood = [];
		for ( let f = 0; f < count; f ++ ) {

			const from = f, heights = [];
			while ( f < count && toeSpeed( places, count, leg, j, f ) < 0.3 ) heights.push( y( f ++ ) );
			if ( f - from >= FPS / 5 ) stood.push( [ from, f - 1, heights.sort( ( a, b ) => a - b )[ heights.length >> 1 ] ] );

		}
		if ( ! stood.length ) throw new Error( 'a foot of a take over uneven ground never stands' );
		for ( let f = 0, i = - 1; f < count; f ++ ) {

			while ( i + 1 < stood.length && stood[ i + 1 ][ 0 ] <= f ) i ++;
			const was = stood[ Math.max( i, 0 ) ], next = stood[ Math.min( i + 1, stood.length - 1 ) ];
			const s = f <= was[ 1 ] || next === was ? 0 : smooth( ( f - was[ 1 ] ) / ( next[ 0 ] - was[ 1 ] ) );
			out[ f * 3 + 1 + side ] = was[ 2 ] + ( next[ 2 ] - was[ 2 ] ) * s;

		}

	} );
	for ( let f = 0; f < count; f ++ ) under[ f ] = ( out[ f * 3 + 1 ] + out[ f * 3 + 2 ] ) / 2;
	lowPass( under, 1, count, 1, FPS );
	for ( let f = 0; f < count; f ++ ) out[ f * 3 ] = under[ f ];
	return out;

}

/** how far over the ground one still is on it (m), how fast it goes there at most (m/s; a runner's, `TREADS` of how fast he goes),
 * and how much faster than the slowest it was there one goes that sets off */
const NEAR = 0.025, SLOW = 0.4, OFF_AGAIN = 0.12;
/** the frames for which none is on it at the least, and for which one is (one that somebody goes by) */
const GAP = 4, TOUCH = 4, TREAD = 2;

/** Per frame, a bit for each foot that is planted (1 the left, 2 the right): its toes low over the ground there and hardly
 * moving, until it sets off again. Whoever runs is on it at each step, and so where it is slowest if it is never both, for no foot
 * in the air stays so far behind him. */
export function contacts( places, floor, count, leg ) {

	const out = new Uint8Array( count ), fast = ( f ) => speedOf( places, count, J.hips, f ) * leg;
	[ J.leftToes, J.rightToes ].forEach( ( j, side ) => {

		const on = new Uint8Array( count ), high = ( f ) => ( places[ ( f * COUNT + j ) * 3 + 1 ] - floor[ f * 3 + 1 + side ] - TOES ) * leg;
		// how fast it came to where it is in a frame
		const came = ( f ) => f ? Math.hypot( ...[ 0, 1, 2 ].map( ( k ) => places[ ( f * COUNT + j ) * 3 + k ] - places[ ( ( f - 1 ) * COUNT + j ) * 3 + k ] ) ) * leg * FPS : 0;
		for ( let f = 0; f < count; f ++ ) on[ f ] = high( f ) < NEAR && toeSpeed( places, count, leg, j, f ) < Math.max( SLOW, fast( f ) > RUNS ? fast( f ) * TREADS : 0 ) ? 1 : 0;
		for ( const value of [ 1, 0 ] ) for ( let f = 0; f < count; ) {

			let e = f;
			while ( e < count && on[ e ] === on[ f ] ) e ++;
			if ( on[ f ] !== value && f > 0 && e < count && e - f < ( value ? GAP : fast( f + e >> 1 ) > GOES ? TREAD : TOUCH ) ) on.fill( value, f, e );
			f = e;

		}
		for ( let f = 0; f < count; f ++ ) {

			if ( ! on[ f ] ) continue;
			const start = f;
			let slowest = Infinity, e = f;
			for ( ; e < count && on[ e ]; e ++ ) slowest = Math.min( slowest, came( e ) );
			f = e;
			if ( e < count ) while ( came( e - 1 ) > slowest + OFF_AGAIN ) e --;
			for ( let g = start; g < e; g ++ ) out[ g ] |= 1 << side;

		}
		const goes = ( f ) => speedOf( places, count, j, f ) * leg;
		for ( let f = 0; f < count; f ++ ) {

			const start = f;
			while ( f < count && fast( f ) > RUNS && goes( f ) < fast( f ) * TREADS ) f ++;
			// (one that begins or ends a longer time on it is no other)
			if ( f - start < TREAD || out.subarray( Math.max( start - GAP, 0 ), f + GAP ).some( ( bits ) => bits >> side & 1 ) ) continue;
			let slowest = start;
			for ( let g = start; g <= f - TREAD; g ++ ) if ( goes( g ) + goes( g + 1 ) < goes( slowest ) + goes( slowest + 1 ) ) slowest = g;
			for ( let g = slowest; g < slowest + TREAD; g ++ ) out[ g ] |= 1 << side;

		}

	} );
	return out;

}
