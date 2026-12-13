// Checks the frame pacer's choice of divisor on simulated displays, with no browser.
//
// The frame pacer (packages/render/post/FramePacer.ts) renders on a whole divisor of the display's
// refresh, which it estimates from the animation frames' timestamps; those jitter, so the estimate
// wanders by a fraction of a percent. This feeds it the timestamps of 60, 120, 144 and 165 Hz
// displays with that jitter and checks what a player gets: the tier's rate in 'auto' (60 at
// 120 Hz, 72 at 144 Hz, every refresh at 60 Hz; 165 Hz lies on the rounding point, 2.75 refreshes
// a frame, and takes 82.5 or 55 by the estimate, so it is not checked); the settings menu's
// choices (every divisor at 30 fps or above, by its rate); a fixed divisor held as chosen, and on a
// display too slow for it the largest one at 30 fps or above; and a fixed rate set right on a
// divisor's rate (40 at 120 Hz, 72 at 144 Hz) held at that divisor however the estimate wanders,
// not the next slower one (a 1 % cap tolerance against the estimate's 1 % boundary ran 40 at 30);
// and 'auto' holding its divisor with late frames (it never steps to a slower rate on its own).
// Run it after a change to the pacer; it is part of `npm run check`.
//
// Usage:
//   node tools/render/verify-frame-pacer.mjs
//
// Options: none.
//
// Output: one line on stdout naming what passed and the count of assertions made; a failed
// assertion's message and stack on stderr.
//
// GPU lock and browser: neither. Cost: under a second, CPU only.
//
// Exit codes: 0 every check passes; 1 a check failed (the assertion is thrown).
import '../kit/help.mjs';
import { assert, assertions } from '../kit/assert-count.mjs';
import { FramePacer } from '../../packages/render/post/FramePacer.ts';

// a seeded generator, so a failure repeats
let seed = 12345;
const random = () => ( ( seed = ( Math.imul( seed, 1103515245 ) + 12345 ) >>> 0 ) / 4294967296 );

// `frames` more animation frames of a display at `hz` (each pacer's clock goes on from its last
// run), their timestamps jittered by up to `jitter` ms either way, as browsers hand them to rAF;
// returns the share of them the pacer rendered on
const clocks = new WeakMap();
function run( pacer, hz, frames = 600, jitter = 0.4 ) {

	const period = 1000 / hz, start = clocks.get( pacer ) ?? 1000;
	let rendered = 0;
	for ( let i = 1; i <= frames; i ++ ) if ( pacer.frame( start + i * period + ( random() * 2 - 1 ) * jitter ) ) rendered ++;
	clocks.set( pacer, start + frames * period );
	return rendered / frames;

}

// a share of frames within 0.02; a rate within 1 % (the refresh's estimate wanders by a fraction of one)
const near = ( a, b, what ) => assert.ok( Math.abs( a - b ) < 0.02, `${ what }: ${ a.toFixed( 3 ) }, expected ${ b.toFixed( 3 ) }` );
const nearRate = ( a, b, what ) => assert.ok( Math.abs( a / b - 1 ) < 0.01, `${ what }: ${ a.toFixed( 2 ) }, expected ${ b.toFixed( 2 ) }` );

// 'auto': the tier's rate, the nearest divisor never more than a quarter above it
for ( const [ hz, divisor ] of [ [ 60, 1 ], [ 120, 2 ], [ 144, 2 ] ] ) {

	const pacer = new FramePacer( 60 );
	near( run( pacer, hz ), 1 / divisor, `auto 60 at ${ hz } Hz renders every ${ divisor } refreshes` );
	assert.equal( pacer.mode, 'auto', `auto at ${ hz } Hz stays auto` );

}

// the menu's choices: every divisor whose rate is 30 fps or above (timestamps as steady as a
// browser's on a still page, a tenth of a millisecond either way: the estimate reads the refresh to
// a whole Hz)
for ( const [ hz, rates ] of [ [ 60, [ 60, 30 ] ], [ 120, [ 120, 60, 40, 30 ] ], [ 144, [ 144, 72, 48, 36 ] ], [ 165, [ 165, 82.5, 55, 41.25, 33 ] ] ] ) {

	const pacer = new FramePacer( 60 );
	run( pacer, hz, 600, 0.1 );
	const choices = pacer.choices();
	assert.deepEqual( choices.map( ( c ) => c.fps ), rates, `the choices at ${ hz } Hz are ${ rates.join( ', ' ) }` );
	assert.deepEqual( choices.map( ( c ) => c.divisor ), rates.map( ( _, i ) => i + 1 ), `the choices at ${ hz } Hz are the divisors from 1` );

}

// a fixed divisor holds as chosen, set before the refresh is measured or after; on a display too
// slow for it, the largest divisor at 30 fps or above
for ( const hz of [ 60, 120, 144 ] ) for ( const divisor of [ 1, 2, 3, 4 ] ) for ( const early of [ true, false ] ) {

	const pacer = new FramePacer( 60 );
	if ( early ) pacer.setDivisor( divisor );
	run( pacer, hz, 120 );
	if ( ! early ) pacer.setDivisor( divisor );
	const held = Math.min( divisor, Math.floor( hz / 29.5 ) );
	near( run( pacer, hz ), 1 / held, `divisor ${ divisor } at ${ hz } Hz (set ${ early ? 'before' : 'after' } the refresh is measured) renders every ${ held } refreshes` );
	assert.equal( pacer.mode, 'fixed', `divisor ${ divisor } is a fixed mode` );
	nearRate( pacer.rate, hz / held, `divisor ${ divisor } at ${ hz } Hz reads its rate` );

}
assert.throws( () => new FramePacer( 60 ).setDivisor( 0 ), RangeError, 'a divisor of 0 is refused' );

// a fixed rate right on a divisor's rate holds that divisor however the estimate wanders (several
// seeds of jitter, set before and after the refresh is measured), and back to auto returns the tier's
for ( const [ hz, rate, divisor ] of [ [ 120, 40, 3 ], [ 120, 60, 2 ], [ 120, 30, 4 ], [ 144, 72, 2 ], [ 144, 48, 3 ], [ 60, 30, 2 ] ] ) for ( let trial = 0; trial < 8; trial ++ ) {

	const pacer = new FramePacer( 0 );
	if ( trial % 2 === 0 ) pacer.setRate( rate );
	run( pacer, hz, 120, 0.6 );
	if ( trial % 2 === 1 ) pacer.setRate( rate );
	near( run( pacer, hz, 600, 0.6 ), 1 / divisor, `a fixed ${ rate } at ${ hz } Hz (trial ${ trial }) renders every ${ divisor } refreshes` );

}
{

	const pacer = new FramePacer( 60, { rate: 40 } );
	run( pacer, 120 );
	pacer.setRate( 'auto' );
	near( run( pacer, 120 ), 1 / 2, 'back to auto at 120 Hz renders every 2 refreshes' );

}

// 'auto' never changes its divisor on its own: frames shown late (every third rendered frame a
// refresh behind, as on a machine that cannot hold the tier's rate) keep 60 at 120 Hz, not 40
{

	const pacer = new FramePacer( 60 );
	run( pacer, 120 );
	const generation = pacer.generation, period = 1000 / 120;
	let time = clocks.get( pacer ), late = 0;
	for ( let i = 0; i < 6000; i ++ ) {

		time += period;
		// a late frame's callback arrives a refresh later than its vblank
		if ( pacer.frame( time + ( random() * 2 - 1 ) * 0.4 ) && ++ late % 3 === 0 ) time += period;

	}
	assert.equal( pacer.divisor, 2, 'auto at 120 Hz with late frames holds every 2 refreshes' );
	assert.equal( pacer.generation, generation, 'auto with late frames changes no pace' );

}

console.log( `The frame pacer's divisors on simulated 60, 120, 144 and 165 Hz displays: auto (late frames included), the menu's choices, fixed divisors and rates passed (${ assertions() } assertions).` );
