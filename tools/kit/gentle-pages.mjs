// The browser every tool's page comes from: Playwright's `chromium`, whose pages leave a game room.
//
// While the user plays (tools/kit/playing.mjs), a page draws its next frame only once the GPU has
// done the last one and stood free of it for ROOM times as long. A page that draws without a break
// makes the game late several times a second, whatever its priority: the GPU does not cut a frame
// short. The room follows from the frame's cost, so that a large frame, or a heavy game, which
// makes ours take longer, gets more. Each page asks again every second, so one already open
// follows within moments of the game's start or end. A page's start leaves the same room between
// its pieces, and its loading screen does not draw faster than the screen shows. Only when a frame
// is drawn changes, never what it shows: a paused page's picture does not depend on it.
//
// A page is closed only once it stands still: it gives the GPU nothing more, and the GPU has done what
// it was given (`rest`). A browser that goes in the middle of its work can hang the graphics driver,
// which no kill cures and which takes the whole machine down. The same holds when the tool is told to
// stop: Playwright's own handlers, which close at once, are off, and tools/kit/leaving.mjs waits.
// A tool that ends by `process.exit` with its browser open still kills it: close it first.
//
// Elsewhere than on macOS this is Playwright's `chromium` itself.
import { chromium as playwright } from 'playwright';
import { beforeLeaving } from './leaving.mjs';
import { patient, playing, stopForPlay, watchForPlay } from './playing.mjs';

// the GPU free for so many times a frame's cost, and at most so long (ms)
const ROOM = 9, LONGEST = 1000;
// between two animation frames at least (ms): one that draws no scene (a loading screen) has no cost here
const PAUSE = 100;
// a page may draw faster than the screen (capture-browser.mjs): not beside a game
const UNCAPPED = [ '--disable-gpu-vsync', '--disable-frame-rate-limit' ];
const ASK = '__askPlaying';
// the longest a page is waited for before it is closed (ms): one that builds its shaders answers late
const REST = 30000;

/** The page's side: animation frames, and `window.__frameRoom()` for what draws without them, wait
 * for the room after the last work given to the GPU. `window.__rest()` ends the page's work on the GPU
 * for good and resolves once the GPU has done what it had. */
function leaveRoom( { ask, room, longest, pause } ) {

	if ( ! window.GPUQueue ) return;
	const native = window.requestAnimationFrame.bind( window ), cancel = window.cancelAnimationFrame.bind( window ), { submit, onSubmittedWorkDone } = GPUQueue.prototype;
	const sleep = ( ms ) => new Promise( ( resolve ) => setTimeout( resolve, ms ) );
	const waiting = new Map(), queues = new Set(), never = new Promise( () => {} );
	let resting = false, on = false, closed = null, asked = false, id = 0;
	const update = () => window[ ask ]().then( ( now ) => { on = now; }, () => {} );
	update();
	setInterval( update, 1000 );
	GPUQueue.prototype.submit = function ( ...args ) {

		if ( resting ) return;
		queues.add( this );
		if ( on && ! closed ) {

			const from = performance.now();
			// (a task later the frame has given the GPU all its work)
			closed = sleep( 0 ).then( () => onSubmittedWorkDone.call( this ) ).then( () => sleep( Math.min( longest, room * ( performance.now() - from ) ) ) )
				.catch( () => {} ).then( () => { closed = null; } );

		}
		return submit.apply( this, args );

	};
	// what goes on once the GPU has answered (a load's bakes and first builds) goes on in the same
	// room, one piece at a time: the first to submit closes it for the rest
	const roomAfter = ( proto, name ) => {

		const original = proto[ name ];
		const later = async ( answer ) => {

			const result = await answer;
			while ( closed ) await closed;
			return result;

		};
		proto[ name ] = function ( ...args ) {

			// (its work was not given to the GPU: an answer would be taken for a picture)
			if ( resting ) return never;
			const answer = original.apply( this, args );
			return on ? later( answer ) : answer;

		};

	};
	roomAfter( GPUQueue.prototype, 'onSubmittedWorkDone' );
	roomAfter( GPUBuffer.prototype, 'mapAsync' );
	roomAfter( GPUDevice.prototype, 'createRenderPipelineAsync' );
	roomAfter( GPUDevice.prototype, 'createComputePipelineAsync' );
	const next = () => {

		if ( resting ) return;
		asked = true;
		if ( closed ) closed.then( next );
		else native( frame );

	};
	// everything that waits runs in one frame, in its order, as without the room
	const frame = ( time ) => {

		if ( resting ) return;
		if ( closed ) return next();
		asked = false;
		for ( const [ key, callback ] of [ ...waiting ] ) {

			if ( ! waiting.delete( key ) ) continue;
			try { callback( time ); } catch ( error ) { reportError( error ); }

		}
		if ( on ) closed ??= sleep( pause ).then( () => { closed = null; } );

	};
	window.requestAnimationFrame = ( callback ) => {

		if ( resting ) return -- id;
		if ( ! on && ! asked ) return native( callback );
		waiting.set( -- id, callback );
		if ( ! asked ) next();
		return id;

	};
	window.cancelAnimationFrame = ( key ) => { if ( ! waiting.delete( key ) ) cancel( key ); };
	window.__frameRoom = () => closed;
	window.__rest = async () => {

		resting = true;
		await Promise.all( [ ...queues ].map( ( queue ) => onSubmittedWorkDone.call( queue ).catch( () => {} ) ) );

	};

}

// a wait that ran out while the user plays starts again, up to the limit of a page that leaves room
function waitLonger( page ) {

	const wait = page.waitForFunction.bind( page );
	page.waitForFunction = async ( body, arg, options ) => {

		for ( let tries = 1; ; tries ++ ) try { return await wait( body, arg, options ); } catch ( error ) {

			if ( error.name !== 'TimeoutError' || tries >= patient( 1 ) ) throw error;

		}

	};

}

/** Has every page of the contexts stand still (see the header), for at most REST. */
async function rest( contexts ) {

	const frames = contexts.flatMap( ( context ) => context.pages() ).flatMap( ( page ) => page.frames() );
	let timer;
	const late = new Promise( ( resolve ) => { timer = setTimeout( resolve, REST, true ); } );
	// (a page that is gone, or was never one of ours, has nothing to put down)
	const still = Promise.all( frames.map( ( frame ) => frame.evaluate( () => window.__rest?.() ).catch( () => {} ) ) ).then( () => false );
	if ( await Promise.race( [ still, late ] ) ) console.error( `[pages] the GPU was not done with a page after ${ REST / 1000 } s: it is closed all the same` );
	clearTimeout( timer );

}

/** Has `owner` (a browser, or a context that is one) closed only at rest, also when the process is told to stop. */
function closeAtRest( owner, contexts ) {

	const close = owner.close.bind( owner );
	let closing = null;
	owner.close = ( ...args ) => closing ??= rest( contexts() ).then( () => close( ...args ) ).finally( forget );
	const forget = beforeLeaving( () => owner.close() );
	return owner;

}

async function gentle( context ) {

	await context.exposeFunction( ASK, playing );
	await context.addInitScript( leaveRoom, { ask: ASK, room: ROOM, longest: LONGEST, pause: PAUSE } );
	context.pages().forEach( waitLonger );
	context.on( 'page', waitLonger );
	return context;

}

// (a window covers the game: none opens, and one that is open closes)
function beside( given = {} ) {

	const options = { ...given, handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false };
	if ( options.headless === false ) {

		if ( playing() ) stopForPlay( 'a headed browser' );
		watchForPlay( 'a headed browser' );

	}
	return playing() ? { ...options, args: options.args?.filter( ( a ) => ! UNCAPPED.includes( a ) ) } : options;

}

export const chromium = process.platform !== 'darwin' ? playwright : {
	executablePath: () => playwright.executablePath(),
	async launch( options ) {

		const browser = await playwright.launch( beside( options ) );
		const newContext = browser.newContext.bind( browser );
		// (newPage makes its context through this too)
		browser.newContext = async ( o ) => gentle( await newContext( o ) );
		return closeAtRest( browser, () => browser.contexts() );

	},
	async launchPersistentContext( profile, options ) {

		const context = await gentle( await playwright.launchPersistentContext( profile, beside( options ) ) );
		return closeAtRest( context, () => [ context ] );

	},
};
