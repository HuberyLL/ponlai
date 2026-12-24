// A world's land with its grids and its record, for the game's checks: made once, then read from disk.
//
// Making a land takes some seconds of one core, and two dozen checks play on the same few. A land is
// kept under everything it is made of: the node version, its name and the contents of every source
// file that makes it (tools/island/verify-cache.mjs `sourceGraph`). A change to any of them makes it
// again, so a check never plays on an older one. The files lie in the main checkout's
// artifacts/verify-cache/lands/, which every worktree shares; past KEPT of them the ones read longest
// ago go. A file that cannot be read is made again.
//
// A module; it prints nothing. The checks of the world itself never read it: they make their own.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deserialize, serialize } from 'node:v8';
import { islandRecordOf, recordInput } from '../../packages/game/sim/grid.ts';
import { LandLattice } from '../../packages/island/world/LandLattice.ts';
import { worldLand } from '../../packages/island/world/WorldLand.ts';
import { ROOT } from '../kit/root.mjs';
import { sourceGraph, storeDir } from '../island/verify-cache.mjs';

const KEPT = 12;
let sources = null;

function fileOf( name ) {

	if ( ! sources ) {

		const hash = createHash( 'sha256' ).update( process.version );
		for ( const file of sourceGraph( join( ROOT, 'packages/game/sim/grid.ts' ), join( ROOT, 'packages/island/world/WorldLand.ts' ), import.meta.filename ) ) hash.update( `${ file }\n` ).update( readFileSync( join( ROOT, file ) ) );
		sources = hash.digest( 'hex' ).slice( 0, 24 );

	}
	return join( storeDir(), 'lands', `${ name }-${ sources }` );

}

/** The land of `seed` and `size`, its grids and its record (packages/game/sim/grid.ts `islandRecordOf`). */
export function storedLand( seed, size ) {

	const file = fileOf( `${ seed }-${ size }` );
	try {

		const { land, grids, record } = deserialize( readFileSync( file ) );
		utimesSync( file, new Date(), new Date() );
		return { land: LandLattice.fromBytes( land ), grids, record };

	} catch { /* not kept yet */ }
	const own = worldLand( seed, size ), record = islandRecordOf( own );
	const dir = join( file, '..' ), mine = `${ file }.${ process.pid }`;
	mkdirSync( dir, { recursive: true } );
	writeFileSync( mine, serialize( { land: own.land.toBytes(), grids: own.grids, record } ) );
	renameSync( mine, file );
	const all = readdirSync( dir ).map( ( f ) => ( { f: join( dir, f ), t: statSync( join( dir, f ), { throwIfNoEntry: false } )?.mtimeMs ?? 0 } ) ).sort( ( a, b ) => b.t - a.t );
	for ( const { f } of all.slice( KEPT ) ) rmSync( f, { force: true } );
	return { land: own.land, grids: own.grids, record };

}

/** What a game stands on (grid.ts `recordInput`), with the world's name and its record, as a page
 * hands them over. */
export function storedInput( seed, size ) {

	const { land, grids, record } = storedLand( seed, size );
	return { ...recordInput( record, land, grids ), world: { seed: String( seed ), size }, island: record };

}
