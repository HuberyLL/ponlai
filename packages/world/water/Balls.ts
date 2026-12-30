// Which of very many balls a view may see. They are laid in an order in which those that follow each other lie near each other: a world of a hundred
// kilometres has a million pieces of river, and most of them are passed over by the thousand with one look at a ball round them all. Which are found
// is what a look at each would find.
import type { Vec } from '../maths.ts';

/** how many go into one of the next wider balls, and what is told of one: x, y, z, how far it reaches, how wide the widest in it looks */
const TOGETHER = 32, TOLD = 5;
/** a wider ball is wider than it need be by so much, metres: its numbers are rounded, and those in it are, too */
const SPARE = 0.5;
/** into so many places each way the ground under them all is parted to lay them in order, a power of two */
const PLACES = 4096;

/** The bits of a place's number with room for another's between them. */
const spread = ( v: number ): number => { let n = v; n = ( n | n << 8 ) & 0x00ff00ff; n = ( n | n << 4 ) & 0x0f0f0f0f; n = ( n | n << 2 ) & 0x33333333; return ( n | n << 1 ) & 0x55555555; };

export class Balls {

	/** the balls themselves, and level by level those that hold TOGETHER of the last */
	private readonly levels: Float32Array[] = [];
	/** which of those that were given lies at each place */
	private readonly own: Uint32Array;

	/** TOLD numbers each. One that reaches less far than not at all is never seen. */
	constructor( all: Float32Array ) {

		const count = all.length / TOLD, lo = [ Infinity, Infinity ], laid = new Float32Array( all.length );
		let side = 1;
		for ( let o = 0; o < all.length; o += TOLD ) for ( const a of [ 0, 1 ] ) lo[ a ] = Math.min( lo[ a ], all[ o + 2 * a ] );
		for ( let o = 0; o < all.length; o += TOLD ) side = Math.max( side, all[ o ] - lo[ 0 ], all[ o + 2 ] - lo[ 1 ] );
		const at = Uint32Array.from( { length: count }, ( _, k ) => { const [ i, j ] = [ 0, 1 ].map( ( a ) => Math.min( PLACES - 1, Math.floor( ( all[ k * TOLD + 2 * a ] - lo[ a ] ) / side * PLACES ) ) ); return spread( i ) + 2 * spread( j ); } );
		this.own = Uint32Array.from( { length: count }, ( _, k ) => k ).sort( ( a, b ) => at[ a ] - at[ b ] || a - b );
		this.own.forEach( ( k, n ) => laid.set( all.subarray( k * TOLD, ( k + 1 ) * TOLD ), n * TOLD ) );
		this.levels.push( laid );
		for ( let last: Float32Array = laid; last.length / TOLD > TOGETHER; ) this.levels.push( last = Balls.round( last ) );

	}

	private static round( of: Float32Array ): Float32Array {

		const count = of.length / TOLD, out = new Float32Array( Math.ceil( count / TOGETHER ) * TOLD );
		for ( let k = 0; k < out.length / TOLD; k ++ ) {

			const lo: Vec = [ Infinity, Infinity, Infinity ], hi: Vec = [ - Infinity, - Infinity, - Infinity ], own: number[] = [];
			for ( let o = k * TOGETHER * TOLD; o < Math.min( count, ( k + 1 ) * TOGETHER ) * TOLD; o += TOLD ) if ( of[ o + 3 ] >= 0 ) own.push( o );
			for ( const o of own ) for ( let a = 0; a < 3; a ++ ) { lo[ a ] = Math.min( lo[ a ], of[ o + a ] ); hi[ a ] = Math.max( hi[ a ], of[ o + a ] ); }
			const [ x, y, z ] = lo.map( ( v, a ) => ( v + hi[ a ] ) / 2 );
			let far = 0, wide = 0;
			for ( const o of own ) { far = Math.max( far, Math.hypot( of[ o ] - x, of[ o + 1 ] - y, of[ o + 2 ] - z ) + of[ o + 3 ] + SPARE ); wide = Math.max( wide, of[ o + 4 ] ); }
			out.set( own.length ? [ x, y, z, far, wide ] : [ 0, 0, 0, - 1e9, 0 ], k * TOLD );

		}
		return out;

	}

	/** Puts the numbers of those that are seen into `list`, from `to` on, and gives where it ends. `planes`: maths.ts `planesOf`; `least`: how wide one looks at the least, for each metre that it is from the eye. */
	find( planes: Float32Array, eye: Vec, least: number, list: Uint32Array, to: number ): number {

		const { levels, own } = this, [ ex, ey, ez ] = eye, look = ( level: number, from: number, end: number ): void => {

			const of = levels[ level ];
			next: for ( let k = from; k < end; k ++ ) {

				// ( most are too far off: that is asked first )
				const o = k * TOLD, x = of[ o ], y = of[ o + 1 ], z = of[ o + 2 ], far = of[ o + 3 ], most = of[ o + 4 ] / least + far, dx = x - ex, dy = y - ey, dz = z - ez;
				if ( most < 0 || dx * dx + dy * dy + dz * dz > most * most ) continue;
				for ( let p = 0; p < 24; p += 4 ) if ( ! ( planes[ p ] * x + planes[ p + 1 ] * y + planes[ p + 2 ] * z + planes[ p + 3 ] > - far ) ) continue next;
				if ( level ) look( level - 1, k * TOGETHER, Math.min( levels[ level - 1 ].length / TOLD, ( k + 1 ) * TOGETHER ) ); else list[ to ++ ] = own[ k ];

			}

		};
		look( levels.length - 1, 0, levels[ levels.length - 1 ].length / TOLD );
		return to;

	}

}
