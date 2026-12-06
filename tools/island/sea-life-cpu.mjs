// Measures the sea's life's update on the page's main thread: its CPU time a frame.
//
// It answers "how much of a frame's CPU time does the sea's life take": the stepped runs (the
// schools, the large swimmers' groups and what steers them) and the writing of every creature's
// pose, every group drawn (no view culls any). On a page of the island it starts the sea's life
// afresh (a scene jump) at scene time FROM, then times FRAMES frames at 60 a second, ROUNDS rounds,
// each started afresh; by day (the sun 30 degrees up) or, with `--night`, by night (10 degrees
// under). The page's own frames keep running, so a round's mean includes nothing of theirs: the
// update is called and timed directly (packages/island/life/SeaLife.ts `update`).
//
// Usage:
//   node tools/island/sea-life-cpu.mjs [url] [--night] [--q query]
//
// Options:
//   url        the page (default http://127.0.0.1:5190/, the dev server); a production preview needs
//              `debug` in the query (--q)
//   --night    by night instead of by day
//   --q query  the page's query (default `paused&t=12&dpr=1`, the probe's)
//
// Output: stdout, JSON: the swimmers' count and, per round, the mean, median, 95th percentile and
// largest update (ms).
//
// GPU lock and browser: a shared slot, through tools/kit/probe.mjs (a page in Chrome).
//
// Cost: a page load (some half a minute with the world cached) and some ten seconds of frames.
//
// Exit codes: 0 measured; 1 the probe failed; 2 bad usage.
import '../kit/help.mjs';
import { spawnSync } from 'node:child_process';
import { ROOT } from '../kit/root.mjs';

const FROM = 600, FRAMES = 600, ROUNDS = 3;

const args = process.argv.slice( 2 );
let url = 'http://127.0.0.1:5190/', q = null, elevation = 30;
for ( let i = 0; i < args.length; i ++ ) {

	const a = args[ i ];
	if ( a === '--night' ) elevation = - 10;
	else if ( a === '--q' ) q = args[ ++ i ];
	else if ( a.startsWith( 'http' ) ) url = a;
	else {

		console.error( `sea-life-cpu: unknown option ${ a } (--help for the manual)` );
		process.exit( 2 );

	}

}

const probe = `( () => {
	const S = P.seaLife, N = ${ FRAMES }, out = [];
	for ( let round = 0; round < ${ ROUNDS }; round ++ ) {
		S.reset();
		S.update( ${ FROM }, 1 / 60, undefined, ${ elevation }, 0 );
		const ts = [];
		const t0 = performance.now();
		for ( let k = 1; k <= N; k ++ ) {
			const a = performance.now();
			S.update( ${ FROM } + k / 60, 1 / 60, undefined, ${ elevation }, 0 );
			ts.push( performance.now() - a );
		}
		const total = performance.now() - t0;
		ts.sort( ( a, b ) => a - b );
		out.push( { mean: +( total / N ).toFixed( 3 ), p50: +ts[ N >> 1 ].toFixed( 3 ), p95: +ts[ Math.floor( N * 0.95 ) ].toFixed( 3 ), max: +ts[ N - 1 ].toFixed( 3 ) } );
	}
	return { swimmers: S.groups.reduce( ( n, g ) => n + g.members.length, 0 ), rounds: out };
} )()`;

const r = spawnSync( process.execPath, [ 'tools/kit/probe.mjs', url, ...( q ? [ '--q', q ] : [] ), '--timeout', '240000', '--frames', '3', '--eval', probe ], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 } );
if ( r.status !== 0 ) {

	process.stderr.write( r.stdout + r.stderr );
	process.exit( 1 );

}
// (the probe's record: the eval step's value)
const step = JSON.parse( r.stdout ).queries?.[ 0 ]?.steps?.find( ( s ) => 'value' in s );
if ( ! step ) {

	process.stderr.write( r.stdout );
	process.exit( 1 );

}
console.log( JSON.stringify( { night: elevation < 0, ...step.value } ) );
