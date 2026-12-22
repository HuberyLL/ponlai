import { buildFootprint, gameStart, islandRecord, landHeight, recordWalk, resourceParts, resourcePatches, walkableAt, LAND, type Footprint, type HeightFn, type IslandRecord, type LandLattice, type WorldGrids } from '../../island/land.ts';
import { planar } from './maths.ts';
import type { Cell, GridApi, IslandInput, Vec2 } from './types.ts';

// The ground grid: 0.5 m world-anchored cells over the land, walkable on the island top.
//
// The ground grid: 0.5 m cells over the land lattice's whole extent, anchored to the world. A cell
// is walkable where the island's ground is (WorldShapes.ts `walkableAt`: above the swash, not too
// steep, clear of a cliff's rim; beaches included), and the game starts on a beach by the palms,
// where its first islanders wake (`start`: the island's IslandRecord.ts `gameStart`). Everything
// here is derived: the island from the world's own functions on the land and its grids, so a loaded
// game rebuilds the same grid. The app gives the walkable ground from the world's chunks (their
// walk tiles, `topFromTiles`, the same cells) and the land's height from the world's height map;
// without them (the node checks) both are found from the land and its grids. What stands on the
// ground is added on top by `obstruct` (one disc) and `obstructAll` (many, labelled once): the
// standing resources' blocks and the buildings (places.ts `obstructPlaces`), from the land's roster
// and the simulation's state.
//
// A game stands on its island's record (the island's world/IslandRecord.ts, which its save keeps):
// the walkable ground, the start and the roster come from it (`recordInput`), never from the land
// as today's generator makes it, so a saved game's ground is the ground it was played on. A new
// game's record is made from the land as generated (`islandRecordOf`): the walkable ground and the
// start found here (or the page's from the chunks), the roster and its placement the land's.

const CELL = 0.5;
const SIDE = Math.round( 2 * LAND.half / CELL );

// the island's footprint and its walkable ground depend on the land and its grids alone: computed
// once per land (the footprint takes a while, a distance transform)
let island: { input: IslandInput; fp: Footprint; mask: Uint8Array | null } | null = null;

function footprintOf( input: IslandInput ): { fp: Footprint; mask: Uint8Array | null } {

	if ( island?.input.land !== input.land || island.input.grids !== input.grids ) island = { input, fp: buildFootprint( input.land, input.grids ), mask: null };
	return island;

}

// the walkable ground for an island (a byte per ground cell): its own `top`, else found from its
// land and grids
function topOf( input: IslandInput ): Uint8Array {

	if ( input.top ) return input.top;
	const own = footprintOf( input );
	if ( ! own.mask ) {

		// (only the cells over the land's box can be walked)
		const mask = own.mask = new Uint8Array( SIDE * SIDE ), b = own.fp.bounds;
		const cell = ( v: number ) => Math.min( SIDE, Math.max( 0, Math.floor( ( v + LAND.half ) / CELL ) ) );
		for ( let j = cell( b.z0 ); j < cell( b.z1 ) + 1; j ++ ) for ( let i = cell( b.x0 ); i < cell( b.x1 ) + 1; i ++ ) {

			if ( j < SIDE && i < SIDE ) mask[ j * SIDE + i ] = walkableAt( own.fp, - LAND.half + ( i + 0.5 ) * CELL, - LAND.half + ( j + 0.5 ) * CELL ) ? 1 : 0;

		}

	}
	return own.mask;

}

// the land's height for an island: its own `height`, else found from its land and grids
function heightOf( input: IslandInput ): HeightFn {

	if ( input.height ) return input.height;
	const { fp } = footprintOf( input );
	return ( x, z ) => landHeight( fp, x, z );

}

/** The walkable ground from the world's chunks' walk tiles (Chunks.ts: 32 x 32 cells of 0.5 m per
 * 16 m chunk, on this grid's lattice), as the app has them. */
export function topFromTiles( tiles: readonly { ci: number; cj: number; walk: Uint8Array }[] ): Uint8Array {

	// (a sea chunk's walk tile is empty: the side comes from a coastal chunk's, and sea chunks add nothing)
	const coastal = tiles.find( ( t ) => t.walk.length > 0 );
	const top = new Uint8Array( SIDE * SIDE ), n = Math.round( Math.sqrt( coastal?.walk.length ?? 0 ) );
	for ( const { ci, cj, walk } of tiles ) {

		if ( walk.length === 0 ) continue;

		const i0 = Math.round( ( ci * n * CELL + LAND.half ) / CELL ), j0 = Math.round( ( cj * n * CELL + LAND.half ) / CELL );
		for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) {

			const gi = i0 + i, gj = j0 + j;
			if ( gi >= 0 && gj >= 0 && gi < SIDE && gj < SIDE && walk[ j * n + i ] ) top[ gj * SIDE + gi ] = 1;

		}

	}
	return top;

}

/** The record a save keeps of a land as generated (the island's world/WorldLand.ts `worldLand`):
 * its walkable ground (`top`, the app's from the chunks' walk tiles; else found here from the land
 * and its grids, which are the same cells) and the game's start found on that ground among the
 * roster's palms (the island's IslandRecord.ts `gameStart`). */
export function islandRecordOf( world: Omit<Parameters<typeof islandRecord>[ 0 ], 'draw' | 'walk' | 'start'> & { grids: WorldGrids }, top?: Uint8Array ): IslandRecord {

	const { land, grids, area, tail, candidate, placed } = world;
	const walk = top ?? topOf( { land, grids, resources: [] } );
	return islandRecord( { land, area, tail, draw: grids.terrain.draw, candidate, walk, start: gameStart( grids.terrain, walk, placed.resources ), placed } );

}

/** What the simulation reads of an island that stands on its `record`: the walkable ground, the
 * start, the roster and its parts (an outcrop's stones' units) the record holds, the land and its grids (the record's: WorldLand.ts
 * `recordedLand`) and the land's height (the app's, from its height map; else found from the land
 * and its grids). */
export function recordInput( record: IslandRecord, land: LandLattice, grids: WorldGrids, height?: HeightFn ): IslandInput {

	return { land, grids, resources: record.resources, parts: resourceParts( record.outcrops ), patches: resourcePatches( record.resources ), top: recordWalk( record ), start: record.start, height };

}

export class Grid implements GridApi {

	readonly size = CELL;
	readonly cols: number;
	readonly rows: number;
	readonly x0: number;
	readonly z0: number;
	/** 1 on the island top, clear of the rim, whatever grows there (shared: never written) */
	readonly top: Uint8Array;
	/** 1 where walkable: on the island top, clear of the rim, nothing standing there */
	readonly open: Uint8Array;
	/** connected walkable regions: a label per open cell, -1 elsewhere */
	readonly region: Int32Array;
	/** the land's height (m) */
	private readonly heightAt: HeightFn;
	/** the largest region: the island's open ground, where the islanders live */
	main: number;
	/** the game's start, where the first islanders wake: on a beach by the palms (the island's
	 * IslandRecord.ts `gameStart`); a saved game's is its record's */
	readonly start: Vec2;

	// scratch for searches (path.ts), stamped by generation so nothing needs clearing
	readonly g: Float64Array;
	readonly parent: Int32Array;
	readonly seen: Uint32Array;
	readonly closed: Uint32Array;
	readonly goal: Uint32Array;
	readonly heapIndex: Int32Array;
	readonly heapCost: Float64Array;
	readonly queue: Int32Array;
	generation = 0;

	constructor( input: IslandInput ) {

		this.x0 = this.z0 = - LAND.half;
		this.cols = this.rows = SIDE;
		const n = this.cols * this.rows;
		this.top = topOf( input );
		this.heightAt = heightOf( input );
		this.start = input.start ? { x: input.start.x, z: input.start.z } : gameStart( input.grids.terrain, this.top, input.resources );
		this.open = this.top.slice();
		this.region = new Int32Array( n );
		this.g = new Float64Array( n );
		this.parent = new Int32Array( n );
		this.seen = new Uint32Array( n );
		this.closed = new Uint32Array( n );
		this.goal = new Uint32Array( n );
		this.heapIndex = new Int32Array( n * 8 );
		this.heapCost = new Float64Array( n * 8 );
		this.queue = new Int32Array( n );
		this.main = this.label();

	}

	// ------------------------------------------------------------------ GridApi

	cellAt( p: Vec2 ): Cell {

		return { i: Math.floor( ( p.x - this.x0 ) / CELL ), j: Math.floor( ( p.z - this.z0 ) / CELL ) };

	}

	centre( c: Cell ): Vec2 {

		return { x: this.x0 + ( c.i + 0.5 ) * CELL, z: this.z0 + ( c.j + 0.5 ) * CELL };

	}

	walkable( c: Cell ): boolean {

		return this.inBounds( c.i, c.j ) && this.open[ c.j * this.cols + c.i ] === 1;

	}

	height( x: number, z: number ): number {

		return this.heightAt( x, z );

	}

	// ------------------------------------------------------------------ indices

	inBounds( i: number, j: number ): boolean {

		return i >= 0 && j >= 0 && i < this.cols && j < this.rows;

	}

	/** cell index under a world position, or -1 off the grid */
	indexAt( x: number, z: number ): number {

		const i = Math.floor( ( x - this.x0 ) / CELL ), j = Math.floor( ( z - this.z0 ) / CELL );
		return this.inBounds( i, j ) ? j * this.cols + i : - 1;

	}

	openAt( x: number, z: number ): boolean {

		const k = this.indexAt( x, z );
		return k >= 0 && this.open[ k ] === 1;

	}

	centreX( k: number ): number {

		return this.x0 + ( k % this.cols + 0.5 ) * CELL;

	}

	centreZ( k: number ): number {

		return this.z0 + ( Math.floor( k / this.cols ) + 0.5 ) * CELL;

	}

	centreOf( k: number ): Vec2 {

		return { x: this.centreX( k ), z: this.centreZ( k ) };

	}

	/**
	 * The walkable cell nearest to cell k by grid steps (k itself if open), or -1 within maxSteps;
	 * with a region, the nearest walkable cell of that region.
	 */
	nearestOpen( k: number, maxSteps = 24, region = - 1 ): number {

		if ( k < 0 ) return - 1;
		const fits = ( c: number ) => this.open[ c ] === 1 && ( region < 0 || this.region[ c ] === region );
		if ( fits( k ) ) return k;
		const gen = ++ this.generation;
		const q = this.queue, cols = this.cols;
		let head = 0, tail = 0;
		q[ tail ++ ] = k;
		this.seen[ k ] = gen;
		this.g[ k ] = 0;
		let best = - 1, bestD = Infinity;
		const cx = this.centreX( k ), cz = this.centreZ( k );
		while ( head < tail ) {

			const c = q[ head ++ ];
			if ( this.g[ c ] > maxSteps ) break;
			// finish the ring the first open cell was found on, then keep the closest
			if ( best >= 0 && this.g[ c ] > bestD ) break;
			if ( fits( c ) ) {

				const d = planar( this.centreX( c ) - cx, this.centreZ( c ) - cz );
				if ( best < 0 || d < planar( this.centreX( best ) - cx, this.centreZ( best ) - cz ) ) best = c;
				bestD = this.g[ c ];
				continue;

			}
			const i = c % cols, j = ( c - i ) / cols;
			for ( let dj = - 1; dj <= 1; dj ++ ) for ( let di = - 1; di <= 1; di ++ ) {

				if ( ( di === 0 && dj === 0 ) || ! this.inBounds( i + di, j + dj ) ) continue;
				const n = c + dj * cols + di;
				if ( this.seen[ n ] === gen ) continue;
				this.seen[ n ] = gen;
				this.g[ n ] = this.g[ c ] + 1;
				q[ tail ++ ] = n;

			}

		}
		return best;

	}

	// ------------------------------------------------------------------ blocking

	/** Block the cells within r of a point (and the one under it), then label the regions again. */
	obstruct( x: number, z: number, r: number ): void {

		this.block( x, z, r );
		this.main = this.label();

	}

	/** Block the cells of every disc (`obstruct`'s each), then label the regions once. */
	obstructAll( discs: Iterable<{ x: number; z: number; r: number }> ): void {

		for ( const d of discs ) this.block( d.x, d.z, d.r );
		this.main = this.label();

	}

	private block( x: number, z: number, r: number ): void {

		const k = this.indexAt( x, z );
		if ( k >= 0 ) this.open[ k ] = 0;
		const i0 = Math.floor( ( x - r - this.x0 ) / CELL ), i1 = Math.floor( ( x + r - this.x0 ) / CELL );
		const j0 = Math.floor( ( z - r - this.z0 ) / CELL ), j1 = Math.floor( ( z + r - this.z0 ) / CELL );
		for ( let j = j0; j <= j1; j ++ ) for ( let i = i0; i <= i1; i ++ ) {

			if ( ! this.inBounds( i, j ) ) continue;
			const cx = this.x0 + ( i + 0.5 ) * CELL, cz = this.z0 + ( j + 0.5 ) * CELL;
			if ( planar( cx - x, cz - z ) <= r ) this.open[ j * this.cols + i ] = 0;

		}

	}

	/**
	 * Label the connected areas of the open cells into `region` (-1 elsewhere) and return
	 * the largest one's label (-1 if none). A 4-connected flood fill: a diagonal step needs both
	 * side cells open (no corner cutting), so 8-way movement connects exactly what 4-way
	 * connectivity does.
	 */
	private label(): number {

		const { cols, rows, queue: q, open, region } = this;
		region.fill( - 1 );
		let label = 0, largest = - 1, largestSize = 0;
		for ( let s = 0; s < open.length; s ++ ) {

			if ( ! open[ s ] || region[ s ] >= 0 ) continue;
			let head = 0, tail = 0;
			q[ tail ++ ] = s;
			region[ s ] = label;
			while ( head < tail ) {

				const c = q[ head ++ ];
				const i = c % cols, j = ( c - i ) / cols;
				if ( i > 0 && open[ c - 1 ] && region[ c - 1 ] < 0 ) { region[ c - 1 ] = label; q[ tail ++ ] = c - 1; }
				if ( i < cols - 1 && open[ c + 1 ] && region[ c + 1 ] < 0 ) { region[ c + 1 ] = label; q[ tail ++ ] = c + 1; }
				if ( j > 0 && open[ c - cols ] && region[ c - cols ] < 0 ) { region[ c - cols ] = label; q[ tail ++ ] = c - cols; }
				if ( j < rows - 1 && open[ c + cols ] && region[ c + cols ] < 0 ) { region[ c + cols ] = label; q[ tail ++ ] = c + cols; }

			}
			if ( tail > largestSize ) {

				largest = label;
				largestSize = tail;

			}
			label ++;

		}
		return largest;

	}

}
