// Round parts that have grown into one another: a great root and the stem it leaves, two roots that
// cross.
//
// Each part is still written by itself, with its own surface. Where two come near each other both
// lie on the one skin that runs over them all and fills the hollow between them; what stands on the
// skin of one, its scales or its cords, stands there among the other's, and past the middle between
// them each goes back to its own round body, under the other. So no edge shows where one goes into
// the other.
import { smoothstep } from '../../util/noise.ts';
import type { Vec } from './Axis.ts';

/** so many pieces of a line share the ball that tells whether they are near */
const RUN = 6;
/** how far to either side of the middle between two parts both still lie on the common skin, and how far out of its own body one goes for it at most, as shares of the thinner one's radius */
const AMONG = 0.32, REACH = 0.75;
/** how deep the creases of a part may be, as a share of its radius: what lies deeper under it is not seen */
const CREASE = 0.3;
/** a point this near the skin lies on it, metres */
const CLOSE = 0.0008;

interface Run { body: number; x: number; y: number; z: number; r: number; from: number; to: number }

export class Fused {

	/** each piece of a line: its first end and its radius there, the way to its second end, and the change of the radius */
	private readonly piece: number[] = [];
	private readonly runs: Run[] = [];
	private readonly away: number[] = [];
	private readonly thick: number[] = [];
	private readonly found: number[] = [];

	/** how wide the hollow between two is filled, as a share of the thinner one's radius */
	private readonly hollow: number;

	constructor( hollow: number ) {

		this.hollow = hollow;

	}

	/** One more part: the points of its line and its radius at each, metres. Returns its number. */
	add( points: readonly Vec[], radius: ( i: number ) => number ): number {

		const body = this.away.length, { piece } = this, all = points.length - 1;
		this.away.push( Infinity );
		this.thick.push( 0 );
		for ( let i = 0; i < all; i += RUN ) {

			const from = piece.length, last = Math.min( all, i + RUN );
			for ( let k = i; k < last; k ++ ) {

				const a = points[ k ], b = points[ k + 1 ], r = radius( k );
				piece.push( a[ 0 ], a[ 1 ], a[ 2 ], r, b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ], radius( k + 1 ) - r );

			}
			const a = points[ i ], b = points[ last ], x = ( a[ 0 ] + b[ 0 ] ) / 2, y = ( a[ 1 ] + b[ 1 ] ) / 2, z = ( a[ 2 ] + b[ 2 ] ) / 2;
			let r = 0;
			for ( let k = i; k <= last; k ++ ) r = Math.max( r, Math.hypot( points[ k ][ 0 ] - x, points[ k ][ 1 ] - y, points[ k ][ 2 ] - z ) + radius( k ) );
			this.runs.push( { body, x, y, z, r, from, to: piece.length } );

		}
		return body;

	}

	/** How far a point lies outside the skin over those of `near`, metres, below 0 inside. */
	private outside( x: number, y: number, z: number, near: readonly Run[] ): number {

		const { piece, away, thick, found } = this;
		found.length = 0;
		for ( const q of near ) {

			const best = away[ q.body ];
			// (what lies farther off than the widest hollow has no part in it)
			if ( Math.hypot( x - q.x, y - q.y, z - q.z ) - q.r > Math.min( best, 1 ) ) continue;
			for ( let k = q.from; k < q.to; k += 8 ) {

				const px = x - piece[ k ], py = y - piece[ k + 1 ], pz = z - piece[ k + 2 ], bx = piece[ k + 4 ], by = piece[ k + 5 ], bz = piece[ k + 6 ];
				const t = Math.max( 0, Math.min( 1, ( px * bx + py * by + pz * bz ) / ( bx * bx + by * by + bz * bz || 1 ) ) ), r = piece[ k + 3 ] + t * piece[ k + 7 ];
				const d = Math.hypot( px - t * bx, py - t * by, pz - t * bz ) - r;
				if ( d >= away[ q.body ] ) continue;
				if ( away[ q.body ] === Infinity ) found.push( q.body );
				away[ q.body ] = d;
				thick[ q.body ] = r;

			}

		}
		found.sort( ( a, b ) => away[ a ] - away[ b ] );
		let f = Infinity, thin = Infinity;
		for ( const body of found ) {

			const d = away[ body ];
			thin = Math.min( thin, thick[ body ] );
			const wide = this.hollow * thin, h = f === Infinity ? 0 : Math.max( 0, 1 - Math.abs( f - d ) / wide );
			f = Math.min( f, d ) - h * h * wide / 4;

		}
		return f;

	}

	/** Moves the points of a part's grid, which lie on its own round body, out to the common skin, each along its ray from the line (`middle` gives that at a row). Past the middle between it and another they go back to its own body, and so under the other. Returns for each how much the place is the part's own (1 all of it, 0.5 on the middle, 0 all the other's), and whether it shows: what does not lies deeper than the other's creases. */
	lay( points: Vec[], rows: number, sides: number, middle: ( row: number ) => Vec, body: number ): { own: Float32Array; shown: Uint8Array } {

		const m = sides + 1, own = new Float32Array( points.length ).fill( 1 ), shown = new Uint8Array( points.length ).fill( 1 ), { away, thick, found, runs } = this;
		let f = 0, lead = 0, thin = 0, over = 0;
		/** what a point's place against them all is: how far outside the skin (`f`), how much farther from the part than from the nearest other (`lead`), the radius of the thinner of the two and of the other */
		const read = ( x: number, y: number, z: number, near: readonly Run[] ) => {

			f = this.outside( x, y, z, near );
			const other = found.find( ( b ) => b !== body );
			lead = other === undefined ? - Infinity : away[ body ] - away[ other ];
			over = other === undefined ? 0 : thick[ other ];
			thin = Math.min( thick[ body ], over );
			for ( const b of found ) away[ b ] = Infinity;

		};
		for ( let i = 0; i <= rows; i ++ ) {

			const [ cx, cy, cz ] = middle( i );
			let wide = 0;
			for ( let j = 0; j < sides; j ++ ) {

				const p = points[ i * m + j ];
				wide = Math.max( wide, Math.hypot( p[ 0 ] - cx, p[ 1 ] - cy, p[ 2 ] - cz ) );

			}
			const near = runs.filter( ( q ) => Math.hypot( cx - q.x, cy - q.y, cz - q.z ) < q.r + wide * ( 1 + this.hollow ) );
			if ( near.every( ( q ) => q.body === body ) ) continue;
			for ( let j = 0; j < sides; j ++ ) {

				const k = i * m + j, p = points[ k ], l = Math.hypot( p[ 0 ] - cx, p[ 1 ] - cy, p[ 2 ] - cz ) || 1, x = ( p[ 0 ] - cx ) / l, y = ( p[ 1 ] - cy ) / l, z = ( p[ 2 ] - cz ) / l;
				let s = l;
				for ( let step = 0; step < 16; step ++ ) {

					read( cx + s * x, cy + s * y, cz + s * z, near );
					const reach = l + REACH * this.hollow * thin;
					if ( f > - CLOSE || s >= reach ) break;
					s = Math.min( reach, s - f );

				}
				own[ k ] = Math.max( 0, Math.min( 1, 0.5 - 0.5 * lead / ( AMONG * thin || 1 ) ) );
				s += ( l - s ) * ( 1 - smoothstep( 0, 0.34, own[ k ] ) );
				points[ k ] = [ cx + s * x, cy + s * y, cz + s * z ];
				if ( own[ k ] > 0 ) continue;
				read( points[ k ][ 0 ], points[ k ][ 1 ], points[ k ][ 2 ], near );
				shown[ k ] = f > - CREASE * over ? 1 : 0;

			}
			const first = i * m, last = first + sides;
			points[ last ] = [ ...points[ first ] ];
			own[ last ] = own[ first ];
			shown[ last ] = shown[ first ];

		}
		return { own, shown };

	}

}
