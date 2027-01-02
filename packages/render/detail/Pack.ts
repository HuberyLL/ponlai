// Built things laid out for the graphics card (format.wgsl has the same layout).
//
// A tree of balls stands over each thing's groups, one tree a level under one root, so that a walk from
// the root leaves out whole levels that are too fine and whole places that are out of sight. Corners lie on a
// grid of their block's, its steps a power of two. A corner that several blocks share lies on the coarsest of their
// grids, which all of them hold: it is at the same place in each, to the last bit, and no gap opens between them.
import { CORNER, PART, apart } from './Mesh.ts';
import { type Ball, type Thing, placed, round } from './Build.ts';
import type { GpuBuffer } from './Gpu.ts';
import { packed } from './Group.ts';

const S = CORNER.size;
export const NODE = 8, BLOCK = 16, PLACE = 16, WORDS = 6;
/** Words a loose triangle, whose three corners share nothing with any other's and all but their places with one another; the bit that says that a block is of such. */
export const LOOSE_WORDS = 9, LOOSE = 0x20000;
/** Which way of writing this is: another number with every change to what the numbers below say. What was written another way would be drawn as rubbish without an error, so Detail refuses it. */
export const FORM = 2;
/** what a node's children are */
const NODES = 0, BLOCKS = 1, PARTS = 2;
const CHILDREN = 8;
/** the error of what nothing coarser stands for (a shader may take no infinity) */
const ENDLESS = 1e20;
/** An error as it is written down: below 0 where what has it is for one who stands outside the thing (Build.ts `outer`). */
const signed = ( error: number, outer: boolean ): number => outer ? - Math.min( error, ENDLESS ) : Math.min( error, ENDLESS );

/** Corners in pieces of PIECE words each, the last as long as it comes: a browser reads no more than 2 GB of a file in one go. */
export const PIECE = 2 ** 28;
export type Cornered = readonly Uint32Array<ArrayBuffer>[];

export interface Packed {
	/** FORM, as it was when it was written */
	form: number;
	/** NODE, BLOCK and PLACE numbers each; WORDS a corner, or LOOSE_WORDS a triangle; one a triangle: three corners of its block, and which of its thing's materials it has (packed.wgsl, Unpack.ts) */
	nodes: ArrayBuffer;
	blocks: ArrayBuffer;
	parts: ArrayBuffer;
	corners: Uint32Array | Cornered;
	triangles: Uint32Array;
	/** the last two, where they are on the card already ( Gpu.ts `poured` ) */
	poured?: { corners: GpuBuffer; triangles: GpuBuffer };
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

/** A corner's normal and its tones, a word each; `q` is where its numbers begin. */
const facing = ( v: Float32Array, q: number ): number => tenth( v[ q + 3 ] ) | ( tenth( v[ q + 4 ] ) << 10 ) | ( tenth( v[ q + 5 ] ) << 20 );
const tones = ( v: Float32Array, q: number ): number => byte( v[ q + CORNER.tone ] ) | ( byte( v[ q + CORNER.tone + 1 ] ) << 8 ) | ( byte( v[ q + CORNER.tone + 2 ] ) << 16 ) | ( byte( v[ q + CORNER.tone + 3 ] ) << 24 );
/** Where a triangle's corners lie on its picture, u and v of each in ten bits, in parts of a power of two. The picture goes on for ever, so whole ones are left out. */
function tenBits( v: Float32Array, index: Uint32Array, t: number ): { at: number[]; power: number } {

	const at = [ 0, 1, 2 ].flatMap( ( k ) => [ v[ index[ t * 3 + k ] * S + CORNER.uv ], v[ index[ t * 3 + k ] * S + CORNER.uv + 1 ] ] ), low = [ 0, 1 ].map( ( a ) => Math.floor( Math.min( at[ a ], at[ a + 2 ], at[ a + 4 ] ) + 1e-4 ) );
	const off = at.map( ( q, i ) => q - low[ i & 1 ] ), power = Math.min( 31, Math.max( 0, Math.ceil( Math.log2( Math.max( ...off, 1e-9 ) ) - 1e-4 ) + 8 ) );
	return { at: off.map( ( q ) => Math.min( 1023, Math.max( 0, Math.round( q / 2 ** ( power - 8 ) * 1023 ) ) ) ), power };

}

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
	let corners = new Uint32Array( triangleCount * WORDS ), blockAt = 0, partAt = 0, triangleAt = 0, wordAt = 0;
	const nodeF: number[] = [], nodeU: number[] = [];
	const local = new Map<number, number>();
	for ( const t of all ) {

		const own = t.materials.map( ( m ) => {

			// (a part's surface that its thing has too is one with it)
			let k = materials.findIndex( ( o ) => o.name === m.name && o.thing === t.name.split( '/' )[ 0 ] );
			if ( k < 0 ) k = materials.push( { thing: t.name.split( '/' )[ 0 ], name: m.name, sheet: m.sheet } ) - 1;
			return k;

		} );
		// (a triangle says which of its thing's materials it has, and its block which is the first of them)
		const base = materials.findIndex( ( m ) => m.thing === t.name.split( '/' )[ 0 ] );
		if ( own.some( ( k ) => k - base > 255 ) || base > 16383 ) throw new RangeError( `detail: '${ t.name }' has more than 256 materials` );
		const reach = ( b: Ball, r: Ball ) => Math.hypot( b[ 0 ] - r[ 0 ], b[ 1 ] - r[ 1 ], b[ 2 ] - r[ 2 ] ) + b[ 3 ];

		const coarsest = new Float64Array( t.spots.reduce( ( m, s ) => Math.max( m, s ), 0 ) + 1 );
		for ( const b of t.blocks ) {

			const { step } = gridOf( t, b );
			for ( const c of b.index ) coarsest[ t.spots[ c ] ] = Math.max( coarsest[ t.spots[ c ] ], step );

		}

		// its groups' leaves, by level: a group stands as high as the highest it was made from, and one more
		interface Leaf { ball: Ball; hold: number; error: number; outer: boolean; first: number; count: number; kind: number }
		const level: number[] = [], levels: Leaf[][] = [], partFirst = partAt;
		t.groups.forEach( ( g, i ) => {

			level[ i ] = Math.max( - 1, ...g.blocks.map( ( b ) => t.blocks[ b ].from < 0 ? - 1 : level[ t.blocks[ b ].from ] ) ) + 1;
			const list = levels[ level[ i ] ] ??= [];
			if ( g.blocks.length > 0 ) {

				list.push( { ball: g.ball, hold: Math.max( ...g.blocks.map( ( b ) => reach( t.blocks[ b ].ball, g.ball ) ) ), error: g.error, outer: g.outer, first: blockAt, count: g.blocks.length, kind: BLOCKS } );
				for ( const k of g.blocks ) {

					const b = t.blocks[ k ], o = blockAt * BLOCK, from = b.from < 0 ? null : t.groups[ b.from ];
					const { step, origin } = gridOf( t, b ), many = b.material.length, v = t.corners;
					const gridded = ( c: number ): number[] => {

						const grid = coarsest[ t.spots[ c ] ], at = origin.map( ( v0, a ) => ( Math.round( v[ c * S + a ] / grid ) * grid - v0 ) / step );
						if ( at.some( ( n ) => n < 0 || n > 65535 ) ) throw new RangeError( 'detail: a corner lies outside its block\'s grid' );
						return at;

					};
					local.clear();
					for ( const c of b.index ) if ( ! local.has( c ) ) local.set( c, local.size );
					const loose = apart( v, b.index ) && many * ( LOOSE_WORDS + 1 ) < local.size * WORDS + many, count = loose ? many * 3 : local.size, wordsOf = loose ? many * LOOSE_WORDS : count * WORDS;
					if ( many > 128 || ! loose && count > 256 ) throw new RangeError( `detail: a block of ${ many } triangles and ${ local.size } corners` );
					blockF.set( b.ball, o );
					blockF.set( from ? from.ball : b.ball, o + 4 );
					blockF[ o + 8 ] = from ? signed( from.error, from.outer ) : 0;
					blockU[ o + 9 ] = wordAt;
					blockU[ o + 10 ] = triangleAt;
					blockU[ o + 11 ] = ( many | ( count << 8 ) | ( loose ? LOOSE : 0 ) | ( base << 18 ) ) >>> 0;
					blockF.set( origin, o + 12 );
					blockF[ o + 15 ] = step;
					if ( wordAt + wordsOf > corners.length ) {

						const more = new Uint32Array( corners.length * 1.5 + wordsOf | 0 );
						more.set( corners );
						corners = more;

					}
					for ( let i = 0; i < many; i ++ ) {

						const material = ( own[ b.material[ i ] ] - base ) << 24;
						if ( ! loose ) { triangles[ triangleAt ++ ] = local.get( b.index[ i * 3 ] )! | ( local.get( b.index[ i * 3 + 1 ] )! << 8 ) | ( local.get( b.index[ i * 3 + 2 ] )! << 16 ) | material; continue; }
						const q = b.index[ i * 3 ] * S, w = wordAt, uv = tenBits( v, b.index, i ), high = [ byte( v[ q + CORNER.sway + 1 ] ) | ( byte( v[ q + CORNER.sway + 2 ] ) << 8 ), halfOf( v[ q + CORNER.sway ] ), uv.power | ( uv.at[ 5 ] << 5 ) ];
						for ( let k = 0; k < 3; k ++ ) {

							const at = gridded( b.index[ i * 3 + k ] );
							corners[ w + k * 2 ] = at[ 0 ] | ( at[ 1 ] << 16 );
							corners[ w + k * 2 + 1 ] = at[ 2 ] | ( high[ k ] << 16 );

						}
						corners[ w + 6 ] = facing( v, q );
						corners[ w + 7 ] = tones( v, q );
						corners[ w + 8 ] = uv.at[ 0 ] | ( uv.at[ 1 ] << 10 ) | ( uv.at[ 2 ] << 20 );
						triangles[ triangleAt ++ ] = uv.at[ 3 ] | ( uv.at[ 4 ] << 10 ) | material;
						wordAt += LOOSE_WORDS;

					}
					if ( ! loose ) for ( const c of local.keys() ) {

						const q = c * S, w = wordAt, at = gridded( c );
						corners[ w ] = at[ 0 ] | ( at[ 1 ] << 16 );
						corners[ w + 1 ] = at[ 2 ] | ( byte( v[ q + CORNER.sway + 1 ] ) << 16 ) | ( byte( v[ q + CORNER.sway + 2 ] ) << 24 );
						corners[ w + 2 ] = facing( v, q );
						corners[ w + 3 ] = halfOf( v[ q + CORNER.uv ] ) | ( halfOf( v[ q + CORNER.uv + 1 ] ) << 16 );
						corners[ w + 4 ] = tones( v, q );
						corners[ w + 5 ] = halfOf( v[ q + CORNER.sway ] );
						wordAt += WORDS;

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
				list.push( { ball: g.ball, hold, error: g.error, outer: g.outer, first, count: g.parts.length, kind: PARTS } );

			}

		} );
		if ( partAt - partFirst !== ( t.parts?.kind.length ?? 0 ) ) throw new Error( `detail: '${ t.name }' lost parts` );

		// the trees, from their leaves up: brothers lie side by side
		const write = ( list: Leaf[] ): number => {

			const first = nodeU.length / NODE;
			for ( const n of list ) {

				nodeF.push( ...n.ball, signed( n.error, n.outer ), 0, 0, Math.max( n.hold, 0 ) );
				nodeU.push( 0, 0, 0, 0, 0, n.first, n.count | ( n.kind << 24 ), 0 );

			}
			return first;

		};
		const over = ( list: Leaf[] ): Leaf => {

			const ball = round( list.map( ( n ) => n.ball ) );
			return { ball, hold: Math.max( ...list.map( ( n ) => Math.hypot( n.ball[ 0 ] - ball[ 0 ], n.ball[ 1 ] - ball[ 1 ], n.ball[ 2 ] - ball[ 2 ] ) + n.hold ) ), error: Math.max( ...list.map( ( n ) => n.error ) ), outer: list.some( ( n ) => n.outer ), first: write( list ), count: list.length, kind: NODES };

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
	else f[ i ] = nodeF[ i ];
	const finest = new Map<Thing, number>(), count = ( t: Thing ): number => {

		if ( ! finest.has( t ) ) finest.set( t, t.blocks.reduce( ( n, b ) => n + ( b.from < 0 ? b.material.length : 0 ), 0 ) + ( t.parts ? t.parts.kind.reduce( ( n, k ) => n + count( t.parts!.kinds[ k ] ), 0 ) : 0 ) );
		return finest.get( t )!;

	};
	return { form: FORM, nodes, blocks, parts, corners: corners.slice( 0, wordAt ), triangles, materials, roots: things.map( ( t ) => ( { name: t.name, node: roots.get( t )!, ball: tight( t ), finest: count( t ) } ) ) };

}
