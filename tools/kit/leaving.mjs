// How a tool's process ends when it is told to: what must be put down first is put down, then it goes.
//
// A signal used to end the process at once, and the browser it had open was killed in the middle of
// its work on the graphics card. The driver can then hang for good: the browser's process never
// ends, the screen's own work waits behind it, and the whole machine restarts. So whoever holds
// something that takes time to put down names it here (`beforeLeaving`), and one handler for all
// signals waits for it, at most LEAVING. `job.mjs stop` waits longer than that before it kills.
//
// The list lives on globalThis, since one process may load two copies of this file: the lock's
// implementation comes from the main checkout when that one is newer (tools/kit/gpu-lock.mjs).
//
// A module; it prints nothing.

/** The longest that a process takes to end once it is told to (ms). */
export const LEAVING = 40000;

const state = globalThis[ Symbol.for( 'kit.leaving' ) ] ??= { works: new Set(), installed: false, going: null };

/** Puts down what was named, then ends the process with `code`. A second call changes nothing. */
export function leave( code ) {

	state.going ??= ( async () => {

		let timer;
		const works = [ ...state.works ].map( async ( work ) => work() );
		if ( works.length ) await Promise.race( [ Promise.allSettled( works ), new Promise( ( resolve ) => { timer = setTimeout( resolve, LEAVING ); } ) ] );
		clearTimeout( timer );
		process.exit( code );

	} )();
	return state.going;

}

/** Ends the process by `leave` on SIGINT, SIGTERM and SIGHUP; what is synchronous goes in an `exit` handler as ever.
 * A signal that comes again is the same one, passed on by a wrapper as well as sent to the process. */
export function leaveOnSignals() {

	if ( state.installed ) return;
	state.installed = true;
	for ( const [ signal, code ] of [ [ 'SIGINT', 130 ], [ 'SIGTERM', 143 ], [ 'SIGHUP', 129 ] ] ) process.on( signal, () => { void leave( code ); } );

}

/** Has `work` (it may be async) done before the process leaves; returns what takes it off the list. */
export function beforeLeaving( work ) {

	leaveOnSignals();
	state.works.add( work );
	return () => { state.works.delete( work ); };

}
