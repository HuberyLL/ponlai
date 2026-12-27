// Says how a body holds itself in each frame of a take: which way its trunk is, and where its hands are.
//
// A module of the library's build (tools/motion/README.md). The library's ways of moving are told by
// the manifest from these: a take's `as` says which way of moving each of its stances is
// (tools/motion/library.json). Thresholds are in legs (the hip joints' height standing) and degrees.
import { COUNT, J } from '../../packages/motion/Skeleton.ts';
import { FPS } from './signal.mjs';

/**
 * - lie: the whole back on the ground; sit: the hips on it, the trunk up; lean: between the two; crouch: squatted or on a knee;
 *   stoop: on straight legs, bent at the waist; bow: less so, the hands empty;
 * - run: on the feet, with moments when neither is on the ground;
 * - upright, by the hands: hang (both down), front (both before the body, held up), up (either as high
 *   as the shoulder), fore (one before the body, the other down).
 */
export const STANCES = [ 'lie', 'lean', 'sit', 'crouch', 'stoop', 'bow', 'run', 'hang', 'front', 'up', 'fore' ];

/** The stances in which the body is down, or on its way there. */
export const LOW = new Set( [ 'lie', 'lean', 'sit', 'crouch', 'stoop' ] );

/** What tells them: per frame, legs and degrees. */
export function measures( take, f ) {

	const p = ( j ) => ( f * COUNT + j ) * 3, y = ( j ) => take.places[ p( j ) + 1 ] - take.floor[ f * 3 ];
	const a = take.root[ f * 3 + 2 ], s = Math.sin( a ), c = Math.cos( a );
	const ahead = ( j ) => ( take.places[ p( j ) ] - take.places[ p( J.hips ) ] ) * s + ( take.places[ p( j ) + 2 ] - take.places[ p( J.hips ) + 2 ] ) * c;
	const n = p( J.neck ), h = p( J.hips );
	const flat = Math.hypot( take.places[ n ] - take.places[ h ], take.places[ n + 2 ] - take.places[ h + 2 ] );
	return {
		hips: y( J.hips ), neck: y( J.neck ), tilt: Math.atan2( flat, take.places[ n + 1 ] - take.places[ h + 1 ] ) * 180 / Math.PI,
		up: [ y( J.leftHand ) - y( J.hips ), y( J.rightHand ) - y( J.hips ) ], ahead: [ ahead( J.leftHand ), ahead( J.rightHand ) ],
		shoulder: y( J.neck ) - y( J.hips ),
	};

}

/** frames neither foot is on the ground in a stride run */
const FLIGHT = 4;

function stance( m ) {

	if ( m.hips < 0.28 ) return m.neck < 0.2 ? 'lie' : m.neck < 0.45 ? 'lean' : 'sit';
	if ( m.hips < 0.72 ) return 'crouch';
	if ( m.tilt > 38 ) return 'stoop';
	const [ l, r ] = m.up, [ la, ra ] = m.ahead;
	if ( Math.max( l, r ) > m.shoulder * 0.8 ) return 'up';
	const held = ( up, ahead ) => up > 0.02 && ahead > 0.16;
	if ( held( l, la ) && held( r, ra ) ) return 'front';
	if ( held( l, la ) || held( r, ra ) ) return 'fore';
	return m.tilt > 17 ? 'bow' : 'hang';

}

/** Each frame's stance; one that lasts less than `least` seconds is the ones' round it. */
export function stances( take, least = 0.4 ) {

	const out = Array.from( { length: take.count }, ( _, f ) => stance( measures( take, f ) ) );
	// a stride's flight tells a run half a second either way (a quick walk passes from foot to foot with a
	// frame or two in which neither is seen to stand)
	const near = Math.round( FPS / 2 ), root = ( f ) => Math.min( Math.max( f, 0 ), take.count - 1 ) * 3, flies = out.map( ( _, f ) => {

		const go = Math.hypot( take.root[ root( f + 3 ) ] - take.root[ root( f - 3 ) ], take.root[ root( f + 3 ) + 1 ] - take.root[ root( f - 3 ) + 1 ] );
		if ( go * FPS / 6 <= 0.7 ) return false;
		for ( let k = 0; k < FLIGHT; k ++ ) if ( take.contact[ Math.min( f + k, take.count - 1 ) ] ) return false;
		return true;

	} );
	out.forEach( ( s, f ) => {

		if ( ! LOW.has( s ) && flies.slice( Math.max( f - near, 0 ), f + near + 1 ).includes( true ) ) out[ f ] = 'run';

	} );
	for ( let pass = 0; pass < 2; pass ++ ) for ( let f = 0; f < out.length; ) {

		let e = f;
		while ( e < out.length && out[ e ] === out[ f ] ) e ++;
		if ( e - f < least * FPS && f > 0 && e < out.length && out[ f - 1 ] === out[ e ] ) out.fill( out[ e ], f, e );
		f = e;

	}
	return out;

}

if ( import.meta.main ) {

	const { readTake } = await import( './take.mjs' );
	const [ source, skeleton, ...files ] = process.argv.slice( 2 );
	for ( const file of files ) {

		const take = readTake( file, { source, skeleton: skeleton === '-' ? undefined : skeleton } ), s = stances( take ), out = [];
		for ( let f = 0; f < s.length; ) {

			let e = f;
			while ( e < s.length && s[ e ] === s[ f ] ) e ++;
			out.push( `${ s[ f ] } ${ ( ( e - f ) / FPS ).toFixed( 1 ) }` );
			f = e;

		}
		console.log( file.split( '/' ).pop(), '|', out.slice( 0, 44 ).join( ', ' ) );

	}

}
