// A woven mat: strips that really go over and under one another.
//
// Two sets of strips cross at right angles. Each goes over `over` of the others and under as many,
// and the next one does it a step later, which draws the slanting ribs of a twill. No strip is as
// wide as the next, none runs quite straight, and where two edges do not meet light comes through.
// A leaf lies flat over the others and bends only where it dives between two of them; split cane is
// stiff and goes over them in one bow, high in the middle and low at both ends, which is what makes
// such a mat look quilted.
//
// The mat lies in the plane of x (its width) and z (its height), its face toward y; it is woven
// square to its sides, or slantwise, as mats are.
import { fbm2, mulberry32, noise3, type Rng, smoothstep } from '../util/noise.ts';
import { type Vec, gauss, mix, vary } from '../vegetation/grown/Axis.ts';
import { type GrownMesh, type Tone, gridNormals } from '../vegetation/grown/GrownMesh.ts';
import type { Span } from '../vegetation/grown/Ring.ts';

export interface Mat {
	strip: string;
	/** metres */
	width: number;
	height: number;
	/** the usual width of a strip, and how unlike two are; how thick one is, metres */
	wide: number;
	uneven: number;
	thick: number;
	/** the usual space between two strips, a share of their width: thicker strips need more to dive in */
	gap: number;
	/** how many of the others a strip goes over before it goes under as many */
	over: number;
	/** after so many strips the stair they make turns back, so that lozenges come out; none: it runs on */
	turns?: number;
	/** woven slantwise: the angle of the strips against its sides, radians */
	slant: number;
	/** how far a strip's edges lie under its middle, a share of its width: split cane is round, a leaf flat */
	crown: number;
	/** 0 a leaf, flat but where it dives; 1 stiff cane, one bow from crossing to crossing */
	arched: number;
	/** how far its strips stand out beyond its sides, metres: nobody has bound them yet */
	ends: Span;
	/** the share of strips split lengthwise in two or three */
	split: number;
	/** the share of strips with a torn place, and of its places where a strip has slipped aside */
	torn: number;
	slipped: number;
	/** how far the whole mat is from flat, metres, and over what distance */
	billow: number;
	billows: number;
	/** 0 cut this year, 1 rotten; how unlike two strips are in age, and in tone */
	age: number;
	aged: number;
	motley: number;
	/** how unlike its two ways are: the strips that run up show their smooth pale skin, those that run across their fibrous inside (0 all alike) */
	faced: number;
	/** cells on a strip where it dives between two others, and across it */
	rows: number;
	columns: number;
	/** paintings side by side on the strips' sheet, and the length one covers, metres */
	tiles: number;
	tile: number;
}

/** The mat's own shape before anything bends it: how far a place on it lies from its plane. */
export type Billow = ( x: number, z: number ) => number;

export function weaveMat( mesh: GrownMesh, mat: Mat, seed: number, shape: ( x: number, z: number, y: number ) => Vec = ( x, z, y ) => [ x, y, z ], billow?: Billow ): void {

	const rng = mulberry32( seed ), own = rng() * 200, out = mesh.surface( mat.strip ), c = Math.cos( mat.slant ), s = Math.sin( mat.slant ), far = 0.5 * Math.hypot( mat.width, mat.height ) + 2 * mat.wide;
	const lies = billow ?? ( ( x, z ) => mat.billow * ( 1.6 * fbm2( x / mat.billows + own, z / mat.billows, 2 ) + 0.25 * noise3( x / mat.billows * 5, z / mat.billows * 5, own ) ) );
	const sets = [ - 1, 1 ].map( ( face ) => strips( mat, far, face * mat.faced, rng ) );
	/** How far a strip has gone aside at a place along it: neighbours go together, so they never lie over one another. */
	const aside = ( way: number, at: number, l: number ) => mat.wide * ( 0.34 * noise3( at / mat.wide / 13, l / mat.wide / 13, own + 40 * way ) + 0.9 * noise3( at / mat.wide / 45, l / mat.wide / 45, own + 40 * way + 9 ) );
	/** How far the strips have closed up at a place: a hand draws one patch tight and leaves the next one loose, so light comes through in patches and not at every crossing. */
	const closed = ( x: number, z: number ) => mat.gap * ( 0.9 + 2.6 * noise3( x / mat.wide / 5, z / mat.wide / 5, own + 77 ) );
	const drop = mat.crown * mat.wide, high = 0.52 * ( drop + mat.thick );
	for ( const way of [ 0, 1 ] as const ) {

		const mine = sets[ way ], others = sets[ 1 - way ];
		mine.forEach( ( strip, i ) => {

			// (what of it lies within the mat's sides, in the measure along the strip)
			const at = ( l: number, d: number ): [ number, number ] => way ? [ d * c - l * s, d * s + l * c ] : [ l * c - d * s, l * s + d * c ];
			const inside = ( l: number ) => { const [ x, z ] = at( l, strip.at ); return Math.abs( x ) <= mat.width / 2 + strip.over[ l > 0 ? 1 : 0 ] && Math.abs( z ) <= mat.height / 2 + strip.over[ l > 0 ? 1 : 0 ]; };
			const fold = ( v: number ) => mat.turns ? Math.abs( v % ( 2 * mat.turns ) - mat.turns ) : v, up = ( n: number ) => ( ( ( way ? fold( n ) - fold( i ) : fold( i ) - fold( n ) ) % ( 2 * mat.over ) + 2 * mat.over ) % ( 2 * mat.over ) < mat.over ) === ( way === 0 ) ? 1 : - 1, line: Array<{ l: number; h: number }> = [];
			for ( let k = 0; k < others.length - 1; k ++ ) {

				// (the gap between the two is where it dives, a little under their round edges)
				const a = others[ k ], b = others[ k + 1 ], from = up( k ), la = a.at + aside( 1 - way, a.at, strip.at ), lb = b.at + aside( 1 - way, b.at, strip.at );
				const ea = la + 0.5 * a.wide, eb = lb - 0.5 * b.wide, middle = 0.5 * ( ea + eb ), dive = Math.max( 1.25 * ( eb - ea ), 0.035 * mat.wide );
				if ( from === up( k + 1 ) ) for ( let r = 0; r < 4; r ++ ) line.push( { l: mix( la, lb, r / 4 ), h: from * ( 1 + mix( 0.3, 0.414, mat.arched ) * Math.sin( Math.PI * r / 4 ) ) } );
				else for ( const l of [ la, mix( la, middle - dive, 0.6 ), ...Array.from( { length: mat.rows + 1 }, ( _, r ) => middle + ( 2 * r / mat.rows - 1 ) * dive ), mix( middle + dive, lb, 0.4 ) ] )
					line.push( { l, h: from * mix( 1 - 2 * smoothstep( middle - dive, middle + dive, l ), Math.SQRT2 * Math.cos( Math.PI / 4 * ( 1 + 2 * ( l - la ) / ( lb - la ) ) ), mat.arched ) } );

			}
			const part = line.filter( ( q ) => inside( q.l ) );
			if ( part.length < 4 ) return;
			const pieces = rng() < mat.split ? 2 + Math.floor( rng() * 1.6 ) : 1, cuts = Array.from( { length: pieces + 1 }, ( _, k ) => k === 0 ? - 1 : k === pieces ? 1 : k / pieces * 2 - 1 + 0.25 * gauss( rng ) / pieces );
			const tear = rng() < mat.torn ? { l: part[ Math.floor( rng() * part.length ) ].l, half: mat.wide * ( 0.4 + 1.4 * rng() ), side: rng() < 0.5 ? - 1 : 1, deep: 0.25 + 0.5 * rng() } : undefined;
			for ( let p = 0; p < pieces; p ++ ) layStrip( { part, from: cuts[ p ], to: cuts[ p + 1 ], way, strip, tear, tone: [ strip.tone[ 0 ], strip.tone[ 1 ] * vary( rng, 0.05 ), strip.tone[ 2 ], ( strip.tone[ 3 ] + 0.37 * p ) % 1 ], at } );

		} );

	}

	function layStrip( { part, from, to, way, strip, tear, tone, at }: { part: Array<{ l: number; h: number }>; from: number; to: number; way: number; strip: Strip; tear?: { l: number; half: number; side: number; deep: number }; tone: Tone; at: ( l: number, d: number ) => [ number, number ] } ): void {

		// (its two sides are cells of their own, as high as it is thick)
		const n = part.length - 1, columns = mat.columns + 2, grid: Vec[] = [], tones: Tone[] = [], uv: number[] = [], tile = Math.floor( tone[ 3 ] * mat.tiles ), whole = from <= - 1 && to >= 1, o = strip.own;
		for ( let k = 0; k <= n; k ++ ) {

			// (beyond the mat's side nothing holds it: it goes straight, its end a little up)
			// (never quite as wide as its place, and narrower for a stretch where it has slipped or dried: there light comes through)
			const { l } = part[ k ], [ mx, mz ] = at( l, strip.at ), past = Math.max( 0, Math.abs( mx ) - mat.width / 2, Math.abs( mz ) - mat.height / 2 ), h = part[ k ].h * ( 1 - smoothstep( 0, mat.wide, past ) ), slim = Math.max( 0, noise3( l / mat.wide * 0.21, o, 6.4 ) - 0.1 ), half = 0.5 * strip.wide * ( 1 + closed( mx, mz ) - 0.55 * mat.slipped * slim + 0.02 * noise3( l / mat.wide * 0.9, o, 1.5 ) ), d = strip.at + aside( way, strip.at, l );
			for ( let j = 0; j <= columns; j ++ ) {

				const edge = j === 0 || j === columns, t = ( Math.max( 1, Math.min( columns - 1, j ) ) - 1 ) / mat.columns;
				let q = mix( from, to, t );
				// (a split strip is still held by its neighbours: the split gapes only here and there)
				if ( ! whole ) q = mix( ( from + to ) / 2, q, 0.988 - 0.09 * Math.max( 0, noise3( l / mat.wide * 0.3, o, 17 ) ) );
				if ( tear && Math.sign( q ) === tear.side ) q *= 1 - tear.deep * Math.max( 0, 1 - ( ( l - tear.l ) / tear.half ) ** 2 ) * ( 0.7 + 0.6 * Math.abs( noise3( l * 900, o, 8.8 ) ) );
				const [ x, z ] = at( l, d + half * q ), y = h * high - drop * ( q * q - 0.33 ) + 0.16 * mat.thick * strip.lift * q * noise3( l / mat.wide * 0.6, o, 11 ) - ( edge ? 0.85 * mat.thick : 0 ) + past * Math.max( - 0.05, 0.4 * noise3( o, past * 20, 5.5 ) );
				grid.push( shape( x, z, y + lies( x, z ) ) );
				uv.push( ( tile + 0.02 + 0.48 * ( q + 1 ) ) / mat.tiles, l / mat.tile + o );
				// (its edges are worn, and it is darkest where it dives and the dust stays)
				const under = 0.05 * ( 1 - h ) * 0.5 + 0.1 * Math.abs( q ) ** 8 + ( edge ? 0.12 : 0 );
				tones.push( [ Math.max( 0, Math.min( 1, tone[ 0 ] + under + 0.2 * noise3( l * 3.1, o, 21 ) ) ), tone[ 1 ], tone[ 2 ], tone[ 3 ] ] );

			}

		}
		const normals = gridNormals( grid, n, columns ), first = out.count;
		for ( let i = 0; i < grid.length; i ++ ) out.vertex( grid[ i ], normals[ i ], uv[ 2 * i ], uv[ 2 * i + 1 ], tones[ i ], 0, 0, tone[ 3 ] );
		out.grid( first, n, columns );

	}

}

interface Strip { at: number; wide: number; own: number; lift: number; over: Span; tone: Tone }

/** One set of strips side by side, from one end of the mat to the other: `face` how much of their pale skin they show, or below 0 of their inside. */
function strips( mat: Mat, far: number, face: number, rng: Rng ): Strip[] {

	const out: Strip[] = [];
	for ( let at = - far; at < far; ) {

		const wide = mat.wide * vary( rng, 0.5 * mat.uneven ), next = at + 0.5 * wide;
		out.push( {
			at: next, wide, own: rng() * 300, lift: 0.6 + 0.8 * rng(), over: [ mix( ...mat.ends, rng() ), mix( ...mat.ends, rng() ) ],
			tone: [ Math.max( 0, Math.min( 1, mat.age - 0.13 * face + mat.aged * gauss( rng ) ) ), ( 1 + 0.18 * face ) * vary( rng, 0.25 * mat.motley ), 0.3 * mat.motley * Math.max( - 0.45, Math.min( 2.2, gauss( rng ) ) ), rng() ],
		} );
		at = next + 0.5 * wide + mat.gap * mat.wide * vary( rng, 0.6 );

	}
	return out;

}
