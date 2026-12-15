// Checks on the game's page that the sky shows the rules' weather as the game's clock runs, and that a held weather holds.
//
// The game's rules run the weather (packages/game/sim/weather.ts) and the page's sky shows it:
// each frame the game hands the app's weather the front under way and its progress
// (packages/game/Game.ts `showWeather`, render/sky/Weather.ts `follow`). The rules' weather and
// the drawing of a led sky are checked in node (tools/game/verify-weather-rules.mjs,
// tools/render/verify-weather-state.mjs); this checks the hand-over on a running page. Run it after
// a change to how the game reaches the sky (Game.ts, the app's frame, Weather.ts `follow`).
//
// Usage:
//   node tools/game/verify-game-sky.mjs [url]
//
// Options:
//   url   the server (default http://127.0.0.1:5190/, the dev server); the page loads with
//         `debug`, so a production preview works too
//
// What it checks, each a failure when broken:
// - A new game's page, its clock running (the loop stepped at fixed quarter-second frames for some
//   seventeen game hours): at every sample the sky's target, its progress, the sky it left and its
//   wind are the rules' weather now, through two turns or more and samples within a front.
// - The same with `weather=clear` in the address: the sky holds clear, at rest and not led, while
//   the rules' weather turns beneath it.
// - No error on the page and no failed request.
//
// Output: a line per part with what it saw, then `verify-game-sky: all checks passed` with the
// count of assertions; a failed assertion's message on stderr.
//
// GPU lock and browser: takes the GPU lock shared (docs/reference/gpu-lock.md) and opens headless
// Chrome in a capture profile (tools/kit/capture-browser.mjs).
//
// Cost: two page loads on the low tier at 800x450, each about half a minute of stepped frames.
//
// Exit codes: 0 every check passes; 1 a check failed, the page logged an error or a request
// failed; 2 an unknown option.
import '../kit/help.mjs';
import { assert, assertions } from '../kit/assert-count.mjs';
import { acquireGpuLock, releaseGpuLock } from '../kit/gpu-lock.mjs';
import { launchCapture, waitForScene } from '../kit/capture-browser.mjs';
import { runInPage } from '../kit/page-eval.mjs';
import { reviewUrl } from '../kit/page-query.mjs';
import PROJECT from '../project.mjs';

let base = PROJECT.url;
for ( const a of process.argv.slice( 2 ) ) {

	if ( a.startsWith( '--' ) ) {

		console.error( `verify-game-sky: unknown option '${ a }'` );
		process.exit( 2 );

	}
	base = a.endsWith( '/' ) ? a : `${ a }/`;

}
const TIMEOUT = 240000;
// the page's part: the game's clock run, the loop stepped at fixed frames, and at each sample the
// rules' weather now beside the app's sky
const RUN = `( async () => {

	const P = window.__PONLAI__, g = P.game, w = P.weather;
	const samples = [];
	const sample = () => {

		const now = g.weatherNow();
		// (copied: the page's values share objects, which the hand-back would mark as cycles)
		samples.push( JSON.parse( JSON.stringify( { tick: g.sim.state.systems.clock.tick, rules: now, sky: { target: w.target, origin: w.origin, progress: w.progress, wind: w.windTarget, followed: w.followed, auto: w.auto } } ) ) );

	};
	g.setPaused( false );
	sample();
	for ( let i = 0; i < 40; i ++ ) {

		await P.loop.step( { frames: 100, dt: 0.25, clock: 'running' } );
		sample();

	}
	return samples;

} )()`;

const errors = [];
await acquireGpuLock( 'verify-game-sky', { shared: true } );
const capture = await launchCapture( { viewport: { width: 800, height: 450 }, url: base } );
const { page } = capture;
page.on( 'pageerror', ( e ) => errors.push( `pageerror: ${ e.message }` ) );
page.on( 'console', ( m ) => { if ( m.type() === 'error' ) errors.push( m.text() ); } );
page.on( 'response', ( r ) => { if ( r.status() >= 400 ) errors.push( `${ r.status() } ${ r.url() }` ); } );
page.on( 'requestfailed', ( r ) => errors.push( `${ r.failure()?.errorText } ${ r.url() }` ) );

// a new game's page with the query's extra options, its clock run; the samples
async function play( extra ) {

	await page.goto( reviewUrl( `${ base }?game&debug&new&dpr=1&quality=low${ extra }` ), { timeout: TIMEOUT } );
	await page.waitForFunction( () => window.__PONLAI__?.game?.sim, null, { timeout: TIMEOUT } );
	await waitForScene( page, { frames: 1, timeout: TIMEOUT } );
	return runInPage( page, RUN, { timeout: TIMEOUT } );

}

let failed = false;
try {

	// the sky follows the rules
	const followed = await play( '' );
	const skies = new Set(), turns = new Set();
	let within = 0;
	for ( const { tick, rules, sky } of followed ) {

		const at = `at tick ${ tick }`;
		assert.ok( sky.followed && ! sky.auto, `${ at }: the sky is led by the game` );
		assert.equal( sky.target, rules.to, `${ at }: the sky goes to the rules' ${ rules.to }` );
		assert.equal( sky.origin, rules.progress < 1 ? rules.from : rules.to, `${ at }: and left the rules' ${ rules.from }` );
		assert.equal( sky.progress, rules.progress, `${ at }: at the rules' progress` );
		assert.deepEqual( sky.wind, rules.toWind, `${ at }: with the rules' wind` );
		skies.add( rules.to );
		turns.add( `${ rules.from }>${ rules.to }@${ rules.toWind.level }` );
		if ( rules.progress > 0 && rules.progress < 1 ) within ++;

	}
	const ticks = followed[ followed.length - 1 ].tick;
	assert.ok( turns.size >= 3 && skies.size >= 2, `two turns or more (${ [ ...turns ].join( ', ' ) })` );
	assert.ok( within >= 3, `samples within a front (${ within })` );
	console.log( `followed: ${ followed.length } samples over ${ ticks } ticks, ${ turns.size - 1 } turns (${ within } samples within a front): the sky the rules' at each` );

	// a held weather holds
	const held = await play( '&weather=clear' );
	for ( const { tick, sky } of held ) {

		assert.ok( sky.target === 'clear' && sky.progress === 1 && ! sky.followed && ! sky.auto, `at tick ${ tick }: the held sky stays clear at rest (${ JSON.stringify( sky ) })` );

	}
	const beneath = new Set( held.map( ( s ) => s.rules.to + s.rules.from ) );
	assert.ok( beneath.size >= 2, 'the rules\' weather turns beneath it' );
	console.log( `held: weather=clear held over ${ held[ held.length - 1 ].tick } ticks while the rules' weather turned` );
	assert.deepEqual( errors, [], 'no error on the page, no failed request' );

} catch ( error ) {

	console.error( error.message );
	if ( errors.length ) console.error( errors.slice( 0, 5 ).join( '\n' ) );
	failed = true;

} finally {

	await capture.close().catch( () => {} );
	releaseGpuLock();

}
if ( failed ) process.exit( 1 );
console.log( `verify-game-sky: all checks passed (${ assertions() } assertions)` );
