// tools/render/profile-frame.mjs's guards over a run: its progress, scenes lost to a hang, a closed
// browser or a setup that threw, and pages paused or pinned during it (docs/reference/profile-frame.md,
// Hangs, lost scenes and unfinished runs).

import { appendFile } from 'node:fs/promises';
import { AsyncLocalStorage } from 'node:async_hooks';
import { HANG_SECONDS } from './options.mjs';
import { state } from './state.mjs';
import { sleep } from './machine.mjs';
import { pageNames } from './runs.mjs';


// ------------------------------------------------------------------ hangs and finished scenes

// The last sign of progress (a log line, a scene begun) and the scene under way, with the step it was
// at (runPair's loads, warm-ups and slices): a scene that shows none for HANG_SECONDS is hung (guarded).
export let progressAt = Date.now(), currentScene = null, currentStep = null;
// The attempt a runner call belongs to (see guarded). An attempt given up at a hang is not cancelled:
// its runner goes on until its next call into the closed browser fails. Until then it counts as no
// progress, begins no scene and takes no lock (it would lease the lock beside the attempt that
// replaced it: holdScene), and it stops at the first of these it reaches.
const attempts = new AsyncLocalStorage();
export class Abandoned extends Error {}
export const abandoned = () => attempts.getStore()?.abandoned === true;
export const progress = () => { if ( ! abandoned() ) progressAt = Date.now(); };
export const step = ( what ) => { if ( ! abandoned() ) currentStep = what; };
export function beginScene( scene ) {

	if ( abandoned() ) throw new Abandoned( `an abandoned attempt began ${ scene }` );
	currentScene = scene;
	currentStep = null;
	progress();

}
// the scenes lost ({ scene, run, seconds, step, pages } for a hang, { scene, run, closed, step } for a
// browser that closed under it, { scene, run, failed, step } for a setup or placement that threw),
// and whether a second loss stopped the run (state.stopRun)
export const hung = [];
export const newRun = () => ( { scenes: {}, loads: [] } );
export const sceneDone = ( record ) => appendFile( state.scenesFile, JSON.stringify( { finished: new Date().toISOString(), ...record } ) + '\n' );

// ------------------------------------------------------------------ the page's state during a run

// Whether the page's clock is paused and its scale pinned, read at each page load as that page's
// baseline (`?dpr` pins legitimately) and again after each slice or measured window. Paused, a page
// renders at its nominal scale and stops steering it, and a scene switch leaves the pause alone, so
// a key that reached the page (a Space toggles the pause) spoiled every scene after it. A change
// stops the run as a second hang does, with the finished scenes written, and exits 1.
export const baselines = new WeakMap();
export const pageState = ( page ) => page.evaluate( () => {

	const d = window.__THREE_GAME_DIAGNOSTICS__;
	return { clockPaused: d?.clockPaused ?? null, scalePinned: d?.scalePinned ?? null };

} );
// the change that stopped the run ({ page, scene, slice, baseline, now, message })
export let spoiled = null;
class Spoiled extends Error {}
// a scene whose setup or placement threw in the page (prepare): lost alone, as a hang is (guarded)
export class SceneFailed extends Error {}
export async function checkState( page, scene, slice ) {

	const was = baselines.get( page );
	const now = await pageState( page );
	if ( ! was || ( now.clockPaused === was.clockPaused && now.scalePinned === was.scalePinned ) ) return;
	const name = pageNames.has( page ) ? `page ${ pageNames.get( page ) }` : 'the page';
	const message = `${ name }, scene ${ scene }${ slice !== undefined ? `, slice ${ slice }` : '' }: ` +
		`paused / pinned during the run: a key or click reached the page? (clockPaused ${ was.clockPaused } -> ${ now.clockPaused }, scalePinned ${ was.scalePinned } -> ${ now.scalePinned })`;
	spoiled = { page: name, scene, slice: slice ?? null, baseline: was, now, message };
	throw new Spoiled( message );

}

// Runs `attempt( left )`, a runner over the scenes in `left` that fills its results as each scene
// finishes (`finished( scene )` tells), and survives a hang: a scene that shows no progress for
// HANG_SECONDS is recorded as hung, the browser is closed and opened again, and the runner goes on
// with the scenes not finished yet (loading its pages again). A browser or page that closes or
// crashes under the attempt (a headed window closed, Chrome gone) loses its scene the same way, as
// does a scene whose setup or placement throws (prepare's SceneFailed: the page's loop and clock
// were left stopped, so the browser is reopened as after a hang):
// after a hang's reopen, the reopened browser's page closed during the next scene and the error
// ended the run. A second loss in one run stops the run: what follows runs nothing, and the finished
// scenes are written as usual. (Two runs of `--display --compare` hung on one scene, and the
// watchdog that then killed the process lost every scene; what makes a scene hang is not known, so
// a hang records the step it was at and what each page still does: probePages.)
export async function guarded( names, finished, attempt, label = '' ) {

	let left = names.filter( ( scene ) => ! finished( scene ) );
	while ( left.length && ! state.stopRun ) {

		progress();
		currentScene = null;
		currentStep = null;
		const token = { abandoned: false };
		const done = attempts.run( token, () => attempt( left ) ).then( () => 'done', ( error ) => {

			if ( error instanceof Spoiled ) return 'spoiled';
			if ( error instanceof SceneFailed ) return { failed: error.message };
			if ( browserGone( error ) ) return { closed: error.message.split( '\n' )[ 0 ] };
			throw error;

		} );
		let timer;
		const hang = new Promise( ( resolve ) => {

			timer = setInterval( () => { if ( Date.now() - progressAt > HANG_SECONDS * 1000 ) resolve( 'hang' ); }, 1000 );

		} );
		const outcome = await Promise.race( [ done, hang ] ).finally( () => clearInterval( timer ) );
		if ( outcome === 'done' ) return;
		if ( outcome === 'spoiled' ) {

			state.stopRun = true;
			console.error( `[profile] STOPPED: ${ spoiled.message }. The run stops, with the finished scenes written.` );
			return;

		}
		// the runner left behind fails at its next call into the closed browser, and does nothing
		// before that (see attempts)
		token.abandoned = true;
		done.catch( () => {} );
		const scene = currentScene ?? left[ 0 ];
		const at = currentStep ? ` at ${ currentStep }` : '';
		if ( outcome === 'hang' ) {

			const pages = await probePages();
			hung.push( { scene, run: label || null, seconds: HANG_SECONDS, step: currentStep, pages } );
			console.error( `[profile] HUNG: ${ scene }${ label ? ` (${ label })` : '' } showed no progress for ${ HANG_SECONDS } s${ at }; recorded as hung. ${ pagesText( pages ) }` );

		} else if ( outcome.failed ) {

			hung.push( { scene, run: label || null, failed: outcome.failed, step: currentStep } );
			console.error( `[profile] LOST: ${ scene }${ label ? ` (${ label })` : '' }${ at }: ${ outcome.failed }; recorded as lost.` );

		} else {

			hung.push( { scene, run: label || null, closed: outcome.closed, step: currentStep } );
			console.error( `[profile] LOST: ${ scene }${ label ? ` (${ label })` : '' }${ at }: its browser closed under it (${ outcome.closed }); recorded as lost.` );

		}
		state.stopRun = hung.length >= 2;
		console.error( `[profile] ${ state.stopRun ? 'A second lost scene: the run stops, with the finished scenes written.' : 'The browser is closed and opened again for the scenes left.' }` );
		await state.reopen();
		left = left.filter( ( s ) => s !== scene && ! finished( s ) );

	}

}

// Playwright's errors for a browser, context or page that closed or crashed
export const browserGone = ( error ) => /Target page, context or browser has been closed|Target crashed|Browser has been closed|has been disconnected/.test( String( error?.message ) );

// What each open page does at a hang, for the report: whether its main thread answers (within 3 s),
// its visibility and focus, and over one second its animation frames and the scene's frames (none
// while the page stands stopped, its window is hidden, or its renderer or GPU is stuck).
async function probePages() {

	return Promise.all( state.openPages().map( async ( p ) => {

		const name = pageNames.get( p ) ?? null;
		const answer = p.evaluate( () => new Promise( ( resolve ) => {

			// (three's frame count: the diagnostics object is replaced every 30 frames)
			const count = () => window.__PONLAI__?.renderer?.info.frame ?? null;
			const frame = count();
			let animationFrames = 0;
			const tick = () => { animationFrames ++; requestAnimationFrame( tick ); };
			requestAnimationFrame( tick );
			setTimeout( () => resolve( { visibility: document.visibilityState, focus: document.hasFocus(), running: window.__profileTools?.loop.running ?? null,
				animationFrames, frames: frame === null ? null : count() - frame } ), 1000 );

		} ) ).catch( ( error ) => ( { error: error.message.split( '\n' )[ 0 ] } ) );
		const state = await Promise.race( [ answer, sleep( 3000 ).then( () => ( { answered: false } ) ) ] );
		return { page: name, url: p.url(), ...state };

	} ) );

}
export const pagesText = ( pages ) => pages.map( ( p ) => `Page ${ p.page ?? p.url }: ${ p.answered === false ? 'no answer in 3 s' : p.error ? p.error :
	`${ p.visibility }${ p.focus ? ', focused' : '' }, loop ${ p.running ? 'running' : 'stopped' }, ${ p.animationFrames } animation frames and ${ p.frames ?? '?' } scene frames in 1 s` }.` ).join( ' ' );
