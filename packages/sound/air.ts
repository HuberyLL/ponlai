// How sound goes through the air to an ear: how much of it is left, which pitches, and when it comes.
import { decibels, powerOf, type Ear, type Place, type Vec } from './Sound.ts';

/** how fast it goes, metres a second */
export const SPEED = 343;
/** what the air takes of 1000 Hz on a metre, decibels: it grows with the square of the pitch ( ISO 9613-1, 20 °C, 60 % wet, between 1 and 8 kHz ) */
const TAKES = 0.002;
/** the pitches that are there at all, hertz */
export const HIGHEST = 20000;
const LOWEST = 180;
/** the pitch that what stands between is reckoned at, and the most it takes: round every hill some of it comes, off the sky and the ground, decibels */
const MIDDLE = 300, HIDES = 24;
/** by what part of the speed of sound something may come nearer for its pitch: at all of it the sum has no answer */
const FASTEST = 0.6;

const off = ( a: Vec, b: Vec ): number => Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] );

/** By how many decibels it is softer so far from it: half as loud twice as far off, but for one who is nearer than it is large. */
export const spreads = ( far: number, wide: number ): number => 20 * Math.log10( 1 + far / wide );

/** Above which pitch the air has taken it, hertz: what is far off is dull. */
export const reaches = ( far: number ): number => Math.min( HIGHEST, Math.max( LOWEST, 1000 * Math.sqrt( 3 / ( TAKES * Math.max( far, 1e-3 ) ) ) ) );

/** What stands between takes of it, decibels, and above which pitch, by how much longer the way round it is ( Maekawa, Noise reduction by screens, 1968 ): low notes go round a hill that high ones do not. */
export function hides( longer: number ): { takes: number; above: number } {

	if ( longer <= 0 ) return { takes: 0, above: HIGHEST };
	return { takes: Math.min( HIDES, 10 * Math.log10( 3 + 40 * longer * MIDDLE / SPEED ) - 10 * Math.log10( 3 ) ), above: Math.min( HIGHEST, Math.max( LOWEST, 2 * SPEED / longer ) ) };

}

/** How many times as high it sounds as something comes nearer so fast, metres a second. */
export const shifts = ( nearer: number ): number => 1 / ( 1 - Math.max( - FASTEST, Math.min( FASTEST, nearer / SPEED ) ) );

/** What comes to an ear of a sound: by how many decibels it is softer than at its edge, from where it comes on the whole, how much from there and not from all round ( 0 to 1 ), how far off the nearest of it is, and above which pitch it is gone. */
export interface Arrives { softer: number; from: Vec; pointed: number; far: number; above: number }

/**
 * A sound from one place, or from many: a river along its whole length, the leaves of a wood. Each place sends its share; their sum is how loud it is, and
 * how far their directions agree is how clearly it comes from somewhere. So a river is a place far off and lies all round one who wades in it, and no one has to say when.
 */
export function arrives( of: Vec | readonly Place[], ear: Vec, wide: number, longer: ( at: Vec ) => number ): Arrives {

	const places = typeof of[ 0 ] === 'number' ? [ { at: of as Vec, much: 1 } ] : of as readonly Place[], sum = [ 0, 0, 0 ];
	let power = 0, mid = 0, above = 0, nearest = Infinity;
	for ( const { at, much } of places ) {

		if ( much <= 0 ) continue;
		const far = off( at, ear ), hidden = hides( longer( at ) ), one = much * powerOf( - spreads( far, wide ) - hidden.takes );
		// ( within what sounds it is heard all round )
		const turned = one / Math.hypot( far, 0.5 * wide );
		for ( let k = 0; k < 3; k ++ ) sum[ k ] += ( at[ k ] - ear[ k ] ) * turned;
		power += one;
		mid += one * far;
		above += one * Math.min( reaches( far ), hidden.above );
		nearest = Math.min( nearest, far );

	}
	if ( power <= 0 ) return { softer: Infinity, from: ear, pointed: 0, far: Infinity, above: LOWEST };
	const long = Math.hypot( sum[ 0 ], sum[ 1 ], sum[ 2 ] ) || 1, away = mid / power;
	return { softer: - decibels( power ), from: [ 0, 1, 2 ].map( ( k ) => ear[ k ] + sum[ k ] / long * away ) as unknown as Vec, pointed: Math.min( 1, long / power ), far: nearest, above: above / power };

}

/** A place as the head has it: to its right, above it, and behind it, of length 1. */
export function toward( at: Vec, { at: ear, ahead, right, up }: Ear ): Vec {

	const d = [ at[ 0 ] - ear[ 0 ], at[ 1 ] - ear[ 1 ], at[ 2 ] - ear[ 2 ] ], far = Math.hypot( d[ 0 ], d[ 1 ], d[ 2 ] ), along = ( w: Vec ): number => d[ 0 ] * w[ 0 ] + d[ 1 ] * w[ 1 ] + d[ 2 ] * w[ 2 ];
	return far < 1e-4 ? [ 0, 0, - 1 ] : [ along( right ) / far, along( up ) / far, - along( ahead ) / far ];

}
