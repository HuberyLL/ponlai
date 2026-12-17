// Checks that the island's plants drawn at amounts set on a running page are what a load at those amounts draws.
//
// It answers "does `__PONLAI__.resources.show( left, size )` (packages/island/world/ResourceView.ts)
// draw what a fresh load given the same amounts draws (the `amounts` URL option), byte for byte":
// the plants hidden and resized in place (render's vegetation/PlantInstances.ts `resize`), their
// shadows in the sun's map, the sea's mirror, the culls and the levels. Run it after a change to
// either file, or to what draws the pines, the palms, the shrubs or the bamboo.
//
// Usage:
//   node tools/island/verify-plant-amounts.mjs <baseUrl> <outDir> [--seed 1] [--size medium]
//       [--times noon,dusk] [--quality ultra] [--view-size 1920x1080@2] [--subjects pines,palm,bamboo]
//
// Options:
//   --seed, --size   the world (seed 1, medium)
//   --times a,b      the scenes each view is captured at: noon, sunset, dusk (noon,dusk)
//   --quality q      the tier (the reference, ultra)
//   --view-size s    the viewport, CSS size and pixel ratio (1920x1080@2: the 4K output the rules
//                    judge at)
//   --subjects a,b   the views (every one): `pines` (the world's largest pine felled, the pine
//                    nearest it at half its size, the shrub nearest it felled; from inland), `palm`
//                    (the tallest palm felled; low from the sea, with the water's mirror), `bamboo`
//                    (the clump of four culms or more farthest out in its grove cut to half of
//                    them; from outside the grove)
//
// It builds the world's roster headless (packages/island/world/WorldLand.ts, the page's own land:
// tools/island/verify-resources.mjs), picks the subjects from it and frames each with a free
// camera. Each view is captured three ways by tools/kit/parity/capture-set.mjs, one page at a
// time: `whole` (nothing taken), `run` (the page loaded whole, three frames drawn, then
// `__PONLAI__.resources.show` with the amounts) and `fresh` (a load with `amounts=`). `run` must
// equal `fresh` to the pixel, and differ from `whole` (the subjects are in view). The
// subjects' crops (the frame's middle, where the camera aims) go to `<outDir>/crops/`.
//
// Output: `<outDir>/<view>-<way>.png` (capture-set's set, with its JSON and logs), `crops/`, and a
// line per view on stdout: run against fresh (identical or not) and against whole (the pixels that
// differ), then PASS or FAIL.
//
// GPU lock and browser: capture-set's (each page leases a shared slot of the lock); one page at a
// time. Cost: a page load per capture (every view's camera is an eval of its own, so capture-set
// loads a fresh page after it): about a minute a capture on the dev server.
//
// Exit codes: 0 every view's run equals its fresh load and differs from its whole one; 1 a view
// differs or a capture failed; 2 bad usage.
import '../kit/help.mjs';
import '../kit/qos.mjs';
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from '../kit/root.mjs';
import { worldLand } from '../../packages/island/world/WorldLand.ts';

const args = process.argv.slice( 2 );
const positional = [], options = {};
for ( let i = 0; i < args.length; i ++ ) {

	if ( args[ i ].startsWith( '--' ) ) options[ args[ i ].slice( 2 ) ] = args[ ++ i ];
	else positional.push( args[ i ] );

}
const KNOWN = [ 'seed', 'size', 'times', 'quality', 'view-size', 'subjects' ];
const TIMES = { noon: 'weather=clear&preset=noon', sunset: 'weather=clear&preset=sunset', dusk: 'weather=fair&preset=dusk' };
const SUBJECTS = [ 'pines', 'palm', 'bamboo' ];
const times = ( options.times ?? 'noon,dusk' ).split( ',' );
const subjects = ( options.subjects ?? SUBJECTS.join( ',' ) ).split( ',' );
if ( positional.length !== 2 || Object.keys( options ).some( ( k ) => ! KNOWN.includes( k ) || options[ k ] === undefined ) || times.some( ( t ) => ! TIMES[ t ] ) || subjects.some( ( s ) => ! SUBJECTS.includes( s ) ) ) {

	console.error( 'usage: node tools/island/verify-plant-amounts.mjs <baseUrl> <outDir> [--seed 1] [--size medium] [--times noon,dusk] [--quality ultra] [--view-size 1920x1080@2] [--subjects pines,palm,bamboo]' );
	process.exit( 2 );

}
const [ base, outDir ] = positional;
const seed = Number( options.seed ?? 1 ), size = options.size ?? 'medium';

// ------------------------------------------------------------------ the subjects

const land = worldLand( seed, size );
const { plants, culms, resources } = land.placed;
const roster = new Map( resources.map( ( r ) => [ r.id, r ] ) );
// the island's middle, which each view looks out from: the resources' mean
const centre = { x: resources.reduce( ( a, r ) => a + r.x, 0 ) / resources.length, z: resources.reduce( ( a, r ) => a + r.z, 0 ) / resources.length };
const near = ( a, b ) => Math.hypot( a.x - b.x, a.z - b.z );
// a resource's id by its kind and foot (Resources.ts `resourceId`), read off the roster
const idOf = ( kind, site ) => resources.find( ( r ) => r.kind === kind && Math.abs( r.x - site.x ) < 1e-9 && Math.abs( r.z - site.z ) < 1e-9 ).id;

const left = {}, grown = {}, views = [];
// a view of `at` (a foot and a height) from the side `toward` (a point), `rise` the eye's climb per
// metre out, its eval's camera
const frame = ( name, at, height, toward, rise = 0.4 ) => {

	const away = Math.hypot( toward.x - at.x, toward.z - at.z ) || 1;
	const dx = ( toward.x - at.x ) / away, dz = ( toward.z - at.z ) / away;
	const d = Math.max( 16, height * 2.4 ), aim = [ at.x, at.y + height * 0.4, at.z ];
	const eye = [ at.x + dx * d, at.y + height * 0.4 + d * rise, at.z + dz * d ];
	views.push( { name, camera: `free( [ ${ eye.join( ', ' ) } ], [ ${ aim.join( ', ' ) } ], 45 );` } );

};
// the point as far beyond `at` from `from` as `at` is from it: a view from the far side
const beyond = ( at, from ) => ( { x: at.x * 2 - from.x, z: at.z * 2 - from.z } );
if ( subjects.includes( 'pines' ) ) {

	// seen from inland
	const pines = [ ...plants.pines ].sort( ( a, b ) => b.scale - a.scale );
	const felled = pines[ 0 ], half = pines.slice( 1 ).sort( ( a, b ) => near( a, felled ) - near( b, felled ) )[ 0 ];
	left[ idOf( 'pine', felled ) ] = 0;
	if ( half ) grown[ idOf( 'pine', half ) ] = 0.5;
	const shrub = [ ...plants.understory.shrub ].sort( ( a, b ) => near( a, felled ) - near( b, felled ) )[ 0 ];
	if ( shrub ) left[ idOf( 'shrub', shrub ) ] = 0;
	frame( 'pines', felled, 14 * felled.scale, centre );

}
if ( subjects.includes( 'palm' ) ) {

	// seen low from the sea, the beach's palms and their mirror in the water
	const palm = [ ...plants.palms ].sort( ( a, b ) => b.height - a.height )[ 0 ];
	left[ idOf( 'palm', palm ) ] = 0;
	frame( 'palm', palm, palm.height, beyond( palm, centre ), 0.12 );

}
if ( subjects.includes( 'bamboo' ) ) {

	// the clump of four culms or more farthest out from its grove's middle, seen from outside the grove
	const groves = new Map();
	for ( const c of culms ) {

		const g = groves.get( c.grove ) ?? { x: 0, z: 0, n: 0 };
		g.x += c.x; g.z += c.z; g.n ++;
		groves.set( c.grove, g );

	}
	const footOf = ( r ) => culms.reduce( ( best, c ) => near( c, r ) < near( best, r ) ? c : best );
	const middleOf = ( r ) => {

		const g = groves.get( footOf( r ).grove );
		return { x: g.x / g.n, z: g.z / g.n };

	};
	const clump = resources.filter( ( r ) => r.kind === 'bamboo' && r.full >= 4 )
		.sort( ( a, b ) => near( b, middleOf( b ) ) - near( a, middleOf( a ) ) )[ 0 ];
	left[ clump.id ] = Math.floor( clump.full / 2 );
	frame( 'bamboo', { x: clump.x, y: footOf( clump ).y, z: clump.z }, clump.size, beyond( clump, middleOf( clump ) ), 0.25 );

}
for ( const id of Object.keys( left ) ) if ( ! roster.has( id ) ) throw new Error( `verify-plant-amounts: ${ id } is not in the roster` );
const amounts = [ ...new Set( [ ...Object.keys( left ), ...Object.keys( grown ) ] ) ].map( ( id ) => `${ id }=${ left[ id ] ?? 1 }${ grown[ id ] !== undefined ? `@${ grown[ id ] }` : '' }` ).join( ';' );
const show = `s.resources.show( ${ JSON.stringify( left ) }, ${ JSON.stringify( grown ) } );`;
console.log( `world ${ seed }:${ size }; amounts ${ amounts }` );

// ------------------------------------------------------------------ the captures

mkdirSync( outDir, { recursive: true } );
const world = `seed=${ seed }&size=${ size }`;
const set = [];
for ( const v of views ) for ( const t of times ) {

	const q = `${ world }&${ TIMES[ t ] }`;
	set.push( { name: `${ v.name }-${ t }-whole`, q, eval: v.camera } );
	// (three frames drawn whole first: the buffers rewritten in place, not first written)
	set.push( { name: `${ v.name }-${ t }-run`, q, eval: `await frames( 3 ); ${ show } ${ v.camera }` } );
	set.push( { name: `${ v.name }-${ t }-fresh`, q: `${ q }&amounts=${ encodeURIComponent( amounts ) }`, eval: v.camera } );

}
const file = path.join( path.resolve( outDir ), 'views.in.json' );
writeFileSync( file, JSON.stringify( set, null, 1 ) );
const captured = spawnSync( process.execPath, [ path.join( ROOT, 'tools/kit/parity/capture-set.mjs' ), base, outDir, '--views-file', file, '--jobs', '1',
	'--quality', options.quality ?? 'ultra', '--size', options[ 'view-size' ] ?? '1920x1080@2' ], { stdio: 'inherit', cwd: ROOT } );
if ( captured.status !== 0 ) {

	console.error( `verify-plant-amounts: capture-set exited ${ captured.status }` );
	process.exit( 1 );

}

// ------------------------------------------------------------------ the comparisons

const img = ( ...a ) => spawnSync( 'uv', [ 'run', path.join( ROOT, 'tools/kit/img.py' ), ...a ], { encoding: 'utf8', cwd: ROOT } );
const diff = ( a, b ) => {

	const r = img( 'diff', path.join( outDir, `${ a }.png` ), path.join( outDir, `${ b }.png` ), '--json' );
	if ( r.status !== 0 ) throw new Error( `img.py diff ${ a } ${ b }: ${ r.stderr }` );
	return JSON.parse( r.stdout ).pairs[ 0 ];

};
let failed = false;
const [ w, h, dpr ] = ( options[ 'view-size' ] ?? '1920x1080@2' ).split( /[x@]/ ).map( Number );
const box = `subject=${ Math.round( w * dpr * 0.3 ) },${ Math.round( h * dpr * 0.15 ) },${ Math.round( w * dpr * 0.4 ) },${ Math.round( h * dpr * 0.7 ) }`;
for ( const v of views ) for ( const t of times ) {

	const name = `${ v.name }-${ t }`, same = diff( `${ name }-run`, `${ name }-fresh` ), taken = diff( `${ name }-whole`, `${ name }-run` );
	const ok = same.identical && ! taken.identical;
	failed ||= ! ok;
	console.log( `${ ok ? 'ok  ' : 'FAIL' } ${ name }: run against fresh ${ same.identical ? 'identical' : `differs (max ${ same.max }, ${ same.over[ '1' ] } pixels over 1)` }; against whole ${ taken.identical ? 'identical (nothing taken in view)' : `${ taken.over[ '1' ] } pixels over 1` }` );
	img( 'crop', path.join( outDir, `${ name }-whole.png` ), path.join( outDir, `${ name }-run.png` ), '--box', box, '--out', path.join( outDir, 'crops' ) );

}
console.log( failed ? 'FAIL' : 'PASS' );
process.exit( failed ? 1 : 0 );
