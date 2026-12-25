// The bed as the water's surface feels it. What lies on the bed reaches up to the surface only as 1 / cosh( k h ), so stones much smaller than
// the depth do not (Kajiura, Bull. Earthq. Res. Inst. 41, 1963); one layer of water (shore.wgsl) knows nothing of that and would lift every
// stone's shape into short waves that cannot run away. So the bed is smoothed over as much as the water is deep.

/** How far a bed is smoothed over, metres of depth; between two of them it is blended. */
const WIDE = [ 0, 0.15, 0.3, 0.6, 1.2, 2.4, 4.8, 9.6 ] as const;

/** Turns each line of n numbers (a power of two) into the waves it is made of, or, with the two parts in each other's place, n times back. */
function lines( re: Float64Array, im: Float64Array, n: number ): void {

	const cos = Float64Array.from( { length: n / 2 }, ( _, i ) => Math.cos( 2 * Math.PI * i / n ) ), sin = Float64Array.from( { length: n / 2 }, ( _, i ) => Math.sin( 2 * Math.PI * i / n ) ), turned = new Uint32Array( n );
	for ( let i = 1; i < n; i ++ ) turned[ i ] = turned[ i >> 1 ] >> 1 | ( i & 1 ? n >> 1 : 0 );
	for ( let at = 0; at < re.length; at += n ) {

		for ( let i = 0; i < n; i ++ ) {

			const j = turned[ i ];
			if ( j <= i ) continue;
			const x = re[ at + i ], y = im[ at + i ];
			re[ at + i ] = re[ at + j ];
			im[ at + i ] = im[ at + j ];
			re[ at + j ] = x;
			im[ at + j ] = y;

		}
		for ( let half = 1, step = n / 2; half < n; half *= 2, step /= 2 ) for ( let i = 0; i < n; i += 2 * half ) for ( let k = 0, a = at + i, b = a + half; k < half; k ++, a ++, b ++ ) {

			const c = cos[ k * step ], s = sin[ k * step ], x = re[ b ] * c + im[ b ] * s, y = im[ b ] * c - re[ b ] * s;
			re[ b ] = re[ a ] - x;
			im[ b ] = im[ a ] - y;
			re[ a ] += x;
			im[ a ] += y;

		}

	}

}

/** Rows for columns. */
function turned( from: Float64Array, width: number, height: number ): Float64Array {

	const to = new Float64Array( from.length );
	for ( let y = 0; y < height; y ++ ) for ( let x = 0; x < width; x ++ ) to[ x * height + y ] = from[ y * width + x ];
	return to;

}

const powerOver = ( n: number ) => 2 ** Math.ceil( Math.log2( n ) );
/** Of a line that is drawn out past both its ends, which of its own places stands where. */
const kept = ( i: number, own: number, all: number ) => i < own ? i : i < ( own + all ) / 2 ? own - 1 : 0;

/** `bed`: heights over the still water, row by row; `much`: how many times the depth it is smoothed over, 0 leaves it as it is. */
export function felt( bed: Float32Array, [ columns, rows ]: readonly [ number, number ], cell: number, much = 1 ): Float32Array {

	const deepest = - bed.reduce( ( a, b ) => Math.min( a, b ), 0 ), out = Float32Array.from( bed );
	if ( much === 0 || deepest === 0 ) return out;
	const rim = 2.5 * Math.min( deepest, 8 ) / cell, width = powerOver( columns + 2 * rim ), height = powerOver( rows + 2 * rim );
	let re: Float64Array = new Float64Array( width * height ), im: Float64Array = new Float64Array( width * height );
	for ( let y = 0; y < height; y ++ ) for ( let x = 0; x < width; x ++ ) re[ y * width + x ] = bed[ kept( y, rows, height ) * columns + kept( x, columns, width ) ];
	lines( re, im, width );
	[ re, im ] = [ turned( re, width, height ), turned( im, width, height ) ];
	lines( re, im, height );

	// How far along WIDE each cell lies, and the sum of what it takes of each.
	const along = ( deep: number ) => {

		const next = WIDE.findIndex( ( q ) => q > deep );
		return next < 0 ? WIDE.length - 1 : next - 1 + ( deep - WIDE[ next - 1 ] ) / ( WIDE[ next ] - WIDE[ next - 1 ] );

	}, lies = Float64Array.from( bed, ( z ) => along( Math.max( - z, 0 ) * much ) ), sum = Float64Array.from( bed, ( z, i ) => z * Math.max( 1 - lies[ i ], 0 ) ), most = along( deepest * much );
	const signed = ( i: number, n: number ) => 2 * Math.PI * ( i < n / 2 ? i : i - n ) / ( n * cell );
	// (two smooth beds at once: each is a real field, so one can be the other's second part)
	for ( let one = 1; one < WIDE.length && one < most + 1; one += 2 ) {

		const a = WIDE[ one ], b = WIDE[ one + 1 ] ?? 0;
		let u: Float64Array = new Float64Array( re.length ), v: Float64Array = new Float64Array( re.length );
		for ( let x = 0, at = 0; x < width; x ++ ) for ( let y = 0; y < height; y ++, at ++ ) {

			const k = Math.hypot( signed( x, width ), signed( y, height ) ), p = 1 / Math.cosh( Math.min( k * a, 50 ) ), q = b > 0 ? 1 / Math.cosh( Math.min( k * b, 50 ) ) : 0;
			u[ at ] = re[ at ] * p - im[ at ] * q;
			v[ at ] = im[ at ] * p + re[ at ] * q;

		}
		lines( v, u, height );
		[ u, v ] = [ turned( u, height, width ), turned( v, height, width ) ];
		lines( v, u, width );
		for ( let y = 0, i = 0; y < rows; y ++ ) for ( let x = 0; x < columns; x ++, i ++ ) {

			const at = y * width + x;
			sum[ i ] += ( u[ at ] * Math.max( 1 - Math.abs( lies[ i ] - one ), 0 ) + v[ at ] * Math.max( 1 - Math.abs( lies[ i ] - one - 1 ), 0 ) ) / ( width * height );

		}

	}
	// (a gap between rocks stays water)
	for ( let i = 0; i < out.length; i ++ ) if ( bed[ i ] < 0 ) out[ i ] = Math.min( sum[ i ], 0.4 * bed[ i ] );
	return out;

}
