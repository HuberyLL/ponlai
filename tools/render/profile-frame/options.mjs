// tools/render/profile-frame.mjs's options: the command line, read once, the scenes, and the run's
// settings derived from them.
// The checks of options that cannot go together throw while this module loads, before a lock is
// taken or a browser opens. The options are documented in the tool's header.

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
	'mode', 'toggle', 'world-cache', 'slices', 'min-slices', 'stop-margin', 'stop-width', 'slice', 'settle', 'block', 'blocks', 'lag', 'profile-dir', 'target', 'scales', 'scale-settle', 'motion', 'preload-wait', 'hang', 'load-timeline', 'window', 'instruments' ] );
export const opt = ( name, fallback ) => {

	const i = argv.indexOf( '--' + name );
	return i >= 0 ? argv[ i + 1 ] : fallback;

};
const positional = argv.filter( ( a, i ) => ! a.startsWith( '--' ) && ! ( i > 0 && VALUE_FLAGS.has( argv[ i - 1 ].slice( 2 ) ) ) );

// Every scene runs its clock with fixed weather, the camera moving as in play: a paused, still
// scene settles its clouds once and skips the march and the shadow steps, so it measures too
// little. `change` scenes run last. The parked weathers' scenes (`parked: true`;
// packages/render/sky/Weather.ts PARKED_WEATHER) and the `byName` ones are left out of the default
// matrix and of --accept's. The clouded skies' views are the low deck's march where it costs, and
// its horizon, where the sky fills half the frame.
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

export const DISPLAY = flags.has( '--display' );
export const WINDOW = opt( 'window', '' );
if ( WINDOW && ! ( DISPLAY && /^\d+x\d+$/.test( WINDOW ) ) ) throw new Error( '--window WxH goes with --display' );
export const GPU_DONE = flags.has( '--gpu-done' );
if ( GPU_DONE && ! DISPLAY ) throw new Error( '--gpu-done goes with --display' );
export const PLAY = flags.has( '--play' );
export const INSTRUMENTS = opt( 'instruments', '' );
if ( INSTRUMENTS && ! [ 'metal', 'hitches' ].includes( INSTRUMENTS ) ) throw new Error( '--instruments metal | hitches' );
export const CPU_PROFILE = flags.has( '--cpu-profile' );
export const MOTION = opt( 'motion', DISPLAY || PLAY ? 'user' : 'orbit' );
if ( ! [ 'user', 'orbit', 'none' ].includes( MOTION ) ) throw new Error( '--motion user | orbit | none' );
export const MODE = opt( 'mode', 'page' );
if ( ! [ 'page', 'reload' ].includes( MODE ) ) throw new Error( '--mode page | reload' );
export const TOGGLE = opt( 'toggle', '' );
export const W = Number( opt( 'w', 1920 ) ), H = Number( opt( 'h', 1080 ) ), SCALE = Number( opt( 'scale', 2 ) );
export const QUALITY = opt( 'quality', DEFAULT_QUALITY );
export const WARMUP = Number( opt( 'warmup', MODE === 'reload' ? 3 : 1.5 ) ), SECONDS = Number( opt( 'seconds', PLAY ? 180 : DISPLAY ? 20 : 7 ) ), ORBIT = Number( opt( 'orbit', 3 ) );
export const SLICES = Math.max( 2, Number( opt( 'slices', 8 ) ) ), SLICE = Number( opt( 'slice', 1.5 ) ), SETTLE = Number( opt( 'settle', 1 ) );
// the width test only with 4 slices a side: from 2 a side the interval can come out near zero by
// chance (docs/reference/profile-frame.md, A/B comparisons, has the defaults' source)
export const MIN_SLICES = Math.min( SLICES, Math.max( 2, Number( opt( 'min-slices', DISPLAY ? 4 : SLICES ) ) ) );
export const STOP_MARGIN = Number( opt( 'stop-margin', DISPLAY ? 0.1 : 0.2 ) ), STOP_WIDTH = Number( opt( 'stop-width', DISPLAY ? 0.02 : 0.05 ) );
export const BLOCK = Math.max( 4, Number( opt( 'block', 60 ) ) ), BLOCKS = Math.max( 2, Number( opt( 'blocks', 8 ) ) ), LAG = Number( opt( 'lag', 30 ) );
// the order of slices and toggle blocks: balanced against a drift over the run (0 = A, 1 = B)
export const ORDER = [ 0, 1, 1, 0, 1, 0, 0, 1 ];
export const WORLD_CACHE = opt( 'world-cache', 'on' ) !== 'off';
export const SCALE_SETTLE = Number( opt( 'scale-settle', DISPLAY && argv.includes( '--compare' ) ? 2 : 0 ) );
export const PROFILE_DIR = opt( 'profile-dir', path.join( os.tmpdir(), 'ponlai-profile-frame-chrome' ) );
export const PRELOAD_WAIT = Number( opt( 'preload-wait', 60 ) );
export const REPEAT = Math.max( 1, Number( opt( 'repeat', 1 ) ) );
export const EXTRA_Q = opt( 'q', '' );
// else the art-review scene
export const GAME_PAGE = new URLSearchParams( EXTRA_Q ).has( 'game' );
export const ACCEPT = flags.has( '--accept' );
export const VSYNC = flags.has( '--vsync' ) || ACCEPT || DISPLAY || PLAY;
export const STRICT = flags.has( '--strict' );
if ( STRICT && ! ACCEPT ) throw new Error( '--strict goes with --accept' );
// the frame interval to hold (ms), the slack allowed on its median and p95 (vblank timestamps
// jitter by a few tenths), and the longest frame allowed
export const TARGET = Number( opt( 'target', 16.7 ) ), TARGET_SLACK = 0.5, ACCEPT_MAX = 25;
export const TIMESTAMP_MODE = opt( 'timestamps', ACCEPT ? 'auto' : DISPLAY ? 'off' : 'on' );
if ( ! [ 'on', 'off', 'both', 'auto' ].includes( TIMESTAMP_MODE ) ) throw new Error( '--timestamps on | off | both | auto' );
if ( ACCEPT && TIMESTAMP_MODE === 'on' ) throw new Error( '--accept judges the frame rate a player sees: --timestamps auto (the default), both or off' );
if ( TIMESTAMP_MODE === 'auto' && ! ACCEPT ) throw new Error( '--timestamps auto picks scenes by their acceptance verdict: it goes with --accept' );
export const SCALES = opt( 'scales', '' ).split( ',' ).map( ( x ) => x.trim() ).filter( Boolean ).map( Number );
if ( SCALES.some( ( x ) => ! ( x > 0 ) ) ) throw new Error( '--scales takes a list of positive numbers, e.g. 1,0.9,0.75' );
export const HOOKS = opt( 'hooks', 'on' ) !== 'off';
export const IDLE_THRESHOLD = Number( opt( 'idle-threshold', 15 ) );
export const IDLE_WAIT = Number( opt( 'idle-wait', MODE === 'reload' ? 60 : 20 ) );
export const LOAD_TIMELINE = opt( 'load-timeline', 'on' ) !== 'off';
export const CONTENDED_OK = flags.has( '--contended' );
export const EXIT_CONTENDED = 3;
export const DETAIL = flags.has( '--detail' );
export const RAW = flags.has( '--raw' );
export const FRESH = flags.has( '--fresh' );
export const SCREENSHOTS = flags.has( '--screenshots' );
export const SCALE_LOG = flags.has( '--scale-log' );
export const HANG_SECONDS = Number( opt( 'hang', 180 ) );
const compareIndex = argv.indexOf( '--compare' );
export const COMPARE = compareIndex >= 0 ? [ argv[ compareIndex + 1 ], argv[ compareIndex + 2 ] ] : null;
export const URL_A = COMPARE ? COMPARE[ 0 ] : positional[ 0 ] ?? 'http://127.0.0.1:5191/';
export const sceneNames = ( opt( 'scenes', opt( 'scene', '' ) ) || Object.keys( SCENES ).filter( ( name ) => ! SCENES[ name ].parked && ! SCENES[ name ].byName ).join( ',' ) ).split( ',' ).map( ( s ) => s.trim() ).filter( Boolean );
for ( const name of sceneNames ) if ( ! SCENES[ name ] ) throw new Error( `unknown scene ${ name } (--list)` );
const stamp = new Date().toISOString().replace( /[:.]/g, '-' ).slice( 0, 19 );
export const LABEL = opt( 'label', COMPARE ? `compare-${ stamp }` : TOGGLE ? `toggle-${ stamp }` : `profile-${ stamp }` );
if ( COMPARE && TOGGLE ) throw new Error( '--toggle A/Bs inside one page: give one url, not --compare' );
if ( TOGGLE && MODE === 'reload' ) throw new Error( '--toggle needs --mode page' );
// the camera is dragged through page mode's windows and an A/B's slices; a reload or a toggle has
// no window to drag it through
if ( MOTION === 'user' && ( MODE === 'reload' || TOGGLE ) ) throw new Error( '--motion user and --play drive the page mode\'s window: no --mode reload or --toggle' );
if ( INSTRUMENTS && ( COMPARE || TOGGLE || ACCEPT || SCALES.length || MODE === 'reload' || TIMESTAMP_MODE !== 'on' ) ) throw new Error( '--instruments records one page\'s windows in page mode with timestamps on: no --compare, --toggle, --accept, --scales, --mode reload or --timestamps' );
if ( PLAY && ( COMPARE || ACCEPT || SCALES.length ) ) throw new Error( '--play measures one page: no --compare, --accept or --scales' );
if ( DISPLAY && ( TOGGLE || ACCEPT || SCALES.length || MODE === 'reload' ) ) throw new Error( '--display is for profile runs and --compare in page mode (no --toggle, --accept, --scales or --mode reload)' );
// a headed window takes over the user's screen: only while they allow it (tools/kit/display-gate.mjs)
if ( DISPLAY ) requireDisplayAllowed( 'profile-frame --display' );
if ( ( ACCEPT || SCALES.length ) && ( COMPARE || TOGGLE ) ) throw new Error( '--accept and --scales are for profile runs, not --compare or --toggle' );
// the page reads the first of a repeated option, so a dpr in the url or --q would win over --scales
if ( SCALES.length && [ new URL( URL_A ).search.slice( 1 ), EXTRA_Q ].some( ( q ) => new URLSearchParams( q ).has( 'dpr' ) ) ) throw new Error( '--scales sets the dpr option itself: remove dpr from the url and --q' );
// Pins a tier at its baseline (packages/render/Quality.ts: the output over the tier's upscale per
// axis) by the page's `dpr`, so every run measures the level that trade-offs are judged at.
const UNPINNED = flags.has( '--unpinned' );
export const BASELINE_DPR = 'dynamic' in QUALITY_TABLE[ QUALITY ].render && ! UNPINNED && ! ACCEPT && ! DISPLAY && ! SCALES.length &&
	! [ new URL( URL_A ).search.slice( 1 ), COMPARE ? new URL( COMPARE[ 1 ] ).search.slice( 1 ) : '', EXTRA_Q ].some( ( q ) => new URLSearchParams( q ).has( 'dpr' ) )
	? String( dynamicRange( H, SCALE, QUALITY_TABLE[ QUALITY ].render, OUTPUT_PIXEL_RATIO_CAP ).baseline ) : '';
export const OUT = opt( 'out', path.join( 'artifacts/perf', LABEL ) );
// Off for an A/B or an acceptance run, so neither side starts from a scale the other, or an earlier
// run, settled at.
export const DRS_STORE = flags.has( '--drs-store' ) ? 'drsStore=on' : COMPARE || ACCEPT ? 'drsStore=off' : '';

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
	// uncapped: the frame interval measures the work, not the display's refresh
	...( VSYNC ? [] : [ '--disable-gpu-vsync', '--disable-frame-rate-limit' ] ),
	// unquantised timestamp queries (Chrome rounds them to 100 µs otherwise)
	'--enable-webgpu-developer-features', '--disable-dawn-features=timestamp_quantization',
	'--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows',
];
// the passes' labels on Metal's encoders, for an Instruments trace (instruments.mjs)
if ( INSTRUMENTS ) CHROME_ARGS.push( '--enable-dawn-features=use_user_defined_labels_in_backend' );
