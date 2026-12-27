import type { Load } from '../../packages/motion/index.ts';

// A general set of things to hold, for looking at how the motion library holds them and for its checks
// (tools/motion/verify-holds.mjs, verify-moves.mjs): small and large, light and heavy, of every shape, with a handle and
// without. None says how it is held: that follows from the rest (packages/motion/Load.ts). Sizes are half
// of the thing's, its length along z (m); weights in kg.

export const THINGS = {
	nut: { half: [ 0.015, 0.015, 0.015 ], shape: 'ball', weight: 0.05 },
	fruit: { half: [ 0.03, 0.03, 0.03 ], shape: 'ball', weight: 0.2 },
	coconut: { half: [ 0.05, 0.05, 0.05 ], shape: 'ball', weight: 0.6 },
	cup: { half: [ 0.04, 0.05, 0.04 ], shape: 'jar', open: true, weight: 0.3 },
	bowl: { half: [ 0.09, 0.04, 0.09 ], shape: 'jar', open: true, weight: 0.6 },
	tray: { half: [ 0.15, 0.015, 0.22 ], open: true, weight: 1 },
	stick: { half: [ 0.015, 0.015, 0.45 ], shape: 'roll', weight: 0.5 },
	axe: { half: [ 0.07, 0.02, 0.35 ], weight: 1.5, handle: { at: [ 0, 0, - 0.08 ], thick: 0.016, axis: 2 } },
	basket: { half: [ 0.17, 0.11, 0.13 ], shape: 'jar', weight: 2.5, handle: { at: [ 0, 0.24, 0 ], thick: 0.012, axis: 2 } },
	bucket: { half: [ 0.14, 0.14, 0.14 ], shape: 'jar', open: true, weight: 9, handle: { at: [ 0, 0.27, 0 ], thick: 0.008, axis: 0 } },
	small: { half: [ 0.06, 0.05, 0.08 ], weight: 0.5 },
	box: { half: [ 0.19, 0.13, 0.15 ], weight: 5 },
	crate: { half: [ 0.3, 0.2, 0.22 ], weight: 9 },
	pot: { half: [ 0.14, 0.18, 0.14 ], shape: 'jar', weight: 5 },
	bundle: { half: [ 0.12, 0.11, 0.33 ], shape: 'roll', weight: 6 },
	log: { half: [ 0.1, 0.1, 0.6 ], shape: 'roll', weight: 16 },
	pole: { half: [ 0.02, 0.02, 1.3 ], shape: 'roll', weight: 2 },
} as const satisfies Record<string, Omit<Load, 'id'>>;

/** half as wide as this (legs) a thing is as wide as a body's arms go round */
const ROUND = 0.33;
/** Whether a body with legs so long (m) can carry a thing: no one is asked to who cannot. */
export const fits = ( { half }: Pick<Load, 'half'>, leg: number ): boolean => Math.min( half[ 0 ], half[ 2 ] ) / leg <= ROUND;

export type ThingName = keyof typeof THINGS;
export const isThing = ( name: string | null | undefined ): name is ThingName => Object.hasOwn( THINGS, name ?? '' );
