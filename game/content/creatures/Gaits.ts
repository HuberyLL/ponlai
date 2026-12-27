// How four-legged animals go, for any size of them: the lengths are shares of the hips' height, the
// paces follow from it by dynamic similarity ( Alexander & Jayes 1983 ), so a heavy animal steps
// slowly and a light one fast. The angles are read off Muybridge's plates and films of walking foxes
// and dogs. A kind may put its own number in place of any of these.
import type { Gait, Tread } from '../../../packages/render/creatures.ts';

/** What a kind changes in a gait. */
export type Own = Partial<Omit<Gait, 'fore' | 'hind'>> & { fore?: Partial<Tread>; hind?: Partial<Tread> };

const GRAVITY = 9.81;

/** `tall`: the hips' height in the kind's unit; `unit`: metres in one. `froude`: how briskly it goes for its size. */
function gait( tall: number, unit: number, froude: number, long: number, numbers: Omit<Gait, 'stride' | 'pace'>, own: Own ): Gait {

	const metres = tall * unit, speed = Math.sqrt( froude * GRAVITY * metres ), stride = long * tall;
	return { ...numbers, stride, pace: speed / ( long * metres ), ...own, fore: { ...numbers.fore, ...own.fore }, hind: { ...numbers.hind, ...own.hind } };

}

/** The walk: the left hind foot, the left fore, the right hind, the right fore, a quarter of a stride apart. */
export const walk = ( tall: number, unit: number, own: Own = {} ): Gait => gait( tall, unit, 0.2, 1.62, {
	hind: {
		falls: [ 0, 0.5 ], down: 0.62, lift: 0.075 * tall, crest: 0.42, ahead: 0.02 * tall, narrow: 0.4,
		slope: [ [ 0, - 20 ], [ 0.12, - 13 ], [ 0.32, 2 ], [ 0.5, 22 ], [ 0.62, 52 ], [ 0.7, 68 ], [ 0.79, 56 ], [ 0.92, - 8 ] ],
		toes: [ [ 0, 0 ], [ 0.1, 0 ], [ 0.42, 0 ], [ 0.54, 16 ], [ 0.62, 46 ], [ 0.7, 74 ], [ 0.79, 50 ], [ 0.92, - 12 ] ],
		rise: 0.02 * tall, sway: 0.02 * tall, yaw: 5, roll: 4,
	},
	fore: {
		falls: [ 0.23, 0.73 ], down: 0.62, lift: 0.1 * tall, crest: 0.4, ahead: 0.03 * tall, narrow: 0.4,
		slope: [ [ 0, - 16 ], [ 0.12, - 10 ], [ 0.32, - 2 ], [ 0.48, 12 ], [ 0.62, 48 ], [ 0.71, 86 ], [ 0.8, 82 ], [ 0.91, 24 ], [ 0.97, - 10 ] ],
		toes: [ [ 0, 0 ], [ 0.1, 0 ], [ 0.42, 0 ], [ 0.54, 16 ], [ 0.62, 48 ], [ 0.71, 86 ], [ 0.8, 72 ], [ 0.91, 12 ], [ 0.97, - 8 ] ],
		blade: 13, push: 0.022 * tall, rise: 0.02 * tall, sway: 0.016 * tall, yaw: 3, roll: 3,
	},
	low: 0.035 * tall, neck: 24, nose: 4, steady: 0.6, nod: 1.6, trail: [ 8, 4, 0, 0 ],
}, own );

/** The trot: the legs swing in crossed pairs; between two pairs it is all but off the ground. */
export const trot = ( tall: number, unit: number, own: Own = {} ): Gait => gait( tall, unit, 0.95, 2.45, {
	hind: {
		falls: [ 0, 0.5 ], down: 0.44, lift: 0.12 * tall, crest: 0.42, ahead: 0, narrow: 0.65,
		slope: [ [ 0, - 24 ], [ 0.1, - 14 ], [ 0.22, 6 ], [ 0.35, 30 ], [ 0.44, 56 ], [ 0.54, 84 ], [ 0.68, 70 ], [ 0.88, - 14 ] ],
		toes: [ [ 0, 0 ], [ 0.08, 0 ], [ 0.27, 0 ], [ 0.37, 18 ], [ 0.44, 48 ], [ 0.54, 90 ], [ 0.68, 66 ], [ 0.88, - 14 ] ],
		rise: - 0.035 * tall, sway: 0.006 * tall, yaw: 5, roll: 2.5,
	},
	fore: {
		falls: [ 0.52, 0.02 ], down: 0.42, lift: 0.17 * tall, crest: 0.4, ahead: 0.02 * tall, narrow: 0.65,
		slope: [ [ 0, - 20 ], [ 0.1, - 10 ], [ 0.22, 2 ], [ 0.33, 20 ], [ 0.42, 52 ], [ 0.52, 108 ], [ 0.66, 118 ], [ 0.88, 4 ] ],
		toes: [ [ 0, 0 ], [ 0.08, 0 ], [ 0.27, 0 ], [ 0.36, 18 ], [ 0.42, 52 ], [ 0.52, 112 ], [ 0.66, 108 ], [ 0.88, - 12 ] ],
		blade: 15, push: 0.022 * tall, rise: - 0.03 * tall, sway: 0.006 * tall, yaw: 4, roll: 2,
	},
	low: 0.06 * tall, neck: 16, nose: 2, steady: 0.7, nod: 0.8, trail: [ 24, 14, 0, 0 ],
}, own );

/** The gallop: the hind feet one after the other, then the fore feet; the back bends and stretches. */
export const gallop = ( tall: number, unit: number, own: Own = {} ): Gait => gait( tall, unit, 7.5, 4.2, {
	hind: {
		falls: [ 0, 0.1 ], down: 0.2, lift: 0.2 * tall, crest: 0.5, ahead: 0.1 * tall, narrow: 0.4,
		slope: [ [ 0, - 30 ], [ 0.06, - 12 ], [ 0.13, 20 ], [ 0.2, 58 ], [ 0.34, 104 ], [ 0.6, 92 ], [ 0.86, - 20 ] ],
		toes: [ [ 0, 0 ], [ 0.04, 0 ], [ 0.1, 4 ], [ 0.15, 22 ], [ 0.2, 52 ], [ 0.34, 108 ], [ 0.6, 84 ], [ 0.86, - 16 ] ],
		rise: - 0.03 * tall, beats: 1, sway: 0, yaw: 3, roll: 2,
	},
	fore: {
		falls: [ 0.5, 0.37 ], down: 0.19, lift: 0.26 * tall, crest: 0.46, ahead: 0.02 * tall, narrow: 0.5,
		slope: [ [ 0, - 22 ], [ 0.06, - 8 ], [ 0.12, 16 ], [ 0.19, 54 ], [ 0.32, 120 ], [ 0.6, 128 ], [ 0.86, 2 ] ],
		toes: [ [ 0, 0 ], [ 0.04, 0 ], [ 0.09, 4 ], [ 0.14, 22 ], [ 0.19, 54 ], [ 0.32, 122 ], [ 0.6, 118 ], [ 0.86, - 14 ] ],
		blade: 20, push: 0.03 * tall, rise: - 0.055 * tall, beats: 1, sway: 0, yaw: 3, roll: 2,
	},
	low: 0.07 * tall, arch: [ 13, 0.92 ], neck: 14, nose: 0, steady: 0.6, nod: 0, trail: [ 30, 20, 0, 0 ],
}, own );

/** How brisk a walk of so long a stride is, by its size. */
const pace = ( tall: number, unit: number, froude: number, stride: number ) => Math.sqrt( froude * GRAVITY * tall * unit ) / ( stride * unit );

/**
 * A beast on hooves. Its foot is as long as its shin: a strut that stands in one line with the leg while it bears it, and folds
 * only once it is lifted, the fore one far back; the stride is shorter for its height than a dog's ( Hodson and others 2000 and 2001, on horses ).
 */
export const hoofed = {
	walk: ( tall: number, unit: number, own: Own = {} ): Gait => walk( tall, unit, {
		stride: 1.4 * tall, pace: pace( tall, unit, 0.19, 1.4 * tall ), low: 0.05 * tall, steady: 0.75, nod: 2.6, ...own,
		hind: { lift: 0.06 * tall, narrow: 0.35, slope: [ [ 0, - 16 ], [ 0.12, - 9 ], [ 0.32, 5 ], [ 0.5, 24 ], [ 0.62, 44 ], [ 0.7, 60 ], [ 0.79, 46 ], [ 0.92, - 10 ] ], ...own.hind },
		fore: { lift: 0.12 * tall, narrow: 0.35, slope: [ [ 0, - 22 ], [ 0.1, - 16 ], [ 0.31, - 1 ], [ 0.5, 20 ], [ 0.62, 42 ], [ 0.71, 58 ], [ 0.8, 46 ], [ 0.9, 6 ], [ 0.96, - 18 ] ], ...own.fore },
	} ),
};
