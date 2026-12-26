// One take of many moves: the camera never stops being where it is, and nobody cuts.
//
// The moves are looked for one after another, each from where the one before leaves off and the way it is going, so
// they lie on one journey over the land. Several beginnings are kept until the end, since the best first move
// may lead nowhere. What lies between two moves is flown too, round what is high (route.ts), and the whole
// is then one flight: one curve, one gaze that passes from move to move, one pace. Each move keeps the time it
// wants, what lies between gets as much as its length is worth, and where the land would rush by or the view be
// thrown round it takes as much longer as that needs.
import { glance } from './glance.ts';
import { castings, type Filmed, type Sentence, type Shooting } from './film.ts';
import { fly, nearness, roomAt, type Flight, type Gaze, type Plan } from './Flight.ts';
import type { Land } from './Land.ts';
import { route } from './route.ts';
import type { Vec3 } from '../Vec.ts';

export interface Journey { flight: Flight; parts: { move: string; from: number; to: number }[]; hour: number; worth: number; films: Filmed[] }

interface Beginning { films: Filmed[]; worth: number }

// how many beginnings are kept, and how many goes each has at its next move
const KEPT = 4, GOES = 3;
// how far it is glad to go between two moves (m), and how fast that may seem (radians a second)
const GLAD = 900, SEEMS = 0.3;
// how fast what is near may pass, and the view turn (radians a second), and in how many places that is looked at
const RUSH = 1.05, TURN = 0.3, PLACES = 90;

const headingOf = ( f: Flight, time: number ): Vec3 => {

	const a = f.at( Math.max( time - 0.25, 0 ) ).position, b = f.at( Math.min( time + 0.25, f.long ) ).position, l = Math.hypot( b.x - a.x, b.z - a.z ) || 1;
	return { x: ( b.x - a.x ) / l, y: 0, z: ( b.z - a.z ) / l };

};

/** How well a flight goes on from another: near, and without a turn on the spot, 0 to 1. */
function goesOn( before: Flight, next: Flight ): number {

	const a = before.at( before.long ).position, b = next.at( 0 ).position, u = headingOf( before, before.long ), v = headingOf( next, 0 ), dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot( dx, dz );
	const turn = ( p: Vec3, x: number, z: number ) => Math.acos( Math.min( Math.max( p.x * x + p.z * z, - 1 ), 1 ) ), out = l > 1 ? turn( u, dx / l, dz / l ) : 0, into = l > 1 ? turn( v, dx / l, dz / l ) : turn( u, v.x, v.z );
	return Math.exp( - ( ( l / GLAD ) ** 2 ) * 0.7 - ( out / 1.1 ) ** 2 * 0.7 - ( into / 1.1 ) ** 2 * 0.7 - ( ( b.y - a.y ) / Math.max( l, 150 ) / 0.7 ) ** 2 * 0.3 ) * ( l < 120 ? 0.3 + 0.7 * l / 120 : 1 );

}

export function oneTake( land: Land, sentences: readonly Sentence[], shooting: Shooting ): Journey | null {

	let kept: Beginning[] = [ { films: [], worth: 1 } ];
	for ( const [ k, sentence ] of sentences.entries() ) {

		const next: Beginning[] = [];
		for ( const { films, worth } of kept ) {

			const last = films[ k - 1 ], used = new Set( films.map( ( f ) => f.sight ) );
			const found = castings( land, { ...sentence, seed: ( sentence.seed ?? 1 ) + k * 31, hours: last ? [ last.hour ] : sentence.hours }, { ...shooting, also: ( flight, sight ) => ( used.has( sight ) ? 0.4 : 1 ) * ( last ? goesOn( last.flight, flight ) ** 0.8 : 1 ) }, k ? GOES : KEPT * 2 );
			for ( const f of found ) next.push( { films: [ ...films, f ], worth: worth * f.worth } );

		}
		kept = next.sort( ( a, b ) => b.worth - a.worth ).slice( 0, k ? KEPT : KEPT * 2 );
		if ( ! kept.length ) return null;

	}
	// (the smoothest of them, as much as the best)
	const all = kept.flatMap( ( { films, worth } ) => {

		const made = joined( land, films, shooting );
		return made ? [ { ...made, hour: films[ 0 ].hour, worth: worth ** ( 1 / films.length ) * made.ease, films } ] : [];

	} );
	return all.sort( ( a, b ) => b.worth - a.worth )[ 0 ] ?? null;

}

/** Several flights as one. */
function joined( land: Land, films: readonly Filmed[], { aspect, sunAt }: Shooting ): Pick<Journey, 'flight' | 'parts'> & { ease: number } | null {

	// the whole way, and which stretch of it is whose
	const way: Vec3[] = [], rooms: number[] = [], stretches: { film: Filmed | null; first: number; last: number; long: number }[] = [];
	films.forEach( ( film, k ) => {

		if ( k ) {

			const a = way[ way.length - 1 ], b = film.flight.way[ 0 ], u = headingOf( films[ k - 1 ].flight, films[ k - 1 ].flight.long ), v = headingOf( film.flight, 0 ), l = Math.hypot( b.x - a.x, b.z - a.z ), lead = Math.min( l / 3, 160 );
			// (it leaves the way it came and comes in the way it goes on)
			const from = { x: a.x + u.x * lead, y: a.y + ( b.y - a.y ) * 0.2, z: a.z + u.z * lead }, to = { x: b.x - v.x * lead, y: b.y + ( a.y - b.y ) * 0.2, z: b.z - v.z * lead };
			const between = l > 500 ? route( land, from, to, 30 ) : [ from, to ], first = way.length - 1;
			way.push( ...between );
			rooms.push( ...between.map( () => 16 ) );
			let long = 0;
			for ( let q = 1; q < between.length; q ++ ) { const p = between[ q ], o = between[ q - 1 ]; long += Math.hypot( p.x - o.x, p.y - o.y, p.z - o.z ) / ( SEEMS * Math.min( nearness( land, p, Math.atan2( o.x - p.x, o.z - p.z ) ), 400 ) ); }
			stretches.push( { film: null, first, last: way.length, long: Math.min( Math.max( long, 2.5 ), 8 ) } );

		}
		const first = way.length;
		way.push( ...film.flight.way );
		rooms.push( ...film.flight.way.map( ( _, i ) => roomAt( film.flight.plan.clear, i / ( film.flight.way.length - 1 ) ) ) );
		stretches.push( { film, first, last: way.length - 1, long: film.flight.long } );

	} );
	let long = stretches.reduce( ( s, v ) => s + v.long, 0 ), n = way.length - 1, end = films[ films.length - 1 ].flight.plan.rests?.end ?? false;
	const plan: Plan = { name: 'one take', long, way, gaze: [ { at: 0, to: 'ahead' } ], fov: 46, clear: rooms, near: 0.65, by: 'way', rests: { end } };
	// where each stretch begins and ends, as shares of the way
	const bare = fly( land, plan );
	if ( ! bare ) return null;
	const marks = lengths( bare.way ), share = ( k: number ): number => marks[ k ] / marks[ n ], lands = stretches.map( ( s ) => [ share( s.first ), share( s.last ) ] as const );
	// each move's own gaze, told by its own way
	const gaze: Gaze[] = [], fov: { at: number; to: number }[] = [];
	stretches.forEach( ( { film }, k ) => {

		if ( ! film ) return;
		const [ a, b ] = lands[ k ], { plan: own, long: time } = film.flight, lens = typeof own.fov === 'number' ? own.fov : 46;
		for ( const g of own.gaze ) gaze.push( { ...g, at: a + ( b - a ) * film.flight.gone( g.at * time ) } );
		// (what it looks at last it looks at until it is over)
		const last = own.gaze[ own.gaze.length - 1 ], next = lands[ k + 1 ];
		if ( last.at < 1 ) gaze.push( { ...last, at: b } );
		// (and then where it goes, before what it looked at has fallen behind)
		if ( next ) for ( const s of [ 0.25, 0.75 ] ) gaze.push( { at: next[ 0 ] + ( next[ 1 ] - next[ 0 ] ) * s, to: 'ahead', up: - 3 } );
		fov.push( { at: a, to: Math.max( lens, 38 ) }, { at: b, to: Math.max( lens, 38 ) } );

	} );
	gaze[ 0 ] = { ...gaze[ 0 ], at: 0 };
	// each stretch is given its time, and every place as much more as it needs
	const by = stretches.map( () => 1 ), slow = new Float64Array( PLACES + 1 ).fill( 1 ), when = ( f: Flight, s: number ): number => { let low = 0, high = f.long; for ( let q = 0; q < 24; q ++ ) { const m = ( low + high ) / 2; if ( f.gone( m ) < s ) low = m; else high = m; } return low; };
	const wanted = long, urged = (): { at: number; by: number }[] => Array.from( { length: PLACES + 1 }, ( _, q ) => {

		// (from one stretch's pace to the next one's over the quarter of each that meets the other)
		const s = q / PLACES, i = lands.findIndex( ( l ) => s <= l[ 1 ] ), k = i < 0 ? lands.length - 1 : i, [ from, to ] = lands[ k ], u = Math.min( Math.max( ( s - from ) / Math.max( to - from, 1e-9 ), 0 ), 1 ), side = u < 0.25 ? by[ k - 1 ] ?? by[ k ] : u > 0.75 ? by[ k + 1 ] ?? by[ k ] : by[ k ], share = Math.max( 0.25 - u, u - 0.75, 0 ) * 2;
		return { at: s, by: by[ k ] ** ( 1 - share ) * side ** share / slow[ q ] };

	} );
	let flight: Flight | null = null, ease = 0;
	for ( let round = 0; round < 9; round ++ ) {

		flight = fly( land, { ...plan, long, gaze, fov, urge: urged() }, round < 8 );
		if ( ! flight ) return null;
		if ( round < 4 ) {

			for ( const [ k, s ] of stretches.entries() ) by[ k ] *= Math.min( Math.max( ( when( flight, lands[ k ][ 1 ] ) - when( flight, lands[ k ][ 0 ] ) ) / s.long, 0.4 ), 2.5 ) ** 0.8;
			continue;

		}
		// where it goes too fast for the eye
		const looks = glance( land, flight, aspect, sunAt( films[ 0 ].hour ), null, PLACES + 1 ), over = looks.map( ( l ) => Math.min( Math.max( l.rush / RUSH, l.turn / TURN, 1 ), 3 ) );
		ease = Math.exp( - over.reduce( ( s, v ) => s + ( v - 1 ) ** 2, 0 ) / PLACES * 4 );
		if ( round === 8 ) break;
		// (what is slowed takes longer by as much, and nothing else does)
		const was = slow.slice(), place = looks.map( ( _, k ) => Math.round( flight!.gone( k / PLACES * long ) * PLACES ) );
		place.forEach( ( q, k ) => { for ( let i = Math.max( q - 2, 0 ); i <= Math.min( q + 2, PLACES ); i ++ ) slow[ i ] = Math.max( slow[ i ], was[ i ] * ( 1 + ( over[ k ] - 1 ) * [ 1, 0.7, 0.3 ][ Math.abs( i - q ) ] ) ); } );
		long = Math.min( place.reduce( ( t, q ) => t + long / ( PLACES + 1 ) * slow[ q ] / was[ q ], 0 ), wanted * 1.6 );

	}
	const done = flight!;
	return { flight: done, ease, parts: stretches.map( ( { film }, k ) => ( { move: film?.move ?? 'on', from: when( done, lands[ k ][ 0 ] ), to: when( done, lands[ k ][ 1 ] ) } ) ) };

}

/** How much of a way lies behind at each of its places (m). */
function lengths( way: readonly Vec3[] ): number[] {

	const out = [ 0 ];
	for ( let k = 1; k < way.length; k ++ ) out.push( out[ k - 1 ] + Math.hypot( way[ k ].x - way[ k - 1 ].x, way[ k ].y - way[ k - 1 ].y, way[ k ].z - way[ k - 1 ].z ) );
	return out;

}
