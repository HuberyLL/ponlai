// Puts the first level of a world together from those of its lands.
import type { Chart, Recipe } from './types.ts';
import type { Grown } from './lands.ts';
import { newChart } from './chart.ts';

/** Puts the first level of a world together from its lands', one after another; `memory` gives the arrays that it is to lie in. `of` tells each cell's land. Of a land that is not given there is only the bottom of the sea; and with `square` there is no more of the world than that: its first cell and how many it is wide. */
export function joinLands( { size, start, levels: [ { cell } ] }: Recipe, many: number, land: ( k: number ) => Grown | null, memory: ( bytes: number ) => ArrayBufferLike = ( bytes ) => new ArrayBuffer( bytes ), square: [ number, number, number ] | null = null ): { chart: Chart; parts: Int32Array; of: Uint8Array } {

	const [ i0, j0, w ] = square ?? [ - size / cell / 2, - size / cell / 2, Math.round( size / cell ) ], n = w * w, numbers = (): Float64Array => new Float64Array( memory( n * 8 ) as ArrayBuffer ), bytes = (): Uint8Array => new Uint8Array( memory( n ) as ArrayBuffer ), whole = (): Int32Array => new Int32Array( memory( n * 4 ) as ArrayBuffer );
	// ( what only the growing itself needs is left out )
	const chart: Chart = { ...newChart( cell, i0, j0, 0, 0 ), w, h: w, rock: numbers(), flow: numbers(), pool: numbers(), loose: numbers(), fixed: bytes(), sinks: bytes(), to: whole(), part: whole() }, parts = whole(), of = bytes();
	chart.rock.fill( start );
	chart.pool.fill( - Infinity );
	const names = [ 'rock', 'flow', 'pool', 'loose', 'fixed', 'sinks' ] as const, first = new Map<number, number>();
	for ( let k = 0; k < many; k ++ ) {

		const grown = land( k );
		if ( ! grown ) continue;
		const { chart: c, parts: own, owns } = grown, di = c.i0 - chart.i0, dj = c.j0 - chart.j0, over = ( q: number ): number => ( Math.floor( q / c.w ) + dj ) * w + q % c.w + di;
		while ( chart.laid.length < c.laid.length ) {

			// ( where a land knows nothing of a layer, none of it lies )
			const { kind, loose } = c.laid[ chart.laid.length ], floor = new Float32Array( memory( n * 4 ) as ArrayBuffer );
			for ( let q = 0; q < n; q ++ ) if ( of[ q ] < k ) floor[ q ] = chart.rock[ q ];
			chart.laid.push( { kind, floor, loose } );

		}
		c.laid.forEach( ( l, q ) => { if ( l.kind !== chart.laid[ q ].kind ) throw new Error( `two lands have ${ l.kind } and ${ chart.laid[ q ].kind } laid in another order` ); } );
		first.clear();
		for ( let q = 0; q < owns.length; q ++ ) if ( owns[ q ] ) {

			const o = over( q );
			of[ o ] = k;
			for ( const name of names ) chart[ name ][ o ] = c[ name ][ q ];
			// ( water that leaves a land leaves the world )
			chart.to[ o ] = owns[ c.to[ q ] ] ? over( c.to[ q ] ) : o;
			// ( a part is called by a cell of its own land, or two lands would have one between them )
			const p = own[ q ];
			if ( p < 0 ) { parts[ o ] = p; } else if ( owns[ p ] ) parts[ o ] = over( p ); else { if ( ! first.has( p ) ) first.set( p, o ); parts[ o ] = first.get( p )!; }
			chart.laid.forEach( ( l, a ) => { l.floor[ o ] = c.laid[ a ]?.floor[ q ] ?? c.rock[ q ]; } );

		}
		for ( const { line } of c.hollows ) chart.hollows.push( { id: chart.hollows.length, line } );
		chart.bowls.push( ...c.bowls );

	}
	return { chart, parts, of };

}
