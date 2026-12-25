// Shooting stars, by the seed and the scene's clock alone: a few in most nights, and now and then a night of very many, which all
// come from one place among the stars.
import type { V3 } from '../clouds/Clouds.ts';
import { hash } from '../clouds/Roster.ts';
import { across, turning, type M3 } from './Stars.ts';

export interface Meteor {
	/** where it begins and where it ends, ways of the world (east, north, up) */
	from: V3;
	to: V3;
	/** how much of its way it has gone; past 1 only its trail is left */
	at: number;
	/** s that its way takes */
	secs: number;
	light: number;
}
/** As many as a sky shows at once (beyond.wgsl). */
export const METEORS = 4;

const RAD = Math.PI / 180;
/** s of the scene's clock in a day, and in a stretch that has one or none. */
const DAY = 1440, SLOT = 1.5;
/** How many a second over the whole sky, on a night as most are and on one of very many; and how many nights in a hundred are such. */
const FEW = 0.022, MANY = 0.3, RARE = 14;
/** s that a trail glows on. */
const LEFT = 0.6;
/** How far the stars have gone round at midnight, degrees (Day.ts). */
const MIDNIGHT = - 20;

const toward = ( way: number, up: number ): V3 => [ Math.cos( up * RAD ) * Math.cos( way * RAD ), Math.cos( up * RAD ) * Math.sin( way * RAD ), Math.sin( up * RAD ) ];
const by = ( m: M3, d: V3 ): V3 => m.map( ( row ) => row[ 0 ] * d[ 0 ] + row[ 1 ] * d[ 1 ] + row[ 2 ] * d[ 2 ] ) as unknown as V3;
/** From a place on the sky so many degrees on, `side` degrees round from straight up. */
function on( d: V3, side: number, far: number ): V3 {

	const l = Math.hypot( d[ 0 ], d[ 1 ] ) || 1, c = Math.cos( far * RAD ), s = Math.sin( far * RAD ), p = Math.sin( side * RAD ), q = Math.cos( side * RAD );
	return [ d[ 0 ] * c + ( - d[ 1 ] * p - d[ 0 ] * d[ 2 ] * q ) / l * s, d[ 1 ] * c + ( d[ 0 ] * p - d[ 1 ] * d[ 2 ] * q ) / l * s, d[ 2 ] * c + l * q * s ];

}

/** Whether the night round a time is one of very many; `t`: s of the scene's clock since the first midnight. */
export const manyFall = ( seed: number, t: number ) => hash( Math.floor( t / DAY - 0.5 ), seed, 9100 )[ 0 ] * 100 < RARE;

/** All that are to be seen at a time. `turned`: degrees that the stars have gone round (Stars.ts). */
export function meteorsAt( seed: number, t: number, turned: number ): Meteor[] {

	// the place that all of a rich night come from stands high in the middle of it, and goes round with the stars
	const [ , e, h ] = hash( Math.floor( t / DAY - 0.5 ), seed, 9100 ), source = by( across( turning( { hour: turned } ) ), by( turning( { hour: MIDNIGHT } ), toward( - 90 + 120 * ( e - 0.5 ), 40 + 20 * h ) ) );
	const rates = manyFall( seed, t ) ? [ FEW, MANY ] : [ FEW ], out: Meteor[] = [];
	for ( let slot = Math.floor( t / SLOT ) - 1; slot <= Math.floor( t / SLOT ); slot ++ ) rates.forEach( ( rate, n ) => {

		const u = hash( slot, seed, 9110 + 10 * n ), secs = 0.45 + 0.5 * u[ 1 ], at = ( t - ( slot + u[ 2 ] ) * SLOT ) / secs;
		if ( u[ 0 ] >= rate * SLOT || at <= 0 || ( at - 1 ) * secs > LEFT ) return;
		// most are seen low, where the eye looks through the most air
		const v = hash( slot, seed, 9111 + 10 * n ), w = hash( slot, seed, 9112 + 10 * n ), long = 9 + 13 * v[ 2 ], far = 12 + 48 * v[ 1 ];
		const from = n === 0 ? toward( 360 * v[ 0 ], 14 + 50 * v[ 1 ] ** 1.6 ) : on( source, 360 * v[ 0 ], far ), to = n === 0 ? on( from, 180 + 130 * ( w[ 1 ] - 0.5 ), long ) : on( source, 360 * v[ 0 ], far + long * ( 0.5 + v[ 1 ] ) );
		if ( from[ 2 ] > 0.03 && to[ 2 ] > 0.02 ) out.push( { from, to, at, secs, light: 0.7 + 1.7 * w[ 0 ] ** 3 } );

	} );
	return out.slice( 0, METEORS );

}
