// Carries a capture on by its last stride.
//
// A module of the library's build (tools/motion/README.md). A laboratory's room lets a person run for a
// second or two, and a body that is to run on would pass from one capture to another at every other step.
// What the captured one did in his last stride he would have gone on doing: a stride that ends as it began,
// or a step that ends as its mirror image began, is found where the capture ends, and gone through again
// for as long as is asked. What it closes by not quite is made up over the last third of a second of each,
// where the body passes from the one end of the stride to how it came to the other. A step goes on as its
// mirror image only for one who goes straight: one of a bend would have him run to and fro.
import { COUNT, MIRROR, STANDARD, chain } from '../../packages/motion/Skeleton.ts';
import { SHAPE } from '../../packages/motion/Fingers.ts';
import { normalize } from '../../packages/motion/quat.ts';
import { FPS } from './signal.mjs';

/** seconds a stride takes, and a step; the seconds before the capture's end one is looked for to end in; those over
 * which the one end passes into the other, and the least it can do with */
const STRIDE = [ 0.5, 1.3 ], STEP = [ 0.25, 0.65 ], NEAR = 0.7, PASSES = 1 / 3, LEAST = 0.13;
/** what a leg a second counts for in how far the two ends are apart (legs), and a rad of turning in the whole of it */
const SPEED = 0.05, TURNED = 0.1;
/** how far apart (legs, the mean of the joints, with how they move) the two ends are at most; how little (rad) a stride turns that is meant
 * to go straight; and how far at most (rad) from the way he faces somebody goes in a step who goes straight */
const CLOSES = 0.1, STRAIGHT = 0.12, VEERS = 0.06;

const smooth = ( t ) => t <= 0 ? 0 : t >= 1 ? 1 : t * t * ( 3 - 2 * t );

/** A column's value between frames, on the smooth curve through the four about it. */
function between( a, width, column, count, at, sign = 1 ) {

	const f = Math.floor( at ), t = at - f, v = ( i ) => a[ Math.min( Math.max( f + i, 0 ), count - 1 ) * width + column ] * sign;
	if ( t < 1e-6 ) return v( 0 );
	return v( 0 ) + 0.5 * t * ( v( 1 ) - v( - 1 ) + t * ( 2 * v( - 1 ) - 5 * v( 0 ) + 4 * v( 1 ) - v( 2 ) + t * ( 3 * ( v( 0 ) - v( 1 ) ) + v( 2 ) - v( - 1 ) ) ) );

}

/** A take as it is seen from its root: each joint's turn (the hips' from the way the root faces), the hips' place, and every joint's. */
function fromRoot( { count, local, hips, root } ) {

	const turns = local.slice(), places = new Float64Array( count * COUNT * 3 ), at = new Float64Array( count * 3 ), all = new Float64Array( COUNT * 4 );
	for ( let f = 0; f < count; f ++ ) {

		const r = f * 3, q = f * COUNT * 4, a = root[ r + 2 ], c = Math.cos( a ), s = Math.sin( a ), C = Math.cos( a / 2 ), S = - Math.sin( a / 2 ), x = hips[ r ] - root[ r ], z = hips[ r + 2 ] - root[ r + 1 ];
		at.set( [ x * c - z * s, hips[ r + 1 ], x * s + z * c ], r );
		const [ qx, qy, qz, qw ] = local.subarray( q, q + 4 );
		turns.set( [ C * qx + S * qz, C * qy + S * qw, C * qz - S * qx, C * qw - S * qy ], q );
		for ( let j = 0; f > 0 && j < COUNT; j ++ ) {

			// (a turn and its opposite are the same: one side along the take)
			const o = q + j * 4, w = o - COUNT * 4;
			if ( turns[ o ] * turns[ w ] + turns[ o + 1 ] * turns[ w + 1 ] + turns[ o + 2 ] * turns[ w + 2 ] + turns[ o + 3 ] * turns[ w + 3 ] < 0 ) for ( let k = 0; k < 4; k ++ ) turns[ o + k ] *= - 1;

		}
		const own = places.subarray( f * COUNT * 3, ( f + 1 ) * COUNT * 3 );
		own.set( at.subarray( r, r + 3 ) );
		chain( turns.subarray( q, q + COUNT * 4 ), STANDARD, all, own );

	}
	return { turns, at, places };

}

/** How far apart (legs) a take's body at one moment and its body at another, or that one's mirror image, are, with how they move. */
function apart( { places }, count, a, b, mirrored ) {

	let sum = 0;
	for ( let j = 0; j < COUNT; j ++ ) {

		let d = 0, v = 0;
		for ( let k = 0; k < 3; k ++ ) {

			const p = ( t ) => between( places, COUNT * 3, j * 3 + k, count, a + t ), q = ( t ) => between( places, COUNT * 3, ( mirrored ? MIRROR[ j ] : j ) * 3 + k, count, b + t, mirrored && k === 0 ? - 1 : 1 );
			d += ( p( 0 ) - q( 0 ) ) ** 2;
			v += ( ( p( 0.5 ) - p( - 0.5 ) - q( 0.5 ) + q( - 0.5 ) ) * FPS ) ** 2;

		}
		sum += Math.sqrt( d + v * SPEED * SPEED );

	}
	return sum / COUNT;

}

/** The stride, or the step, near the end of a take's frames [from, to) that closes best: when it ends, how long it is (frames),
 * whether it is a step, over how many frames the one end passes into the other, how far they are apart (legs), and how far it turns (rad). */
export function closing( take, from, to ) {

	const seen = fromRoot( take ), { root, count } = take, facing = ( t ) => between( root, 3, 2, count, t );
	// how far from the way he faces he goes between two moments
	const veers = ( a, b ) => {

		const [ x, z ] = [ 0, 1 ].map( ( k ) => between( root, 3, k, count, b ) - between( root, 3, k, count, a ) );
		let faces = 0;
		for ( let i = 0; i <= 8; i ++ ) faces += facing( a + ( b - a ) * i / 8 ) / 9;
		return Math.abs( Math.atan2( x * Math.cos( faces ) - z * Math.sin( faces ), x * Math.sin( faces ) + z * Math.cos( faces ) ) );

	};
	let best = null;
	for ( const mirrored of [ false, true ] ) for ( let end = to - 1; end > to - 1 - NEAR * FPS; end -- ) {

		const [ least, most ] = mirrored ? STEP : STRIDE;
		const read = ( long ) => {

			const passes = Math.min( PASSES * FPS, end - long - from );
			if ( passes < LEAST * FPS || mirrored && veers( end - long, end ) > VEERS ) return;
			let off = 0;
			const n = 4;
			for ( let i = 0; i <= n; i ++ ) off += apart( seen, count, end - passes * i / n, end - long - passes * i / n, mirrored ) / ( n + 1 );
			const turned = facing( end ) - facing( end - long ), cost = off + Math.abs( turned ) * TURNED;
			if ( ! best || cost < best.cost ) best = { end, long, mirrored, passes, off, turned, cost };

		};
		for ( let long = least * FPS; long <= most * FPS; long += 0.5 ) read( long );

	}
	if ( best ) for ( const step of [ 0.25, 0.12, 0.06 ] ) for ( const by of [ - step, step ] ) {

		const { end, long, mirrored } = best, passes = Math.min( PASSES * FPS, end - long - by - from ), n = 4;
		let off = 0;
		for ( let i = 0; i <= n; i ++ ) off += apart( seen, count, end - passes * i / n, end - long - by - passes * i / n, mirrored ) / ( n + 1 );
		const turned = facing( end ) - facing( end - long - by ), cost = off + Math.abs( turned ) * TURNED;
		if ( cost < best.cost ) best = { end, long: long + by, mirrored, passes, off, turned, cost };

	}
	return best;

}

/** A take (`name`, for what is told of it) from its frame `from` on that ends at `to`, gone on with by its last stride for so many
 * `seconds`, and what that stride is. */
export function carriedOn( take, from, to, seconds, name ) {

	const stride = closing( take, from, to );
	if ( ! stride || stride.off > CLOSES ) throw Object.assign( new Error( `${ name }: no stride of its last ${ NEAR } s ends as it began${ stride ? ` (the nearest by ${ ( stride.off * 100 ).toFixed( 0 ) } % of a leg)` : '' }` ), { exit: 1 } );
	const { end, long, mirrored, passes, turned } = stride, { root, contact } = take, seen = fromRoot( take ), had = take.count, first = Math.ceil( end - passes ), count = end + Math.round( seconds * FPS );
	const out = { ...take, count, good: new Uint8Array( count ).fill( 1 ), local: new Float64Array( count * COUNT * 4 ), fingers: new Float64Array( count * SHAPE * 2 ), hips: new Float64Array( count * 3 ), places: new Float64Array( count * COUNT * 3 ), root: new Float64Array( count * 3 ), floor: new Float64Array( count * 3 ), contact: Array.from( contact ).slice( 0, first ) };
	for ( const [ name, width ] of [ [ 'local', COUNT * 4 ], [ 'fingers', SHAPE * 2 ], [ 'hips', 3 ], [ 'places', COUNT * 3 ], [ 'root', 3 ], [ 'good', 1 ] ] ) out[ name ].set( take[ name ].subarray( 0, first * width ) );
	// what is shown at a moment: a time of the take, how many times that has been mirrored, and the share of the time one stride before it
	const shown = ( at ) => {

		const times = at < end ? 0 : Math.floor( ( at - end ) / long ) + 1, t = at - times * long;
		return { t, flip: mirrored && times % 2 === 1, share: smooth( ( t - end + passes ) / passes ) };

	};
	const both = ( { t, flip, share }, read ) => {

		const a = read( t, flip ), b = share ? read( t - long, flip !== mirrored ) : a;
		return a.map( ( x, k ) => x + ( b[ k ] - x ) * share );

	};
	// how the root goes in a frame about a moment, seen from it: to its side, ahead, and turning
	const goes = ( t, flip ) => {

		const [ x, z, a ] = [ 0, 1, 2 ].map( ( k ) => between( root, 3, k, had, t + 0.5 ) - between( root, 3, k, had, t - 0.5 ) ), way = between( root, 3, 2, had, t ), c = Math.cos( way ), s = Math.sin( way ), side = flip ? - 1 : 1;
		return [ ( x * c - z * s ) * side, x * s + z * c, a * side ];

	};
	// (what it turns in a stride as it is gone through again: one that is a bend's goes on round it)
	let drifts = 0;
	const parts = Math.ceil( long * 4 ), all = new Float64Array( COUNT * 4 );
	for ( let i = 0; i < parts; i ++ ) drifts += both( { t: end - long + ( i + 0.5 ) * long / parts, flip: false, share: shown( end - long + ( i + 0.5 ) * long / parts ).share }, goes )[ 2 ] / parts;
	if ( ! mirrored && Math.abs( turned ) > STRAIGHT ) drifts = 0;
	for ( let f = first; f < count; f ++ ) {

		// on from the frame before
		const about = shown( f - 0.5 ), [ side, ahead, way ] = both( about, goes ), r = f * 3, w = r - 3;
		const turns = way - drifts * ( about.flip ? - 1 : 1 ) * smooth( ( f - first ) / long ), mean = out.root[ w + 2 ] + turns / 2, c = Math.cos( mean ), s = Math.sin( mean );
		out.root.set( [ out.root[ w ] + side * c + ahead * s, out.root[ w + 1 ] + ahead * c - side * s, out.root[ w + 2 ] + turns ], r );

		const now = shown( f ), a = out.root[ r + 2 ], C = Math.cos( a ), S = Math.sin( a ), [ x, y, z ] = both( now, ( t, flip ) => [ 0, 1, 2 ].map( ( k ) => between( seen.at, 3, k, had, t, flip && k === 0 ? - 1 : 1 ) ) );
		out.hips.set( [ out.root[ r ] + x * C + z * S, y, out.root[ r + 1 ] + z * C - x * S ], r );
		const q = f * COUNT * 4;
		for ( let j = 0; j < COUNT; j ++ ) {

			const read = ( t, flip ) => [ 0, 1, 2, 3 ].map( ( k ) => between( seen.turns, COUNT * 4, ( flip ? MIRROR[ j ] : j ) * 4 + k, had, t, flip && ( k === 1 || k === 2 ) ? - 1 : 1 ) );
			const own = read( now.t, now.flip ), one = both( now, ( t, flip ) => {

				const is = read( t, flip ), sign = is.reduce( ( sum, v, k ) => sum + v * own[ k ], 0 ) < 0 ? - 1 : 1;
				return is.map( ( v ) => v * sign );

			} );
			out.local.set( one, q + j * 4 );
			normalize( out.local, q + j * 4 );

		}
		if ( take.fingered ) out.fingers.set( both( now, ( t, flip ) => Array.from( { length: SHAPE * 2 }, ( _, k ) => between( take.fingers, SHAPE * 2, flip ? ( k + SHAPE ) % ( SHAPE * 2 ) : k, had, t ) ) ), f * SHAPE * 2 );
		const [ qx, qy, qz, qw ] = out.local.subarray( q, q + 4 ), h = Math.cos( a / 2 ), v = Math.sin( a / 2 );
		out.local.set( [ h * qx + v * qz, h * qy + v * qw, h * qz - v * qx, h * qw - v * qy ], q );
		const own = out.places.subarray( f * COUNT * 3, ( f + 1 ) * COUNT * 3 );
		own.set( out.hips.subarray( r, r + 3 ) );
		chain( out.local.subarray( q, q + COUNT * 4 ), STANDARD, all, own );
		const from = now.share < 0.5 ? now.t : now.t - long, on = contact[ Math.min( Math.max( Math.round( from ), 0 ), had - 1 ) ], over = now.share < 0.5 ? now.flip : now.flip !== mirrored;
		out.contact.push( over ? ( on & 1 ) << 1 | on >> 1 & 1 : on );

	}
	return { take: out, told: `${ mirrored ? 'step' : 'stride' }, ${ ( long / FPS ).toFixed( 2 ) } s, its ends ${ ( stride.off * 100 ).toFixed( 1 ) } % of a leg apart` };

}
