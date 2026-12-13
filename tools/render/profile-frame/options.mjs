// tools/render/profile-frame.mjs's options: the command line, read once, the scenes, and the run's
// settings derived from them.
//
// Every module imports what it reads from here. The checks of options that cannot go together
// throw while this module loads, before a lock is taken or a browser opens. The options themselves
// are documented in the tool's header.

import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { requireDisplayAllowed } from '../../kit/display-gate.mjs';
import { QUALITY as QUALITY_TABLE } from '../../../packages/render/Quality.ts';
import { DEFAULT_QUALITY } from '../../../packages/render/QualityTiers.ts';
import { dynamicRange, OUTPUT_PIXEL_RATIO_CAP } from '../../../packages/render/post/RenderScale.ts';

// ------------------------------------------------------------------ options

const argv = process.argv.slice( 2 );
export const flags = new Set( argv.filter( ( a ) => a.startsWith( '--' ) ) );
const VALUE_FLAGS = new Set( [ 'report', 'scenes', 'scene', 'w', 'h', 'scale', 'quality', 'warmup', 'seconds', 'orbit', 'eval', 'eval-a', 'eval-b', 'repeat', 'out', 'label', 'q', 'compare', 'idle-wait', 'idle-threshold', 'timestamps', 'hooks',
	'mode', 'toggle', 'world-cache', 'slices', 'min-slices', 'stop-margin', 'stop-width', 'slice', 'settle', 'block', 'blocks', 'lag', 'profile-dir', 'target', 'scales', 'scale-settle', 'motion', 'preload-wait', 'hang', 'load-timeline', 'window', 'kinds', 'instruments' ] );
export const opt = ( name, fallback ) => {

	const i = argv.indexOf( '--' + name );
	return i >= 0 ? argv[ i + 1 ] : fallback;

};
const positional = argv.filter( ( a, i ) => ! a.startsWith( '--' ) && ! ( i > 0 && VALUE_FLAGS.has( argv[ i - 1 ].slice( 2 ) ) ) );

// Every scene runs its clock with fixed weather, the camera moving as in play. A paused, still
// scene settles its clouds once and skips the march and the shadow steps, so it measures too little.
// Scenes sharing a query run in one page load unless --fresh; `change` scenes run last. The parked
// weathers' scenes (`parked: true`; packages/render/sky/Weather.ts PARKED_WEATHER) are left out of the default
// matrix and of --accept's: name them with --scenes (?profile reaches them on a production build).
// The clouded skies' scenes are among them: the sky view, and the low deck's march where it costs,
// its island view and its horizon, where the sky fills half the frame. Clear's horizon, the same
// view with no deck, runs by name too (`byName: true`).
export const SCENES = {
	'island-fair-noon': { q: 'weather=fair&preset=noon', view: 'island' },
	'island-clear-golden': { q: 'weather=clear&preset=golden-hour', view: 'island', faceSun: true },
	'horizon-fair-noon': { q: 'weather=fair&preset=noon', view: 'horizon' },
	'sky-fair': { q: 'weather=fair&preset=noon', view: 'sky' },
	'sky-cloudy': { parked: true, q: 'weather=cloudy&preset=noon', view: 'sky' },
	'island-overcast': { parked: true, q: 'weather=overcast&preset=noon', view: 'island' },
	'island-cloudy': { parked: true, q: 'weather=cloudy&preset=noon', view: 'island' },
	'horizon-cloudy': { parked: true, q: 'weather=cloudy&preset=noon', view: 'horizon' },
	'horizon-overcast': { parked: true, q: 'weather=overcast&preset=noon', view: 'horizon' },
	'horizon-clear-noon': { byName: true, q: 'weather=clear&preset=noon', view: 'horizon' },
	'island-rain': { parked: true, q: 'weather=rain&preset=noon', view: 'island' },
	'island-storm': { parked: true, q: 'weather=storm&preset=noon', view: 'island' },
	'horizon-storm': { parked: true, q: 'weather=storm&preset=noon', view: 'horizon' },
	'island-fog-dawn': { parked: true, q: 'weather=fog&preset=dawn', view: 'island' },
	'island-night-clear': { q: 'weather=clear&preset=midnight', view: 'island' },
	// eye height over the meadow near the rim, looking out over the lip
	'meadow-close': { q: 'weather=fair&preset=noon', view: 'meadow' },
	// a front from fair to rain sweeps in during the measurement: pipeline compiles, bakes
	'weather-change': { parked: true, q: 'weather=fair&preset=noon', view: 'island', change: { weather: 'rain', seconds: 6 } },
};

if ( flags.has( '--list' ) ) {

	for ( const [ name, s ] of Object.entries( SCENES ) ) console.log( name.padEnd( 22 ), s.q, s.view, s.change ? `-> ${ s.change.weather }` : '', s.parked ? '(parked: by name only)' : s.byName ? '(by name only)' : '' );
	process.exit( 0 );

}

// --display: Chrome headed and full screen on the real display, with the display's own vsync (a
// 120 Hz display stays 120 Hz), the camera dragged like a player's (`--motion user`), and the frames
// the compositor presented read from a trace (docs/reference/profile-frame.md, Display mode)
export const DISPLAY = flags.has( '--display' );
// --window WxH (with --display): a normal window of that outer size instead of full screen, as a
// player's: the other windows stay on screen, and whatever they draw shares the GPU
export const WINDOW = opt( 'window', '' );
if ( WINDOW && ! ( DISPLAY && /^\d+x\d+$/.test( WINDOW ) ) ) throw new Error( '--window WxH goes with --display' );
// --gpu-done (with --display): each rendered frame's GPU completion read in the page (the queue's
// onSubmittedWorkDone after its tick), and the presented frames sorted by the refreshes each took
// from its animation frame, with each group's time to the GPU's completion and from it to the
// presentation and Chrome's stages of the presented frame: whether a frame shown late finished late
// on the GPU or waited after it; a presented stutter whose interval holds one of the page's garbage
// collections is named with it (`shown late, after MajorGC`)
export const GPU_DONE = flags.has( '--gpu-done' );
if ( GPU_DONE && ! DISPLAY ) throw new Error( '--gpu-done goes with --display' );
// --play: each scene's window played as a player plays it, for its stutters: minutes long, the camera
// dragged (`--motion user`), under vsync, with the weather, the wind and the graphics preset changed
// and, on the game's page (`--q game`), a building placed (play.mjs; docs/reference/profile-frame.md,
// Play run)
export const PLAY = flags.has( '--play' );
// --instruments metal|hitches: an Xcode Instruments trace of each scene's window (Metal System Trace or
// Animation Hitches), its GPU work named by our passes (instruments.mjs; docs/reference/profile-frame.md,
// Instruments)
export const INSTRUMENTS = opt( 'instruments', '' );
if ( INSTRUMENTS && ! [ 'metal', 'hitches' ].includes( INSTRUMENTS ) ) throw new Error( '--instruments metal | hitches' );
// --cpu-profile: the page's main thread sampled over each scene's window, written as a .cpuprofile
// and summed per function (cpuprofile.mjs; docs/reference/profile-frame.md, CPU profile)
export const CPU_PROFILE = flags.has( '--cpu-profile' );
export const MOTION = opt( 'motion', DISPLAY || PLAY ? 'user' : 'orbit' );
if ( ! [ 'user', 'orbit', 'none' ].includes( MOTION ) ) throw new Error( '--motion user | orbit | none' );
export const MODE = opt( 'mode', 'page' );
if ( ! [ 'page', 'reload' ].includes( MODE ) ) throw new Error( '--mode page | reload' );
export const TOGGLE = opt( 'toggle', '' );
// --content: the toggle's A/B once per kind of the page's content list, hidden in B (content.mjs);
// --kinds a,b measures those kinds only
export const CONTENT = flags.has( '--content' );
export const KINDS = opt( 'kinds', '' ).split( ',' ).map( ( s ) => s.trim() ).filter( Boolean );
if ( KINDS.length && ! CONTENT ) throw new Error( '--kinds goes with --content' );
export const W = Number( opt( 'w', 1920 ) ), H = Number( opt( 'h', 1080 ) ), SCALE = Number( opt( 'scale', 2 ) );
export const QUALITY = opt( 'quality', DEFAULT_QUALITY );
// warm-up after a load (reload mode) or a scene switch (page modes, which also wait for compiles)
export const WARMUP = Number( opt( 'warmup', MODE === 'reload' ? 3 : 1.5 ) ), SECONDS = Number( opt( 'seconds', PLAY ? 180 : DISPLAY ? 20 : 7 ) ), ORBIT = Number( opt( 'orbit', 3 ) );
// compare in page mode: alternating slices of each page, measured for SLICE seconds after SETTLE
export const SLICES = Math.max( 2, Number( opt( 'slices', 8 ) ) ), SLICE = Number( opt( 'slice', 1.5 ) ), SETTLE = Number( opt( 'settle', 1 ) );
// Adaptive slices: --slices is the most a scene takes; from --min-slices on, at the end of each
// balanced block of the order (B A A B, then A B B A: a drift over the run stays cancelled), the
// scene stops once the primary delta's 95 % interval clears zero by --stop-margin or is no wider
// than ± --stop-width (that one only with 4 slices a side: from 2 a side the interval can come
// out near zero by chance). The primary delta is the one the summary leads with: the late frames
// on the display (a share: 0.1 is 10 points), else GPU busy with timestamps, else the median frame
// interval (ms). The defaults come from a replay of the display compares of 2026-10-13 (stops
// saved about a sixth of their slices, the late-frame verdicts held but for two borderline
// scenes). Headless the default is off (--min-slices = --slices): an A/B there is judged by the
// passes, whose deltas need every slice, and a stop at 4 of 8 slices saved little.
export const MIN_SLICES = Math.min( SLICES, Math.max( 2, Number( opt( 'min-slices', DISPLAY ? 4 : SLICES ) ) ) );
export const STOP_MARGIN = Number( opt( 'stop-margin', DISPLAY ? 0.1 : 0.2 ) ), STOP_WIDTH = Number( opt( 'stop-width', DISPLAY ? 0.02 : 0.05 ) );
// toggle: frames per block, blocks per scene, frames dropped from the intervals after a change
export const BLOCK = Math.max( 4, Number( opt( 'block', 60 ) ) ), BLOCKS = Math.max( 2, Number( opt( 'blocks', 8 ) ) ), LAG = Number( opt( 'lag', 30 ) );
// the order of slices and toggle blocks: balanced against a drift over the run (0 = A, 1 = B)
export const ORDER = [ 0, 1, 1, 0, 1, 0, 0, 1 ];
export const WORLD_CACHE = opt( 'world-cache', 'on' ) !== 'off';
// --scale-settle s: after a scene's warm-up, wait until the dynamic render scale has not
// moved for s seconds (at most 60 s), so the scene is measured at its settle point; 2 by default
// for --display --compare (docs/reference/profile-frame.md, Scale settle), else 0 (off)
export const SCALE_SETTLE = Number( opt( 'scale-settle', DISPLAY && argv.includes( '--compare' ) ? 2 : 0 ) );
export const PROFILE_DIR = opt( 'profile-dir', path.join( os.tmpdir(), 'ponlai-profile-frame-chrome' ) );
// the longest wait for a shared GPU slot to preload in (see preload), seconds
export const PRELOAD_WAIT = Number( opt( 'preload-wait', 60 ) );
export const REPEAT = Math.max( 1, Number( opt( 'repeat', 1 ) ) );
export const EXTRA_Q = opt( 'q', '' );
// whether the page is the game's (`game` in --q: tools/kit/page-query.mjs), else the art-review scene
export const GAME_PAGE = new URLSearchParams( EXTRA_Q ).has( 'game' );
// GPU timestamps: on (the default: frame intervals and the GPU time per pass), off (frame intervals
// only), or both (each scene twice: its frame intervals from a run without timestamps, its passes
// from one with them). With timestamp queries on, Chrome ran the same frames up to a quarter faster
// on the GPU measured (light scenes most, a GPU-bound heavy scene hardly at all), so the frame rate a
// player sees is the one without them; their per-pass split stays the reference for where the time
// goes, and A/B deltas in one mode cancel the bias.
// --accept: whether the frame interval --target holds, per scene (docs/reference/profile-frame.md, Acceptance), under vsync; frame intervals come from the
// run without timestamps, the GPU busy time from a run with them (by default, `auto`, only of the
// scenes that did not pass)
export const ACCEPT = flags.has( '--accept' );
export const VSYNC = flags.has( '--vsync' ) || ACCEPT || DISPLAY || PLAY;
// --strict: exit with 1 when an uncontended scene fails the acceptance (the verdicts are written
// either way; without it the exit code stays 0, as for any profile run)
export const STRICT = flags.has( '--strict' );
if ( STRICT && ! ACCEPT ) throw new Error( '--strict goes with --accept' );
// the frame interval to hold (ms), the slack allowed on its median and p95 (vblank timestamps
// jitter by a few tenths), and the longest frame allowed
export const TARGET = Number( opt( 'target', 16.7 ) ), TARGET_SLACK = 0.5, ACCEPT_MAX = 25;
// (display mode: off, as a player's page runs; the dynamic resolution keeps its own queries).
// auto (--accept's default): every scene without timestamps, then the scenes that did not pass
// again with them, for the GPU busy time that explains a failure (docs/reference/profile-frame.md,
// Acceptance)
export const TIMESTAMP_MODE = opt( 'timestamps', ACCEPT ? 'auto' : DISPLAY ? 'off' : 'on' );
if ( ! [ 'on', 'off', 'both', 'auto' ].includes( TIMESTAMP_MODE ) ) throw new Error( '--timestamps on | off | both | auto' );
if ( ACCEPT && TIMESTAMP_MODE === 'on' ) throw new Error( '--accept judges the frame rate a player sees: --timestamps auto (the default), both or off' );
if ( TIMESTAMP_MODE === 'auto' && ! ACCEPT ) throw new Error( '--timestamps auto picks scenes by their acceptance verdict: it goes with --accept' );
// --scales: render scales (the page's dpr option) to sweep in one invocation
export const SCALES = opt( 'scales', '' ).split( ',' ).map( ( x ) => x.trim() ).filter( Boolean ).map( Number );
if ( SCALES.some( ( x ) => ! ( x > 0 ) ) ) throw new Error( '--scales takes a list of positive numbers, e.g. 1,0.9,0.75' );
// --hooks off: no ?profile, frame intervals only (to check what the hooks cost, or a build without them)
export const HOOKS = opt( 'hooks', 'on' ) !== 'off';
// GPU utilisation (%) above which something outside the run is rendering, and how long to wait
// for it to stop before the run stops without measuring (exit 3), or with --contended goes on
// marked as contended (a later page load's check marks its results either way)
export const IDLE_THRESHOLD = Number( opt( 'idle-threshold', 15 ) );
export const IDLE_WAIT = Number( opt( 'idle-wait', MODE === 'reload' ? 60 : 20 ) );
// --load-timeline off: no machine-load timeline (see load-timeline.mjs and annotateLoads)
export const LOAD_TIMELINE = opt( 'load-timeline', 'on' ) !== 'off';
// --contended: measure even when the run's opening check finds the GPU busy outside the lock
export const CONTENDED_OK = flags.has( '--contended' );
// the exit code of a run that found the GPU busy and measured nothing
export const EXIT_CONTENDED = 3;
export const DETAIL = flags.has( '--detail' );
export const RAW = flags.has( '--raw' );
export const FRESH = flags.has( '--fresh' );
// a JPEG of each scene after its measurement, to see what was measured
export const SCREENSHOTS = flags.has( '--screenshots' );
// --scale-log: each page's dynamic-scale changes and their reasons per scene, in the run's output and
// profile.json (`scaleLog`); in --compare also the controller's clock and timers around each slice
export const SCALE_LOG = flags.has( '--scale-log' );
// --hang s: a scene that shows no progress for s seconds is recorded as hung (see guarded)
export const HANG_SECONDS = Number( opt( 'hang', 180 ) );
const compareIndex = argv.indexOf( '--compare' );
export const COMPARE = compareIndex >= 0 ? [ argv[ compareIndex + 1 ], argv[ compareIndex + 2 ] ] : null;
export const URL_A = COMPARE ? COMPARE[ 0 ] : positional[ 0 ] ?? 'http://127.0.0.1:5191/';
export const sceneNames = ( opt( 'scenes', opt( 'scene', '' ) ) || Object.keys( SCENES ).filter( ( name ) => ! SCENES[ name ].parked && ! SCENES[ name ].byName ).join( ',' ) ).split( ',' ).map( ( s ) => s.trim() ).filter( Boolean );
for ( const name of sceneNames ) if ( ! SCENES[ name ] ) throw new Error( `unknown scene ${ name } (--list)` );
const stamp = new Date().toISOString().replace( /[:.]/g, '-' ).slice( 0, 19 );
export const LABEL = opt( 'label', COMPARE ? `compare-${ stamp }` : TOGGLE ? `toggle-${ stamp }` : CONTENT ? `content-${ stamp }` : `profile-${ stamp }` );
if ( COMPARE && TOGGLE ) throw new Error( '--toggle A/Bs inside one page: give one url, not --compare' );
if ( TOGGLE && MODE === 'reload' ) throw new Error( '--toggle needs --mode page' );
// the camera is dragged through page mode's windows and an A/B's slices; a reload or a toggle has
// no window to drag it through
if ( MOTION === 'user' && ( MODE === 'reload' || TOGGLE || CONTENT ) ) throw new Error( '--motion user and --play drive the page mode\'s window: no --mode reload, --toggle or --content' );
if ( INSTRUMENTS && ( COMPARE || TOGGLE || CONTENT || ACCEPT || SCALES.length || MODE === 'reload' || TIMESTAMP_MODE !== 'on' ) ) throw new Error( '--instruments records one page\'s windows in page mode with timestamps on: no --compare, --toggle, --content, --accept, --scales, --mode reload or --timestamps' );
if ( PLAY && ( COMPARE || ACCEPT || SCALES.length ) ) throw new Error( '--play measures one page: no --compare, --accept or --scales' );
// a scene whose weather changes during its window would measure each kind in another sky
if ( CONTENT && sceneNames.some( ( name ) => SCENES[ name ].change ) ) throw new Error( '--content measures scenes in a fixed weather: leave out the scenes that change it (--list)' );
if ( CONTENT && ( COMPARE || TOGGLE || MODE === 'reload' || DISPLAY || ACCEPT || SCALES.length || TIMESTAMP_MODE !== 'on' ) ) throw new Error( '--content is a toggle of its own with GPU timestamps, in page mode: no --compare, --toggle, --mode reload, --display, --accept, --scales or --timestamps' );
if ( DISPLAY && ( TOGGLE || ACCEPT || SCALES.length || MODE === 'reload' ) ) throw new Error( '--display is for profile runs and --compare in page mode (no --toggle, --accept, --scales or --mode reload)' );
// a headed window takes over the user's screen: only while they allow it (tools/kit/display-gate.mjs)
if ( DISPLAY ) requireDisplayAllowed( 'profile-frame --display' );
if ( ( ACCEPT || SCALES.length ) && ( COMPARE || TOGGLE ) ) throw new Error( '--accept and --scales are for profile runs, not --compare or --toggle' );
// the page reads the first of a repeated option, so a dpr in the url or --q would win over --scales
if ( SCALES.length && [ new URL( URL_A ).search.slice( 1 ), EXTRA_Q ].some( ( q ) => new URLSearchParams( q ).has( 'dpr' ) ) ) throw new Error( '--scales sets the dpr option itself: remove dpr from the url and --q' );
// Pinning a tier at its baseline (packages/render/Quality.ts: the output over the tier's upscale
// per axis; high's 4/3 at the default 1920x1080@2, 2/3 at 2560x1440@1, ultra's native) by the
// page's `dpr`, so every run measures the level that trade-offs are judged at; `--unpinned` leaves
// the dynamic resolution steering, and the runs the header names are never pinned.
const UNPINNED = flags.has( '--unpinned' );
export const BASELINE_DPR = 'dynamic' in QUALITY_TABLE[ QUALITY ].render && ! UNPINNED && ! ACCEPT && ! DISPLAY && ! SCALES.length &&
	! [ new URL( URL_A ).search.slice( 1 ), COMPARE ? new URL( COMPARE[ 1 ] ).search.slice( 1 ) : '', EXTRA_Q ].some( ( q ) => new URLSearchParams( q ).has( 'dpr' ) )
	? String( dynamicRange( H, SCALE, QUALITY_TABLE[ QUALITY ].render, OUTPUT_PIXEL_RATIO_CAP ).baseline ) : '';
export const OUT = opt( 'out', path.join( 'artifacts/perf', LABEL ) );
// The page's remembered dynamic scale (`drsStore`): an A/B (--compare) or an acceptance run turns it
// off (`drsStore=off`), so neither side starts from a scale the other, or an earlier run, settled at;
// `--drs-store` keeps it (`drsStore=on`: restored and saved even in this automated browser).
export const DRS_STORE = flags.has( '--drs-store' ) ? 'drsStore=on' : COMPARE || ACCEPT ? 'drsStore=off' : '';
// The frame pacer's automatic fallback: off in an A/B or an acceptance run unless --frame-fallback.
// The page reads it once at load, so it holds on a page kept open from scene to scene (a scene
// switch's establishScene only returns the pacer to its held rate).
export const FRAME_FALLBACK = ( COMPARE || ACCEPT ) && ! flags.has( '--frame-fallback' ) ? 'frameFallback=0' : '';

const SYSTEM_CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
export const executablePath = process.env.CHROME_PATH || ( existsSync( SYSTEM_CHROME ) ? SYSTEM_CHROME : undefined );
export const CHROME_ARGS = DISPLAY ? WINDOW ? [
	// a player's Chrome in a window of its own size, its tab strip and toolbar included
	`--window-size=${ WINDOW.replace( 'x', ',' ) }`, '--window-position=0,0',
] : [
	// a player's Chrome: full screen without its bars (the window's size from the start), its own
	// vsync and timestamp quantisation
	'--kiosk',
] : [
	'--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu',
	// uncapped: the frame interval measures the work, not the display's refresh (--vsync keeps
	// Chrome's 60 Hz pacing instead: the frame interval a player sees)
	...( VSYNC ? [] : [ '--disable-gpu-vsync', '--disable-frame-rate-limit' ] ),
	// unquantised timestamp queries (Chrome rounds them to 100 µs otherwise)
	'--enable-webgpu-developer-features', '--disable-dawn-features=timestamp_quantization',
	'--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows',
];
// the passes' labels on Metal's encoders, for an Instruments trace (instruments.mjs)
if ( INSTRUMENTS ) CHROME_ARGS.push( '--enable-dawn-features=use_user_defined_labels_in_backend' );
