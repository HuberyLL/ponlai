// tools/render/profile-frame.mjs's view of the machine: the idle checks, the machine's load over the
// run, and the GPU lock held one scene at a time (docs/reference/profile-frame.md, The GPU lock and
// the machine's load).

import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { leaseGpuLock, waitForIdleGpu, gpuClients } from '../../kit/gpu-lock.mjs';
import { markSlices } from '../../kit/load-timeline.mjs';
import { CONTENDED_OK, DISPLAY, IDLE_THRESHOLD, IDLE_WAIT, WINDOW } from './options.mjs';
import { state } from './state.mjs';
import { r2 } from './stats.mjs';
import { Abandoned, abandoned, progress, step } from './guard.mjs';
import { fmt } from './report.mjs';

// ------------------------------------------------------------------ idle checks and the load timeline

export const sleep = ( ms ) => new Promise( ( resolve ) => setTimeout( resolve, ms ) );
// an idle check's figure, as the log and summary give it (see idleCheck)
export const idleText = ( idle ) => idle?.by === 'clients' ? `other GPU clients ${ idle.idle?.mean ?? '?' } % (this run's Chrome and WindowServer left out)` : `GPU idle ${ idle?.idle?.mean ?? '?' } %`;

// The run's own idle check (state.startIdle) stands for the first load's check.
export function loadIdle( log ) {

	const idle = state.startIdle;
	state.startIdle = null;
	return idle ?? idleCheck( { seconds: 2, wait: state.idleWaitLoad, log } );

}

// The idle checks (the opening one, a load's, a scene's hold taken again) in full-screen display
// mode judge the GPU's clients, not its utilisation. Measured during a full-screen run:
// before the kiosk window opened, WindowServer took 16-20 % of the GPU's time, another app's
// helper 8-16 % and another Chrome 5-11 %; with the window up, the profiled Chrome took 80-90 %,
// WindowServer 2-10 %, and the others fell below 0.5 %, coming back as soon as the run ended. Full
// screen removes the load the utilisation counted, so judged by it the opening check refused runs
// (exit 3) or forced --contended for nothing. So with the kiosk window up (the check runs after the
// browser opens, on its blank page or with the pages stopped), the check sums the GPU time of the
// clients other than this run's Chrome (the browser's pid and its descendants, the GPU process
// among them) and WindowServer, whose remaining share presents this run's window, as a player's
// display does: part of what --display measures, not contention. With `--window WxH` the other
// windows stay on screen and their load is real: the utilisation check stays, as headless.
export const FULL_SCREEN = DISPLAY && ! WINDOW;
export function idleCheck( { seconds = 2, wait, log = console.error } ) {

	if ( FULL_SCREEN && state.runChromePid ) return waitForIdleClients( { seconds, wait, log } );
	return waitForIdleGpu( { threshold: IDLE_THRESHOLD, seconds, wait, log } );

}
// the pids of a process and its descendants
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
// As waitForIdleGpu (gpu-lock.mjs), but by the GPU time of the clients other than the run's Chrome
// and WindowServer (gpuClients: each process's share of the GPU's time over `seconds`): their sum
// stands for the utilisation, against the same --idle-threshold. Same result, plus `by: 'clients'`
// and the clients left out (`excluded`).
async function waitForIdleClients( { seconds, wait, log } ) {

	const started = Date.now();
	const history = [];
	for ( ;; ) {

		const all = await gpuClients( seconds );
		if ( all === null ) return waitForIdleGpu( { threshold: IDLE_THRESHOLD, seconds, wait, log } );
		const own = processTree( state.runChromePid );
		const pidOf = ( c ) => Number( c.name.match( /\(pid (\d+)\)$/ )?.[ 1 ] );
		const mine = ( c ) => own.has( pidOf( c ) ) || /^WindowServer\b/.test( c.name );
		const clients = all.filter( ( c ) => ! mine( c ) ), excluded = all.filter( mine );
		const sum = r2( clients.reduce( ( a, c ) => a + c.percent, 0 ) );
		const sample = { mean: sum, max: sum, samples: 1 };
		history.push( sample );
		const result = { idle: sample, contended: false, waitedMs: Date.now() - started, samples: history, clients, excluded, by: 'clients' };
		if ( sum <= IDLE_THRESHOLD ) return result;
		const who = `: ${ clients.map( ( c ) => `${ c.name } ${ c.percent } %` ).join( ', ' ) }`;
		if ( result.waitedMs > wait * 1000 ) {

			log( `[profile] the GPU's other clients still take ${ sum } % after ${ Math.round( result.waitedMs / 1000 ) } s${ who }: contended` );
			return { ...result, contended: true };

		}
		if ( history.length === 1 ) log( `[profile] the GPU's other clients take ${ sum } %${ who } (this run's Chrome and WindowServer left out); waiting up to ${ wait } s` );

	}

}

// The machine's load over the run (load-timeline.mjs: CPU per process group, GPU time per client,
// about once a second into <out>/load.jsonl), from the exclusive lock's hold to the end of the run.
// Each measured slice (a compare's slice, a toggle's block, a profile scene's window) gets the mean
// load outside the run over its window (`load`: cpu, gpu); a slice is contended when its outside
// GPU mean exceeds --idle-threshold, as the idle checks judge, and a scene is contended (the flag
// the idle checks set, with its verdict rules) when more than a quarter of its slices are. The idle
// checks sample a few seconds before a load or a scene; this catches what starts during one. The
// timeline itself is state.timeline, started by main.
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
// each scene's load from the samples, its rows for the summary's table; a scene the load marks is
// contended (also run by --report on an unfinished run's load.jsonl: scenes.jsonl holds each scene
// as it finished, before this)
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
// the summary's table of the load outside the run per scene (see annotateLoads)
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
// between its scenes instead of waiting for the whole run (7 scenes of a display compare held it
// for 7-11 minutes). A runner calls holdScene before a scene's warm-up (and at its start, before its
// page loads, which the first scene's hold covers) with every page's loop stopped and drained; the
// pages and the browser stay open, drawing nothing, while the lock is away. The hold is a lease
// (gpu-lock's leaseGpuLock with no budget and keepPlace): it is kept from scene to scene while no
// request ranked before the run's first one waits, and otherwise released and asked for again at
// once under that request's ticket number: behind the requests of a higher level queued meanwhile
// (captures, normal, before a default low timing run) but in its first request's place within its
// level: a timing run of the same level queued meanwhile still goes after the whole run. (Asked for again
// under a new ticket, the first proof run gave its place up to a held-throughout run queued after
// it, and then waited behind four more.) Only a hold taken again checks the GPU for idle
// (one kept throughout saw nothing else run): a GPU still busy after `--idle-wait` stops the run
// with the finished scenes written and exit 3, unless `--contended`, which marks the scene contended.
// each hold taken again: { scene, at (s from the first grant), waitSeconds, idle }; the lock's time
// away from this run in all (ms), and the scene whose idle check stopped the run
export const holds = [];
export let releasedMs = 0, lockStop = null;
// (a hang names the step it was at: the lock's wait, its idle check; the step ends with the hold)
export async function holdScene( scene, log, forLoad = false ) {

	try {

		return await takeScene( scene, log, forLoad );

	} finally {

		step( null );

	}

}
async function takeScene( scene, log, forLoad ) {

	// the attempt replaced after a hang holds nothing of its own: the lock is the run's
	if ( abandoned() ) throw new Abandoned( `an abandoned attempt asked for the lock before ${ scene }` );
	step( 'the GPU lock between scenes' );
	if ( state.freshHold ) {

		state.freshHold = false;
		return null;

	}
	// the wait may outlast a hang's timeout: it is no hang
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
	// with --contended, once a check found the GPU busy the later ones do not wait it out again (as
	// the loads': it would cost IDLE_WAIT per scene under the lock and change nothing)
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
	// a load right after takes this check for its own (loadIdle)
	if ( forLoad ) state.startIdle = idle;
	return idle;

}
// stops a single page's loop (drained) and holds the lock for the next scene; the loop runs again
// once held. False when the run stops (see holdScene), else the idle check taken (or null if kept).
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
