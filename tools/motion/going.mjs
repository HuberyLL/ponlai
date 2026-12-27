// How a body keeps to the way it is sent on: whether it nearly stops on it, and whether it hurries though nothing is behind.
//
// The checks of how people move (verify-moves.mjs, tools/game/verify-bodies.mjs) read it here, so that it is one and the same
// in both. A module; it is no command of its own:
//
//   halts( ways, asked, 1 / 60, leg )[ 0 ]; // the share of its pace by which it goes slower at the most
//
// `ways` has where the body is at each step, and `asked` where it is to be then (m).

/** the seconds either side over which its pace is read; those before it is to stop in which it may slow down; the share of its pace with which
 * it has set off; as slowly as people walk (legs a second); and how far behind it is (m) when it may catch up */
const PACED = 0.25, STOPS = 1.2, OFF = 0.8, WALKED = 1, BEHIND = 0.15;

const gone = ( list, a, b ) => [ list[ b ][ 0 ] - list[ a ][ 0 ], list[ b ][ 1 ] - list[ a ][ 1 ] ];

/** By what share of the pace it is sent on at a body goes slower on its way, at the most, and when (s): from when it has set off until it is
 * to stop, which it is where its way ends too: there it has a thing to take up, or a seat. `leg`: how long its legs are (m). */
export function halts( ways, asked, step, leg ) {

	const half = Math.round( PACED / step ), stops = Math.round( STOPS / step ), last = ways.length - 1;
	const sent = asked.map( ( _, i ) => i ? Math.hypot( ...gone( asked, i - 1, i ) ) / step : 0 );
	let worst = [ 0, 0 ];
	for ( let i = 1, pace = 0, goes = false; i <= last; i ++ ) {

		if ( ! sent[ i ] || ! sent[ i + stops ] ) {

			pace = 0;
			goes = false;
			continue;

		}
		// (a step round a corner is a shorter one)
		pace = Math.max( pace, sent[ i ] );
		if ( pace < WALKED * leg ) continue;
		const short = 1 - Math.hypot( ...gone( ways, Math.max( i - half, 0 ), Math.min( i + half, last ) ) ) / ( 2 * half * step ) / pace;
		goes ||= short < 1 - OFF;
		if ( goes && short > worst[ 0 ] ) worst = [ short, i * step ];

	}
	return worst;

}

/** By what share of the pace it is sent on at a body goes quicker on its way, at the most, though it is not behind, and when (s). */
export function hastes( ways, asked, step, leg ) {

	const half = Math.round( PACED / step );
	let worst = [ 0, 0 ];
	for ( let i = half; i + half < ways.length; i ++ ) {

		const [ x, z ] = gone( asked, i - half, i + half ), sent = Math.hypot( x, z );
		if ( sent < WALKED * leg * 2 * half * step ) continue;
		const quick = Math.hypot( ...gone( ways, i - half, i + half ) ) / sent - 1, ahead = ( ( ways[ i ][ 0 ] - asked[ i ][ 0 ] ) * x + ( ways[ i ][ 1 ] - asked[ i ][ 1 ] ) * z ) / sent;
		if ( ahead > - BEHIND && quick > worst[ 0 ] ) worst = [ quick, i * step ];

	}
	return worst;

}
