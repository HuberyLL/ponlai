import type { ThingSite, ThingSites } from '../things/Placed.ts';
import type { CulmSite } from '../things/bamboo/Place.ts';
import { GROUND_CELL, LAND, LAND_N, LandLattice } from './LandLattice.ts';
import type { LandPlacement } from './LandPlacement.ts';
import type { Outcrop } from '../things/outcrop/Place.ts';
import type { Resource } from './Resources.ts';
import { beachStart, landMiddle, type TerrainDraw, type TerrainGrids } from './Terrain.ts';

// What a save keeps of its island: the land, what the terrain is built from, and what the rules read.
//
// A world is generated from its name (WorldSeed.ts), and a change to the generator would make
// another island of the same name. So a save keeps, once, what of its island the game's rules read
// and what the island must be drawn from to agree with them (`IslandRecord`), and a saved game's
// island is built from that record, never from its name (WorldLand.ts `recordedLand`):
// - `land`: the land lattice (LandLattice.ts), as runs (`writeBits`);
// - `area`, `tail`, `draw`: what the terrain's rasters are built from with the land (Terrain.ts
//   `TerrainShape`, `TerrainDraw`), so the terrain is built again rather than saved (4.8 MB);
// - `candidate`: which of the seed's candidates the island is (Playability.ts), for people;
// - `walk`: the ground people walk on, a bit per cell of the game's ground grid (GROUND_CELL over
//   the land lattice's extent: game/sim/grid.ts), as runs;
// - `start`: the game's start (`gameStart`), where a new game's islanders wake: on a beach by the
//   palms, and in a record of an island made without such a beach the land's middle;
// - `culms`, `pines`, `palms`, `shrubs`, `outcrops`: the placement of the land's resources
//   (LandPlacement.ts), which the island draws;
// - `resources`: their roster (Resources.ts), which the rules read.
// The land's height is not kept: the rules do not read it, and the people and buildings the game
// draws stand on the ground the island draws.
//
// The record is plain JSON data in this key order, its numbers at full precision (JSON keeps a
// double exactly), so a record read back is the one written and a game saves to the same bytes.
// `readIsland` checks the record as outside input: its shape, and that it has land and its start
// on its walkable ground; that it is a sound island is tools/island/verify-island-record.mjs's, on
// the kept records and the sample saves' islands.
//
// A bit grid as runs (`writeBits`): its rows in order, joined by `;`, each the lengths of its
// alternating runs in base 36, joined by `,`, the first run a clear one (0 where the row starts set)
// and the last run set (the clear rest of a row is not written; a clear row is empty). The land's
// 2048 x 2048 lattice is a few kB so, and the game's walk grid a few more: a record takes 0.15 to
// 0.9 million characters as measured, most of it the placement (the culms the most).

/** The game's ground grid's cells along a side (game/sim/grid.ts). */
export const WALK_SIDE = Math.round( 2 * LAND.half / GROUND_CELL );

// A palm as a save keeps it: the saves' own format, whatever the island's palms are (things/palm/).
type PalmRecord = ThingSite & { height: number; lean: number; curve: number };

/** What a save keeps of its island (see the header). */
export interface IslandRecord {
	candidate: number;
	land: string;
	area: number;
	tail: [ number, number ] | null;
	draw: TerrainDraw;
	walk: string;
	start: { x: number; z: number };
	culms: CulmSite[];
	pines: ThingSite[];
	palms: PalmRecord[];
	shrubs: ThingSite[];
	outcrops: Outcrop[];
	resources: Resource[];
}

/** The record's keys, in the order written. */
export const ISLAND_KEYS = [ 'candidate', 'land', 'area', 'tail', 'draw', 'walk', 'start', 'culms', 'pines', 'palms', 'shrubs', 'outcrops', 'resources' ] as const;

/** The placement of the land's resources: the part of a record a placement holds too. */
export type RecordedPlacement = Pick<IslandRecord, 'culms' | 'pines' | 'palms' | 'shrubs' | 'outcrops' | 'resources'>;

/** The record's part of a placement (LandPlacement.ts), in the record's order. */
export function recordedPlacement( placed: LandPlacement ): RecordedPlacement {

	const { bamboo = [], pine = [], palm = [], shrub = [] } = placed.plants as { bamboo?: CulmSite[]; pine?: ThingSite[]; palm?: PalmRecord[]; shrub?: ThingSite[] };
	return { culms: bamboo, pines: pine, palms: palm, shrubs: shrub, outcrops: placed.outcrops, resources: placed.resources };

}

/** The things' sites a record keeps (things/Placed.ts), by the things' names: the record's keys are
 * the saves' format, so only this file ties the two. */
export const recordedThings = ( record: RecordedPlacement ): ThingSites => ( { bamboo: record.culms, pine: record.pines, palm: record.palms, shrub: record.shrubs } );

/** The game's start on a land, where a new game's first islanders wake: a place on a beach's sand by
 * the roster's palms (Terrain.ts `beachStart`: the sand people walk on, `walk` a byte per cell of
 * the game's ground grid), and on a land without such sand its middle (Terrain.ts `landMiddle`).
 * A function of the land's rasters, its walkable ground and its roster alone, so a land gives the
 * same start wherever it is asked. */
export function gameStart( terrain: TerrainGrids, walk: Uint8Array, resources: readonly Resource[] ): { x: number; z: number } {

	const cell = ( v: number ) => Math.floor( ( v + LAND.half ) / GROUND_CELL );
	const walks = ( x: number, z: number ) => {

		const i = cell( x ), j = cell( z );
		return i >= 0 && j >= 0 && i < WALK_SIDE && j < WALK_SIDE && walk[ j * WALK_SIDE + i ] === 1;

	};
	return beachStart( terrain, walks, resources.filter( ( r ) => r.kind === 'palm' ) ) ?? landMiddle( terrain );

}

/** A square bit grid of `side` cells as runs (see the header). */
export function writeBits( side: number, has: ( i: number, j: number ) => boolean ): string {

	const rows: string[] = [];
	for ( let j = 0; j < side; j ++ ) {

		const runs: string[] = [];
		let set = false, run = 0;
		for ( let i = 0; i < side; i ++ ) {

			if ( has( i, j ) !== set ) { runs.push( run.toString( 36 ) ); run = 0; set = ! set; }
			run ++;

		}
		if ( set ) runs.push( run.toString( 36 ) );
		rows.push( runs.join( ',' ) );

	}
	// (the clear rows at the end are not written)
	while ( rows.length > 0 && rows[ rows.length - 1 ] === '' ) rows.pop();
	return rows.join( ';' );

}

/** Reads runs back (see the header), calling `set` on each set cell; false when the text is not a
 * grid of `side` cells. */
export function readBits( text: string, side: number, set: ( i: number, j: number ) => void ): boolean {

	const rows = text === '' ? [] : text.split( ';' );
	if ( rows.length > side ) return false;
	for ( let j = 0; j < rows.length; j ++ ) {

		if ( rows[ j ] === '' ) continue;
		const runs = rows[ j ].split( ',' );
		// (a row ends on a set run)
		if ( runs.length % 2 !== 0 ) return false;
		let i = 0;
		for ( let k = 0; k < runs.length; k ++ ) {

			if ( ! /^[0-9a-z]+$/.test( runs[ k ] ) ) return false;
			const n = parseInt( runs[ k ], 36 );
			if ( ( n === 0 && k > 0 ) || i + n > side ) return false;
			if ( k % 2 === 1 ) for ( let q = i; q < i + n; q ++ ) set( q, j );
			i += n;

		}

	}
	return true;

}

/** The land lattice of a record. */
export function recordLand( record: IslandRecord ): LandLattice {

	const land = new LandLattice();
	readBits( record.land, LAND_N, ( i, j ) => land.set( i, j ) );
	return land;

}

/** The walkable ground of a record: a byte per cell of the game's ground grid (game/sim/grid.ts). */
export function recordWalk( record: IslandRecord ): Uint8Array {

	const walk = new Uint8Array( WALK_SIDE * WALK_SIDE );
	readBits( record.walk, WALK_SIDE, ( i, j ) => { walk[ j * WALK_SIDE + i ] = 1; } );
	return walk;

}

/** What a save keeps of an island (see the header): the land (its lattice, its terrain's shape and
 * draw, which candidate it is), the walkable ground (a byte per ground cell), the game's start and
 * the placement of its resources. */
export function islandRecord( island: {
	land: LandLattice; area: number; tail: [ number, number ] | null; draw: TerrainDraw; candidate: number;
	walk: Uint8Array; start: { x: number; z: number }; placed: LandPlacement;
} ): IslandRecord {

	const { land, walk } = island;
	// (a copy through JSON: the record shares nothing with the world, and holds what a save reads back)
	return JSON.parse( JSON.stringify( {
		candidate: island.candidate,
		land: writeBits( LAND_N, ( i, j ) => land.has( i, j ) ),
		area: island.area, tail: island.tail, draw: island.draw,
		walk: writeBits( WALK_SIDE, ( i, j ) => walk[ j * WALK_SIDE + i ] === 1 ),
		start: { x: island.start.x, z: island.start.z },
		...recordedPlacement( island.placed ),
	} satisfies IslandRecord ) ) as IslandRecord;

}

const isObject = ( v: unknown ): v is Record<string, unknown> => v !== null && typeof v === 'object' && ! Array.isArray( v );
const finite = ( v: unknown ): v is number => typeof v === 'number' && Number.isFinite( v );
// a list of objects that each hold these keys as finite numbers
const sites = ( v: unknown, keys: readonly string[] ) => Array.isArray( v ) && v.every( ( s ) => isObject( s ) && keys.every( ( k ) => finite( s[ k ] ) ) );
const SITE = [ 'x', 'y', 'z', 'yaw', 'scale', 'prototype', 'tint' ];
const CULM = [ 'x', 'y', 'z', 'grove', 'height', 'radius', 'age', 'outX', 'outZ', 'lean', 'bow', 'seed' ];
const STONE = [ 'x', 'z', 'size', 'room', 'units', 'thickness', 'lift' ];
const ROCK = [ 'x', 'z', 's', 'sy', 'y', 'floor', 'rot', 'seed' ];
const DRAW_NUMBERS = [ 'fraction', 'swellHeading', 'wide', 'narrow', 'ox', 'oz', 'lagoon' ];

// whether a value is a bit grid of `side` cells as runs
const bits = ( v: unknown, side: number ) => typeof v === 'string' && readBits( v, side, () => undefined );

/** A record read as outside input: the record when it has the record's shape (its keys in order,
 * each of its kind; see the header), else null. */
export function readIsland( value: unknown ): IslandRecord | null {

	if ( ! isObject( value ) ) return null;
	const keys = Object.keys( value );
	if ( keys.length !== ISLAND_KEYS.length || keys.some( ( k, n ) => k !== ISLAND_KEYS[ n ] ) ) return null;
	const { candidate, land, area, tail, draw, walk, start, culms, pines, palms, shrubs, outcrops, resources } = value;
	const ok = Number.isInteger( candidate ) && bits( land, LAND_N ) && finite( area ) && area > 0 &&
		( tail === null || ( Array.isArray( tail ) && tail.length === 2 && tail.every( finite ) ) ) &&
		isObject( draw ) && DRAW_NUMBERS.every( ( k ) => finite( draw[ k ] ) ) && typeof draw.around === 'boolean' && typeof draw.bare === 'boolean' &&
		Array.isArray( draw.swell ) && draw.swell.length === 2 && draw.swell.every( finite ) &&
		bits( walk, WALK_SIDE ) && isObject( start ) && finite( start.x ) && finite( start.z ) &&
		sites( culms, CULM ) && sites( pines, SITE ) && sites( shrubs, SITE ) && sites( palms, [ ...SITE, 'height', 'lean', 'curve' ] ) &&
		Array.isArray( outcrops ) && outcrops.every( ( o ) => isObject( o ) && [ 'i', 'j', 'x', 'z' ].every( ( k ) => finite( o[ k ] ) ) &&
			Array.isArray( o.stones ) && o.stones.length > 0 && sites( o.stones, STONE ) &&
			o.stones.every( ( st: Record<string, unknown> ) => typeof st.block === 'boolean' && isObject( st.rock ) && ROCK.every( ( k ) => finite( ( st.rock as Record<string, unknown> )[ k ] ) ) ) ) &&
		Array.isArray( resources ) && resources.every( ( r ) => isObject( r ) && typeof r.id === 'string' && typeof r.kind === 'string' &&
			[ 'x', 'z', 'full', 'size' ].every( ( k ) => finite( r[ k ] ) ) &&
			( r.blocks === undefined || sites( r.blocks, [ 'x', 'z', 'r', 'over' ] ) ) ) &&
		new Set( resources.map( ( r ) => ( r as Resource ).id ) ).size === resources.length;
	if ( ! ok ) return null;
	// and an island at least: land, and the start on the walkable ground (a file of the right shape
	// that is none would fail every load of its save)
	const at = start as { x: number; z: number };
	const si = Math.floor( ( at.x + LAND.half ) / GROUND_CELL ), sj = Math.floor( ( at.z + LAND.half ) / GROUND_CELL );
	let onWalk = false;
	readBits( walk as string, WALK_SIDE, ( i, j ) => { if ( i === si && j === sj ) onWalk = true; } );
	return /[^;]/.test( land as string ) && onWalk ? value as unknown as IslandRecord : null;

}

/** A short stable hash of a text (two FNV-1a 32-bit hashes over its code units, 16 hex digits): the
 * cache's names for a land and a record (WorldChunks.ts). */
export function textHash( text: string ): string {

	let a = 0x811c9dc5, b = 0x050c5d1f;
	for ( let k = 0; k < text.length; k ++ ) {

		const c = text.charCodeAt( k );
		a = Math.imul( a ^ c, 0x01000193 );
		b = Math.imul( b ^ c, 0x01000193 ) ^ ( a >>> 15 );

	}
	return ( a >>> 0 ).toString( 16 ).padStart( 8, '0' ) + ( b >>> 0 ).toString( 16 ).padStart( 8, '0' );

}

/** The name of a land in the cache: a hash of what its chunks are built from (the lattice and what
 * its terrain is built from, the draw included), the same for a land made from its seed and from a
 * save's record of it. */
export function landIdentity( land: { land: string; area: number; tail: [ number, number ] | null; draw: TerrainDraw } ): string {

	return textHash( JSON.stringify( [ land.land, land.area, land.tail, land.draw ] ) );

}
