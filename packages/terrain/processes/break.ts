// Breaking off: a mass of rock that rises alone above what is round it comes away, along its cracks
// and along the beds under it.
//
// Each is found from its highest block outwards and is no wider than `widest` blocks, so whether it
// breaks can be told from the ground near by, whatever area was asked for. Rock without cracks
// stays whole.
import type { Blocks, Ground, Piece, Process } from '../kernel/types.ts';
import { cellAt } from '../kernel/chart.ts';
import { beside } from '../kernel/ground.ts';
import { clamp, hash, mix } from '../kernel/maths.ts';

export interface BreakNumbers {
	/** the share of what could break that does */
	share: number;
	/** how many blocks it may be across, and how many it has at least */
	widest: number;
	least: number;
	/** how far it stands above the low ground at least, metres */
	tall: number;
	/** how far down from its top it breaks, as shares of that height: from, to */
	depth: [ number, number ];
	/** how much shorter it is at its rim than in the middle, as a share: 0 breaks along one level bed */
	taper: number;
}

interface Mass { from: number; level: number; blocks: number[] }

export function breakOff( n: BreakNumbers ): Process {

	return {
		name: 'break',
		// a mass and those that touch it, and the heap one would make
		reach: ( set ) => ( set.laws.fall ? 4 : 3 ) * n.widest * ( set.rock.cracks?.spacing ?? 0 ),
		act( g ) {

			const b = g.chart.blocks, c = g.set.rock.cracks, { seed } = g.set;
			if ( ! b || ! c ) return;
			const found: Mass[] = [], level = new Float64Array( b.top.length ).fill( Infinity ), of = new Int32Array( b.top.length ).fill( - 1 );
			for ( let q = 0; q < b.top.length; q ++ ) {

				const i = b.i0 + q % b.w, j = b.j0 + Math.floor( q / b.w );
				if ( ! b.stands[ q ] || hash( i, j, 60, seed ) >= n.share ) continue;
				const free = b.top[ q ] - lowUnder( g, i, j );
				if ( free < n.tall ) continue;
				const at = b.top[ q ] - free * mix( n.depth[ 0 ], n.depth[ 1 ], hash( i, j, 61, seed ) ), blocks = massAbove( b, q, at, n.widest );
				if ( blocks.length < n.least ) continue;
				found.push( { from: q, level: at, blocks } );
				// of two masses one of which is in the other, the larger breaks
				for ( const k of blocks ) if ( at < level[ k ] ) {

					level[ k ] = at;
					of[ k ] = q;

				}

			}
			for ( const m of found ) {

				const piece = m.blocks.every( ( k ) => of[ k ] === m.from ) && loosen( g, b, m, n );
				if ( piece ) g.pieces.push( piece );

			}

		},
	};

}

const spot = new Float64Array( 2 );

function lowUnder( g: Ground, i: number, j: number ): number {

	g.set.rock.cracks!.centre( i, j, spot );
	return g.chart.low[ cellAt( g.chart, spot[ 0 ], spot[ 1 ] ) ];

}

/** the blocks joined to one above a level, or none if that one is not the highest or they reach too far */
function massAbove( b: Blocks, from: number, level: number, widest: number ): number[] {

	const seen = new Set( [ from ] ), all = [ from ];
	let i0 = from % b.w, i1 = i0, j0 = Math.floor( from / b.w ), j1 = j0;
	for ( let q = 0; q < all.length; q ++ ) for ( let e = 0; e < 4; e ++ ) {

		const o = beside( b, all[ q ], e );
		if ( o < 0 || b.part[ o ] < 0 ) return [];
		if ( seen.has( o ) || b.top[ o ] <= level ) continue;
		if ( b.top[ o ] > b.top[ from ] || ( b.top[ o ] === b.top[ from ] && o < from ) ) return [];
		const i = o % b.w, j = Math.floor( o / b.w );
		i0 = Math.min( i0, i ); i1 = Math.max( i1, i ); j0 = Math.min( j0, j ); j1 = Math.max( j1, j );
		if ( i1 - i0 >= widest || j1 - j0 >= widest ) return [];
		seen.add( o );
		all.push( o );

	}
	return all;

}

interface Place { k: number; i: number; j: number; x: number; z: number; r: number; end: number }

/** those of the blocks that hang together with one of them: a side has to be shared over some height. The others stay. */
function joined( b: Blocks, all: Place[], from: number ): Place[] {

	const left = new Map( all.map( ( p ) => [ p.k, p ] ) ), kept: Place[] = [ left.get( from )! ];
	left.delete( from );
	for ( let q = 0; q < kept.length; q ++ ) for ( let e = 0; e < 4; e ++ ) {

		const o = left.get( beside( b, kept[ q ].k, e ) );
		if ( ! o || Math.min( b.top[ o.k ], b.top[ kept[ q ].k ] ) - Math.max( o.end, kept[ q ].end ) < 8 ) continue;
		left.delete( o.k );
		kept.push( o );

	}
	return kept;

}

/** Takes a mass out of the ground and makes it a piece of its own; what is left ends where the piece began. */
function loosen( g: Ground, b: Blocks, m: Mass, { taper, least }: BreakNumbers ): Piece | null {

	const { set } = g, c = set.rock.cracks!;
	let i0 = Infinity, i1 = - Infinity, j0 = Infinity, j1 = - Infinity, cx = 0, cz = 0, ground = 0, top = - Infinity;
	const area = ( i: number, j: number ): number => ( c.line( 0, i + 1 ) - c.line( 0, i ) ) * ( c.line( 1, j + 1 ) - c.line( 1, j ) );
	const whole = m.blocks.map( ( k ) => {

		const i = b.i0 + k % b.w, j = b.j0 + Math.floor( k / b.w ), a = area( i, j );
		c.centre( i, j, spot );
		i0 = Math.min( i0, i ); i1 = Math.max( i1, i ); j0 = Math.min( j0, j ); j1 = Math.max( j1, j );
		cx += a * spot[ 0 ]; cz += a * spot[ 1 ]; ground += a;
		top = Math.max( top, b.top[ k ] );
		return { k, i, j, x: spot[ 0 ], z: spot[ 1 ], r: 0, end: 0 };

	} );
	cx /= ground; cz /= ground;
	let widest = 0;
	for ( const p of whole ) {

		p.r = Math.sqrt( ( p.x - cx ) * ( p.x - cx ) + ( p.z - cz ) * ( p.z - cz ) );
		widest = Math.max( widest, p.r );

	}
	for ( const p of whole ) {

		const tall = b.top[ p.k ] - m.level;
		p.end = Math.max( m.level, set.rock.floor( p.x, m.level + tall * clamp( taper * p.r / ( widest + 0.5 * c.spacing ) + 0.24 * ( hash( p.i, p.j, 62, set.seed ) - 0.4 ), 0, 0.88 ), p.z ) );

	}
	const place = joined( b, whole, m.from );
	if ( place.length < least ) return null;
	const mass = new Set( place.map( ( p ) => p.k ) );
	const w = i1 - i0 + 3, h = j1 - j0 + 3, n = w * h;
	const blocks: Blocks = { i0: i0 - 1, j0: j0 - 1, w, h, top: new Float64Array( n ).fill( - Infinity ), lean: new Float64Array( 2 * n ), foot: new Float64Array( 4 * n ).fill( - Infinity ), tired: new Float32Array( n ), part: new Int32Array( n ).fill( - 1 ), stands: new Uint8Array( n ) };
	const under = new Float64Array( n ).fill( Infinity ), half = 0.5 * ( top - m.level ), middle = m.level + half;
	let volume = 0;
	for ( const { k, i, j, end } of place ) {

		const o = ( j - blocks.j0 ) * w + i - blocks.i0;
		blocks.top[ o ] = b.top[ k ];
		blocks.lean.set( b.lean.subarray( 2 * k, 2 * k + 2 ), 2 * o );
		blocks.stands[ o ] = 1;
		under[ o ] = end;
		volume += area( i, j ) * ( b.top[ k ] - end );
		for ( let e = 0; e < 4; e ++ ) if ( mass.has( beside( b, k, e ) ) ) blocks.foot[ 4 * o + e ] = b.foot[ 4 * k + e ];

	}
	for ( const { k, i, j } of place ) {

		b.top[ k ] = under[ ( j - blocks.j0 ) * w + i - blocks.i0 ];
		b.lean.fill( 0, 2 * k, 2 * k + 2 );
		if ( b.top[ k ] - lowUnder( g, i, j ) < 5 ) b.stands[ k ] = 0;

	}
	for ( const { k } of place ) for ( let e = 0; e < 4; e ++ ) {

		const o = beside( b, k, e ), back = e % 2 ? e - 1 : e + 1;
		b.foot[ 4 * k + e ] = Math.min( b.foot[ 4 * k + e ], b.top[ o ] );
		b.foot[ 4 * o + back ] = Math.min( b.foot[ 4 * o + back ], b.top[ k ] );

	}
	const across = widest + c.spacing;
	return {
		id: ( b.j0 + Math.floor( m.from / b.w ) ) * 65536 + b.i0 + m.from % b.w,
		blocks, under, volume, centre: [ cx, middle, cz ], reach: Math.sqrt( across * across + half * half ) + 2, at: [ cx, middle, cz ], axes: [ 1, 0, 0, 0, 1, 0, 0, 0, 1 ],
	};

}
