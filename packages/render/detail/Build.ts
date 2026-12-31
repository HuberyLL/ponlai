// A thing's levels, from the finest it was made in to one block of triangles for all of it.
//
// The triangles are cut into blocks. Blocks that lie together form a group, the group is thinned to half
// its triangles, and those are cut into new blocks, which form other groups in turn. Every level says how far it
// lies from the finest, so that a view can take each place from the coarsest level that no pixel can
// tell from it, and take it once: a group's error is never smaller than those of what it was made from
// (Karis, Stubbe and Wihlidal, A Deep Dive into Nanite Virtualized Geometry, 2021; Kapoulkine, meshoptimizer's
// clusterlod, 2025).
//
// Two ways to thin a group, and the one that moves the surface less is taken; nothing says which things are leaves:
// - a joined surface loses corners (Halve.ts). Where it goes on into the next group its edge is held, so that no gap opens
//   between a fine place and a coarse one; the next level's groups are others, and the edge is thinned then.
// - what lies loose is joined into stand-ins (Merge.ts).
// Whichever it is, what is left hides as much as before, seen from all round: it is measured, and made wider or
// narrower until it does (Measure.ts).
//
// Parts that stand in a thing many times keep their own levels. What one who stands outside the thing needs of each goes into
// the thing's first groups as if it were blocks of its own, and from there on they are one with it.
//
// Those levels are for one who stands outside, and what he sees from no side at all is left out of them: of a crown's
// leaves nearly half ( Measure.ts `outermost` ). Such a group says so ( `outer` ), and to an eye inside the thing it is never fine enough.
import { CORNER, PART, apart, type Material, type Mesh, type Parts } from './Mesh.ts';
import { areaOf, compact, halve } from './Halve.ts';
import { joinedGroups, packed } from './Group.ts';
import { hidden, outermost } from './Measure.ts';
import { grown, merge } from './Merge.ts';
import { clusterizer } from './Meshopt.ts';

const S = CORNER.size;
/** the most triangles and corners in a block, and blocks in a group */
export const TRIANGLES = 128, CORNERS = 255;
const TOGETHER = 8;
/** a surface that keeps more than this share of its triangles waits for other neighbours */
const STUCK = 0.8;
/** and after so many times it is taken for loose */
const PATIENCE = 3;
/** levels for one who stands outside begin with an error of this much of twice a thing's reach: so far away an eye tells them from the finest no more */
const OUTSIDE = 0.0011;
/** and where that would copy more than so many times the triangles that all parts have at their coarsest, later */
const COPIES = 1.5;
/** how wide the pixels are in which it is looked for what is seen, against the error of what is looked at */
const FINE = 0.7;

/** Middle and radius. */
export type Ball = [ number, number, number, number ];

export interface Block {
	index: Uint32Array;
	material: Uint8Array;
	/** the group it was made from, or -1 for the finest */
	from: number;
	/** what holds its triangles */
	ball: Ball;
}

export interface Group {
	/** how far what this group was thinned to lies from the finest, metres: Infinity for the last, which was not */
	error: number;
	ball: Ball;
	blocks: number[];
	parts: number[];
	/** what it was thinned to lacks what is seen from inside the thing alone */
	outer: boolean;
}

export interface Thing {
	name: string;
	materials: readonly Material[];
	corners: Float32Array;
	/** for each corner the number of the place it lies at: blocks that go on into one another share it there */
	spots: Int32Array;
	blocks: Block[];
	groups: Group[];
	parts?: Parts<Thing>;
	/** its coarsest block, and how far that lies from the finest */
	top: { block: number; ball: Ball; error: number; hides: number };
	report: { triangles: number; halved: number; merged: number; stuck: number; kept: number; inside: number; hides: number[]; levels: number[] };
}

/** One while it waits for its group: a block, or a part that stands for the blocks of it that are fine enough from outside. `hides`: how much it hides of what the finest does; `seen`: which of its triangles are seen from outside, where that has been asked. */
interface Waiting { block: number; part: number; of: readonly number[]; loose: boolean; tried: number; ball: Ball; error: number; tight: Ball; hides: number; seen?: Uint8Array }

class Pool {

	data: Float32Array;
	/** corners at the same place have the same number, whatever else they carry */
	spot: Int32Array;
	count: number;
	spots: number;

	/** It begins with the finest corners, as they were given: they are not copied. */
	constructor( corners: Float32Array ) {

		const { spots, count } = spotsOf( corners );
		this.data = corners;
		this.spot = spots;
		this.count = spots.length;
		this.spots = count;

	}

	add( corners: Float32Array, spots: Int32Array ): number {

		const first = this.count, n = corners.length / S;
		if ( ( first + n ) * S > this.data.length ) {

			// (all coarser levels together hold about as many corners as the finest, so one or two steps are enough)
			const room = Math.ceil( Math.max( first + n, first * 1.5 ) ) + 4096, data = new Float32Array( room * S ), spot = new Int32Array( room );
			data.set( this.data );
			spot.set( this.spot );
			this.data = data;
			this.spot = spot;

		}
		this.data.set( corners, first * S );
		this.spot.set( spots, first );
		this.count += n;
		return first;

	}

}

/** A number for every place among the corners. */
function spotsOf( corners: Float32Array ): { spots: Int32Array; count: number } {

	const n = corners.length / S, bits = new Int32Array( corners.buffer, corners.byteOffset, corners.length ), size = 2 ** Math.ceil( Math.log2( n * 2 + 2 ) ), table = new Int32Array( size ).fill( - 1 ), spots = new Int32Array( n );
	let count = 0;
	for ( let i = 0; i < n; i ++ ) {

		const o = i * S;
		let h = Math.imul( bits[ o ] ^ Math.imul( bits[ o + 1 ], 0x9E3779B1 ) ^ Math.imul( bits[ o + 2 ], 0x85EBCA6B ), 0xC2B2AE35 );
		h = ( h ^ ( h >>> 15 ) ) & ( size - 1 );
		for ( ; table[ h ] >= 0; h = ( h + 1 ) & ( size - 1 ) ) {

			const q = table[ h ] * S;
			if ( bits[ q ] === bits[ o ] && bits[ q + 1 ] === bits[ o + 1 ] && bits[ q + 2 ] === bits[ o + 2 ] ) break;

		}
		if ( table[ h ] < 0 ) {

			table[ h ] = i;
			spots[ i ] = count ++;

		} else spots[ i ] = spots[ table[ h ] ];

	}
	return { spots, count };

}

/** For each triangle the number of the island it is part of. */
function islandsOf( index: Uint32Array, spot: ( corner: number ) => number ): { of: Int32Array; count: number } {

	const to = new Map<number, number>(), up: number[] = [];
	const root = ( i: number ): number => {

		while ( up[ i ] !== i ) i = up[ i ] = up[ up[ i ] ];
		return i;

	};
	const known = ( s: number ): number => {

		let k = to.get( s );
		if ( k === undefined ) {

			to.set( s, k = up.length );
			up.push( k );

		}
		return k;

	};
	const local = new Int32Array( index.length );
	for ( let i = 0; i < index.length; i ++ ) local[ i ] = known( spot( index[ i ] ) );
	for ( let i = 0; i < index.length; i += 3 ) {

		const a = root( local[ i ] ), b = root( local[ i + 1 ] );
		up[ Math.max( a, b ) ] = Math.min( a, b );
		const c = root( local[ i ] ), d = root( local[ i + 2 ] );
		up[ Math.max( c, d ) ] = Math.min( c, d );

	}
	const number = new Map<number, number>(), of = new Int32Array( index.length / 3 );
	for ( let t = 0; t < of.length; t ++ ) {

		const r = root( local[ t * 3 ] );
		let k = number.get( r );
		if ( k === undefined ) number.set( r, k = number.size );
		of[ t ] = k;

	}
	return { of, count: number.size };

}

/** numbers `lies` tells of each piece */
const LIE = 7;

/** How each piece lies: its middle, the way it is longest, and how wide it is across that against its length, 0 to 1. */
function lies( corners: Float32Array, piece: Int32Array, count: number ): Float64Array {

	const S = CORNER.size, out = new Float64Array( count * LIE ), c = new Float64Array( count * 6 ), many = new Int32Array( count );
	piece.forEach( ( p, i ) => {

		many[ p ] ++;
		for ( let a = 0; a < 3; a ++ ) out[ p * LIE + a ] += corners[ i * S + a ];

	} );
	for ( let p = 0; p < count; p ++ ) for ( let a = 0; a < 3; a ++ ) out[ p * LIE + a ] /= Math.max( 1, many[ p ] );
	piece.forEach( ( p, i ) => {

		const x = corners[ i * S ] - out[ p * LIE ], y = corners[ i * S + 1 ] - out[ p * LIE + 1 ], z = corners[ i * S + 2 ] - out[ p * LIE + 2 ], o = p * 6;
		c[ o ] += x * x;
		c[ o + 1 ] += y * y;
		c[ o + 2 ] += z * z;
		c[ o + 3 ] += x * y;
		c[ o + 4 ] += x * z;
		c[ o + 5 ] += y * z;

	} );
	for ( let p = 0; p < count; p ++ ) {

		const [ xx, yy, zz, xy, xz, yz ] = c.subarray( p * 6, p * 6 + 6 );
		// (the matrix times itself turns any start to its longest way; the start is its largest column)
		let [ x, y, z ] = xx >= yy && xx >= zz ? [ xx, xy, xz ] : yy >= zz ? [ xy, yy, yz ] : [ xz, yz, zz ], longest = 0;
		for ( let turn = 0; turn < 12; turn ++ ) {

			const l = Math.hypot( x, y, z ) || 1;
			x /= l;
			y /= l;
			z /= l;
			const a = xx * x + xy * y + xz * z, b = xy * x + yy * y + yz * z, d = xz * x + yz * y + zz * z;
			longest = a * x + b * y + d * z;
			if ( turn === 11 ) break;
			[ x, y, z ] = [ a, b, d ];

		}
		const rest = Math.max( 0, xx + yy + zz - longest ), both = Math.max( 0, xx * yy + xx * zz + yy * zz - xy * xy - xz * xz - yz * yz - longest * rest );
		const second = ( rest + Math.sqrt( Math.max( 0, rest * rest - 4 * both ) ) ) / 2;
		out.set( [ x, y, z, longest > 0 ? Math.min( 1, Math.sqrt( second / longest ) ) : 1 ], p * LIE + 3 );

	}
	return out;

}

/** A ball round balls. */
export function round( balls: readonly Ball[] ): Ball {

	const far = ( p: Ball ) => balls.reduce( ( best, b ) => Math.hypot( b[ 0 ] - p[ 0 ], b[ 1 ] - p[ 1 ], b[ 2 ] - p[ 2 ] ) + b[ 3 ] > Math.hypot( best[ 0 ] - p[ 0 ], best[ 1 ] - p[ 1 ], best[ 2 ] - p[ 2 ] ) + best[ 3 ] ? b : best );
	const hold = ( a: Ball, b: Ball ): Ball => {

		const d = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] );
		if ( d + b[ 3 ] <= a[ 3 ] ) return a;
		if ( d + a[ 3 ] <= b[ 3 ] ) return b;
		const r = ( d + a[ 3 ] + b[ 3 ] ) / 2, k = ( r - a[ 3 ] ) / d;
		return [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * k, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * k, a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * k, r ];

	};
	if ( balls.length === 1 ) return balls[ 0 ];
	const a = far( balls[ 0 ] );
	let ball = hold( a, far( a ) );
	for ( const b of balls ) ball = hold( ball, b );
	// (never a hair too small)
	return [ ball[ 0 ], ball[ 1 ], ball[ 2 ], ball[ 3 ] * ( 1 + 1e-6 ) ];

}

function ballOf( corners: Float32Array, index: Uint32Array ): Ball {

	const lo = [ Infinity, Infinity, Infinity ], hi = [ - Infinity, - Infinity, - Infinity ];
	for ( const c of index ) for ( let k = 0; k < 3; k ++ ) {

		lo[ k ] = Math.min( lo[ k ], corners[ c * S + k ] );
		hi[ k ] = Math.max( hi[ k ], corners[ c * S + k ] );

	}
	const m = lo.map( ( l, k ) => ( l + hi[ k ] ) / 2 );
	let r = 0;
	for ( const c of index ) r = Math.max( r, Math.hypot( corners[ c * S ] - m[ 0 ], corners[ c * S + 1 ] - m[ 1 ], corners[ c * S + 2 ] - m[ 2 ] ) );
	return [ m[ 0 ], m[ 1 ], m[ 2 ], r * ( 1 + 1e-6 ) + 1e-7 ];

}

/** How large a part stands: its matrix turns and sizes alike along all its sides. */
export const sizeAt = ( at: Float32Array, part: number ): number => Math.hypot( at[ part * PART ], at[ part * PART + 4 ], at[ part * PART + 8 ] );

/** A part's ball as it stands in its thing. */
export function placed( at: Float32Array, part: number, ball: Ball ): Ball {

	const o = part * PART, [ x, y, z, r ] = ball;
	return [ 0, 4, 8 ].map( ( k ) => at[ o + k ] * x + at[ o + k + 1 ] * y + at[ o + k + 2 ] * z + at[ o + k + 3 ] ).concat( r * sizeAt( at, part ) ) as Ball;

}

/** The blocks of a thing where an error of so many metres may be seen, and the largest that is then. */
function takenAt( { blocks, groups, top }: Thing, error: number ): { of: number[]; error: number } {

	const own = ( b: number ): number => blocks[ b ].from < 0 ? 0 : groups[ blocks[ b ].from ].error;
	if ( top.error <= error ) return { of: [ top.block ], error: top.error };
	const of = groups.flatMap( ( g ) => g.error > error ? g.blocks.filter( ( b ) => own( b ) <= error ) : [] );
	return { of, error: of.reduce( ( most, b ) => Math.max( most, own( b ) ), 0 ) };

}

/** Builds a thing's levels. The same mesh, parts and seed give the same levels. `least`: what is finer than this, metres, will not be kept: such levels are whole. */
export function build( name: string, mesh: Mesh, materials: readonly Material[], parts?: Parts<Thing>, seed = 1, least = 0 ): Thing {

	const pool = new Pool( mesh.corners ), blocks: Block[] = [], groups: Group[] = [], sheets = materials.map( ( m ) => m.sheet );
	const report: Thing[ 'report' ] = { triangles: mesh.index.length / 3, halved: 0, merged: 0, stuck: 0, kept: 0, inside: 0, hides: [], levels: [] };
	// (a part's materials are found among the thing's by their names)
	const toOwn = parts?.kinds.map( ( kind ) => kind.materials.map( ( m ) => materials.findIndex( ( o ) => o.name === m.name ) ) ) ?? [];
	/** Cuts triangles, already in the pool, into blocks; `held`: the corners at an edge that goes on elsewhere. */
	function cut( index: Uint32Array, material: Uint8Array, from: number, hides: number, held: ( spot: number ) => boolean ): Waiting[] {

		const { of, count } = islandsOf( index, ( c ) => pool.spot[ c ] ), triangles = new Int32Array( count ), fast = new Uint8Array( count ), first = new Int32Array( count + 1 );
		for ( const i of of ) triangles[ i ] ++;
		for ( let i = 0; i < index.length; i ++ ) if ( held( pool.spot[ index[ i ] ] ) ) fast[ of[ ( i / 3 ) | 0 ] ] = 1;
		for ( let i = 0; i < count; i ++ ) first[ i + 1 ] = first[ i ] + triangles[ i ];
		const order = new Int32Array( of.length ), next = first.slice();
		for ( let t = 0; t < of.length; t ++ ) order[ next[ of[ t ] ] ++ ] = t;
		const fill = new Float64Array( count ), middle = new Float64Array( count * 3 ), loose: number[] = [], lone: number[] = [], wide: number[] = [];
		for ( let i = 0; i < count; i ++ ) {

			if ( triangles[ i ] > TRIANGLES ) {

				wide.push( i );
				continue;

			}
			const own = new Set<number>(), mine = new Uint32Array( triangles[ i ] * 3 );
			for ( let q = first[ i ]; q < first[ i + 1 ]; q ++ ) for ( let k = 0; k < 3; k ++ ) {

				const c = mine[ ( q - first[ i ] ) * 3 + k ] = index[ order[ q ] * 3 + k ];
				own.add( c );
				for ( let a = 0; a < 3; a ++ ) middle[ i * 3 + a ] += pool.data[ c * S + a ] / triangles[ i ] / 3;

			}
			// (those whose corners share nothing with another's lie in a shorter form, Pack.ts, as many as a block may hold)
			const alone = from >= 0 && own.size > 2 * triangles[ i ] && apart( pool.data, mine );
			fill[ i ] = alone ? triangles[ i ] : Math.max( triangles[ i ], own.size / CORNERS * TRIANGLES );
			if ( fast[ i ] || fill[ i ] > TRIANGLES ) wide.push( i );
			else ( alone ? lone : loose ).push( i );

		}
		const out: Waiting[] = [];
		const add = ( list: Uint32Array, kinds: Uint8Array, isLoose: boolean ) => {

			const tight = ballOf( pool.data, list );
			blocks.push( { index: list, material: kinds, from, ball: tight } );
			out.push( { block: blocks.length - 1, part: - 1, of: [], loose: isLoose, tried: 0, ball: from < 0 ? tight : groups[ from ].ball, error: from < 0 ? 0 : groups[ from ].error, tight, hides } );

		};
		const take = ( islands: number[] ) => {

			const n = islands.reduce( ( s, i ) => s + triangles[ i ], 0 ), list = new Uint32Array( n * 3 ), kinds = new Uint8Array( n );
			let at = 0;
			for ( const i of islands ) for ( let q = first[ i ]; q < first[ i + 1 ]; q ++ ) {

				const t = order[ q ];
				list.set( index.subarray( t * 3, t * 3 + 3 ), at * 3 );
				kinds[ at ++ ] = material[ t ];

			}
			return { list, kinds };

		};
		// ( what all goes into one block is one, or a thing whose last triangles are of both forms would never come to an end )
		if ( wide.length === 0 && [ ...loose, ...lone ].reduce( ( sum, i ) => sum + Math.max( triangles[ i ], triangles[ i ] * 3 / CORNERS * TRIANGLES ), 0 ) <= TRIANGLES ) loose.push( ...lone.splice( 0 ) );
		for ( const some of [ loose, lone ] ) for ( const box of some.length > 0 ? packed( some, ( i, k ) => middle[ i * 3 + k ], ( i ) => fill[ i ], TRIANGLES ) : [] ) {

			const { list, kinds } = take( box );
			add( list, kinds, true );

		}
		if ( wide.length > 0 ) {

			const { list, kinds } = take( wide ), own = compact( { corners: pool.data, index: list, material: kinds } );
			if ( list.length / 3 <= TRIANGLES && own.was.length <= CORNERS ) add( list, kinds, false );
			else {

				// (the clusterizer keeps no materials: a triangle is found again by its corners)
				const places = new Float32Array( own.was.length * 3 ), byCorners = new Map<string, number>(), several = new Set( kinds ).size > 1;
				for ( let i = 0; i < own.was.length; i ++ ) for ( let k = 0; k < 3; k ++ ) places[ i * 3 + k ] = own.corners[ i * S + k ];
				const key = ( a: number, b: number, c: number ) => a < b && a < c ? `${ a } ${ b } ${ c }` : b < c ? `${ b } ${ c } ${ a }` : `${ c } ${ a } ${ b }`;
				if ( several ) for ( let t = 0; t < kinds.length; t ++ ) byCorners.set( key( own.index[ t * 3 ], own.index[ t * 3 + 1 ], own.index[ t * 3 + 2 ] ), kinds[ t ] );
				const { meshlets, vertices, triangles: small, meshletCount } = clusterizer.buildMeshletsFlex( own.index, places, 3, 192, TRIANGLES / 3 | 0, TRIANGLES, 0, 2 );
				for ( let m = 0; m < meshletCount; m ++ ) {

					const [ v, t, , n ] = meshlets.subarray( m * 4, m * 4 + 4 ), local = Uint32Array.from( small.subarray( t, t + n * 3 ), ( k ) => vertices[ v + k ] );
					const mine = new Uint8Array( n ).fill( kinds[ 0 ] );
					if ( several ) for ( let q = 0; q < n; q ++ ) mine[ q ] = byCorners.get( key( local[ q * 3 ], local[ q * 3 + 1 ], local[ q * 3 + 2 ] ) )!;
					add( local.map( ( c ) => own.was[ c ] ), mine, false );

				}

			}

		}
		return out;

	}

	/** The triangles of a group, parts and all, with corners of its own; `spots` is where each lies. Without `all` those that are not seen from outside are left out. */
	function gathered( members: readonly Waiting[], all = false ): { mesh: Mesh; spots: Int32Array; without: number } {

		const corners: Float32Array[] = [], index: number[] = [], material: number[] = [], spots: number[] = [];
		let count = 0, without = 0;
		for ( const m of members ) {

			const kind = m.part < 0 ? null : parts!.kinds[ parts!.kind[ m.part ] ], at = parts?.at, o = m.part * PART, own2 = kind && toOwn[ parts!.kind[ m.part ] ], size = kind ? sizeAt( at!, m.part ) : 1;
			const spotAt = new Map<number, number>();
			let t = 0;
			for ( const k of kind ? m.of : [ m.block ] ) {

				const b = kind ? kind.blocks[ k ] : blocks[ k ], first = t;
				t += b.material.length;
				const some = all || ! m.seen ? null : m.seen.subarray( first, t ), stays = some ? Array.from( b.material.keys() ).filter( ( i ) => some[ i ] ) : null;
				without += stays ? b.material.length - stays.length : 0;
				if ( stays?.length === 0 ) continue;
				const own = compact( { corners: kind ? kind.corners : pool.data, index: stays ? Uint32Array.from( stays.flatMap( ( i ) => [ b.index[ i * 3 ], b.index[ i * 3 + 1 ], b.index[ i * 3 + 2 ] ] ) ) : b.index, material: b.material } );
				if ( kind ) {

					const c = own.corners;
					for ( let i = 0; i < c.length; i += S ) {

						const [ x, y, z ] = c.subarray( i, i + 3 ), [ u, v, w ] = c.subarray( i + 3, i + 6 );
						for ( let k = 0; k < 3; k ++ ) {

							c[ i + k ] = at![ o + k * 4 ] * x + at![ o + k * 4 + 1 ] * y + at![ o + k * 4 + 2 ] * z + at![ o + k * 4 + 3 ];
							c[ i + 3 + k ] = ( at![ o + k * 4 ] * u + at![ o + k * 4 + 1 ] * v + at![ o + k * 4 + 2 ] * w ) / size;

						}
						c[ i + CORNER.sway ] = c[ i + CORNER.sway ] * size + at![ o + 12 ];
						c[ i + CORNER.tone + 1 ] = Math.min( 1, c[ i + CORNER.tone + 1 ] * at![ o + 13 ] );
						// ( its blocks go on into one another )
						const was = kind.spots[ own.was[ i / S ] ];
						if ( ! spotAt.has( was ) ) spotAt.set( was, pool.spots ++ );
						spots.push( spotAt.get( was )! );

					}

				} else for ( const c of own.was ) spots.push( pool.spot[ c ] );
				for ( const i of stays ?? b.material.keys() ) material.push( own2 ? own2[ b.material[ i ] ] : b.material[ i ] );
				for ( const i of own.index ) index.push( i + count );
				count += own.was.length;
				corners.push( own.corners );

			}

		}
		const joined = new Float32Array( count * S );
		let at = 0;
		for ( const c of corners ) {

			joined.set( c, at );
			at += c.length;

		}
		return { mesh: { corners: joined, index: Uint32Array.from( index ), material: Uint8Array.from( material ) }, spots: Int32Array.from( spots ), without };

	}

	/** Asks of all that waits what of it is seen from outside. Of what is joined the neighbours of what is seen stay too, that no gap opens. */
	function look( all: readonly Waiting[], pixel: number ): void {

		const each = all.map( ( w ) => gathered( [ w ], true ) ), n = each.reduce( ( sum, { mesh } ) => sum + mesh.material.length, 0 ), places = new Float32Array( n * 9 ), sheet = new Uint8Array( n );
		let t = 0;
		for ( const { mesh: { corners, index, material } } of each ) for ( let i = 0; i < material.length; i ++, t ++ ) {

			sheet[ t ] = sheets[ material[ i ] ] ? 1 : 0;
			for ( let c = 0; c < 3; c ++ ) for ( let k = 0; k < 3; k ++ ) places[ t * 9 + c * 3 + k ] = corners[ index[ i * 3 + c ] * S + k ];

		}
		const seen = outermost( places, sheet, pixel ), near = new Set<number>();
		t = 0;
		for ( const { mesh: { index, material }, spots } of each ) for ( let i = 0; i < material.length; i ++, t ++ ) if ( seen[ t ] ) for ( let c = 0; c < 3; c ++ ) near.add( spots[ index[ i * 3 + c ] ] );
		t = 0;
		each.forEach( ( { mesh: { index, material }, spots }, k ) => {

			const mine = all[ k ].seen = new Uint8Array( material.length );
			for ( let i = 0; i < material.length; i ++, t ++ ) if ( seen[ t ] || near.has( spots[ index[ i * 3 ] ] ) || near.has( spots[ index[ i * 3 + 1 ] ] ) || near.has( spots[ index[ i * 3 + 2 ] ] ) ) mine[ i ] = 1;

		} );

	}

	/** Thins a group and cuts what is left into blocks; nothing where its held edges leave too little to take away. */
	function thin( members: readonly Waiting[], held: ( spot: number ) => boolean ): Waiting[] | null {

		const whole = members.reduce( ( most, w ) => Math.max( most, w.error ), 0 ), first = members.some( ( w ) => w.part >= 0 );
		const { mesh: raw, spots: rawSpots, without } = gathered( members, ! first && whole < begins ), n = raw.index.length / 3, target = Math.max( 1, Math.floor( ( n + without ) / 2 ) );
		report.inside += without;
		const outer = without > 0 || members.some( ( w ) => w.part < 0 && blocks[ w.block ].from >= 0 && groups[ blocks[ w.block ].from ].outer );
		/** What comes in the place of the members, `error` metres from the finest. */
		const stands = ( error: number ): void => { groups.push( { error: Math.max( error, 1e-7, whole ) * ( 1 + 1e-6 ), ball: round( members.map( ( w ) => w.ball ) ), blocks: members.filter( ( w ) => w.part < 0 ).map( ( w ) => w.block ), parts: members.filter( ( w ) => w.part >= 0 ).map( ( w ) => w.part ), outer } ); };
		// ( nothing of them is seen from outside )
		if ( n === 0 ) { stands( 0 ); return []; }
		// (corners two blocks share are one again)
		const same = new Map<string, number>(), to = new Uint32Array( rawSpots.length );
		for ( let i = 0; i < to.length; i ++ ) {

			const o = i * S, c = raw.corners, key = `${ rawSpots[ i ] } ${ c[ o + 3 ] } ${ c[ o + 4 ] } ${ c[ o + 5 ] } ${ c[ o + 6 ] } ${ c[ o + 7 ] } ${ c[ o + 8 ] }`, k = same.get( key );
			if ( k === undefined ) same.set( key, i );
			to[ i ] = k ?? i;

		}
		const m = compact( { corners: raw.corners, index: raw.index.map( ( i ) => to[ i ] ), material: raw.material } ), spots = Int32Array.from( m.was, ( i ) => rawSpots[ i ] ), locked = Uint8Array.from( spots, ( s ) => held( s ) ? 1 : 0 ), free = ! locked.includes( 1 );
		const ball = ballOf( m.corners, m.index ), spacing = Math.sqrt( areaOf( m ) / target ), patient = members.every( ( w ) => w.tried < PATIENCE );
		// (what the levels before have lost is made good here: small losses do not add up)
		const kept = members.reduce( ( k, w ) => k + w.hides, 0 ) / members.length;
		let before = - 1, cell = 0;
		/** What it hides against what its finest hides, the squares of the pictures as wide as what is left. */
		const hides = ( corners: Float32Array, index: Uint32Array, material: Uint8Array ) => {

			if ( before < 0 ) {

				cell = spacing * 0.6;
				before = hidden( m.corners, m.index, ( t ) => sheets[ m.material[ t ] ], ball, ball[ 3 ] * 1.05, cell ) / kept;

			}
			return before === 0 ? 1 : hidden( corners, index, ( t ) => sheets[ material[ t ] ], ball, ball[ 3 ] * 1.05, cell ) / before;

		};
		interface Way { corners: Float32Array; index: Uint32Array; material: Uint8Array; error: number; /** its shape's alone, for the choice */ shape: number; spots: ( corner: number ) => number; hides: number; merged: boolean }
		const ways: Way[] = [];
		// ( where enough was not seen from outside the rest stays as it is, and parts become one with their thing as fine as they were taken )
		const enough = first || ( without > 0 && n <= target );
		if ( enough ) ways.push( { corners: m.corners, index: m.index, material: m.material, error: 0, shape: 0, spots: ( c ) => spots[ c ], hides: kept, merged: false } );
		const halved = enough ? null : halve( m, locked, target ), little = halved !== null && halved.index.length / 3 <= n * STUCK && halved.index.length > 0;
		if ( little ) {

			// loose islands grow again by what their edges have lost: wider sooner than longer, or their tips would leave their places
			const { of, count } = islandsOf( halved.index, ( c ) => spots[ halved.was[ c ] ] ), fast = new Uint8Array( count ), island = new Int32Array( halved.was.length );
			halved.index.forEach( ( c, i ) => {

				const k = of[ ( i / 3 ) | 0 ];
				island[ c ] = k;
				if ( locked[ halved.was[ c ] ] ) fast[ k ] = 1;

			} );
			let share = hides( halved.corners, halved.index, halved.material ), by = 1, corners = halved.corners, far = 0;
			if ( Math.abs( share - 1 ) > 0.004 && fast.includes( 0 ) && count > 1 ) {

				const lie = lies( halved.corners, island, count );
				for ( let turn = 0; turn < 4 && Math.abs( share - 1 ) > 0.004; turn ++ ) {

					by = Math.min( 1.5, Math.max( 0.7, by * share ** - 0.8 ) );
					corners = halved.corners.slice();
					far = 0;
					for ( let c = 0; c < island.length; c ++ ) if ( ! fast[ island[ c ] ] ) {

						const o = c * S, l = island[ c ] * LIE, x = corners[ o ] - lie[ l ], y = corners[ o + 1 ] - lie[ l + 1 ], z = corners[ o + 2 ] - lie[ l + 2 ];
						const along = ( x * lie[ l + 3 ] + y * lie[ l + 4 ] + z * lie[ l + 5 ] ) * ( 1 - lie[ l + 6 ] );
						const dx = ( by - 1 ) * ( x - along * lie[ l + 3 ] ), dy = ( by - 1 ) * ( y - along * lie[ l + 4 ] ), dz = ( by - 1 ) * ( z - along * lie[ l + 5 ] );
						corners[ o ] += dx;
						corners[ o + 1 ] += dy;
						corners[ o + 2 ] += dz;
						far = Math.max( far, dx * dx + dy * dy + dz * dz );

					}
					share = hides( corners, halved.index, halved.material );

				}
				far = Math.sqrt( far );

			}
			ways.push( { corners, index: halved.index, material: halved.material, error: Math.max( halved.error, far ), shape: free ? Math.max( halve( m, locked, target, true ).error, far ) : 0, spots: ( c ) => spots[ halved.was[ c ] ], hides: share, merged: false } );

		}
		// (stand-ins lie about as far from what they stand for as they are from one another)
		const lossy = ways.length === 0 || Math.abs( ways[ 0 ].hides - 1 ) > 0.02;
		if ( ! enough && ( free ? lossy || ways[ 0 ].shape > 0.2 * spacing : ! little && ! patient ) ) {

			const j = merge( m, sheets, target, Math.imul( seed, 0x9E3779B1 ) ^ groups.length );
			let share = hides( j.corners, j.index, j.material ), by = 1, corners = j.corners;
			for ( let turn = 0; turn < 4 && Math.abs( share - 1 ) > 0.003; turn ++ ) {

				by = Math.min( 2, Math.max( 0.5, by * share ** - 0.6 ) );
				corners = grown( j, by );
				share = hides( corners, j.index, j.material );

			}
			const error = j.error * Math.max( 1, by );
			ways.push( { corners, index: j.index, material: j.material, error, shape: error, spots: () => - 1, hides: share, merged: true } );

		}
		if ( ways.length === 0 ) {

			report.stuck ++;
			for ( const w of members ) w.tried ++;
			return null;

		}
		const worth = ( w: Way ) => w.shape * ( 1 + 20 * Math.max( 0, Math.abs( w.hides - 1 ) - 0.01 ) ), best = ways.reduce( ( a, b ) => worth( b ) < worth( a ) ? b : a );
		report[ enough ? 'kept' : best.merged ? 'merged' : 'halved' ] ++;
		report.hides.push( best.hides );
		// (never nothing: only the finest is that)
		stands( best.error );
		// (corners that were at one place are so again, wherever that is now)
		const moved = new Map<number, number>(), own = new Int32Array( best.corners.length / S );
		for ( let c = 0; c < own.length; c ++ ) {

			const s = best.spots( c );
			if ( s < 0 ) own[ c ] = pool.spots ++;
			else if ( held( s ) ) own[ c ] = s;
			else {

				if ( ! moved.has( s ) ) moved.set( s, pool.spots ++ );
				own[ c ] = moved.get( s )!;

			}

		}
		const begin = pool.add( best.corners, own );
		return cut( best.index.map( ( c ) => c + begin ), best.material, groups.length - 1, best.hides, held );

	}

	const balls = [ ...( mesh.index.length > 0 ? [ ballOf( pool.data, mesh.index ) ] : [] ), ...Array.from( parts?.kind ?? [], ( k, p ) => placed( parts!.at, p, parts!.kinds[ k ].top.ball ) ) ];
	/** the error from which on levels are for one outside */
	const begins = beginsAt( Math.max( least, 2 * round( balls )[ 3 ] * OUTSIDE ) );
	/** The same or later: from there on every part has triangles of its own, of which a kind had one set for all, and those may not be many more than at the parts' coarsest, where it comes to that anyway. */
	function beginsAt( error: number ): number {

		if ( ! parts ) return error;
		const copied = ( e: number ): number => { let n = 0; for ( let p = 0; p < parts.kind.length; p ++ ) { const kind = parts.kinds[ parts.kind[ p ] ]; for ( const b of takenAt( kind, e / sizeAt( parts.at, p ) ).of ) n += kind.blocks[ b ].material.length; } return n; };
		const most = copied( Infinity ) * COPIES;
		let e = error;
		while ( copied( e ) > most ) e *= 1.1;
		return e;

	}
	let waiting: Waiting[] = mesh.index.length > 0 ? cut( mesh.index, mesh.material, - 1, 1, () => false ) : [];
	if ( parts ) for ( let p = 0; p < parts.kind.length; p ++ ) {

		const kind = parts.kinds[ parts.kind[ p ] ], { top } = kind, size = sizeAt( parts.at, p ), ball = placed( parts.at, p, top.ball ), { of, error } = takenAt( kind, begins / size );
		waiting.push( { block: - 1, part: p, of, loose: true, tried: 0, ball, error: error * size, tight: ball, hides: of[ 0 ] === top.block ? top.hides : 1 } );

	}
	while ( waiting.length > 1 || waiting[ 0 ].part >= 0 ) {

		report.levels.push( waiting.length );
		const errors = waiting.map( ( w ) => w.error ).sort( ( a, b ) => a - b );
		if ( waiting.some( ( w ) => w.part >= 0 ) || errors[ errors.length - 1 ] >= begins ) look( waiting, FINE * Math.max( begins, errors[ errors.length >> 1 ] ) );
		const loose = waiting.filter( ( w ) => w.loose ), fast = waiting.filter( ( w ) => ! w.loose );
		let list: Waiting[][];
		const owner = new Int32Array( pool.spots ).fill( - 1 );
		if ( waiting.length <= TOGETHER ) list = [ waiting ];
		else {

			// (a corner two blocks share lies on the rim of both)
			const rims = fast.map( () => [] as number[] );
			fast.forEach( ( w, b ) => {

				for ( const c of blocks[ w.block ].index ) {

					const s = pool.spot[ c ];
					owner[ s ] = owner[ s ] === - 1 || owner[ s ] === b ? b : - 2;

				}

			} );
			fast.forEach( ( w, b ) => rims[ b ].push( ...new Set( Array.from( blocks[ w.block ].index, ( c ) => pool.spot[ c ] ).filter( ( s ) => owner[ s ] === - 2 ) ) ) );
			list = [
				...joinedGroups( rims, ( b, k ) => fast[ b ].tight[ k ], TOGETHER ).map( ( g ) => g.map( ( b ) => fast[ b ] ) ),
				...packed( loose.map( ( _, i ) => i ), ( i, k ) => loose[ i ].tight[ k ], () => 1, TOGETHER ).map( ( g ) => g.map( ( i ) => loose[ i ] ) ),
			];
			owner.fill( - 1 );
			list.forEach( ( g, k ) => {

				for ( const w of g ) if ( ! w.loose ) for ( const c of blocks[ w.block ].index ) {

					const s = pool.spot[ c ];
					owner[ s ] = owner[ s ] === - 1 || owner[ s ] === k ? k : - 2;

				}

			} );

		}
		waiting = list.flatMap( ( g ) => thin( g, ( s ) => s < owner.length && owner[ s ] === - 2 ) ?? g );

	}
	const [ last ] = waiting;
	report.levels.push( 1 );
	groups.push( { error: Infinity, ball: last.ball, blocks: [ last.block ], parts: [], outer: blocks[ last.block ].from >= 0 && groups[ blocks[ last.block ].from ].outer } );
	return { name, materials, corners: pool.data.subarray( 0, pool.count * S ), spots: pool.spot.subarray( 0, pool.count ), blocks, groups, parts, top: { block: last.block, ball: last.ball, error: last.error, hides: last.hides }, report };

}
