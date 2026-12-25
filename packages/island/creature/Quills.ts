// The shapes of a bird's feathers, in shares of their own length, whichever bird they grow on. How one is drawn is the
// bird's own ( Feathers.ts, `Drawn` ).
import type { Drawn, Feather } from '../../render/creature/Feathers.ts';

const SHAPES = {
	/** a body's: broad and round, soft for its lower half */
	contour: { vane: [ [ 0, 0.02, 0.02 ], [ 0.15, 0.13, 0.13 ], [ 0.45, 0.21, 0.21 ], [ 0.72, 0.2, 0.2 ], [ 0.9, 0.12, 0.12 ], [ 1, 0.01, 0.01 ] ], barbs: [ 50, 30 ], down: 0.42, split: 0.6, stray: 0.07, bend: 12, arch: 22, shaft: 0.009, pale: 0.25 },
	/** a neck's: narrow, long and pointed, hanging one by one */
	hackle: { vane: [ [ 0, 0.02, 0.02 ], [ 0.2, 0.06, 0.06 ], [ 0.5, 0.085, 0.085 ], [ 0.8, 0.055, 0.055 ], [ 1, 0.004, 0.004 ] ], barbs: [ 38, 18 ], down: 0.3, split: 0.4, stray: 0.08, bend: 10, arch: 16, shaft: 0.007, pale: 0.25 },
	/** all down, loose: a belly's, a thigh's */
	downy: { vane: [ [ 0, 0.03, 0.03 ], [ 0.2, 0.16, 0.16 ], [ 0.55, 0.22, 0.22 ], [ 0.85, 0.16, 0.16 ], [ 1, 0.03, 0.03 ] ], barbs: [ 54, 34 ], down: 0.75, split: 1.2, stray: 0.16, bend: 14, arch: 18, shaft: 0.007, pale: 0.2 },
	/** a hand's long ones, narrow before the shaft and narrower still beyond the middle, so that the spread wing ends in fingers */
	primary: { vane: [ [ 0, 0.006, 0.01 ], [ 0.14, 0.018, 0.062 ], [ 0.4, 0.021, 0.084 ], [ 0.6, 0.019, 0.078 ], [ 0.76, 0.013, 0.05 ], [ 0.93, 0.011, 0.034 ], [ 1, 0.002, 0.003 ] ], barbs: [ 40, 22 ], down: 0.07, split: 0.5, stray: 0.02, bend: - 4, arch: 12, shaft: 0.013, pale: 0.45 },
	/** the forearm's: broad to the end */
	secondary: { vane: [ [ 0, 0.01, 0.015 ], [ 0.12, 0.035, 0.09 ], [ 0.5, 0.045, 0.125 ], [ 0.84, 0.045, 0.12 ], [ 0.96, 0.028, 0.06 ], [ 1, 0.004, 0.006 ] ], barbs: [ 46, 28 ], down: 0.08, split: 0.5, stray: 0.025, bend: 6, arch: 16, shaft: 0.012, pale: 0.4 },
	/** a tail's */
	rectrix: { vane: [ [ 0, 0.008, 0.01 ], [ 0.2, 0.035, 0.055 ], [ 0.6, 0.065, 0.09 ], [ 0.87, 0.068, 0.085 ], [ 0.97, 0.036, 0.045 ], [ 1, 0.004, 0.005 ] ], barbs: [ 44, 28 ], down: 0.08, split: 0.5, stray: 0.025, bend: 5, arch: 14, shaft: 0.011, pale: 0.4 },
	/** what covers their roots */
	covert: { vane: [ [ 0, 0.02, 0.02 ], [ 0.15, 0.09, 0.11 ], [ 0.5, 0.14, 0.17 ], [ 0.8, 0.125, 0.15 ], [ 0.94, 0.07, 0.08 ], [ 1, 0.008, 0.008 ] ], barbs: [ 50, 30 ], down: 0.2, split: 0.5, stray: 0.04, bend: 8, arch: 20, shaft: 0.01, pale: 0.3 },
} as const satisfies Record<string, Omit<Feather, 'drawn' | 'vane'> & { vane: readonly ( readonly [ number, number, number ] )[] }>;

/** A feather of one of the shapes, drawn so; `but`: what it has otherwise. */
export const feather = ( shape: keyof typeof SHAPES, drawn: Drawn[], but: Partial<Feather> = {} ): Feather => ( { ...structuredClone( SHAPES[ shape ] ) as unknown as Omit<Feather, 'drawn'>, drawn, ...but } );
