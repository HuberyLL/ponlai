// tools/render/profile-frame.mjs's view of the machine: the idle checks, the machine's load over the
// run, and the GPU lock held one scene at a time (docs/reference/profile-frame.md, The GPU lock and
// the machine's load).

import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { leaseGpuLock, waitForIdleGpu } from '../../kit/gpu-lock.mjs';
import { markSlices } from '../../kit/load-timeline.mjs';
import { CONTENDED_OK, DISPLAY, IDLE_THRESHOLD, IDLE_WAIT, WINDOW } from './options.mjs';
import { state } from './state.mjs';
import { r2 } from './stats.mjs';
import { Abandoned, abandoned, progress, step } from './guard.mjs';
import { fmt } from './report.mjs';

// ------------------------------------------------------------------ idle checks and the load timeline

export const sleep = ( ms ) => new Promise( ( resolve ) => setTimeout( resolve, ms ) );
export const idleText = ( idle ) => idle?.by === 'clients' ? `other GPU clients ${ idle.idle?.mean ?? '?' } % (this run's Chrome and WindowServer left out)` : `GPU utilisation ${ idle?.idle?.mean ?? '?' } %`;

// The run's own idle check (state.startIdle) stands for the first load's check.
export function loadIdle( log ) {

	const idle = state.startIdle;
	state.startIdle = null;
	return idle ?? idleCheck( { seconds: 2, wait: state.idleWaitLoad, log } );

}

// The idle checks judge the share of the GPU's time that other clients take, leaving out this run's
// Chrome (the browser's pid and its descendants, the GPU process among them, once it is open) and
// WindowServer. In full-screen display mode the check runs with the kiosk window up, since full
// screen hides the other windows and takes their load away; with `--window WxH` they stay on screen
// and their load counts.
export const FULL_SCREEN = DISPLAY && ! WINDOW;
export function idleCheck( { seconds = 2, wait, log = console.error } ) {

	const own = () => state.runChromePid ? processTree( state.runChromePid ) : new Set();
	return waitForIdleGpu( { threshold: IDLE_THRESHOLD, seconds, wait, log, own } );

}
function processTree( root ) {

	const children = new Map();
	for ( const line of execFileSync( 'ps', [ '-A', '-o', 'pid=,ppid=' ], { encoding: 'utf8', timeout: 5000 } ).split( '\n' ) ) {

		const [ pid, ppid ] = line.trim().split( /\s+/ ).map( Number );
		if ( ! pid ) continue;
		if ( ! children.has( ppid ) ) children.set( ppid, [] );
		children.get( ppid ).push( pid );

	}
	const tree = new Set( [ root ] );
	for ( const pid of tree ) for ( const child of children.get( pid ) ?? [] ) tree.add( child );
	return tree;

}

// Gives each measured slice the mean load outside the run over its window, from the machine's load
// timeline, and marks a scene contended when more than a quarter of its slices are
// (docs/reference/profile-frame.md, Load timeline).
export const loadRows = [];
export async function annotateLoads( runs, label = '' ) {

	if ( ! state.timeline ) return;
	const ends = runs.flatMap( ( run ) => Object.values( run.scenes ) ).flatMap( ( r ) => loadWindows( r ) ).map( ( w ) => w.at?.[ 1 ] ).filter( Number.isFinite );
	if ( ! ends.length ) return;
	// the sample that covers the last window's end comes up to a second later
	await state.timeline.until( Math.max( ...ends ) );
	for ( const row of markLoads( runs, label, state.timeline.samples, IDLE_THRESHOLD ) ) {

		loadRows.push( row );
		if ( row.contended ) console.error( `[profile] ${ row.scene.padEnd( 20 ) }${ runs.length > 1 ? ` ${ row.run.slice( - 1 ) }` : '' } ${ row.contended } of ${ row.slices } slices contended (outside the run: GPU ${ row.gpu } %, CPU ${ row.cpu } %)${ row.flag ? ': the scene is marked contended' : '' }` );

	}

}
const loadWindows = ( r ) => r.slices ?? ( r.window ? [ r.window ] : [] );
// Also run by --report on an unfinished run's load.jsonl: scenes.jsonl holds each scene as it
// finished, before this.
export function markLoads( runs, label, samples, threshold ) {

	const rows = [];
	runs.forEach( ( run, i ) => {

		for ( const [ scene, r ] of Object.entries( run.scenes ) ) {

			if ( r.load ) continue;
			const marked = markSlices( samples, loadWindows( r ), { threshold } );
			if ( ! marked.slices ) continue;
			r.load = { cpu: marked.cpu, gpu: marked.gpu, slices: marked.slices, contended: marked.contended };
			if ( marked.flag && ! r.contended ) {

				r.contended = true;
				r.contendedBy = 'load timeline';

			}
			rows.push( { scene, run: [ label, runs.length > 1 ? 'AB'[ i ] : '' ].filter( Boolean ).join( ' ' ), ...r.load, flag: marked.flag } );

		}

	} );
	return rows;

}
export function loadMarkdown( meta ) {

	const l = meta.load;
	if ( ! l?.rows?.length ) return l?.skipped ? `\nLoad timeline: ${ l.skipped }.\n` : '';
	return [ '', '## Machine load outside the run', '',
		`Mean load outside this run's Chrome and WindowServer over each scene's measured slices (${ path.basename( l.file ) }: CPU per process group, 100 % = one core; GPU % of its time). A slice is contended when its GPU figure exceeds ${ l.threshold } %; a scene with more than a quarter of its slices contended is marked contended.`, '',
		'| scene | run | contended slices | GPU % | CPU % |', '| --- | --- | --- | --- | --- |',
		...l.rows.map( ( r ) => `| ${ r.scene }${ r.flag ? ' (contended)' : '' } | ${ r.run || '–' } | ${ r.contended } / ${ r.slices } | ${ fmt( r.gpu ) } | ${ fmt( r.cpu ) } |` ), '' ].join( '\n' );

}

// ------------------------------------------------------------------ the exclusive lock per scene

// The run holds the exclusive lock one scene at a time, so that captures queued meanwhile run
// between its scenes (docs/reference/profile-frame.md, The GPU lock and the machine's load). A
// runner calls holdScene before a scene's warm-up (and at its start, before its page loads, which
// the first scene's hold covers) with every page's loop stopped and drained. Released, the lease is
// asked for again at once under the first request's ticket number (keepPlace): under a new ticket
// the run would give its place up to every run queued after it. Only a hold taken again checks the
// GPU for idle (one kept throughout saw nothing else run).
// `holds` is each hold taken again: { scene, at (s from the first grant), waitSeconds, idle };
// `releasedMs` the lock's time away from this run in all; `lockStop` the scene whose idle check
// stopped the run.
export const holds = [];
export let releasedMs = 0, lockStop = null;
// False when the run stops, else the idle check taken (null if the hold was kept).
export async function holdScene( scene, log, forLoad = false ) {

	try {

		return await takeScene( scene, log, forLoad );

	} finally {

		step( null );

	}

}
async function takeScene( scene, log, forLoad ) {

	// an attempt replaced after a hang must not take the lock, which is the run's
	if ( abandoned() ) throw new Abandoned( `an abandoned attempt asked for the lock before ${ scene }` );
	step( 'the GPU lock between scenes' );
	if ( state.freshHold ) {

		state.freshHold = false;
		return null;

	}
	// the wait may outlast a hang's timeout
	const alive = setInterval( progress, 5000 );
	const asked = Date.now();
	let lease;
	try {

		lease = await leaseGpuLock( state.lockLabel, { budget: 0, keepPlace: true } );

	} finally {

		clearInterval( alive );

	}
	progress();
	if ( lease.kept ) return null;
	const away = Date.now() - asked;
	releasedMs += away;
	// with --contended, once a check found the GPU busy the later ones do not wait it out again: it
	// would cost IDLE_WAIT per scene under the lock and change nothing
	step( 'the idle check after the lock came back' );
	const idle = await idleCheck( { seconds: 2, wait: state.idleWaitLoad === 0 ? 0 : IDLE_WAIT, log } );
	if ( idle.contended ) state.idleWaitLoad = 0;
	holds.push( { scene, at: r2( ( asked - state.holdStart ) / 1000 ), waitSeconds: r2( away / 1000 ), checkSeconds: r2( ( Date.now() - asked - away ) / 1000 ), idle: idle.idle?.mean ?? null, contended: idle.contended } );
	log( `${ scene }: the lock went to others' work for ${ ( away / 1000 ).toFixed( 1 ) } s; held again, ${ idleText( idle ) } with this run's pages stopped (checked in ${ ( ( Date.now() - asked - away ) / 1000 ).toFixed( 1 ) } s)${ idle.contended ? ', CONTENDED' : '' }` );
	if ( idle.contended && ! CONTENDED_OK ) {

		lockStop = { scene, idle };
		state.stopRun = true;
		return false;

	}
	if ( forLoad ) state.startIdle = idle;
	return idle;

}
// drained; the loop runs again once the lock is held
export const stopPages = async ( pages ) => { for ( const p of pages ) await p.evaluate( () => window.__profileTools?.loop.stop() ).catch( () => {} ); };
export async function nextScene( page, scene, log ) {

	step( 'the halt before the scene' );
	await page.evaluate( () => window.__profileTools.loop.stop() );
	const held = await holdScene( scene, log );
	step( 'the loop\'s start after the lock' );
	if ( held !== false ) await page.evaluate( () => window.__profileTools.loop.start() );
	step( null );
	return held;

}
