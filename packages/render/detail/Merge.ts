// Triangles joined into fewer stand-ins, wherever they lie: for leaves, needles, twigs and grains, which are
// not joined to one another and vanish when they are thinned as a surface is.
//
// It follows Cook, Halstead, Planck and Ryu, Stochastic Simplification of Aggregate Detail (2007), which
// drops a share of a crowd's parts and widens the rest, but joins neighbours instead of dropping at
// random, so that a row of leaflets stays a row, a twig a line, and a gap a gap:
// - Again and again the two nearest and most alike are joined. A stand-in keeps the sum of their areas,
//   their middle, and how they are spread about it, from which it takes its shape: a line gives a
//   long one, a patch a round one.
// - The way it faces is drawn by lot from its members, each by its area, never averaged: the many
//   stand-ins of a crown face as its leaves did and hide as much from every side.
// - What a pixel would average is averaged: the way they face for the light (whose length then says how much
//   they differ) and their tones, unless these lie far apart: brown and green leaves give no yellow one.
import { mulberry32 } from '../util/noise.ts';
import { CORNER, type Mesh } from './Mesh.ts';

const S = CORNER.size;
/** the most neighbours one knows of */
const KNOWN = 14;
/** neighbours looked for round each at the start */
const NEAR = 7;
/** the area of a triangle whose corners spread by 1 along both its axes, and how far those lie out */
const SPREAD = 10.392, OUT = Math.sqrt( 8 );
/** tones further apart than this are drawn by lot */
const UNLIKE = 0.2;

export interface Merged extends Mesh {
	/** how far a bit of surface may have moved, metres */
	error: number;
	/** for each triangle that is a stand-in the middle it grows about, three numbers; its number, or -1 */
	middles: Float32Array;
	standin: Int32Array;
}

/** Pairs, the cheapest first. */
class Pairs {

	private cost = new Float64Array( 1024 );
	private which = new Int32Array( 4096 );
	size = 0;

	push( cost: number, i: number, j: number, a: number, b: number ): void {

		if ( this.size === this.cost.length ) {

			const cost = new Float64Array( this.size * 2 ), which = new Int32Array( this.size * 8 );
			cost.set( this.cost );
			which.set( this.which );
			this.cost = cost;
			this.which = which;

		}
		let k = this.size ++;
		const { cost: c, which: w } = this;
		while ( k > 0 ) {

			const up = ( k - 1 ) >> 1;
			if ( c[ up ] <= cost ) break;
			c[ k ] = c[ up ];
			w.copyWithin( k * 4, up * 4, up * 4 + 4 );
			k = up;

		}
		c[ k ] = cost;
		w[ k * 4 ] = i;
		w[ k * 4 + 1 ] = j;
		w[ k * 4 + 2 ] = a;
		w[ k * 4 + 3 ] = b;

	}

	pop( out: Int32Array ): void {

		const { cost: c, which: w } = this, last = -- this.size, cost = c[ last ];
		for ( let q = 0; q < 4; q ++ ) out[ q ] = w[ q ];
		let k = 0;
		for ( ;; ) {

			let down = 2 * k + 1;
			if ( down >= last ) break;
			if ( down + 1 < last && c[ down + 1 ] < c[ down ] ) down ++;
			if ( c[ down ] >= cost ) break;
			c[ k ] = c[ down ];
			w.copyWithin( k * 4, down * 4, down * 4 + 4 );
			k = down;

		}
		c[ k ] = cost;
		w.copyWithin( k * 4, last * 4, last * 4 + 4 );

	}

}

export function merge( { corners, index, material }: Mesh, sheet: readonly boolean[], target: number, seed: number ): Merged {

	const n = index.length / 3, rng = mulberry32( seed );
	const area = new Float64Array( n ), at = new Float64Array( n * 3 ), cov = new Float64Array( n * 6 ), plane = new Float64Array( n * 3 ), facing = new Float64Array( n * 3 ), tone = new Float64Array( n * 4 );
	// (whose triangle it takes its way of facing, its place on the sheet and its sway from)
	const like = new Int32Array( n ), count = new Int32Array( n ).fill( 1 ), stamp = new Int32Array( n ), known = new Int32Array( n * KNOWN ).fill( - 1 ), flat = new Float64Array( n * 3 );
	let all = 0;
	for ( let t = 0; t < n; t ++ ) {

		const a = index[ t * 3 ] * S, b = index[ t * 3 + 1 ] * S, c = index[ t * 3 + 2 ] * S;
		like[ t ] = t;
		const e = [ 0, 0, 0 ], f = [ 0, 0, 0 ];
		for ( let k = 0; k < 3; k ++ ) {

			at[ t * 3 + k ] = ( corners[ a + k ] + corners[ b + k ] + corners[ c + k ] ) / 3;
			facing[ t * 3 + k ] = ( corners[ a + CORNER.normal + k ] + corners[ b + CORNER.normal + k ] + corners[ c + CORNER.normal + k ] ) / 3;
			e[ k ] = corners[ b + k ] - corners[ a + k ];
			f[ k ] = corners[ c + k ] - corners[ a + k ];

		}
		for ( let k = 0; k < 4; k ++ ) tone[ t * 4 + k ] = ( corners[ a + CORNER.tone + k ] + corners[ b + CORNER.tone + k ] + corners[ c + CORNER.tone + k ] ) / 3;
		const x = e[ 1 ] * f[ 2 ] - e[ 2 ] * f[ 1 ], y = e[ 2 ] * f[ 0 ] - e[ 0 ] * f[ 2 ], z = e[ 0 ] * f[ 1 ] - e[ 1 ] * f[ 0 ], l = Math.hypot( x, y, z ) || 1e-30;
		area[ t ] = Math.max( l / 2, 1e-16 );
		all += area[ t ];
		plane[ t * 3 ] = flat[ t * 3 ] = x / l;
		plane[ t * 3 + 1 ] = flat[ t * 3 + 1 ] = y / l;
		plane[ t * 3 + 2 ] = flat[ t * 3 + 2 ] = z / l;
		for ( const q of [ a, b, c ] ) {

			const dx = corners[ q ] - at[ t * 3 ], dy = corners[ q + 1 ] - at[ t * 3 + 1 ], dz = corners[ q + 2 ] - at[ t * 3 + 2 ], o = t * 6;
			cov[ o ] += dx * dx / 12;
			cov[ o + 1 ] += dy * dy / 12;
			cov[ o + 2 ] += dz * dz / 12;
			cov[ o + 3 ] += dx * dy / 12;
			cov[ o + 4 ] += dx * dz / 12;
			cov[ o + 5 ] += dy * dz / 12;

		}

	}

	/** What two would be as one: written here by `joined`. */
	const C = new Float64Array( 6 ), M = new Float64Array( 3 ), P = new Float64Array( 3 ), axes = new Float64Array( 8 );

	/** The two spreads in the plane square to `p`, the longer first, and that one's direction, in `axes`; the spread across the plane. */
	function spreadIn( c: Float64Array, o: number, px: number, py: number, pz: number ): number {

		let tx = 0, ty = 0, tz = 0;
		if ( Math.abs( px ) < 0.7 ) {

			ty = pz;
			tz = - py;

		} else {

			tx = - pz;
			tz = px;

		}
		const l = Math.hypot( tx, ty, tz );
		tx /= l;
		ty /= l;
		tz /= l;
		const bx = py * tz - pz * ty, by = pz * tx - px * tz, bz = px * ty - py * tx;
		const xx = c[ o ], yy = c[ o + 1 ], zz = c[ o + 2 ], xy = c[ o + 3 ], xz = c[ o + 4 ], yz = c[ o + 5 ];
		const mx = xx * tx + xy * ty + xz * tz, my = xy * tx + yy * ty + yz * tz, mz = xz * tx + yz * ty + zz * tz;
		const nx = xx * bx + xy * by + xz * bz, ny = xy * bx + yy * by + yz * bz, nz = xz * bx + yz * by + zz * bz;
		const a = mx * tx + my * ty + mz * tz, b = mx * bx + my * by + mz * bz, d = nx * bx + ny * by + nz * bz;
		const m = ( a + d ) / 2, r = Math.hypot( ( a - d ) / 2, b ), l1 = m + r, l2 = Math.max( 0, m - r ), turn = 0.5 * Math.atan2( 2 * b, a - d ), cs = Math.cos( turn ), sn = Math.sin( turn );
		axes[ 0 ] = Math.sqrt( l1 );
		axes[ 1 ] = Math.sqrt( l2 );
		axes[ 2 ] = tx * cs + bx * sn;
		axes[ 3 ] = ty * cs + by * sn;
		axes[ 4 ] = tz * cs + bz * sn;
		axes[ 5 ] = - tx * sn + bx * cs;
		axes[ 6 ] = - ty * sn + by * cs;
		axes[ 7 ] = - tz * sn + bz * cs;
		return Math.max( 0, px * ( xx * px + xy * py + xz * pz ) + py * ( xy * px + yy * py + yz * pz ) + pz * ( xz * px + yz * py + zz * pz ) );

	}

	const along = ( o: number, x: number, y: number, z: number ) => Math.sqrt( 3 * Math.max( 0, x * ( cov[ o ] * x + cov[ o + 3 ] * y + cov[ o + 4 ] * z ) + y * ( cov[ o + 3 ] * x + cov[ o + 1 ] * y + cov[ o + 5 ] * z ) + z * ( cov[ o + 4 ] * x + cov[ o + 5 ] * y + cov[ o + 2 ] * z ) ) );

	/** How far joining two moves their surface, metres; what they are together is left in `C`, `M` and `P`. */
	function joined( i: number, j: number ): number {

		const A = area[ i ] + area[ j ], wi = area[ i ] / A, wj = area[ j ] / A, two = sheet[ material[ i ] ], I = i * 3, J = j * 3;
		const dx = at[ J ] - at[ I ], dy = at[ J + 1 ] - at[ I + 1 ], dz = at[ J + 2 ] - at[ I + 2 ], w = wi * wj;
		for ( let k = 0; k < 6; k ++ ) C[ k ] = wi * cov[ i * 6 + k ] + wj * cov[ j * 6 + k ];
		C[ 0 ] += w * dx * dx;
		C[ 1 ] += w * dy * dy;
		C[ 2 ] += w * dz * dz;
		C[ 3 ] += w * dx * dy;
		C[ 4 ] += w * dx * dz;
		C[ 5 ] += w * dy * dz;
		let turned = plane[ I ] * plane[ J ] + plane[ I + 1 ] * plane[ J + 1 ] + plane[ I + 2 ] * plane[ J + 2 ];
		const sign = two && turned < 0 ? - 1 : 1;
		turned *= sign;
		let l = 0;
		for ( let k = 0; k < 3; k ++ ) {

			M[ k ] = wi * at[ I + k ] + wj * at[ J + k ];
			P[ k ] = wi * plane[ I + k ] + sign * wj * plane[ J + k ];
			l += P[ k ] * P[ k ];

		}
		l = Math.sqrt( l );
		if ( l < 1e-6 ) {

			P[ 0 ] = plane[ I ];
			P[ 1 ] = plane[ I + 1 ];
			P[ 2 ] = plane[ I + 2 ];

		} else for ( let k = 0; k < 3; k ++ ) P[ k ] /= l;
		const thick = spreadIn( C, 0, P[ 0 ], P[ 1 ], P[ 2 ] ), x = axes[ 2 ], y = axes[ 3 ], z = axes[ 4 ];
		const gap = Math.max( 0, Math.abs( dx * x + dy * y + dz * z ) - along( i * 6, x, y, z ) - along( j * 6, x, y, z ) );
		// (a stand-in that faces as one of them does reaches out of the other's plane)
		const lean = 0.12 * A * ( two ? 1 - turned * turned : 1 - turned );
		return 1.5 * Math.sqrt( thick + 1.3 * axes[ 1 ] * axes[ 1 ] + lean * Math.min( wi, wj ) * 2 ) + 0.5 * gap;

	}

	const apart = ( i: number, j: number ) => {

		let d = 0;
		for ( let k = 0; k < 4; k ++ ) d = Math.max( d, Math.abs( tone[ i * 4 + k ] - tone[ j * 4 + k ] ) );
		return 1 + 0.6 * Math.min( 1, d * 2 );

	};
	const pairs = new Pairs();
	const consider = ( i: number, j: number ) => {

		if ( material[ i ] === material[ j ] ) pairs.push( joined( i, j ) * apart( i, j ), i, j, stamp[ i ], stamp[ j ] );

	};
	const know = ( i: number, j: number ): boolean => {

		for ( let k = i * KNOWN; k < ( i + 1 ) * KNOWN; k ++ ) {

			if ( known[ k ] === j ) return false;
			if ( known[ k ] < 0 ) {

				known[ k ] = j;
				return true;

			}

		}
		return false;

	};

	// who lies near whom: those that share a corner, and the nearest in a grid
	const lo = [ Infinity, Infinity, Infinity ], hi = [ - Infinity, - Infinity, - Infinity ];
	for ( let t = 0; t < n; t ++ ) for ( let k = 0; k < 3; k ++ ) {

		lo[ k ] = Math.min( lo[ k ], at[ t * 3 + k ] );
		hi[ k ] = Math.max( hi[ k ], at[ t * 3 + k ] );

	}
	const volume = ( hi[ 0 ] - lo[ 0 ] + 1e-6 ) * ( hi[ 1 ] - lo[ 1 ] + 1e-6 ) * ( hi[ 2 ] - lo[ 2 ] + 1e-6 ), widest = Math.max( hi[ 0 ] - lo[ 0 ], hi[ 1 ] - lo[ 1 ], hi[ 2 ] - lo[ 2 ] ) + 1e-6, g = Math.max( Math.cbrt( volume / n ) * 1.3, widest / 60 );
	const side = [ 0, 1, 2 ].map( ( k ) => Math.floor( ( hi[ k ] - lo[ k ] ) / g ) + 1 ), first = new Int32Array( side[ 0 ] * side[ 1 ] * side[ 2 ] ).fill( - 1 ), next = new Int32Array( n );
	const cellOf = ( t: number, k: number ) => Math.min( side[ k ] - 1, Math.floor( ( at[ t * 3 + k ] - lo[ k ] ) / g ) );
	for ( let t = 0; t < n; t ++ ) {

		const c = ( cellOf( t, 2 ) * side[ 1 ] + cellOf( t, 1 ) ) * side[ 0 ] + cellOf( t, 0 );
		next[ t ] = first[ c ];
		first[ c ] = t;

	}
	const byCorner = new Map<number, number>();
	for ( let q = 0; q < index.length; q ++ ) {

		const t = ( q / 3 ) | 0, other = byCorner.get( index[ q ] );
		if ( other !== undefined && other !== t && material[ other ] === material[ t ] && know( t, other ) ) {

			know( other, t );
			consider( t, other );

		}
		byCorner.set( index[ q ], t );

	}
	const best = new Float64Array( NEAR ), who = new Int32Array( NEAR );
	for ( let t = 0; t < n; t ++ ) {

		best.fill( Infinity );
		who.fill( - 1 );
		const x = cellOf( t, 0 ), y = cellOf( t, 1 ), z = cellOf( t, 2 );
		for ( let r = 1; r <= 3; r ++ ) {

			for ( let k = Math.max( 0, z - r ); k <= Math.min( side[ 2 ] - 1, z + r ); k ++ ) for ( let j = Math.max( 0, y - r ); j <= Math.min( side[ 1 ] - 1, y + r ); j ++ ) for ( let i = Math.max( 0, x - r ); i <= Math.min( side[ 0 ] - 1, x + r ); i ++ ) {

				if ( r > 1 && Math.max( Math.abs( i - x ), Math.abs( j - y ), Math.abs( k - z ) ) < r ) continue;
				for ( let o = first[ ( k * side[ 1 ] + j ) * side[ 0 ] + i ]; o >= 0; o = next[ o ] ) {

					if ( o === t || material[ o ] !== material[ t ] ) continue;
					let d = ( at[ o * 3 ] - at[ t * 3 ] ) ** 2 + ( at[ o * 3 + 1 ] - at[ t * 3 + 1 ] ) ** 2 + ( at[ o * 3 + 2 ] - at[ t * 3 + 2 ] ) ** 2, p = o;
					for ( let q = 0; q < NEAR; q ++ ) if ( d < best[ q ] ) {

						const d1 = best[ q ], p1 = who[ q ];
						best[ q ] = d;
						who[ q ] = p;
						d = d1;
						p = p1;

					}

				}

			}
			if ( best[ NEAR - 1 ] <= ( r * g ) ** 2 ) break;

		}
		for ( let q = 0; q < NEAR; q ++ ) if ( who[ q ] >= 0 && know( t, who[ q ] ) ) {

			know( who[ q ], t );
			consider( t, who[ q ] );

		}

	}

	// join until few enough are left
	const pair = new Int32Array( 4 ), gone = new Int32Array( n ).map( ( _, i ) => i );
	const now = ( i: number ): number => {

		while ( gone[ i ] !== i ) i = gone[ i ] = gone[ gone[ i ] ];
		return i;

	};
	let left = n, error = 0;
	while ( left > target && pairs.size > 0 ) {

		pairs.pop( pair );
		const [ i, j, a, b ] = pair;
		if ( stamp[ i ] !== a || stamp[ j ] !== b || gone[ i ] !== i || gone[ j ] !== j ) continue;
		error = Math.max( error, joined( i, j ) );
		const A = area[ i ] + area[ j ], wi = area[ i ] / A, wj = area[ j ] / A, other = rng() < wj;
		for ( let k = 0; k < 6; k ++ ) cov[ i * 6 + k ] = C[ k ];
		for ( let k = 0; k < 3; k ++ ) {

			at[ i * 3 + k ] = M[ k ];
			plane[ i * 3 + k ] = P[ k ];
			facing[ i * 3 + k ] = wi * facing[ i * 3 + k ] + wj * facing[ j * 3 + k ];

		}
		for ( let k = 0; k < 4; k ++ ) {

			const p = tone[ i * 4 + k ], q = tone[ j * 4 + k ];
			tone[ i * 4 + k ] = Math.abs( p - q ) < UNLIKE ? wi * p + wj * q : other ? q : p;

		}
		if ( other ) like[ i ] = like[ j ];
		area[ i ] = A;
		count[ i ] += count[ j ];
		gone[ j ] = i;
		stamp[ i ] ++;
		left --;
		const mine = new Set<number>();
		for ( const from of [ i, j ] ) for ( let k = from * KNOWN; k < ( from + 1 ) * KNOWN && known[ k ] >= 0; k ++ ) {

			const o = now( known[ k ] );
			if ( o !== i ) mine.add( o );

		}
		let list = [ ...mine ];
		if ( list.length > KNOWN ) {

			const far = ( o: number ) => ( at[ o * 3 ] - at[ i * 3 ] ) ** 2 + ( at[ o * 3 + 1 ] - at[ i * 3 + 1 ] ) ** 2 + ( at[ o * 3 + 2 ] - at[ i * 3 + 2 ] ) ** 2;
			list = list.sort( ( p, q ) => far( p ) - far( q ) || p - q ).slice( 0, KNOWN );

		}
		known.fill( - 1, i * KNOWN, ( i + 1 ) * KNOWN );
		list.forEach( ( o, k ) => {

			known[ i * KNOWN + k ] = o;
			// (the other may no longer know this one, by its new place in the list)
			let free = - 1, has = false;
			for ( let q = o * KNOWN; q < ( o + 1 ) * KNOWN; q ++ ) {

				if ( known[ q ] < 0 || now( known[ q ] ) === i ) {

					if ( known[ q ] === i ) has = true;
					else if ( free < 0 ) free = q;

				}

			}
			if ( ! has && free >= 0 ) known[ free ] = i;
			consider( i, o );

		} );

	}

	// what is left, as triangles: those nobody joined stay as they are
	const out: number[] = [], tris: number[] = [], mats: number[] = [], stand: number[] = [], middles: number[] = [], kept = new Map<number, number>();
	for ( let i = 0; i < n; i ++ ) {

		if ( gone[ i ] !== i ) continue;
		mats.push( material[ i ] );
		if ( count[ i ] === 1 ) {

			stand.push( - 1 );
			for ( let q = 0; q < 3; q ++ ) {

				const c = index[ i * 3 + q ];
				let to = kept.get( c );
				if ( to === undefined ) {

					kept.set( c, to = out.length / S );
					for ( let k = 0; k < S; k ++ ) out.push( corners[ c * S + k ] );

				}
				tris.push( to );

			}
			continue;

		}
		// its own patch can hide no more than it is wide
		const p = i * 3, t = like[ i ];
		spreadIn( cov, i * 6, plane[ p ], plane[ p + 1 ], plane[ p + 2 ] );
		const wide = Math.min( area[ i ], 1.25 * SPREAD * Math.max( axes[ 0 ] * axes[ 1 ], 1e-16 ) );
		const nx = flat[ t * 3 ], ny = flat[ t * 3 + 1 ], nz = flat[ t * 3 + 2 ];
		spreadIn( cov, i * 6, nx, ny, nz );
		let s1 = Math.max( axes[ 0 ], 1e-8 ), s2 = Math.max( axes[ 1 ], 1e-8 );
		const full = wide / ( SPREAD * s1 * s2 );
		if ( full <= 1 ) {

			// (a line keeps its length and grows thin; a patch shrinks on both sides alike)
			const share = 0.5 * Math.min( 1, ( s2 / s1 ) * 1.5 );
			s1 *= full ** share;
			s2 *= full ** ( 1 - share );

		} else {

			s2 = Math.min( s1, s2 * full );
			const rest = Math.sqrt( wide / ( SPREAD * s1 * s2 ) );
			s1 *= rest;
			s2 *= rest;

		}
		const spin = rng() * 2.0944, first = out.length / S, [ , , ax, ay, az, bx, by, bz ] = axes;
		// (its corners run round the way that its member's do)
		const hand = ( ay * bz - az * by ) * nx + ( az * bx - ax * bz ) * ny + ( ax * by - ay * bx ) * nz < 0 ? - 1 : 1;
		const U = [ 0, 1, 2 ].map( ( q ) => index[ t * 3 + q ] * S ), grows = Math.min( 64, Math.sqrt( wide / area0( corners, U ) ) );
		const mu = ( corners[ U[ 0 ] + CORNER.uv ] + corners[ U[ 1 ] + CORNER.uv ] + corners[ U[ 2 ] + CORNER.uv ] ) / 3, mv = ( corners[ U[ 0 ] + CORNER.uv + 1 ] + corners[ U[ 1 ] + CORNER.uv + 1 ] + corners[ U[ 2 ] + CORNER.uv + 1 ] ) / 3;
		for ( let q = 0; q < 3; q ++ ) {

			const a = spin + q * 2.094395, c = OUT * s1 * Math.cos( a ), s = OUT * s2 * Math.sin( a ) * hand;
			out.push( at[ p ] + ax * c + bx * s, at[ p + 1 ] + ay * c + by * s, at[ p + 2 ] + az * c + bz * s, facing[ p ], facing[ p + 1 ], facing[ p + 2 ] );
			out.push( mu + ( corners[ U[ q ] + CORNER.uv ] - mu ) * grows, mv + ( corners[ U[ q ] + CORNER.uv + 1 ] - mv ) * grows );
			for ( let k = 0; k < 4; k ++ ) out.push( tone[ i * 4 + k ] );
			for ( let k = 0; k < 3; k ++ ) out.push( ( corners[ U[ 0 ] + CORNER.sway + k ] + corners[ U[ 1 ] + CORNER.sway + k ] + corners[ U[ 2 ] + CORNER.sway + k ] ) / 3 );
			tris.push( first + q );

		}
		stand.push( middles.length / 3 );
		middles.push( at[ p ], at[ p + 1 ], at[ p + 2 ] );

	}
	return { corners: Float32Array.from( out ), index: Uint32Array.from( tris ), material: Uint8Array.from( mats ), error, middles: Float32Array.from( middles ), standin: Int32Array.from( stand ) };

}

function area0( corners: Float32Array, [ a, b, c ]: number[] ): number {

	const e = [ 0, 1, 2 ].map( ( k ) => corners[ b + k ] - corners[ a + k ] ), f = [ 0, 1, 2 ].map( ( k ) => corners[ c + k ] - corners[ a + k ] );
	return Math.max( 1e-16, Math.hypot( e[ 1 ] * f[ 2 ] - e[ 2 ] * f[ 1 ], e[ 2 ] * f[ 0 ] - e[ 0 ] * f[ 2 ], e[ 0 ] * f[ 1 ] - e[ 1 ] * f[ 0 ] ) / 2 );

}

/** Grows or shrinks every stand-in about its middle. */
export function grown( m: Merged, by: number ): Float32Array {

	const out = m.corners.slice();
	for ( let t = 0; t < m.standin.length; t ++ ) {

		const k = m.standin[ t ];
		if ( k < 0 ) continue;
		for ( let q = 0; q < 3; q ++ ) for ( let a = 0; a < 3; a ++ ) {

			const o = m.index[ t * 3 + q ] * S + a, c = m.middles[ k * 3 + a ];
			out[ o ] = c + ( m.corners[ o ] - c ) * by;

		}

	}
	return out;

}
