// Captures a commit's anti-aliasing ground truth and measures a mode against it for the gates.
//
// It answers how an anti-aliasing mode compares with the ground truth, on the rest images and
// stepped clips of a plan, measured at one commit. The ground truth (capture-clip's `--aa gt`) is
// the commit's reference, captured once and shared by every label; each label's run captures and
// measures only its own mode. Captures go through tools/kit/parity/capture-clip.mjs, metrics
// through tools/kit/clip-metrics.py; tools/kit/gates.py and tools/kit/table.py read the result.
//
// Usage:
//   node tools/kit/parity/baseline.mjs --url <preview> --sha <sha> [options]
//   node tools/kit/parity/baseline.mjs --url <test> --sha <base> --label taa --ref-url <base preview>
//
// Options:
//   --url <url>              without --label, the commit's preview the ground truth is captured
//                            from; with it, the preview the label's side is captured from
//   --sha <sha>              the commit whose store the run uses (a short sha is resolved)
//   --root <dir>             the store's root; default artifacts/parity (`output.parity`)
//   --label <name>           the side under test (not `gt`); without it the run only makes the
//                            ground truth
//   --aa <mode>              the label's mode (off, taa, fsr3); default the label
//   --tiers <a,b>            default the reference tier, ultra
//   --only rest|clips        one kind of entry
//   --views <a,b>            views or groups of the views table
//   --clips <a,b>            clips or groups (a group only selects among the plan's clips)
//   --ref-url <url>          a preview of the commit, for its ground truth in a label's run
//   --jobs <n>               captures at once; default 2 (metrics: twice that, within half the CPUs)
//   --capture-only, --metrics-only  one half of the run
//   --thresholds <t.json>    add the gate verdicts and aggregates
//   --skip-existing          take an entry without a manifest, or of another key, as it is
//   --recapture-reference    capture the ground truth's entries afresh
//   --carry-from <A>         take the ground truth's entries over from commit A when carry.mjs allows it
//   --carry-url <url>        a preview of A, for what A's store lacks for the checks
//   --carry-recheck          run the carry checks' spot checks again
//   --size <W>x<H>[@<dpr>]   default 1728x1117@2
//   --q "<extra&query>"      added to every page's query
//   --runs <file.csv>, --task <name>  the run log (default the PARITY_RUNS variable)
//   --verbose                print the captures' output
//
// The plan is the clips table's BASELINE_PLAN (tools/kit/parity/tables.mjs): the rest images,
// whole frames and clips per tier. Rest images go through capture-clip.mjs as the one-frame clip
// `rest`, so their crops are cut exactly as a clip's. Without --views or --clips the run leaves out
// the entries on the views table's `special` views (the parked weathers): they are run only when
// named or asked for by `special`. --clips may also name a clip that is not a gate's (`--clips
// drs-steps`): its ground truth is kept the same way.
//
// Layout under <root>/<sha>/ (the store's wider layout: tools/kit/reference.mjs):
//   gt/<tier>/rest/<view>/                the ground truth (`--aa gt`: 64 jittered renders at rest, 32
//   gt/<tier>/clip/<clip>[@<view>]/       per clip frame; on another view than the clip's own:
//                                         @view), a capture-clip folder each; clips of more than 60
//                                         frames every 4th frame plus their dense runs (the clips
//                                         table's gtSampling)
//   <label>/<tier>/...                    the label's side, the same way (crops, clip.json, metrics/)
//   <label>/metrics.json                  every entry's metrics against the ground truth
//
// The ground truth's entries are references of the commit in the store (tools/kit/reference.mjs,
// each entry with its own manifest): reused when they match, waited for while another process
// captures them, else captured, saying why. They are captured from the commit's own preview only:
// --url without --label, --ref-url with it; a label's run without --ref-url reports the missing
// ones and skips their entries. --capture-only without a URL only reuses or waits for them, as
// capture-set.mjs --quick does.
//
// High's ground truth of each entry picks its own crop anchors; the other tiers' ground truth and
// every label take them (capture-clip `--anchors-from`), so every side frames the same subjects.
// aa=gt renders every tier, so each tier is measured against its own ground truth.
//
// --carry-from A clones a missing or stale ground-truth entry from commit A's store when
// tools/kit/parity/carry.mjs finds nothing between A and this sha that could change it, and A's
// entry has the key this run asks for; the manifest then says `carriedFrom`. An entry that may not
// carry is captured as without the option, and the log says which condition failed. The checks
// capture on this sha's preview.
//
// Thresholds (clip-metrics.py's header gives the rules): `aggregates` adds gates over a label's
// entries. { gate, prefix, crop, metric, views?, max, minShare, cap } passes when at least minShare
// of the entries under the key prefix (and in views, when given) have the crop's metric at most
// max, and none above cap. { gate, type: 'medianVector', prefix, metric, max, maxNative } bounds
// the length of the median signed shift (<metric>X, <metric>Y over every named crop of the
// entries): maxNative when no entry is upscaled, else max.
//
// Output: stdout, a line per capture and per entry's metrics, then a summary with the failures,
// console errors and aggregates. Each entry's folder holds its capture's `capture.log`. A partial
// run (--views, --clips, --only, --tiers) merges into an existing metrics.json: the entries it
// measured are replaced, the others stay. Wall times go into metrics.json and the run log.
//
// GPU lock and browser: each capture-clip.mjs takes a shared slot of the GPU lock for its clip and
// opens a headless page (docs/reference/gpu-lock.md); --metrics-only uses no GPU. The metrics run
// through `uv run --with numpy --with pillow --with scipy --with flip-evaluator`.
//
// Cost: a clip capture per entry and side, then clip-metrics per entry. Reused references cost a
// file read each.
//
// Exit codes: 0 every capture and metric done; 1 a capture or a metric failed, or a reference
// entry that is not stored, may not carry and has no URL to capture it from (before any capture);
// 2 usage, an unknown option or argument, or another error (an unknown tier, view or clip, no entry
// to do, the label `gt`, another --aa, --metrics-only without --label).
import '../help.mjs';
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, readFile, writeFile, appendFile, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { viewTable, clipTable } from './tables.mjs';
import { sampleGpuUtilisation } from '../gpu-lock.mjs';
import { ensureReference, clipKey, anchorsHash, checkServed } from '../reference.mjs';
import { planCarry } from './carry.mjs';
import { ROOT, outputDir } from '../root.mjs';
import PROJECT from '../../project.mjs';

const HERE = path.dirname( fileURLToPath( import.meta.url ) );
const TOOLS = path.join( ROOT, 'tools' );
const { VIEWS, viewNames, expandViews } = viewTable;
const { CLIPS, CLIP_GROUPS, clipNames, gtSampling } = clipTable;

// the entries per tier: { tier: { rest: [ view ], full: [ view ], clips: [ [ clip, view | null ] ] } }
const PLAN = clipTable.BASELINE_PLAN;

// ------------------------------------------------------------------ options

const FLAGS = new Set( [ 'metrics-only', 'capture-only', 'skip-existing', 'recapture-reference', 'verbose', 'carry-recheck' ] );
const KNOWN = [ 'url', 'ref-url', 'sha', 'root', 'label', 'aa', 'tiers', 'only', 'views', 'clips', 'jobs', 'thresholds', 'runs', 'task', 'size', 'q', 'carry-from', 'carry-url', ...FLAGS ];

// the ground truth's folder under <root>/<sha>/, and the modes a label can measure against it
const GT = 'gt';
const MODES = [ 'off', 'taa', 'fsr3' ];

function parse( argv ) {

	const o = {};
	for ( let i = 0; i < argv.length; i ++ ) {

		const a = argv[ i ];
		if ( ! a.startsWith( '--' ) ) throw new Error( `unexpected argument ${ a }` );
		const k = a.slice( 2 );
		if ( ! KNOWN.includes( k ) ) throw new Error( `unknown option --${ k }` );
		o[ k ] = FLAGS.has( k ) ? true : argv[ ++ i ];

	}
	return o;

}

/** The entries of the plan for the options: { tier, kind, name, clip, view, key, dir }. */
export function entries( o ) {

	const tiers = ( o.tiers ?? PROJECT.quality ).split( ',' );
	const views = o.views ? new Set( expandViews( o.views ) ) : null;
	// a clip group only selects among the plan's clips; a clip named beyond them is added below
	const clipItems = o.clips ? o.clips.split( ',' ).filter( Boolean ) : null;
	const named = clipItems ? clipItems.filter( ( c ) => ! CLIP_GROUPS.includes( c ) ) : null;
	const clips = clipItems ? new Set( [ ...named, ...clipItems.filter( ( c ) => CLIP_GROUPS.includes( c ) ).flatMap( ( g ) => clipNames( g ) ) ] ) : null;
	// the views table's `special` views, run only when asked for
	const parked = new Set( viewNames( 'special' ) );
	const out = [];
	for ( const tier of tiers ) {

		const plan = PLAN[ tier ];
		if ( ! plan ) throw new Error( `unknown tier ${ tier }` );
		if ( o.only !== 'clips' ) for ( const view of plan.rest ) {

			if ( views ? ! views.has( view ) : parked.has( view ) ) continue;
			out.push( { tier, kind: 'rest', name: view, clip: 'rest', view, full: plan.full.includes( view ), key: `${ tier }/rest/${ view }` } );

		}
		if ( o.only !== 'rest' ) for ( const [ clip, view ] of plan.clips ) {

			const name = view ? `${ clip }@${ view }` : clip;
			if ( clips ? ! clips.has( name ) && ! clips.has( clip ) : parked.has( view ?? CLIPS[ clip ].view ) ) continue;
			out.push( { tier, kind: 'clip', name, clip, view: view ?? CLIPS[ clip ].view, full: false, key: `${ tier }/clip/${ name }` } );

		}
		// clips named with --clips beyond the gates' (a task's own clip, such as drs-steps): its
		// ground truth is a reference of the merge-base like the gates'
		if ( o.only !== 'rest' && named ) for ( const name of named ) {

			if ( out.some( ( e ) => e.tier === tier && e.kind === 'clip' && ( e.name === name || e.clip === name ) ) ) continue;
			const [ clip, view ] = name.split( '@' );
			if ( ! CLIPS[ clip ] ) throw new Error( `unknown clip ${ clip }` );
			out.push( { tier, kind: 'clip', name, clip, view: view ?? CLIPS[ clip ].view, full: false, key: `${ tier }/clip/${ name }` } );

		}

	}
	return out;

}

const entryDir = ( root, label, e ) => path.join( root, label, e.tier, e.kind, e.name );

// ------------------------------------------------------------------ processes

function run( cmd, args, { log, verbose } = {} ) {

	return new Promise( ( resolve ) => {

		const child = spawn( cmd, args, { stdio: [ 'ignore', 'pipe', 'pipe' ], env: process.env } );
		let out = '';
		child.stdout.on( 'data', ( d ) => { out += d; if ( verbose ) process.stdout.write( d ); } );
		child.stderr.on( 'data', ( d ) => { out += d; if ( verbose ) process.stderr.write( d ); } );
		child.on( 'close', async ( code ) => {

			if ( log ) await writeFile( log, out );
			resolve( { code, out } );

		} );

	} );

}

async function pool( jobs, n, fn ) {

	const queue = jobs.slice(), results = [];
	await Promise.all( Array.from( { length: Math.max( 1, n ) }, async () => {

		while ( queue.length ) { const j = queue.shift(); results.push( await fn( j ) ); }

	} ) );
	return results;

}

// ------------------------------------------------------------------ capture

// reference entries the run could not use (stale, missing, failed): metrics skip them
const unusable = new Map();

async function capture( o, list, root ) {

	const label = o.label, aa = o.aa;
	const size = o.size ?? '1728x1117@2';
	const common = [ ...( o.size ? [ '--size', o.size ] : [] ), ...( o.q ? [ '--q', o.q ] : [] ),
		...( o.runs ? [ '--runs', o.runs ] : [] ), ...( o.task ? [ '--task', o.task ] : [] ) ];
	// where the ground truth is captured from: it is the merge-base's, so --url without a label or
	// --ref-url, never a test build's
	const refUrl = o[ 'ref-url' ] ?? ( label ? null : o.url );
	let served = null;
	const checkRefServed = () => { served ??= checkServed( refUrl, o.sha ); };
	const clipArgs = ( url, side, e, mode, dir, extra ) => [ path.join( HERE, 'capture-clip.mjs' ), `${ side }-${ e.tier }-${ e.name }`, '--url', url, ...common,
		'--clip', e.clip, '--view', e.view, '--quality', e.tier, '--aa', mode, '--out', dir, ...( e.full ? [ '--full', '0' ] : [] ), ...extra ];
	// every entry's ground truth (high's with its own anchors, the other tiers' with high's) and,
	// with a label, the side under test with high's ground-truth anchors
	const jobs = [];
	for ( const e of list ) {

		const highAnchors = path.join( entryDir( root, GT, e.tier === PROJECT.quality ? e : { ...e, tier: PROJECT.quality } ), 'clip.json' );
		jobs.push( { e, side: GT, store: true, mode: 'gt', dir: entryDir( root, GT, e ), needs: e.tier === PROJECT.quality ? null : highAnchors, sampling: gtSampling( CLIPS[ e.clip ] ) } );
		if ( label ) jobs.push( { e, side: label, mode: aa, dir: entryDir( root, label, e ), needs: highAnchors } );

	}
	// carry-over from an earlier commit: decided once for the run's reference entries
	let carry = null;
	if ( o[ 'carry-from' ] && ! o[ 'recapture-reference' ] ) {

		carry = await planCarry( { from: o[ 'carry-from' ], to: o.sha, storeRoot: path.dirname( root ), targets: jobs.filter( ( j ) => j.store ).map( ( j ) => ( { side: j.side, e: j.e } ) ),
			url: refUrl, fromUrl: o[ 'carry-url' ], size: o.size, q: o.q, jobs: o.jobs, recheck: o[ 'carry-recheck' ] } );

	}
	// a reference entry that is not stored, may not carry and has no URL to capture it from fails
	// its job only after every other capture: fail the run here instead, before any capture
	if ( carry ) {

		const missing = jobs.filter( ( j ) => j.store && ! refUrl && ! existsSync( path.join( j.dir, 'complete.json' ) ) )
			.map( ( j ) => ( { j, c: carry.allows( j.side, j.e ) } ) ).filter( ( { c } ) => ! c.ok );
		if ( missing.length ) {

			for ( const { j, c } of missing ) console.error( `${ j.side } ${ j.e.key }: not carried (${ c.why }) and no reference URL to capture it from` );
			console.error( `${ missing.length } reference entries have no source: pass --ref-url <a preview of ${ o.sha.slice( 0, 12 ) }>; nothing was captured` );
			process.exit( 1 );

		}

	}
	const done = [];
	// a job whose anchors another job of this run writes (a lower tier's, high's of the same view)
	// waits for it; the queue puts high first, so the writer has started by then
	const writers = new Map();
	for ( const j of jobs ) {

		let resolve;
		const promise = new Promise( ( r ) => { resolve = r; } );
		writers.set( path.join( j.dir, 'clip.json' ), { promise, resolve } );

	}
	const report = ( j, code, t0, out, extra = '' ) => {

		// on a failure the first line naming an error (the last line is often only node's version,
		// and a thrown error's dump ends in `name: 'Error'`), else the first line
		const lines = ( out ?? '' ).trim().split( '\n' ).filter( ( l ) => l.trim() );
		const line = code ? ( lines.find( ( l ) => /Error:|ERR_|error:|failed/i.test( l ) ) ?? lines[ 0 ] ?? '' ) : '';
		console.log( `${ code ? 'FAIL' : 'ok  ' } ${ j.side } ${ j.e.key } ${ ( ( Date.now() - t0 ) / 1000 ).toFixed( 0 ) } s${ extra }${ code ? ': ' + line + ' (' + path.join( j.dir, 'capture.log' ) + ')' : '' }` );

	};
	const one = async ( j ) => {

		const finish = ( r ) => { done.push( r ); writers.get( path.join( j.dir, 'clip.json' ) ).resolve(); };
		if ( j.needs && writers.has( j.needs ) ) await writers.get( j.needs ).promise;
		if ( j.needs && ( ! existsSync( j.needs ) || unusable.has( path.dirname( j.needs ) ) ) ) {

			console.log( `skip ${ j.side } ${ j.e.key }: no ground-truth anchors (${ j.needs }${ unusable.has( path.dirname( j.needs ) ) ? ': ' + unusable.get( path.dirname( j.needs ) ) : '' })` );
			if ( j.store ) unusable.set( j.dir, 'no ground-truth anchors' );
			finish( { ...j, code: 2 } );
			return;

		}
		const t0 = Date.now();
		if ( j.store ) {

			// a reference entry (reference.mjs): reused, waited for, or captured from the reference's URL
			const extra = [ ...( j.sampling.every > 1 ? [ '--every', String( j.sampling.every ) ] : [] ),
				...( j.sampling.dense.length ? [ '--dense', j.sampling.dense.map( ( r ) => r.join( '-' ) ).join( ',' ) ] : [] ),
				...( j.needs ? [ '--anchors-from', j.needs ] : [] ) ];
			const { key, files } = await clipKey( { tier: j.e.tier, aa: j.mode, size, q: o.q ?? null, clip: j.e.clip, view: j.e.view, full: j.e.full,
				every: j.sampling.every, dense: j.sampling.dense, anchors: j.needs ? anchorsHash( j.needs ) : null } );
			let out = '';
			const carried = carry?.allows( j.side, j.e );
			const url = refUrl;
			const r = await ensureReference( {
				dir: j.dir, kind: 'clip', key, files, url: url ?? ( carried?.ok ? `carry:${ carry.from }` : null ), acceptStale: o[ 'skip-existing' ], force: o[ 'recapture-reference' ],
				label: `baseline ${ o.task ?? '' } ${ j.side } ${ j.e.key }`, ...( carried?.ok ? { via: `by carrying it over from ${ carry.from.slice( 0, 12 ) }` } : {} ),
				capture: async ( todo, dir ) => {

					if ( carried?.ok ) {

						const c = carry.carryEntry( j.side, j.e, key, dir );
						if ( c.coverage ) return { coverage: c.coverage, failed: 0, manifest: c.manifest };
						console.log( `${ j.side } ${ j.e.key }: not carried (${ c.why })${ url ? '; capturing it' : '' }` );
						if ( ! url ) return { coverage: null, failed: 1, error: `not carried (${ c.why }) and no reference URL to capture it from` };

					} else if ( carried ) console.log( `${ j.side } ${ j.e.key }: not carried (${ carried.why })` );
					checkRefServed();
					const c = await run( process.execPath, clipArgs( refUrl, j.side, j.e, j.mode, dir, extra ), { log: path.join( dir, 'capture.log' ), verbose: o.verbose } );
					out = c.out;
					return { coverage: c.code === 0 && existsSync( path.join( dir, 'clip.json' ) ) ? { captured: true } : null, failed: c.code ? 1 : 0 };

				},
			} );
			const ok = [ 'reused', 'waited', 'captured', 'carried' ].includes( r.status );
			if ( ! ok ) unusable.set( j.dir, r.reason ?? r.status );
			if ( r.status === 'unavailable' ) console.log( `skip ${ j.side } ${ j.e.key }: the reference must be captured (${ r.reason })${ refUrl ? '' : `: pass --ref-url <a preview of ${ o.sha.slice( 0, 12 ) }>` }` );
			else report( j, ok ? 0 : 1, t0, out || r.error, ` (reference ${ r.status }${ r.stale ? ', stale: ' + r.stale : '' })` );
			finish( { ...j, code: ok ? 0 : r.status === 'unavailable' ? 2 : 1, reference: r.status } );
			return;

		}
		if ( o[ 'skip-existing' ] && existsSync( path.join( j.dir, 'clip.json' ) ) ) { finish( { ...j, code: 0, skipped: true } ); return; }
		await rm( j.dir, { recursive: true, force: true } );
		await mkdir( j.dir, { recursive: true } );
		const r = await run( process.execPath, clipArgs( o.url, j.side, j.e, j.mode, j.dir, [ '--anchors-from', j.needs ] ), { log: path.join( j.dir, 'capture.log' ), verbose: o.verbose } );
		report( j, r.code, t0, r.out );
		finish( { ...j, code: r.code } );

	};
	// high's ground truth first: every other job takes its anchors, and waits for it while it runs
	const first = ( j ) => j.side === GT && j.e.tier === PROJECT.quality ? 0 : 1;
	await pool( jobs.sort( ( a, b ) => first( a ) - first( b ) ), Number( o.jobs ?? 2 ), one );
	return done;

}

// ------------------------------------------------------------------ metrics

async function metrics( o, list, root ) {

	const label = o.label, out = { sha: o.sha, label, aa: o.aa, created: new Date().toISOString(), entries: {}, failures: [] };
	const python = [ 'run', '--with', 'numpy', '--with', 'pillow', '--with', 'scipy', '--with', 'flip-evaluator', 'python', '-I', path.join( TOOLS, 'kit', 'clip-metrics.py' ) ];
	await pool( list, Math.min( Number( o.jobs ?? 2 ) * 2, Math.max( 1, os.cpus().length >> 1 ) ), async ( e ) => {

		const test = entryDir( root, label, e ), gt = entryDir( root, GT, e );
		if ( unusable.has( gt ) ) { out.failures.push( `${ e.key }: reference ${ path.relative( root, gt ) } unusable (${ unusable.get( gt ) })` ); return; }
		if ( ! existsSync( path.join( test, 'clip.json' ) ) || ! existsSync( path.join( gt, 'clip.json' ) ) ) {

			out.failures.push( `${ e.key }: missing captures` );
			return;

		}
		const args = [ ...python, '--test', test, '--gt', gt, '--out', path.join( test, 'metrics' ), '--key', e.key,
			...( e.full ? [ '--crops', [ ...cropNames( gt ), 'full' ].join( ',' ) ] : [] ),
			...( o.thresholds ? [ '--thresholds', o.thresholds ] : [] ) ];
		const t0 = Date.now();
		const r = await run( 'uv', args, { log: path.join( test, 'metrics.log' ) } );
		const file = path.join( test, 'metrics', 'metrics.json' );
		if ( ! existsSync( file ) ) { out.failures.push( `${ e.key }: clip-metrics failed (${ r.out.trim().split( '\n' ).pop() })` ); return; }
		const m = JSON.parse( await readFile( file, 'utf8' ) );
		// the console gate (IQ-console): errors, page errors and WebGPU validation messages in the capture
		const testClip = JSON.parse( await readFile( path.join( test, 'clip.json' ), 'utf8' ) );
		const logged = testClip.errors ?? [];
		const consoleErrors = logged.filter( ( l ) => /^(error|pageerror):/.test( l ) || /validation|GPUValidationError/i.test( l ) );
		// upscaled: the render is smaller than the canvas (FSR 1, EASU or TAA bring it up), which
		// sets the alignment bound (aggregates)
		const vp = testClip.viewport, render = testClip.boxes?.[ 0 ]?.render;
		const upscaled = vp && render ? render[ 0 ] < Math.round( vp.width * vp.deviceScaleFactor ) : null;
		out.entries[ e.key ] = { tier: e.tier, kind: e.kind, clip: e.clip, view: e.view, metric: m.metric, gates: m.gates ?? null, console: consoleErrors, upscaled,
			crops: Object.fromEntries( Object.entries( m.crops ).map( ( [ c, v ] ) => [ c, v.missing ? v : { frames: v.frames, gtFrames: v.gtFrames, size: v.size, test: v.test, gtOwn: v.gtOwn, verdict: v.verdict } ] ) ) };
		console.log( `metrics ${ e.key } ${ ( ( Date.now() - t0 ) / 1000 ).toFixed( 0 ) } s${ m.gates ? ` (${ m.gates.failed } gates failed)` : '' }` );

	} );
	return out;

}

function cropNames( dir ) {

	try {

		const clip = JSON.parse( readFileSync( path.join( dir, 'clip.json' ), 'utf8' ) );
		return Object.entries( clip.anchors ).filter( ( [ , a ] ) => a.world ).map( ( [ n ] ) => n );

	} catch { return []; }

}


/** Aggregate gates over entries (thresholds.json `aggregates`, the header): a share of views whose
 * metric is within a bound, or (`medianVector`) the length of the median signed shift (per component) over every named crop
 * of the entries against a bound, `maxNative` when no entry is upscaled, else `max`: a jitter or
 * reprojection bias moves every crop the same way, while an upscaler's content-dependent offsets
 * (up to half a pixel on single crops of the lower tiers) do not move the median. */
function aggregates( thresholds, result ) {

	const out = [];
	for ( const g of thresholds?.aggregates ?? [] ) {

		if ( g.type === 'medianVector' ) {

			const xs = [], ys = [];
			let upscaled = false;
			for ( const [ key, e ] of Object.entries( result.entries ) ) {

				if ( ! key.startsWith( g.prefix ) ) continue;
				if ( e.upscaled !== false ) upscaled = true;
				for ( const [ crop, c ] of Object.entries( e.crops ) ) {

					if ( crop === 'full' || c.missing ) continue;
					const x = c.test?.[ g.metric + 'X' ], y = c.test?.[ g.metric + 'Y' ];
					if ( typeof x === 'number' && typeof y === 'number' ) { xs.push( x ); ys.push( y ); }

				}

			}
			const median = ( a ) => { const b = a.slice().sort( ( p, q ) => p - q ), h = b.length >> 1; return b.length % 2 ? b[ h ] : ( b[ h - 1 ] + b[ h ] ) / 2; };
			const worst = xs.length ? Math.hypot( median( xs ), median( ys ) ) : 0;
			if ( ! xs.length ) continue;
			const bound = upscaled ? g.max : g.maxNative;
			out.push( { gate: g.gate, prefix: g.prefix, views: xs.length, passing: null, worst, bound, upscaled, verdict: worst <= bound + 1e-12 ? 'PASS' : 'FAIL' } );
			continue;

		}

		const rows = [];
		for ( const [ key, e ] of Object.entries( result.entries ) ) {

			if ( ! key.startsWith( g.prefix ) ) continue;
			if ( g.views && ! g.views.includes( e.view ) ) continue;
			const c = e.crops[ g.crop ];
			if ( ! c || c.missing ) continue;
			const t = c.test?.[ g.metric ];
			if ( typeof t !== 'number' ) continue;
			rows.push( { key, value: t } );

		}
		const passing = rows.filter( ( r ) => r.value <= g.max + 1e-12 ).length;
		const worst = rows.length ? Math.max( ...rows.map( ( r ) => r.value ) ) : null;
		const ok = rows.length > 0 && passing >= Math.ceil( g.minShare * rows.length ) && worst <= g.cap + 1e-12;
		out.push( { gate: g.gate, views: rows.length, passing, worst, verdict: rows.length ? ( ok ? 'PASS' : 'FAIL' ) : null } );

	}
	return out;

}

// ------------------------------------------------------------------ main

async function logRun( o, started, captures, failed, out, what, contended ) {

	const runs = o.runs ?? process.env.PARITY_RUNS;
	if ( ! runs ) return;
	const header = 'date,task,procedure,sha,wall_min,contended,captures,failed,out\n';
	const line = [ new Date( started ).toISOString(), o.task ?? '', `baseline ${ what } ${ o.label ? `${ o.label } ${ o.aa }` : 'gt' } ${ ( o.tiers ?? PROJECT.quality ).replace( /,/g, '+' ) }${ o.only ? ' ' + o.only : '' }${ o.views ? ' views=' + o.views.replace( /,/g, ' ' ) : '' }${ o.clips ? ' clips=' + o.clips.replace( /,/g, ' ' ) : '' }`, o.sha,
		( ( Date.now() - started ) / 60000 ).toFixed( 2 ), contended, String( captures ), String( failed ), out ].join( ',' ) + '\n';
	await mkdir( path.dirname( path.resolve( runs ) ), { recursive: true } );
	await appendFile( runs, existsSync( runs ) ? line : header + line );

}

async function main() {

	const o = parse( process.argv.slice( 2 ) );
	// (--capture-only without --url only reuses or waits for the ground truth: capture-set --quick)
	if ( ! o.sha || ( o.label && ! o.url && ! o[ 'metrics-only' ] ) || ( ! o.label && ! o.url && ! o[ 'capture-only' ] ) ) {

		console.error( 'usage: baseline.mjs --url U --sha SHA [--label L] [options] (see the file header)' );
		process.exit( 2 );

	}
	if ( o.label === GT ) throw new Error( `the label ${ GT } is the ground truth's folder: name the side under test otherwise` );
	if ( ! o.label && o[ 'metrics-only' ] ) throw new Error( '--metrics-only measures a label: give --label' );
	if ( o.label ) o.aa ??= o.label;
	if ( o.label && ! MODES.includes( o.aa ) ) throw new Error( `--aa is one of ${ MODES.join( ', ' ) } (default the label), not ${ o.aa }` );
	// the full sha, so every task meets in one directory whichever form it was given
	try { o.sha = execFileSync( 'git', [ 'rev-parse', '--verify', '--quiet', `${ o.sha }^{commit}` ], { cwd: TOOLS, encoding: 'utf8' } ).trim() || o.sha; } catch { /* not a commit here: kept as given */ }
	const root = path.resolve( o.root ?? outputDir( ROOT, 'parity' ), o.sha );
	const list = entries( o );
	if ( ! list.length ) throw new Error( 'nothing to do: no entry matches --tiers, --views, --clips and --only' );
	for ( const e of list ) if ( ! VIEWS[ e.view ] ) throw new Error( `unknown view ${ e.view }` );
	const started = Date.now();
	// contended: the GPU busy before the captures start (their own load would count later); a
	// metrics-only run uses no GPU
	let contended = 'n';
	if ( ! o[ 'metrics-only' ] ) {

		const busy = await sampleGpuUtilisation( 2 );
		contended = busy === null ? '?' : busy.mean > 15 ? 'y' : 'n';
		if ( contended === 'y' ) console.log( `the GPU is ${ busy.mean } % busy before the captures: the run is logged as contended` );

	}
	let captured = [];
	if ( ! o[ 'metrics-only' ] ) captured = await capture( o, list, root );
	const captureMinutes = ( Date.now() - started ) / 60000;
	if ( o[ 'capture-only' ] || ! o.label ) {

		const failed = captured.filter( ( c ) => c.code );
		console.log( `captured ${ captured.length - failed.length } of ${ captured.length } in ${ captureMinutes.toFixed( 1 ) } min${ failed.length ? '; failed: ' + failed.map( ( c ) => `${ c.side } ${ c.e.key }` ).join( ', ' ) : '' }` );
		await logRun( o, started, captured.length, failed.length, path.join( root, o.label ?? GT ), 'capture', contended );
		if ( failed.length ) process.exitCode = 1;
		return;

	}
	const t1 = Date.now();
	const thresholds = o.thresholds ? JSON.parse( await readFile( o.thresholds, 'utf8' ) ) : null;
	const result = await metrics( o, list, root );
	result.wall = { captureMinutes, metricsMinutes: ( Date.now() - t1 ) / 60000, captures: captured.length, failedCaptures: captured.filter( ( c ) => c.code ).map( ( c ) => `${ c.side } ${ c.e.key }` ) };
	// a partial run (some views or clips) merges into the existing file: the entries and failures it
	// did not measure stay, those it measured are replaced
	const file = path.join( root, o.label, 'metrics.json' );
	if ( existsSync( file ) && ( o.views || o.clips || o.only || o.tiers ) ) {

		const old = JSON.parse( await readFile( file, 'utf8' ) );
		const measured = new Set( list.map( ( e ) => e.key ) );
		result.entries = { ...old.entries, ...result.entries };
		result.failures = [ ...( old.failures ?? [] ).filter( ( f ) => ! measured.has( f.split( ':' )[ 0 ] ) ), ...result.failures ];
		result.wall.previous = old.wall;

	}
	result.entries = Object.fromEntries( Object.entries( result.entries ).sort( ( [ a ], [ b ] ) => a < b ? - 1 : 1 ) );
	// the aggregates over every entry of the file, merged ones included
	result.aggregates = aggregates( thresholds, result );
	await mkdir( path.dirname( file ), { recursive: true } );
	await writeFile( file, JSON.stringify( result, null, 1 ) );
	const minutes = ( Date.now() - started ) / 60000;
	console.log( `${ file }: ${ Object.keys( result.entries ).length } entries, ${ result.failures.length } failures, ${ minutes.toFixed( 1 ) } min (capture ${ captureMinutes.toFixed( 1 ) })` );
	for ( const f of [ ...result.wall.failedCaptures.map( ( c ) => `capture failed: ${ c }` ), ...result.failures ] ) console.log( '  ' + f );
	const noisy = Object.entries( result.entries ).filter( ( [ , e ] ) => e.console?.length );
	if ( noisy.length ) console.log( `  console errors in ${ noisy.length } entries: ${ noisy.map( ( [ k, e ] ) => `${ k } (${ e.console.length })` ).join( ', ' ) }` );
	for ( const a of result.aggregates ) console.log( a.bound === undefined ? `  aggregate ${ a.gate }: ${ a.verdict } (${ a.passing }/${ a.views }, worst ${ a.worst?.toFixed( 3 ) ?? '-' })`
		: `  aggregate ${ a.gate } ${ a.prefix }: ${ a.verdict } (median offset ${ a.worst.toFixed( 4 ) } px over ${ a.views } crops, bound ${ a.bound }${ a.upscaled ? ', upscaled' : ', native' })` );
	await logRun( o, started, captured.length, result.wall.failedCaptures.length + result.failures.length, path.join( root, o.label ), o[ 'metrics-only' ] ? 'metrics' : 'capture+metrics', contended );
	if ( result.wall.failedCaptures.length || result.failures.length ) process.exitCode = 1;

}

if ( process.argv[ 1 ] && path.resolve( process.argv[ 1 ] ) === fileURLToPath( import.meta.url ) ) main().catch( ( e ) => { console.error( e.message ?? e ); process.exit( 2 ); } );
