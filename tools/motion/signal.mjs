// What the library's build does with a signal along the frames of a take (tools/motion/README.md).

/** frames a second of every take once it is read */
export const FPS = 30;

/** A second-order Butterworth low-pass, forward and backward, of a signal's columns, in place. */
export function lowPass( x, width, count, cutoff, rate ) {

	if ( ! ( cutoff > 0 ) || count < 4 ) return;
	// (each pass takes its half of the attenuation at the cut-off)
	const c = Math.tan( Math.PI * cutoff / rate ) / ( Math.SQRT2 - 1 ) ** 0.25, a = c * c, d = 1 + Math.SQRT2 * c + a;
	const b0 = a / d, b1 = 2 * b0, a1 = 2 * ( a - 1 ) / d, a2 = ( 1 - Math.SQRT2 * c + a ) / d;
	const pad = Math.min( count - 1, Math.ceil( rate / cutoff ) );
	const line = new Float64Array( count + 2 * pad );
	for ( let k = 0; k < width; k ++ ) {

		// the ends carried on by their point reflections, so the filter starts settled
		const first = x[ k ], last = x[ ( count - 1 ) * width + k ];
		for ( let i = 0; i < pad; i ++ ) {

			line[ i ] = 2 * first - x[ ( pad - i ) * width + k ];
			line[ pad + count + i ] = 2 * last - x[ ( count - 2 - i ) * width + k ];

		}
		for ( let i = 0; i < count; i ++ ) line[ pad + i ] = x[ i * width + k ];
		for ( let pass = 0; pass < 2; pass ++ ) {

			let x1 = line[ 0 ], x2 = x1, y1 = x1, y2 = x1;
			for ( let i = 0; i < line.length; i ++ ) {

				const v = line[ i ], y = b0 * v + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2;
				x2 = x1;
				x1 = v;
				y2 = y1;
				y1 = y;
				line[ i ] = y;

			}
			line.reverse();

		}
		for ( let i = 0; i < count; i ++ ) x[ i * width + k ] = line[ pad + i ];

	}

}
