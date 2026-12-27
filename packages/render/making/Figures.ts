// The figures pictures in bands are put together from: a man by how he stands and what he holds, beasts, birds,
// snakes, plants, stars and rays, borders, and signs.
//
// Each is a few strokes ( Drawing.ts ): its feet stand on y = 0, its middle is at x = 0, it looks toward + x and is
// about 1 high, `high` to its very top. What a stroke is high is a share of the relief, 1 for the whole of it, and
// what it is painted a role ( TONE ) and no colour: whoever sets the figures in rows ( plan/Registers.ts ) says how
// deep the relief is, whether it stands out or is sunk, and what the colours are. The signs are shapes put together
// by their number. They mean nothing and are taken from no script.
import { type Point, type Stroke, laid } from './Drawing.ts';
import { arc, pathOf, petal } from './Motifs.ts';

/** What a stroke is: the ground, a body, what is light on it, what is dark, and two colours more. */
export const TONE = { ground: 0, body: 1, light: 2, dark: 3, warm: 4, cool: 5 } as const;
export type Tone = keyof typeof TONE;
export interface Figure { wide: number; high: number; of: readonly Stroke[] }

const own = ( tone: Tone ): Pick<Stroke, 'paint'> => ( { paint: [ [ TONE[ tone ], 1 ] ] } );
const shape = ( line: readonly Point[], tone: Tone, high: number, over = 0.03, more: Partial<Stroke> = {} ): Stroke => ( { line, filled: true, high, over, ...own( tone ), ...more } );
const cornered = ( line: readonly Point[], tone: Tone, high: number, over = 0.02 ): Stroke => shape( line, tone, high, over, { straight: true } );
const line = ( points: readonly Point[], wide: number | readonly number[], tone: Tone, high: number, more: Partial<Stroke> = {} ): Stroke => ( { line: points, wide, high, ...own( tone ), ...more } );
const block = ( x0: number, x1: number, y0: number, y1: number, tone: Tone, high: number, over?: number ): Stroke => cornered( [ [ x0, y0 ], [ x1, y0 ], [ x1, y1 ], [ x0, y1 ] ], tone, high, over );
const moved = ( of: readonly Stroke[], x: number, y: number ): Stroke[] => laid( of, { at: [ x, y ] } );

// ---- people
export interface ManPlan {
	/** hanging, both lifted before him, both held out, one swung back over his head and the other stretched out, laid on his breast */
	arms?: 'down' | 'raised' | 'gives' | 'strikes' | 'folded';
	holds?: 'staff' | 'bowl' | 'flower' | 'sheaf' | 'mace';
	/** hair to his shoulders, a tall crown, a disc between horns, a fan of feathers, a beard in curls under a round cap */
	head?: 'hair' | 'tall' | 'disc' | 'plumes' | 'beard';
	/** a skirt to the knee, a robe to the feet, a cloth about the hips */
	dress?: 'skirt' | 'robe' | 'cloth';
	seated?: boolean;
}
/** A man seen as they were drawn: head and legs from the side, the shoulders from before. 1 is the crown of his head. */
export function man( { arms = 'down', holds, head = 'hair', dress = 'skirt', seated = false }: ManPlan = {} ): Figure {

	const low = seated ? 0.13 : 0, body: Stroke[] = [], hands: Record<NonNullable<ManPlan[ 'arms' ]>, readonly [ Point[], Point[] ]> = {
		down: [ [ [ - 0.135, 0.81 ], [ - 0.165, 0.66 ], [ - 0.15, 0.5 ] ], [ [ 0.135, 0.81 ], [ 0.168, 0.66 ], [ 0.16, 0.5 ] ] ],
		raised: [ [ [ - 0.12, 0.8 ], [ 0.06, 0.66 ], [ 0.24, 0.8 ] ], [ [ 0.135, 0.81 ], [ 0.24, 0.7 ], [ 0.33, 0.87 ] ] ],
		gives: [ [ [ - 0.13, 0.8 ], [ - 0.02, 0.64 ], [ 0.27, 0.64 ] ], [ [ 0.135, 0.81 ], [ 0.2, 0.68 ], [ 0.36, 0.7 ] ] ],
		strikes: [ [ [ - 0.13, 0.81 ], [ - 0.29, 0.88 ], [ - 0.22, 1.04 ] ], [ [ 0.135, 0.81 ], [ 0.26, 0.74 ], [ 0.42, 0.72 ] ] ],
		folded: [ [ [ - 0.135, 0.81 ], [ - 0.15, 0.67 ], [ 0.02, 0.69 ] ], [ [ 0.135, 0.81 ], [ 0.15, 0.66 ], [ - 0.01, 0.73 ] ] ],
	}, [ far, near ] = hands[ arms ], hand = near[ 2 ], arm = ( p: Point[], high: number ) => line( p, [ 0.036, 0.028, 0.021 ], 'body', high );
	const long = dress === 'robe';
	if ( arms === 'raised' || arms === 'gives' || arms === 'strikes' ) body.push( ...moved( [ arm( far, 0.5 ) ], 0, - low ) );
	if ( seated ) {

		// (a block for a seat, with a low back)
		body.push( block( - 0.2, 0.05, 0, 0.36, 'warm', 0.45 ), block( - 0.225, - 0.17, 0, 0.46, 'warm', 0.55 ), line( [ [ - 0.04, 0.41 ], [ 0.2, 0.42 ] ], [ 0.075, 0.052 ], long ? 'light' : 'body', 0.8 ), line( [ [ 0.2, 0.41 ], [ 0.2, 0.22 ], [ 0.18, 0.05 ] ], [ 0.05, 0.042, 0.026 ], long ? 'light' : 'body', 0.8 ), line( [ [ 0.16, 0.02 ], [ 0.31, 0.016 ] ], [ 0.022, 0.016 ], 'body', 0.7 ) );

	} else if ( long ) body.push( ...[ - 0.04, 0.07 ].map( ( x ) => line( [ [ x, 0.022 ], [ x + 0.13, 0.016 ] ], [ 0.022, 0.016 ], 'body', 0.6 ) ), shape( [ [ - 0.075, 0.6 ], [ 0.07, 0.6 ], [ 0.1, 0.36 ], [ 0.125, 0.055 ], [ 0.125, 0.055 ], [ - 0.105, 0.055 ], [ - 0.105, 0.055 ], [ - 0.095, 0.36 ] ], 'light', 0.75, 0.045 ), ...[ 0.09, 0.2, 0.31, 0.42 ].map( ( y ): Stroke => ( { ...line( [ [ - 0.1 + 0.06 * y, y ], [ 0.12 - 0.09 * y, y - 0.012 ] ], 0.007, 'warm', 0.25 ), cut: true } ) ) );
	else {

		body.push( line( [ [ - 0.025, 0.5 ], [ - 0.075, 0.27 ], [ - 0.13, 0.05 ] ], [ 0.062, 0.045, 0.026 ], 'body', 0.62 ), line( [ [ - 0.15, 0.022 ], [ - 0.02, 0.016 ] ], [ 0.022, 0.016 ], 'body', 0.6 ), line( [ [ 0.025, 0.5 ], [ 0.1, 0.27 ], [ 0.14, 0.05 ] ], [ 0.064, 0.047, 0.027 ], 'body', 0.75 ), line( [ [ 0.12, 0.022 ], [ 0.26, 0.016 ] ], [ 0.022, 0.016 ], 'body', 0.7 ) );
		if ( dress === 'skirt' ) body.push( cornered( [ [ - 0.075, 0.57 ], [ 0.075, 0.575 ], [ 0.165, 0.33 ], [ 0.03, 0.315 ], [ - 0.1, 0.32 ] ], 'light', 0.85, 0.03 ) );
		else body.push( shape( [ [ - 0.08, 0.57 ], [ 0.08, 0.57 ], [ 0.08, 0.49 ], [ - 0.08, 0.48 ] ], 'light', 0.85 ), cornered( [ [ 0.045, 0.52 ], [ 0.095, 0.52 ], [ 0.115, 0.27 ], [ 0.05, 0.27 ] ], 'warm', 1 ), ...[ [ 0.1, 0.27 ], [ - 0.075, 0.27 ] ].map( ( [ x, y ] ) => line( [ [ x - 0.045, y ], [ x + 0.05, y ] ], 0.014, 'cool', 0.95 ) ) );

	}
	const over: Stroke[] = [
		shape( [ [ - 0.06, 0.55 ], [ 0.06, 0.55 ], [ 0.085, 0.67 ], [ 0.15, 0.785 ], [ 0.135, 0.83 ], [ 0.04, 0.855 ], [ - 0.04, 0.855 ], [ - 0.135, 0.83 ], [ - 0.15, 0.785 ], [ - 0.085, 0.67 ] ], long ? 'light' : 'body', 0.85, 0.05 ), line( [ [ - 0.075, 0.575 ], [ 0.075, 0.575 ] ], 0.015, 'cool', 1 ),
		line( [ [ 0, 0.84 ], [ 0.006, 0.89 ] ], 0.036, 'body', 0.75 ), line( arc( 0, 0.86, 0.08, Math.PI * 1.15, Math.PI * 1.85 ), 0.018, 'cool', 1 ),
		shape( [ [ - 0.055, 0.9 ], [ - 0.06, 0.96 ], [ - 0.02, 1 ], [ 0.04, 0.985 ], [ 0.057, 0.95 ], [ 0.08, 0.922 ], [ 0.06, 0.906 ], [ 0.057, 0.884 ], [ 0.03, 0.868 ], [ - 0.02, 0.876 ] ], 'body', 0.8, 0.03 ),
	];
	if ( head === 'hair' || head === 'disc' ) over.push( shape( [ [ - 0.01, 1.015 ], [ - 0.075, 0.985 ], [ - 0.1, 0.91 ], [ - 0.095, 0.8 ], [ - 0.095, 0.8 ], [ - 0.025, 0.805 ], [ - 0.025, 0.805 ], [ - 0.02, 0.9 ], [ 0, 0.95 ], [ 0.045, 0.975 ], [ 0.035, 1.01 ] ], 'dark', 1, 0.03 ), line( [ [ - 0.08, 0.955 ], [ 0.05, 0.965 ] ], 0.009, 'warm', 1 ) );
	if ( head === 'disc' ) over.push( ...[ 1, - 1 ].map( ( e ) => line( [ [ 0.02 * e - 0.02, 1.02 ], [ 0.09 * e - 0.02, 1.08 ], [ 0.085 * e - 0.02, 1.2 ] ], [ 0.013, 0.015, 0.006 ], 'light', 0.8 ) ), shape( arc( - 0.02, 1.115, 0.062, 0, 5.8, 11 ), 'warm', 1 ) );
	if ( head === 'tall' ) over.push( shape( [ [ - 0.075, 0.905 ], [ - 0.085, 0.99 ], [ - 0.075, 1.12 ], [ - 0.045, 1.2 ], [ - 0.02, 1.24 ], [ 0.012, 1.2 ], [ 0.03, 1.1 ], [ 0.052, 0.975 ], [ 0.052, 0.975 ], [ 0, 0.95 ], [ - 0.02, 0.9 ] ], 'light', 1, 0.045 ), line( [ [ 0.05, 0.975 ], [ 0.085, 1.0 ], [ 0.075, 1.045 ] ], [ 0.012, 0.012, 0.009 ], 'warm', 1 ), line( [ [ 0.035, 0.872 ], [ 0.045, 0.79 ] ], [ 0.014, 0.01 ], 'dark', 1 ) );
	if ( head === 'plumes' ) over.push( ...Array.from( { length: 9 }, ( _, k ): Stroke => { const a = 0.75 + k * 0.28, r = 0.36 - 0.05 * Math.abs( k - 3 ) / 3; return line( [ [ - 0.03 + 0.07 * Math.cos( a ), 0.96 + 0.06 * Math.sin( a ) ], [ - 0.03 + 0.6 * r * Math.cos( a ), 0.96 + 0.6 * r * Math.sin( a ) ], [ - 0.03 + r * Math.cos( a - 0.12 ), 0.96 + r * Math.sin( a - 0.12 ) ] ], [ 0.018, 0.028, 0.016 ], 'cool', k % 2 ? 0.7 : 0.9 ); } ), shape( [ [ - 0.075, 0.94 ], [ - 0.07, 1.03 ], [ 0.05, 1.04 ], [ 0.07, 0.965 ], [ 0, 0.955 ] ], 'warm', 1 ), shape( arc( - 0.03, 0.915, 0.022, 0, 5.8, 9 ), 'cool', 1 ) );
	if ( head === 'beard' ) over.push( shape( [ [ - 0.07, 0.95 ], [ - 0.06, 1.03 ], [ 0, 1.055 ], [ 0.05, 1.03 ], [ 0.057, 0.965 ] ], 'warm', 1 ), shape( [ [ - 0.06, 0.955 ], [ - 0.115, 0.9 ], [ - 0.11, 0.83 ], [ - 0.05, 0.84 ], [ - 0.03, 0.93 ] ], 'dark', 1 ), shape( [ [ - 0.01, 0.905 ], [ 0.05, 0.895 ], [ 0.07, 0.86 ], [ 0.065, 0.77 ], [ 0.065, 0.77 ], [ 0.015, 0.77 ], [ 0.015, 0.77 ] ], 'dark', 1 ), ...[ 0.8, 0.83, 0.86 ].map( ( y ): Stroke => ( { ...line( [ [ 0.012, y ], [ 0.068, y ] ], 0.004, 'dark', 0.25 ), cut: true } ) ) );
	over.push( { ...line( [ [ 0.02, 0.938 ], [ 0.045, 0.94 ] ], 0.006, 'dark', 0.2 ), cut: true } );
	if ( arms === 'down' || arms === 'folded' ) over.push( arm( far, 0.95 ) );
	const staff = ( x: number, y0: number, y1: number ) => line( [ [ x, y0 ], [ x, y1 ] ], 0.011, 'warm', 0.8 );
	if ( holds === 'staff' ) over.push( staff( hand[ 0 ], 0.01 + low, hand[ 1 ] + 0.28 ), line( [ [ hand[ 0 ], hand[ 1 ] + 0.28 ], [ hand[ 0 ] + 0.06, hand[ 1 ] + 0.31 ], [ hand[ 0 ] + 0.075, hand[ 1 ] + 0.27 ] ], [ 0.014, 0.018, 0.01 ], 'warm', 0.8 ) );
	if ( holds === 'mace' ) over.push( line( [ [ far[ 2 ][ 0 ] - 0.1, far[ 2 ][ 1 ] + 0.2 ], [ far[ 2 ][ 0 ] + 0.05, far[ 2 ][ 1 ] - 0.1 ] ], 0.011, 'warm', 0.8 ), shape( arc( far[ 2 ][ 0 ] - 0.105, far[ 2 ][ 1 ] + 0.21, 0.04, 0, 5.8, 9 ), 'light', 1 ) );
	if ( holds === 'bowl' ) over.push( shape( [ [ hand[ 0 ] - 0.035, hand[ 1 ] + 0.075 ], [ hand[ 0 ] - 0.035, hand[ 1 ] + 0.075 ], [ hand[ 0 ] - 0.02, hand[ 1 ] + 0.03 ], [ hand[ 0 ] + 0.02, hand[ 1 ] + 0.022 ], [ hand[ 0 ] + 0.06, hand[ 1 ] + 0.03 ], [ hand[ 0 ] + 0.075, hand[ 1 ] + 0.075 ], [ hand[ 0 ] + 0.075, hand[ 1 ] + 0.075 ] ], 'warm', 1 ), ...[ 0, 0.02, 0.04 ].map( ( x ) => shape( arc( hand[ 0 ] + x, hand[ 1 ] + 0.09, 0.018, 0, 5.8, 7 ), 'light', 0.8 ) ) );
	if ( holds === 'flower' || holds === 'sheaf' ) over.push( ...( holds === 'sheaf' ? [ - 0.05, 0, 0.05 ] : [ 0 ] ).flatMap( ( x ) => [ line( [ [ hand[ 0 ], hand[ 1 ] - 0.13 ], [ hand[ 0 ], hand[ 1 ] ], [ hand[ 0 ] + x, hand[ 1 ] + 0.17 ] ], 0.008, 'cool', 0.7 ), ...laid( flower().of, { at: [ hand[ 0 ] + x, hand[ 1 ] + 0.15 ], size: 0.13, turn: - 2 * x } ).map( ( q ) => ( { ...q, high: q.high / 0.13 } ) ) ] ) );
	over.push( arm( near, 1 ) );
	return { wide: arms === 'strikes' ? 0.8 : arms === 'raised' || arms === 'gives' || holds ? 0.66 : 0.46, high: ( head === 'plumes' ? 1.32 : head === 'tall' ? 1.25 : head === 'disc' ? 1.21 : 1.05 ) - low, of: [ ...body, ...moved( over, seated ? - 0.06 : 0, - low ) ] };

}

// ---- beasts
/** A leg: from where it leaves the body to where it stands. */
const leg = ( points: readonly Point[], [ thigh, knee, foot ]: readonly [ number, number, number ], tone: Tone, high: number, paw = 0.1 ): Stroke[] => { const [ x, y ] = points[ points.length - 1 ]; return [ line( points, points.map( ( _, k ) => k === 0 ? thigh : k === 1 ? knee : foot ), tone, high ), line( [ [ x - 0.02, y - 0.025 ], [ x + paw, y - 0.03 ] ], [ 0.034, 0.024 ], tone, high ) ]; };
const far = 0.45, near = 0.75;
/** A bull that walks, its back hung with curls, one horn before the other. */
export const bull = (): Figure => ( { wide: 1.5, high: 1.04, of: [
	...leg( [ [ - 0.44, 0.55 ], [ - 0.52, 0.32 ], [ - 0.6, 0.17 ], [ - 0.56, 0.05 ] ], [ 0.12, 0.06, 0.036 ], 'body', far, 0.06 ), ...leg( [ [ 0.3, 0.5 ], [ 0.42, 0.32 ], [ 0.42, 0.17 ], [ 0.4, 0.05 ] ], [ 0.09, 0.055, 0.036 ], 'body', far, 0.06 ),
	line( [ [ - 0.57, 0.74 ], [ - 0.66, 0.72 ], [ - 0.69, 0.55 ], [ - 0.67, 0.3 ] ], [ 0.02, 0.018, 0.015, 0.014 ], 'body', 0.6 ), shape( [ [ - 0.7, 0.33 ], [ - 0.64, 0.33 ], [ - 0.63, 0.2 ], [ - 0.67, 0.14 ], [ - 0.71, 0.2 ] ], 'cool', 0.7 ),
	shape( [ [ - 0.58, 0.75 ], [ - 0.42, 0.79 ], [ - 0.1, 0.77 ], [ 0.12, 0.82 ], [ 0.3, 0.9 ], [ 0.45, 0.86 ], [ 0.5, 0.7 ], [ 0.42, 0.5 ], [ 0.3, 0.42 ], [ 0, 0.44 ], [ - 0.3, 0.46 ], [ - 0.5, 0.46 ], [ - 0.6, 0.58 ] ], 'body', 0.95, 0.13 ),
	...leg( [ [ - 0.44, 0.56 ], [ - 0.38, 0.33 ], [ - 0.45, 0.17 ], [ - 0.4, 0.05 ] ], [ 0.125, 0.062, 0.037 ], 'body', near, 0.06 ), ...leg( [ [ 0.34, 0.52 ], [ 0.3, 0.32 ], [ 0.24, 0.17 ], [ 0.26, 0.05 ] ], [ 0.1, 0.055, 0.037 ], 'body', near, 0.06 ),
	// (the curls along the back, on the breast and under the chin)
	...[ [ - 0.3, 0.76 ], [ - 0.15, 0.755 ], [ 0, 0.765 ], [ 0.13, 0.8 ] ].map( ( [ x, y ] ) => shape( arc( x, y, 0.04, 0, 5.6, 9 ), 'cool', 1 ) ), ...[ 0.8, 0.7, 0.6, 0.51 ].map( ( y ) => shape( arc( 0.47 - 0.3 * ( 0.8 - y ) ** 2, y, 0.04, 0, 5.6, 9 ), 'cool', 1 ) ), line( [ [ - 0.28, 0.46 ], [ 0.05, 0.43 ], [ 0.28, 0.43 ] ], 0.02, 'cool', 0.9 ),
	shape( [ [ 0.4, 0.88 ], [ 0.5, 0.94 ], [ 0.6, 0.9 ], [ 0.68, 0.79 ], [ 0.72, 0.7 ], [ 0.68, 0.65 ], [ 0.6, 0.67 ], [ 0.5, 0.7 ], [ 0.42, 0.76 ] ], 'body', 1, 0.06 ), line( [ [ 0.52, 0.91 ], [ 0.62, 0.96 ], [ 0.67, 1.03 ] ], [ 0.028, 0.022, 0.006 ], 'light', 1 ), shape( [ [ 0.45, 0.89 ], [ 0.37, 0.92 ], [ 0.33, 0.88 ], [ 0.41, 0.84 ] ], 'body', 1 ),
	{ ...line( [ [ 0.565, 0.83 ], [ 0.6, 0.825 ] ], 0.012, 'dark', 0.2 ), cut: true }, line( [ [ 0.62, 0.68 ], [ 0.6, 0.6 ] ], [ 0.03, 0.012 ], 'cool', 0.9 ),
] } );
/** A lion that walks, its mouth open; `mane`: a warmer or a darker one. */
export const lion = ( { mane = 'warm' }: { mane?: Tone } = {} ): Figure => ( { wide: 1.75, high: 1, of: [
	...leg( [ [ - 0.46, 0.58 ], [ - 0.56, 0.36 ], [ - 0.68, 0.2 ], [ - 0.66, 0.06 ] ], [ 0.12, 0.075, 0.045 ], 'body', far ), ...leg( [ [ 0.36, 0.55 ], [ 0.28, 0.35 ], [ 0.2, 0.2 ], [ 0.17, 0.06 ] ], [ 0.09, 0.062, 0.045 ], 'body', far ),
	line( [ [ - 0.52, 0.74 ], [ - 0.72, 0.7 ], [ - 0.82, 0.52 ], [ - 0.84, 0.34 ] ], [ 0.026, 0.022, 0.019, 0.017 ], 'body', 0.6 ), shape( [ [ - 0.87, 0.38 ], [ - 0.8, 0.37 ], [ - 0.79, 0.27 ], [ - 0.83, 0.2 ], [ - 0.88, 0.27 ] ], mane, 0.7 ),
	shape( [ [ - 0.52, 0.66 ], [ - 0.54, 0.77 ], [ - 0.4, 0.82 ], [ 0, 0.79 ], [ 0.3, 0.84 ], [ 0.48, 0.8 ], [ 0.5, 0.62 ], [ 0.36, 0.49 ], [ 0, 0.53 ], [ - 0.3, 0.52 ], [ - 0.46, 0.5 ] ], 'body', 0.95, 0.11 ),
	...leg( [ [ - 0.42, 0.62 ], [ - 0.36, 0.38 ], [ - 0.46, 0.2 ], [ - 0.42, 0.06 ] ], [ 0.13, 0.08, 0.046 ], 'body', near ), ...leg( [ [ 0.4, 0.58 ], [ 0.45, 0.35 ], [ 0.52, 0.2 ], [ 0.55, 0.06 ] ], [ 0.095, 0.062, 0.046 ], 'body', near ),
	shape( [ [ 0.24, 0.84 ], [ 0.34, 0.95 ], [ 0.5, 1 ], [ 0.63, 0.95 ], [ 0.66, 0.8 ], [ 0.6, 0.64 ], [ 0.5, 0.52 ], [ 0.4, 0.5 ], [ 0.3, 0.6 ] ], mane, 0.9, 0.1 ), ...[ 0, 1, 2, 3, 4, 5 ].map( ( k ): Stroke => ( { ...line( [ [ 0.6 - 0.06 * k, 0.94 - 0.012 * k * k ], [ 0.47 - 0.045 * k, 0.8 - 0.03 * k ], [ 0.44 - 0.03 * k, 0.66 - 0.02 * k ] ], 0.007, 'dark', 0.2 ), cut: true } ) ),
	shape( [ [ 0.54, 0.92 ], [ 0.68, 0.95 ], [ 0.78, 0.88 ], [ 0.88, 0.84 ], [ 0.89, 0.785 ], [ 0.78, 0.765 ], [ 0.86, 0.74 ], [ 0.84, 0.69 ], [ 0.72, 0.67 ], [ 0.6, 0.72 ], [ 0.54, 0.8 ] ], 'body', 1, 0.05 ), shape( arc( 0.58, 0.945, 0.035, 0, 5.6, 9 ), 'body', 1 ), { ...line( [ [ 0.7, 0.865 ], [ 0.735, 0.86 ] ], 0.012, 'dark', 0.2 ), cut: true }, line( [ [ 0.755, 0.757 ], [ 0.875, 0.762 ] ], 0.013, 'light', 0.55 ),
] } );
/** A beast of several: a scaled body and a snake's long neck, a lion's feet before and an eagle's behind, a horn and a sting. */
export const dragon = (): Figure => ( { wide: 1.45, high: 1.22, of: [
	...leg( [ [ - 0.38, 0.56 ], [ - 0.46, 0.36 ], [ - 0.56, 0.2 ], [ - 0.53, 0.05 ] ], [ 0.08, 0.05, 0.026 ], 'body', far ), ...leg( [ [ 0.24, 0.52 ], [ 0.2, 0.34 ], [ 0.12, 0.2 ], [ 0.1, 0.06 ] ], [ 0.07, 0.048, 0.034 ], 'body', far ),
	line( [ [ - 0.42, 0.66 ], [ - 0.58, 0.68 ], [ - 0.68, 0.82 ], [ - 0.66, 1 ], [ - 0.56, 1.06 ] ], [ 0.06, 0.045, 0.034, 0.024, 0.008 ], 'body', 0.7 ),
	shape( [ [ - 0.46, 0.66 ], [ - 0.4, 0.73 ], [ - 0.1, 0.68 ], [ 0.14, 0.73 ], [ 0.34, 0.76 ], [ 0.4, 0.62 ], [ 0.28, 0.48 ], [ 0, 0.52 ], [ - 0.24, 0.51 ], [ - 0.42, 0.52 ] ], 'body', 0.95, 0.09 ),
	line( [ [ 0.28, 0.66 ], [ 0.4, 0.82 ], [ 0.44, 0.98 ], [ 0.5, 1.09 ] ], [ 0.095, 0.066, 0.05, 0.044 ], 'body', 0.9 ), ...[ 0.7, 0.8, 0.9, 1 ].map( ( y, k ) => shape( arc( 0.27 + 0.055 * k, y + 0.03, 0.03, 0, 5.6, 8 ), 'cool', 0.9 ) ),
	shape( [ [ 0.44, 1.12 ], [ 0.52, 1.16 ], [ 0.62, 1.12 ], [ 0.71, 1.08 ], [ 0.7, 1.03 ], [ 0.58, 1.03 ], [ 0.47, 1.04 ] ], 'body', 1, 0.04 ), line( [ [ 0.52, 1.14 ], [ 0.54, 1.21 ] ], [ 0.016, 0.006 ], 'light', 1 ), line( [ [ 0.69, 1.045 ], [ 0.77, 1.05 ], [ 0.79, 1.02 ] ], [ 0.008, 0.008, 0.005 ], 'warm', 0.6 ), { ...line( [ [ 0.57, 1.1 ], [ 0.6, 1.095 ] ], 0.01, 'dark', 0.2 ), cut: true },
	...leg( [ [ - 0.36, 0.6 ], [ - 0.27, 0.38 ], [ - 0.35, 0.2 ], [ - 0.31, 0.05 ] ], [ 0.095, 0.055, 0.027 ], 'warm', near ), ...leg( [ [ 0.28, 0.58 ], [ 0.33, 0.36 ], [ 0.38, 0.2 ], [ 0.4, 0.06 ] ], [ 0.075, 0.05, 0.035 ], 'body', near ),
	// (its scales)
	...Array.from( { length: 14 }, ( _, k ): Stroke => ( { ...line( arc( - 0.32 + 0.09 * ( k % 7 ) + ( k > 6 ? 0.045 : 0 ), k > 6 ? 0.58 : 0.65, 0.032, 0.4, 2.7 ), 0.005, 'cool', 0.18 ), cut: true } ) ),
] } );
/** A cat of the forest that walks, spotted, its tail in a curl. */
export const jaguar = (): Figure => { const { of } = lion( { mane: 'body' } ); return { wide: 1.75, high: 0.98, of: [ ...of, ...Array.from( { length: 12 }, ( _, k ) => shape( arc( - 0.42 + 0.115 * ( k % 7 ) + ( k > 6 ? 0.05 : 0 ), k > 6 ? 0.61 : 0.71, 0.026, 0, 5.4, 7 ), 'dark', 0.96 ) ) ] }; };
/** A bird that stands: a hooked beak and a folded wing; `long`: long legs and a long beak bent down instead. */
export const bird = ( { long = false }: { long?: boolean } = {} ): Figure => { const up = long ? 0.18 : 0; return { wide: 0.8, high: 1, of: [
	...[ 0.02, 0.13 ].map( ( x ) => line( [ [ x, 0.32 + up ], [ x + 0.02, 0.05 ], [ x + 0.13, 0.025 ] ], [ 0.03, 0.02, 0.016 ], 'warm', 0.7 ) ), shape( [ [ - 0.4, 0.14 + up ], [ - 0.4, 0.14 + up ], [ - 0.3, 0.1 + up ], [ 0, 0.36 + up ], [ - 0.06, 0.5 + up ] ], 'cool', 0.6 ),
	shape( [ [ - 0.16, 0.42 + up ], [ - 0.05, 0.62 ], [ 0.06, 0.8 ], [ 0.12, 0.92 ], [ 0.22, 0.88 ], [ 0.26, 0.74 ], [ 0.26, 0.5 + up / 2 ], [ 0.16, 0.32 + up ], [ - 0.02, 0.3 + up ] ], 'light', 0.9, 0.08 ),
	shape( [ [ 0.06, 0.84 ], [ 0.1, 0.96 ], [ 0.2, 1 ], [ 0.28, 0.95 ], [ 0.3, 0.86 ], [ 0.2, 0.8 ] ], long ? 'dark' : 'body', 1, 0.05 ), line( long ? [ [ 0.27, 0.91 ], [ 0.4, 0.86 ], [ 0.46, 0.72 ] ] : [ [ 0.27, 0.91 ], [ 0.35, 0.9 ], [ 0.36, 0.84 ] ], [ 0.034, 0.024, 0.006 ], 'dark', 0.95 ), { ...line( [ [ 0.2, 0.92 ], [ 0.225, 0.92 ] ], 0.013, 'dark', 0.2 ), cut: true },
	shape( [ [ 0.16, 0.7 ], [ 0.2, 0.56 ], [ 0.12, 0.42 + up ], [ - 0.12, 0.28 + up ], [ - 0.34, 0.16 + up ], [ - 0.34, 0.16 + up ], [ - 0.14, 0.44 + up ], [ 0.02, 0.62 ] ], 'cool', 1, 0.04 ), ...[ 0, 1, 2 ].map( ( k ): Stroke => ( { ...line( [ [ 0.12 - 0.04 * k, 0.56 - 0.05 * k + up / 3 ], [ - 0.22 + 0.06 * k, 0.25 + 0.0 * k + up ] ], 0.006, 'dark', 0.2 ), cut: true } ) ),
] }; };
/** A snake that rears, its neck broad, a disc on its head. */
export const cobra = (): Figure => ( { wide: 0.62, high: 1, of: [
	line( [ [ - 0.3, 0.05 ], [ - 0.12, 0.06 ], [ - 0.02, 0.16 ], [ - 0.14, 0.22 ], [ - 0.2, 0.13 ], [ 0.05, 0.05 ], [ 0.22, 0.06 ] ], [ 0.014, 0.034, 0.045, 0.045, 0.045, 0.05, 0.05 ], 'body', 0.7 ), shape( [ [ 0.2, 0.03 ], [ 0.27, 0.1 ], [ 0.2, 0.28 ], [ 0.24, 0.46 ], [ 0.23, 0.62 ], [ 0.13, 0.72 ], [ 0.02, 0.62 ], [ 0, 0.44 ], [ 0.05, 0.24 ], [ 0.1, 0.05 ] ], 'body', 0.9, 0.07 ), ...[ 0.3, 0.38, 0.46, 0.54 ].map( ( y ) => line( [ [ 0.05, y ], [ 0.19, y ] ], 0.014, 'cool', 1 ) ),
	shape( [ [ 0.05, 0.68 ], [ 0.08, 0.77 ], [ 0.2, 0.77 ], [ 0.27, 0.71 ], [ 0.2, 0.66 ] ], 'body', 1, 0.04 ), shape( arc( 0.13, 0.88, 0.1, 0, 5.8, 11 ), 'warm', 1, 0.05 ),
] } );
/** A snake in one long wave, feathers along its back; `long`: over how many times its height. */
export function serpent( long = 4 ): Figure {

	const path = pathOf( Array.from( { length: 13 }, ( _, k ): Point => [ ( k / 12 - 0.5 ) * 0.86 * long, 0.42 + 0.24 * Math.sin( k / 12 * Math.PI * long * 0.75 ) ] ) ), n = Math.round( 5 * long ), out: Stroke[] = [];
	for ( let k = 0; k < n; k ++ ) { const { p, way } = path.at( ( k + 0.5 ) / n ), a = way + 2.3; out.push( line( [ p, [ p[ 0 ] + 0.17 * Math.cos( a ), p[ 1 ] + 0.17 * Math.sin( a ) ], [ p[ 0 ] + 0.26 * Math.cos( a + 0.3 ), p[ 1 ] + 0.26 * Math.sin( a + 0.3 ) ] ], [ 0.03, 0.034, 0.012 ], 'cool', k % 2 ? 0.55 : 0.7 ) ); }
	out.push( line( Array.from( { length: 41 }, ( _, k ) => path.at( k / 40 ).p ), Array.from( { length: 41 }, ( _, k ) => 0.03 + 0.06 * Math.min( 1, k / 8 ) ), 'body', 0.95 ) );
	const { p } = path.at( 1 ), head: Stroke[] = [ shape( [ [ - 0.1, - 0.1 ], [ - 0.08, 0.13 ], [ 0.1, 0.18 ], [ 0.3, 0.12 ], [ 0.36, 0.2 ], [ 0.36, 0.05 ], [ 0.14, - 0.01 ], [ 0.3, - 0.07 ], [ 0.28, - 0.13 ], [ 0.06, - 0.15 ] ], 'body', 1, 0.05 ), shape( arc( 0.06, 0.08, 0.035, 0, 5.6, 8 ), 'light', 1 ), ...[ 0.5, 0.9, 1.3, 1.7 ].map( ( a ) => line( [ [ - 0.05, 0.08 ], [ - 0.05 - 0.26 * Math.sin( a ), 0.08 + 0.26 * Math.cos( a ) ] ], [ 0.03, 0.04 ], 'cool', 0.8 ) ) ];
	return { wide: long, high: 1, of: [ ...out, ...moved( head, p[ 0 ], p[ 1 ] ) ] };

}

// ---- plants
/** A flower that opens like a fan, seen from the side, on nothing: 1 high from its cup to its rim. */
export function flower( petals = 7, spread = 1.05 ): Figure { return { wide: 1.3, high: 1, of: [ ...Array.from( { length: petals }, ( _, k ) => laid( [ shape( petal( 0.12, 0.98 - 0.12 * Math.abs( k / ( petals - 1 ) - 0.5 ), 0.16, 0.8 ), k % 2 ? 'cool' : 'light', k % 2 ? 0.75 : 0.95, 0.06 ) ], { turn: ( 0.5 - k / ( petals - 1 ) ) * 2 * spread } ) ).flat(), shape( [ [ - 0.16, 0.18 ], [ - 0.08, 0.02 ], [ 0.08, 0.02 ], [ 0.16, 0.18 ], [ 0, 0.28 ] ], 'warm', 1 ) ] }; }
/** Stems that rise from one foot, a flower on the middle one and buds at its sides. */
export const plant = (): Figure => ( { wide: 0.7, high: 1, of: [ ...[ - 0.2, 0, 0.2 ].map( ( x ) => line( [ [ 0.2 * x, 0 ], [ 0.7 * x, 0.35 ], [ x, 0.7 - Math.abs( x ) ] ], [ 0.022, 0.018, 0.014 ], 'cool', 0.6 ) ), ...laid( flower().of, { at: [ 0, 0.66 ], size: 0.34 } ).map( ( q ) => ( { ...q, high: q.high / 0.34 } ) ), ...[ - 0.2, 0.2 ].map( ( x ) => shape( petal( 0.48, 0.76, 0.06, 0.9 ).map( ( [ u, v ] ): Point => [ u + x, v ] ), 'light', 0.85 ) ) ] } );
/** A tall reed with its plume. */
export const reed = (): Figure => ( { wide: 0.2, high: 1, of: [ line( [ [ 0, 0 ], [ 0, 0.6 ] ], 0.018, 'cool', 0.7 ), shape( [ [ 0, 0.5 ], [ - 0.07, 0.62 ], [ - 0.075, 0.82 ], [ - 0.01, 1 ], [ 0.05, 0.84 ], [ 0.05, 0.64 ] ], 'cool', 0.95, 0.04 ) ] } );
/** A fan of leaves over two curls. */
export const palmette = (): Figure => ( { wide: 0.95, high: 1, of: [ ...Array.from( { length: 7 }, ( _, k ) => laid( [ shape( petal( 0.1, 0.74 - 0.05 * Math.abs( k - 3 ), 0.085, 0.3 ), k % 2 ? 'cool' : 'light', 0.85, 0.05 ) ], { at: [ 0, 0.24 ], turn: ( 3 - k ) * 0.42 } ) ).flat(), ...[ 1, - 1 ].map( ( e ) => line( arc( 0.2 * e, 0.14, 0.12, e > 0 ? Math.PI : 0, e > 0 ? - 1.6 : Math.PI + 1.6 ), 0.028, 'warm', 0.95 ) ), shape( arc( 0, 0.26, 0.1, 0, 5.8, 10 ), 'warm', 1 ) ] } );
/** A flower seen from above: petals round a heart. */
export const rosette = ( petals = 12 ): Figure => ( { wide: 1, high: 1, of: laid( [ ...Array.from( { length: petals }, ( _, k ) => laid( [ shape( petal( 0.13, 0.48, 1.45 / petals, 0.15 ), 'light', 0.85, 0.05 ) ], { turn: k / petals * 2 * Math.PI } ) ).flat(), shape( arc( 0, 0, 0.14, 0, 5.8, 11 ), 'warm', 1, 0.05 ) ], { at: [ 0, 0.5 ] } ) } );

// ---- the sky, borders
export const star = ( points = 5, thin = 0.4 ): Figure => ( { wide: 1, high: 1, of: [ cornered( Array.from( { length: 2 * points }, ( _, k ): Point => { const a = Math.PI / 2 + k * Math.PI / points, r = k % 2 ? 0.5 * thin : 0.5; return [ r * Math.cos( a ), 0.5 + r * Math.sin( a ) ]; } ), 'warm', 0.9 ), shape( arc( 0, 0.5, 0.07, 0, 5.6, 8 ), 'light', 1 ) ] } );
/** A disc and its rays, each ending broad. */
export const sun = ( rays = 14 ): Figure => ( { wide: 1, high: 1, of: [ ...Array.from( { length: rays }, ( _, k ): Stroke => { const a = k / rays * 2 * Math.PI; return line( [ [ 0.24 * Math.cos( a ), 0.5 + 0.24 * Math.sin( a ) ], [ 0.48 * Math.cos( a ), 0.5 + 0.48 * Math.sin( a ) ] ], [ 0.014, 0.034 ], 'warm', 0.6 ); } ), shape( arc( 0, 0.5, 0.22, 0, 5.8, 14 ), 'warm', 1, 0.09 ) ] } );
/** A disc between two spread wings, a snake at either side of it. `long`: from tip to tip. */
export function wings( long = 5 ): Figure {

	const half = long / 2, side: Stroke[] = [];
	for ( let k = 0; k < 14; k ++ ) { const x = 0.34 + ( half - 0.4 ) * k / 14; side.push( line( [ [ x, 0.7 ], [ x + 0.12 + 0.02 * k, 0.42 - 0.012 * k ], [ x + 0.16 + 0.03 * k, 0.22 + 0.014 * k ] ], [ 0.07, 0.085, 0.05 ], k % 2 ? 'cool' : 'light', k % 2 ? 0.55 : 0.7 ) ); }
	side.push( shape( [ [ 0.2, 0.82 ], [ half * 0.6, 0.76 ], [ half - 0.05, 0.62 ], [ half * 0.6, 0.6 ], [ 0.2, 0.6 ] ], 'cool', 0.85, 0.08 ), line( [ [ 0.24, 0.3 ], [ 0.38, 0.16 ], [ 0.42, 0.34 ], [ 0.46, 0.46 ] ], [ 0.02, 0.04, 0.055, 0.03 ], 'warm', 1 ) );
	return { wide: long, high: 1, of: [ ...side, ...laid( side, { flip: true } ), shape( arc( 0, 0.54, 0.29, 0, 5.8, 16 ), 'warm', 1, 0.12 ) ] };

}
/** One square of a border of squares, so broad to its height. */
export const square = ( tone: Tone, wide = 1 ): Figure => ( { wide, high: 1, of: [ block( - 0.47 * wide, 0.47 * wide, 0.03, 0.97, tone, 0.7, 0.05 ) ] } );
/** A plain band, as long as it is asked for. */
export const plainBand = ( tone: Tone, wide = 1 ): Figure => ( { wide, high: 1, of: [ block( - 0.5 * wide, 0.5 * wide, 0, 1, tone, 0.7, 0.05 ) ] } );
/** A stair that winds in: one turn of a stepped fret. */
export const fret = (): Figure => ( { wide: 1.35, high: 1, of: [ line( [ [ - 0.6, 0.1 ], [ - 0.6, 0.1 ], [ 0.34, 0.1 ], [ 0.34, 0.1 ], [ 0.34, 0.86 ], [ 0.34, 0.86 ], [ - 0.32, 0.86 ], [ - 0.32, 0.86 ], [ - 0.32, 0.36 ], [ - 0.32, 0.36 ], [ 0.08, 0.36 ], [ 0.08, 0.36 ], [ 0.08, 0.6 ] ], 0.075, 'light', 0.9, { straight: true, swell: 'flat', over: 0.03 } ), ...[ 0, 1, 2 ].map( ( k ) => block( 0.44 + 0.07 * k, 0.65, 0.06 + 0.2 * k, 0.26 + 0.2 * k, 'warm', 0.8 ) ) ] } );
/** A strip of a wave cut across: water, or a mountain's foot. */
export const zigzagBand = ( tone: Tone = 'cool', wide = 0.5 ): Figure => ( { wide, high: 1, of: [ line( [ [ - wide / 2, 0.2 ], [ 0, 0.8 ], [ wide / 2, 0.2 ] ], 0.1, tone, 0.8, { straight: true } ) ] } );

// ---- signs
const SIGNS: ReadonlyArray<() => Stroke[]> = [
	() => [ shape( arc( 0, 0.5, 0.34, 0, 5.8, 12 ), 'warm', 0.9, 0.08 ) ],
	() => [ block( - 0.44, 0.44, 0.38, 0.62, 'dark', 0.8 ) ],
	() => [ line( [ [ - 0.44, 0.4 ], [ - 0.3, 0.62 ], [ - 0.15, 0.4 ], [ 0, 0.62 ], [ 0.15, 0.4 ], [ 0.3, 0.62 ], [ 0.44, 0.4 ] ], 0.05, 'cool', 0.8, { straight: true } ) ],
	() => [ line( [ [ - 0.14, 0.06 ], [ - 0.14, 0.74 ], [ 0, 0.92 ], [ 0.18, 0.82 ], [ 0.16, 0.66 ] ], 0.055, 'warm', 0.85 ) ],
	() => [ shape( [ [ - 0.42, 0.3 ], [ - 0.42, 0.3 ], [ 0.42, 0.3 ], [ 0.42, 0.3 ], [ 0.3, 0.62 ], [ 0, 0.74 ], [ - 0.3, 0.62 ] ], 'dark', 0.85, 0.07 ) ],
	() => [ block( - 0.3, 0.3, 0.2, 0.8, 'cool', 0.6 ), { ...line( [ [ - 0.16, 0.5 ], [ 0.16, 0.5 ] ], 0.05, 'ground', 0.3 ), cut: true } ],
	() => [ line( [ [ 0, 0.05 ], [ 0, 0.55 ] ], 0.05, 'warm', 0.8 ), line( [ [ - 0.24, 0.92 ], [ 0, 0.55 ], [ 0.24, 0.92 ] ], 0.05, 'warm', 0.85, { straight: true } ) ],
	() => laid( reed().of, { size: 0.94, at: [ 0, 0.03 ] } ),
	() => laid( bird().of, { size: 0.9, at: [ 0, 0.04 ] } ),
	() => [ line( [ [ - 0.4, 0.36 ], [ - 0.1, 0.4 ], [ 0.1, 0.52 ], [ 0.3, 0.48 ], [ 0.4, 0.62 ] ], [ 0.02, 0.05, 0.05, 0.045, 0.06 ], 'dark', 0.85 ) ],
	() => [ shape( [ [ - 0.42, 0.5 ], [ - 0.42, 0.5 ], [ 0, 0.72 ], [ 0.42, 0.5 ], [ 0.42, 0.5 ], [ 0, 0.28 ] ], 'light', 0.6, 0.06 ), shape( arc( 0, 0.5, 0.1, 0, 5.6, 9 ), 'dark', 0.95 ) ],
	() => [ - 0.26, 0, 0.26 ].map( ( x ) => line( [ [ x, 0.22 ], [ x, 0.78 ] ], 0.045, 'dark', 0.8 ) ),
	() => [ line( arc( 0, 0.36, 0.26, 0.1, 3.04 ), 0.055, 'cool', 0.8 ), block( - 0.32, 0.32, 0.18, 0.28, 'cool', 0.8 ) ],
	() => laid( star( 4, 0.35 ).of, { size: 0.9, at: [ 0, 0.05 ] } ),
];
export const SIGN_COUNT = SIGNS.length;
/** A sign by its number; `boxed`: within a rounded block of its own beside two dots, as they were cut in the forest. */
export function sign( n: number, boxed = false ): Figure {

	const one = SIGNS[ ( n % SIGN_COUNT + SIGN_COUNT ) % SIGN_COUNT ]();
	if ( ! boxed ) return { wide: 1, high: 1, of: one };
	return { wide: 1.12, high: 1, of: [ shape( [ [ - 0.3, 0.04 ], [ 0.38, 0.04 ], [ 0.52, 0.16 ], [ 0.52, 0.84 ], [ 0.38, 0.96 ], [ - 0.3, 0.96 ], [ - 0.4, 0.84 ], [ - 0.4, 0.16 ] ], 'body', 0.6, 0.08 ), ...laid( one, { size: 0.7, at: [ 0.06, 0.15 ] } ).map( ( q ) => ( { ...q, high: q.cut ? q.high : 0.6 + 0.4 * q.high } ) ), ...[ 0.3, 0.7 ].slice( n % 2 ).map( ( y ) => shape( arc( - 0.48, y, 0.055, 0, 5.6, 8 ), 'body', 0.8 ) ) ] };

}
