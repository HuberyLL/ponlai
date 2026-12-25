// Where on its body each point of a creature's skin lies, in terms that every creature shares: how much of
// it is head or leg or tail, how far along that part, how high between belly and back. A coat, a marking
// and a row of feathers are given in these terms, so the same numbers fit a fox, a horse and a crow.
import type { Skin } from './Skin.ts';
import type { Skeleton } from './Bones.ts';
import type { Build } from './Stance.ts';
import { clamp, dot, size, smooth, sub, unit, type Vec } from './Vec.ts';
import { HELD, spread } from './Skin.ts';
import { noise3 } from '../util/noise.ts';

export const PARTS = [ 'head', 'ear', 'neck', 'trunk', 'fore', 'hind', 'tail' ] as const;
export type Part = typeof PARTS[ number ];

export interface Regions {
	/** how much of each point is of a part: together 1 */
	share: Record<Part, Float32Array>;
	/** How far along it: on the head 0 at the nose, 1 at the eye, 2 at the skull's foot; on the neck and the trunk 0 before and 1 behind; on a limb, an ear and a tail 0 at its root and 1 at its end. */
	along: Record<Part, Float32Array>;
	/** the body's length from the nose to the tail's root: noise and edges are measured by it */
	long: number;
}

/** Each bone's part and how far along it both its ends are. */
function runsOf( s: Skeleton, build: Build, tails: string[][], face: ( v: Vec ) => number ) {

	const part: number[] = s.names.map( () => - 1 ), run: ( ( v: Vec ) => number )[] = s.names.map( () => () => 0 );
	const chain = ( of: Part, names: { name: string; back?: boolean }[], side: number ) => {

		const bones = names.map( ( n ) => ( { i: s.find( n.name, side ), back: n.back } ) ), long = bones.map( ( { i } ) => size( sub( s.to[ i ], s.from[ i ] ) ) ), all = long.reduce( ( a, b ) => a + b, 0 );
		let at = 0;
		bones.forEach( ( { i, back }, k ) => {

			const a = at / all, b = ( at += long[ k ] ) / all, way = sub( s.to[ i ], s.from[ i ] ), l = dot( way, way );
			part[ i ] = PARTS.indexOf( of );
			run[ i ] = ( v ) => { const t = clamp( dot( sub( v, s.from[ i ] ), way ) / l, 0, 1 ); return back ? b + ( a - b ) * t : a + ( b - a ) * t; };

		} );

	};
	const [ hips, ...trunk ] = build.trunk;
	chain( 'trunk', [ ...trunk.slice().reverse().map( ( name ) => ( { name, back: true } ) ), { name: hips } ], 1 );
	chain( 'neck', build.neck.slice().reverse().map( ( name ) => ( { name, back: true } ) ), 1 );
	for ( const tail of tails ) for ( const side of [ 1, - 1 ] ) chain( 'tail', tail.map( ( name ) => ( { name } ) ), side );
	for ( const side of [ 1, - 1 ] ) {

		build.legs.forEach( ( l ) => chain( l.blade ? 'fore' : 'hind', [ l.blade, l.upper, l.lower, l.foot, l.toes ].filter( ( n ) => n !== undefined ).map( ( name ) => ( { name } ) ), side ) );
		if ( build.ears ) chain( 'ear', [ { name: build.ears } ], side );

	}
	for ( const name of [ build.head, build.jaw ] ) if ( name ) { const i = s.find( name ); part[ i ] = 0; run[ i ] = face; }
	return { part, run };

}

export function regionsOf( skin: Skin, s: Skeleton, build: Build, tails: string[][], marks: Record<string, Vec>, eye: Vec ): Regions {

	const P = skin.position, n = P.length / 3, foot = s.from[ s.find( build.head ) ], nose = marks.nose, axis = sub( foot, nose ), all = dot( axis, axis ), at = ( v: Vec ) => dot( sub( v, nose ), axis ) / all, middle = at( [ 0, eye[ 1 ], eye[ 2 ] ] );
	const { part, run } = runsOf( s, build, tails, ( v ) => { const t = at( v ); return clamp( t < middle ? t / middle : 1 + ( t - middle ) / ( 1 - middle ), 0, 2 ); } );
	const make = () => Object.fromEntries( PARTS.map( ( p ) => [ p, new Float32Array( n ) ] ) ) as Record<Part, Float32Array>, share = make(), along = make();
	for ( let i = 0; i < n; i ++ ) {

		const v: Vec = [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ];
		for ( let k = i * HELD; k < ( i + 1 ) * HELD; k ++ ) {

			const w = skin.held[ k ], b = skin.bone[ k ];
			if ( ! w || part[ b ] < 0 ) continue;
			const p = PARTS[ part[ b ] ];
			share[ p ][ i ] += w; along[ p ][ i ] += w * run[ b ]( v );

		}
		for ( const p of PARTS ) if ( share[ p ][ i ] ) along[ p ][ i ] /= share[ p ][ i ];

	}
	const hips = s.to[ s.find( build.trunk[ 0 ] ) ];
	return { share, along, long: size( sub( nose, hips ) ) };

}

/** A height, or a line of them: how far along the part, and how high there. */
export type Level = number | [ number, number ][];

/** A stretch of a body, told by what lies in it. What is left out does not matter. An edge given as the coordinate's own end is none. */
export interface Where {
	on?: Part | Part[];
	/** between these heights, from the belly at -1 to the back at 1 */
	high?: [ Level, Level ];
	/** between these shares of the way along the part ( `Regions.along` ) */
	along?: [ number, number ];
	/** in the hollow of the ear, or on its back */
	inner?: boolean;
	/** no further than this from a bare part of the body, or from an eye's middle ( in its radii ) */
	beside?: [ string, number ];
	/** how softly it ends, how ragged its edge is, and how long the edge's bays are, in the body's length */
	soft?: number;
	ragged?: number;
	grain?: number;
}

/** What `where` asks for is answered against. */
export interface Ground { skin: Skin; regions: Regions; parts: string[]; eyes: { at: Vec; radius: number }[] }

const level = ( l: Level, t: number ) => {

	if ( typeof l === 'number' ) return l;
	let i = 0;
	while ( i < l.length - 2 && l[ i + 1 ][ 0 ] < t ) i ++;
	const [ [ a, p ], [ b, q ] ] = [ l[ i ], l[ i + 1 ] ];
	return p + ( q - p ) * smooth( a, b, t );

};
const span = ( x: number, [ a, b ]: [ number, number ], soft: number, low: number, high: number ) => ( a <= low ? 1 : smooth( a - soft, a + soft, x ) ) * ( b >= high ? 1 : smooth( b + soft, b - soft, x ) );

/** How much of each point lies in a stretch, 0 to 1. */
export function within( { skin, regions, parts, eyes }: Ground, where: Where | undefined, seed = 0 ): Float32Array {

	const P = skin.position, n = P.length / 3, out = new Float32Array( n ).fill( 1 );
	if ( ! where ) return out;
	const on = where.on ? [ where.on ].flat() : [ ...PARTS ], soft = where.soft ?? 0.06, ragged = where.ragged ?? 0.05, grain = ( where.grain ?? 0.03 ) * regions.long;
	const far = where.beside && ( where.beside[ 0 ] === 'eye' ? null : besideOf( skin, parts.indexOf( where.beside[ 0 ] ), where.beside[ 1 ] * 2 ) );
	for ( let i = 0; i < n; i ++ ) {

		const x = P[ i * 3 ] / grain + seed * 17.3, y = P[ i * 3 + 1 ] / grain, z = P[ i * 3 + 2 ] / grain, r = ragged ? ragged * ( noise3( x, y, z ) + 0.5 * noise3( 2.3 * x, 2.3 * y, 2.3 * z ) ) : 0;
		let k = 0;
		for ( const p of on ) {

			const s = regions.share[ p ][ i ], t = regions.along[ p ][ i ];
			if ( s ) k += s * ( where.along ? span( t + r, where.along, soft, 0, p === 'head' ? 2 : 1 ) : 1 ) * ( where.high ? span( skin.high[ i ] + 2 * r, [ level( where.high[ 0 ], t ), level( where.high[ 1 ], t ) ], 2 * soft, - 1, 1 ) : 1 );

		}
		if ( where.inner !== undefined ) k *= where.inner ? skin.inner[ i ] : 1 - skin.inner[ i ];
		if ( where.beside ) {

			const [ , reach ] = where.beside, d = far ? far[ i ] / reach : Math.min( ...eyes.flatMap( ( e ) => [ 1, - 1 ].map( ( s ) => Math.hypot( P[ i * 3 ] - s * e.at[ 0 ], P[ i * 3 + 1 ] - e.at[ 1 ], P[ i * 3 + 2 ] - e.at[ 2 ] ) / e.radius ) ) ) / reach;
			k *= smooth( 1 + 4 * soft, 1 - 4 * soft, d + 3 * r );

		}
		out[ i ] = k;

	}
	return out;

}

/** How far each point is from a bare part of the skin, up to `limit`. */
export function besideOf( skin: Skin, part: number, limit: number ): Float32Array {

	const P = skin.position, n = P.length / 3, far = new Float32Array( n ).fill( Infinity );
	if ( part < 0 ) return far;
	let open: number[] = [];
	for ( let i = 0; i < n; i ++ ) if ( skin.part[ i ] === part && skin.bare[ i ] > 0.5 ) { far[ i ] = 0; open.push( i ); }
	while ( open.length ) {

		const next: number[] = [];
		for ( const i of open ) for ( let k = skin.start[ i ]; k < skin.start[ i + 1 ]; k ++ ) {

			const j = skin.round[ k ], d = far[ i ] + Math.hypot( P[ i * 3 ] - P[ j * 3 ], P[ i * 3 + 1 ] - P[ j * 3 + 1 ], P[ i * 3 + 2 ] - P[ j * 3 + 2 ] );
			if ( d < far[ j ] - 1e-6 && d < limit ) { far[ j ] = d; next.push( j ); }

		}
		open = next;

	}
	return far;

}

/** The way hair, feathers and scales lie: away from the nose along the skin, round the eyes, and down the sides by its own weight ( `sag` ). */
export function flowOf( { skin, regions, eyes }: Ground, sag: number ): Float32Array {

	const P = skin.position, N = skin.normal, n = P.length / 3, { share, along } = regions, out = new Float32Array( n * 3 );
	for ( let i = 0; i < n; i ++ ) {

		const o = i * 3, a: Vec = [ skin.away[ o ], skin.away[ o + 1 ], skin.away[ o + 2 ] ], nn: Vec = [ N[ o ], N[ o + 1 ], N[ o + 2 ] ], side = Math.max( 0, 1 - Math.abs( skin.high[ i ] ) );
		const pull = sag * ( share.head[ i ] * side * smooth( 0.7, 1.5, along.head[ i ] ) + share.neck[ i ] * ( 0.3 + 0.7 * side ) + 0.75 * share.trunk[ i ] * side + 0.3 * ( share.fore[ i ] + share.hind[ i ] ) );
		let f: Vec = [ a[ 0 ] + pull * nn[ 1 ] * nn[ 0 ], a[ 1 ] - pull * ( 1 - nn[ 1 ] * nn[ 1 ] ), a[ 2 ] + pull * nn[ 1 ] * nn[ 2 ] ];
		for ( const e of eyes ) {

			const s = P[ o ] < 0 ? - 1 : 1, d = sub( [ P[ o ], P[ o + 1 ], P[ o + 2 ] ], [ e.at[ 0 ] * s, e.at[ 1 ], e.at[ 2 ] ] ), far = size( d ) / e.radius;
			if ( far > 2.6 ) continue;
			// (it parts before the eye and closes behind it: what would lead back to the nose is left out)
			const out = dot( d, nn ), t = sub( d, [ nn[ 0 ] * out, nn[ 1 ] * out, nn[ 2 ] * out ] ), against = Math.min( 0, dot( t, a ) ), r = unit( sub( t, [ a[ 0 ] * against, a[ 1 ] * against, a[ 2 ] * against ] ) ), k = 1.6 * ( 1 - smooth( 1.1, 2.6, far ) );
			f = [ f[ 0 ] + r[ 0 ] * k, f[ 1 ] + r[ 1 ] * k, f[ 2 ] + r[ 2 ] * k ];

		}
		out.set( unit( f ), o );

	}
	return spread( skin, out, 3, 4 );

}
