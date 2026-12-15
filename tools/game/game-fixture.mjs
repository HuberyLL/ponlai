// The island for the CPU-only game checks (verify-game.mjs, verify-save.mjs): the page's default land (seed 1, the
// medium size: WorldLand.ts `worldLand`), its grids, its resources' roster and its record (`island`); the game's version its saves record
// (`VERSION`, package.json's, as the page's); the steps both checks play a game with
// (`farthestOpen`, `run`, `placeFirst`); and the interface's catalogues as node can import them
// (`importCatalogues`), for the tools that write in the interface's words (play-game.mjs,
// verify-game.mjs).
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { assert } from '../kit/assert-count.mjs';
import { act } from '../../packages/game/sim/agent.ts';
import { worldLand } from '../../packages/island/world/WorldLand.ts';
import { islandRecordOf, recordInput } from '../../packages/game/sim/grid.ts';

/** The page's default island (seed 1, medium), standing on its record as a page's game does
 * (packages/game/sim/grid.ts `islandRecordOf`, `recordInput`): the walkable ground, the start and the
 * resources the land's job places on it, and the record a session's saves keep. */
const own = worldLand( 1, 'medium' );
export const island = islandRecordOf( own );
export const input = { ...recordInput( island, own.land, own.grids ), world: { seed: '1', size: 'medium' }, island };

/** The game's version, which a save records (Session.save): package.json's, as the page passes. */
export const VERSION = JSON.parse( readFileSync( new URL( '../../package.json', import.meta.url ), 'utf8' ) ).version;

/** A game hour in ticks (a tick is a game second). */
export const HOUR = 3600;

/** the open cell of the main ground farthest from a point */
export function farthestOpen( grid, p ) {

	let best = - 1, bestD = - 1;
	for ( let k = 0; k < grid.open.length; k ++ ) {

		if ( grid.region[ k ] !== grid.main ) continue;
		const d = Math.hypot( grid.centreX( k ) - p.x, grid.centreZ( k ) - p.z );
		if ( d > bestD ) {

			best = k;
			bestD = d;

		}

	}
	return grid.centreOf( best );

}

/** run one action on the islander and step until it ends; returns its outcome */
export function run( sim, call, limit = 86400 ) {

	const v = sim.state.villagers[ 0 ];
	const [ begun ] = act( sim, v.id, [ call ] );
	if ( ! begun.ok ) return begun;
	for ( let t = 0; ( v.action || v.path ) && t < limit; t ++ ) sim.step( 1 );
	assert.equal( v.action, null, `${ call.tool } ends` );
	return v.last.result;

}

/** a building of a kind (a chest unless named) placed at the first open ground that takes it,
 * outward from the island's middle (or in the order of `far`): its point and id */
export function placeFirst( sim, kind = 'chest', far = ( x, z ) => Math.hypot( x, z ) ) {

	const grid = sim.grid;
	const cells = [];
	for ( let k = 0; k < grid.open.length; k ++ ) if ( grid.region[ k ] === grid.main ) cells.push( k );
	const key = new Float64Array( grid.open.length );
	let least = Infinity;
	for ( const k of cells ) least = Math.min( least, key[ k ] = far( grid.centreX( k ), grid.centreZ( k ) ) );
	// in order of `far`, sorting only the cells below a bound that doubles until one takes it
	let low = - Infinity;
	for ( let high = least + 8; low < Infinity; high = high * 2 + 8 ) {

		if ( ! Number.isFinite( high ) ) high = Infinity;
		const ring = cells.filter( ( k ) => key[ k ] >= low && key[ k ] < high ).sort( ( a, b ) => key[ a ] - key[ b ] || a - b );
		for ( const k of ring ) if ( sim.placeBlueprint( kind, grid.centreX( k ), grid.centreZ( k ) ) === null ) return { ...grid.centreOf( k ), id: sim.state.buildings.at( - 1 ).id };
		low = high;

	}
	throw new Error( `no ground took the ${ kind }` );

}

/** Let node import the interface's catalogues (packages/game/ui/i18n/*.json) as the page's bundler does:
 * as a module whose default export is the JSON. Call it before importing the interface's data
 * tables (data/*.ts), which load them, with a dynamic import. */
export function importCatalogues() {

	registerHooks( { load( url, context, next ) {

		if ( ! url.endsWith( '.json' ) || ! url.includes( '/packages/game/ui/i18n/' ) ) return next( url, context );
		return { format: 'module', shortCircuit: true, source: `export default ${ readFileSync( new URL( url ), 'utf8' ) };` };

	} } );

}
