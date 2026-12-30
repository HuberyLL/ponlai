// Solids of a small made-up world as the light round the eye knows what stands in it ( light/Around.ts ): each a thing of its own that is never
// drawn for the eye, with points strewn over it. What the eye sees of them is a guest ( guests/Solids.ts ), which may be opened while
// its shade stays.
import { build, CORNER, meshoptReady, pack } from '../../render/detail/data.ts';
import type { Told } from '../light/Around.ts';
import { CELL, ENTRY, LEAST, MOST, ONE } from '../things/format.ts';
import type { Built } from '../things/Things.ts';
import { SIZE } from './Land.ts';

/** Triangles, against the clock from where they are seen: three numbers a corner, and the way each faces. */
export interface Shape { places: Float32Array; faces: Float32Array; index: Uint32Array }
/** One that stands in the world where its shape says, moved by `at`, metres; `colour`: linear. */
export interface PlainSolid { shape: Shape; at: readonly [ number, number, number ]; colour: readonly [ number, number, number ]; rough: number }

/** a thing's size is kept in a byte ( things/format.ts ), and none of its numbers is 1: so a solid is made larger by what the nearest is short of it */
const SIZED = 109, LARGER = 1 / ( LEAST + SIZED / 255 * ( MOST - LEAST ) );
/** the finest cells its points serve, metres, how much surface one of them stands for, square metres, and the most of them in a set ( tools/world/strew.mjs ) */
const FINEST = 0.25, EACH = 0.17 * FINEST ** 2, CLUMP = 24576;
/** what light knows a stone as ( render/light/common.wgsl ): nothing is seen through it, and no wind moves it */
export const STONE = 8 + 64;
/** how much a common dull surface mirrors, as the light asks it */
const DULL = { shine: 0.5, waxy: 1, sheen: 0.025 };

/** Points strewn evenly over a shape; any first part of a set of them is strewn evenly too. */
function strewn( { places, index }: Shape, thing: number, material: number, sets: { thing: number; material: number; firstPoint: number; points: number; finest: number; ball: [ number, number, number, number ] }[], out: Float32Array[], total: number ): number {

	const at = ( c: number, a: number ): number => places[ c * 3 + a ] * LARGER, ends: number[] = [];
	let area = 0, seed = thing + 1;
	for ( let t = 0; t < index.length; t += 3 ) {

		const [ a, b, c ] = index.subarray( t, t + 3 ), e = [ 0, 1, 2 ].map( ( k ) => at( b, k ) - at( a, k ) ), f = [ 0, 1, 2 ].map( ( k ) => at( c, k ) - at( a, k ) );
		ends.push( area += Math.hypot( e[ 1 ] * f[ 2 ] - e[ 2 ] * f[ 1 ], e[ 2 ] * f[ 0 ] - e[ 0 ] * f[ 2 ], e[ 0 ] * f[ 1 ] - e[ 1 ] * f[ 0 ] ) / 2 );

	}
	const lot = (): number => { seed = Math.imul( seed ^ seed >>> 15, 2246822519 ) + 0x6d2b79f5 | 0; return ( ( seed ^ seed >>> 14 ) >>> 0 ) / 4294967296; };
	const many = Math.max( 8, Math.round( area / EACH ) ), clumps = Math.ceil( many / CLUMP );
	for ( let n = 0, t = 0; n < clumps; n ++ ) {

		const from = Math.floor( many * n / clumps ), count = Math.floor( many * ( n + 1 ) / clumps ) - from, points = new Float32Array( count * 8 ), low = [ Infinity, Infinity, Infinity ], high = [ - Infinity, - Infinity, - Infinity ];
		// ( each next one falls into the widest gap )
		const order = Uint32Array.from( { length: count }, ( _, k ) => k ).sort( ( a, b ) => a * 0.6180339887 % 1 - b * 0.6180339887 % 1 );
		for ( let k = 0; k < count; k ++ ) {

			const v = ( from + k + lot() ) / many * area;
			while ( t < ends.length - 1 && ends[ t ] < v ) t ++;
			const [ a, b, c ] = index.subarray( t * 3, t * 3 + 3 ), p = order[ k ] * 8;
			let f = lot(), g = lot();
			if ( f + g > 1 ) { f = 1 - f; g = 1 - g; }
			const e = [ 0, 1, 2 ].map( ( q ) => at( b, q ) - at( a, q ) ), h = [ 0, 1, 2 ].map( ( q ) => at( c, q ) - at( a, q ) ), n_ = [ e[ 1 ] * h[ 2 ] - e[ 2 ] * h[ 1 ], e[ 2 ] * h[ 0 ] - e[ 0 ] * h[ 2 ], e[ 0 ] * h[ 1 ] - e[ 1 ] * h[ 0 ] ], long = Math.hypot( ...n_ ) || 1;
			for ( let q = 0; q < 3; q ++ ) { const x = points[ p + q ] = at( a, q ) + f * e[ q ] + g * h[ q ]; points[ p + 3 + q ] = n_[ q ] / long; low[ q ] = Math.min( low[ q ], x ); high[ q ] = Math.max( high[ q ], x ); }
			points[ p + 6 ] = area / many;

		}
		const middle = low.map( ( l, q ) => ( l + high[ q ] ) / 2 );
		sets.push( { thing, material, firstPoint: total, points: count, finest: FINEST, ball: [ middle[ 0 ], middle[ 1 ], middle[ 2 ], Math.hypot( ...high.map( ( h, q ) => h - middle[ q ] ) ) ] } );
		out.push( points );
		total += count;

	}
	return total;

}

/** What `Things` and `Around` ask for, of these solids. There is always one kind of thing, for an empty list is none for the card. */
export async function solidsOf( solids: readonly PlainSolid[] ): Promise<{ built: Built; packed: Omit<ReturnType<typeof pack>, 'roots' | 'materials'>; list: Uint32Array; read: ( from: number, bytes: number ) => Promise<ArrayBuffer>; told: Omit<Told, 'soil'> }> {

	await meshoptReady();
	const grain: Shape = { places: Float32Array.of( 0, 0, 0, 0, 0, 1, 1, 0, 0 ), faces: Float32Array.of( 0, 1, 0, 0, 1, 0, 0, 1, 0 ), index: Uint32Array.of( 0, 1, 2 ) };
	const all: readonly PlainSolid[] = solids.length ? solids : [ { shape: grain, at: [ 0, 0, 0 ], colour: [ 0.2, 0.2, 0.2 ], rough: 1 } ];
	if ( all.length > 256 ) throw new RangeError( `A small world holds 256 solids, not ${ all.length }.` );
	const lookOf = ( { colour, rough }: PlainSolid ): string => [ ...colour, rough ].join( ' ' );
	const things = all.map( ( one, k ) => {

		const { places, faces, index } = one.shape, count = places.length / 3, corners = new Float32Array( count * CORNER.size );
		for ( let c = 0; c < count; c ++ ) for ( let a = 0; a < 3; a ++ ) { corners[ c * CORNER.size + CORNER.place + a ] = places[ c * 3 + a ] * LARGER; corners[ c * CORNER.size + CORNER.normal + a ] = faces[ c * 3 + a ]; }
		return build( `solid/${ k }`, { corners, index, material: new Uint8Array( index.length / 3 ) }, [ { name: lookOf( one ), sheet: false } ] );

	} ), { roots, materials, ...packed } = pack( things ), names = materials.map( ( m ) => m.name ), looks = names.map( ( name ) => all.find( ( one ) => lookOf( one ) === name )! );
	const sets: Parameters<typeof strewn>[ 3 ] = [], points: Float32Array[] = [];
	all.reduce( ( total, one, k ) => strewn( one.shape, k, names.indexOf( lookOf( one ) ), sets, points, total ), 0 );
	const laid = new Float32Array( points.reduce( ( n, p ) => n + p.length, 0 ) );
	points.reduce( ( at, p ) => { laid.set( p, at ); return at + p.length; }, 0 );
	// ( they stand by their cells, as what is fetched near the eye does )
	const by = new Map<string, number[]>(), cell = ( v: number ): number => Math.floor( ( v + SIZE / 2 ) / CELL );
	solids.forEach( ( { at: [ x, , z ] }, k ) => { const key = `${ cell( x ) } ${ cell( z ) }`; by.set( key, [ ...by.get( key ) ?? [], k ] ); } );
	const stand = new ArrayBuffer( Math.max( 1, solids.length ) * ONE * 4 ), f = new Float32Array( stand ), u = new Uint32Array( stand ), list: number[] = [];
	let first = 0;
	for ( const [ key, those ] of by ) {

		list.push( ...key.split( ' ' ).map( Number ), 1, first, those.length );
		for ( const k of those ) { const o = first ++ * ONE; f.set( solids[ k ].at, o ); u[ o + 3 ] = k | SIZED << 16; u[ o + 4 ] = 127 | 127 << 8; }

	}
	if ( list.length % ENTRY ) throw new Error( 'solids: a list of another form' );
	return {
		built: { form: packed.form, side: 4, sheets: 0, things: roots.map( ( { name, node, ball, finest } ) => ( { name, kind: 'solid', height: ball[ 1 ] + ball[ 3 ], node, ball, finest, unseen: true } ) ), materials: materials.map( ( m ) => ( { ...m, surface: { kind: 'stone', relief: 0 } } ) ) },
		packed, list: Uint32Array.from( list ), read: ( from, bytes ) => Promise.resolve( stand.slice( from, from + bytes ) ),
		told: { points: laid.buffer, sets, kinds: all.map( () => 'firm' as const ), materials: looks.map( ( { colour, rough } ) => ( { front: [ ...colour ], gloss: rough, through: [ 0, 0, 0 ], matt: rough, kind: STONE, ...DULL } ) ) },
	};

}
