// Films a land from a sentence: which move, on what, for how long. The rest is found.
//
//   shoot( land, { move: 'reveal' }, sunAt )               the best reveal there is on this land
//   shoot( land, { move: 'pullBack', on: 'bay' }, … )      out from the best of its bays
//   shoot( land, { move: 'orbit', on: summit, long: 12 } ) round this one
//
// It is done as a film is: every sight the move is for is thought of from many sides, each plan is looked at in
// a few rough pictures (glance.ts), and the best are tried again with small changes, as a crew that moves the
// crane a little to the left. The same land, sentence and seed give the same film.
import { fly, type Flight } from './Flight.ts';
import { glance, judge, type Look } from './glance.ts';
import type { Land } from './Land.ts';
import { MOVES, type Move, type MoveName } from './moves.ts';
import { scout, type Sight, type SightKind } from './scout.ts';
import type { Vec3 } from '../Vec.ts';

export interface Sentence {
	move: MoveName;
	/** what it is of: a kind of sight, or these; the best there is for the move when left out */
	on?: SightKind | Sight | readonly Sight[];
	/** seconds; as long as the move wants to be when left out */
	long?: number;
	/** the hours it may be filmed at */
	hours?: readonly number[];
	seed?: number;
}

export interface Shooting { aspect: number; sunAt( hour: number ): Vec3; sights?: readonly Sight[]; /** how many plans are looked at */ tries?: number; /** what else a flight must do, from 0 to 1 */ also?( flight: Flight, sight: Sight ): number }

/** What a sentence became: the flight, what it is of, the hour, how good it is and what its pictures are like. */
export interface Filmed { move: MoveName; flight: Flight; sight: Sight; hour: number; worth: number; looks: Look[] }

/** the hours of the best light: low from the side, morning and evening, and one of high day */
export const HOURS = [ 7, 7.6, 8.6, 15.6, 16.6, 17.1 ] as const;

export function lots( seed: number ): () => number {

	let s = seed >>> 0;
	return () => {

		s = s + 0x6d2b79f5 | 0;
		let t = Math.imul( s ^ s >>> 15, 1 | s );
		t = t + Math.imul( t ^ t >>> 7, 61 | t ) ^ t;
		return ( ( t ^ t >>> 14 ) >>> 0 ) / 4294967296;

	};

}

interface Try { u: number[]; sight: Sight; hour: number; worth: number }

/** The best few films of a sentence, no two of them of the same thing from nearly the same side. */
export function castings( land: Land, sentence: Sentence, shooting: Shooting, most = 1 ): Filmed[] {

	const move: Move = MOVES[ sentence.move ], long = sentence.long ?? move.long, { aspect, sunAt, tries = 260, also } = shooting, hours = sentence.hours ?? HOURS, lot = lots( ( sentence.seed ?? 1 ) * 7919 + sentence.move.length * 104729 );
	const { on } = sentence, given = on && typeof on !== 'string' ? [ on ].flat() as Sight[] : ( shooting.sights ?? scout( land ) ).filter( ( s ) => move.on.includes( s.kind ) && ( ! on || s.kind === on ) );
	if ( ! given.length ) return [];
	const flightOf = ( u: readonly number[], sight: Sight, rough: boolean ): Flight | null => {

		const made = move.plan( land, sight, u, long );
		return made && fly( land, { ...made, name: sentence.move, long }, rough );

	};
	const worthOf = ( u: readonly number[], sight: Sight, hour: number ): number => {

		const flight = flightOf( u, sight, true );
		if ( ! flight ) return 0;
		// (its first and last pictures say soonest that it will not do)
		return judge( glance( land, flight, aspect, sunAt( hour ), sight ), move.wishes ) * ( 0.85 + 0.15 * sight.worth ) * ( also?.( flight, sight ) ?? 1 );

	};
	const all: Try[] = [];
	for ( let k = 0; k < tries; k ++ ) {

		const u = Array.from( { length: move.takes }, lot ), sight = given[ k % given.length ], hour = hours[ Math.floor( lot() * hours.length ) ];
		all.push( { u, sight, hour, worth: worthOf( u, sight, hour ) } );

	}
	all.sort( ( a, b ) => b.worth - a.worth );
	const out: Try[] = [];
	for ( const t of all ) {

		if ( out.length >= most || t.worth <= 0 ) break;
		if ( out.every( ( o ) => o.sight !== t.sight || Math.abs( o.u[ 0 ] - t.u[ 0 ] ) > 0.25 ) ) out.push( t );

	}
	for ( const t of out ) for ( let k = 0; k < tries / 4; k ++ ) {

		// (small changes, and smaller ones as it gets better)
		const wide = 0.16 * ( 1 - k / ( tries / 4 ) ) + 0.02, u = t.u.map( ( v ) => Math.min( Math.max( v + ( lot() + lot() + lot() - 1.5 ) * wide * 1.4, 0 ), 1 ) ), hour = lot() < 0.2 ? hours[ Math.floor( lot() * hours.length ) ] : t.hour, worth = worthOf( u, t.sight, hour );
		if ( worth > t.worth ) Object.assign( t, { u, hour, worth } );

	}
	return out.sort( ( a, b ) => b.worth - a.worth ).flatMap( ( { u, sight, hour, worth } ) => {

		const flight = flightOf( u, sight, false );
		return flight ? [ { move: sentence.move, flight, sight, hour, worth, looks: glance( land, flight, aspect, sunAt( hour ), sight ) } ] : [];

	} );

}

export const shoot = ( land: Land, sentence: Sentence, shooting: Shooting ): Filmed | null => castings( land, sentence, shooting )[ 0 ] ?? null;
