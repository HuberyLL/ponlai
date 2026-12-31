// Ground that is made of pieces: flagstones, bricks, cobbles and boards that somebody has laid, mud that has dried apart,
// ice and the crust on a lava, leaves and petals that have fallen.
//
// They are one thing here. A piece has a middle, an outline and a face of its own, and lies whole or not at all; between
// the pieces, and where one is missing, the ground they lie on shows, which is another surface with its own earth, sand or
// moss ( Floor.ts ). So a joint is not a line that has been drawn: it is where no stone is, and what fills it stands as
// high as it stands, here below the stones and there over their edges.
//
// Laid pieces ( Paving ) share the ground out among them: rows, a herringbone, or cells about scattered points. Fallen ones
// ( Fallen ) lie over each other, each at its own height in the pile, and the uppermost shows.
//
// All of it reads the point alone, so a window of the ground fits its neighbour.
import { noise3, smoothstep } from '../util/noise.ts';
import { type Roll, roll } from './Body.ts';
import { chance } from './Mass.ts';

type Span = readonly [ number, number ];

export interface Paving {
	/** rows of pieces; bricks set at right angles to each other; or as many corners as a piece happens to have */
	as: 'rows' | 'herringbone' | 'cells';
	/** a piece's length along its row and its breadth across it, the least and the most, metres. A herringbone's pieces are the
	 * least long and wide, their length a whole number of breadths; cells are about as large as the middle of both */
	long: Span;
	wide: Span;
	/** by how much of a length each row starts further along than the one before: 0 joints that run through, 0.5 half a piece;
	 * without it each row starts anywhere. How far cells' middles lie off an even net, 0 to 1 */
	bond?: number;
	strays?: number;
	/** how the rows are turned against the way they follow, or against x, radians */
	turn?: number;
	/** the breadth of the joints, metres, and how far a piece's edge wanders off its line: lengths and amounts, metres */
	joint: number;
	ragged?: Roll;
	/** the radius of a piece's corners seen from above, and of its worn edge, metres */
	corner: number;
	round: number;
	/** how much higher its middle stands than its edges, metres ( below 0 they curl up ), how far one lies above or below the
	 * next, and how steeply they lean, metres a metre */
	dome?: number;
	settled: number;
	leans: number;
	/** how far each lies level at the height of its own middle, 0 to 1, and not on the slope: at 1 rows across a rising way are steps */
	level?: number;
	/** how far a step's front leans back over its height, metres: without it as sheer as its sides, and too few points of the net
	 * lie on it for its stone to show */
	front?: number;
	/** the share of pieces that are gone, and of those that have cracked across */
	gone?: number;
	split?: number;
	/** how much longer along a piece than across it whatever its face shows is: the grain of a board */
	stretch?: number;
}

/** One kind of leaf or petal. */
export interface Leaf {
	/** its length, the least and the most, metres, and its breadth against that */
	long: Span;
	wide: number;
	/** how far from its middle its rim is, against an ellipse of that length and breadth, at even angles from its tip round
	 * one side to its stalk */
	rim: readonly number[];
	/** how far its rim is curled up off the ground, against its length */
	curl: number;
	/** how strongly its ribs show, 0 to 1, and how many it has to a side; none: a petal */
	ribs?: number;
	side?: number;
	/** how many of those that lie there are of this kind, against the others */
	share: number;
}

export interface Fallen {
	as: 'fallen';
	leaves: readonly Leaf[];
	/** how many lie over a place on average, how high the pile is, metres, and the length of the patches they are blown into, metres, and how strongly */
	cover: number;
	pile: number;
	gather: Span;
}

export type Pieces = Paving | Fallen;

/** What a point of such a ground meets. */
export interface Met {
	/** how high the piece stands there, metres against the ground's face; without end below it where there is none */
	high: number;
	/** the piece's own number */
	key: number;
	/** the point in the piece's own measure, metres: no two pieces are cut from the same place */
	x: number;
	z: number;
	/** how far its middle is from the point, along the rows and across them, metres */
	u: number;
	v: number;
	/** how far the point is inside the piece's edge, metres ( below 0: beside it, where the piece has yet to fall away, `falls` ), how much
	 * of that is because it lies level on a slope, and how much of a rib is there, 0 to 1 */
	edge: number;
	level: number;
	rib: number;
	/** how far the point is inside the nearer of the piece's two long sides, metres: for a step its front or its back */
	side: number;
}

export const met = (): Met => ( { high: - Infinity, key: 0, x: 0, z: 0, u: 0, v: 0, edge: 0, level: 0, rib: 0, side: 0 } );

/** How steeply a piece's side falls at least, metres a metre: a sheer one would come out as a comb on the net it is read on. In a
 * narrow joint it falls so that it reaches the ground there well before the middle. */
const SHEER = 2.5;
/** How far a laid piece has fallen at a place `edge` beside it, metres and below 0, where the ground lies `deep` metres below its face. */
export const falls = ( n: Paving, edge: number, deep: number ): number => edge < 0 ? edge * Math.max( SHEER, 3 * deep / n.joint ) : 0;

/** How far a step's front has fallen at a place `side` inside its long side, metres and below 0, where the next step lies `rise` metres
 * lower. It is as uneven down its height as along it: `x`, `z` in the piece's own measure. */
export function front( n: Paving, side: number, rise: number, x: number, z: number ): number {

	const back = n.front ?? 0;
	if ( side >= back || rise <= 0 ) return 0;
	const down = ( t: number ): number => Math.max( 0, Math.min( 1, 1 - t / back ) );
	return - rise * down( side + 0.6 * roll( n.ragged ?? [], x, z + rise * down( side ), 5.1 ) );

}

const keyOf = ( i: number, j: number, seed: number ): number => {

	let h = Math.imul( i, 374761393 ) ^ Math.imul( j, 668265263 ) ^ seed;
	h = Math.imul( h ^ ( h >>> 13 ), 1274126177 );
	return h ^ ( h >>> 16 );

};

/** The piece at a point `u` along the rows and `v` across them. `lies` says of a piece whose middle is `du`, `dv` off whether it is there. */
export function piece( n: Pieces, seed: number, u: number, v: number, lies: ( du: number, dv: number, key: number ) => boolean, out: Met ): void {

	out.high = - Infinity;
	out.rib = 0;
	if ( n.as === 'fallen' ) fallen( n, seed, u, v, lies, out );
	else laid( n, seed, u, v, lies, out );

}

/** Where the piece `i` of an uneven row begins, in pieces. */
const starts = ( i: number, uneven: number, key: number ): number => i + uneven * ( chance( key ^ Math.imul( i, 40503 ), 21 ) - 0.5 );

// The piece of a row at `t`, in pieces: its number, and where it begins and ends, in SPAN.
const SPAN = new Float64Array( 3 );
function spanAt( t: number, uneven: number, key: number ): void {

	let i = Math.floor( t );
	if ( t < starts( i, uneven, key ) ) i --;
	else if ( t >= starts( i + 1, uneven, key ) ) i ++;
	SPAN[ 0 ] = i;
	SPAN[ 1 ] = starts( i, uneven, key );
	SPAN[ 2 ] = starts( i + 1, uneven, key );

}

const NEAR = new Float64Array( 3 );

function laid( n: Paving, seed: number, u: number, v: number, lies: ( du: number, dv: number, key: number ) => boolean, out: Met ): void {

	const { as, long, wide, corner, joint } = n, L = ( long[ 0 ] + long[ 1 ] ) / 2, W = ( wide[ 0 ] + wide[ 1 ] ) / 2;
	// how far the point is from the piece's border, its middle against the point, and half its size
	let edge: number, du: number, dv: number, a: number, b: number, key: number, across = false;
	if ( as === 'cells' ) {

		cell( n, seed, u, v, L, W );
		[ edge, du, dv ] = NEAR;
		key = CELL;
		a = L / 2;
		b = W / 2;

	} else {

		let u0: number, u1: number, v0: number, v1: number;
		if ( as === 'rows' ) {

			spanAt( v / W, ( wide[ 1 ] - wide[ 0 ] ) / W, seed );
			const row = SPAN[ 0 ], own = keyOf( row, 7, seed ), start = n.bond === undefined ? chance( own, 3 ) * 9 : n.bond * row;
			v0 = SPAN[ 1 ] * W;
			v1 = SPAN[ 2 ] * W;
			spanAt( u / L - start, ( long[ 1 ] - long[ 0 ] ) / L, own );
			u0 = ( SPAN[ 1 ] + start ) * L;
			u1 = ( SPAN[ 2 ] + start ) * L;
			key = keyOf( SPAN[ 0 ], row, seed + 5 );

		} else {

			// (each lies along the row over so many squares, then stands across it over as many: the next row does the same one square on)
			const s = wide[ 0 ], many = Math.max( 2, Math.round( long[ 0 ] / s ) ), i = Math.floor( u / s ), j = Math.floor( v / s ), k = ( ( i - j ) % ( 2 * many ) + 2 * many ) % ( 2 * many );
			across = k >= many;
			const i0 = across ? i : i - k, j0 = across ? j - ( 2 * many - 1 - k ) : j;
			u0 = i0 * s;
			u1 = u0 + ( across ? 1 : many ) * s;
			v0 = j0 * s;
			v1 = v0 + ( across ? many : 1 ) * s;
			key = keyOf( i0, j0, seed + ( across ? 11 : 5 ) );

		}
		const x = Math.min( u - u0, u1 - u ), y = Math.min( v - v0, v1 - v ), r = corner + joint / 2;
		edge = x < r && y < r ? r - Math.hypot( r - x, r - y ) : Math.min( x, y );
		du = ( u0 + u1 ) / 2 - u;
		dv = ( v0 + v1 ) / 2 - v;
		a = ( u1 - u0 ) / 2;
		b = ( v1 - v0 ) / 2;

	}
	// (its place is there without it too: a stair goes on in earth where a stone is gone)
	out.u = du;
	out.v = dv;
	if ( n.gone && chance( key, 31 ) < n.gone || ! lies( du, dv, key ) ) return;
	out.side = b - Math.abs( dv ) - joint / 2;
	const own = chance( key, 32 ) * 90;
	let d = edge - joint / 2, half = 0;
	if ( n.split && chance( key, 33 ) < n.split ) {

		// (it has cracked near its middle and across its length, and the halves have parted)
		const t = 1.571 * ( across || a < b ? 1 : 0 ) + 1.2 * ( chance( key, 34 ) - 0.5 ), off = - du * Math.cos( t ) - dv * Math.sin( t ) + 0.5 * Math.min( a, b ) * ( chance( key, 35 ) - 0.5 ) + 0.06 * L * noise3( u / L * 3 + own, 3.3, v / L * 3 );
		d = Math.min( d, Math.abs( off ) - Math.min( 0.003, joint / 4 ) );
		half = off > 0 ? 1 : 2;

	}
	if ( n.ragged ) d -= Math.abs( roll( n.ragged, u, v, own ) );
	const is = key ^ Math.imul( half, 7919 ), lean = n.leans * 2;
	let high = n.settled * ( 2 * chance( is, 41 ) - 1 ) - lean * ( chance( is, 42 ) - 0.5 ) * du - lean * ( chance( is, 43 ) - 0.5 ) * dv;
	if ( n.dome ) { const t = 1 - Math.min( 1, Math.max( 0, d ) / Math.min( a, b ) ); high += n.dome * ( 1 - t * t ); }
	if ( d < n.round ) { const t = 1 - Math.max( 0, d ) / n.round; high -= n.round * ( 1 - Math.sqrt( 1 - t * t ) ); }
	const [ x, z ] = across ? [ dv, du ] : [ du, dv ];
	out.high = high;
	out.key = is;
	out.x = own * 7 - x / ( n.stretch ?? 1 );
	out.z = own * 3 - z;
	out.edge = d;

}

// The cell a point lies in, about scattered points: how far off its border is and its middle against the point, in NEAR, and its key.
let CELL = 0;
function cell( n: Paving, seed: number, u: number, v: number, L: number, W: number ): void {

	const { strays = 0.7, corner } = n, j0 = Math.floor( v / W );
	let best = Infinity, x = 0, y = 0;
	const at = ( i: number, j: number, k: number ): readonly [ number, number ] => [ ( i + 0.5 * ( j & 1 ) + 0.5 + strays * ( chance( k, 1 ) - 0.5 ) ) * L - u, ( j + 0.5 + strays * ( chance( k, 2 ) - 0.5 ) ) * W - v ];
	let I = 0, J = 0;
	for ( let j = j0 - 1; j <= j0 + 1; j ++ ) {

		const i0 = Math.floor( u / L - 0.5 * ( j & 1 ) );
		for ( let i = i0 - 1; i <= i0 + 1; i ++ ) {

			const k = keyOf( i, j, seed ), [ p, q ] = at( i, j, k ), d = p * p + q * q;
			if ( d < best ) { best = d; x = p; y = q; I = i; J = j; CELL = k; }

		}

	}
	// (two borders that meet do so round a corner)
	let edge = Infinity;
	for ( let j = J - 2; j <= J + 2; j ++ ) for ( let i = I - 2 - ( ( J & 1 ) - ( j & 1 ) < 0 ? 1 : 0 ); i <= I + 2 + ( ( J & 1 ) - ( j & 1 ) > 0 ? 1 : 0 ); i ++ ) {

		if ( i === I && j === J ) continue;
		const [ p, q ] = at( i, j, keyOf( i, j, seed ) ), l = Math.hypot( p - x, q - y ), d = ( ( p + x ) * ( p - x ) + ( q + y ) * ( q - y ) ) / 2 / l;
		if ( corner > 0 && Math.abs( d - edge ) < corner ) { const h = 0.5 + 0.5 * ( edge - d ) / corner; edge = edge + ( d - edge ) * h - corner * h * ( 1 - h ); } else edge = Math.min( edge, d );

	}
	NEAR[ 0 ] = edge;
	NEAR[ 1 ] = x;
	NEAR[ 2 ] = y;

}

function fallen( n: Fallen, seed: number, u: number, v: number, lies: ( du: number, dv: number, key: number ) => boolean, out: Met ): void {

	const all = n.leaves.reduce( ( s, l ) => s + l.share, 0 ), [ gather, much ] = n.gather, s = chance( seed, 61 ) * 90;
	for ( let k = 0; k < n.leaves.length; k ++ ) {

		// (as many cells to a leaf's length that each holds one at most, and rows of them enough for all that lie there)
		const leaf = n.leaves[ k ], L = leaf.long[ 1 ], size = 0.62 * L, mean = ( leaf.long[ 0 ] + L ) / 2, per = n.cover * leaf.share / all * size * size / ( 0.7 * mean * mean * Math.max( 0.15, leaf.wide ) ), rounds = Math.ceil( per * ( 1 + much ) );
		for ( let r = 0; r < rounds; r ++ ) {

			const U = u + r * 0.37 * size, V = v + r * 0.61 * size, i0 = Math.floor( U / size ), j0 = Math.floor( V / size );
			for ( let j = j0 - 1; j <= j0 + 1; j ++ ) for ( let i = i0 - 1; i <= i0 + 1; i ++ ) {

				const key = keyOf( i, j, seed + 1013 * r + 7 * k ), du = ( i + chance( key, 51 ) ) * size - U, dv = ( j + chance( key, 52 ) ) * size - V, half = ( leaf.long[ 0 ] + ( L - leaf.long[ 0 ] ) * chance( key, 53 ) ) / 2;
				if ( du * du + dv * dv > half * half ) continue;
				const here = per / rounds * Math.max( 0, 1 + much * 1.9 * noise3( ( u + du ) / gather + s, 5.5, ( v + dv ) / gather - s ) );
				if ( chance( key, 54 ) > here || ! lies( du, dv, key ) ) continue;
				const t = 6.283185 * chance( key, 55 ), c = Math.cos( t ), q = Math.sin( t ), a = - ( du * c + dv * q ) / half, b = ( du * q - dv * c ) / half / leaf.wide, far = Math.hypot( a, b );
				const w = Math.acos( Math.max( - 1, Math.min( 1, a / ( far || 1 ) ) ) ) / Math.PI * ( leaf.rim.length - 1 ), f = Math.min( leaf.rim.length - 2, Math.floor( w ) ), rim = leaf.rim[ f ] + ( leaf.rim[ f + 1 ] - leaf.rim[ f ] ) * ( w - f );
				if ( far > rim ) continue;
				// (it lies as high in the pile as it came late, leans on what is under it, and its rim has curled up, one side more than the other)
				const e = far / rim, curl = leaf.curl * 2 * half * ( 0.4 + 1.2 * chance( key, 56 ) ), high = n.pile * chance( key, 57 ) + curl * e * e * ( 0.6 + 0.5 * b * ( chance( key, 58 ) - 0.5 ) ) + 0.12 * half * ( a * ( chance( key, 59 ) - 0.5 ) + leaf.wide * b * ( chance( key, 60 ) - 0.5 ) );
				if ( high <= out.high ) continue;
				out.high = high;
				out.key = key;
				out.x = 90 * chance( key, 62 ) + a * half;
				out.z = 90 * chance( key, 63 ) + b * leaf.wide * half;
				out.u = du;
				out.v = dv;
				out.edge = Infinity;
				const ribs = leaf.ribs ?? 0, B = Math.abs( b ) * leaf.wide, line = ( ( a + 0.9 * B ) * ( leaf.side ?? 6 ) % 1 + 1 ) % 1;
				out.rib = ribs * Math.max( smoothstep( 0.035, 0.01, B ), 0.55 * smoothstep( 0.16, 0.05, Math.min( line, 1 - line ) ) * smoothstep( 1, 0.7, e ), 0.5 * smoothstep( 0.9, 1, e ) );

			}

		}

	}

}
