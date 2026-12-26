// A rock's skin: its colour, roughness and wetness at a point, from where that point lies.
//
// The rock has colours of its own, by bed and by block. Over them lies what its place has given it: iron
// where water seeps, grime in the hollows, bleached edges, and growths (algae, lichen, salt), each at its
// own heights, on faces that look its way, in patches. Water comes last and by one rule: what takes water in
// grows darker and its colour deeper, and what can take in no more wears it as a film that shines. So nothing is
// strewn: a hollow is dark because it is a hollow.
//
// Every height that has to do with the sea is one over its water, whose level the scene gives.
//
// Colours are linear reflectances.
import { noise3, smoothstep } from '../util/noise.ts';
import { chance } from './Mass.ts';
import type { Skin } from './Rock.ts';

export type Rgb = readonly [ number, number, number ];

/** One thing that grows or settles on the rock. */
export interface Coat {
	/** its colour where it is thin and where it is thick */
	colour: readonly [ Rgb, Rgb ];
	/** how much of its place it covers, 0 to 1, and how completely */
	share: number;
	cover: number;
	/** the length of its patches, metres, how much longer they are down the face than across it, and how sharply they end:
	 * a stain fades out ( 1, without it ), lichen and earth have an edge ( 3 ) */
	length: number;
	streak?: number;
	sharp?: number;
	/** the length over which it is common here and rare there, metres, and how strongly, 0 to 1 */
	gather?: readonly [ number, number ];
	/** the heights over the water it keeps to, metres: from none to full, and from full to none */
	from?: readonly [ number, number ];
	to?: readonly [ number, number ];
	/** how much it seeks faces that look up (below 0: overhangs), hollows, and ridges */
	up?: number;
	hollow?: number;
	roughness: number;
}

export interface SkinNumbers {
	/** the rock's own colours, from one bed to another */
	beds: readonly Rgb[];
	/** how thick one colour lies across the beds, metres */
	band: number;
	/** how far a block's lightness differs from the next one's, and within one: a length and an amount */
	differ: number;
	drift: readonly [ number, number ];
	/** finer specks of light and dark, each a length and an amount */
	mottle: readonly ( readonly [ number, number ] )[];
	/** seeping iron: colour, how much of the rock, the length of its stains */
	iron?: { colour: Rgb; share: number; length: number };
	/** what settles in hollows, how much of the rock's colour it hides at most, and how hollow a place has to be for it to
	 * settle there. What weather has taken from a face counts as hollow by its depth, so a rock that is clean on its open
	 * faces, and dark only in its cracks and holes, asks for more ( 0.05 without it ) */
	grime: { colour: Rgb; most: number; from?: number };
	/** how much paler ridges and faces that look up are */
	edge: number;
	top: number;
	coats: readonly Coat[];
	/** the colour that shows where it is worn or trodden, and how much of it there at most */
	bare?: { colour: Rgb; most: number };
	/** how far up from the water it is wet and how far the splash reaches, against how far the waves run up there */
	water?: readonly [ number, number ];
	/** how much of its light it loses when it is soaked ( a little over half without it ) */
	soaks?: number;
	/** how much of the faces that look up is damp, and the length of its patches */
	damp?: readonly [ number, number ];
	/** where moss and small leaves get a hold: how much of the rock, the length of their patches, metres, how
	 * much they seek faces that look up and hollows and shun what is trodden, and the colour of what lies under them */
	moss?: { share: number; length: number; up: number; hollow: number; shun?: number; under: Rgb };
	/** the dry rock's roughness, and that of wet rock */
	roughness: readonly [ number, number ];
}

/** How much of a wave points `cell` apart can show, given its length. One of two cells and less they catch at every phase in
 * turn, and it comes out as stripes along the mesh. */
const shows = ( length: number, cell: number ): number => smoothstep( 1.5, 2.5, length / cell );

/** Waves of four sizes, the longest 1 long, as points `cell` apart show them. */
function fbm( x: number, y: number, z: number, cell: number ): number {

	const a = shows( 1, cell ), b = shows( 1 / 2.03, cell ), c = shows( 1 / 4.1, cell ), d = shows( 1 / 8.3, cell );
	let v = 0;
	if ( a > 0 ) v += a * noise3( x, y, z );
	if ( b > 0 ) v += 0.5 * b * noise3( x * 2.03 + 17.1, y * 2.03 + 3.7, z * 2.03 + 9.2 );
	if ( c > 0 ) v += 0.27 * c * noise3( x * 4.1 + 5.3, y * 4.1 + 31.9, z * 4.1 - 7.7 );
	if ( d > 0 ) v += 0.15 * d * noise3( x * 8.3 - 2.9, y * 8.3 + 11.3, z * 8.3 + 41.1 );
	return v;

}

/** The water's height where there is none, and how high waves run up where nobody says, metres. */
export const DRY = - 1e3;
export const WAVES = 0.08;

/** How much of its light a soaked surface loses, and how much of it shows the film of water on it: the first half of
 * the wet only darkens. */
export const soaked = ( wet: number ): number => Math.min( 1, wet / 0.6 );
export const filmed = ( wet: number ): number => smoothstep( 0.5, 0.95, wet );

/** How far the waves a coat's patches come from spread its edge, when only their average is left. */
const EVEN = 0.36;

/** The length of the crumbs in which what has an edge on a rock ends, metres, how far those lie in and out of it, and how far most of them do. */
const CRUMB = 0.07, CRUMBS = 0.75, SOFT = 0.6;
/** How much of its colour is left on the rock beyond them, as a stain. */
const STAIN = 0.35;

/** How much deeper colours grow in what is soaked: the power by which each falls behind the strongest. */
const DEEPER = 0.4;

/** `water` is the height of the water's surface, metres, and `waves` how far up from it they run. */
export function skinOf( n: SkinNumbers, seed: number, water = DRY, waves = WAVES ): Skin {

	const s = chance( seed, 131 ) * 100, count = n.beds.length, edged = n.moss !== undefined || n.coats.some( ( c ) => ( c.sharp ?? 1 ) > 1 );
	return ( p, out ) => {

		const { x, y, z, ny, cell } = p, [ h1, h2, h3 ] = p.hollow, over = y - water;
		// the rock's own colour: its bed's, passing into the next one's, and its block's lightness
		// (where the points cannot show how the border between two beds winds, the one passes into the other evenly)
		const winds = shows( 0.9, cell ), t = p.across / n.band + 0.5 * winds * noise3( x / 0.9 + s, y / 0.9, z / 0.9 ), i = Math.floor( t ), f = smoothstep( 0.35 * winds, 1 - 0.35 * winds, t - i );
		const a = n.beds[ Math.floor( chance( seed, 300 + i ) * count ) ], b = n.beds[ Math.floor( chance( seed, 301 + i ) * count ) ];
		const drift = fbm( x / n.drift[ 0 ] - s, y / n.drift[ 0 ] + s, z / n.drift[ 0 ], cell / n.drift[ 0 ] );
		let light = 1 + n.differ * ( 0.7 * ( chance( p.block, 7 ) * 2 - 1 ) + 0.5 * ( chance( p.piece, 8 ) * 2 - 1 ) ) + n.drift[ 1 ] * drift;
		for ( const [ length, amount ] of n.mottle ) {

			const here = shows( length, cell );
			if ( here > 0 ) light += amount * here * 1.7 * noise3( x / length + s, y / length - s, z / length );

		}
		light *= 1 + n.edge * Math.max( 0, - h1 ) * 1.6 + n.top * Math.max( 0, ny ) * ( 1 - Math.max( 0, h2 ) );
		light = Math.max( 0.3, light );
		let r = ( a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * f ) * light, g = ( a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * f ) * light, l = ( a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * f ) * light;
		let rough = n.roughness[ 0 ] - 0.06 * drift;
		const cover = ( c: Rgb, k: number ): void => {

			r += ( c[ 0 ] - r ) * k;
			g += ( c[ 1 ] - g ) * k;
			l += ( c[ 2 ] - l ) * k;

		};
		if ( n.iron ) {

			const q = n.iron, m = fbm( x / q.length + 3 * s, y / q.length * 1.6, z / q.length, cell / q.length ) + 0.5 * h2 + ( q.share * 2 - 1 ) * 1.1;
			cover( q.colour, 0.75 * smoothstep( 0.1, 0.8, m ) );

		}
		if ( n.bare ) cover( n.bare.colour, n.bare.most * p.worn * ( 0.8 + 0.4 * drift ) );
		// grime: thin over an even face, thick in a hollow
		const low = Math.max( 0, h1 ) * 0.9 + Math.max( 0, h2 ) * 0.7 + Math.max( 0, h3 ) * 0.5, from = n.grime.from ?? 0.05;
		cover( n.grime.colour, n.grime.most * Math.max( p.crack, smoothstep( from, from + 0.7, low + 0.12 * drift ) ) );
		// (where the points cannot show the crumbs that an edge ends in, it is as wide as those reach)
		const crumb = edged ? fbm( x / CRUMB + s, y / CRUMB, z / CRUMB - s, cell / CRUMB ) : 0, soft = edged ? SOFT * ( 1 - shows( CRUMB, cell ) ) : 0;
		for ( let k = 0; k < n.coats.length; k ++ ) {

			const c = n.coats[ k ], w = 1 / c.length, v = w / ( c.streak ?? 1 ), o = s + k * 13.7;
			const m = fbm( x * w + o, y * v, z * w - o, cell * w ), rag = 0.5 * m;
			let here = 1;
			if ( c.from ) here *= smoothstep( c.from[ 0 ], c.from[ 1 ], over + rag * ( c.from[ 1 ] - c.from[ 0 ] ) );
			if ( c.to ) here *= 1 - smoothstep( c.to[ 0 ], c.to[ 1 ], over + rag * ( c.to[ 1 ] - c.to[ 0 ] ) );
			if ( here <= 0 ) continue;
			const gathers = c.gather ? shows( c.gather[ 0 ], cell ) : 1, crowd = c.gather ? 1.5 * c.gather[ 1 ] * gathers * noise3( x / c.gather[ 0 ] - o, y / c.gather[ 0 ] + o, z / c.gather[ 0 ] ) : 0;
			const e = 0.75 * m + crowd + ( c.share * 2 - 1 ) * 0.95 + ( c.up ?? 0 ) * ( ny - 0.4 ) + ( c.hollow ?? 0 ) * ( h1 * 0.6 + h2 * 0.8 );
			// (where the points cannot show its patches, each takes what the patches cover on average)
			const sharp = c.sharp ?? 1, fade = 0.21 / sharp + ( 1 - 1 / sharp ) * soft + EVEN * ( 1 - shows( c.length, cell ) + 2 * ( c.gather?.[ 1 ] ?? 0 ) * ( 1 - gathers ) ), edge = smoothstep( 0.09 - fade, 0.09 + fade, e + ( 1 - 1 / sharp ) * CRUMBS * crumb ), thick = here * ( sharp > 1 ? Math.max( edge, STAIN * smoothstep( - 0.35, 0.25, e ) ) : edge );
			if ( thick <= 0 ) continue;
			const d = smoothstep( 0.05, 0.9, e ), k2 = c.cover * thick, [ p0, p1 ] = c.colour;
			r += ( p0[ 0 ] + ( p1[ 0 ] - p0[ 0 ] ) * d - r ) * k2;
			g += ( p0[ 1 ] + ( p1[ 1 ] - p0[ 1 ] ) * d - g ) * k2;
			l += ( p0[ 2 ] + ( p1[ 2 ] - p0[ 2 ] ) * d - l ) * k2;
			rough += ( c.roughness - rough ) * k2;

		}
		// moss: here only the place it holds and the damp earth it has gathered; it is grown on that (the skin's sixth value)
		let moss = 0;
		if ( n.moss ) {

			const q = n.moss, w = 1 / q.length, seen = shows( q.length, cell ), even = 1.3 * EVEN * ( 1 - seen ) + soft, e = seen * noise3( x * w + 2 * s, y * w, z * w - s ) + 0.35 * fbm( x * w * 4 - s, y * w * 4, z * w * 4, cell * w * 4 ) + ( q.share * 2 - 1 ) * 0.7 + q.up * ( ny - 0.5 ) + q.hollow * ( 0.5 * h2 + 0.5 * h3 ) - ( q.shun ?? 0 ) * p.worn;
			moss = smoothstep( - 0.12 - even, 0.3 + even, e );
			// (earth fills what is low close by, so its edge follows every hollow and ends in crumbs, with a stain beyond them; one
			// that only faded would look painted, and so would a clean one)
			const lies = Math.max( 0.9 * smoothstep( 0.06 - even, 0.2 + even, e + 0.5 * h1 + CRUMBS * crumb ), STAIN * smoothstep( - 0.4, 0.25, e ) ), tone = 1 + 0.35 * crumb;
			cover( [ q.under[ 0 ] * tone, q.under[ 1 ] * tone, q.under[ 2 ] * tone ], lies );

		}
		let wet = p.wet;
		if ( n.water ) wet = Math.max( wet, 1 - smoothstep( n.water[ 0 ], n.water[ 1 ], ( over - 0.1 * h2 ) / waves - 0.25 * ( n.water[ 1 ] - n.water[ 0 ] ) * fbm( x / 0.35 + s, y / 0.35, z / 0.35, cell / 0.35 ) ) );
		if ( n.damp ) wet = Math.max( wet, smoothstep( 0.1, 0.75, fbm( x / n.damp[ 1 ], y / n.damp[ 1 ] + s, z / n.damp[ 1 ], cell / n.damp[ 1 ] ) * 0.8 + ( n.damp[ 0 ] * 2 - 1 ) + 0.55 * h2 + 0.3 * h1 ) * smoothstep( 0.35, 0.85, ny ) );
		// (light finds its way out of wet stone and sand later than out of dry, and what they take from it they take more often)
		const soak = soaked( wet ), dark = 1 - ( n.soaks ?? 0.55 ) * soak, most = Math.max( r, g, l ), deeper = DEEPER * soak;
		out[ 0 ] = r * dark * ( r / most ) ** deeper;
		out[ 1 ] = g * dark * ( g / most ) ** deeper;
		out[ 2 ] = l * dark * ( l / most ) ** deeper;
		out[ 3 ] = Math.min( 1, Math.max( 0.05, rough + ( n.roughness[ 1 ] - rough ) * filmed( wet ) ) );
		out[ 4 ] = wet;
		out[ 5 ] = moss;

	};

}
