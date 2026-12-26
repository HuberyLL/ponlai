// Built things laid out for the graphics card (format.wgsl has the same layout).
//
// A tree of balls stands over each thing's groups, one tree a level under one root, so that a walk from
// the root leaves out whole levels that are too fine and whole places that are out of sight. Corners lie on a
// grid of their block's, its steps a power of two. A corner that several blocks share lies on the coarsest of their
// grids, which all of them hold: it is at the same place in each, to the last bit, and no gap opens between them.
import { CORNER, PART } from './Mesh.ts';
import { type Ball, type Thing, placed, round } from './Build.ts';
import { packed } from './Group.ts';

const S = CORNER.size;
export const NODE = 8, BLOCK = 16, PLACE = 16, WORDS = 6;
/** what a node's children are */
const NODES = 0, BLOCKS = 1, PARTS = 2;
const CHILDREN = 8;
/** the error of what nothing coarser stands for (a shader may take no infinity) */
const ENDLESS = 1e20;

export interface Packed {
	/** NODE, BLOCK and PLACE numbers each; WORDS a corner; one a triangle: three corners of its block and its material */
	nodes: ArrayBuffer;
	blocks: ArrayBuffer;
	parts: ArrayBuffer;
	corners: Uint32Array;
	triangles: Uint32Array;
	/** the root node of each thing that was asked for, and the ball it lies in */
	roots: { name: string; node: number; ball: Ball; finest: number }[];
	materials: { thing: string; name: string; sheet: boolean }[];
}

const half = new Float32Array( 1 ), bits = new Uint32Array( half.buffer );
/** A number as a half float's bits. */
export function halfOf( v: number ): number {

	half[ 0 ] = v;
	const b = bits[ 0 ], sign = ( b >>> 16 ) & 0x8000, e = ( ( b >>> 23 ) & 255 ) - 112, m = b & 0x7fffff;
	if ( e <= 0 ) return e < - 10 ? sign : sign | ( ( ( m | 0x800000 ) >> ( 14 - e ) ) + ( ( ( m | 0x800000 ) >> ( 13 - e ) ) & 1 ) );
	if ( e >= 31 ) return sign | 0x7bff;
	return Math.min( sign | 0x7bff, ( sign | ( e << 10 ) | ( m >> 13 ) ) + ( ( m >> 12 ) & 1 ) );

}

const byte = ( v: number ) => Math.round( Math.min( 1, Math.max( 0, v ) ) * 255 );
const tenth = ( v: number ) => Math.round( Math.min( 1, Math.max( - 1, v ) ) * 511 ) & 1023;

/** The grid of a block's corners: some room is left all round for those that lie on a coarser one. */
function gridOf( t: Thing, b: Thing[ 'blocks' ][ number ] ): { step: number; origin: number[] } {

	const lo = [ Infinity, Infinity, Infinity ], hi = [ - Infinity, - Infinity, - Infinity ];
	for ( const c of b.index ) for ( let a = 0; a < 3; a ++ ) {

		lo[ a ] = Math.min( lo[ a ], t.corners[ c * S + a ] );
		hi[ a ] = Math.max( hi[ a ], t.corners[ c * S + a ] );

	}
	const step = 2 ** Math.ceil( Math.log2( Math.max( hi[ 0 ] - lo[ 0 ], hi[ 1 ] - lo[ 1 ], hi[ 2 ] - lo[ 2 ], 1e-6 ) / 60000 ) );
	return { step, origin: lo.map( ( v ) => ( Math.floor( v / step ) - 2048 ) * step ) };

}

/** A ball round the box round balls. */
function boxed( balls: readonly Ball[] ): Ball {

	const m = [ 0, 1, 2 ].map( ( k ) => ( balls.reduce( ( v, b ) => Math.min( v, b[ k ] - b[ 3 ] ), Infinity ) + balls.reduce( ( v, b ) => Math.max( v, b[ k ] + b[ 3 ] ), - Infinity ) ) / 2 );
	return [ m[ 0 ], m[ 1 ], m[ 2 ], balls.reduce( ( v, b ) => Math.max( v, Math.hypot( b[ 0 ] - m[ 0 ], b[ 1 ] - m[ 1 ], b[ 2 ] - m[ 2 ] ) + b[ 3 ] ), 0 ) ];

}

export function pack( things: readonly Thing[] ): Packed {

	// every thing once, its parts' kinds with it
	const all: Thing[] = [];
	const find = ( t: Thing ): void => {

		if ( all.includes( t ) ) return;
		t.parts?.kinds.forEach( find );
		all.push( t );

	};
	things.forEach( find );
	const blockCount = all.reduce( ( n, t ) => n + t.blocks.length, 0 ), partCount = all.reduce( ( n, t ) => n + ( t.parts?.kind.length ?? 0 ), 0 ), triangleCount = all.reduce( ( n, t ) => n + t.blocks.reduce( ( s, b ) => s + b.material.length, 0 ), 0 );
	const blocks = new ArrayBuffer( blockCount * BLOCK * 4 ), blockF = new Float32Array( blocks ), blockU = new Uint32Array( blocks );
	const parts = new ArrayBuffer( Math.max( 1, partCount ) * PLACE * 4 ), partF = new Float32Array( parts ), partU = new Uint32Array( parts );
	const triangles = new Uint32Array( triangleCount ), materials: Packed[ 'materials' ] = [], roots = new Map<Thing, number>();
	let corners = new Uint32Array( triangleCount * WORDS ), blockAt = 0, partAt = 0, triangleAt = 0, cornerAt = 0;
	const nodeF: number[] = [], nodeU: number[] = [];
	const local = new Map<number, number>();
	for ( const t of all ) {

		const own = t.materials.map( ( m ) => {

			// (a part's surface that its thing has too is one with it)
			let k = materials.findIndex( ( o ) => o.name === m.name && o.thing === t.name.split( '/' )[ 0 ] );
			if ( k < 0 ) k = materials.push( { thing: t.name.split( '/' )[ 0 ], name: m.name, sheet: m.sheet } ) - 1;
			return k;

		} );
		if ( materials.length > 256 ) throw new RangeError( 'detail: more than 256 materials' );
		const reach = ( b: Ball, r: Ball ) => Math.hypot( b[ 0 ] - r[ 0 ], b[ 1 ] - r[ 1 ], b[ 2 ] - r[ 2 ] ) + b[ 3 ];

		const coarsest = new Float64Array( t.spots.reduce( ( m, s ) => Math.max( m, s ), 0 ) + 1 );
		for ( const b of t.blocks ) {

			const { step } = gridOf( t, b );
			for ( const c of b.index ) coarsest[ t.spots[ c ] ] = Math.max( coarsest[ t.spots[ c ] ], step );

		}

		// its groups' leaves, by level: a group stands as high as the highest it was made from, and one more
		interface Leaf { ball: Ball; hold: number; error: number; first: number; count: number; kind: number }
		const level: number[] = [], levels: Leaf[][] = [], partFirst = partAt;
		t.groups.forEach( ( g, i ) => {

			level[ i ] = Math.max( - 1, ...g.blocks.map( ( b ) => t.blocks[ b ].from < 0 ? - 1 : level[ t.blocks[ b ].from ] ) ) + 1;
			const list = levels[ level[ i ] ] ??= [];
			if ( g.blocks.length > 0 ) {

				list.push( { ball: g.ball, hold: Math.max( ...g.blocks.map( ( b ) => reach( t.blocks[ b ].ball, g.ball ) ) ), error: g.error, first: blockAt, count: g.blocks.length, kind: BLOCKS } );
				for ( const k of g.blocks ) {

					const b = t.blocks[ k ], o = blockAt * BLOCK, from = b.from < 0 ? null : t.groups[ b.from ];
					local.clear();
					for ( const c of b.index ) if ( ! local.has( c ) ) local.set( c, local.size );
					if ( local.size > 256 ) throw new RangeError( `detail: a block of ${ local.size } corners` );
					const { step, origin } = gridOf( t, b );
					blockF.set( b.ball, o );
					blockF.set( from ? from.ball : b.ball, o + 4 );
					blockF[ o + 8 ] = from ? from.error : 0;
					blockU[ o + 9 ] = cornerAt;
					blockU[ o + 10 ] = triangleAt;
					blockU[ o + 11 ] = b.material.length | ( local.size << 16 );
					blockF.set( origin, o + 12 );
					blockF[ o + 15 ] = step;
					for ( let i = 0; i < b.material.length; i ++ ) triangles[ triangleAt ++ ] = local.get( b.index[ i * 3 ] )! | ( local.get( b.index[ i * 3 + 1 ] )! << 8 ) | ( local.get( b.index[ i * 3 + 2 ] )! << 16 ) | ( own[ b.material[ i ] ] << 24 );
					if ( ( cornerAt + local.size ) * WORDS > corners.length ) {

						const more = new Uint32Array( corners.length * 1.5 | 0 );
						more.set( corners );
						corners = more;

					}
					for ( const c of local.keys() ) {

						const q = c * S, w = cornerAt ++ * WORDS, v = t.corners, grid = coarsest[ t.spots[ c ] ], at = origin.map( ( v0, a ) => ( Math.round( v[ q + a ] / grid ) * grid - v0 ) / step );
						if ( at.some( ( n ) => n < 0 || n > 65535 ) ) throw new RangeError( 'detail: a corner lies outside its block\'s grid' );
						corners[ w ] = at[ 0 ] | ( at[ 1 ] << 16 );
						corners[ w + 1 ] = at[ 2 ] | ( byte( v[ q + CORNER.sway + 1 ] ) << 16 ) | ( byte( v[ q + CORNER.sway + 2 ] ) << 24 );
						corners[ w + 2 ] = tenth( v[ q + 3 ] ) | ( tenth( v[ q + 4 ] ) << 10 ) | ( tenth( v[ q + 5 ] ) << 20 );
						corners[ w + 3 ] = halfOf( v[ q + CORNER.uv ] ) | ( halfOf( v[ q + CORNER.uv + 1 ] ) << 16 );
						corners[ w + 4 ] = byte( v[ q + CORNER.tone ] ) | ( byte( v[ q + CORNER.tone + 1 ] ) << 8 ) | ( byte( v[ q + CORNER.tone + 2 ] ) << 16 ) | ( byte( v[ q + CORNER.tone + 3 ] ) << 24 );
						corners[ w + 5 ] = halfOf( v[ q + CORNER.sway ] );

					}
					blockAt ++;

				}

			}
			if ( g.parts.length > 0 ) {

				const { kinds, kind, at } = t.parts!;
				let hold = 0;
				const first = partAt;
				for ( const p of g.parts ) {

					const o = partAt ++ * PLACE, a = p * PART, k = kinds[ kind[ p ] ];
					partF.set( at.subarray( a, a + 12 ), o );
					partU[ o + 12 ] = roots.get( k )!;
					partF[ o + 13 ] = at[ a + 12 ];
					partF[ o + 14 ] = at[ a + 13 ];
					hold = Math.max( hold, reach( placed( at, p, k.top.ball ), g.ball ) );

				}
				list.push( { ball: g.ball, hold, error: g.error, first, count: g.parts.length, kind: PARTS } );

			}

		} );
		if ( partAt - partFirst !== ( t.parts?.kind.length ?? 0 ) ) throw new Error( `detail: '${ t.name }' lost parts` );

		// the trees, from their leaves up: brothers lie side by side
		const write = ( list: Leaf[] ): number => {

			const first = nodeU.length / NODE;
			for ( const n of list ) {

				nodeF.push( ...n.ball, n.error, 0, 0, Math.max( n.hold, 0 ) );
				nodeU.push( 0, 0, 0, 0, 0, n.first, n.count | ( n.kind << 24 ), 0 );

			}
			return first;

		};
		const over = ( list: Leaf[] ): Leaf => {

			const ball = round( list.map( ( n ) => n.ball ) );
			return { ball, hold: Math.max( ...list.map( ( n ) => Math.hypot( n.ball[ 0 ] - ball[ 0 ], n.ball[ 1 ] - ball[ 1 ], n.ball[ 2 ] - ball[ 2 ] ) + n.hold ) ), error: Math.max( ...list.map( ( n ) => n.error ) ), first: write( list ), count: list.length, kind: NODES };

		};
		const tops = levels.map( ( leaves ) => {

			let list = leaves;
			while ( list.length > 1 ) list = packed( list.map( ( _, i ) => i ), ( i, k ) => list[ i ].ball[ k ], () => 1, CHILDREN ).map( ( b ) => over( b.map( ( i ) => list[ i ] ) ) );
			return list[ 0 ];

		} );
		roots.set( t, write( [ over( tops ) ] ) );

	}
	// (the balls that errors are measured from are wider than what they hold)
	const tights = new Map<Thing, Ball>(), tight = ( t: Thing ): Ball => {

		if ( ! tights.has( t ) ) tights.set( t, boxed( [ ...t.blocks.filter( ( b ) => b.from < 0 ).map( ( b ) => b.ball ), ...Array.from( t.parts?.kind ?? [], ( k, p ) => placed( t.parts!.at, p, tight( t.parts!.kinds[ k ] ) ) ) ] ) );
		return tights.get( t )!;

	};
	const nodes = new ArrayBuffer( nodeU.length * 4 ), f = new Float32Array( nodes ), u = new Uint32Array( nodes );
	for ( let i = 0; i < nodeU.length; i ++ ) if ( i % NODE === 5 || i % NODE === 6 ) u[ i ] = nodeU[ i ];
	else f[ i ] = Math.min( nodeF[ i ], ENDLESS );
	const finest = new Map<Thing, number>(), count = ( t: Thing ): number => {

		if ( ! finest.has( t ) ) finest.set( t, t.blocks.reduce( ( n, b ) => n + ( b.from < 0 ? b.material.length : 0 ), 0 ) + ( t.parts ? t.parts.kind.reduce( ( n, k ) => n + count( t.parts!.kinds[ k ] ), 0 ) : 0 ) );
		return finest.get( t )!;

	};
	return { nodes, blocks, parts, corners: corners.slice( 0, cornerAt * WORDS ), triangles, materials, roots: things.map( ( t ) => ( { name: t.name, node: roots.get( t )!, ball: tight( t ), finest: count( t ) } ) ) };

}
