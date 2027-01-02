// What grows and lies where: the rules by which a world is planted.
//
// Everything of one sort keeps its distance from its like: each square of a grid as wide as that has one place with a lot
// drawn for it, and a place gives way to a better lot nearby. Nothing depends on what was planted before, so any cell can be
// planted by itself and still fits its neighbours.
import type { PlotKind } from '../lived/types.ts';

/** What a place is like. `over`: how high over the sea; `up`: 1 where it is level; `river`: metres from the nearest bank, below 0 in the water; `broad`, `close`: wandering numbers from 0 to 1, over some hundred metres and over some ten. */
export interface GrownPlace { over: number; up: number; wood: number; wet: number; river: number; bare: number; scree: number; broad: number; close: number; x: number; z: number; /** ice, 0, over what is neither cold nor dry, a half, to desert, 0.8, and burnt land, 1 ( land/format.ts `climateOf` ) */ climate: number; /** how much spirit energy there is and how much of it is of metal, wood, water, fire and earth ( lived/types.ts `Site` ); 0 and a fifth each where nobody has told */ qi: number; five: readonly number[]; /** metres to the edge of the nearest way or worked ground, below 0 on it */ worked: number; /** which worked ground it is in; null where in none */ plot: PlotKind | null }
/** `much`: how much of it there is at a place; `lies`: how far it leans as the ground does, all the way for `true`; `sunk`: how far it is let into the ground, and `foot`: how far from its middle its outermost stem or root enters it, metres for one of size 1: on a slope it is let in deeper by as much, or it would stand on air. `tended`: it is sown by people, in such worked ground and nowhere else; of all others none grows on a way or on worked ground. */
export interface GrownKind { kind: string; much: ( p: GrownPlace ) => number; tended?: readonly PlotKind[]; size?: readonly [ number, number ]; lies?: boolean | number; sunk?: number; foot?: number }
/** `apart`: how far they stand from each other, metres; `crowd`: what they are fetched with ( format.ts ). Where the shares of all kinds are less than 1 together, the rest of the places stays empty. */
export interface Sort { apart: number; crowd: 0 | 1 | 2; kinds: readonly GrownKind[] }

const ramp = ( v: number, none: number, all: number ): number => {

	const t = Math.min( 1, Math.max( 0, ( v - none ) / ( all - none ) ) );
	return t * t * ( 3 - 2 * t );

};
/** dry land that something can root in */
const rooted = ( p: GrownPlace ): number => ramp( p.over, 2.2, 3.4 ) * ramp( p.river, 0.4, 1.6 ) * ( 1 - p.bare );
const shore = ( p: GrownPlace ): number => ramp( p.over, 1.9, 2.7 ) * ramp( p.over, 6.5, 4.2 ) * ramp( p.up, 0.86, 0.94 ) * ramp( p.river, 0.5, 2 );
const deep = ( p: GrownPlace ): number => ramp( p.wood, 0.42, 0.62 );
const under = ( p: GrownPlace ): number => ramp( p.wood, 0.34, 0.5 );
const edge = ( p: GrownPlace ): number => ramp( p.wood, 0.12, 0.4 ) * ramp( p.wood, 0.85, 0.55 );
const open = ( p: GrownPlace ): number => ramp( p.wood, 0.4, 0.15 );
const high = ( p: GrownPlace ): number => ramp( p.over, 90, 210 );

/**
 * What people have built, and what stands by it. Each square of a grid `apart` metres wide has one building at the most, where of `tries` places drawn
 * for it the land under it falls the least, and none where that is more than `falls`, metres; it looks down the slope.
 * `beside`: `at`: how far from its middle to its right and before it, as shares of how far it reaches there and metres on top; `turn`: against the building's.
 */
export interface Built { kind: string; beside: readonly { kind: string; share: readonly [ number, number ]; metres: readonly [ number, number ]; turn?: number }[] }
export const HOUSES: { apart: number; tries: number; falls: number; /** how far plants keep from its walls, metres: a low one, and one with a crown */ clear: readonly [ number, number ]; /** and trees and bushes from the court before it, which is so many times as deep as it reaches to a side */ court: number; kinds: readonly Built[] } = {
	apart: 640, tries: 90, falls: 2.2, clear: [ 0.6, 7 ], court: 1.1, kinds: [
		{ kind: 'cultgate', beside: [
			{ kind: 'ironGuard', share: [ 0, 1 ], metres: [ - 4.2, 2.2 ] }, { kind: 'ironGuard', share: [ 0, 1 ], metres: [ 4.2, 2.2 ] },
			{ kind: 'carriage', share: [ 0, 1 ], metres: [ 9, 6 ], turn: 0.6 },
		] },
		{ kind: 'cultcourts', beside: [
			{ kind: 'flyingShip', share: [ 0, 1 ], metres: [ - 12, 9 ], turn: 0.2 },
			{ kind: 'warDrum', share: [ 0, 1 ], metres: [ 7, 3 ] }, { kind: 'furnace', share: [ 0, 1 ], metres: [ 4.6, 3 ] }, { kind: 'jadeBox', share: [ 0, 1 ], metres: [ 5.02, 2.95 ], turn: 0.3 }, { kind: 'lampOfClouds', share: [ 0, 1 ], metres: [ 5.4, 3.05 ] },
		] },
		{ kind: 'southhouse', beside: [
			{ kind: 'lute', share: [ 0, 1 ], metres: [ 2.6, 2 ], turn: 0.2 },
			{ kind: 'carriage', share: [ 0, 1 ], metres: [ - 6, 5 ], turn: - 0.9 },
		] },
	],
};

export const SORTS: readonly Sort[] = [
	{ apart: 760, crowd: 0, kinds: [ { kind: 'giant-tree', much: ( p ) => rooted( p ) * deep( p ) * ramp( p.over, 160, 90 ) * ramp( p.up, 0.86, 0.93 ), size: [ 0.8, 1.05 ], sunk: 0.5, foot: 2.2 } ] },
	{
		apart: 9.5, crowd: 0, kinds: [
			{ kind: 'canopy-tree', much: ( p ) => rooted( p ) * deep( p ) * 0.46 * ramp( p.up, 0.72, 0.84 ) * ( 1 - 0.8 * high( p ) ), size: [ 0.75, 1.2 ], sunk: 0.35, foot: 0.75 },
			{ kind: 'laurel-tree', much: ( p ) => rooted( p ) * deep( p ) * 0.42 * ramp( p.up, 0.7, 0.82 ) * ( 1 - 0.5 * high( p ) ), size: [ 0.7, 1.15 ], sunk: 0.35, foot: 0.75 },
			{ kind: 'tiered-pine', much: ( p ) => rooted( p ) * ( deep( p ) * ( 0.05 + 0.5 * high( p ) ) + 0.12 * edge( p ) * high( p ) ) * ramp( p.up, 0.62, 0.74 ), size: [ 0.7, 1.2 ], sunk: 0.3, foot: 0.4 },
		],
	},
	{
		// single ones out in the open
		apart: 34, crowd: 0, kinds: [
			{ kind: 'umbrella-tree', much: ( p ) => rooted( p ) * open( p ) * 0.2 * ramp( p.up, 0.9, 0.95 ) * ramp( p.over, 6, 12 ), size: [ 0.7, 1 ], sunk: 0.3, foot: 0.5 },
			{ kind: 'laurel-tree', much: ( p ) => rooted( p ) * open( p ) * 0.16 * ramp( p.up, 0.8, 0.9 ) * ramp( p.over, 5, 10 ), size: [ 0.8, 1.2 ], sunk: 0.3, foot: 0.75 },
			{ kind: 'canopy-tree', much: ( p ) => rooted( p ) * open( p ) * 0.1 * ramp( p.up, 0.84, 0.92 ) * ramp( p.over, 5, 10 ), size: [ 0.8, 1.2 ], sunk: 0.3, foot: 0.75 },
		],
	},
	{ apart: 6, crowd: 0, kinds: [ { kind: 'beach-palm', much: ( p ) => shore( p ) * ramp( p.close, 0.45, 0.62 ) * 0.75, size: [ 0.7, 1.15 ], sunk: 0.2, foot: 0.25 } ] },
	{
		apart: 5.2, crowd: 1, kinds: [
			{ kind: 'feather-palm', much: ( p ) => rooted( p ) * under( p ) * ( 0.28 + 0.2 * ( p.close - 0.5 ) ) * ramp( p.up, 0.76, 0.86 ), size: [ 0.7, 1.2 ], sunk: 0.1, foot: 0.35 },
			{ kind: 'tree-fern', much: ( p ) => rooted( p ) * under( p ) * 0.45 * ramp( p.wet, 0.3, 0.55 ), size: [ 0.7, 1.15 ], sunk: 0.1, foot: 0.2 },
			{ kind: 'little-fig', much: ( p ) => rooted( p ) * ( 0.14 * deep( p ) + 0.3 * edge( p ) ) * ramp( p.up, 0.72, 0.84 ), size: [ 0.7, 1.2 ], sunk: 0.1, foot: 0.8 },
			{ kind: 'fan-palm', much: ( p ) => rooted( p ) * under( p ) * 0.12, size: [ 0.8, 1.3 ], sunk: 0.05, foot: 0.2 },
			{ kind: 'beach-feather', much: ( p ) => shore( p ) * ramp( p.close, 0.35, 0.6 ) * 0.3, size: [ 0.7, 1.1 ], sunk: 0.05, foot: 0.3 },
		],
	},
	{
		apart: 2.9, crowd: 1, kinds: [
			{ kind: 'small-leaf-shrub', much: ( p ) => rooted( p ) * ( 0.4 * edge( p ) + 0.12 * deep( p ) + 0.05 * open( p ) * ramp( p.close, 0.5, 0.7 ) ), size: [ 0.7, 1.4 ], sunk: 0.04, foot: 0.25 },
			{ kind: 'blue-shrub', much: ( p ) => rooted( p ) * edge( p ) * 0.14 * ramp( p.close, 0.5, 0.75 ), size: [ 0.7, 1.3 ], sunk: 0.04, foot: 0.25 },
			{ kind: 'cliff-shrub', much: ( p ) => ramp( p.over, 5, 9 ) * ramp( p.up, 0.86, 0.76 ) * ramp( p.up, 0.42, 0.58 ) * 0.42, size: [ 0.7, 1.3 ], lies: 0.65, sunk: 0.12, foot: 1 },
			{ kind: 'beach-strap', much: ( p ) => shore( p ) * ramp( p.close, 0.4, 0.65 ) * 0.4, size: [ 0.7, 1.2 ], sunk: 0.03, foot: 0.15 },
			{ kind: 'plume-grass', much: ( p ) => rooted( p ) * open( p ) * 0.09 * ramp( p.close, 0.62, 0.82 ), size: [ 0.6, 1 ], sunk: 0.04, foot: 0.15 },
		],
	},
	{
		// what has come down from the rock, and what the rivers have left
		apart: 7.5, crowd: 1, kinds: [
			{ kind: 'cliff-block-450', much: ( p ) => p.scree * 0.1 * ramp( p.over, 0.5, 2 ), size: [ 0.5, 1.25 ], lies: true, sunk: 0.8 },
			{ kind: 'cliff-block-160', much: ( p ) => p.scree * 0.45 + 0.012 * open( p ) * ramp( p.over, 4, 8 ), size: [ 0.5, 1.6 ], lies: true, sunk: 0.3 },
			{ kind: 'wet-boulder-140', much: ( p ) => ramp( p.river, 2.5, 0.4 ) * ramp( p.river, - 3.5, - 1 ) * 0.4, size: [ 0.5, 1.5 ], lies: true, sunk: 0.3 },
		],
	},
	{
		apart: 1.9, crowd: 2, kinds: [
			{ kind: 'limestone-rubble-60', much: ( p ) => p.scree * 0.34, size: [ 0.4, 1.4 ], lies: true, sunk: 0.1 },
			{ kind: 'stream-rock-50', much: ( p ) => ramp( p.river, 2.2, 0.2 ) * ramp( p.river, - 3, - 0.5 ) * 0.5, size: [ 0.4, 1.4 ], lies: true, sunk: 0.1 },
			{ kind: 'path-stone-30', much: ( p ) => 0.025 * open( p ) * ramp( p.over, 3, 5 ), size: [ 0.4, 1.4 ], lies: true, sunk: 0.05 },
		],
	},
	{
		apart: 1.25, crowd: 2, kinds: [
			{ kind: 'sword-fern', much: ( p ) => rooted( p ) * under( p ) * ( 0.2 + 0.24 * ramp( p.wet, 0.25, 0.5 ) ), size: [ 0.6, 1.25 ], lies: true, sunk: 0.02 },
			{ kind: 'shield-fern', much: ( p ) => rooted( p ) * under( p ) * 0.1 * ramp( p.wet, 0.2, 0.5 ), size: [ 0.6, 1.1 ], lies: true, sunk: 0.02 },
			{ kind: 'floor-fern', much: ( p ) => rooted( p ) * under( p ) * 0.2, size: [ 0.7, 1.4 ], lies: true, sunk: 0.02 },
			{ kind: 'round-leaf', much: ( p ) => rooted( p ) * ( 0.1 * under( p ) + 0.12 * edge( p ) ), size: [ 0.8, 1.5 ], lies: true, sunk: 0.01 },
			{ kind: 'violet-umbel', much: ( p ) => rooted( p ) * open( p ) * 0.2 * ramp( p.broad, 0.55, 0.7 ) * ramp( p.close, 0.55, 0.75 ), size: [ 0.7, 1.3 ], sunk: 0.01 },
			{ kind: 'flower-spire', much: ( p ) => rooted( p ) * open( p ) * 0.2 * ramp( p.broad, 0.45, 0.3 ) * ramp( p.close, 0.6, 0.78 ), size: [ 0.7, 1.3 ], sunk: 0.01 },
			{ kind: 'violet-grass', much: ( p ) => rooted( p ) * open( p ) * 0.16 * ramp( p.close, 0.5, 0.3 ) * ramp( p.broad, 0.4, 0.6 ), size: [ 0.8, 1.4 ], lies: true, sunk: 0.01 },
		],
	},
];
