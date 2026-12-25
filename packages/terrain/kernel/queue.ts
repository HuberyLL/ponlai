// A queue of cells that gives back the one with the smallest key first; of equal keys the lower cell,
// so that the order is the same on every machine. A key must not change while its cell waits.
export interface Queue { push( k: number ): void; pop(): number; size(): number; clear(): void }

export function newQueue( key: Float64Array ): Queue {

	const heap = new Int32Array( key.length + 1 );
	let len = 0;
	const less = ( a: number, b: number ): boolean => key[ a ] < key[ b ] || ( key[ a ] === key[ b ] && a < b );
	return {
		size: () => len,
		clear() {

			len = 0;

		},
		push( k ) {

			let c = ++ len;
			while ( c > 1 ) {

				const q = c >> 1;
				if ( ! less( k, heap[ q ] ) ) break;
				heap[ c ] = heap[ q ];
				c = q;

			}
			heap[ c ] = k;

		},
		pop() {

			const top = heap[ 1 ], last = heap[ len -- ];
			let c = 1;
			while ( c * 2 <= len ) {

				let q = c * 2;
				if ( q < len && less( heap[ q + 1 ], heap[ q ] ) ) q ++;
				if ( ! less( heap[ q ], last ) ) break;
				heap[ c ] = heap[ q ];
				c = q;

			}
			heap[ c ] = last;
			return top;

		},
	};

}
