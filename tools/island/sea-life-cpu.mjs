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
// With `--views` it answers "what does it take at the game's views, and where does it go" too: the
// same rounds through the island camera's view at its nearest zoom (ISLAND_NEAREST), at the
// distance the game is played at (PLAY_DISTANCE) and at its farthest zoom, each culling as a frame
// does (a school out of the view carried, a group out of it not drawn), its mean split into the
// schools' steps, their carries, the large swimmers' steps, the minds' thoughts and the drawing
// (the update less its advance), with the share of the schools' steps simulated.
//
// Usage:
//   node tools/island/sea-life-cpu.mjs [url] [--night] [--views] [--q query]
//
// Options:
//   url        the page (default http://127.0.0.1:5190/, the dev server); a production preview needs
//              `debug` in the query (--q)
//   --night    by night instead of by day
//   --views    also at the game's views (above)
//   --q query  the page's query (default `paused&t=12&dpr=1`, the probe's)
//
// Output: stdout, JSON: the swimmers' count and, per round, the mean, median, 95th percentile and
// largest update (ms); with `--views`, per view its distance (m), its rounds and its split (ms a
// frame, the rounds' mean).
//
// GPU lock and browser: a shared slot, through tools/kit/probe.mjs (a page in Chrome).
//
// Cost: a page load (some half a minute with the world cached) and some ten seconds of frames (with
// `--views`, some forty).
//
// Exit codes: 0 measured; 1 the probe failed; 2 bad usage.
import '../kit/help.mjs';
import { spawnSync } from 'node:child_process';
import { ROOT } from '../kit/root.mjs';

const FROM = 600, FRAMES = 600, ROUNDS = 3;

const args = process.argv.slice( 2 );
let url = 'http://127.0.0.1:5190/', q = null, elevation = 30, views = false;
for ( let i = 0; i < args.length; i ++ ) {

	const a = args[ i ];
	if ( a === '--night' ) elevation = - 10;
	else if ( a === '--views' ) views = true;
	else if ( a === '--q' ) q = args[ ++ i ];
	else if ( a.startsWith( 'http' ) ) url = a;
	else {

		console.error( `sea-life-cpu: unknown option ${ a } (--help for the manual)` );
		process.exit( 2 );

	}

}

// (the island view's nearest zoom and the distance the game is played at: IslandFraming.ts
// ISLAND_NEAREST, PLAY_DISTANCE; the farthest, the island controls' `maxDistance`)
const NEAR = 35, PLAY = 70;
const probe = `( () => {
	const S = P.seaLife, N = ${ FRAMES }, C = P.controls;
	// the parts timed: wrapped on the instance and on the simulations' prototypes
	const T = { advance: 0, schoolStep: 0, carry: 0, packStep: 0, think: 0, steps: 0, carries: 0 };
	const wrap = ( obj, name, key, count ) => { const f = obj[ name ]; obj[ name ] = function ( ...a ) { const t0 = performance.now(); const r = f.apply( this, a ); T[ key ] += performance.now() - t0; if ( count ) T[ count ] ++; return r; }; return () => { obj[ name ] = f; }; };
	const school = Object.getPrototypeOf( S.runs.find( ( r ) => r.g.school ).sim ), pack = S.runs.find( ( r ) => r.g.pack );
	const unwrap = ${ views } ? [ wrap( S, 'advance', 'advance' ), wrap( S, 'think', 'think' ), wrap( school, 'step', 'schoolStep', 'steps' ), wrap( school, 'carry', 'carry', 'carries' ), ...( pack ? [ wrap( Object.getPrototypeOf( pack.sim ), 'step', 'packStep' ) ] : [] ) ] : [];
	const rounds = ( view ) => {
		const out = [];
		for ( const k in T ) T[ k ] = 0;
		let update = 0;
		for ( let round = 0; round < ${ ROUNDS }; round ++ ) {
			S.reset();
			S.update( ${ FROM }, 1 / 60, view, ${ elevation }, 0 );
			for ( const k in T ) T[ k ] = 0;
			const ts = [];
			const t0 = performance.now();
			for ( let k = 1; k <= N; k ++ ) {
				const a = performance.now();
				S.update( ${ FROM } + k / 60, 1 / 60, view, ${ elevation }, 0 );
				ts.push( performance.now() - a );
			}
			const total = performance.now() - t0;
			update += total;
			ts.sort( ( a, b ) => a - b );
			out.push( { mean: +( total / N ).toFixed( 3 ), p50: +ts[ N >> 1 ].toFixed( 3 ), p95: +ts[ Math.floor( N * 0.95 ) ].toFixed( 3 ), max: +ts[ N - 1 ].toFixed( 3 ) } );
		}
		// (the split: the last round's parts, a frame's mean)
		const f = ( v ) => +( v / N ).toFixed( 3 );
		const split = { schoolStep: f( T.schoolStep ), carry: f( T.carry ), packStep: f( T.packStep ), think: f( T.think ), advance: f( T.advance ), draw: f( update / ${ ROUNDS } - T.advance ), simulated: +( T.steps / Math.max( 1, T.steps + T.carries ) ).toFixed( 2 ) };
		return { rounds: out, split };
	};
	const all = rounds( undefined );
	const result = { swimmers: S.groups.reduce( ( n, g ) => n + g.members.length, 0 ), rounds: all.rounds };
	if ( ${ views } ) {
		// a camera of its own (the page's left as it is): on the line from the island view's pivot
		// to the camera, at each distance; the farthest about the pivot a zoom out goes back to
		const cam = C.camera.clone(), dir = C.camera.position.clone().sub( C.target ).normalize();
		result.views = {};
		for ( const [ name, d ] of [ [ 'near', ${ NEAR } ], [ 'play', ${ PLAY } ], [ 'far', C.maxDistance ] ] ) {
			const pivot = ( name === 'far' && C.home ? C.home : C.target ).clone();
			cam.position.copy( pivot ).addScaledVector( dir, d );
			cam.lookAt( pivot );
			cam.updateMatrixWorld( true );
			const view = cam.projectionMatrix.clone().multiply( cam.matrixWorldInverse );
			const r = rounds( view );
			result.views[ name ] = { distance: +d.toFixed( 1 ), means: r.rounds.map( ( o ) => o.mean ), ...r.split };
		}
		unwrap.forEach( ( u ) => u() );
	}
	return result;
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
