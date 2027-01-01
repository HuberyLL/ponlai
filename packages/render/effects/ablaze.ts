// A bird of fire: it burns along the ends of its wings, its tail and its crest, and what burns there stays behind where it
// was as the bird flies on. The numbers are those of the phoenix whose still was agreed on.
import { steady } from './Course.ts';
import { like } from './Energy.ts';
import { flame, nightly } from './energies.ts';
import type { Kind, Release } from './Happening.ts';
import type { Shape } from './Shape.ts';
import { embers } from './stuffs.ts';

/** The fires of such a bird, by where on it they are. */
export type Fires<T> = Record<'wings' | 'tail' | 'crest', T>;

/** Bits that come off along the feathers and glow for a while, so many at a time. */
const bits = ( many: number ): Release[] => [ { of: embers( nightly( [ 1, 0.4, 0.08 ], 0.5 ) ), leaves: 'stays', sizes: [ 1.5e-4, 9e-4 ], many, law: - 1.1, speed: [ 0.25, 2.1 ], opens: 0.7, along: 0.5, lives: 1.2 } ];

/** by day one sees it by what it hides ( Energy.ts ) */
const HIDES = 0.3;

/** `on`: the lines that each of its fires runs along; `large`: how many times as large as that phoenix the bird is. */
export const ablaze = ( on: Fires<Shape>, large = 1 ): Kind => ( { holds: [
	{ what: like( flame, { hides: HIDES, curls: 0.8, frays: 0.7, long: 0.3 * Math.sqrt( large ), lives: 0.34 * Math.sqrt( large ), cools: 0.2 * Math.sqrt( large ), runs: 1.1, lifts: 0.06 * large, rises: 1.7 * large, broad: 0.024 * large, fine: 6e-4 * Math.sqrt( large ), veils: 0.4, clings: 0.13 * Math.sqrt( large ), skeins: 1200, sparks: bits( 900 ) } ), where: on.wings, how: steady, much: 1.9 },
	{ what: like( flame, { hides: HIDES, cool: nightly( [ 1, 0.065, 0.004 ] ), curls: 0.65, frays: 0.6, long: 0.4 * Math.sqrt( large ), lives: 0.38 * Math.sqrt( large ), cools: 0.24 * Math.sqrt( large ), runs: 1.1, lifts: 0.04 * large, rises: 0.8 * large, broad: 0.015 * large, fine: 6e-4 * Math.sqrt( large ), veils: 0.3, clings: 0.2 * Math.sqrt( large ), skeins: 1200, sparks: bits( 500 ) } ), where: on.tail, how: steady, much: 0.9 },
	{ what: like( flame, { hides: HIDES, hot: nightly( [ 1, 0.58, 0.17 ] ), cool: nightly( [ 1, 0.17, 0.012 ] ), curls: 0.4, frays: 0.6, long: 0.18 * Math.sqrt( large ), lives: 0.2 * Math.sqrt( large ), cools: 0.16 * Math.sqrt( large ), runs: 0.7, lifts: 0.05 * large, rises: 1 * large, broad: 0.01 * large, fine: 5e-4 * Math.sqrt( large ), veils: 0.4, clings: 0.2 * Math.sqrt( large ), skeins: 600, sparks: bits( 40 ) } ), where: on.crest, how: steady, much: 0.06 },
] } );
