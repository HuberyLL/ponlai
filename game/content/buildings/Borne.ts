// Which pieces of a ruin the ground still carries.
//
// Every piece is a box that lies as the piece does. What stands on the ground stands, and so does what touches
// from above or from beside something that stands; what is nailed, bound or walled in may hang under it too. How
// near two have to come is measured between the boxes themselves, so that neither a wide joint nor a stone that
// lies askew decides it by chance.

import type { PieceLine, BuildingVec as Vec } from '../../../packages/render/building.ts';

export interface Block { middle: Vec; dirs: readonly Vec[]; half: Vec; low: Vec; high: Vec; /** how near what holds it has to come, metres */ near: number; /** may hang under what holds it */ hangs: boolean }

const CELL = 0.6, dot = ( a: Vec, b: Vec ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ], cross = ( a: Vec, b: Vec ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];

/** The box of a piece that goes from low to high in its own directions. */
export function blockOf( { at, x, y }: PieceLine, { low, high }: { low: Vec; high: Vec }, near: number, hangs: boolean ): Block {

	const size = Math.hypot( ...x ) || 1, u = x.map( ( v ) => v / size ) as Vec, v = y.map( ( w ) => w / size ) as Vec, dirs = [ u, v, cross( u, v ) ], half = low.map( ( a, k ) => ( high[ k ] - a ) / 2 * size ) as Vec;
	const middle = at.map( ( a, i ) => dirs.reduce( ( s, d, k ) => s + d[ i ] * ( high[ k ] + low[ k ] ) / 2 * size, a ) ) as Vec, reach = at.map( ( _, i ) => dirs.reduce( ( s, d, k ) => s + Math.abs( d[ i ] ) * half[ k ], 0 ) );
	return { middle, dirs, half, low: middle.map( ( a, i ) => a - reach[ i ] ) as Vec, high: middle.map( ( a, i ) => a + reach[ i ] ) as Vec, near, hangs };

}

/** How far a place lies from a block. */
export const apart = ( { middle, dirs, half }: Block, [ x, y, z ]: Vec ): number => Math.hypot( ...dirs.map( ( d, k ) => Math.max( 0, Math.abs( dot( d, [ x - middle[ 0 ], y - middle[ 1 ], z - middle[ 2 ] ] ) ) - half[ k ] ) ) );

/** Whether two of them come as near as that: there is no direction in which more room lies between them. */
function touch( a: Block, b: Block, near: number ): boolean {

	for ( let i = 0; i < 3; i ++ ) if ( a.low[ i ] - b.high[ i ] > near || b.low[ i ] - a.high[ i ] > near ) return false;
	const d = a.middle.map( ( v, i ) => b.middle[ i ] - v ) as Vec, meets = ( n: Vec ): boolean => {

		const l = Math.hypot( n[ 0 ], n[ 1 ], n[ 2 ] );
		if ( l < 1e-3 ) return true;
		let room = near * l;
		for ( let k = 0; k < 3; k ++ ) room += Math.abs( dot( n, a.dirs[ k ] ) ) * a.half[ k ] + Math.abs( dot( n, b.dirs[ k ] ) ) * b.half[ k ];
		return Math.abs( dot( d, n ) ) <= room;

	};
	for ( let k = 0; k < 3; k ++ ) if ( ! meets( a.dirs[ k ] ) || ! meets( b.dirs[ k ] ) ) return false;
	for ( let k = 0; k < 3; k ++ ) for ( let l = 0; l < 3; l ++ ) if ( ! meets( cross( a.dirs[ k ], b.dirs[ l ] ) ) ) return false;
	return true;

}

/** Which of the blocks are carried, given those that lie on the ground or on what outlasts all. */
export function borne( blocks: readonly Block[], founded: ( b: Block ) => boolean ): boolean[] {

	const grid = new Map<number, number[]>(), up = blocks.map( founded ), open: number[] = [], widest = blocks.reduce( ( m, b ) => Math.max( m, b.near ), 0 );
	const each = ( { low, high }: Block, more: number, use: ( cell: number ) => void ): void => {

		const [ a, b ] = [ low, high ].map( ( v, s ) => v.map( ( q ) => Math.floor( ( q + ( s ? more : - more ) ) / CELL ) ) );
		for ( let i = a[ 0 ]; i <= b[ 0 ]; i ++ ) for ( let j = a[ 1 ]; j <= b[ 1 ]; j ++ ) for ( let k = a[ 2 ]; k <= b[ 2 ]; k ++ ) use( ( i + 4096 ) * 67108864 + ( j + 4096 ) * 8192 + k + 4096 );

	};
	blocks.forEach( ( b, i ) => { if ( up[ i ] ) open.push( i ); else each( b, 0, ( c ) => { const of = grid.get( c ); if ( of ) of.push( i ); else grid.set( c, [ i ] ); } ); } );
	for ( let i = open.pop(); i !== undefined; i = open.pop() ) {

		const by = blocks[ i ];
		each( by, widest, ( c ) => {

			const of = grid.get( c );
			if ( ! of ) return;
			for ( let n = of.length - 1; n >= 0; n -- ) {

				const k = of[ n ], b = blocks[ k ];
				if ( ! up[ k ] && ( b.hangs || b.high[ 1 ] > by.low[ 1 ] + 0.02 ) && touch( by, b, b.near ) ) { up[ k ] = true; open.push( k ); }
				// ( what stands need not be asked for again )
				if ( up[ k ] ) { of[ n ] = of[ of.length - 1 ]; of.pop(); }

			}

		} );

	}
	return up;

}
