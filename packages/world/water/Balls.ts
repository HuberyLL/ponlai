// Which of very many balls a view may see. They are laid in an order in which those that follow each other lie near each other: a world of a hundred
// kilometres has a million pieces of river, and most of them are passed over by the thousand with one look at a ball round them all. And they are
// not looked for with every picture: what is found holds for an eye that has gone on and turned a little, too ( `Roomy` ).
import type { Vec } from '../maths.ts';

/** how many go into one of the next wider balls, and what is told of one: x, y, z, how far it reaches, how wide the widest in it looks */
const TOGETHER = 32, TOLD = 5;
/** a wider ball is wider than it need be by so much, metres: its numbers are rounded, and those in it are, too */
const SPARE = 0.5;
/** into so many places each way the ground under them all is parted to lay them in order, a power of two */
const PLACES = 4096;

/** The bits of a place's number with room for another's between them. */
const spread = ( v: number ): number => { let n = v; n = ( n | n << 8 ) & 0x00ff00ff; n = ( n | n << 4 ) & 0x0f0f0f0f; n = ( n | n << 2 ) & 0x33333333; return ( n | n << 1 ) & 0x55555555; };

/** there is room for so many more pictures of an eye that goes and turns as it does; but never for less nor for more than so much, metres, and as far as a direction moves */
const PICTURES = 8, GOES = [ 4, 96 ], TURNS = [ 0.01, 0.12 ];

/** How far an eye may go and turn until it has to be looked again: nothing is missing for as long, and a little is there that is out of sight. */
export class Roomy {

	/** how far it may go, metres, and how far any direction may turn */
	goes = - 1;
	turns = 0;
	private from: Vec = [ 0, 0, 0 ];
	private last: Vec = [ 0, 0, 0 ];
	private readonly planes = new Float32Array( 24 );
	private readonly before = new Float32Array( 24 );
	private fine = 0;

	/** Whether what was found still holds for this picture. If not, it has to be looked for again, with room for `goes` and `turns`. `fine`: how many pixels a metre is at a metre's distance. */
	holds( planes: Float32Array, eye: Vec, fine: number ): boolean {

		const went = gone( eye, this.last ), turned = turn( planes, this.before ), as = Math.abs( fine / this.fine - 1 ) < 1e-3;
		this.last = [ ...eye ];
		this.before.set( planes );
		if ( as && gone( eye, this.from ) <= this.goes && turn( planes, this.planes ) <= this.turns ) return true;
		this.goes = within( PICTURES * went, GOES );
		this.turns = within( PICTURES * turned, TURNS );
		this.from = [ ...eye ];
		this.planes.set( planes );
		this.fine = fine;
		return false;

	}

}

const gone = ( a: Vec, b: Vec ): number => Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ), within = ( v: number, [ least, most ]: number[] ): number => Math.min( Math.max( v, least ), most );

/** How far the way that one of the planes faces has moved at the most. */
function turn( a: Float32Array, b: Float32Array ): number {

	let most = 0;
	for ( let p = 0; p < 24; p += 4 ) most = Math.max( most, Math.hypot( a[ p ] - b[ p ], a[ p + 1 ] - b[ p + 1 ], a[ p + 2 ] - b[ p + 2 ] ) );
	return most;

}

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

	/**
	 * Puts the numbers of those that are seen into `list`, from `to` on, and gives where it ends. `planes`: maths.ts `planesOf`; `least`: how wide one looks at the least, for each metre that it is from the eye;
	 * `room`: those, too, that are seen once the eye has gone and turned so far.
	 */
	find( planes: Float32Array, eye: Vec, least: number, room: Roomy, list: Uint32Array, to: number ): number {

		const { levels, own } = this, [ ex, ey, ez ] = eye, { goes, turns } = room, look = ( level: number, from: number, end: number ): void => {

			const of = levels[ level ];
			next: for ( let k = from; k < end; k ++ ) {

				// ( most are too far off: that is asked first )
				const o = k * TOLD, x = of[ o ], y = of[ o + 1 ], z = of[ o + 2 ], far = of[ o + 3 ], reach = far + goes, most = of[ o + 4 ] / least + reach, dx = x - ex, dy = y - ey, dz = z - ez, away = dx * dx + dy * dy + dz * dz;
				if ( far < 0 || away > most * most ) continue;
				// ( where a plane turns by so much, what lies twice as far off comes twice as far towards it )
				const out = - reach - turns * ( Math.sqrt( away ) + far );
				for ( let p = 0; p < 24; p += 4 ) if ( ! ( planes[ p ] * x + planes[ p + 1 ] * y + planes[ p + 2 ] * z + planes[ p + 3 ] > out ) ) continue next;
				if ( level ) look( level - 1, k * TOGETHER, Math.min( levels[ level - 1 ].length / TOLD, ( k + 1 ) * TOGETHER ) ); else list[ to ++ ] = own[ k ];

			}

		};
		look( levels.length - 1, 0, levels[ levels.length - 1 ].length / TOLD );
		return to;

	}

}
