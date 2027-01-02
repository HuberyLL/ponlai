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

/** The cooked world that a page opens and a tool works on where neither is told of another: a folder of artifacts/world. */
export const WORLD = 'realm';
/** the side of a tile of level 0, metres, its steps, and the level whose tiles are always there; of a world too wide for that, the widest it has */
export const SIDE = 32, STEPS = 64, TOP = 5;

export const sideOf = ( level: number ): number => SIDE * 2 ** level;
/** how wide the widest tiles are, which are always there, metres */
export const WIDEST = sideOf( TOP );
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

/** One tile in the list: where its data lies, its counts, how high it reaches, how far it is from the finer ground, metres, how many of its quads lie in each quarter ( they are written quarter by quarter, along x first ), and from which of its vertices on the quads of each are numbered: 0, but where a cliff has more of them than 16 bits can number. */
export interface Tile { level: number; i: number; j: number; at: number; vertices: number; quads: number; base: number; low: number; high: number; error: number; quarters: number[]; firsts: number[] }
export const TILE = 14;
/** the most vertices that one run of quads can number */
export const NUMBERED = 65535;
/** a quarter's two numbers are kept in one: its first vertex so many times, and its quads */
const FIRST = 2 ** 32;

export function readTiles( list: Float64Array ): Tile[] {

	return Array.from( { length: list.length / TILE }, ( _, k ) => {

		const [ level, i, j, at, vertices, quads, base, low, high, error, ...both ] = list.subarray( k * TILE, ( k + 1 ) * TILE );
		return { level, i, j, at, vertices, quads, base, low, high, error, quarters: both.map( ( q ) => q % FIRST ), firsts: both.map( ( q ) => Math.floor( q / FIRST ) ) };

	} );

}

export const writeTile = ( t: Tile ): number[] => [ t.level, t.i, t.j, t.at, t.vertices, t.quads, t.base, t.low, t.high, t.error, ...t.quarters.map( ( q, k ) => q + FIRST * t.firsts[ k ] ) ];

/** The bytes of a tile: its vertices, then its quads, four whole numbers of 16 bits each. */
export const bytesOf = ( t: { vertices: number; quads: number } ): number => t.vertices * VERTEX * 4 + t.quads * 8;

/** The corners of a tile's quads, all counted from its first vertex. */
export function numbered( { quarters, firsts }: Tile, faces: Uint16Array ): Uint16Array | Uint32Array {

	if ( ! firsts.some( ( f ) => f > 0 ) ) return faces;
	const all = Uint32Array.from( faces );
	for ( let k = 0, q = 0; k < 4; k ++ ) for ( const end = q + quarters[ k ] * 4; q < end; q ++ ) all[ q ] += firsts[ k ];
	return all;

}

/**
 * How dry a place is, how cold, and how much of it fire has burnt, each 0 to 1, as one number: 0 is the ice, a half all that is none of
 * the three, 0.8 a desert, and 1 burnt land ( shares.wgsl reads it ). So the last has a dry edge round it, and that is kept narrow.
 */
export function climateOf( dry: number, cold: number, burnt: number ): number {

	const own = 0.5 + 0.3 * Math.max( 0, dry ) - 0.5 * Math.max( 0, cold ), t = Math.max( 0, Math.min( 1, ( burnt - 0.25 ) / 0.35 ) );
	return own + ( 1 - own ) * t * t * ( 3 - 2 * t );

}

/** The maps of a whole world, seen from above: how many texels a side. */
export const MAP = 2048;
/** and of the map of whose air lies where */
export const AIRED = 256;
/** and of the map of which liquid lies where */
export const POURED = 256;

/** What is told of a whole world. */
export interface Cooked {
	name: string;
	size: number;
	sea: number | null;
	/** how high snow stays all the year, metres, where there is any */
	snow?: number;
	/** whether its maps tell where it is dry, cold or burnt ( `climateOf` ) */
	climate?: boolean;
	/** whether its woods stand on the map alone, with their trees only here and there: from afar the ground is then painted as their crowns */
	crowned?: boolean;
	/** whose air lies where ( tools/world/airs.mjs ): the names, in the order in which airs.bin tells how much of each a place has, AIRED by AIRED bytes for each */
	airs?: string[];
	/** which liquids lie where but the plain ones ( tools/world/waters.mjs ): the names, first of the seas' and then of the land's, in the order in which waters.bin tells how much of each a place has, POURED by POURED bytes for each */
	waters?: { sea: string[]; land: string[] };
	/** whether the colours of its ground from above lie there ( tools/world/soil.mjs ) */
	soil?: boolean;
	/** whether all of it lies there small as well ( tools/world/squeeze.mjs ): its tiles, each packed by itself ( squeezed.ts ), in tiles.small, where and how long each is there, in the list's order, in places.list, and what is read whole ( sent.ts ) */
	squeezed?: boolean;
	/** how high the ground reaches, metres */
	low: number;
	high: number;
	tiles: number;
}
