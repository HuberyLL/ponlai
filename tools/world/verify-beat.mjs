// Checks that a page chooses the best even rate that the graphics card can keep to, and finds back to it (demos/stage/Beat.ts), with no GPU.
//
// It gives the page's beat a screen and a graphics card that are only reckoned: the card takes so long for each picture, has at most
// two on their way, and tells more than it worked where it stood idle within a picture, as a real one does. It checks that
// - a picture that fits within the time wanted comes with every refresh wanted, and one that does not is held for as few whole
//   refreshes more as it takes;
// - what the card tells of its time slows nothing that comes in time;
// - after a while in which it was too slow the page is as fast again as before;
// - a hitch now and then slows nothing, nor do refreshes that the browser leaves out;
// - a card that is always too slow is tried ever more seldom, so nearly all pictures stand evenly.
//
// Usage:
//   node tools/world/verify-beat.mjs
//
// Options: none.
//
// Output: one line on stdout; a failed assertion's message on stderr.
//
// GPU lock and browser: neither; node strips the imported TypeScript itself.
//
// Cost: under a second, CPU only.
//
// Exit codes: 0 every check passes; 1 a check failed (the assertion is thrown).
import '../kit/help.mjs';
import { assert, assertions } from '../kit/assert-count.mjs';
import { Beat } from '../../demos/stage/Beat.ts';

/** how much longer the card says it took where it waited for the script in between */
const IDLES = 1.45;
/** when the script is through with a picture, milliseconds after its refresh */
const SCRIPT = 4;

const seeded = ( seed ) => () => ( seed = seed * 16807 % 2147483647 ) / 2147483647;

/** For how many refreshes the pictures of the last three quarters stood, and how many there were a second; `cost( s )`: how long the card takes at the second `s`. */
function plays( { cost, hertz, seconds = 60, hitch = 0, lost = 0 } ) {

	const beat = new Beat( 60 ), period = 1000 / hertz, stood = new Map(), random = seeded( 7 );
	let done = [], free = 0, told = 0, last = 0, count = 0;
	for ( let k = 1; k * period < seconds * 1000; k ++ ) {

		const ms = k * period;
		// ( so many milliseconds after each four seconds in which nothing comes at all )
		if ( hitch && ms % 4000 < hitch ) continue;
		if ( random() < lost || ! beat.due( ms ) ) continue;
		if ( done.filter( ( at ) => at > ms ).length >= 2 ) { beat.waits(); continue; }
		beat.draws( ms, told );
		const takes = cost( ms / 1000 ), busy = free > ms;
		free = Math.max( free, ms + SCRIPT ) + takes;
		told = takes * ( busy ? 1 : IDLES );
		done = [ ...done.slice( - 4 ), free ];
		if ( ms < seconds * 250 ) { last = ms; continue; }
		count ++;
		if ( last ) { const n = Math.round( ( ms - last ) / period ); stood.set( n, ( stood.get( n ) ?? 0 ) + 1 ); }
		last = ms;

	}
	return { rate: count / ( seconds * 0.75 ), share: ( n ) => ( stood.get( n ) ?? 0 ) / count };

}

for ( const [ hertz, takes, refreshes ] of [
	[ 60, 10, 1 ], [ 60, 15, 1 ], [ 60, 18, 2 ], [ 60, 28, 2 ], [ 120, 10, 2 ], [ 120, 15, 2 ], [ 120, 18, 3 ], [ 120, 28, 4 ], [ 120, 39, 5 ], [ 144, 12, 2 ], [ 144, 17, 3 ],
] ) {

	const { share } = plays( { hertz, cost: () => takes } );
	assert.ok( share( refreshes ) > 0.95, `${ takes } ms on ${ hertz } Hz: ${ refreshes } refreshes for ${ share( refreshes ) } of the pictures` );

}
for ( const hertz of [ 60, 120 ] ) {

	const refreshes = hertz / 60;
	const { share } = plays( { hertz, cost: ( s ) => s > 5 && s < 12 ? 30 : 14, seconds: 120 } );
	assert.ok( share( refreshes ) > 0.95, `slow for a while on ${ hertz } Hz: ${ share( refreshes ) } of the pictures at the rate wanted` );
	const hitched = plays( { hertz, cost: () => 14, hitch: 80 } );
	assert.ok( hitched.share( refreshes ) > 0.98, `a hitch every four seconds on ${ hertz } Hz: ${ hitched.share( refreshes ) } at the rate wanted` );
	const misses = plays( { hertz, cost: () => 14, lost: 0.06 } );
	assert.ok( misses.rate > 54, `with six refreshes in a hundred left out on ${ hertz } Hz: ${ misses.rate } pictures a second` );

}
console.log( `verify-beat: ok ( ${ assertions() } assertions )` );
