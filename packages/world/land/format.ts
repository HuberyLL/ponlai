// How a cooked world lies on the disk: what the tool that cooks it writes, and the page that shows it reads.
//
// The ground is a tree of square tiles. A tile of level 0 is 32 m wide in steps of half a metre, and each
// level above is twice as wide in steps twice as long. A tile knows how far it lies from the finer ground
// under it.
//
// Each corner of a tile also knows the corner of the next coarser ground that it goes over into: the one in the cell twice
// as wide round it. Where a tile gives way to the coarser one all its corners have arrived there, so that the two are the
// same surface at that moment ( after Losasso and Hoppe, Geometry Clipmaps, 2004, and Strugar, Continuous Distance-Dependent
// Level of Detail, 2010, for ground that is not a map of heights ).

/** the side of a tile of level 0, metres, its steps, and the level whose tiles are always there; of a world too wide for that, the widest it has */
export const SIDE = 32, STEPS = 64, TOP = 5;

export const sideOf = ( level: number ): number => SIDE * 2 ** level;
export const cellOf = ( level: number ): number => sideOf( level ) / STEPS;

/** A vertex is six whole numbers of 32 bits: x and y, z and the way it faces, and what the ground is there; and the same three of the coarser ground's corner. */
export const VERTEX = 6;
/** A place in a tile is told in whole steps: so many across its side, so that the same place is the same in the tile beside it, and it begins so many before the tile's corner. */
export const ACROSS = 32768, BEFORE = 8192;
/** heights in the same way, in steps so many times as long */
export const TALL = 4;
/** How often those are doubled for a tile that reaches higher than they can tell: one on a cliff of hundreds of metres, or with a rock in the air over it. */
export function doubled( { level, low, high }: { level: number; low: number; high: number } ): number {

	const most = 60000 * TALL * sideOf( level ) / ACROSS;
	let k = 0;
	while ( high - low > most * 2 ** k ) k ++;
	return k;

}
/** the length of a tile's upward steps, metres */
export const riseOf = ( t: { level: number; low: number; high: number } ): number => TALL * sideOf( t.level ) / ACROSS * 2 ** doubled( t );

/** What ends a tile's surface hangs down behind its edge by so many steps, for the few places where the ground of two levels is not joined alike. */
export const HEM = 1.2;

/** One tile in the list: where its data lies, its counts, how high it reaches, how far it is from the finer ground, metres, and how many of its quads lie in each quarter: they are written quarter by quarter, along x first. */
export interface Tile { level: number; i: number; j: number; at: number; vertices: number; quads: number; base: number; low: number; high: number; error: number; quarters: number[] }
export const TILE = 14;

export function readTiles( list: Float64Array ): Tile[] {

	return Array.from( { length: list.length / TILE }, ( _, k ) => {

		const [ level, i, j, at, vertices, quads, base, low, high, error, ...quarters ] = list.subarray( k * TILE, ( k + 1 ) * TILE );
		return { level, i, j, at, vertices, quads, base, low, high, error, quarters };

	} );

}

export const writeTile = ( t: Tile ): number[] => [ t.level, t.i, t.j, t.at, t.vertices, t.quads, t.base, t.low, t.high, t.error, ...t.quarters ];

/** The bytes of a tile: its vertices, then its quads, four whole numbers of 16 bits each. */
export const bytesOf = ( t: { vertices: number; quads: number } ): number => t.vertices * VERTEX * 4 + t.quads * 8;

/** The maps of a whole world, seen from above: how many texels a side. */
export const MAP = 2048;

/** What is told of a whole world. */
export interface Cooked {
	name: string;
	size: number;
	sea: number | null;
	/** how high snow stays all the year, metres, where there is any */
	snow?: number;
	/** how high the ground reaches, metres */
	low: number;
	high: number;
	tiles: number;
}
