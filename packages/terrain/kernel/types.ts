// The four ideas of the terrain generator, and nothing about any one kind of ground.
//
// - Field: a question with one answer, what is at this place, seen this closely.
// - Process: what changes the ground. It asks the rock and the laws, and holds neither.
// - Recipe: rock, laws and what happened, from the large and slow to the small and quick. Only data.
// - The evaluator (evaluate.ts) works out what a recipe leaves in an area.
//
// No name of a landform appears in this folder. If one is needed here, the design has failed.

import type { Bowl } from './bowls.ts';
import type { Sketch } from './sketch.ts';

/** `width` is how closely one looks, in metres: what is smaller may be left out. y is up in the rock's own frame. */
export type Field = ( x: number, y: number, z: number, width: number ) => number;

export interface Area { x0: number; z0: number; x1: number; z1: number }

/** The rock at every place. A process asks here and assumes nothing. */
export interface Rock {
	/** how readily running water cuts it: 1 for common rock */
	wear: Field;
	/** the height of a free wall it holds, metres */
	stands: Field;
	/** the slope its loose pieces rest at, rise over run */
	rests: Field;
	/** the share of its rubble that is carried off before the next piece falls, 0 to 1 */
	clears: number;
	/** the upright cracks that split it into blocks, or null when they are too fine to matter */
	cracks: Cracks | null;
	/** which bed a place is in: a whole number, for a lot of its own to each bed */
	bed( x: number, y: number, z: number ): number;
	/** how high the floor of that bed lies there, metres */
	floor( x: number, y: number, z: number ): number;
	/** 0 for the softest bed, 1 for the hardest */
	hardness( bed: number ): number;
	/** how high there is rock at a place that would stand there alone if all the softer round it were gone, metres; - Infinity where there is none. Of what is so wide, half its width at the foot from `least` to `most`. A rock that has none leaves this out */
	firm?( x: number, z: number, least: number, most: number ): number;
	/** so much of its numbers as has to do with one land of a world. A rock that is the same everywhere leaves this out */
	within?( land: Near ): Kind;
}

/** Two families of upright cracks: the lines k and k + 1 of each family bound a block. */
export interface Cracks {
	spacing: number;
	/** a place in the cracks' own coordinates: the distance across each family, metres */
	across( x: number, z: number, out: Float64Array ): void;
	/** a short step in those coordinates, back in metres along x and z */
	step( a: number, b: number, out: Float64Array ): void;
	/** where line k of a family lies, in those coordinates */
	line( family: 0 | 1, k: number ): number;
	/** the block a coordinate is in */
	index( family: 0 | 1, s: number ): number;
	/** the middle of a block, back in metres */
	centre( i: number, j: number, out: Float64Array ): void;
	/** 0 to 1: how open line k of a family is where it passes block `along` of the other */
	open( family: 0 | 1, k: number, along: number ): number;
}

/** What holds everywhere. Fantasy is a change here or in the rock, never a branch in the code. */
export interface Laws {
	/** the way down, a unit vector */
	down: [ number, number, number ];
	/** whether a piece that nothing holds falls */
	fall: boolean;
	/** the level of standing water, or null for none */
	sea: number | null;
	/** how high snow stays all the year, metres; without it there is none. The ground does not ask: it is for whoever shows it. */
	snow?: number;
	/** where it hardly ever rains: there running water cuts next to nothing. And where it is so cold that snow lies down to the sea, and where fire has left the rock black and nothing grows; for these too the ground does not ask */
	dry?: Sketch;
	cold?: Sketch;
	burnt?: Sketch;
}

/** Ground worked on as heights over a plane: cell centres lie at ( index + 0.5 ) * cell. */
export interface Chart {
	cell: number;
	i0: number;
	j0: number;
	w: number;
	h: number;
	/** the height of the rock, metres */
	rock: Float64Array;
	/** the ground under what stands free: as high as rubble could lie here, metres */
	low: Float64Array;
	/** 1 where the height is given from outside: water leaves the chart here */
	fixed: Uint8Array;
	/** the part of the ground a cell belongs to; nothing passes from one part to another. - 1 is outside, and what is less so far off that nothing is asked of it */
	part: Int32Array;
	/** the cell its water runs to */
	to: Int32Array;
	/** the ground whose water passes here, m² */
	flow: Float64Array;
	/** the cells from the outlets up, so that each comes after the one it drains to */
	order: Int32Array;
	/** how far a cell is on its way to falling, 0 to 1 */
	tired: Float32Array;
	/** the blocks between the rock's cracks, where those are wider than a cell */
	blocks: Blocks | null;
	/** the air in the rock */
	hollows: Hollow[];
	/** water that stands in bowls of its own making */
	bowls: Bowl[];
	/** 1 where that is open to the sky, and water goes down into it */
	sinks: Uint8Array;
	/** the level of the water that stands on a cell, or right below it on its way down, metres; - Infinity where there is none. The cell lies under it where its rock is lower */
	pool: Float64Array;
	/** how much of a cell's height is matter that lies loose on it, metres */
	loose: Float64Array;
	/** what processes have laid on the first level's chart, in the order it came. A finer chart has none: it asks the rock, which knows */
	laid: Layer[];
}

/** Matter that a process has put on the ground. */
export interface Layer {
	/** which of the kinds of rock that the recipe says are laid */
	kind: string;
	/** the surface it came to lie on: a height for each cell of the first level's chart, metres */
	floor: Float32Array;
	/** whether it lies loose, and moves still: how thick it is, each chart tells for itself */
	loose: boolean;
}

/**
 * Air in the rock, along a line. It lies in the rock's own frame, as beds and cracks do, so a piece that
 * comes loose keeps its share of it.
 */
export interface Hollow {
	/** a stretch of it, cut out for an area, keeps the number of the whole */
	id: number;
	/** its points, POINT numbers to each ( hollow.ts ) */
	line: Float64Array;
}

/** The rock's own cells, of the lattice of its cracks: index ( j - j0 ) * w + ( i - i0 ). */
export interface Blocks {
	i0: number;
	j0: number;
	w: number;
	h: number;
	/** the top of the block in its middle, metres; - Infinity outside the chart */
	top: Float64Array;
	/** how much its top rises from one side to the other, metres: from i to i + 1, and from j to j + 1. A block of a slope goes on with it; only what has broken off is level */
	lean: Float64Array;
	/** the foot of the free wall on each of its four sides ( i - 1, i + 1, j - 1, j + 1 ), Infinity where it has none */
	foot: Float64Array;
	tired: Float32Array;
	/** the part it belongs to, - 1 outside */
	part: Int32Array;
	/** 1 where it stands free of the low ground */
	stands: Uint8Array;
}

/** A heap of loose pieces: a cone at the slope the rock rests at, on whatever ground is there in the end. */
export interface Heap { x: number; z: number; height: number }

/** A piece of rock that nothing joins to the ground any more. It carries its own frame, and its beds and cracks with it. */
export interface Piece {
	id: number;
	/** its blocks, each with its top; `stands` is 1 for those that are in it */
	blocks: Blocks;
	/** where each of those blocks ends below, metres */
	under: Float64Array;
	/** the middle of the piece in the rock's frame, and no point of it is further from there than `reach` */
	centre: [ number, number, number ];
	reach: number;
	/** m³ */
	volume: number;
	/** where that middle is now, and the directions of the piece's x, y and z axes */
	at: [ number, number, number ];
	axes: [ number, number, number, number, number, number, number, number, number ];
}

/** A spot on the face of the rock, as the levels before the last have left it. */
export interface Spot {
	x: number;
	y: number;
	z: number;
	/** whether it is on the wall of a hollow, or on the outside */
	inside: boolean;
	/** in rock with cracks: the block it is on, and how far across that block it lies, 0 to 1 */
	i: number;
	j: number;
	u: number;
	v: number;
}

/** Others that do a share of the work in which each cell is worked out by itself ( crew.ts ): it is done when `share` returns. */
export interface Crew { share( name: string, chart: Chart, set: Setting, given: unknown, from: number, to: number ): void }

/** Keeps what took long to work out: `again` gives what came of `work` the last time that all it hangs on, `from`, was the same. */
export interface Keeper { again( from: unknown[], work: () => Float64Array[] ): Float64Array[] }

/** `lays` holds each kind of rock that processes lay, as it is wherever it comes to lie, `crew` who helps and `keeper` who remembers, if anybody does */
export interface Setting { seed: number; rock: Rock; lays: Record<string, Rock>; laws: Laws; size: number; crew?: Crew; keeper?: Keeper }

/** The ground of an area after a level's work, put together from its parts. */
export interface Ground {
	set: Setting;
	chart: Chart;
	heaps: Heap[];
	pieces: Piece[];
	hollows: Hollow[];
	/** of those the ones that matter at a place, and the lowest floor within some reach of one, where somebody has sorted them */
	hollowsBy?: ( x: number, y: number, z: number ) => Hollow[];
	lowestBy?: ( x: number, z: number, reach: number ) => number;
	bowls: Bowl[];
	/** the processes of the last level, asked place by place */
	close: Process[];
}

export interface Process {
	name: string;
	/** So much of its line of the recipe as has to do with one land of a world, or null where it does nothing there. Without this it is the same for all */
	within?( land: Near ): object | null;
	/** called once on a chart before its first span; `above` is the coarser chart, or null on the first level */
	begin?( chart: Chart, set: Setting, above: Chart | null ): void;
	/** works on a chart for a span of years, side by side with the other processes of its era */
	step?( chart: Chart, set: Setting, years: number, era: number ): void;
	/** called once at the end of its era, after the last span of every other process too: for what hangs on how the ground lies then */
	end?( chart: Chart, set: Setting ): void;
	/** how the ground falls into parts that nothing passes between */
	divide?( chart: Chart, set: Setting ): Int32Array;
	/** how far round a part it has to see in an era of so many years, metres, where something does pass, so that the part next to it comes to the same */
	halo?( cell: number, years: number ): number;
	/** the rubble it left on its chart */
	left?(): Heap[];
	/** works on an area once its parts are together */
	act?( ground: Ground ): void;
	/** how far round an area `act` looks, metres */
	reach?( set: Setting ): number;
	/**
	 * How deep the rock is gone at one spot of its face, metres, asked when somebody looks closely enough.
	 * A single spot cannot know whether it is held. So all that lies behind a spot gets its one answer, and
	 * what is left holds on to the rock behind it.
	 */
	at?( set: Setting, spot: Spot, width: number ): number;
	/**
	 * How far a wall stands back at a place of it, metres and never more than `most`: there the ground is as high as it is so far
	 * out from it. So what is gone from a wall goes to its foot and no deeper, however high it is.
	 */
	back?: { most: number; at( set: Setting, x: number, y: number, z: number, width: number ): number };
	/** Signed distance to what it has put into the air of an area, metres, asked place by place in the same way. */
	fills?( ground: Ground, x: number, y: number, z: number, width: number ): number;
	/** Makes the lowest and highest that the surface can lie near a place, metres, take in what it has put there. What lies within the ground's own needs none. */
	spans?( ground: Ground, x: number, z: number, reach: number, out: Float64Array ): void;
}

/** A piece of a world with its outline, in metres; the last has none and takes what is left. */
export interface Land { name: string; within?: [ number, number ][] }

/** What has to do with one land of a world. */
export interface Near {
	/** what of a sketch has weight in the land, or less than so many metres from it; null if nothing has */
	trim( s: Sketch, more?: number ): Sketch | null;
	/** whether a place is in it */
	holds( at: [ number, number ] ): boolean;
	/** whether it comes so near to a place, metres */
	within( at: [ number, number ], far: number ): boolean;
}

/** One line of a recipe: which process, and its numbers. */
export interface Act { do: string; [ number: string ]: unknown }

/** What the ground is made of: which kind of rock, and its numbers. */
export interface Kind { of: string; [ number: string ]: unknown }

/** `cell` is for an early era of the first level, whose work is broad: it goes on in wider cells, a whole number of times as wide as the level's own, and what it leaves is handed on to the next. */
export interface Era { years: number; steps: number; cell?: number; acts: Act[] }

/** `cell` 0 is the last level: its processes answer at single places and are worked out only when asked. */
export interface Level { cell: number; eras: Era[] }

/** All that tells one world from another. It is plain data: it can be stored, sent, compared and changed by a line. */
export interface Recipe {
	seed: number;
	/** the side of the square world, metres */
	size: number;
	/** the height of the ground before anything happened, metres */
	start: number;
	/** a wide world in pieces that deep water parts, each grown by itself ( lands.ts ): a place is in the first of them whose outline it lies in */
	lands?: Land[];
	rock: Kind;
	/** the kinds of rock that its processes lay on that, each by a name of its own */
	lays?: Record<string, Kind>;
	laws: Laws;
	/** where the air is another than elsewhere, by the names that the open world has for them ( packages/world/air/Airs.ts ). The ground does not ask. */
	airs?: Record<string, Sketch>;
	/** where its seas, and what stands and runs on its land, are another liquid than water: by the names of packages/world/water/Liquids.ts */
	liquids?: { sea?: Record<string, Sketch>; land?: Record<string, Sketch> };
	/** from the large and slow to the small and quick */
	levels: Level[];
}

/** What a recipe may name, told to the kernel from outside. */
export interface Makers {
	processes: Record<string, ( numbers: never ) => Process>;
	rocks: Record<string, ( numbers: never, seed: number ) => Rock>;
}
