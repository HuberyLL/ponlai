// Checks on the game's page that a saved island is the one the page builds and plays: the record in the save, not the generator's.
//
// A save keeps a record of its island (packages/island/world/IslandRecord.ts), and the page builds
// a saved game's world from it and stands the game's rules on it (app/WorldBoot.ts, app/main.ts,
// packages/game/Game.ts). node checks each part apart (tools/island/verify-island-record.mjs:
// what is built from a record, the game on it, the land job); this checks the page's hand-over of
// the slot's record to the world and to the game. Run it after a change to that hand-over: how the
// page chooses its world and its island (WorldBoot.ts), what it passes the world's start and the
// game (main.ts, WorldStart.ts, WorldChunks.ts) or how the game takes its island (Game.ts,
// Session.ts).
//
// Usage:
//   node tools/game/verify-saved-island.mjs [url]
//
// Options:
//   url   the server (default http://127.0.0.1:5190/, the dev server); the page loads with
//         `debug`, so a production preview works too
//
// What it checks, each a failure when broken:
// - A save of seed 1's small island whose record today's generator would not make
//   (tools/island/world-node.mjs `unlikeRecord`: pines and their resources moved, the start moved,
//   walkable cells cleared), put in the slot before the page's scripts run and resumed by `load`
//   with no world in the address: the page plays the save's world; the game walks the record's
//   ground, starts at its start and holds its resources; the drawn world stands the record's culms,
//   pines, palms, shrubs, resources and outcrops (`__PONLAI__.placement()`; the outcrops by their
//   stones' places, which the page seats on its ground) on the record's land (its identity).
// - Planted faults, so each part is seen to fail: the same page read against the record today's
//   generator makes fails on the ground, the start, the resources and what is drawn; against a
//   record of another land (its draw a hair off), on the land.
// - No error on the page and no failed request. The slot is emptied afterwards.
//
// Output: a line per part with what it saw, then `verify-saved-island: all checks passed` with the
// count of assertions; a failed assertion's message on stderr.
//
// GPU lock and browser: takes the GPU lock shared (docs/reference/gpu-lock.md) and opens headless
// Chrome in a capture profile (tools/kit/capture-browser.mjs).
//
// Cost: about ten seconds in node (the island built twice), then one page load on the low tier at
// 800x450 (its chunks built unless the profile's world cache holds them).
//
// Exit codes: 0 every check passes; 1 a check failed, the page logged an error or a request
// failed; 2 an unknown option.
import '../kit/help.mjs';
import { assert, assertions } from '../kit/assert-count.mjs';
import { acquireGpuLock, releaseGpuLock } from '../kit/gpu-lock.mjs';
import { launchCapture, waitForScene } from '../kit/capture-browser.mjs';
import { runInPage } from '../kit/page-eval.mjs';
import { reviewUrl } from '../kit/page-query.mjs';
import PROJECT from '../project.mjs';
import { unlikeRecord } from '../island/world-node.mjs';
import { recordedLand, worldLand } from '../../packages/island/world/WorldLand.ts';
import { landIdentity, recordWalk } from '../../packages/island/world/IslandRecord.ts';
import { islandRecordOf, recordInput } from '../../packages/game/sim/grid.ts';
import { newGame } from '../../packages/game/sim/Sim.ts';
import { Session } from '../../packages/game/Session.ts';
import { SAVE_KEY } from '../../packages/game/save.ts';
import { VERSION } from './game-fixture.mjs';

let base = PROJECT.url;
for ( const a of process.argv.slice( 2 ) ) {

	if ( a.startsWith( '--' ) ) {

		console.error( `verify-saved-island: unknown option '${ a }'` );
		process.exit( 2 );

	}
	base = a.endsWith( '/' ) ? a : `${ a }/`;

}
const TIMEOUT = 240000;

// the save: a game of the stand-in's on the unlike record
const world = { seed: '1', size: 'small' };
const today = islandRecordOf( worldLand( 1, 'small' ) ), { record } = unlikeRecord( today );
const built = recordedLand( record );
const input = { ...recordInput( record, built.land, built.grids ), world, island: record };
const session = new Session( input, null );
session.install( newGame( input, { seed: 3 } ) );
const text = session.save( VERSION );

// the page's part: what the game plays on and what the world was built of
const READ = `( () => {
	const P = window.__PONLAI__, g = P.game, top = [];
	for ( let k = 0; k < g.sim.grid.top.length; k ++ ) if ( g.sim.grid.top[ k ] ) top.push( k );
	return JSON.parse( JSON.stringify( { world: g.world, start: g.sim.grid.start, top, resources: g.sim.resources.list, placement: P.placement() } ) );
} )()`;

// what the page shows that is not `record`'s, by part
const cells = ( r ) => { const w = recordWalk( r ), out = []; for ( let k = 0; k < w.length; k ++ ) if ( w[ k ] ) out.push( k ); return out; };
const places = ( outcrops ) => outcrops.map( ( o ) => o.stones.map( ( s ) => [ s.x, s.z, s.size ] ) );
const same = ( a, b ) => JSON.stringify( a ) === JSON.stringify( b );
function differs( got, r ) {

	const p = got.placement;
	return {
		world: ! same( got.world, world ),
		ground: ! same( got.top, cells( r ) ),
		start: ! same( got.start, r.start ),
		resources: ! same( got.resources, r.resources ),
		drawn: ! same( [ p.culms, p.pines, p.palms, p.shrubs, p.resources, places( p.outcrops ) ], [ r.culms, r.pines, r.palms, r.shrubs, r.resources, places( r.outcrops ) ] ),
		land: p.identity !== landIdentity( r ),
	};

}

const errors = [];
await acquireGpuLock( 'verify-saved-island', { shared: true } );
const capture = await launchCapture( { viewport: { width: 800, height: 450 }, url: base } );
const { page } = capture;
page.on( 'pageerror', ( e ) => errors.push( `pageerror: ${ e.message }` ) );
page.on( 'console', ( m ) => { if ( m.type() === 'error' ) errors.push( m.text() ); } );
page.on( 'response', ( r ) => { if ( r.status() >= 400 ) errors.push( `${ r.status() } ${ r.url() }` ); } );
page.on( 'requestfailed', ( r ) => errors.push( `${ r.failure()?.errorText } ${ r.url() }` ) );
let failed = false;
try {

	await page.addInitScript( ( [ key, save ] ) => localStorage.setItem( key, save ), [ SAVE_KEY, text ] );
	await page.goto( reviewUrl( `${ base }?game&debug&load&dpr=1&quality=low` ), { timeout: TIMEOUT } );
	await page.waitForFunction( () => window.__PONLAI__?.game?.sim, null, { timeout: TIMEOUT } );
	await waitForScene( page, { frames: 1, timeout: TIMEOUT } );
	const got = await runInPage( page, READ, { timeout: TIMEOUT } );
	const wrong = differs( got, record );
	for ( const [ part, off ] of Object.entries( wrong ) ) assert.equal( off, false, `the page's ${ part } is the saved record's` );
	console.log( `saved: the page plays seed 1 small from its save; the game walks its ${ got.top.length } cells, starts at ( ${ got.start.x }, ${ got.start.z } ) and holds its ${ got.resources.length } resources; the world stands its plants, resources and outcrops on its land` );
	// planted: the same page against today's generator's record, and against another land's
	const against = differs( got, today );
	for ( const part of [ 'ground', 'start', 'resources', 'drawn' ] ) assert.ok( against[ part ], `read against today's record, the ${ part } differs` );
	const other = structuredClone( record );
	other.draw.ox += 1e-9;
	assert.ok( differs( got, other ).land, 'read against another land\'s record, the land differs' );
	console.log( 'planted: read against today\'s record the ground, start, resources and drawn plants differ; against another land\'s, the land' );
	assert.deepEqual( errors, [], 'no error on the page, no failed request' );

} catch ( error ) {

	console.error( error.message );
	if ( errors.length ) console.error( errors.slice( 0, 5 ).join( '\n' ) );
	failed = true;

} finally {

	await page.evaluate( ( key ) => localStorage.removeItem( key ), SAVE_KEY ).catch( () => {} );
	await capture.close().catch( () => {} );
	releaseGpuLock();

}
if ( failed ) process.exit( 1 );
console.log( `verify-saved-island: all checks passed (${ assertions() } assertions)` );
