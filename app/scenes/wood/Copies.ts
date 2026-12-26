// Which copies of a thing stand in a part of the world, told in a moment however many there are.
//
// They are put in order along a line that fills the land (Morton's), so that neighbours lie together, and
// over them stands a tree of boxes. What a view needs are then a few runs of the order, and the copies
// themselves lie on the graphics card for good.
/** So few copies are not told apart any more, nor those in a square so wide, metres. */
const FEW = 12, NARROW = 1;
/** Runs so close to each other are drawn as one. */
const GAP = 3;
/** Squares from the land's middle to its end, each way. */
const HALF = 2 ** 15;

const spread = ( n: number ): number => {

	let v = n & 0xffff;
	v = ( v | v << 8 ) & 0x00ff00ff;
	v = ( v | v << 4 ) & 0x0f0f0f0f;
	v = ( v | v << 2 ) & 0x33333333;
	return ( v | v << 1 ) & 0x55555555;

};

export class Copies {

	/** the copies' numbers in the order they lie in */
	readonly order: Uint32Array;
	/** the boxes from the root down, each before those within it: its corners, its first copy and how many, and the box to go on with when it is left out */
	private readonly boxes: Float32Array;
	private readonly runs: Uint32Array;

	/** `spheres`: four numbers for each, its middle and how far it reaches from there. */
	constructor( spheres: Float32Array ) {

		const n = spheres.length / 4, keys = new Float64Array( n );
		for ( let i = 0; i < n; i ++ ) {

			const [ x, z ] = [ 0, 2 ].map( ( a ) => Math.min( 2 * HALF - 1, Math.max( 0, Math.floor( spheres[ i * 4 + a ] / NARROW ) + HALF ) ) );
			keys[ i ] = ( ( spread( x ) | spread( z ) << 1 ) >>> 0 ) * 2 ** 21 + i;

		}
		keys.sort();
		this.order = Uint32Array.from( keys, ( k ) => k % 2 ** 21 );
		const place = Float64Array.from( keys, ( k ) => Math.floor( k / 2 ** 21 ) ), boxes: number[] = [], runs: number[] = [];
		const box = ( first: number, end: number, bit: number ): void => {

			const own = runs.length / 3, corners = [ Infinity, Infinity, Infinity, - Infinity, - Infinity, - Infinity ];
			boxes.push( ...corners );
			runs.push( first, end - first, 0 );
			let half = first;
			let b = bit;
			// (down to the first bit in which they differ)
			if ( end - first > FEW ) for ( ; b >= 0 && ( half === first || half === end ); b -- ) {

				let lo = first, hi = end;
				while ( lo < hi ) {

					const middle = ( lo + hi ) >> 1;
					if ( Math.floor( place[ middle ] / 2 ** b ) % 2 === 0 ) lo = middle + 1;
					else hi = middle;

				}
				half = lo;

			}
			const parts = half > first && half < end ? [ [ first, half ], [ half, end ] ] as const : [];
			for ( const [ from, to ] of parts ) {

				const inner = runs.length / 3;
				box( from, to, b );
				for ( let a = 0; a < 3; a ++ ) {

					corners[ a ] = Math.min( corners[ a ], boxes[ inner * 6 + a ] );
					corners[ a + 3 ] = Math.max( corners[ a + 3 ], boxes[ inner * 6 + a + 3 ] );

				}

			}
			if ( parts.length === 0 ) for ( let k = first; k < end; k ++ ) for ( let a = 0; a < 3; a ++ ) {

				const at = this.order[ k ] * 4;
				corners[ a ] = Math.min( corners[ a ], spheres[ at + a ] - spheres[ at + 3 ] );
				corners[ a + 3 ] = Math.max( corners[ a + 3 ], spheres[ at + a ] + spheres[ at + 3 ] );

			}
			corners.forEach( ( c, a ) => boxes[ own * 6 + a ] = c );
			runs[ own * 3 + 2 ] = runs.length / 3;

		};
		if ( n > 0 ) box( 0, n, 31 );
		this.boxes = Float32Array.from( boxes );
		this.runs = Uint32Array.from( runs );

	}

	/** Adds the runs of those that reach into all the half spaces, four numbers each, and a few round them, to a list: first, and how many. */
	within( planes: Float64Array, out: number[] ): void {

		const { boxes, runs } = this, all = runs.length / 3, many = planes.length;
		let i = 0, last = - 1;
		while ( i < all ) {

			const o = i * 6;
			let inside = true, out_ = false;
			for ( let p = 0; p < many; p += 4 ) {

				const a = planes[ p ], b = planes[ p + 1 ], c = planes[ p + 2 ], d = planes[ p + 3 ];
				const middle = ( a * ( boxes[ o ] + boxes[ o + 3 ] ) + b * ( boxes[ o + 1 ] + boxes[ o + 4 ] ) + c * ( boxes[ o + 2 ] + boxes[ o + 5 ] ) ) / 2 + d;
				const wide = ( Math.abs( a ) * ( boxes[ o + 3 ] - boxes[ o ] ) + Math.abs( b ) * ( boxes[ o + 4 ] - boxes[ o + 1 ] ) + Math.abs( c ) * ( boxes[ o + 5 ] - boxes[ o + 2 ] ) ) / 2;
				if ( middle < - wide ) { out_ = true; break; }
				if ( middle < wide ) inside = false;

			}
			const past = runs[ i * 3 + 2 ];
			if ( ! out_ && ! inside && past > i + 1 ) { i ++; continue; }
			if ( ! out_ ) {

				const first = runs[ i * 3 ], count = runs[ i * 3 + 1 ];
				if ( last >= 0 && first - ( out[ last ] + out[ last + 1 ] ) <= GAP ) out[ last + 1 ] = first + count - out[ last ];
				else {

					last = out.length;
					out.push( first, count );

				}

			}
			i = past;

		}

	}

}
