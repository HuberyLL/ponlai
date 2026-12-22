// The GPU lock's implementation: the machine-wide queue every tool that renders the scene in a browser waits in.
//
// Tools import the entry, tools/kit/gpu-lock.mjs, which loads this file and runs its CLI; the
// commands and their options are in that entry's header, and the rules a caller meets (modes,
// slots, levels, the queue, ageing, the scheduling table) in docs/reference/gpu-lock.md. The lock's
// design (its files, the rules between copies of this file, the log and the estimate) is the
// comment below the imports.
//
// Usage:
//   node tools/kit/gpu-lock-impl.mjs <command> ...     (the same commands as tools/kit/gpu-lock.mjs, this copy only)
//   <prefix>GPU_LOCK_IMPL=local node tools/kit/gpu-lock.mjs <command> ...   (the entry, forced to this worktree's copy)
//   (`<prefix>`: the configuration's `machine.envPrefix`, which names every variable below)
//
// Options: those of tools/kit/gpu-lock.mjs.
//
// The module's use:
//   import { withGpuLock, acquireGpuLock } from './gpu-lock.mjs';
//   await withGpuLock( 'profile island', async () => { ... } );           // held while fn runs
//   await acquireGpuLock( 'capture overview' );                           // held until this process exits
//   await acquireGpuLock( 'probe', { shared: true } );                    // shared with other probes
//   await leaseGpuLock( 'capture v', { shared: true, budget: 20000 } );   // kept from the last piece of work, or yielded to a waiter
//   await leaseGpuLock( 'profile', { keepPlace: true } );                 // exclusive: yields to a waiter ranked before it, asks again in its old place
//   lockState();                                                          // holders and queue in turn, with levels (job.mjs)
//
// Output, cost and exit codes: as tools/kit/gpu-lock.mjs's. GPU lock and browser: it is the lock;
// it opens no browser.
import './help.mjs';
import { appPolicy } from './qos.mjs'; // first: every tool that takes the lock runs with the application policy
import { appendFileSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, unlinkSync, writeFileSync, statSync } from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import PROJECT from '../project.mjs';
import { gpuClients, sampleGpuUtilisation } from './gpu-usage.mjs';
import { playing, stopForPlay, watchForPlay } from './playing.mjs';

// The lock's design. The rules it keeps are in docs/reference/gpu-lock.md; here is how.
//
// The lock is a directory (mkdir is atomic) under the user's temporary folder holding owner.json
// (pid, label, start time, mode); a lock whose process is gone is stale and taken over. Shared
// holders list themselves in its `shared/` folder (one file per slot, with its index) and owner.json
// names one of them, handed on to another when it leaves, so a tool that knows only the exclusive
// protocol (an older copy of this file) still sees one live owner and waits. Requests wait in
// `ponlai-gpu.lock.queue/` (tickets numbered from `ponlai-gpu.lock.seq`; an exclusive one carries
// `mode: 'exclusive'`); the exclusive request first in turn also announces itself in
// `ponlai-gpu.lock.waiting/`, which holds back the shared requests of copies that do not rank
// exclusive tickets. The scheduling table is `ponlai-gpu.lock.priorities.json`. Taking a ticket,
// joining, leaving, taking the lock alone and changing the table are serialised by the
// `ponlai-gpu.lock.mutex` directory. A holder, ticket or waiter whose process is gone (killed) is
// dropped at the next look, so its slot frees itself and the queue moves on.
//
// Tickets, holders and the owner record the inputs of a level (`session`, `env`, `bump`), never the
// level: every requester works the level out when it ranks, from those inputs, the table file read
// then and the clock. So a table change or a request's ageing reranks tickets already queued without
// an event, and all requesters agree.
//
// Older copies of this file run on the same lock (worktrees branched before the entry), and levels
// hold only among copies that know them. The rules between copies, by kind of older copy:
// - Every older copy with tickets ranks them by class (`priority`): normal ones first in, first out,
//   then low ones until their `promoteAt` (<prefix>GPU_PRIORITY=low there). Main's copy before the
//   levels (shared first) also lets a shared ticket (`sharedFirst`) pass an exclusive one until that
//   one's cap (`capAt`, 30 min) and holds shared tickets back behind a capped one; a copy from
//   before shared first lets nothing pass an exclusive ticket ranked before it.
// - This copy ranks an older copy's ticket or holder at its mode's default, whatever its class
//   (source `older copy`). Neither the table nor a bump moves it: raised here only, an older
//   exclusive request would wait for nothing, while the older copy kept it waiting for this copy's
//   shared requests ranked after it, and this copy's leased holders would yield to it: a deadlock.
// - This copy's tickets tell older copies the class nearest their level (forOlderCopies).
// - Where the two orders still differ, neither waits for a request that waits for it, so the
//   cost is a delay: a raised request (high, urgent) of this copy ranks before an older copy's
//   earlier normal ticket here but after it there, and both start when they can (an exclusive one
//   still waits for the holders to drain); an older copy's exclusive request ranks low here, so it
//   waits while this copy's shared requests keep arriving, as this copy's own default exclusive
//   requests do (and the older copy's shared requests queued behind it wait with it), while this
//   copy's low requests and that exclusive request race for the lock.
// - One stall remains: an older copy's shared request at class low (<prefix>GPU_PRIORITY=low) ranks
//   normal here but after this copy's normal shared ones there, so with one slot free each may wait
//   for the other until another slot frees or its promoteAt (10 min) passes.
// - An older copy's exclusive request that takes no ticket (a copy from before the tickets) is known
//   only by a waiter file without a ticket number; it blocks every shared join while it waits, and an
//   exclusive request that asked after it lets it go first (one that asked before it races it for the
//   lock). A copy that predates the slots joins without a ticket, a slot or the limit, and is not
//   counted: its `run --shared` wrappers are members for a whole set, so counting them would starve
//   the queue.
//
// Bump LOCK_VERSION with every change to the lock's rules or files (a change other copies must
// follow), here and in tools/gpu-lock-impl.mjs, the stand-in that re-exports this file for the
// entries of checkouts from before the tools were grouped, which look there. Keep the exports and
// main()'s CLI additive: another worktree's entry may load this file and re-exports every name it
// knows.
//
// The history, so how long anyone waited is measured rather than guessed: every request, grant,
// release, timeout and abandoned request is one JSON line appended to `ponlai-gpu.lock.log.jsonl`
// next to the lock (its fields: the entry's header). A line is written whole by one append
// (O_APPEND), so concurrent writers never interleave. Past LOG_CAP the file is renamed to
// `.log.1.jsonl` (one older file is kept; two writers rotating at the same instant may drop that
// older file, which only shortens the history). A release says why a hold ended when its holder did
// not end it itself: `handed` (a child took the slot over: the child's grant carries `from`),
// `yielded` (yieldAncestorSlot) or `stale` (the holder was killed and whoever looked next reclaimed
// the slot; the one whose unlink succeeded writes the line, so it is written once); `lease` marks a
// leased hold given up for a waiter, and a leased hold's release counts the pieces of work it served
// (`uses`). Inherited holds (re-entry, a child under an exclusive holder) take nothing and log
// nothing.
//
// A waiting request's estimated start (estimateWaits) runs the queue forward under the grant rules
// RUNS times, each hold drawn from what holds of its kind took. Drawn rather than a run with medians
// and one with p90s: hold times are skewed, so a queue of medians ends early (a sum of many holds
// tends to their mean, not their median) and a queue of p90s far too late (every hold long at once),
// and both errors grow with the queue.
//
// Below a shared holder, the first descendant that asks for a shared slot takes its ancestor's slot
// over: with 2 slots, two wrapped sets would otherwise hold both while their captures wait.
// <prefix>GPU_LOCK_DIR moves the lock.

// The user's temporary folder. On macOS it is asked of the system rather than read from TMPDIR,
// which a sandboxed session may point elsewhere, and its runs would then not see each other's lock.
function tempRoot() {

	if ( process.platform === 'darwin' ) {

		try {

			const dir = execFileSync( 'getconf', [ 'DARWIN_USER_TEMP_DIR' ], { encoding: 'utf8', timeout: 2000 } ).trim();
			if ( dir ) return dir;

		} catch { /* fall back */ }

	}
	return os.tmpdir();

}

/** The entry reads this from the file's text and loads the highest on the machine. */
export const LOCK_VERSION = 7;

const ENV = PROJECT.machine.envPrefix;

// the configuration's name, the same in every copy of the project
export const LOCK_DIR = path.join( process.env[ `${ ENV }GPU_LOCK_DIR` ] || tempRoot(), PROJECT.machine.gpuLock );
const OWNER = path.join( LOCK_DIR, 'owner.json' );
const MEMBERS = path.join( LOCK_DIR, 'shared' );
const WAITING = `${ LOCK_DIR }.waiting`;
const QUEUE = `${ LOCK_DIR }.queue`;
const SEQ = `${ LOCK_DIR }.seq`;
const MUTEX = `${ LOCK_DIR }.mutex`;
const LOG = `${ LOCK_DIR }.log.jsonl`;
const LOG_OLD = `${ LOCK_DIR }.log.1.jsonl`;
/** { entries: [ { match, level, until?, note? } ] } */
export const TABLE = `${ LOCK_DIR }.priorities.json`;
const LOG_CAP = 4 << 20; // ~20k events, days of busy use
const POLL_MS = 500;
/** each requester reads its own environment */
export const SLOTS = Math.max( 1, Math.floor( Number( process.env[ `${ ENV }GPU_SLOTS` ] ) ) || 2 );
// While the user plays (playing.mjs) one page renders at a time, and what asks for the GPU alone, a
// timing run, does not run: it stops where it asks, waits or holds.
const slotLimit = () => playing() ? 1 : SLOTS;
/** highest first; 0-3 name them too */
export const LEVELS = [ 'urgent', 'high', 'normal', 'low' ];
/** Null when it is none. */
export function parseLevel( value ) {

	const text = String( value ?? '' ).trim().toLowerCase();
	if ( /^[0-3]$/.test( text ) ) return LEVELS[ Number( text ) ];
	return LEVELS.includes( text ) ? text : null;

}
// Null when unset or not a level.
const ENV_LEVEL = parseLevel( process.env[ `${ ENV }GPU_PRIORITY` ] );
export const defaultLevel = ( t ) => t.mode === 'exclusive' ? 'low' : 'normal';
// Replayed against a logged day, this left the agents' total wait unchanged and ended the timing
// runs' waits past it. A shorter threshold, or ageing per piece of a run rather than per run, cost
// the captures two to three times the wait under an overloaded queue. <prefix>GPU_LOCK_AGE_S
// overrides it for the lock's own tests only.
const AGE_AFTER_MS = 30 * 60e3;
export const AGE_MS = Number( process.env[ `${ ENV }GPU_LOCK_AGE_S` ] ) > 0 ? Number( process.env[ `${ ENV }GPU_LOCK_AGE_S` ] ) * 1000 : AGE_AFTER_MS;
/** Ms since the epoch, or Infinity: for an exclusive ticket or holder of a copy that records its
 * run's first request (`placeStart`). Only one at its default level then ages (levelOf). */
export const agesAt = ( t ) => t.mode === 'exclusive' && t.placeStart ? Date.parse( t.placeStart ) + AGE_MS : Infinity;

let depth = 0; // re-entrant within this process
let heldMode = null; // 'exclusive' | 'shared' while this process holds the lock itself
let installed = false;
let pending = null; // this process's request while it waits: { label, mode, ticket, at }
let holding = null; // this process's own hold while it lasts: { label, mode, ticket, at }
let leasing = 0; // the budget (ms) of the leaseGpuLock request under way, recorded on its hold for the estimate
let endWatch = null; // ends an exclusive hold's watch for the user's play
let bumped = null; // a level `prio bump` gave this process (on its ticket or its hold); kept for its later requests

// never throws
function logEvent( event ) {

	try {

		let size = 0;
		try { size = statSync( LOG ).size; } catch { /* the first event */ }
		if ( size > LOG_CAP ) {

			const aside = `${ LOG }.${ process.pid }.rot`;
			try { renameSync( LOG, aside ); renameSync( aside, LOG_OLD ); } catch { /* another writer rotated it */ }

		}
		appendFileSync( LOG, JSON.stringify( { t: new Date().toISOString(), ...event } ) + '\n' );

	} catch { /* the log is a record, never a reason to fail a run */ }

}
const since = ( iso ) => Math.max( 0, Date.now() - Date.parse( iso ) ) || 0;
// true for the one caller whose unlink removed the file (so a reclaim is logged once)
function unlinkOnce( file ) {

	try { unlinkSync( file ); return true; } catch { return false; }

}
const clock = ( date = new Date() ) => date.toTimeString().slice( 0, 8 );

function alive( pid ) {

	if ( ! ( pid > 0 ) ) return false;
	try {

		process.kill( pid, 0 );
		return true;

	} catch ( error ) {

		// EPERM: the process exists but belongs to someone else
		return error.code === 'EPERM';

	}

}

const readJson = ( file ) => {

	try { return JSON.parse( readFileSync( file, 'utf8' ) ); } catch { return null; }

};
// written whole or not at all, so a reader never sees half a file
function writeJson( file, value ) {

	const tmp = `${ file }.${ process.pid }.tmp`;
	writeFileSync( tmp, JSON.stringify( value ) );
	renameSync( tmp, file );

}

// ------------------------------------------------------------------ levels

/** none when it has no file */
export function readTable() {

	const table = readJson( TABLE );
	return Array.isArray( table?.entries ) ? table.entries : [];

}

// the main one or a worktree: the nearest directory up with a `.git`
function checkoutOf( dir ) {

	for ( let d = path.resolve( dir ), up; ; d = up ) {

		try { statSync( path.join( d, '.git' ) ); return d; } catch { /* not here */ }
		up = path.dirname( d );
		if ( up === d ) return null;

	}

}
// What the table's entries match. The names, not the whole path: the main checkout's path is a part
// of every worktree's below it.
const SESSION = ( () => {

	const script = process.argv[ 1 ] ? checkoutOf( path.dirname( path.resolve( process.argv[ 1 ] ) ) ) : null;
	return [ ...new Set( [ script, checkoutOf( process.cwd() ), process.cwd() ].filter( Boolean ).map( ( d ) => path.basename( d ) ) ) ];

} )();

// The entry with the longest `match` found in one of its session names (`session`; a copy from
// before them recorded only its working directory, `cwd`, matched whole) or in its label, among
// those not past their `until`; else null.
function tableEntry( t, table, now ) {

	const names = Array.isArray( t.session ) ? t.session.map( String ) : [ String( t.cwd ?? '' ) ];
	let best = null;
	for ( const e of table ) {

		if ( typeof e?.match !== 'string' || ! e.match || ! parseLevel( e.level ) ) continue;
		if ( e.until && ! ( now < Date.parse( e.until ) ) ) continue;
		if ( ! ( names.some( ( name ) => name.includes( e.match ) ) || String( t.label ?? '' ).includes( e.match ) ) ) continue;
		if ( ! best || e.match.length > best.match.length ) best = e;

	}
	return best;

}

/** The effective level of a ticket or holder from the inputs it records: { level, source, match? }.
 * One of an older copy (no `levels`) always takes its mode's default (the design comment says why). */
export function levelOf( t, table = readTable(), now = Date.now() ) {

	if ( ! t.levels ) return { level: defaultLevel( t ), source: 'older copy' };
	const bump = parseLevel( t.bump );
	if ( bump ) return { level: bump, source: 'bump' };
	const entry = tableEntry( t, table, now );
	if ( entry ) return { level: parseLevel( entry.level ), source: 'table', match: entry.match };
	const env = parseLevel( t.env );
	if ( env ) return { level: env, source: 'env' };
	if ( now >= agesAt( t ) ) return { level: 'normal', source: 'aged' };
	return { level: defaultLevel( t ), source: 'default' };

}
// the record with its effective level (`level`, `source`, `match`) beside its inputs
const withLevel = ( t, table, now ) => {

	const { level, source, match } = levelOf( t, table, now );
	return { ...t, level, source, match };

};

/** 0 (urgent) .. 3 (low) */
export const levelRank = ( t ) => LEVELS.indexOf( t.level ?? levelOf( t, [] ).level );

function requestInputs() {

	return { levels: true, cwd: process.cwd(), session: SESSION, ...( ENV_LEVEL ? { env: ENV_LEVEL } : {} ), ...( bumped ? { bump: bumped } : {} ) };

}

/** The lock's current owner, or null when it is free. A shared lock's owner carries
 * `mode: 'shared'` and `members` (every shared holder). */
export function lockOwner() {

	const owner = readJson( OWNER );
	if ( owner ) {

		if ( owner.mode === 'shared' ) owner.members = sharedMembers();
		return owner;

	}
	try {

		// the directory exists but owner.json is not written yet (or was lost)
		const stat = statSync( LOCK_DIR );
		return { pid: 0, label: '(unknown)', start: stat.mtime.toISOString(), unknown: true, ageMs: Date.now() - stat.mtimeMs };

	} catch {

		return null;

	}

}

function listJson( dir ) {

	try {

		return readdirSync( dir ).filter( ( f ) => f.endsWith( '.json' ) ).map( ( f ) => ( { file: path.join( dir, f ), ...readJson( path.join( dir, f ) ) } ) );

	} catch {

		return [];

	}

}

/** files of dead ones are removed */
function sharedMembers() {

	return listJson( MEMBERS ).filter( ( m ) => {

		if ( alive( m.pid ) ) return true;
		if ( unlinkOnce( m.file ) ) logEvent( { ev: 'release', reason: 'stale', pid: m.pid, label: m.label, mode: 'shared', class: levelOf( m ).level, ticket: m.seq, holdMs: since( m.start ) } );
		return false;

	} ).map( ( { file, ...m } ) => m );

}

/** announcing that they wait for the shared holders to drain; files of dead ones are removed */
function exclusiveWaiters() {

	return listJson( WAITING ).filter( ( w ) => {

		if ( w.pid !== process.pid && alive( w.pid ) ) return true;
		if ( w.pid !== process.pid ) rmSync( w.file, { force: true } );
		return false;

	} );

}
// They take no ticket, so they are known only by their waiter file, which carries no `seq` (this
// copy's waiter files name their ticket).
const untrackedWaiters = () => exclusiveWaiters().filter( ( w ) => w.seq === undefined );

/** first in first, each with its effective level from the table read now (tickets of dead processes
 * are removed) */
function queued( now = Date.now() ) {

	const table = readTable();
	return listJson( QUEUE ).filter( ( t ) => {

		if ( alive( t.pid ) ) return true;
		if ( unlinkOnce( t.file ) ) logEvent( { ev: 'abandon', reason: 'stale', pid: t.pid, label: t.label, mode: t.mode ?? 'shared', class: levelOf( t, table, now ).level, ticket: t.seq, waitMs: since( t.start ) } );
		return false;

	} ).sort( ( a, b ) => a.seq - b.seq ).map( ( { file, ...t } ) => withLevel( t, table, now ) );

}

// What a ticket tells the copies from before the levels, so that they order it as this copy does,
// as far as they can (their rules: the design comment).
// - A ticket below normal says `low`, never promoted: they then rank it after their own (normal)
//   requests, as this copy ranks their requests (at their mode's default) before it. Said `normal`,
//   a default exclusive ticket and a shared request of a copy from before shared first that queued
//   after it each waited for the other, for ever.
// - A low exclusive ticket's cap lies beyond any wait; a low shared one does not claim to go first,
//   or an older copy's exclusive request (low here, normal there) would wait for it before its cap
//   while it waits for that request.
// - One of normal level or higher says `normal`; an exclusive one is capped from its start (it holds
//   back the shared requests queued after it), a shared one goes first (`sharedFirst`), as this copy
//   ranks an older copy's exclusive request (low) after it.
// Every key is set (undefined drops it from the file), so a change of level rewrites them all.
const OLD_NEVER = '9999-12-31T00:00:00.000Z';
const forOlderCopies = ( t ) => {

	const low = levelRank( t ) > LEVELS.indexOf( 'normal' );
	const exclusive = t.mode === 'exclusive';
	return { priority: low ? 'low' : 'normal', promoteAt: low ? OLD_NEVER : undefined,
		capAt: exclusive ? ( low ? OLD_NEVER : t.start ) : undefined, sharedFirst: ! exclusive && ! low ? true : undefined };

};

// Call inside the mutex. `place`: the number of an earlier ticket of this process to queue under
// again (leaseGpuLock's keepPlace); the seq file is left alone then, and the ticket's file is named
// by the pid, so the number is never taken twice. `placeStart`: when that earlier run first asked
// (kept with the place, so a run ages from its first request, not from each piece's); a first
// request's own start otherwise.
function enqueue( label, exclusive = false, place = null, placeStart = null ) {

	const seq = place ?? ( Number( readJson( SEQ ) ) || 0 ) + 1;
	if ( place === null ) writeJson( SEQ, seq );
	mkdirSync( QUEUE, { recursive: true } );
	const start = new Date().toISOString();
	const ticket = withLevel( { pid: process.pid, label, seq, start, placeStart: placeStart ?? start, priority: 'normal', ...( exclusive ? { mode: 'exclusive' } : {} ), ...requestInputs() }, readTable(), Date.now() );
	const { level, source, match, ...inputs } = ticket;
	const onFile = { ...inputs, ...forOlderCopies( ticket ) };
	writeJson( path.join( QUEUE, `${ process.pid }.json` ), onFile );
	return { ...onFile, level, source, match };

}

// With its effective level: a table change or a bump another process wrote on it applies while it
// waits, and the bump is kept for this process's later requests. Call inside the mutex.
function refreshTicket( ticket ) {

	const file = path.join( QUEUE, `${ process.pid }.json` );
	const onFile = readJson( file );
	if ( ! onFile ) return ticket;
	if ( parseLevel( onFile.bump ) ) bumped = parseLevel( onFile.bump );
	const t = withLevel( onFile, readTable(), Date.now() );
	const old = forOlderCopies( t );
	if ( Object.entries( old ).some( ( [ k, v ] ) => onFile[ k ] !== v ) ) writeJson( file, { ...onFile, ...old } );
	return t;

}

// By effective level, then first in, first out. A ticket from before the classes (no priority)
// waits for every earlier ticket, so it is a barrier: everything taken before it ranks before it,
// everything after it ranks after it, and the levels order each stretch between barriers. Ranking a
// later ticket before an earlier one across a barrier would make the two wait for each other.
export function queueOrder( tickets ) {

	const barriers = tickets.filter( ( t ) => t.priority === undefined ).map( ( t ) => t.seq );
	const key = ( t ) => [
		barriers.filter( ( seq ) => seq < t.seq ).length,
		t.priority === undefined ? LEVELS.length : levelRank( t ),
		t.seq
	];
	return tickets.map( ( t ) => ( { t, k: key( t ) } ) )
		.sort( ( a, b ) => a.k[ 0 ] - b.k[ 0 ] || a.k[ 1 ] - b.k[ 1 ] || a.k[ 2 ] - b.k[ 2 ] ).map( ( { t } ) => t );

}
// the waiting tickets served before this one, in turn
function ticketsBefore( ticket ) {

	const order = queueOrder( [ ...queued().filter( ( t ) => t.pid !== ticket.pid ), ticket ] );
	return order.slice( 0, order.indexOf( ticket ) );

}
const ticketsAhead = ( ticket ) => ticketsBefore( ticket ).length;

// `order` is the queue in turn, `free` the slots: the head and the shared tickets right behind it,
// up to the first exclusive one (which waits for every holder to leave) and no more than the free
// slots, so one that starts beside a shared head leaves the head a slot.
export function startableShared( order, free ) {

	const out = [];
	for ( const t of order ) {

		if ( t.mode === 'exclusive' || out.length >= free ) break;
		out.push( t );

	}
	return out;

}

/** For other tools (job.mjs reports where a job stands): the holders, each { pid, label, start,
 * mode, slot?, lease?, level, source } (a shared member without a slot runs inside an ancestor's),
 * the waiting tickets in the order they are served, older copies' exclusive waiters (`untracked`)
 * and the slot count. */
export function lockState( now = Date.now() ) {

	const owner = lockOwner();
	const table = readTable();
	let holders = [];
	if ( owner?.mode === 'shared' ) holders = owner.members.map( ( m ) => ( { ...m, mode: 'shared' } ) );
	else if ( owner && ! owner.unknown ) holders = [ { ...owner, mode: 'exclusive' } ];
	return { holders: holders.map( ( h ) => withLevel( h, table, now ) ), queue: queueOrder( queued( now ), now ), untracked: untrackedWaiters().map( ( { file, ...w } ) => w ), slots: slotLimit() };

}

// 0 when it cannot be read
function parentOf( pid ) {

	try {

		return Number( execFileSync( 'ps', [ '-o', 'ppid=', '-p', String( pid ) ], { encoding: 'utf8', timeout: 2000 } ).trim() ) || 0;

	} catch {

		return 0;

	}

}

// { pid, mode }, or null
function holdingAncestor() {

	const owner = lockOwner();
	if ( ! owner ) return null;
	const mode = owner.mode === 'shared' ? 'shared' : 'exclusive';
	const holders = new Set( mode === 'shared' ? owner.members.map( ( m ) => m.pid ) : [ owner.pid ] );
	const held = Number( process.env[ `${ ENV }GPU_LOCK_HELD` ] );
	if ( held > 0 && holders.has( held ) && alive( held ) ) return { pid: held, mode };
	// A holder further up the process tree. The environment names only the nearest `run`, and a
	// wrapper in between need not be a member: a tool that runs each capture through its own `run`
	// under an outer `run` names that inner `run`. Its child would then wait
	// for a slot of its own, which an exclusive waiter blocks while the holder waits for the child:
	// a deadlock.
	for ( let pid = process.ppid, hops = 0; pid > 1 && hops < 32; pid = parentOf( pid ), hops ++ ) {

		if ( holders.has( pid ) ) return { pid, mode };

	}
	return null;

}

// False when that holder has left or handed its slot on meanwhile. Call inside the mutex.
function takeOverSlot( ancestor, label, reason = 'handed' ) {

	const file = path.join( MEMBERS, `${ ancestor.pid }.json` );
	const held = readJson( file );
	if ( ! held || ! alive( ancestor.pid ) || readJson( OWNER )?.mode !== 'shared' ) return false;
	const inputs = requestInputs();
	writeJson( path.join( MEMBERS, `${ process.pid }.json` ), { pid: process.pid, label, start: new Date().toISOString(), slot: held.slot, priority: 'normal', from: ancestor.pid, ...inputs } );
	rmSync( file, { force: true } );
	logEvent( { ev: 'release', reason, pid: ancestor.pid, label: held.label, mode: 'shared', class: levelOf( held ).level, ticket: held.seq, holdMs: since( held.start ), to: process.pid } );
	repairShared();
	return true;

}

// Held for a few file operations only; a mutex whose holder is gone, or older than 10 s, is broken.
// Its holder removes it only while it is still its own (owner.json names it): a holder stalled past
// 10 s whose mutex another process broke and took must not remove that one's.
const MUTEX_OWNER = path.join( MUTEX, 'owner.json' );
// a stale one is broken on the way
function tryMutex() {

	try {

		mkdirSync( MUTEX );
		writeFileSync( MUTEX_OWNER, JSON.stringify( { pid: process.pid } ) );
		return true;

	} catch ( error ) {

		if ( error.code !== 'EEXIST' ) throw error;
		const holder = readJson( MUTEX_OWNER );
		let age = 0;
		try { age = Date.now() - statSync( MUTEX ).mtimeMs; } catch { return false; }
		if ( ( holder && ! alive( holder.pid ) ) || age > 10000 ) rmSync( MUTEX, { recursive: true, force: true } );
		return false;

	}

}
function leaveMutex() {

	if ( readJson( MUTEX_OWNER )?.pid === process.pid ) rmSync( MUTEX, { recursive: true, force: true } );

}
async function withMutex( fn ) {

	while ( ! tryMutex() ) await new Promise( ( resolve ) => setTimeout( resolve, 20 ) );
	try { return fn(); } finally { leaveMutex(); }

}
// The synchronous variant, for the exit handler (which cannot wait for an event loop). It tries for
// 2 s, breaking a stale mutex as withMutex does; a mutex still busy then (its holder alive, younger
// than 10 s) is left alone, and the release goes ahead without it rather than leave this process's
// hold behind (a release only removes this process's own files; repairShared then rechecks).
function withMutexSync( fn ) {

	const until = Date.now() + 2000;
	const nap = new Int32Array( new SharedArrayBuffer( 4 ) );
	let own = tryMutex();
	while ( ! own && Date.now() < until ) {

		Atomics.wait( nap, 0, 0, 5 );
		own = tryMutex();

	}
	try { return fn(); } finally { if ( own ) leaveMutex(); }

}

function removeStale( owner ) {

	// Move the stale lock aside first, then check it is still the one we judged stale: two
	// waiters may both find it stale, and the slower one must not delete the faster one's lock.
	const aside = `${ LOCK_DIR }.stale-${ process.pid }-${ Date.now() }`;
	try {

		renameSync( LOCK_DIR, aside );

	} catch {

		return;

	}
	const moved = readJson( path.join( aside, 'owner.json' ) );
	if ( moved && owner && moved.pid !== owner.pid && alive( moved.pid ) ) {

		// we moved a fresh lock: put it back if nobody took the place meanwhile
		try { renameSync( aside, LOCK_DIR ); return; } catch { /* taken: its owner keeps running unlocked */ }

	}
	if ( moved ) logEvent( { ev: 'release', reason: 'stale', pid: moved.pid, label: moved.label, mode: moved.mode ?? 'exclusive', class: levelOf( moved ).level, ticket: moved.seq, holdMs: since( moved.start ) } );
	rmSync( aside, { recursive: true, force: true } );

}

// A shared lock whose named owner is gone but whose other members still run: name one of them. Call
// inside the mutex.
function repairShared() {

	const owner = readJson( OWNER );
	if ( ! owner || owner.mode !== 'shared' ) return;
	const members = sharedMembers();
	if ( members.length === 0 ) {

		rmSync( LOCK_DIR, { recursive: true, force: true } );
		return;

	}
	if ( ! members.some( ( m ) => m.pid === owner.pid ) ) writeJson( OWNER, { pid: members[ 0 ].pid, label: `shared: ${ members[ 0 ].label }`, start: owner.start, mode: 'shared' } );

}

function tryAcquireExclusive( label, seq, placeStart ) {

	try {

		mkdirSync( LOCK_DIR );

	} catch ( error ) {

		if ( error.code !== 'EEXIST' ) throw error;
		const owner = lockOwner();
		if ( ! owner ) return false;
		if ( owner.mode === 'shared' ) return 'shared';
		const stale = owner.unknown ? owner.ageMs > 10000 : ! alive( owner.pid );
		if ( stale ) removeStale( owner.unknown ? null : owner );
		return false;

	}
	const inputs = requestInputs();
	writeFileSync( OWNER, JSON.stringify( { pid: process.pid, label, start: new Date().toISOString(), mode: 'exclusive', seq, ...( placeStart ? { placeStart } : {} ), priority: 'normal', ...( leasing ? { lease: leasing / 1000 } : {} ), ...inputs } ) );
	return true;

}

// Takes the lock when no older copy's exclusive request that asked earlier waits either. While this
// ticket is first in turn, its waiter file (which names the ticket) holds back the shared requests
// of older copies that do not rank exclusive tickets; it is withdrawn while anything ranks before
// this ticket (a bump or a table change), or an older copy's request ranked before it would wait
// for it while it waits for that request. Call inside the mutex.
function takeExclusive( label, ticket ) {

	const waitFile = path.join( WAITING, `${ process.pid }.json` );
	const mine = Date.parse( ticket.start );
	if ( ticketsAhead( ticket ) > 0 ) {

		rmSync( waitFile, { force: true } );
		return false;

	}
	let got = untrackedWaiters().some( ( w ) => Date.parse( w.start ) < mine ) ? false : tryAcquireExclusive( label, ticket.seq, ticket.placeStart );
	if ( got === 'shared' ) {

		repairShared();
		got = false;

	}
	if ( got ) return true;
	if ( ! readJson( waitFile ) ) {

		mkdirSync( WAITING, { recursive: true } );
		writeJson( waitFile, { pid: process.pid, label, start: ticket.start, seq: ticket.seq, priority: ticket.priority } );

	}
	return false;

}

// Call inside the mutex. An older copy's exclusive request does not take it, so the lock may change
// under us: mkdir decides.
function joinShared( label, ticket ) {

	// it has no place in the queue
	if ( untrackedWaiters().length ) return false;
	const before = ticketsBefore( ticket );
	if ( before.some( ( t ) => t.mode === 'exclusive' ) ) return false;
	const owner = readJson( OWNER );
	if ( owner ) {

		if ( owner.mode !== 'shared' ) {

			if ( ! alive( owner.pid ) ) removeStale( owner );
			return false;

		}
		repairShared(); // it may empty and go

	} else {

		// being written, or lost
		const info = lockOwner();
		if ( info ) {

			if ( info.unknown && info.ageMs > 10000 ) removeStale( null );
			return false;

		}

	}
	// holders that joined through an older copy of this file have no slot and are not counted
	const members = readJson( OWNER ) ? sharedMembers().filter( ( m ) => m.slot !== undefined ) : [];
	const free = slotLimit() - members.length;
	if ( ! startableShared( [ ...before, ticket ], free ).includes( ticket ) ) return false;
	const taken = new Set( members.map( ( m ) => m.slot ) );
	let slot = 0;
	while ( taken.has( slot ) ) slot ++;
	const me = { pid: process.pid, label, start: new Date().toISOString(), slot, priority: ticket.priority, seq: ticket.seq, ...( leasing ? { lease: leasing / 1000 } : {} ), ...requestInputs() };
	try {

		mkdirSync( LOCK_DIR );

	} catch ( error ) {

		if ( error.code !== 'EEXIST' ) throw error;
		// an exclusive holder came first (or is writing its owner.json)
		if ( readJson( OWNER )?.mode !== 'shared' ) return false;

	}
	mkdirSync( MEMBERS, { recursive: true } );
	writeJson( path.join( MEMBERS, `${ process.pid }.json` ), me );
	if ( ! readJson( OWNER ) ) writeJson( OWNER, { pid: me.pid, label: `shared: ${ label }`, start: me.start, mode: 'shared' } );
	rmSync( path.join( QUEUE, `${ process.pid }.json` ), { force: true } );
	return true;

}

// false when a child had taken the slot over
function leaveShared() {

	return withMutexSync( () => {

		const left = unlinkOnce( path.join( MEMBERS, `${ process.pid }.json` ) );
		repairShared();
		return left;

	} );

}
const logRelease = ( hold, reason ) => logEvent( { ev: 'release', ...( reason ? { reason } : {} ), pid: process.pid, label: hold.label, mode: hold.mode, class: hold.level, source: hold.source, ticket: hold.ticket, holdMs: Date.now() - hold.at,
	...( hold.uses > 1 ? { uses: hold.uses } : {} ) } );

// its shared member file, or owner.json when it holds the lock alone; or null
function ownRecord() {

	const record = heldMode === 'shared' ? readJson( path.join( MEMBERS, `${ process.pid }.json` ) ) : heldMode === 'exclusive' ? readJson( OWNER ) : null;
	return record?.pid === process.pid ? record : null;

}

export function releaseGpuLock() {

	release();

}

// `reason` is for the log: 'lease' when leaseGpuLock gives the hold up for a waiter
function release( reason ) {

	depth = 0;
	// kept for this process's later requests (a lease's next one)
	const bump = parseLevel( ownRecord()?.bump );
	if ( bump ) bumped = bump;
	rmSync( path.join( WAITING, `${ process.pid }.json` ), { force: true } );
	rmSync( path.join( QUEUE, `${ process.pid }.json` ), { force: true } );
	if ( pending ) {

		logEvent( { ev: 'abandon', reason: 'exit', pid: process.pid, label: pending.label, mode: pending.mode, class: pending.level, source: pending.source, ticket: pending.ticket, waitMs: Date.now() - pending.at } );
		pending = null;

	}
	const hold = holding;
	holding = null;
	endWatch?.();
	if ( heldMode === 'shared' ) {

		heldMode = null;
		if ( leaveShared() && hold ) logRelease( hold, reason );
		return;

	}
	heldMode = null;
	const owner = readJson( OWNER );
	if ( owner && owner.pid === process.pid && owner.mode !== 'shared' ) {

		rmSync( LOCK_DIR, { recursive: true, force: true } );
		if ( hold ) logRelease( hold, reason );

	}

}

function installRelease() {

	if ( installed ) return;
	installed = true;
	process.on( 'exit', releaseGpuLock );
	for ( const [ signal, code ] of [ [ 'SIGINT', 130 ], [ 'SIGTERM', 143 ], [ 'SIGHUP', 129 ] ] ) {

		process.on( signal, () => {

			releaseGpuLock();
			process.exit( code );

		} );

	}

}

/** Held until releaseGpuLock() or until this process exits. `timeout` in seconds (0: wait for ever);
 * `shared: true` for work whose result does not depend on what else runs on the GPU (paused
 * captures, pixel probes). Returns the wait in milliseconds. */
export async function acquireGpuLock( label = path.basename( process.argv[ 1 ] ?? 'node' ), { timeout = 0, quiet = false, shared = false, place = null, placeStart = null } = {} ) {

	if ( ! shared && playing() ) stopForPlay( label );
	const ancestor = depth > 0 ? null : holdingAncestor();
	if ( depth > 0 || ( ancestor && ! ( shared && ancestor.mode === 'shared' ) ) ) {

		const parentMode = depth > 0 ? heldMode : ancestor.mode;
		if ( ! shared && parentMode === 'shared' && ! quiet ) console.error( `[gpu-lock] "${ label }" wants the GPU to itself but runs under a shared lock: other probes may render meanwhile` );
		depth ++;
		return 0;

	}
	installRelease();
	const started = Date.now();
	if ( ancestor && await withMutex( () => takeOverSlot( ancestor, label ) ) ) {

		depth = 1;
		heldMode = 'shared';
		const { level, source } = levelOf( { ...requestInputs(), label } );
		holding = { label, mode: 'shared', at: Date.now(), level, source };
		logEvent( { ev: 'grant', pid: process.pid, label, mode: 'shared', class: level, source, waitMs: 0, from: ancestor.pid } );
		return 0;

	}
	let told = 0;
	let toldEta = null; // the estimate last printed, and the wait when it was
	const waitFile = path.join( WAITING, `${ process.pid }.json` );
	const ticket = path.join( QUEUE, `${ process.pid }.json` );
	let mine = await withMutex( () => enqueue( label, ! shared, place, place !== null ? placeStart : null ) );
	const mode = shared ? 'shared' : 'exclusive';
	pending = { label, mode, ticket: mine.seq, at: started, level: mine.level, source: mine.source };
	// the parent pid and the working directory tell the log's requests apart by agent
	logEvent( { ev: 'request', pid: process.pid, ppid: process.ppid, cwd: process.cwd(), label, mode, class: mine.level, source: mine.source, ticket: mine.seq, ...( place !== null ? { place: true } : {} ) } );
	try {

		for ( ;; ) {

			// a bump or a table change applies while it waits
			if ( await withMutex( () => {

				mine = refreshTicket( mine );
				return shared ? joinShared( label, mine ) : takeExclusive( label, mine );

			} ) ) break;
			if ( ! shared && playing() ) stopForPlay( label );
			Object.assign( pending, { level: mine.level, source: mine.source } );
			const waited = Date.now() - started;
			if ( timeout > 0 && waited > timeout * 1000 ) {

				const owner = lockOwner();
				pending = null;
				logEvent( { ev: 'timeout', pid: process.pid, label, mode, class: mine.level, source: mine.source, ticket: mine.seq, waitMs: waited } );
				throw new Error( `GPU lock: still held by ${ owner?.label } (pid ${ owner?.pid }) after ${ timeout } s` );

			}
			if ( ! quiet && waited - told >= ( told === 0 ? 0 : 30000 ) ) {

				const owner = lockOwner();
				const before = ticketsBefore( mine );
				const total = queued().length;
				const first = untrackedWaiters()[ 0 ] ?? ( shared ? before.find( ( t ) => t.mode === 'exclusive' ) : null );
				const next = before.length ? `, next "${ before[ 0 ].label }"${ before[ 0 ].mode === 'exclusive' ? ' (exclusive)' : '' }` : '';
				let held = 'nobody (taking it)';
				if ( owner?.mode === 'shared' ) {

					const slotted = owner.members.filter( ( m ) => m.slot !== undefined );
					held = `${ slotted.length } of ${ slotLimit() } shared slots (${ slotted.map( ( m ) => `"${ m.label }"` ).join( ', ' ) })`;

				} else if ( owner ) held = `"${ owner.label }" (pid ${ owner.pid }, exclusive since ${ clock( new Date( owner.start ) ) })`;
				const higher = before.filter( ( t ) => levelRank( t ) < levelRank( mine ) ).length;
				const why = first ? `; "${ first.label }" (pid ${ first.pid }${ first.level ? `, ${ first.level }` : '' }) wants the GPU to itself first`
					: higher ? `; ${ higher } request${ higher > 1 ? 's' : '' } of a higher level first` : '';
				// when it is new or has moved by more than a minute or a quarter
				const eta = estimateWaits( { logged: recentDurations() } ).queue.find( ( t ) => t.pid === process.pid )?.eta;
				const moved = eta && eta.startIn !== null && ( toldEta === null || Math.abs( eta.startIn - ( toldEta.startIn - ( waited - toldEta.at ) / 1000 ) ) > Math.max( 60, 0.25 * toldEta.startIn ) );
				if ( moved ) toldEta = { ...eta, at: waited };
				const estimate = moved ? `; estimated start in ${ etaText( eta ) }` : '';
				console.error( `[gpu-lock ${ clock() }] waiting (${ mode }, ${ mine.level } from ${ mine.source === 'table' ? `the table's "${ mine.match }"` : mine.source }) ${ Math.round( waited / 1000 ) } s: ${ before.length + 1 } of ${ Math.max( total, before.length + 1 ) } in the queue${ next }; held by ${ held }${ why }${ estimate }` );
				told = waited || 1;

			}
			await new Promise( ( resolve ) => setTimeout( resolve, POLL_MS ) );

		}

	} finally {

		rmSync( ticket, { force: true } );
		rmSync( waitFile, { force: true } );

	}
	depth = 1;
	heldMode = mode;
	pending = null;
	if ( ! shared ) endWatch = watchForPlay( label );
	holding = { label, mode, ticket: mine.seq, placeStart: mine.placeStart, at: Date.now(), level: mine.level, source: mine.source };
	logEvent( { ev: 'grant', pid: process.pid, label, mode, class: mine.level, source: mine.source, ticket: mine.seq, waitMs: Date.now() - started,
	} );
	return Date.now() - started;

}

/** `options` as for acquireGpuLock */
export async function withGpuLock( label, fn, options = {} ) {

	const outer = depth === 0;
	await acquireGpuLock( label, options );
	// held by this call itself, not inherited from this process or an ancestor
	const own = outer && heldMode !== null;
	try {

		return await fn();

	} finally {

		if ( own ) releaseGpuLock();
		else depth = Math.max( depth - 1, 0 );

	}

}

/** The first request in turn that this process's own hold keeps waiting, or null: one that ranks
 * before the request this process would make if it gave the hold up now and asked again at once
 * (under ticket number `place` when it would keep its place, else last), and that this hold blocks.
 * For an exclusive holder that is any such request; for a shared holder an exclusive one (it waits
 * for every slot to drain) or, when every slot is taken, a shared one; an older copy's exclusive
 * request blocks either. Null while this process holds nothing itself (an inherited hold included). */
function gpuLockWaiter( place = null ) {

	if ( ! holding ) return null;
	const untracked = untrackedWaiters()[ 0 ];
	if ( untracked ) return { ...untracked, mode: 'exclusive' };
	const bump = parseLevel( ownRecord()?.bump );
	// a kept place ages from its run's first request (an aged run keeps its hold)
	const again = withLevel( { pid: process.pid, label: holding.label, seq: place ?? Infinity, ...( place !== null && holding.placeStart ? { placeStart: holding.placeStart } : {} ), priority: 'normal', ...( holding.mode === 'exclusive' ? { mode: 'exclusive' } : {} ), ...requestInputs(), ...( bump ? { bump } : {} ) }, readTable(), Date.now() );
	const order = queueOrder( [ ...queued().filter( ( t ) => t.pid !== process.pid ), again ] );
	const before = order.slice( 0, order.indexOf( again ) );
	if ( holding.mode === 'exclusive' ) return before[ 0 ] ?? null;
	const exclusive = before.find( ( t ) => t.mode === 'exclusive' );
	if ( exclusive || before.length === 0 ) return exclusive ?? null;
	const slotted = readJson( OWNER )?.mode === 'shared' ? sharedMembers().filter( ( m ) => m.slot !== undefined ).length : 0;
	return slotted >= slotLimit() ? before[ 0 ] : null;

}

/** Call it before each piece of work (capture.mjs's views) instead of acquireGpuLock, and
 * releaseGpuLock() after the last. This process keeps the hold it already has (same mode) while
 * nobody waits for it (gpuLockWaiter), or while it has held it for less than `budget` ms; otherwise
 * it gives the hold up and queues again. A waiter's extra delay is therefore at most the budget plus
 * the piece in flight when it runs out, however long the series of pieces. Without a hold of its own
 * (or in another mode) it simply acquires.
 * `keepPlace` (exclusive holds: profile-frame's scenes): the hold is ranked, and asked for again,
 * under the ticket number of the request that first took it, so the series keeps its rank within its
 * level. Under a new number it would go behind every request of its level queued since.
 * Returns { waitMs, kept }: the wait for the lock, and whether the hold was kept. */
export async function leaseGpuLock( label, { shared = false, budget = 0, keepPlace = false, ...options } = {} ) {

	if ( holding && heldMode === ( shared ? 'shared' : 'exclusive' ) ) {

		const place = keepPlace && ! shared ? holding.ticket ?? null : null;
		const waiter = gpuLockWaiter( place );
		// (the second of two pages that render when the user starts to play leaves too)
		const yieldNow = ( waiter && Date.now() - holding.at >= budget ) || ( shared && ownRecord()?.slot >= slotLimit() );
		if ( ! yieldNow ) {

			holding.uses = ( holding.uses ?? 1 ) + 1;
			return { waitMs: 0, kept: true };

		}
		options.place = place;
		options.placeStart = place !== null ? holding.placeStart ?? null : null;
		release( 'lease' );

	} else if ( holding ) release();
	leasing = budget;
	try {

		return { waitMs: await acquireGpuLock( label, { shared, ...options } ), kept: false };

	} finally {

		leasing = 0;

	}

}

/** Frees the shared slot that a `run --shared` above this process still holds, when this process is
 * about to wait for something other than the GPU (a reference another process is capturing:
 * tools/kit/reference.mjs). Returns whether a slot was freed (false: no shared holder above, or its
 * slot already taken over). */
export async function yieldAncestorSlot( label = path.basename( process.argv[ 1 ] ?? 'node' ) ) {

	if ( depth > 0 ) return false;
	const ancestor = holdingAncestor();
	if ( ancestor?.mode !== 'shared' ) return false;
	if ( ! await withMutex( () => takeOverSlot( ancestor, label, 'yielded' ) ) ) return false;
	heldMode = 'shared';
	depth = 1;
	releaseGpuLock();
	return true;

}

// ------------------------------------------------------------------ GPU usage (macOS)

// in gpu-usage.mjs; re-exported so the entry (gpu-lock.mjs) finds them in either copy of the lock
export { gpuUtilisation, gpuClients, otherGpuShare, sampleGpuUtilisation, waitForIdleGpu } from './gpu-usage.mjs';

// ------------------------------------------------------------------ estimated wait

// In ms (p25, median, p90), for kinds the log has too few of. From holds sighted before the log
// existed (2026-10). A capture hold is one view, or several under capture.mjs's lease (its 20 s
// budget plus the view in flight); a capture-clip is one clip;
// profile-frame's exclusive holds are whole runs (--accept is labelled `profile` too and sits at its
// long end), its shared holds the preload before them; `node` is a script under `run`.
const FALLBACK = {
	'capture shared': [ 6e3, 12e3, 45e3 ],
	'capture exclusive': [ 10e3, 20e3, 60e3 ],
	'capture-clip shared': [ 15e3, 30e3, 120e3 ],
	'probe shared': [ 15e3, 45e3, 120e3 ],
	'verify shared': [ 60e3, 180e3, 450e3 ],
	'node shared': [ 30e3, 120e3, 420e3 ],
	'node exclusive': [ 120e3, 300e3, 900e3 ],
	'profile-frame shared': [ 10e3, 20e3, 60e3 ],
	'profile-frame profile exclusive': [ 180e3, 320e3, 600e3 ],
	'profile-frame compare exclusive': [ 180e3, 450e3, 950e3 ],
	'profile-frame toggle exclusive': [ 300e3, 500e3, 900e3 ],
	'profile-frame exclusive': [ 60e3, 200e3, 700e3 ],
	'shared': [ 10e3, 30e3, 150e3 ],
	'exclusive': [ 120e3, 300e3, 900e3 ],
};
const MIN_LOGGED = 5; // releases of a kind before the log's own holds replace the table
const LOG_RECENT = 100; // the most recent releases per kind that count
const PIECE = [ 3e3, 6e3, 20e3 ]; // one piece of leased work (a capture view), until the log has leased holds of the kind

/** The label without its run-specific tail. The first word names the tool (`capture
 * island-fair-noon` -> `capture`, `capture-clip baseline-...` -> `capture-clip`, `verify-scene-jump
 * fresh` -> `verify-scene-jump`); a script run through node or a shell is named by its file (`node
 * tools/kit/parity/capture-set.mjs ...` -> `node capture-set`); profile-frame keeps its mode
 * (`profile-frame compare-2026-...` -> `profile-frame compare`, a custom --label ->
 * `profile-frame`). Timestamps, hashes and numbers are dropped. */
export function labelKind( label = '' ) {

	const clean = String( label ).replace( /^shared: /, '' ).replace( /\d{4}-\d\d-\d\dT[\d:.-]+Z?/g, '' ).trim();
	const [ first = '', ...rest ] = clean.split( /\s+/ );
	if ( /^(node|bash|sh|zsh)$/.test( first ) ) {

		const script = rest.find( ( w ) => ! w.startsWith( '-' ) );
		return script ? `node ${ path.basename( script ).replace( /\.(m?js|sh)$/, '' ) }` : first;

	}
	if ( first === 'profile-frame' ) {

		const mode = /^(profile|compare|toggle)-?$/.exec( rest[ 0 ] ?? '' );
		return mode ? `profile-frame ${ mode[ 1 ] }` : 'profile-frame';

	}
	return first.replace( /\b[0-9a-f]{7,40}\b/g, '' ).replace( /[-_.]*\d+$/, '' ) || '?';

}

/** From the log's releases: Map( 'kind mode' -> { n, holds, pieces? } ), the LOG_RECENT most recent
 * holds of each (ms); `pieces` the pieces of leased work (holdMs / uses over leased holds that
 * served several), when there are enough. Holds a child took over or that were yielded (an
 * orchestrator's share before it handed on) say nothing about the work and are left out. */
export function lockDurations( events = readLockLog() ) {

	const groups = new Map();
	for ( const e of events ) {

		if ( e.ev !== 'release' || ! Number.isFinite( e.holdMs ) || e.reason === 'handed' || e.reason === 'yielded' ) continue;
		const key = `${ labelKind( e.label ) } ${ e.mode === 'exclusive' ? 'exclusive' : 'shared' }`;
		if ( ! groups.has( key ) ) groups.set( key, { holds: [], pieces: [] } );
		groups.get( key ).holds.push( e.holdMs );
		if ( e.uses > 1 ) groups.get( key ).pieces.push( e.holdMs / e.uses );

	}
	const table = new Map();
	for ( const [ key, g ] of groups ) {

		const holds = g.holds.slice( - LOG_RECENT ), pieces = g.pieces.slice( - LOG_RECENT );
		table.set( key, { n: holds.length, holds, ...( pieces.length >= MIN_LOGGED ? { pieces } : {} ) } );

	}
	return table;

}

// A log-normal through the median, its spread below the median from p25 and above it from p90 (hold
// times are skewed: most short, a few long).
function drawQuantiles( [ p25, p50, p90 ], rand ) {

	const u = Math.min( Math.max( rand(), 1e-6 ), 1 - 1e-6 );
	// the standard normal quantile of u, near enough (the logistic distribution scaled to match it)
	const z = Math.log( u / ( 1 - u ) ) / 1.702;
	return p50 * Math.exp( z * ( z < 0 ? Math.log( p50 / p25 ) / 0.6745 : Math.log( p90 / p50 ) / 1.2816 ) );

}

// Something to draw from: the log's recent holds of the kind when it has MIN_LOGGED of them (drawn
// as they came), else the table's quantiles (the kind's, its tool's, or its mode's). { basis: 'log'
// | 'table' | 'default', hold( rand ), piece( rand ) }.
function durationOf( label, mode, logged ) {

	const kind = labelKind( label );
	const m = mode === 'exclusive' ? 'exclusive' : 'shared';
	const own = logged.get( `${ kind } ${ m }` );
	const piece = own?.pieces ? ( rand ) => own.pieces[ Math.floor( rand() * own.pieces.length ) ] : ( rand ) => drawQuantiles( PIECE, rand );
	if ( own && own.n >= MIN_LOGGED ) return { basis: 'log', hold: ( rand ) => own.holds[ Math.floor( rand() * own.holds.length ) ], piece };
	const tool = kind.split( ' ' )[ 0 ].replace( /^verify-.*/, 'verify' );
	const row = FALLBACK[ `${ kind } ${ m }` ] ?? FALLBACK[ `${ tool } ${ m }` ] ?? FALLBACK[ m ];
	return { basis: FALLBACK[ `${ kind } ${ m }` ] || FALLBACK[ `${ tool } ${ m }` ] ? 'table' : 'default', hold: ( rand ) => drawQuantiles( row, rand ), piece };

}

// One run of the queue forward under the grant rules: Map( pid -> start time ). A current holder
// runs on for a duration drawn longer than it has already run; one older than anything drawn (work
// the table does not know, an own script, a hung page) is expected to run on for a share of its
// age, so a hold of a quarter of an hour is not taken to end within seconds at every look. At each
// moment the tickets in queueOrder start from the head; a leased holder gives its hold up at the
// first piece boundary past its budget once a waiter ranked before its next request is blocked by
// it (gpuLockWaiter's rule).
function simulateQueue( state, logged, rand, now, slots ) {

	// one without a slot runs inside an ancestor's and frees nothing of its own
	const holders = state.holders.filter( ( h ) => h.mode !== 'shared' || h.slot !== undefined ).map( ( h ) => {

		const d = durationOf( h.label, h.mode, logged );
		const start = Date.parse( h.start ) || now;
		const elapsed = now - start;
		let left = 0;
		for ( let i = 0; i < 30 && left <= 0; i ++ ) left = d.hold( rand ) - elapsed;
		if ( left <= 0 ) left = Math.max( 5000, ( 0.05 + 0.45 * rand() ) * elapsed );
		return { pid: h.pid, mode: h.mode, level: h.level ?? levelOf( h, [] ).level, start, lease: h.lease, piece: d.piece, end: now + left };

	} );
	// an older copy's exclusive request goes before every ticket (it blocks every shared join);
	// copies, since a request's level changes as it ages within a run and every run starts from now
	const waiting = queueOrder( [ ...state.untracked.map( ( w, i ) => ( { ...w, mode: 'exclusive', priority: 'normal', level: LEVELS[ 0 ], seq: - 1 - i } ) ), ...state.queue.map( ( t ) => ( { ...t } ) ) ] );
	const starts = new Map();
	const grant = ( ticket, mode, t ) => {

		holders.push( { pid: ticket.pid, mode, level: ticket.level ?? levelOf( ticket, [] ).level, start: t, end: t + durationOf( ticket.label, mode, logged ).hold( rand ) } );
		starts.set( ticket.pid, t );
		waiting.splice( waiting.indexOf( ticket ), 1 );

	};
	let t = now;
	for ( let step = 0; waiting.length && step < 100000; step ++ ) {

		for ( let i = holders.length - 1; i >= 0; i -- ) if ( holders[ i ].end <= t ) holders.splice( i, 1 );
		// levelOf's rule, at time t
		let aged = false;
		for ( const w of waiting ) if ( w.source === 'default' && t >= agesAt( w ) ) {

			Object.assign( w, { level: 'normal', source: 'aged' } );
			aged = true;

		}
		if ( aged ) waiting.splice( 0, waiting.length, ...queueOrder( waiting ) );
		const exclusiveHeld = holders.some( ( h ) => h.mode === 'exclusive' );
		for ( const ticket of startableShared( [ ...waiting ], exclusiveHeld ? 0 : slots - holders.length ) ) grant( ticket, 'shared', t );
		if ( waiting[ 0 ]?.mode === 'exclusive' && holders.length === 0 ) grant( waiting[ 0 ], 'exclusive', t );
		if ( ! waiting.length ) break;
		const full = ! exclusiveHeld && holders.length >= slots;
		for ( const h of holders ) {

			if ( ! h.lease || h.yields ) continue;
			const again = { pid: h.pid, seq: Infinity, priority: 'normal', level: h.level };
			const order = queueOrder( [ ...waiting, again ] );
			const before = order.slice( 0, order.indexOf( again ) );
			const waiter = h.mode === 'exclusive' ? before[ 0 ] : before.find( ( w ) => w.mode === 'exclusive' ) ?? ( full ? before[ 0 ] : null );
			if ( ! waiter ) continue;
			h.end = Math.min( h.end, Math.max( t, h.start + h.lease * 1000 ) + rand() * h.piece( rand ) );
			h.yields = true;

		}
		const at = Math.min( ...holders.map( ( h ) => h.end ) );
		if ( ! Number.isFinite( at ) ) break; // nothing held and nothing granted: an older copy's own rules decide
		t = Math.max( at, t + 1 );

	}
	return starts;

}

const RUNS = 200; // simulated futures per estimate
// mulberry32: the same queue gives the same estimate at every look
function seeded( seed ) {

	return () => {

		seed = ( seed + 0x6d2b79f5 ) | 0;
		let x = Math.imul( seed ^ ( seed >>> 15 ), 1 | seed );
		x = ( x + Math.imul( x ^ ( x >>> 7 ), 61 | x ) ) ^ x;
		return ( ( x ^ ( x >>> 14 ) ) >>> 0 ) / 4294967296;

	};

}

/** In seconds from now, for every queued request (and, given `request` { mode: 'shared' |
 * 'exclusive', level, label }, for one made now; without a level it takes this process's own),
 * under the levels in effect now. Returns { now, queue: [ { pid, seq, label, mode, level, source,
 * eta } ], request?: eta }, eta = { startIn, range: [ lo, hi ], basis }: the median start over the
 * runs, the 10th and 90th percentiles, and where the durations of the holds ahead came from (the
 * log, the built-in table, a default per mode). `state`, `logged` and `now` may be given (replays,
 * tests); they default to the lock's own. */
export function estimateWaits( { state = lockState(), logged = lockDurations(), now = Date.now(), slots = slotLimit(), request = null } = {} ) {

	const queue = state.queue.map( ( t ) => ( { ...t } ) );
	let mine = null;
	if ( request ) {

		const exclusive = request.mode === 'exclusive';
		const label = request.label ?? '(this request)';
		const given = parseLevel( request.level ?? request.priority );
		const { level, source, match } = given ? { level: given, source: 'request' } : levelOf( { ...requestInputs(), label, ...( exclusive ? { mode: 'exclusive' } : {} ) }, readTable(), now );
		mine = { pid: - 1, label, seq: Math.max( 0, ...queue.map( ( t ) => t.seq ) ) + 1, start: new Date( now ).toISOString(), placeStart: new Date( now ).toISOString(), priority: 'normal', level, source, ...( match ? { match } : {} ), levels: true,
			...( exclusive ? { mode: 'exclusive' } : {} ) };
		queue.push( mine );

	}
	const full = { ...state, queue };
	const rand = seeded( 0x9e3779b9 );
	const starts = new Map( queue.map( ( t ) => [ t.pid, [] ] ) );
	for ( let run = 0; run < RUNS; run ++ ) for ( const [ pid, at ] of simulateQueue( full, logged, rand, now, slots ) ) starts.get( pid )?.push( at ); // an older copy's untracked request has no entry
	// the holders' and every ticket's ahead
	const sources = state.holders.filter( ( h ) => h.mode !== 'shared' || h.slot !== undefined ).map( ( h ) => durationOf( h.label, h.mode, logged ).basis );
	const ahead = queueOrder( queue );
	const eta = ( ticket, index ) => {

		const basis = {};
		for ( const b of [ ...sources, ...ahead.slice( 0, index ).map( ( t ) => durationOf( t.label, t.mode, logged ).basis ) ] ) basis[ b ] = ( basis[ b ] ?? 0 ) + 1;
		const all = starts.get( ticket.pid ).sort( ( a, b ) => a - b );
		if ( ! all.length ) return { startIn: null, range: [ null, null ], basis };
		const s = ( q ) => Math.round( ( quantile( all, q ) - now ) / 1000 );
		return { startIn: s( 0.5 ), range: [ s( 0.1 ), s( 0.9 ) ], basis };

	};
	const out = ahead.map( ( t, i ) => ( { pid: t.pid, seq: t.seq, label: t.label, mode: t.mode ?? 'shared', level: t.level ?? levelOf( t, [] ).level, source: t.source ?? levelOf( t, [] ).source, priority: t.priority, eta: eta( t, i ) } ) );
	const result = { now: new Date( now ).toISOString(), queue: out.filter( ( t ) => t.pid !== - 1 ) };
	if ( mine ) result.request = { ...out.find( ( t ) => t.pid === - 1 ).eta, level: mine.level, source: mine.source };
	return result;

}

// read again every few minutes by a waiting process: the log may hold 20k events
let durationsCache = null;
function recentDurations() {

	if ( ! durationsCache || Date.now() - durationsCache.at > 300000 ) durationsCache = { at: Date.now(), logged: lockDurations() };
	return durationsCache.logged;

}

// "~12 min (range 8-20 min, estimate)"
export function etaText( eta ) {

	if ( ! eta || eta.startIn === null ) return 'unknown (estimate)';
	const m = ( s ) => s < 90 ? `${ Math.max( 0, s ) } s` : `${ Math.round( s / 60 ) } min`;
	const [ lo, hi ] = eta.range;
	return `~${ m( eta.startIn ) } (range ${ m( lo ) }-${ hi === null ? '?' : m( hi ) }, estimate)`;

}

// ------------------------------------------------------------------ CLI

/** oldest first: the rotated file, then the current one */
export function readLockLog() {

	const events = [];
	for ( const file of [ LOG_OLD, LOG ] ) {

		let text = '';
		try { text = readFileSync( file, 'utf8' ); } catch { continue; }
		for ( const line of text.split( '\n' ) ) {

			if ( ! line ) continue;
			try { events.push( JSON.parse( line ) ); } catch { /* a line cut short by a full disk */ }

		}

	}
	return events;

}

const quantile = ( sorted, q ) => sorted.length ? sorted[ Math.min( sorted.length - 1, Math.ceil( q * sorted.length ) - 1 ) ] : null;
const stats = ( values ) => {

	const sorted = values.filter( Number.isFinite ).sort( ( a, b ) => a - b );
	return { n: sorted.length, median: quantile( sorted, 0.5 ), p95: quantile( sorted, 0.95 ), total: sorted.reduce( ( a, b ) => a + b, 0 ) };

};

/** Per group ('class': mode and class, or 'label'), and the `top` longest waits, each with the holds
 * that overlapped it (longest overlap first). */
export function summariseLockLog( events, { by = 'class', top = 5, now = Date.now() } = {} ) {

	const key = ( e ) => by === 'label' ? e.label ?? '?' : `${ e.mode ?? '?' } ${ e.class ?? '?' }`;
	const groups = new Map();
	const holds = []; // { pid, label, mode, start, end, open }
	const open = new Map(); // pid -> its grant without a release yet
	for ( const e of events ) {

		const k = key( e );
		if ( ! groups.has( k ) ) groups.set( k, { requests: 0, waits: [], holds: [], takeovers: 0, timeouts: 0, abandoned: 0, stale: 0, leases: 0, uses: 0 } );
		const g = groups.get( k );
		const t = Date.parse( e.t );
		if ( e.ev === 'request' ) g.requests ++;
		else if ( e.ev === 'grant' ) {

			if ( e.from ) g.takeovers ++;
			else g.waits.push( e.waitMs );
			open.set( e.pid, e );

		} else if ( e.ev === 'release' ) {

			g.holds.push( e.holdMs );
			if ( e.reason === 'stale' ) g.stale ++;
			if ( e.reason === 'lease' ) g.leases ++;
			g.uses += e.uses ?? 1;
			holds.push( { pid: e.pid, label: e.label, mode: e.mode, start: t - e.holdMs, end: t } );
			open.delete( e.pid );

		} else if ( e.ev === 'timeout' ) g.timeouts ++;
		else if ( e.ev === 'abandon' ) g.abandoned ++;

	}
	for ( const e of open.values() ) holds.push( { pid: e.pid, label: e.label, mode: e.mode, start: Date.parse( e.t ), end: now, open: true } );
	const longest = events.filter( ( e ) => e.ev === 'grant' && ! e.from && e.waitMs > 0 )
		.sort( ( a, b ) => b.waitMs - a.waitMs ).slice( 0, top ).map( ( e ) => {

			const end = Date.parse( e.t ), start = end - e.waitMs;
			const holders = holds.filter( ( h ) => h.pid !== e.pid && h.start < end && h.end > start )
				.map( ( h ) => ( { label: h.label, mode: h.mode, pid: h.pid, overlapMs: Math.min( end, h.end ) - Math.max( start, h.start ), ...( h.open ? { open: true } : {} ) } ) )
				.sort( ( a, b ) => b.overlapMs - a.overlapMs );
			return { t: e.t, label: e.label, mode: e.mode, class: e.class, waitMs: e.waitMs, holders };

		} );
	const rows = [ ...groups ].map( ( [ group, g ] ) => ( { group, requests: g.requests, wait: stats( g.waits ), hold: stats( g.holds ), takeovers: g.takeovers, timeouts: g.timeouts, abandoned: g.abandoned, stale: g.stale, leases: g.leases, uses: g.uses } ) )
		.sort( ( a, b ) => b.wait.total - a.wait.total || b.hold.total - a.hold.total );
	return { events: events.length, from: events[ 0 ]?.t ?? null, to: events.at( -1 )?.t ?? null, groups: rows, longest };

}

function printLockLog( summary, { by, sinceText } ) {

	const d = ( ms ) => ms === null ? '-' : ms < 1000 ? `${ Math.round( ms ) } ms` : ms < 120000 ? `${ ( ms / 1000 ).toFixed( 1 ) } s` : ms < 7200000 ? `${ ( ms / 60000 ).toFixed( 1 ) } min` : `${ ( ms / 3600000 ).toFixed( 1 ) } h`;
	const at = ( iso ) => new Date( iso ).toLocaleString( 'sv' ).slice( 5, 19 );
	console.log( `gpu-lock log${ sinceText ? ` (last ${ sinceText })` : '' }: ${ summary.events } events${ summary.from ? `, ${ at( summary.from ) } .. ${ at( summary.to ) }` : '' } (${ LOG })` );
	if ( ! summary.events ) return;
	const cut = ( text, n ) => text.length > n ? text.slice( 0, n - 1 ) + '~' : text;
	const width = Math.min( 40, Math.max( 5, ...summary.groups.map( ( r ) => r.group.length ) ) );
	const head = [ by === 'label' ? 'label' : 'class', 'req', 'waits', 'median', 'p95', 'total', 'holds', 'median', 'p95', 'total', 'other' ];
	const table = summary.groups.map( ( r ) => [ cut( r.group, width ), r.requests, r.wait.n, d( r.wait.median ), d( r.wait.p95 ), d( r.wait.total ), r.hold.n, d( r.hold.median ), d( r.hold.p95 ), d( r.hold.total ),
		[ r.uses > r.hold.n && `${ r.uses } uses`, r.leases && `${ r.leases } lease yields`, r.takeovers && `${ r.takeovers } taken over`, r.timeouts && `${ r.timeouts } timed out`, r.abandoned && `${ r.abandoned } abandoned`, r.stale && `${ r.stale } stale` ].filter( Boolean ).join( ', ' ) ].map( String ) );
	const widths = head.map( ( h, i ) => Math.max( h.length, ...table.map( ( row ) => row[ i ].length ) ) );
	for ( const row of [ head, ...table ] ) console.log( row.map( ( c, i ) => i === 0 || i === row.length - 1 ? c.padEnd( widths[ i ] ) : c.padStart( widths[ i ] ) ).join( '  ' ).trimEnd() );
	if ( summary.longest.length ) {

		console.log( '\nlongest waits (who held the GPU meanwhile, overlap):' );
		for ( const w of summary.longest ) {

			const who = w.holders.slice( 0, 3 ).map( ( h ) => `"${ cut( h.label ?? '?', 40 ) }" ${ h.mode === 'exclusive' ? 'excl ' : '' }${ d( h.overlapMs ) }${ h.open ? ' (no release logged)' : '' }` ).join( ', ' );
			console.log( `  ${ at( w.t ) }  ${ d( w.waitMs ).padStart( 8 ) }  ${ w.mode } ${ w.class }  "${ cut( w.label ?? '?', 40 ) }"  <- ${ who || 'nobody logged' }${ w.holders.length > 3 ? `, +${ w.holders.length - 3 } more` : '' }` );

		}

	}

}

// Writes go under the mutex, like every change to the queue.
async function prioCommand( rest, opt, show ) {

	// the subcommand, if any, comes first (`prio --json` has none)
	const sub = rest[ 0 ]?.startsWith( '--' ) ? undefined : rest[ 0 ];
	const args = sub === undefined ? rest : rest.slice( 1 );
	const words = args.filter( ( a, i ) => ! a.startsWith( '--' ) && ! ( i > 0 && args[ i - 1 ].startsWith( '--' ) ) );
	const level = ( text ) => {

		const l = parseLevel( text );
		if ( ! l ) throw new Error( `a level is one of ${ LEVELS.join( ', ' ) } (or 0-3), not "${ text ?? '' }"` );
		return l;

	};
	// an entry is replaced only by one of the same match
	const writeTable = ( entries ) => {

		const now = Date.now();
		const kept = entries.filter( ( e ) => ! e.until || now < Date.parse( e.until ) );
		if ( kept.length ) writeJson( TABLE, { entries: kept } );
		else rmSync( TABLE, { force: true } );

	};
	// whose level comes from the table's entry `match` now, and those of older copies whose label
	// it names (the table does not move them)
	const matched = ( match ) => {

		const state = lockState();
		const all = [ ...state.holders.map( ( h ) => ( { ...h, held: true } ) ), ...state.queue ];
		return { now: all.filter( ( t ) => t.source === 'table' && t.match === match ), older: all.filter( ( t ) => t.source === 'older copy' && String( t.label ?? '' ).includes( match ) ) };

	};
	const name = ( t ) => `${ t.held ? 'holder' : 'ticket' } pid ${ t.pid }${ t.seq !== undefined && ! t.held ? ` #${ t.seq }` : '' } "${ t.label }"${ t.mode === 'exclusive' ? ' (exclusive)' : '' }`;
	if ( sub === 'set' ) {

		const [ match, text ] = words;
		if ( ! match ) throw new Error( 'usage: prio set <match> <level> [--for 90m] [--note text]' );
		const entry = { match, level: level( text ) };
		const span = opt( 'for', null );
		if ( span ) {

			const m = /^(\d+(?:\.\d+)?)(s|m|min|h|d)$/.exec( span );
			if ( ! m ) throw new Error( '--for takes a duration such as 90m, 2h or 1d' );
			entry.until = new Date( Date.now() + Number( m[ 1 ] ) * { s: 1e3, m: 6e4, min: 6e4, h: 36e5, d: 864e5 }[ m[ 2 ] ] ).toISOString();

		}
		const note = opt( 'note', null );
		if ( note ) entry.note = note;
		entry.set = new Date().toISOString();
		await withMutex( () => writeTable( [ ...readTable().filter( ( e ) => e.match !== match ), entry ] ) );
		console.log( `set: "${ match }" -> ${ entry.level }${ entry.until ? ` until ${ entry.until }` : '' }` );
		// a match nothing has may be a typo, or a session that has not asked yet
		const { now, older } = matched( match );
		for ( const t of now ) console.log( `  applies to ${ name( t ) }` );
		for ( const t of older ) console.log( `  not to ${ name( t ) }: an older copy of the lock, whose requests keep their mode's default` );
		const longer = readTable().some( ( e ) => e.match !== match && e.match.includes( match ) );
		if ( ! now.length ) console.error( `[gpu-lock] no holder or queued request matches "${ match }" now (a worktree's name or a label); it applies to later requests that do${ longer ? `, unless a longer entry matches them` : '' }` );
		return 0;

	}
	if ( sub === 'clear' ) {

		const [ match ] = words;
		if ( ! match ) throw new Error( 'usage: prio clear <match>' );
		const found = await withMutex( () => {

			const entries = readTable();
			const kept = entries.filter( ( e ) => e.match !== match );
			writeTable( kept );
			return entries.length - kept.length;

		} );
		console.log( found ? `cleared "${ match }"` : `no entry "${ match }"` );
		return found ? 0 : 1;

	}
	if ( sub === 'bump' ) {

		// `#n` is a ticket number; a bare number a pid (a waiting ticket's, else a shared holder's),
		// else a ticket number. Ticket numbers grow without bound into the range of pids, so a pid
		// that holds or waits is taken first.
		const [ id, text ] = words;
		const byTicket = /^#\d+$/.test( id ?? '' );
		const n = Number( byTicket ? id.slice( 1 ) : id );
		const to = level( text );
		if ( ! ( n > 0 ) ) throw new Error( 'usage: prio bump <pid|#ticket> <level>' );
		const done = await withMutex( () => {

			const tickets = listJson( QUEUE ).filter( ( t ) => alive( t.pid ) );
			const members = listJson( MEMBERS ).filter( ( m ) => alive( m.pid ) );
			const owner = readJson( OWNER );
			const found = byTicket ? tickets.find( ( t ) => t.seq === n )
				: tickets.find( ( t ) => t.pid === n ) ?? members.find( ( m ) => m.pid === n ) ?? ( owner?.pid === n && owner.mode !== 'shared' ? { file: OWNER, ...owner } : null ) ?? tickets.find( ( t ) => t.seq === n );
			if ( ! found ) return { error: `no ticket or holder with ${ byTicket ? 'ticket number' : 'pid or ticket number' } ${ n }` };
			const { file, ...record } = found;
			const what = file === OWNER ? 'the exclusive hold' : file.startsWith( QUEUE ) ? `ticket #${ record.seq }` : 'the shared hold';
			const who = `${ what } of pid ${ record.pid } ("${ record.label }")`;
			// the design comment above says why
			if ( ! record.levels ) return { error: `${ who } comes from an older copy of the lock, which does not read levels; it keeps its mode's default here too, since raising it in this copy only would leave the two copies waiting for each other` };
			// an exclusive holder has the GPU to itself, and its owner.json is removed without the mutex
			// when it ends, so a write could race that; the bump would only matter for its next request
			if ( file === OWNER ) return { error: `${ who } already has the GPU to itself; to raise its next request, bump that request's ticket or set the table` };
			const bumpedRecord = { ...record, bump: to };
			// its class for older copies follows its new level
			writeJson( file, file.startsWith( QUEUE ) ? { ...bumpedRecord, ...forOlderCopies( withLevel( bumpedRecord, readTable(), Date.now() ) ) } : bumpedRecord );
			return { who };

		} );
		if ( done.error ) throw new Error( done.error );
		console.log( `bumped ${ done.who } to ${ to }` );
		return 0;

	}
	if ( sub !== undefined ) throw new Error( 'usage: prio | prio set <match> <level> [--for 90m] [--note text] | prio clear <match> | prio bump <pid|#ticket> <level>' );
	const now = Date.now();
	const state = lockState( now );
	const entries = readTable();
	const at = ( iso ) => new Date( iso ).toLocaleString( 'sv' ).slice( 5, 16 );
	if ( rest.includes( '--json' ) ) {

		console.log( JSON.stringify( { table: entries, holders: state.holders.map( show ), queue: state.queue.map( show ) } ) );
		return 0;

	}
	console.log( `scheduling table (${ TABLE }):` );
	if ( ! entries.length ) console.log( '  (empty: shared requests normal, exclusive ones low)' );
	for ( const e of entries ) console.log( `  "${ e.match }" -> ${ parseLevel( e.level ) ?? `? (${ e.level })` }${ e.until ? `${ now < Date.parse( e.until ) ? ' until' : ' expired' } ${ at( e.until ) }` : '' }${ e.note ? `  (${ e.note })` : '' }` );
	const where = ( t ) => Array.isArray( t.session ) ? t.session.join( ', ' ) : t.cwd ? path.basename( t.cwd ) : '';
	const line = ( t ) => `${ t.level.padEnd( 6 ) } ${ t.source === 'table' ? `table "${ t.match }"` : t.source }`.padEnd( 34 ) + ` ${ t.mode === 'exclusive' ? 'exclusive' : 'shared   ' } pid ${ t.pid }${ t.seq !== undefined ? ` #${ t.seq }` : '' } "${ t.label }"${ where( t ) ? `  (${ where( t ) })` : '' }`;
	console.log( 'holding:' );
	if ( ! state.holders.length ) console.log( '  (nobody)' );
	for ( const h of state.holders ) console.log( `  ${ line( h ) }` );
	console.log( 'queue, in turn:' );
	if ( ! state.queue.length ) console.log( '  (empty)' );
	for ( const t of state.queue ) console.log( `  ${ line( t ) }` );
	return 0;

}

/** `impl` describes the file that runs and why the entry chose it, for `status`. */
export async function main( argv, { impl = `${ fileURLToPath( import.meta.url ) } v${ LOCK_VERSION }` } = {} ) {

	const [ command, ...rest ] = argv;
	const opt = ( name, fallback ) => {

		const i = rest.indexOf( '--' + name );
		const end = rest.indexOf( '--' );
		return i >= 0 && ( end < 0 || i < end ) ? rest[ i + 1 ] : fallback;

	};
	// without the fields kept for older copies
	const show = ( { levels, sharedFirst, capAt, priority, promoteAt, match, file, ...t } ) => ( { ...t, ...( match ? { match } : {} ) } );
	if ( command === 'status' ) {

		const owner = lockOwner();
		const now = Date.now();
		const table = readTable();
		const etas = new Map( estimateWaits( { now } ).queue.map( ( t ) => [ t.pid, t.eta ] ) );
		const queue = queueOrder( queued( now ) ).map( ( t ) => etas.has( t.pid ) ? { ...show( t ), eta: etas.get( t.pid ) } : show( t ) );
		// the exclusive requests in turn: the queue's, with an older copy's (no ticket) placed before
		// the first of them that asked later (those yield to it; earlier ones race it for the lock)
		const waiting = queue.filter( ( t ) => t.mode === 'exclusive' ).map( ( { eta, ...t } ) => t );
		for ( const { file, ...w } of untrackedWaiters().sort( ( a, b ) => Date.parse( a.start ) - Date.parse( b.start ) ) ) {

			const i = waiting.findIndex( ( t ) => ! t.olderCopy && Date.parse( t.start ) > Date.parse( w.start ) );
			waiting.splice( i < 0 ? waiting.length : i, 0, { ...w, olderCopy: true } );

		}
		const extra = { ...( waiting.length ? { waiting } : {} ), ...( queue.length ? { queue } : {} ) };
		const mine = levelOf( { ...requestInputs(), label: '' }, table, now );
		if ( owner?.mode === 'shared' ) {

			const { members, ...rest } = owner;
			const levelled = members.map( ( m ) => show( withLevel( m, table, now ) ) );
			const holders = levelled.filter( ( m ) => m.slot !== undefined ), unslotted = levelled.filter( ( m ) => m.slot === undefined );
			console.log( JSON.stringify( { ...rest, alive: alive( owner.pid ), dir: LOCK_DIR, impl, slots: { limit: slotLimit(), used: holders.length, holders, ...( unslotted.length ? { unslotted } : {} ) }, ...extra } ) );

		} else console.log( owner ? JSON.stringify( { ...( owner.unknown ? owner : show( withLevel( { ...owner, mode: 'exclusive' }, table, now ) ) ), alive: owner.pid ? alive( owner.pid ) : null, dir: LOCK_DIR, impl, ...extra } )
			: `free (${ LOCK_DIR }, ${ slotLimit() } shared slots; this shell's shared requests ${ mine.source === 'default' ? 'normal' : mine.level }, exclusive ones ${ mine.source === 'default' ? `low, normal after ${ AGE_MS / 60e3 } min` : mine.level }, ${ mine.source === 'table' ? `from the table's "${ mine.match }"` : mine.source === 'default' ? 'the defaults' : `from ${ mine.source }` }; runs ${ impl })${ Object.keys( extra ).length ? ` ${ JSON.stringify( extra ) }` : '' }` );
		return 0;

	}
	if ( command === 'eta' ) {

		const pid = Number( opt( 'pid', 0 ) );
		const flags = new Set( rest );
		const given = opt( 'level', opt( 'class', undefined ) );
		const request = pid ? null : { mode: flags.has( '--exclusive' ) || ! flags.has( '--shared' ) ? 'exclusive' : 'shared', label: opt( 'label', undefined ), ...( given !== undefined ? { level: parseLevel( given ) } : {} ) };
		if ( request && request.level === null ) throw new Error( `--level takes ${ LEVELS.join( ', ' ) } or 0-3` );
		const result = estimateWaits( { request } );
		const eta = pid ? result.queue.find( ( t ) => t.pid === pid )?.eta : result.request;
		if ( pid && ! eta ) throw new Error( `pid ${ pid } has no ticket in the queue (it holds the GPU, has not asked, or has gone)` );
		if ( flags.has( '--json' ) ) console.log( JSON.stringify( { now: result.now, ...( pid ? { pid } : { request } ), eta } ) );
		else {

			const basis = Object.entries( eta.basis ).map( ( [ k, n ] ) => `${ n } from the ${ k === 'log' ? 'log' : k === 'table' ? 'built-in table' : 'default per mode' }` ).join( ', ' );
			const what = pid ? `pid ${ pid } (${ result.queue.find( ( t ) => t.pid === pid ).level })` : `${ request.mode === 'exclusive' ? 'an' : 'a' } ${ request.mode } request now (${ eta.level } from ${ eta.source })`;
			console.log( `${ what }: estimated start in ${ etaText( eta ) }; ${ result.queue.length } queued, durations ${ basis || 'none needed' }` );

		}
		return 0;

	}
	if ( command === 'prio' ) return await prioCommand( rest, opt, show );
	if ( command === 'log' ) {

		const sinceText = opt( 'since', null );
		const by = opt( 'by', 'class' );
		if ( ! [ 'class', 'label' ].includes( by ) ) throw new Error( '--by takes class or label' );
		let events = readLockLog();
		if ( sinceText ) {

			const m = /^(\d+(?:\.\d+)?)(s|m|min|h|d)$/.exec( sinceText );
			if ( ! m ) throw new Error( '--since takes a duration such as 90s, 30m, 2h or 1d' );
			const from = Date.now() - Number( m[ 1 ] ) * { s: 1e3, m: 6e4, min: 6e4, h: 36e5, d: 864e5 }[ m[ 2 ] ];
			events = events.filter( ( e ) => Date.parse( e.t ) >= from );

		}
		const summary = summariseLockLog( events, { by, top: Number( opt( 'top', 5 ) ) } );
		if ( rest.includes( '--json' ) ) console.log( JSON.stringify( summary ) );
		else printLockLog( summary, { by, sinceText } );
		return 0;

	}
	if ( command === 'gpu' ) {

		const seconds = Number( opt( 'seconds', 3 ) );
		const [ utilisation, clients ] = await Promise.all( [ sampleGpuUtilisation( seconds ), gpuClients( seconds ) ] );
		console.log( JSON.stringify( { utilisation, clients } ) );
		return 0;

	}
	if ( command === 'run' ) {

		const split = rest.indexOf( '--' );
		const cmd = split >= 0 ? rest.slice( split + 1 ) : [];
		if ( cmd.length === 0 ) throw new Error( 'usage: node tools/kit/gpu-lock.mjs run [--shared] [--label name] [--timeout s] -- <command ...>' );
		const label = opt( 'label', cmd.join( ' ' ).slice( 0, 80 ) );
		const shared = ( split >= 0 ? rest.slice( 0, split ) : rest ).includes( '--shared' );
		const waited = await acquireGpuLock( label, { timeout: Number( opt( 'timeout', 0 ) ), shared } );
		if ( waited > 1000 ) console.error( `[gpu-lock ${ clock() }] acquired${ shared ? ' (shared)' : '' } after ${ ( waited / 1000 ).toFixed( 1 ) } s` );
		const child = spawn( ...appPolicy( cmd[ 0 ], cmd.slice( 1 ) ), { stdio: 'inherit', env: { ...process.env, [ `${ ENV }GPU_LOCK_HELD` ]: String( process.pid ), [ `${ ENV }GPU_LOCK_MODE` ]: shared ? 'shared' : 'exclusive' } } );
		for ( const signal of [ 'SIGINT', 'SIGTERM', 'SIGHUP' ] ) {

			process.removeAllListeners( signal );
			process.on( signal, () => child.kill( signal ) );

		}
		// (stopped for the user's play, the command stops too)
		process.on( 'exit', () => child.kill() );
		return await new Promise( ( resolve ) => {

			child.on( 'error', ( error ) => { console.error( error.message ); resolve( 127 ); } );
			child.on( 'exit', ( code, signal ) => resolve( code ?? ( signal ? 128 + ( os.constants.signals[ signal ] ?? 0 ) : 1 ) ) );

		} );

	}
	console.error( 'usage: node tools/kit/gpu-lock.mjs run [--shared] [--label name] [--timeout s] -- <command ...> | status | eta [--shared|--exclusive] [--level l] [--pid p] [--json] | prio [set <match> <level> [--for 90m] [--note text] | clear <match> | bump <pid|#ticket> <level>] | gpu [--seconds n] | log [--since 2h] [--by class|label] [--top n] [--json]' );
	return 2;

}

if ( process.argv[ 1 ] && path.resolve( process.argv[ 1 ] ) === fileURLToPath( import.meta.url ) ) {

	main( process.argv.slice( 2 ) ).then( ( code ) => {

		releaseGpuLock();
		process.exit( code );

	}, ( error ) => {

		console.error( error.message );
		releaseGpuLock();
		process.exit( 1 );

	} );

}
