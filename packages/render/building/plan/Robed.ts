// A man or a woman in the robes of old China, as a sculptor hews one as high as a house: a few large clear folds, sleeves
// that hang to the knee, a calm full face that is seen from below.
//
// A figure is told by how it stands, what it wears on its head and what it holds. Everything else, how broad it is, how
// its robe falls and where each fold begins, comes from its seed, so two that flank a gate are never the same man. It
// stands on y = 0, looks toward + z and is one high to the top of its bare head; its left hand is on the side of + x.
//
// It comes in two parts, since they are looked at from different distances: the cloth, and what a mesh as coarse as that
// of cloth cannot hold, the head and the hands.
import { mulberry32 } from '../../util/noise.ts';
import type { Vec } from '../../vegetation/grown/Axis.ts';
import type { Form, Placed } from '../../making/Form.ts';
import { type Fold, type Lofted, type Spot2, type Station, type Worked, bows, loftedOf, pleats } from '../../making/Lofted.ts';
import { type Grip, handOf } from './Hands.ts';
import { mirrored, sized } from './Rounded.ts';

export interface Robes {
	/** the hands folded in the sleeves before the breast; the left arm raised, its palm up; both hands on the pommel of a sword that stands before it; on the crossed legs, the hands in the lap */
	stance: 'folded' | 'raised' | 'sword' | 'seated';
	beard?: 'none' | 'short' | 'long';
	/** a small crown round a knot of hair, the knot alone with its pin, a hood, a tall square cap, a woman's high-piled hair */
	dress?: 'crown' | 'knot' | 'hood' | 'cap' | 'piled';
	/** a tablet between the folded hands; what lies on the raised palm */
	holds?: 'tablet' | 'pearl' | 'gourd' | 'scroll';
	woman?: boolean;
	/** seen in a mirror: the right arm is raised, and the robe is crossed for it all the same */
	mirror?: boolean;
	seed?: number;
}
export interface Robed { cloth: Placed[]; flesh: Placed[]; /** to the top of what it wears or lifts */ high: number }

type At = readonly [ x: number, y: number, z: number, radius: number ];
const limb = ( line: readonly At[], soft = 0.004, flat = 1 ): Placed => ( { form: { kind: 'limb', line, flat }, soft } ), ball = ( at: Vec, size: Vec, soft = 0.004, more: Partial<Placed> = {} ): Placed => ( { form: { kind: 'ball', size }, at, soft, ...more } ), of = ( form: Form, soft = 0.003, more: Partial<Placed> = {} ): Placed => ( { form, soft, ...more } );
const both = ( make: ( e: 1 | - 1 ) => readonly Placed[] ): Placed[] => ( [ 1, - 1 ] as const ).flatMap( make );
/** Turned about something upright, its line as [ radius, height ]. */
const round = ( line: ReadonlyArray<readonly [ number, number ]>, at: Vec, soft = 0.003, straight = false ): Placed => ( { form: { kind: 'turned', line: line.map( ( [ r, y ] ) => [ y, r ] as const ), straight }, at, turn: [ 0, 0, Math.PI / 2 ], soft } );
const DOWN: Vec = [ - 1, 0, 0 ];

/** A head, its chin at y = 0 and its crown at 1, looking toward + z; its ears stand at z = 0. */
export function headOf( { beard = 'none', dress = 'crown', woman = false, seed = 1 }: Pick<Robes, 'beard' | 'dress' | 'woman' | 'seed'> ): Placed[] {

	const rng = mulberry32( seed * 3571 + 5 ), full = 0.96 + 0.1 * rng(), lift = 0.02 * ( rng() - 0.5 ), long = beard === 'none' ? 0 : 1, brow = woman ? 0.6 : 1, out: Placed[] = [
		// the skull, and the face as one full smooth form before anything is cut into it
		ball( [ 0, 0.6, - 0.07 ], [ 0.72, 0.8, 0.84 ], 0.05 ),
		of( { kind: 'lofted', side: DOWN, square: 2.2, ends: [ 'round', 'round' ], line: [ [ 0, 0.93, - 0.02, 0.2, 0.24, 0.2 ], [ 0, 0.82, 0, 0.3, 0.345, 0.3 ], [ 0, 0.69, 0, 0.335, 0.39, 0.3 ], [ 0, 0.57, 0, 0.342 * full, 0.402, 0.3 ], [ 0, 0.46, 0, 0.34 * full, 0.39, 0.28 ], [ 0, 0.34, 0, 0.327 * full, 0.396, 0.24 ], [ 0, 0.22, 0, 0.305 * full, 0.394, 0.2 ], [ 0, 0.12, 0, 0.262 * full, 0.382, 0.17 ], [ 0, 0.04, 0.0, 0.19, 0.35, 0.14 ], [ 0, - 0.01, 0.0, 0.115, 0.27, 0.12 ] ] }, 0.05 ),
		// the neck, with the fold under a full chin
		limb( [ [ 0, 0.2, - 0.06, 0.2 ], [ 0, - 0.12, - 0.08, 0.2 ], [ 0, - 0.4, - 0.1, 0.24 ] ], 0.05 ), ball( [ 0, 0.066, 0.32 ], [ 0.19, 0.14, 0.18 ], 0.05 ), ball( [ 0, - 0.03, 0.14 ], [ 0.34, 0.13, 0.32 ], 0.06 ),
	];
	const eye = 0.505 + lift;
	out.push( ...both( ( e ) => [
		// the hollow under the brow, the lids closed over the eye but for a line, the brow's edge running into the nose
		ball( [ e * 0.155, eye + 0.045, 0.425 ], [ 0.27, 0.12, 0.13 ], 0.06, { less: true, turn: [ 0, e * 0.3, 0 ] } ),
		ball( [ e * 0.153, eye - 0.002, 0.312 ], [ 0.232, 0.142, 0.155 ], 0.012, { turn: [ 0, e * 0.24, e * 0.05 ] } ),
		limb( [ [ e * 0.052, eye - 0.022, 0.372, 0.007 ], [ e * 0.1, eye - 0.01, 0.389, 0.0115 ], [ e * 0.155, eye - 0.008, 0.387, 0.013 ], [ e * 0.215, eye - 0.003, 0.355, 0.0115 ], [ e * 0.27, eye + 0.013, 0.302, 0.006 ] ], 0.006 ),
		of( { kind: 'limb', line: [ [ e * 0.06, eye - 0.034, 0.388, 0.006 ], [ e * 0.1, eye - 0.031, 0.404, 0.01 ], [ e * 0.155, eye - 0.031, 0.402, 0.0115 ], [ e * 0.213, eye - 0.024, 0.369, 0.01 ], [ e * 0.255, eye - 0.009, 0.324, 0.005 ] ] }, 0.003, { less: true } ),
		limb( [ [ e * 0.028, 0.5, 0.405, 0.02 ], [ e * 0.052, 0.565, 0.408, 0.021 * ( 0.5 + 0.5 * brow ) ], [ e * 0.12, 0.623, 0.396, 0.022 * ( 0.4 + 0.6 * brow ) ], [ e * 0.21, 0.632, 0.345, 0.02 * ( 0.4 + 0.6 * brow ) ], [ e * 0.29, 0.585, 0.255, 0.014 ] ], 0.028 ),
		// the cheek, the wing of the nose, the ear with its long lobe
		ball( [ e * 0.185, 0.335, 0.25 ], [ 0.2, 0.22, 0.2 ], 0.09 ), ball( [ e * 0.056, 0.302, 0.43 ], [ 0.078, 0.076, 0.1 ], 0.016 ), of( { kind: 'ball', size: [ 0.042, 0.024, 0.05 ] }, 0.006, { less: true, at: [ e * 0.036, 0.268, 0.462 ] } ),
		...ear( e ),
		// from the nose's wing to the corner of the mouth
		of( { kind: 'limb', line: [ [ e * 0.095, 0.3, 0.425, 0.007 ], [ e * 0.135, 0.245, 0.405, 0.008 ], [ e * 0.158, 0.195, 0.375, 0.005 ] ] }, 0.02, { less: true } ),
	] ) );
	out.push(
		limb( [ [ 0, 0.575, 0.392, 0.036 ], [ 0, 0.5, 0.41, 0.034 ], [ 0, 0.4, 0.446, 0.038 ], [ 0, 0.318, 0.474, 0.047 ] ], 0.03 ), ball( [ 0, 0.306, 0.482 ], [ 0.092, 0.082, 0.086 ], 0.02 ),
		// the mouth: small, full, its corners drawn up a little
		limb( [ [ - 0.12, 0.196, 0.366, 0.008 ], [ - 0.06, 0.206, 0.4, 0.019 ], [ - 0.02, 0.217, 0.412, 0.022 ], [ 0, 0.211, 0.414, 0.021 ], [ 0.02, 0.217, 0.412, 0.022 ], [ 0.06, 0.206, 0.4, 0.019 ], [ 0.12, 0.196, 0.366, 0.008 ] ], 0.018 ),
		limb( [ [ - 0.1, 0.18, 0.37, 0.009 ], [ - 0.045, 0.159, 0.392, 0.024 ], [ 0, 0.153, 0.4, 0.028 ], [ 0.045, 0.159, 0.392, 0.024 ], [ 0.1, 0.18, 0.37, 0.009 ] ], 0.018 ),
		of( { kind: 'limb', line: [ [ - 0.142, 0.203, 0.38, 0.01 ], [ - 0.06, 0.184, 0.425, 0.0085 ], [ 0, 0.189, 0.438, 0.0085 ], [ 0.06, 0.184, 0.425, 0.0085 ], [ 0.142, 0.203, 0.38, 0.01 ] ] }, 0.005, { less: true } ),
		of( { kind: 'ball', size: [ 0.15, 0.03, 0.04 ] }, 0.03, { less: true, at: [ 0, 0.112, 0.41 ] } ),
	);
	if ( long ) out.push( ...beardOf( beard === 'long', rng ) );
	out.push( ...dressed( dress, rng ) );
	return out;

}

const ear = ( e: 1 | - 1 ): Placed[] => [
	ball( [ e * 0.355, 0.47, - 0.045 ], [ 0.07, 0.3, 0.19 ], 0.012, { turn: [ 0.12, e * 0.35, 0 ] } ), ball( [ e * 0.365, 0.3, - 0.02 ], [ 0.075, 0.17, 0.11 ], 0.016 ), of( { kind: 'ball', size: [ 0.06, 0.17, 0.09 ] }, 0.012, { less: true, at: [ e * 0.4, 0.48, - 0.015 ] } ),
	limb( [ [ e * 0.375, 0.4, 0.03, 0.014 ], [ e * 0.385, 0.52, 0.045, 0.014 ], [ e * 0.395, 0.61, - 0.01, 0.017 ], [ e * 0.4, 0.6, - 0.09, 0.017 ], [ e * 0.395, 0.47, - 0.11, 0.015 ], [ e * 0.375, 0.34, - 0.06, 0.013 ] ], 0.008 ),
];

/** A beard that falls from the chin and the cheeks over the breast, and a moustache whose ends run down into it. */
function beardOf( long: boolean, rng: () => number ): Placed[] {

	const falls = long ? 1.35 + 0.35 * rng() : 0.5, wide = 0.95 + 0.15 * rng(), y = ( t: number ) => 0.14 - falls * t, own = 10 * rng();
	const line: Station[] = [ [ 0, y( 0 ), 0.25, 0.17, 0.12, 0.1 ], [ 0, y( 0.12 ), 0.3, 0.2 * wide, 0.12, 0.12 ], [ 0, y( 0.3 ), 0.34, 0.225 * wide, 0.11, 0.14 ], [ 0, y( 0.55 ), 0.36, 0.2 * wide, 0.095, 0.16 ], [ 0.01, y( 0.8 ), 0.36, 0.125 * wide, 0.07, 0.15 ], [ 0.02, y( 1 ), 0.355, 0.03, 0.03, 0.08 ] ];
	return [
		of( { kind: 'lofted', side: DOWN, ends: [ 'round', 'round' ], line, worked: { strands: [ { count: long ? 17 : 14, deep: 0.03, waves: 0.022, own } ] } }, 0.03 ),
		...both( ( e ) => [
			of( { kind: 'lofted', side: [ 0, 0, e ], ends: [ 'round', 'round' ], line: [ [ e * 0.325, 0.42, 0.06, 0.05, 0.02 ], [ e * 0.315, 0.3, 0.1, 0.085, 0.035 ], [ e * 0.265, 0.17, 0.15, 0.1, 0.05 ], [ e * 0.18, 0.04, 0.22, 0.1, 0.06 ], [ e * 0.12, - 0.12, 0.28, 0.08, 0.05 ] ], worked: { strands: [ { count: 9, deep: 0.018, waves: 0.03, own: own + e } ] } }, 0.02 ),
			of( { kind: 'lofted', side: [ 0, 1, 0 ], ends: [ 'round', 'round' ], line: [ [ e * 0.012, 0.25, 0.43, 0.012, 0.02 ], [ e * 0.07, 0.232, 0.42, 0.024, 0.024 ], [ e * 0.135, 0.185, 0.385, 0.028, 0.026 ], [ e * 0.18, 0.09, 0.36, 0.028, 0.026 ], [ e * 0.19, - 0.05, 0.385, 0.024, 0.024 ], [ e * 0.175, - 0.22, 0.425, 0.012, 0.014 ] ], worked: { strands: [ { count: 5, deep: 0.01, waves: 0.04, own } ] } }, 0.008 ),
			// brows that hang at their ends, as old men have them
			...long ? [ of( { kind: 'lofted', side: [ 0, 1, 0 ], ends: [ 'round', 'round' ], line: [ [ e * 0.055, 0.585, 0.415, 0.015, 0.012 ], [ e * 0.14, 0.632, 0.4, 0.024, 0.016 ], [ e * 0.235, 0.62, 0.34, 0.025, 0.016 ], [ e * 0.3, 0.545, 0.265, 0.022, 0.014 ], [ e * 0.325, 0.44, 0.22, 0.01, 0.01 ] ], worked: { strands: [ { count: 5, deep: 0.009, waves: 0.03, own } ] } }, 0.006 ) ] : [],
		] ),
	];

}

/** The hair from the brow back over the skull, combed up to a knot; and what is worn on it. */
function dressed( dress: NonNullable<Robes[ 'dress' ]>, rng: () => number ): Placed[] {

	const own = 10 * rng(), combed: Worked = { strands: [ { count: 34, deep: 0.02, waves: 0.006, own } ] };
	// (the hair is a shell over the skull whose rim runs across the brow, before the ears and round the nape; its strands run up to the knot)
	const hair: Placed[] = [ of( { kind: 'lofted', side: DOWN, square: 2.1, ends: [ 'round', 'cut' ], line: [ [ 0, 1.045, - 0.1, 0.1, 0.1, 0.12 ], [ 0, 1.02, - 0.1, 0.2, 0.22, 0.22 ], [ 0, 0.93, - 0.09, 0.315, 0.36, 0.34 ], [ 0, 0.82, - 0.085, 0.365, 0.418, 0.39 ], [ 0, 0.755, - 0.085, 0.372, 0.436, 0.4 ] ], worked: combed }, 0.006 ),
		of( { kind: 'lofted', side: DOWN, ends: [ 'round', 'round' ], line: [ [ 0, 0.78, - 0.2, 0.34, 0.2, 0.27 ], [ 0, 0.62, - 0.2, 0.366, 0.21, 0.305 ], [ 0, 0.4, - 0.19, 0.32, 0.15, 0.27 ], [ 0, 0.22, - 0.17, 0.25, 0.1, 0.2 ] ], worked: combed }, 0.03 ),
		...both( ( e ) => [ limb( [ [ e * 0.345, 0.77, 0.15, 0.03 ], [ e * 0.355, 0.64, 0.1, 0.03 ], [ e * 0.35, 0.5, 0.06, 0.018 ] ], 0.02 ) ] ) ];
	const knot = ( y: number, r: number ): Placed => of( { kind: 'lofted', side: DOWN, ends: [ 'round', 'round' ], line: [ [ 0, y + 1.75 * r, - 0.1, 0.3 * r, 0.3 * r ], [ 0, y + 1.5 * r, - 0.1, 0.8 * r, 0.8 * r ], [ 0, y + 0.9 * r, - 0.1, 1.02 * r, r ], [ 0, y + 0.3 * r, - 0.1, 0.7 * r, 0.7 * r ], [ 0, y, - 0.1, 0.62 * r, 0.62 * r ] ], worked: { strands: [ { count: 13, deep: 0.018, waves: 0.05, own } ] } }, 0.012 );
	const pin = ( y: number, half: number ): Placed[] => [ limb( [ [ - half, y, - 0.1, 0.014 ], [ half, y, - 0.1, 0.018 ] ], 0.003 ), ball( [ half + 0.02, y, - 0.1 ], [ 0.075, 0.06, 0.06 ], 0.004 ) ];
	if ( dress === 'knot' ) return [ ...hair, knot( 1.0, 0.15 ), round( [ [ 0.09, 0 ], [ 0.125, 0.012 ], [ 0.125, 0.045 ], [ 0.09, 0.057 ] ], [ 0, 1.025, - 0.1 ] ), ...pin( 1.12, 0.3 ) ];
	if ( dress === 'crown' ) return [ ...hair, knot( 1.02, 0.12 ),
		// (a small crown like an opening flower: its petals stand round the knot)
		round( [ [ 0, 0 ], [ 0.17, 0 ], [ 0.185, 0.02 ], [ 0.185, 0.05 ], [ 0.165, 0.065 ], [ 0, 0.065 ] ], [ 0, 1.0, - 0.1 ] ),
		...Array.from( { length: 9 }, ( _, k ): Placed => { const a = k / 9 * 2 * Math.PI, s = Math.sin( a ), c = Math.cos( a ), h = k === 0 ? 0.32 : 0.23; return of( { kind: 'lofted', side: [ c, 0, - s ], ends: [ 'round', 'round' ], line: [ [ 0.15 * s, 1.05, - 0.1 + 0.15 * c, 0.055, 0.018 ], [ 0.19 * s, 1.05 + 0.4 * h, - 0.1 + 0.19 * c, 0.066, 0.02 ], [ 0.175 * s, 1.05 + 0.78 * h, - 0.1 + 0.175 * c, 0.042, 0.018 ], [ 0.15 * s, 1.05 + h, - 0.1 + 0.15 * c, 0.008, 0.01 ] ] }, 0.006 ); } ), ...pin( 1.13, 0.33 ) ];
	if ( dress === 'cap' ) {

		// (a tall cap of stiff gauze, square, broader above; a band round the brow, a lower wall round its foot)
		const wall = ( line: Station[], square: number ): Placed => of( { kind: 'lofted', side: DOWN, square, ends: [ 'cut', 'cut' ], line, straight: true }, 0.006 );
		return [ hair[ 1 ], hair[ 2 ], hair[ 3 ], wall( [ [ 0, 1.36, - 0.12, 0.36, 0.3 ], [ 0, 0.78, - 0.09, 0.335, 0.37 ] ], 4.5 ), wall( [ [ 0, 1.08, - 0.1, 0.4, 0.4 ], [ 0, 0.8, - 0.09, 0.372, 0.435 ] ], 3.4 ), wall( [ [ 0, 0.83, - 0.085, 0.385, 0.45 ], [ 0, 0.745, - 0.085, 0.385, 0.45 ] ], 2.3 ), ...both( ( e ) => [ of( { kind: 'hanging', line: [ [ e * 0.1, 0.8, - 0.5, 0.018 ], [ e * 0.22, 0.8, - 0.45, 0.018 ] ], falls: [ 0.75 ], thick: [ 1, 1.1, 1.3 ], drift: [ e * 0.02, - 0.06 ] } ) ] ) ];

	}
	if ( dress === 'piled' ) return [ ...hair,
		// (hair piled in two high loops over a knot, a comb and pins before them)
		knot( 1.0, 0.17 ), ...both( ( e ) => [ of( { kind: 'lofted', side: [ 0, 0, 1 ], ends: [ 'round', 'round' ], line: [ [ e * 0.05, 1.05, - 0.12, 0.075, 0.07 ], [ e * 0.17, 1.28, - 0.12, 0.08, 0.072 ], [ e * 0.17, 1.5, - 0.13, 0.078, 0.07 ], [ e * 0.06, 1.57, - 0.14, 0.074, 0.066 ], [ e * 0.015, 1.42, - 0.13, 0.066, 0.06 ], [ e * 0.03, 1.18, - 0.12, 0.05, 0.05 ] ], worked: { strands: [ { count: 9, deep: 0.013, waves: 0.02, own } ] } }, 0.008 ), ...pin( 1.1, 0 ).slice( 0, 0 ), limb( [ [ e * 0.12, 1.04, 0.05, 0.014 ], [ e * 0.36, 1.13, 0.0, 0.014 ], [ e * 0.42, 1.12, 0, 0.026 ] ] ), limb( [ [ e * 0.42, 1.1, 0, 0.012 ], [ e * 0.42, 0.93, 0, 0.012 ], [ e * 0.42, 0.9, 0, 0.024 ] ] ) ] ),
		round( [ [ 0, 0 ], [ 0.07, 0.005 ], [ 0.075, 0.03 ], [ 0.04, 0.05 ], [ 0, 0.055 ] ], [ 0, 0.965, 0.21 ] ), of( { kind: 'lofted', side: [ - 1, 0, 0 ], ends: [ 'round', 'round' ], line: [ [ 0, 1.2, 0.18, 0.02, 0.012 ], [ 0, 1.12, 0.2, 0.09, 0.018 ], [ 0, 0.99, 0.235, 0.13, 0.02 ] ] } ) ];
	// a hood: one cloth over head and neck to the shoulders, open for the face, its rim turned back
	return [ of( { kind: 'joined', soft: 0.06, of: [
		{ form: { kind: 'ball', size: [ 0.94, 1.06, 1.06 ] }, at: [ 0, 0.66, - 0.09 ] },
		of( { kind: 'lofted', side: DOWN, ends: [ 'round', 'cut' ], line: [ [ 0, 0.75, - 0.12, 0.4, 0.3, 0.42 ], [ 0, 0.45, - 0.13, 0.44, 0.34, 0.45 ], [ 0, 0.1, - 0.12, 0.45, 0.36, 0.42 ], [ 0, - 0.2, - 0.08, 0.62, 0.42, 0.46 ], [ 0, - 0.5, - 0.04, 0.88, 0.5, 0.52 ] ], worked: { folds: [ ...pleats( { left: 0.13, right: 0.46, count: 5, from: 0.25, wide: 0.1, high: 0.05, seed: own * 9 | 0 } ), ...pleats( { left: - 0.46, right: - 0.13, count: 5, from: 0.25, wide: 0.1, high: 0.05, seed: own * 11 | 0 } ) ] } }, 0.08 ),
		of( { kind: 'lofted', side: DOWN, square: 2.2, ends: [ 'round', 'round' ], line: [ [ 0, 0.9, 0.36, 0.2, 0.4, 0.3 ], [ 0, 0.77, 0.36, 0.315, 0.5, 0.33 ], [ 0, 0.5, 0.36, 0.345, 0.5, 0.33 ], [ 0, 0.2, 0.4, 0.3, 0.5, 0.33 ], [ 0, - 0.1, 0.46, 0.2, 0.5, 0.33 ], [ 0, - 0.5, 0.52, 0.09, 0.5, 0.2 ] ] }, 0.03, { less: true } ),
	] }, 0.004 ), of( { kind: 'limb', line: [ [ - 0.2, - 0.12, 0.27, 0.035 ], [ - 0.32, 0.2, 0.22, 0.036 ], [ - 0.375, 0.5, 0.22, 0.036 ], [ - 0.35, 0.79, 0.25, 0.04 ], [ - 0.21, 0.985, 0.25, 0.042 ], [ 0, 1.05, 0.25, 0.042 ], [ 0.21, 0.985, 0.25, 0.042 ], [ 0.35, 0.79, 0.25, 0.04 ], [ 0.375, 0.5, 0.22, 0.036 ], [ 0.32, 0.2, 0.22, 0.036 ], [ 0.2, - 0.12, 0.27, 0.035 ] ] }, 0.02 ) ];

}

/** Where a body's face lies before a place in x and y: how far toward + z. */
function before( far: ( x: number, y: number, z: number ) => number, x: number, y: number ): number {

	let z = 0.8;
	for ( let k = 0; k < 90; k ++ ) {

		const d = far( x, y, z );
		if ( d < 0.0004 || z < - 0.3 ) break;
		z -= 0.7 * d;

	}
	return z;

}

/** A band laid on a body from place to place in x and y, so broad and so thick. */
const laidOn = ( far: ( x: number, y: number, z: number ) => number, line: ReadonlyArray<readonly [ number, number ]>, wide: number, thick: number, worked?: Worked ): Placed => of( { kind: 'lofted', side: DOWN, square: 3, ends: [ 'cut', 'cut' ], worked, line: line.map( ( [ x, y ] ): Station => [ x, y, before( far, x, y ) + 0.3 * thick, wide, thick ] ) }, 0.002 );

/** One sleeve of the left arm: the cloth round the arm, and what hangs from it. `falls`: how far its hem hangs under the arm, from behind the elbow to the wrist. */
function sleeve( shoulder: Vec, elbow: Vec, wrist: Vec, { falls, mouth, drift, thick = 0.036, seed, count = 4, cuff = 1, behind = 0.72 }: { falls: readonly [ number, number, number, number ]; /** how far down the upper arm the hanging cloth begins, 0 to 1 */ behind?: number; mouth: boolean; drift?: readonly [ number, number ]; thick?: number; seed: number; count?: number; cuff?: number } ): Placed[] {

	const at = ( a: Vec, b: Vec, t: number, r: number ): At => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t, a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t, r ], [ a, b, c, d ] = falls;
	const from = at( shoulder, elbow, behind, thick ), knee = at( elbow, wrist, 0.06, thick * 1.05 ), mid = at( elbow, wrist, 0.55, thick ), end = at( elbow, wrist, 1.04 * cuff, thick * 0.94 );
	const broad = [ knee, mid, end ].reduce( ( [ l, p ], q ): [ number, At ] => [ l + Math.hypot( q[ 0 ] - p[ 0 ], q[ 2 ] - p[ 2 ] ), q ], [ 0, from ] as [ number, At ] )[ 0 ];
	// (the cloth is caught in the crook of the arm: from there the folds spread like a fan down to the hem, one runs straight down from the wrist, and between the two the cloth sags)
	const rng = mulberry32( seed * 733 + 11 ), odd = ( by: number ) => by * ( 2 * rng() - 1 ), folds = ( e: number ): Fold[] => {

		const fan = Array.from( { length: count }, ( _, k ): Fold => {

			const t = ( k + 0.5 ) / count, end = 0.04 + 0.86 * t + odd( 0.035 ), begin = 0.1 + 0.16 * t, w = 0.62 * broad / count * ( 0.8 + 0.5 * rng() );
			return { line: [ [ e * begin, 0.05 + 0.05 * t ], [ e * ( begin + ( end - begin ) * ( 0.42 + 0.1 * t ) ), 0.34 ], [ e * ( begin + ( end - begin ) * 0.82 ), 0.68 ], [ e * end, 1.02 ] ], wide: [ 0.3 * w, w ], high: [ 0.0015, Math.min( 0.02, 0.62 * w ) * ( 0.8 + 0.4 * rng() ) ], lean: e * 0.55 };

		} );
		return [ ...fan, { line: [ [ e * 0.93, 0.04 ], [ e * 0.92, 0.5 ], [ e * 0.915, 1.02 ] ], wide: [ 0.008, 0.02 ], high: [ 0.004, 0.015 ], lean: - e * 0.4 }, ...bows( { left: 0.3, right: 0.92, count: 2, from: 0.12, to: 0.27, sag: 0.13, wide: 0.012, high: 0.007, seed: seed + 3 } ).map( ( f ) => ( { ...f, line: f.line.map( ( [ u, v ] ) => [ e * u, v ] as const ) } ) ) ];

	};
	const hangs: Form = { kind: 'hanging', line: [ from, knee, mid, end ], falls: [ a, b, c, d ], thick: [ 1, 0.92, 0.86, 0.95, 1.08 ], drift, soft: 0.012, worked: { folds: [ ...folds( 1 ), ...folds( - 1 ), ...[ 1, - 1 ].map( ( e ): Fold => ( { line: [ [ 0.02 * e, 0.95 ], [ 0.98 * e, 0.95 ] ], wide: 0.003, high: - 0.004, as: 'groove' } ) ), ...mouth ? [ { line: [ [ 0.945, 0.12 ], [ 0.945, 1 ] ], wide: 0.003, high: - 0.004, as: 'groove' } as const ] : [] ] } };
	return [
		of( { kind: 'limb', line: [ [ ...shoulder, 0.05 ], at( shoulder, elbow, 0.5, 0.0495 ), [ ...elbow, 0.051 ] ] }, 0.02 ), of( { kind: 'limb', line: [ [ ...elbow, 0.051 ], at( elbow, wrist, 0.5 * cuff, 0.045 ), at( elbow, wrist, 0.94 * cuff, 0.03 ) ] }, 0.012 ), of( hangs, 0.012 ),
		// (it is open at the wrist: two cloths with the dark between them)
		...mouth ? [ of( { kind: 'hanging', line: [ at( elbow, wrist, 0.7, thick * 0.34 ), at( elbow, wrist, 0.85, thick * 0.42 ), at( elbow, wrist, 1.3, thick * 0.5 ) ].map( ( [ x, y, z, r ] ) => [ x, y + 0.02, z, r ] as const ), falls: [ d * 0.94 ], thick: [ 1.2, 1, 0.9, 0.9 ], drift, soft: 0.006 }, 0.003, { less: true } ) ] : [],
	];

}

/** The robe crossed over the breast, the left side over the right: its borders, and that of the robe under it. `v` is how far down the sheet the belt lies. */
const crossed = ( v: number ): Fold[] => {

	const edge = ( e: 1 | - 1, off: number, to: number ): Spot2[] => [ [ - e * 0.33, 0.012 + off ], [ - e * ( 0.19 - off ), 0.06 + 0.4 * off ], [ - e * ( 0.09 - 0.8 * off ), 0.4 * v ], [ e * ( 0.02 + 0.8 * off ), 0.76 * v ], [ e * to, 1.02 * v ] ];
	return [ { line: edge( - 1, 0, 0.1 ), wide: 0.0125, high: 0.0075, as: 'band' }, { line: edge( 1, - 0.018, 0.09 ), wide: 0.009, high: 0.006, as: 'band' }, { line: edge( 1, 0, 0.12 ), wide: 0.0135, high: 0.0125, as: 'band' }, { line: edge( 1, 0.0, 0.12 ).map( ( [ a, b ] ) => [ a + 0.012, b ] as const ), wide: 0.0014, high: - 0.004, as: 'groove' } ];

};

export function robed( { stance, beard = 'none', dress = 'crown', holds, woman = false, mirror = false, seed = 1 }: Robes ): Robed {

	const rng = mulberry32( seed * 9973 + 3 ), B = ( woman ? 0.9 : 1 ) * ( 0.96 + 0.1 * rng() ), sway = 0.007 * ( 2 * rng() - 1 ), seated = stance === 'seated', cloth: Placed[] = [], flesh: Placed[] = [], drop = seated ? 0.445 : 0, own = Math.floor( 1000 * rng() );
	// ---- the robe: from the neck to the belt it follows the body, from there it falls and spreads
	const top: Station[] = [ [ 0, 0.858 - drop, - 0.012, 0.05 * B, 0.048, 0.042 ], [ 0, 0.835 - drop, - 0.01, 0.07 * B, 0.056, 0.05 ], [ 0, 0.808 - drop, - 0.006, 0.12 * B, 0.063, 0.062 ], [ sway, 0.765 - drop, 0, 0.145 * B, 0.078, 0.074 ], [ sway, 0.7 - drop, 0.002, 0.136 * B, 0.09, 0.08 ], [ 0.6 * sway, 0.605 - drop, 0, 0.119 * B, 0.087, 0.074 ] ];
	const line: Station[] = seated ? [ ...top, [ 0, 0.105, 0.012, 0.15 * B, 0.1, 0.1 ], [ 0, 0.05, 0.02, 0.19 * B, 0.13, 0.12 ], [ 0, 0, 0.02, 0.22 * B, 0.15, 0.14 ] ] : [ ...top, [ 0, 0.56, 0, 0.126 * B, 0.09, 0.08 ], [ - 0.6 * sway, 0.46, 0, 0.148 * B, 0.106, 0.1 ], [ - sway, 0.3, 0, 0.162 * B, 0.12, 0.118 ], [ - sway, 0.15, 0, 0.176 * B, 0.132, 0.136 ], [ 0, 0.045, 0, 0.194 * B, 0.146, 0.158 ] ];
	const long = line[ 0 ][ 1 ] - line[ line.length - 1 ][ 1 ], v = ( y: number ) => ( line[ 0 ][ 1 ] - y ) / long, belt = 0.605 - drop, plain: Lofted = { kind: 'lofted', side: DOWN, square: 2.15, line }, { far } = loftedOf( plain, 0.002, 0.005 );
	const gap = 0.05 + 0.02 * rng(), skirts: Fold[] = seated ? [] : [
		...pleats( { left: gap + 0.012, right: 0.5, count: 7 + Math.floor( 2 * rng() ), from: v( 0.56 ), wide: 0.039, high: 0.027, bunched: 0.6, seed: own } ), ...pleats( { left: - 0.5, right: - gap - 0.012, count: 7 + Math.floor( 2 * rng() ), from: v( 0.56 ), wide: 0.039, high: 0.027, bunched: 0.6, seed: own + 1 } ),
		// (the borders of the outer robe, that part under the belt and show the skirt between them)
		{ line: [ [ 0.012, v( 0.58 ) ], [ 0.6 * gap, v( 0.35 ) ], [ gap, 1.01 ] ], wide: [ 0.01, 0.013 ], high: [ 0.008, 0.017 ], as: 'band' }, { line: [ [ - 0.012, v( 0.58 ) ], [ - 0.6 * gap, v( 0.35 ) ], [ - gap, 1.01 ] ], wide: [ 0.01, 0.013 ], high: [ 0.008, 0.017 ], as: 'band' },
	];
	const breast: Fold[] = [ ...crossed( v( belt ) ), ...bows( { left: - 0.24, right: 0.24, count: 3, from: 0.62 * v( belt ), to: 0.93 * v( belt ), sag: 0.1, wide: 0.011, high: 0.0042, seed: own + 2 } ) ];
	cloth.push( of( { ...plain, worked: { folds: [ ...breast, ...skirts ], patches: seated ? [] : [ { outline: [ [ 0, v( 0.585 ) ], [ - 0.6 * gap, v( 0.35 ) ], [ - gap, 1.1 ], [ gap, 1.1 ], [ 0.6 * gap, v( 0.35 ) ] ], high: - 0.022, rim: 0.004 } ] } }, 0.004 ) );
	// ---- the belt with its plates, and the sash that hangs from it
	cloth.push( of( { kind: 'lofted', side: DOWN, square: 2.15, line: [ [ 0.6 * sway, belt + 0.021, 0, 0.127 * B, 0.0965, 0.082 ], [ 0.5 * sway, belt, 0, 0.127 * B, 0.0965, 0.082 ], [ 0.5 * sway, belt - 0.021, 0, 0.128 * B, 0.097, 0.083 ] ], worked: { folds: [ { line: [ [ - 0.5, 0.1 ], [ 0.5, 0.1 ] ], wide: 0.003, high: 0.0035 }, { line: [ [ - 0.5, 0.9 ], [ 0.5, 0.9 ] ], wide: 0.003, high: 0.0035 } ] } }, 0.002 ) );
	if ( seated ) cloth.push( ...lap( B, own ) );
	else {

		// the skirt under the robe, in fine even folds, and the tips of two shoes, broad and rolled up as clouds are
		cloth.push( of( { kind: 'lofted', side: DOWN, square: 2.1, line: [ [ 0, 0.5, 0, 0.12 * B, 0.085, 0.07 ], [ 0, 0.3, 0, 0.145 * B, 0.107, 0.09 ], [ 0, 0.12, 0, 0.17 * B, 0.13, 0.12 ], [ 0, 0.045, 0, 0.184 * B, 0.142, 0.146 ], [ 0, 0, 0, 0.197 * B, 0.155, 0.163 ] ], worked: { folds: pleats( { left: - 0.5, right: 0.5, count: 44, from: 0.05, sets: 0.1, wide: 0.0125, high: 0.009, bunched: 0.2, seed: own + 3 } ) } }, 0.003 ) );
		cloth.push( ...both( ( e ) => [ of( { kind: 'lofted', side: [ 1, 0, 0 ], square: 2.8, ends: [ 'round', 'round' ], line: [ [ e * 0.056 * B, 0.013, 0.08, 0.034, 0.017 ], [ e * 0.06 * B, 0.014, 0.165, 0.036, 0.017 ], [ e * 0.063 * B, 0.017, 0.198, 0.037, 0.013 ], [ e * 0.065 * B, 0.03, 0.216, 0.037, 0.0085 ], [ e * 0.066 * B, 0.047, 0.219, 0.034, 0.0065 ], [ e * 0.066 * B, 0.058, 0.211, 0.026, 0.0055 ] ] }, 0.003 ) ] ) );
		const hem = woman ? 0.12 : 0.2 + 0.06 * rng(), knots = stance === 'sword' ? 0.03 : 0;
		cloth.push( ...both( ( e ) => [ laidOn( far, [ [ e * 0.006 + knots, 0.6 ], [ e * 0.015 + knots, 0.5 ], [ e * 0.021 + knots, 0.36 ], [ e * 0.026 + knots, hem + 0.02 * e ] ], 0.0135, 0.011, { folds: [ { line: [ [ - 0.09, 0.02 ], [ - 0.07, 1 ] ], wide: 0.003, high: - 0.004, as: 'groove' }, { line: [ [ - 0.4, 0.94 ], [ 0.4, 0.94 ] ], wide: 0.002, high: - 0.003, as: 'groove' } ] } ) ] ) );
		cloth.push( ball( [ knots, belt, before( far, knots, belt ) + 0.015 ], [ 0.052, 0.05, 0.04 ], 0.006 ), ...both( ( e ) => [ ball( [ e * 0.034 + knots, belt + 0.006, before( far, knots, belt ) + 0.012 ], [ 0.056, 0.034, 0.028 ], 0.005, { turn: [ 0, 0, e * 0.35 ] } ) ] ) );

	}
	// ---- the arms in their sleeves. The left one is made; the right is another in the mirror
	const S: Vec = [ 0.118 * B, 0.772 - drop, - 0.004 ], right = ( of_: readonly Placed[] ) => mirrored( of_ ), hand = ( grip: Grip, size: number, at: Vec, turn: Vec ): Placed[] => sized( handOf( grip ), size, at, turn );
	let high = 1;
	if ( stance === 'folded' ) {

		const E: Vec = [ 0.182 * B, 0.622, 0.022 ], W: Vec = [ 0.022, 0.652, 0.152 ];
		for ( const k of [ 0, 1 ] ) { const one = sleeve( S, E, W, { falls: [ 0.26, 0.31 + 0.02 * rng(), 0.36, 0.385 + 0.015 * rng() ], mouth: true, drift: [ 0.006, 0.01 ], seed: own + 11 + 5 * k } ); cloth.push( ...k ? right( one ) : one ); }
		// the two cuffs meet, one a little over the other
		cloth.push( limb( [ [ - 0.06, 0.65, 0.13, 0.026 ], [ 0, 0.654, 0.158, 0.027 ], [ 0.06, 0.652, 0.13, 0.026 ] ], 0.004 ) );
		if ( holds === 'tablet' ) flesh.push( of( { kind: 'lofted', side: DOWN, square: 5, line: [ [ 0, 0.782, 0.2, 0.0185, 0.0045 ], [ 0, 0.71, 0.196, 0.0205, 0.005 ], [ 0, 0.64, 0.187, 0.022, 0.0055 ] ] }, 0.002 ) );

	} else if ( stance === 'raised' ) {

		const E: Vec = [ 0.232 * B, 0.725, 0.055 ], W: Vec = [ 0.315 * B, 0.9, 0.135 ];
		cloth.push( ...sleeve( S, E, W, { falls: [ 0.24, 0.31, 0.43, 0.52 ], mouth: true, drift: [ 0.012, - 0.012 ], seed: own + 11, count: 3, cuff: 0.78, thick: 0.04, behind: 0.35 } ) );
		flesh.push( limb( [ [ E[ 0 ] + 0.02, E[ 1 ] + 0.06, E[ 2 ] + 0.025, 0.03 ], [ W[ 0 ], W[ 1 ], W[ 2 ], 0.021 ] ], 0.004 ) );
		// the palm up, the fingers a little bent, as one lifts a cup
		flesh.push( ...hand( 'offering', 0.118, [ W[ 0 ], W[ 1 ] + 0.004, W[ 2 ] - 0.004 ], [ - 0.42, 0.35, 0 ] ) );
		const palm: Vec = [ W[ 0 ] + 0.018, W[ 1 ] + 0.052, W[ 2 ] + 0.05 ];
		if ( holds === 'pearl' ) flesh.push( ball( [ palm[ 0 ], palm[ 1 ] + 0.024, palm[ 2 ] ], [ 0.07, 0.07, 0.07 ], 0.001 ) );
		if ( holds === 'gourd' ) flesh.push( round( [ [ 0, 0 ], [ 0.026, 0.002 ], [ 0.04, 0.026 ], [ 0.032, 0.054 ], [ 0.014, 0.068 ], [ 0.017, 0.078 ], [ 0.025, 0.094 ], [ 0.018, 0.112 ], [ 0.007, 0.121 ], [ 0.006, 0.14 ], [ 0, 0.142 ] ], [ palm[ 0 ], palm[ 1 ] - 0.012, palm[ 2 ] ], 0.001 ) );
		high = holds === 'gourd' ? 1.08 : 1;
		// the other hand rests before the belt in its sleeve
		const e: Vec = [ 0.18 * B, 0.625, 0.02 ], w: Vec = [ 0.05, 0.6, 0.135 ];
		cloth.push( ...right( sleeve( S, e, w, { falls: [ 0.26, 0.31, 0.35, 0.37 ], mouth: true, drift: [ 0.006, 0.01 ], seed: own + 17, cuff: 0.9 } ) ) );
		if ( holds === 'scroll' ) flesh.push( limb( [ [ - 0.045, 0.5, 0.17, 0.014 ], [ - 0.045, 0.72, 0.155, 0.014 ] ], 0.001 ), ...both( ( k ) => [ ball( [ - 0.045, 0.61 + 0.118 * k, 0.1625 - 0.0075 * k ], [ 0.018, 0.022, 0.018 ], 0.002 ) ] ) );
		flesh.push( ...right( hand( 'fist', 0.1, [ w[ 0 ] + 0.004, w[ 1 ] + 0.006, w[ 2 ] - 0.002 ], [ 0, - 1.05, 0.12 ] ) ) );

	} else if ( stance === 'sword' ) {

		const E: Vec = [ 0.186 * B, 0.628, 0.035 ], W: Vec = [ 0.04, 0.565, 0.168 ], z = 0.207, pommel = 0.553;
		for ( const k of [ 0, 1 ] ) { const one = sleeve( S, E, W, { falls: [ 0.27, 0.31, 0.32, 0.31 ], mouth: true, drift: [ 0.008, 0.006 ], seed: own + 11 + 5 * k, cuff: 0.86 } ); cloth.push( ...k ? right( one ) : one ); }
		// a straight sword: the pommel under the hands, the grip bound, the guard like a cloud, the blade with its ridge
		flesh.push( ball( [ 0, pommel - 0.006, z ], [ 0.05, 0.034, 0.03 ], 0.003 ), limb( [ [ 0, pommel - 0.01, z, 0.0115 ], [ 0, 0.43, z, 0.0115 ] ], 0.002 ), ...Array.from( { length: 7 }, ( _, k ): Placed => round( [ [ 0, - 0.003 ], [ 0.0105, - 0.003 ], [ 0.0142, 0 ], [ 0.0105, 0.003 ], [ 0, 0.003 ] ], [ 0, 0.44 + 0.0135 * k, z ], 0.001 ) ),
			of( { kind: 'lofted', side: DOWN, square: 2.6, ends: [ 'round', 'round' ], line: [ [ 0, 0.436, z, 0.03, 0.015 ], [ 0, 0.424, z, 0.05, 0.018 ], [ 0, 0.411, z, 0.034, 0.016 ], [ 0, 0.402, z, 0.024, 0.0125 ] ] }, 0.003 ), ...both( ( e ) => [ limb( [ [ e * 0.036, 0.424, z, 0.01 ], [ e * 0.056, 0.418, z, 0.0095 ], [ e * 0.06, 0.405, z, 0.0075 ] ], 0.004 ) ] ),
			of( { kind: 'lofted', side: DOWN, square: 1.45, ends: [ 'cut', 'round' ], line: [ [ 0, 0.41, z, 0.0245, 0.0105 ], [ 0, 0.2, z, 0.0235, 0.01 ], [ 0, 0.06, z, 0.022, 0.0095 ], [ 0, 0.0, z, 0.018, 0.009 ] ], worked: { folds: [] } }, 0.002 ) );
		flesh.push( ...hand( 'resting', 0.118, [ 0.042, pommel + 0.021, z - 0.036 ], [ 0.05, 0.85, Math.PI ] ), ...right( hand( 'resting', 0.118, [ 0.044, pommel + 0.038, z - 0.034 ], [ 0.05, 0.85, Math.PI ] ) ) );
		flesh.push( ...both( ( e ) => [ limb( [ [ e * 0.085, 0.585, 0.135, 0.021 ], [ e * 0.045, pommel + ( e < 0 ? 0.037 : 0.02 ), z - 0.04, 0.0165 ] ], 0.006 ) ] ) );

	} else {

		const E: Vec = [ 0.195 * B, 0.18, 0.03 ], W: Vec = [ 0.07, 0.142, 0.165 ];
		for ( const k of [ 0, 1 ] ) { const one = sleeve( S, E, W, { falls: [ 0.13, 0.14, 0.1, 0.08 ], mouth: true, drift: [ 0.02, 0.02 ], seed: own + 11 + 5 * k, cuff: 0.9, count: 3 } ); cloth.push( ...k ? right( one ) : one ); }
		// one hand lies in the other, the thumbs touch
		flesh.push( ...hand( 'offering', 0.118, [ 0.066, 0.122, 0.178 ], [ - 0.1, - 1.3, 0 ] ), ...right( hand( 'offering', 0.118, [ 0.066, 0.14, 0.18 ], [ - 0.1, - 1.3, 0 ] ) ) );
		if ( holds === 'pearl' ) flesh.push( ball( [ 0, 0.187, 0.185 ], [ 0.058, 0.058, 0.058 ], 0.001 ) );
		high = 0.555;

	}
	// ---- the head, bowed a little to those who stand at its foot
	const size = ( woman ? 0.158 : 0.165 ) * ( 0.98 + 0.05 * rng() ), chin = 0.852 - drop, bow = 0.1 + 0.06 * rng();
	flesh.push( ...sized( headOf( { beard, dress, woman, seed } ), size, [ 0.4 * sway, chin, 0.012 ], [ bow, 0.05 * ( 2 * rng() - 1 ), 0 ] ) );
	const crest = { crown: 1.38, knot: 1.28, hood: 1.2, cap: 1.37, piled: 1.66 }[ dress ];
	return { cloth: mirror ? mirrored( cloth ) : cloth, flesh: mirror ? mirrored( flesh ) : flesh, high: Math.max( high, chin + crest * size ) };

}

/** The crossed legs of one who sits, under the robe that is drawn over them, and its hem that lies on the seat in bows. */
function lap( B: number, own: number ): Placed[] {

	const skirt: Station[] = [ [ 0, 0.12, 0.02, 0.15 * B, 0.09, 0.1 ], [ 0, 0.085, 0.045, 0.21 * B, 0.14, 0.12 ], [ 0, 0.045, 0.055, 0.262 * B, 0.18, 0.15 ], [ 0, 0.012, 0.06, 0.288 * B, 0.205, 0.17 ], [ 0, - 0.012, 0.06, 0.294 * B, 0.21, 0.175 ] ], crease = ( e: number, k: number ): Fold => { const t = 0.14 + 0.115 * k; return { line: [ [ - 0.24, t - 0.03 * e ], [ - 0.08, t + 0.045 ], [ 0.1, t + 0.05 ], [ 0.26, t ] ], wide: 0.0115, high: 0.0075, lean: 0.6 }; };
	return [
		of( { kind: 'lofted', side: DOWN, square: 2.2, line: skirt, worked: { folds: [ ...pleats( { left: - 0.24, right: 0.24, count: 11, from: 0.4, sets: 0.3, wide: 0.026, high: 0.016, seed: own + 31 } ), ...pleats( { left: 0.25, right: 0.5, count: 5, from: 0.3, wide: 0.026, high: 0.014, seed: own + 32 } ), ...pleats( { left: - 0.5, right: - 0.25, count: 5, from: 0.3, wide: 0.026, high: 0.014, seed: own + 33 } ) ] } }, 0.012 ),
		// the thighs run out to the knees and the shins back to the middle, one over the other; the cloth is drawn tight over them in bows
		...both( ( e ) => [ of( { kind: 'lofted', side: [ 0, 1, 0 ], ends: [ 'round', 'round' ], line: [ [ e * 0.08 * B, 0.082, 0.03, 0.05, 0.055 ], [ e * 0.17 * B, 0.08, 0.075, 0.052, 0.054 ], [ e * 0.226 * B, 0.066, 0.132, 0.049, 0.047 ], [ e * 0.205 * B, 0.052, 0.186, 0.04, 0.04 ], [ e * 0.11 * B, 0.046 + 0.006 * e, 0.212, 0.035, 0.034 ], [ e * - 0.02 * B, 0.044 + 0.014 * e, 0.222, 0.03, 0.03 ] ], worked: { folds: Array.from( { length: 7 }, ( _, k ) => crease( e, k ) ) } }, 0.006 ) ] ),
	];

}
