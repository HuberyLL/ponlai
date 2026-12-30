// Which weather comes after which: a course of them by the seed alone, for as long as anybody looks.
//
// Each goes over only into what it goes over into in nature: a fair day clouds over before it rains, and after a storm it clears by way
// of broken clouds, or the land steams under mist. How long each stays is drawn too, so no two days pass alike.
import { hash } from '../clouds/Roster.ts';
import type { SkyName } from './Weathers.ts';

/** what may come next, and how often */
const NEXT: Readonly<Record<SkyName, readonly ( readonly [ SkyName, number ] )[]>> = {
	clear: [ [ 'fair', 0.65 ], [ 'mist', 0.35 ] ],
	fair: [ [ 'clear', 0.25 ], [ 'cloudy', 0.4 ], [ 'mist', 0.35 ] ],
	cloudy: [ [ 'fair', 0.4 ], [ 'overcast', 0.35 ], [ 'mist', 0.25 ] ],
	mist: [ [ 'fair', 0.5 ], [ 'clear', 0.2 ], [ 'cloudy', 0.2 ], [ 'overcast', 0.1 ] ],
	overcast: [ [ 'rain', 0.45 ], [ 'cloudy', 0.35 ], [ 'mist', 0.2 ] ],
	rain: [ [ 'overcast', 0.25 ], [ 'mist', 0.4 ], [ 'cloudy', 0.2 ], [ 'storm', 0.15 ] ],
	storm: [ [ 'rain', 0.5 ], [ 'cloudy', 0.5 ] ],
};
/** s of the scene that one stays, from the shortest to the longest; rain and storms so much of that */
const STAYS = [ 420, 1080 ] as const, WET = 0.6;

/** The weathers after the first one, each with the second from which on it is on its way, `many` of them ( Told.ts `weathers` ). */
export function weathersFrom( seed: number, first: SkyName, many = 120 ): [ number, SkyName ][] {

	const out: [ number, SkyName ][] = [];
	let now = first, t = 0;
	for ( let k = 0; k < many; k ++ ) {

		const [ long, which ] = hash( k, seed, 9400 ), next = NEXT[ now ];
		t += ( STAYS[ 0 ] + ( STAYS[ 1 ] - STAYS[ 0 ] ) * long ) * ( now === 'rain' || now === 'storm' ? WET : 1 );
		let share = which * next.reduce( ( sum, [ , often ] ) => sum + often, 0 );
		now = ( next.find( ( [ , often ] ) => ( share -= often ) < 0 ) ?? next[ 0 ] )[ 0 ];
		out.push( [ Math.round( t ), now ] );

	}
	return out;

}
