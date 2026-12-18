// Captures an islander's clip at every frame from one time to another and lays the frames out as one contact sheet.
//
// It answers what a clip does over a stretch of its frames, read from stills: a pose that jumps
// for one frame, a head that swings back, a foot that slides. At 30 frames a second a 0.3 s event
// is nine consecutive cells, each labelled with its frame and time. It only combines tools that
// exist: the motion preview (motions.html, app/motions/MotionPage.ts; its options in
// docs/reference/url-options.md, The motion preview) shows the clip at a time in the test mode,
// tools/kit/parity/capture-set.mjs captures the frames as ad-hoc views of one warm page (each
// reached by the scene jump to its `t`, so each equals a fresh load of it), and `tools/kit/img.py
// sheet` lays them out. For one still, load the preview with tools/kit/capture.mjs instead.
//
// Usage:
//   node tools/island/motion-sheet.mjs <motion> <from> <to> [--side three-quarter] [--url base]
//       [--size 640x800@1] [--cols 9] [--joints] [--close] [--report url] [--q "extra&query"] [--out file]
//   node tools/island/motion-sheet.mjs Sit 3.9 4.5 --side side --url http://127.0.0.1:6400/
//
// Options:
//   motion            a clip (Idle, Walk, Jog, Reach, KneelDown, Kneel, KneelUp, SitDown, Sit,
//                     StandUp, LieDown, GetUp) or a sequence (sit, lie, walk, kneel, wake): the
//                     preview's `motion` option
//   from, to          the times (s) whose frames are captured, both ends included
//   --side s          front, side, top or three-quarter: the preview's `motionView` (three-quarter)
//   --url base        the server, its root (default http://127.0.0.1:5190/, the dev server)
//   --size WxH@dpr    each frame's CSS size and device pixel ratio (640x800@1)
//   --cols n          the sheet's columns (9)
//   --joints          shows the skeleton's joints over the islander
//   --close           frames the islander as it is in each frame, not the whole motion (`motionClose`)
//   --report url      a motion check's report, whose flags mark the preview's timeline in each cell
//   --q query         extra query options for every frame
//   --out file        the sheet (default artifacts/captures/motion-sheets/<motion>-<from>-<to>-<side>.png
//                     under the working directory)
//
// The frames are those whose number (the time times 30, the clips' rate) lies from `from` to `to`;
// each is captured at its exact time (`t=<frame>/30`), so a time between two frames starts at the
// next. A time past the motion's length wraps round, as the preview plays it in a loop, so a
// loop's seam is captured by running past its end. At most MAX_FRAMES a sheet.
//
// Output: the frames as <name>/f<frame>.png (and capture-set's .json and .log beside them) next to
// the sheet, and the sheet: the frames in order, --cols to a row, each labelled
// `<frame>  <time> s`, with the preview's own readout (the motion, its time and frame) drawn in the
// cell's corner. Stdout: capture-set's lines, then the sheet's path.
//
// GPU lock and browser: capture-set's headless pages, each leasing a shared slot of the GPU lock
// (docs/reference/gpu-lock.md); the sheet takes neither. It needs a server of this checkout serving
// motions.html (tools/kit/serve.mjs dev).
//
// Cost: a page load, then a scene jump and a capture per frame (about a second each), and the sheet.
//
// Exit codes: 0 the sheet written; 1 a capture or the sheet failed; 2 bad usage.
import '../kit/help.mjs';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { ROOT, outputDir } from '../kit/root.mjs';

const CLIPS = [ 'Idle', 'Walk', 'Jog', 'Reach', 'KneelDown', 'Kneel', 'KneelUp', 'SitDown', 'Sit', 'StandUp', 'LieDown', 'GetUp' ];
const MOTIONS = [ ...CLIPS, 'sit', 'lie', 'walk', 'kneel', 'wake' ];
const SIDES = [ 'front', 'side', 'top', 'three-quarter' ];
const FRAME_RATE = 30;
const MAX_FRAMES = 150;

const usage = ( why ) => {

	console.error( `motion-sheet: ${ why } (node tools/island/motion-sheet.mjs --help)` );
	process.exit( 2 );

};

const args = process.argv.slice( 2 );
const positional = [];
const options = { side: 'three-quarter', url: 'http://127.0.0.1:5190/', size: '640x800@1', cols: '9', joints: false, close: false, report: null, q: '', out: null };
for ( let i = 0; i < args.length; i ++ ) {

	const a = args[ i ];
	if ( ! a.startsWith( '--' ) ) {

		positional.push( a );
		continue;

	}
	const key = a.slice( 2 );
	if ( key === 'joints' || key === 'close' ) options[ key ] = true;
	else if ( key in options && i + 1 < args.length ) options[ key ] = args[ ++ i ];
	else usage( `unknown option ${ a }` );

}
const [ motion, fromText, toText ] = positional;
if ( positional.length !== 3 ) usage( 'give a motion and the times from and to' );
if ( ! MOTIONS.includes( motion ) ) usage( `no motion '${ motion }' (${ MOTIONS.join( ', ' ) })` );
if ( ! SIDES.includes( options.side ) ) usage( `no side '${ options.side }' (${ SIDES.join( ', ' ) })` );
const from = Number( fromText ), to = Number( toText );
if ( ! ( Number.isFinite( from ) && Number.isFinite( to ) && from >= 0 && to >= from ) ) usage( 'the times must be numbers, 0 <= from <= to' );
if ( ! /^\d+x\d+(@[\d.]+)?$/.test( options.size ) ) usage( `bad --size ${ options.size }` );
const cols = Number( options.cols );
if ( ! ( Number.isInteger( cols ) && cols > 0 ) ) usage( `bad --cols ${ options.cols }` );

// the frames from `from` to `to`, each at its exact time (a hair of slack for a time written to a
// few decimals, such as 4.2)
const first = Math.ceil( from * FRAME_RATE - 1e-6 ), last = Math.floor( to * FRAME_RATE + 1e-6 );
const frames = [];
for ( let f = first; f <= last; f ++ ) frames.push( f );
if ( ! frames.length ) usage( `no frame lies from ${ from } s to ${ to } s` );
if ( frames.length > MAX_FRAMES ) usage( `${ frames.length } frames: at most ${ MAX_FRAMES } a sheet` );

const name = `${ motion }-${ fromText }-${ toText }-${ options.side }`;
const sheet = path.resolve( options.out ?? path.join( outputDir( '', 'captures' ), 'motion-sheets', `${ name }.png` ) );
const dir = sheet.replace( /\.png$/, '' );
rmSync( dir, { recursive: true, force: true } );
mkdirSync( dir, { recursive: true } );

const base = options.url.replace( /\/?$/, '/' ) + 'motions.html';
const common = [ `motion=${ motion }`, `motionView=${ options.side }`, ...( options.joints ? [ 'joints' ] : [] ), ...( options.close ? [ 'motionClose' ] : [] ),
	...( options.report ? [ `motionReport=${ encodeURIComponent( options.report ) }` ] : [] ), ...( options.q ? [ options.q ] : [] ) ].join( '&' );
const views = frames.flatMap( ( f ) => [ '--view', `f${ String( f ).padStart( 4, '0' ) }:t=${ f / FRAME_RATE }&${ common }` ] );
const capture = spawnSync( process.execPath, [ 'tools/kit/parity/capture-set.mjs', base, dir, ...views, '--size', options.size, '--jobs', '1' ], { cwd: ROOT, stdio: 'inherit' } );
if ( capture.status !== 0 ) {

	console.error( `motion-sheet: capture-set exited ${ capture.status ?? capture.signal }` );
	process.exit( 1 );

}
const captured = readdirSync( dir ).filter( ( f ) => /^f\d+\.png$/.test( f ) ).sort();
if ( captured.length !== frames.length ) {

	console.error( `motion-sheet: ${ captured.length } of ${ frames.length } frames captured in ${ dir }` );
	process.exit( 1 );

}
const labels = frames.map( ( f ) => `${ f }  ${ ( f / FRAME_RATE ).toFixed( 3 ) } s` ).join( ',' );
const laid = spawnSync( 'uv', [ 'run', 'tools/kit/img.py', 'sheet', ...captured.map( ( f ) => path.join( dir, f ) ), '--labels', labels, '--cols', String( cols ), '--out', sheet ], { cwd: ROOT, stdio: 'inherit' } );
if ( laid.status !== 0 ) {

	console.error( `motion-sheet: img.py sheet exited ${ laid.status ?? laid.signal }` );
	process.exit( 1 );

}
console.log( `motion-sheet: ${ frames.length } frames, ${ frames[ 0 ] } to ${ frames.at( - 1 ) }: ${ sheet }` );
