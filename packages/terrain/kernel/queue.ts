// A queue of cells that gives back the one with the smallest key first; of equal keys the lower cell,
// so that the order is the same on every machine. A key must not change while its cell waits.
//
// A land has millions of cells, and a heap of them all is far larger than what a processor has at hand. So the keys of a wide
// chart, heights in metres, are sorted into steps first, and only the cells of the step that it is at lie in a heap.
export interface Queue { push( k: number ): void; pop(): number; size(): number; clear(): void }

/** how high a step is, how many there are and how high the lowest begins, metres: what is beyond them lies in the first or the last */
const STEP = 0.25, STEPS = 2 ** 17, LOWEST = - 12000;
/** a chart of fewer cells has a single step, and all of it lies in the heap */
const MANY = 2 ** 17;

export function newQueue( key: Float64Array ): Queue {

	const steps = key.length < MANY ? 1 : STEPS, first = new Int32Array( steps ).fill( - 1 ), after = new Int32Array( steps > 1 ? key.length : 0 );
	/** the heap: cells, and their keys beside them */
	let cells = new Int32Array( 1024 ), keys = new Float64Array( 1024 ), len = 0, at = 0, all = 0;
	const add = ( k: number, y: number ): void => {

		if ( ++ len === cells.length ) {

			const more = new Int32Array( 2 * len ), wide = new Float64Array( 2 * len );
			more.set( cells ); wide.set( keys );
			cells = more; keys = wide;

		}
		let c = len;
		while ( c > 1 ) {

			const q = c >> 1, v = keys[ q ];
			if ( ! ( y < v || ( y === v && k < cells[ q ] ) ) ) break;
			cells[ c ] = cells[ q ]; keys[ c ] = v;
			c = q;

		}
		cells[ c ] = k; keys[ c ] = y;

	};
	return {
		size: () => all,
		clear() {

			first.fill( - 1 );
			len = at = all = 0;

		},
		push( k ) {

			const y = key[ k ];
			all ++;
			if ( steps === 1 ) return add( k, y );
			const s = Math.min( steps - 1, Math.max( 0, Math.floor( ( y - LOWEST ) / STEP ) ) );
			// ( while the heap is empty it can begin at any step that none of those that wait lies under )
			if ( ! len && ( s <= at || all === 1 ) ) at = s - 1;
			if ( s <= at ) return add( k, y );
			after[ k ] = first[ s ];
			first[ s ] = k;

		},
		pop() {

			while ( ! len ) {

				for ( let k = first[ ++ at ]; k >= 0; k = after[ k ] ) add( k, key[ k ] );
				first[ at ] = - 1;

			}
			all --;
			const top = cells[ 1 ], k = cells[ len ], y = keys[ len -- ];
			let c = 1;
			while ( c * 2 <= len ) {

				let q = c * 2;
				if ( q < len && ( keys[ q + 1 ] < keys[ q ] || ( keys[ q + 1 ] === keys[ q ] && cells[ q + 1 ] < cells[ q ] ) ) ) q ++;
				if ( ! ( keys[ q ] < y || ( keys[ q ] === y && cells[ q ] < k ) ) ) break;
				cells[ c ] = cells[ q ]; keys[ c ] = keys[ q ];
				c = q;

			}
			cells[ c ] = k; keys[ c ] = y;
			return top;

		},
	};

}
