// What has grown out of a stem and together with it: a great root, a great limb.
//
// The two share one skin (Fused.ts), and the stem's scales run on over what has grown out of it,
// draw out, thin and pass into its own bark; so does the stem's colour. The stem has to know where
// they all lie before it is written itself, and they are written after it.
import { fbm2, smoothstep } from '../../util/noise.ts';
import { mix } from './Axis.ts';
import type { Fused } from './Fused.ts';
import type { Tone } from './GrownMesh.ts';
import type { StemLook } from './Stem.ts';

/** How a part has grown together with the stem that bears it. */
export interface Joined {
	/** from where to where along it the stem's scales pass into its own bark, metres, and its rows a metre up to there */
	scaly: readonly [ number, number ];
	fine: number;
	/** the lightness that brings its own surface's colours to the stem's (1) */
	near?: number;
	/** how it has weathered out there: its lightness as a factor, and its warmth */
	far?: readonly [ number, number ];
}

/** The stem, while what it bears is laid. */
export interface Source {
	skin: Fused;
	/** its scales on a part that thick, metres: how far they stand out at an angle and a distance along it, metres, and how much older it is there */
	scales?: ( radius: number, seed: number ) => ( angle: number, s: number ) => [ number, number ];
	/** its age at a height, metres */
	age: ( height: number ) => number;
	/** what writes the parts that have grown out of it */
	later: Array<() => void>;
}

/** A part of its own: its radius and its look along it, how long it is, and its rows a metre where nothing of the stem is left on it. */
export interface Part {
	body: number;
	radius: ( u: number ) => number;
	shape?: StemLook[ 'shape' ];
	tone: StemLook[ 'tone' ];
	length: number;
	coarse: number;
	/** the height it leaves the stem at, and how far from the stem it begins (a root's fork), metres */
	height: number;
	past?: number;
	/** its thickest, metres, and a number of its own */
	thick: number;
	own: number;
}

/** What the part takes over from the stem: the skin, the scales and the colour, and the rows for them. */
export function joined( source: Source, { scaly: [ first, last ], fine, near = 1, far = [ 1, 0 ] }: Joined, { body, radius, shape, tone, length, coarse, height, past = 0, thick, own: o }: Part ): Partial<StemLook> {

	const scales = source.scales?.( thick, Math.floor( o * 10 ) ), draws = 0.3 * ( last - first ), age = source.age( height );
	/** how far the scales have passed into its own bark at a place, 0 to 1: sooner here than there */
	const passed = ( a: number, s: number ) => smoothstep( first, last, past + s + 1.4 * fbm2( Math.cos( a ) * 1.1 + s * 0.9 + o, Math.sin( a ) * 1.1 + 23, 3 ) );
	const on = ( a: number, s: number ) => scales!( a, past + s < first ? past + s : first + draws * Math.log( 1 + ( past + s - first ) / draws ) );
	const part = Math.max( 0, Math.min( length, last + 0.8 - past ) ), close = Math.round( part * fine ), rows = close + Math.max( 6, Math.round( ( length - part ) * coarse ) );
	return {
		fused: { skin: source.skin, body }, rows, shape: undefined, spaced: ( q ) => q * rows < close ? q * rows / close * part / length : ( part + ( q * rows - close ) / ( rows - close ) * ( length - part ) ) / length,
		tone: ( u ): Tone => {

			const [ its, light, warm, own ] = tone( u ), t = smoothstep( 0, last, past + u * length );
			return [ mix( age, its, t ), mix( near, light * far[ 0 ], t ), ( warm + far[ 1 ] ) * t, own ];

		},
		relief: ( a, u, own ) => {

			const s = u * length, t = passed( a, s );
			return ( shape ? radius( u ) * ( shape( a, u ) - 1 ) * smoothstep( 0, last, past + s ) * smoothstep( 0.45, 1, own ) : 0 ) + ( scales && t < 1 ? ( 1 - t ) * on( a, s )[ 0 ] : 0 );

		},
		stain: scales && ( ( a, u ) => {

			const t = passed( a, u * length );
			return t < 1 ? ( 1 - t ) * on( a, u * length )[ 1 ] : 0;

		} ),
	};

}
