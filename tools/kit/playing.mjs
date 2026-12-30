// Whether the user is playing a game on this machine, so that the tools leave it the GPU.
//
// While they play, captures and checks go on, gently: the pages leave room between their frames
// (tools/kit/gentle-pages.mjs), one renders at a time, no window opens, and what times a frame does
// not run (docs/reference/gpu-lock.md, While the user plays).
//
// Usage:
//   node tools/kit/playing.mjs [status]
//   node tools/kit/playing.mjs on [hours]
//   node tools/kit/playing.mjs off
//   node tools/kit/playing.mjs auto
//
// Options:
//   status       says whether the user is playing, and how that is known (the default command)
//   on [hours]   playing for that many hours (default 8), then automatic again: for a game that is
//                not seen by itself, such as the project's own in the user's browser
//   off          not playing, although the system says so; automatic again once that game has ended
//   auto         playing while a game of a Steam library runs, or macOS's Game Mode is on, which
//                turns itself on for a full-screen game
//
// A Steam game is a process whose program lies under `steamapps/common`: that sees a game in a
// window too, and a Windows one under Wine, for which Game Mode never turns on. Game Mode is asked
// of `gamepolicyctl`, which comes with Xcode. Elsewhere than on macOS nothing counts, `on` neither.
// A game left for less than GAP (another window, a loading screen) is still being played. The switch
// is a file under the user's home (the configuration's `machine.home`); <prefix>PLAYING_FILE
// (`machine.envPrefix`) moves it, so that a test plays for its own processes alone.
//
// Output: one line on stdout.
//
// GPU lock and browser: neither. Cost: under a second.
//
// Exit codes: 0 done; 1 an unknown command, or hours that are not a positive number.
// A tool that the game keeps from running exits with 4 (EXIT_PLAYING).
import './help.mjs';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import PROJECT from '../project.mjs';
import { leave } from './leaving.mjs';

/** The exit code of a tool that does not run while the user plays. */
export const EXIT_PLAYING = 4;
const FILE = process.env[ `${ PROJECT.machine.envPrefix }PLAYING_FILE` ] || path.join( os.homedir(), PROJECT.machine.home, 'playing' );
// touched whenever Game Mode is seen on: the gap is counted from it, by every process alike
const SEEN = `${ FILE }.seen`;
const GAP = 30000;
// how long an answer holds: the lock and every page ask again and again
const FRESH = 2000;
// how much longer a wait lasts for a page that leaves room between its frames
const PATIENCE = 6;

/** The running Steam game's name, or null. */
function steamGame() {

	try { return /steamapps[\\/]+common[\\/]+([^\\/\n]+)/i.exec( execFileSync( 'ps', [ '-axo', 'comm=' ], { encoding: 'utf8', timeout: 2000 } ) )?.[ 1 ] ?? null; } catch { return null; }

}

let missing = false;
function gameMode() {

	try {

		if ( ! missing && /Game mode is on\b/i.test( execFileSync( 'xcrun', [ 'gamepolicyctl', 'game-mode', 'status' ], { encoding: 'utf8', timeout: 2000, stdio: [ 'ignore', 'pipe', 'ignore' ] } ).replace( /\x1b\[[\d;]*m/g, '' ) ) ) { // eslint-disable-line no-control-regex -- the answer's colour codes

			mkdirSync( path.dirname( SEEN ), { recursive: true } );
			writeFileSync( SEEN, '' );
			return true;

		}

	} catch ( error ) { missing = error.status > 0; } // (no such tool: not asked again)
	try { return Date.now() - statSync( SEEN ).mtimeMs < GAP; } catch { return false; }

}

function read() {

	if ( process.platform !== 'darwin' ) return { playing: false, why: 'only macOS is asked' };
	let set = null;
	try { set = JSON.parse( readFileSync( FILE, 'utf8' ) ); } catch { /* automatic */ }
	if ( set?.mode === 'on' && set.until > Date.now() ) return { playing: true, why: `set by hand until ${ new Date( set.until ).toLocaleString() }` };
	const steam = steamGame(), game = steam !== null || gameMode();
	if ( set?.mode === 'off' && game ) return { playing: false, why: 'set by hand until this game ends' };
	if ( set?.mode === 'off' ) rmSync( FILE, { force: true } );
	return { playing: game, why: steam !== null ? `automatic: ${ steam } is running` : `automatic: no Steam game runs, Game Mode is ${ game ? 'on, or was a moment ago' : missing ? 'unknown' : 'off' }` };

}

let last = null, at = - Infinity;
/** Whether the user is playing a game now (an answer up to FRESH ms old). */
export function playing() {

	if ( performance.now() - at < FRESH ) return last;
	last = read().playing;
	at = performance.now();
	return last;

}

const say = ( what ) => console.error( `[playing] the user is playing: ${ what } does not run now (exit ${ EXIT_PLAYING }). Go on with other work and report it as pending.` );

/** Ends this process at once: what it would do cannot be done beside a game. */
export function stopForPlay( what ) {

	say( what );
	process.exit( EXIT_PLAYING );

}

/** Stops this process once the user plays, its browser closed first; returns what ends the watch. */
export function watchForPlay( what ) {

	const timer = setInterval( () => {

		if ( ! playing() ) return;
		clearInterval( timer );
		say( what );
		void leave( EXIT_PLAYING );

	}, 5000 );
	timer.unref();
	return () => clearInterval( timer );

}

/** The limit of a wait for frames, longer while the pages leave room between theirs. */
export const patient = ( ms ) => playing() ? ms * PATIENCE : ms;

if ( process.argv[ 1 ] && path.resolve( process.argv[ 1 ] ) === fileURLToPath( import.meta.url ) ) {

	const [ command = 'status', value = 8 ] = process.argv.slice( 2 );
	if ( ! [ 'status', 'on', 'off', 'auto' ].includes( command ) ) throw new Error( `unknown command ${ command }: status, on [hours], off or auto` );
	if ( command === 'on' && ! ( Number( value ) > 0 ) ) throw new Error( 'on takes a positive number of hours' );
	if ( command === 'auto' ) rmSync( FILE, { force: true } );
	else if ( command !== 'status' ) {

		mkdirSync( path.dirname( FILE ), { recursive: true } );
		writeFileSync( FILE, JSON.stringify( { mode: command, ...( command === 'on' ? { until: Date.now() + Number( value ) * 3600e3 } : {} ) } ) + '\n' );

	}
	const now = read();
	console.log( `${ now.playing ? 'playing' : 'not playing' } (${ now.why })` );

}
