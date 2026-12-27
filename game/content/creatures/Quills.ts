// The shapes of a bird's feathers, in shares of their own length, whichever bird they grow on. How one is drawn is the
// bird's own ( Feathers.ts, `FeatherMark` ).
import type { Covert, Fan, FeatherMark, Plumage, Plume } from '../../../packages/render/creatures.ts';

const SHAPES = {
	/** a body's: broad and round, soft for its lower half */
	contour: { vane: [ [ 0, 0.02, 0.02 ], [ 0.15, 0.13, 0.13 ], [ 0.45, 0.21, 0.21 ], [ 0.72, 0.2, 0.2 ], [ 0.9, 0.12, 0.12 ], [ 1, 0.01, 0.01 ] ], barbs: [ 50, 30 ], down: 0.42, split: 0.6, stray: 0.07, bend: 12, arch: 22, shaft: 0.009, pale: 0.25 },
	/** a cape's: broad to its end and cut nearly square, one closing over the next like tiles */
	tile: { vane: [ [ 0, 0.02, 0.02 ], [ 0.15, 0.13, 0.13 ], [ 0.45, 0.23, 0.23 ], [ 0.8, 0.24, 0.24 ], [ 0.93, 0.17, 0.17 ], [ 1, 0.02, 0.02 ] ], barbs: [ 50, 30 ], down: 0.3, split: 0.5, stray: 0.04, bend: 10, arch: 26, shaft: 0.009, pale: 0.25 },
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
	/** a train's: a long soft shaft with loose barbs, closed only round the eye at its end */
	plume: { vane: [ [ 0, 0.003, 0.003 ], [ 0.05, 0.018, 0.018 ], [ 0.2, 0.036, 0.036 ], [ 0.6, 0.041, 0.041 ], [ 0.82, 0.033, 0.033 ], [ 0.88, 0.031, 0.031 ], [ 0.935, 0.039, 0.039 ], [ 0.975, 0.029, 0.029 ], [ 1, 0.002, 0.002 ] ], barbs: [ 44, 34 ], down: 0.03, open: [ 0.06, 0.86, 2 ], split: 0, stray: 0.07, bend: 0, arch: 20, shaft: 0.0045, pale: 0.6 },
	/** a crest's: hardly more than a shaft, a drop of vane at its end */
	filament: { vane: [ [ 0, 0.004, 0.004 ], [ 0.5, 0.012, 0.012 ], [ 0.74, 0.018, 0.018 ], [ 0.9, 0.05, 0.05 ], [ 1, 0.004, 0.004 ] ], barbs: [ 34, 26 ], down: 0.02, split: 0, stray: 0.08, bend: 44, arch: 14, shaft: 0.012, pale: 0.35 },
	/** what covers their roots */
	covert: { vane: [ [ 0, 0.02, 0.02 ], [ 0.15, 0.09, 0.11 ], [ 0.5, 0.14, 0.17 ], [ 0.8, 0.125, 0.15 ], [ 0.94, 0.07, 0.08 ], [ 1, 0.008, 0.008 ] ], barbs: [ 50, 30 ], down: 0.2, split: 0.5, stray: 0.04, bend: 8, arch: 20, shaft: 0.01, pale: 0.3 },
} as const satisfies Record<string, Omit<Plume, 'drawn' | 'vane'> & { vane: readonly ( readonly [ number, number, number ] )[] }>;

/** A feather of one of the shapes, drawn so; `but`: what it has otherwise. */
export const feather = ( shape: keyof typeof SHAPES, drawn: FeatherMark[], but: Partial<Plume> = {} ): Plume => ( { ...structuredClone( SHAPES[ shape ] ) as unknown as Omit<Plume, 'drawn'>, drawn, ...but } );

export const ARM: [ string, string, string ] = [ 'wing1', 'wing2', 'wing3' ];

/** What covers a wing from the long feathers' roots to its front edge: one row as many as they are ( `greater` ), then one before the other like tiles, each shorter and more of them ( `median`, `lesser` ); and the same `under` it. Each a sort of the bird's own. */
export function coverts( { greater = 'covert', median = 'covert', lesser = 'covert', under = 'covert' } = {} ): Record<'hand' | 'forearm' | 'upperArm', Covert[]> {

	const rows = ( above: [ at: number, long: number, many: number, lift: number ][], below: [ at: number, long: number, many: number, lift: number ][] ): Covert[] => [
		...above.map( ( [ at, long, many, lift ], k ) => ( { at, long: [ long, long * 1.05 ], many, lift, sort: k === 0 ? greater : k === 1 ? median : lesser } as Covert ) ),
		...below.map( ( [ at, long, many, lift ] ) => ( { at, long: [ long, long * 1.05 ], many, lift, sort: under, under: true } as Covert ) ),
	];
	return {
		hand: rows( [ [ 0.1, 0.36, 1, 4 ], [ 0.36, 0.2, 1.7, 6 ], [ 0.62, 0.13, 2.4, 8 ], [ 0.86, 0.09, 3, 9 ], [ 1.05, 0.06, 3.6, 9 ] ], [ [ 0.1, 0.34, 1, 4 ], [ 0.42, 0.18, 1.7, 7 ], [ 0.76, 0.1, 2.6, 9 ] ] ),
		forearm: rows( [ [ 0.08, 0.5, 1, 4 ], [ 0.26, 0.31, 1.5, 6 ], [ 0.42, 0.21, 2.2, 8 ], [ 0.56, 0.17, 2.6, 9 ], [ 0.7, 0.14, 3, 9 ], [ 0.84, 0.11, 3.4, 9 ], [ 0.98, 0.08, 4, 8 ] ], [ [ 0.08, 0.44, 1, 4 ], [ 0.32, 0.26, 1.6, 7 ], [ 0.56, 0.17, 2.4, 9 ], [ 0.8, 0.11, 3.2, 9 ] ] ),
		upperArm: rows( [ [ 0.1, 0.56, 2, 6 ], [ 0.34, 0.36, 2.6, 8 ], [ 0.6, 0.24, 3.4, 9 ], [ 0.85, 0.16, 4, 9 ] ], [ [ 0.1, 0.5, 1.6, 6 ], [ 0.5, 0.26, 2.6, 8 ] ] ),
	};

}

/** The long feathers of a wing, each fan with the coverts over its roots ( `coverts` ), the sorts `primary`, `secondary` and one for the upper arm. `thick`: how far the smallest coverts stand off the arm. */
export const wingFans = ( { hand, forearm, upperArm, tertial = 'secondary' }: ReturnType<typeof coverts> & { tertial?: string }, thick: number ): Fan[] => [
	{ quill: 'primary', sorts: [ [ 1, 'primary' ] ], broad: 1.1, tilt: 7, arm: ARM, thick: 0.8 * thick, rows: hand },
	{ quill: 'secondary', sorts: [ [ 1, 'secondary' ] ], broad: 1.05, tilt: 8, arm: ARM, thick, rows: forearm },
	{ quill: 'tertial', sorts: [ [ 1, tertial ] ], broad: 1.3, tilt: 8, arm: ARM, thick: 1.2 * thick, rows: upperArm },
];

/** The wings of a beast that has no other feathers: `sorts` with a `primary`, a `secondary` and a `covert`; `size`: how large the small ones on the arm are against a bird's whose trunk is as thick. */
export const pinions = ( inks: Plumage[ 'inks' ], sorts: Plumage[ 'sorts' ], { size = 1, thick = 11 } = {} ): Plumage => ( {
	inks, sorts, cloak: [ { where: { on: 'wing' }, long: { wing: 9 * size, wingTip: 5 * size, wingUnder: 7 * size }, broad: 1, over: 3.6, lift: 13, sag: 0.25, sorts: [ { tones: { covert: 1 } } ] } ], fans: wingFans( coverts( { under: 'under' in sorts ? 'under' : 'covert' } ), thick ),
} );
