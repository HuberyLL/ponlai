// Checks the exact scene jump: a view reached by a jump within one page must be the frame a fresh load of it draws.
//
// After `__PONLAI__.establishScene( query )` (packages/render/assemble/SceneJump.ts, where its
// contract is written) and one rendered frame, the paused frame must show no visible difference
// (tools/kit/tolerance.py) from the one a fresh load of the view's query draws. It is the
// regression probe for anything that adds state a jump must clear (ARCHITECTURE.md, rule 4). It
// captures the parity views both ways, in the layout of tools/kit/parity/capture-set.mjs.
//
// Usage:
//   node tools/island/verify-scene-jump.mjs <baseUrl> <outDir> --check <root>/<sha>/<set> [options]
//   node tools/island/verify-scene-jump.mjs <baseUrl> <outDir> [--fresh | --legacy] [--retune]
//       [--views parity|taa|all|normal|special|a,b,c] [--view "name:query[::js]"]...
//       [--order list|reverse] [--from <view or query>]... [--between <view or query>]...
//       [--suffix .repeat] [--quality ultra] [--aa mode] [--q "extra&query"] [--size 1920x1080@1]
//       [--frames n] [--stable-* ...] [--profile dir] [--timeout 240000]
//
// Options:
//   --check <set>        the whole check in one command, against the reference store (below)
//   --fresh              one fresh page load per view instead of one page for the list
//   --legacy             jumps as builds before the exact jump could (below)
//   --retune             rebakes the sky on every scene visited and checks it comes back (below)
//   --views a,b          view names and groups, mixed (all; with only --view, just the ad-hoc views)
//   --view name:q[::js]  an ad-hoc view, repeatable, with capture-set's syntax (tools/kit/parity/adhoc.mjs)
//   --order o            list or reverse (list)
//   --from v|query       a scene visited before the list without capturing it, repeatable
//   --between v|query    a scene visited before each view, repeatable
//   --suffix s           appended to every file name (none; `.repeat` for the second set)
//   --quality q          the tier (the reference, ultra)
//   --aa mode            the anti-aliasing mode (the tier's)
//   --q query            extra query options (none)
//   --size WxH@dpr       the viewport (1920x1080@1)
//   --frames n           n rendered frames after the evals instead of the stability rule
//   --stable-min, --stable-every, --stable-repeats, --stable-tolerance, --stable-patience, --stable-cap
//                        the stability rule, as tools/kit/capture.mjs's
//   --profile dir        the persistent browser profile (artifacts/.capture-profiles/scene-jump)
//   --timeout ms         each wait in the page (240000)
//
// The jump side. One page for the whole list: it loads the first scene (the first --from, else the
// first view), visits each --from scene in turn without capturing it (a view's name, or a query of
// its own such as "weather=storm&preset=noon&t=5"), then jumps to each view in --order, each after
// the --between scenes if any. A view's query is the common part `debug&paused&t=12&quality=<q>`,
// then its own. Only load-time options need a new page (quality, aa, size and dpr), so the views
// must share theirs (establishScene refuses the others). --fresh loads a new page in the same
// browser per view instead.
//
// Ad-hoc views follow --views's in the list, so a new scene option is checked as `--views
// island-fair-noon --view approach-half:approach=0.5`, not pieced together from --q and --from
// (tools/kit/parity/adhoc.mjs's header has the rules).
//
// --check: the fresh side is the reference store's set of the commit, a fresh page per view, so the
// jump is compared with fresh loads, never with itself; a stored set whose key is not `pages:
// 'view'` is refused. A stored set is reused, else capture-set captures it in parallel; the URL
// must serve that commit. The two jump orders (the list, and the reverse with `--suffix .repeat`)
// then run at once as two child processes, each with its own browser profile (<profile> and
// <profile>-reverse) and leased slot, and diff-set.py judges them (--temporal). By hand: --fresh,
// --fresh --suffix .repeat (the reference's A/A), the list, the reverse with --suffix .repeat, then
// `uv run --with numpy --with pillow tools/kit/diff-set.py <ref> <test> --temporal`.
//
// --legacy jumps with establishScene's options only (weather, preset or hour, time) and resets the
// camera to the island view. --retune rebakes the sky on every scene visited, before readiness,
// through each path a retune takes: `refreshEnvironment()`, a tunable the bake reads set and set
// back through `tune.set`, and the haze over the sky switched off and on as the GUI switches it.
// The page must still draw the fresh load's frame; after each round trip the sky's irradiance must
// be the page's own bit for bit, and the switch must change it, else the view fails (the readings
// in the capture's JSON as `ready.retune`).
//
// Readiness is capture.mjs's (tools/kit/capture-browser.mjs, "Readiness by stability"). A page
// still changing at the cap is captured anyway and printed as unstable. A fixed wait settles pages
// off their settled image under GPU load, so --frames keeps that rule only by request. One browser
// per profile at a time.
//
// Output: <outDir>/<view><suffix>.png and .json (the page's diagnostics, the crop anchors, the
// scene it was reached from, `ready`: the readiness record, as capture.mjs's); with
// --check also <outDir>/diff.txt and diff/. stdout: a line per view and a closing line with the run's time and how
// much of it went to waiting for the GPU lock (with --check: PASS or FAIL).
//
// GPU lock and browser: it takes the GPU lock itself, shared (docs/reference/gpu-lock.md), leased
// per view: given up at a view boundary for a waiter ranked before it. Headless browser pages of
// its own; no server (it needs one serving the commit).
//
// Cost: a jump is a fraction of a fresh load's time (about a third, on an unshared GPU); --check adds
// the fresh side when the store lacks it, and runs both jump orders at once.
//
// Exit codes: 0 every view captured (with --check: the diff passed); 1 a page error or a failed
// retune (with --check: a jump page failed, else diff-set.py's own code); 2 bad usage, or with --check
// a reference set that failed or is not made of fresh loads.
import '../kit/help.mjs';
import { chromium } from '../kit/gentle-pages.mjs';
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { leaseGpuLock, releaseGpuLock } from '../kit/gpu-lock.mjs';
import { waitForScene, waitForSettled, waitForStable, stableOptions, stopLoop } from '../kit/capture-browser.mjs';
import { viewTable } from '../kit/parity/tables.mjs';
import { selectViews, viewQuery } from '../kit/parity/adhoc.mjs';
import { ROOT } from '../kit/root.mjs';
import { reviewUrl } from '../kit/page-query.mjs';
import PROJECT from '../project.mjs';
import { DEFAULT_QUALITY } from '../../packages/render/QualityTiers.ts';

const { VIEWS, viewEval } = viewTable;

const argv = process.argv.slice( 2 );
const flags = new Set( [ 'fresh', 'legacy', 'retune' ] );
const options = {}, positional = [], from = [], between = [], adhoc = [];
for ( let i = 0; i < argv.length; i ++ ) {

	if ( ! argv[ i ].startsWith( '--' ) ) { positional.push( argv[ i ] ); continue; }
	const k = argv[ i ].slice( 2 );
	if ( flags.has( k ) ) options[ k ] = true;
	else if ( k === 'from' ) from.push( argv[ ++ i ] );
	else if ( k === 'between' ) between.push( argv[ ++ i ] );
	else if ( k === 'view' ) adhoc.push( argv[ ++ i ] );
	else options[ k ] = argv[ ++ i ];

}
const known = [ 'fresh', 'legacy', 'retune', 'check', 'views', 'order', 'suffix', 'quality', 'aa', 'q', 'size', 'frames', 'profile', 'timeout',
	'stable-min', 'stable-every', 'stable-repeats', 'stable-tolerance', 'stable-patience', 'stable-cap' ];
const unknown = Object.keys( options ).filter( ( k ) => ! known.includes( k ) );
if ( positional.length !== 2 || unknown.length ) {

	console.error( unknown.length ? `unknown option --${ unknown[ 0 ] }` : 'usage: verify-scene-jump.mjs <baseUrl> <outDir> [options] (see the file header)' );
	process.exit( 2 );

}
let [ base, outDir ] = positional;
if ( ! base.endsWith( '/' ) && ! base.includes( '?' ) ) base += '/';
outDir = path.resolve( outDir );
let views;
try { views = selectViews( { views: options.views ?? ( adhoc.length ? undefined : 'all' ), view: adhoc } ); } catch ( error ) { console.error( error.message ); process.exit( 2 ); }
const listed = [ ...views ];
if ( options.order === 'reverse' ) views.reverse();
const size = ( options.size ?? PROJECT.size ).match( /^(\d+)x(\d+)(?:@([\d.]+))?$/ );
if ( ! size ) { console.error( `bad --size ${ options.size }` ); process.exit( 2 ); }
const [ , W, H, scale = '1' ] = size.map( ( s, i ) => i ? Number( s ) : s );
let common = `debug&paused&t=12&quality=${ options.quality ?? DEFAULT_QUALITY }`;
if ( options.aa ) common += `&aa=${ options.aa }`;
if ( options.q ) common += `&${ options.q }`;
const suffix = options.suffix ?? '';
const frames = options.frames === undefined ? null : Number( options.frames );
const stable = stableOptions( ( k ) => options[ k ] );
const timeout = Number( options.timeout ?? 240000 );
const profile = path.resolve( options.profile ?? 'artifacts/.capture-profiles/scene-jump' );
// a raw query (a `--from` scene) has no eval; a view's options replace the common ones, since the
// page reads the first of a repeated option
const merged = ( q ) => { const p = new URLSearchParams( common ); for ( const [ k, value ] of new URLSearchParams( q ) ) p.set( k, value ); return p.toString(); };
const scene = ( v ) => VIEWS[ v ] ? { name: v, q: viewQuery( v, common ), eval: viewEval( v ) } : { name: v, q: merged( v ), eval: null };

// the slot lease from view to view, in ms (capture.mjs's --lease)
const LEASE = 20000;

if ( options.check ) process.exit( await check() );

await mkdir( outDir, { recursive: true } );
await mkdir( profile, { recursive: true } );
const context = await chromium.launchPersistentContext( profile, {
	headless: true,
	...( process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chromium' } ),
	args: [ '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu', '--disable-gpu-vsync', '--disable-frame-rate-limit' ],
	viewport: { width: W, height: H }, deviceScaleFactor: scale,
} );
const browser = context.browser()?.version() ?? null;
let failed = 0, lockWaited = 0;
const started = Date.now();

// kept from the view before while the lease allows, else queued for (the loop is stopped meanwhile:
// every view ends with its capture's stopped loop)
async function slot( v ) {

	const { waitMs } = await leaseGpuLock( `verify-scene-jump ${ v }${ suffix }`, { shared: true, budget: LEASE } );
	lockWaited += waitMs;
	return waitMs;

}

async function open( q ) {

	const page = await context.newPage();
	const errors = [];
	page.on( 'console', ( m ) => { if ( m.type() === 'error' ) errors.push( 'error: ' + m.text() ); } );
	page.on( 'pageerror', ( e ) => errors.push( 'pageerror: ' + e.message ) );
	await page.goto( reviewUrl( `${ base }?${ q }` ) );
	await page.waitForFunction( () => window.__PONLAI__ && window.__THREE_GAME_DIAGNOSTICS__, null, { timeout } );
	return { page, errors };

}

// Waits for the page's settled signal too, as the fresh side's capture.mjs does: stability alone
// can capture a jump before the page's last change, such as a pre-exposure read back late. Returns
// the record the capture's JSON keeps as `ready`.
async function settle( page, js ) {

	if ( js ) await page.evaluate( js );
	const retuned = options.retune ? await retune( page ) : null;
	await waitForScene( page, { frames: frames ?? stable.min, timeout } );
	await page.evaluate( () => window.__PONLAI__.taa?.epoch.bump( 'capture' ) );
	await page.waitForFunction( () => {

		const t = window.__THREE_GAME_DIAGNOSTICS__?.taa;
		return ! t || t.restTarget === 0 || ( t.converged && t.restEpoch === window.__PONLAI__.taa.epoch.value );

	}, null, { timeout, polling: 100 } );
	if ( frames !== null ) {

		await stopLoop( page );
		return { rule: 'frames', frames, ...( retuned ? { retune: retuned } : {} ) };

	}
	const settled = await waitForSettled( page, { timeout } );
	const ready = await waitForStable( page, { ...stable, timeout } );
	ready.settled = settled;
	if ( retuned ) ready.retune = retuned;
	return ready;

}

// Every path that rebakes the sky, the last one through the frame loop; returns the readings and
// the failures, which fail the run.
async function retune( page ) {

	const record = await page.evaluate( async () => {

		const p = window.__PONLAI__, H = p.pipeline.air.settings;
		const frame = () => new Promise( ( resolve ) => requestAnimationFrame( () => resolve() ) );
		// the frame loop starts the bake (`retuneSky`) and holds while it runs
		const baked = async () => {

			for ( let i = 0; i < 2; i ++ ) await frame();
			while ( p.sky.busy ) await frame();
			for ( let i = 0; i < 2; i ++ ) await frame();

		};
		const irradiance = () => { const c = p.sky.skyIrradiance; return [ c.r, c.g, c.b ]; };
		const readings = { page: irradiance() }, failures = [];
		const same = ( a, b ) => a.every( ( v, i ) => v === b[ i ] );
		const back = ( name ) => { readings[ name ] = irradiance(); if ( ! same( readings[ name ], readings.page ) ) failures.push( `${ name }: the sky's irradiance ${ readings[ name ].join( ',' ) }, the page's ${ readings.page.join( ',' ) }` ); };
		await p.refreshEnvironment();
		back( 'refreshEnvironment' );
		const lobe = p.tune.get( 'sky.atmosphere.mieG' );
		p.tune.set( { 'sky.atmosphere.mieG': lobe + 0.02 } );
		await baked();
		p.tune.set( { 'sky.atmosphere.mieG': lobe } );
		await baked();
		back( 'tune.set' );
		H.sky = ! H.sky;
		await baked();
		readings.switched = irradiance();
		if ( same( readings.switched, readings.page ) ) failures.push( 'switching the haze over the sky left the sky\'s bake as it was' );
		H.sky = ! H.sky;
		await baked();
		back( 'switched back' );
		return { readings, failures };

	} );
	for ( const f of record.failures ) console.log( `retune: ${ f }` );
	if ( record.failures.length ) failed ++;
	return record;

}

async function captureView( page, view, ready, extra ) {

	if ( ready.status === 'capped' ) console.log( `${ view }${ suffix } unstable: still changing after ${ ready.framesWaited } frames (max ${ ready.maxSeen } levels), captured at the cap` );
	const file = path.join( outDir, `${ view }${ suffix }.png` );
	await page.screenshot( { path: file, timeout } );
	const diag = await page.evaluate( () => ( { ...window.__THREE_GAME_DIAGNOSTICS__ } ) );
	const crops = await page.evaluate( () => window.__PONLAI_CROPS__ ?? null );
	await writeFile( path.join( outDir, `${ view }${ suffix }.json` ), JSON.stringify( { browser, viewport: { width: W, height: H }, ...extra, ready, diag, ...( crops ? { crops } : {} ) }, null, 1 ) );

}

try {

	if ( options.fresh ) {

		for ( const v of views ) {

			const s = scene( v );
			await slot( v );
			const t0 = Date.now();
			const { page, errors } = await open( s.q );
			try {

				const ready = await settle( page, s.eval );
				await captureView( page, v, ready, { mode: 'fresh', query: s.q, errors } );
				console.log( `${ v }${ suffix } fresh ${ ready.status ?? ready.rule } ${ ( ( Date.now() - t0 ) / 1000 ).toFixed( 1 ) } s${ errors.length ? ' ERRORS ' + errors.slice( 0, 3 ).join( ' | ' ) : '' }` );
				if ( errors.length ) failed ++;

			} finally {

				await page.close();

			}

		}

	} else {

		const visits = [ ...from.map( ( v ) => ( { v, capture: false } ) ),
			...views.flatMap( ( v ) => [ ...between.map( ( b ) => ( { v: b, capture: false } ) ), { v, capture: true } ] ) ];
		await slot( visits[ 0 ].v );
		const t0 = Date.now();
		const { page, errors } = await open( scene( visits[ 0 ].v ).q );
		console.log( `loaded ${ visits[ 0 ].v } in ${ ( ( Date.now() - t0 ) / 1000 ).toFixed( 1 ) } s` );
		let previous = null;
		for ( let i = 0; i < visits.length; i ++ ) {

			const { v, capture } = visits[ i ];
			const s = scene( v );
			if ( i > 0 ) await slot( v );
			const t1 = Date.now();
			if ( i > 0 ) {

				const jumped = await page.evaluate( async ( { q, legacy } ) => {

					const p = window.__PONLAI__;
					if ( legacy ) {

						const o = new URLSearchParams( q );
						await p.establishScene( { weather: o.get( 'weather' ) ?? undefined, preset: o.get( 'preset' ) ?? undefined,
							hour: o.has( 'hour' ) ? Number( o.get( 'hour' ) ) : undefined, time: Number( o.get( 't' ) ?? 0 ) } );
						p.setCameraMode( 'orbit' );
						p.setCameraView( 'island' );

					} else await p.establishScene( q );
					p.loop.start();
					return p.renderer.info.frame;

				}, { q: s.q, legacy: options.legacy === true } );
				// a frame at the jump's camera before the eval moves it, as a fresh load renders
				// its first frames before a capture's eval runs
				await page.waitForFunction( ( f ) => window.__PONLAI__.renderer.info.frame > f, jumped, { timeout, polling: 'raf' } );

			}
			const ready = await settle( page, s.eval );
			if ( capture ) await captureView( page, v, ready, { mode: i > 0 ? 'jump' : 'load', query: s.q, from: previous, errors: errors.splice( 0 ) } );
			console.log( `${ v }${ capture ? suffix : ' (not captured)' } ${ ready.status ?? ready.rule } ${ i > 0 ? `jump from ${ previous }` : 'load' } ${ ( ( Date.now() - t1 ) / 1000 ).toFixed( 1 ) } s` );
			previous = v;

		}
		if ( errors.length ) { console.log( 'page errors: ' + errors.slice( 0, 6 ).join( ' | ' ) ); failed ++; }
		await page.close();

	}

} finally {

	await context.close();
	releaseGpuLock();

}
console.log( `${ views.length } views in ${ ( ( Date.now() - started ) / 1000 ).toFixed( 1 ) } s (${ ( lockWaited / 1000 ).toFixed( 1 ) } s of it waiting for the GPU lock)${ failed ? `, ${ failed } with page errors${ options.retune ? ' or a failed retune' : '' }` : '' }` );
if ( failed ) process.exitCode = 1;

// Resolves to the exit code.
async function check() {

	const here = fileURLToPath( import.meta.url );
	const repo = ROOT;
	const t0 = Date.now();
	const minutes = () => ( ( Date.now() - t0 ) / 60000 ).toFixed( 1 );
	const stableArgs = Object.keys( options ).filter( ( k ) => k.startsWith( 'stable-' ) ).flatMap( ( k ) => [ `--${ k }`, options[ k ] ] );
	// capture-set and the children register the ad-hoc views again
	const named = listed.filter( ( v ) => ! VIEWS[ v ].adhoc );
	const common = [ ...( named.length ? [ '--views', named.join( ',' ) ] : [] ), ...adhoc.flatMap( ( v ) => [ '--view', v ] ), ...[ 'quality', 'aa', 'q', 'size', 'timeout' ].flatMap( ( k ) => options[ k ] === undefined ? [] : [ `--${ k }`, options[ k ] ] ) ];
	const run = ( label, argList, log ) => new Promise( ( resolve ) => {

		const child = spawn( process.execPath, argList, { cwd: repo, stdio: [ 'ignore', 'pipe', 'pipe' ] } );
		const chunks = [];
		let rest = '';
		const line = ( d ) => {

			chunks.push( d );
			const text = rest + d.toString();
			const lines = text.split( '\n' );
			rest = lines.pop();
			for ( const l of lines ) console.log( `[${ label }] ${ l }` );

		};
		child.stdout.on( 'data', line );
		child.stderr.on( 'data', line );
		child.on( 'close', async ( code ) => {

			if ( rest ) console.log( `[${ label }] ${ rest }` );
			if ( log ) await writeFile( log, Buffer.concat( chunks ) );
			resolve( { code: code ?? 1, out: Buffer.concat( chunks ).toString() } );

		} );

	} );

	const ref = await run( 'ref', [ path.join( repo, 'tools/kit/parity/capture-set.mjs' ), base, '--reference', path.resolve( options.check ), '--repeat',
		'--page-per-view', '--procedure', 'verify-scene-jump ref', ...common, ...( stableArgs.length ? [ '--', ...stableArgs ] : [] ) ] );
	if ( ref.code !== 0 ) { console.error( `reference ${ options.check } failed (exit ${ ref.code })` ); return 2; }
	// the set that served it (another set of the commit with the same key may): capture-set's last
	// `reference <sha>/<set>: <status>` line, relative to the store's root
	const served = [ ...ref.out.matchAll( /^reference (\S+): (?:reused|waited|captured|extended)/gm ) ].pop()?.[ 1 ];
	const refDir = served ? path.join( path.dirname( path.dirname( path.resolve( options.check ) ) ), served ) : path.resolve( options.check );
	// a set reached by jumps would compare the jump with itself
	let manifest = null;
	try { manifest = JSON.parse( await readFile( path.join( refDir, 'complete.json' ), 'utf8' ) ); } catch { /* reported below */ }
	if ( manifest?.key?.pages !== 'view' ) {

		console.error( `reference ${ refDir }: its views were not each reached by a fresh load (key pages ${ JSON.stringify( manifest?.key?.pages ?? null ) }): not a fresh side` );
		return 2;

	}
	console.log( `fresh side: ${ refDir } (${ minutes() } min)` );

	await mkdir( outDir, { recursive: true } );
	const own = [ ...[ 'legacy', 'retune' ].filter( ( k ) => options[ k ] ).map( ( k ) => `--${ k }` ), ...from.flatMap( ( v ) => [ '--from', v ] ),
		...between.flatMap( ( v ) => [ '--between', v ] ), ...( frames !== null ? [ '--frames', String( frames ) ] : [] ), ...stableArgs ];
	const jumps = await Promise.all( [
		run( 'list', [ here, base, outDir, ...common, ...own, '--profile', profile ] ),
		run( 'reverse', [ here, base, outDir, ...common, ...own, '--order', 'reverse', '--suffix', '.repeat', '--profile', `${ profile }-reverse` ] ),
	] );
	console.log( `jump side: ${ outDir } (${ minutes() } min)` );

	// not `python -I`: diff-set.py imports tolerance.py beside it
	const diffArgs = [ '--temporal' ];
	const diff = await new Promise( ( resolve ) => {

		const child = spawn( 'uv', [ 'run', '--with', 'numpy', '--with', 'pillow', 'python', path.join( repo, 'tools/kit/diff-set.py' ),
			refDir, outDir, '--views', listed.join( ',' ), '--out', path.join( outDir, 'diff' ), ...diffArgs ], { cwd: repo, stdio: [ 'ignore', 'pipe', 'pipe' ] } );
		const chunks = [];
		child.stdout.on( 'data', ( d ) => chunks.push( d ) );
		child.stderr.on( 'data', ( d ) => chunks.push( d ) );
		child.on( 'close', async ( code ) => { await writeFile( path.join( outDir, 'diff.txt' ), Buffer.concat( chunks ) ); resolve( { code: code ?? 1, out: Buffer.concat( chunks ).toString() } ); } );

	} );
	process.stdout.write( diff.out );
	const jumpFailed = jumps.filter( ( j ) => j.code !== 0 ).length;
	console.log( `check ${ diff.code === 0 && ! jumpFailed ? 'PASS' : 'FAIL' } against ${ refDir } (diff-set ${ diffArgs.join( ' ' ) }), ${ minutes() } min${ jumpFailed ? `; ${ jumpFailed } jump pages failed` : '' }` );
	return jumpFailed ? 1 : diff.code;

}
