// What it costs to leave a capture at each of its frames, for another that goes on as it went.
//
// Whoever passes to a capture must leave it again, and some are hard to leave: one who runs and brakes to turn round on the spot is
// like nobody else until he walks. So a search weighs that beside how near a moment is (packages/motion/Choice.ts), and the build
// writes it into the library, since it takes a search from every frame.
//
// It is what the best other moment costs a body there, as a search has it; and that holds what that one costs to leave in its turn. So
// it is found in rounds, each by the costs of the last one. A round adds to them all what a body pays at every change, which is of
// no matter to a choice; so that is taken off them, and the cheapest cost nothing (a relative value iteration: Puterman, Markov
// Decision Processes, 8.5.5). A module; it is no command of its own.
import { EACH, MotionChoice, ROAD } from '../../packages/motion/Choice.ts';
import { LEAVING } from '../../packages/motion/Coding.ts';
import { AHEAD, FEATURES, FROM } from '../../packages/motion/Library.ts';

/** the rounds: more of them change what is chosen no more; and the share of the frames that cost nothing to leave */
const ROUNDS = 2, CHEAP = 0.05;
/** every how many frames it is asked; and what it is taken to be of what a body does on the spot */
const EVERY = 3, ELSE = 2;

/** A byte a frame, in 1 / LEAVING. `library`: one that has none yet (all 0), and has them then. */
export function leavings( library ) {

	const { features, fps, leaving, root, scale, stretches, travels, way } = library, choice = new MotionChoice( library ), { road } = choice, half = fps >> 1;
	const most = 255 / LEAVING, path = scale[ FROM.path ], face = scale[ FROM.facing ];
	const asked = stretches.flatMap( ( { start, count } ) => Array.from( { length: Math.ceil( count / EVERY ) }, ( _, i ) => [ start + i * EVERY, start, start + count ] ) ).filter( ( [ f ] ) => travels[ way[ f ] ] );
	let off = 0;
	for ( let round = 0; round < ROUNDS; round ++ ) {

		const costs = asked.map( ( [ f, start, end ] ) => {

			// straight on, as fast and that way as in the half second until then, facing as it does
			const from = Math.max( f - half, start ), to = Math.min( Math.max( f, from + half ), end - 1 ), seconds = Math.max( to - from, 1 ) / fps, a = root[ f * 3 + 2 ];
			const vx = ( root[ to * 3 ] - root[ from * 3 ] ) / seconds, vz = ( root[ to * 3 + 1 ] - root[ from * 3 + 1 ] ) / seconds, x = vx * Math.cos( a ) - vz * Math.sin( a ), z = vx * Math.sin( a ) + vz * Math.cos( a );
			const query = features.slice( f * FEATURES, ( f + 1 ) * FEATURES );
			for ( let i = 0; i <= ROAD; i ++ ) road.set( [ x * i * EACH, z * i * EACH, 0 ], i * 3 );
			for ( let i = 0; i < AHEAD.length; i ++ ) {

				query.set( [ x * AHEAD[ i ] * path, z * AHEAD[ i ] * path ], FROM.path + i * 2 );
				query.set( [ 0, face ], FROM.facing + i * 2 );

			}
			choice.look( Math.hypot( x, z ), false, false, 0 );
			const cost = choice.along( query, way[ f ], [ false, true ], most + off, f, false )?.cost ?? most + off;
			// (a byte takes what is no number for 0: every moment would be written down as one that is left for nothing)
			if ( ! Number.isFinite( cost ) ) throw new Error( `what it costs to leave frame ${ f } is no number` );
			return cost;

		} );
		off = costs.toSorted( ( a, b ) => a - b )[ Math.floor( costs.length * CHEAP ) ] ?? 0;
		leaving.fill( ELSE * LEAVING );
		asked.forEach( ( [ f, , end ], i ) => leaving.fill( Math.min( Math.max( Math.round( ( costs[ i ] - off ) * LEAVING ), 0 ), 255 ), f, Math.min( f + EVERY, end ) ) );

	}
	return leaving;

}
