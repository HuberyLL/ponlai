// Where on its body each point of a creature's skin lies, in terms that every creature shares: how much of
// it is head or leg or tail, how far along that part, how high between belly and back. A coat, a marking
// and a row of feathers are given in these terms, so the same numbers fit a fox, a horse and a crow.
import type { Skin } from './Skin.ts';
import type { Skeleton } from './Bones.ts';
import type { Build } from './Stance.ts';
import { blend, clamp, cross, dot, size, smooth, squareTo, sub, unit, type Vec } from './Vec.ts';
import { HELD, spread } from './Skin.ts';
import { noise3 } from '../util/noise.ts';

export const PARTS = [ 'head', 'ear', 'barbel', 'neck', 'trunk', 'fore', 'hind', 'tail', 'wing', 'shell' ] as const;
export type Part = typeof PARTS[ number ];

export interface Regions {
	/** how much of each point is of a part: together 1 */
	share: Record<Part, Float32Array>;
	/** How far along it: on the head 0 at the nose, 1 at the eye, 2 at the skull's foot; on the neck and the trunk 0 before and 1 behind; on a shell too; on a limb, an ear, a wing and a tail 0 at its root and 1 at its end. */
	along: Record<Part, Float32Array>;
	/** the body's length from the nose to the tail's root: noise and edges are measured by it */
	long: number;
}

/** The bones' names by the chains that they make, each from its root out: every tail, every pair of barbels. */
export type Chains = Partial<Record<'tail' | 'barbel', string[][]>>;

/** Each bone's part and how far along it both its ends are. */
function runsOf( s: Skeleton, build: Build, chains: Chains, face: ( v: Vec ) => number ) {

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
	if ( build.shell ) chain( 'shell', [ { name: build.shell } ], 1 );
	for ( const [ of, all ] of Object.entries( chains ) as [ keyof Chains, string[][] ][] ) for ( const names of all ) for ( const side of [ 1, - 1 ] ) chain( of, names.map( ( name ) => ( { name } ) ), side );
	for ( const side of [ 1, - 1 ] ) {

		build.legs.forEach( ( l, k ) => chain( l.blade || k > 0 ? 'fore' : 'hind', [ l.blade, l.upper, l.lower, l.foot, l.toes ].filter( ( n ) => n !== undefined ).map( ( name ) => ( { name } ) ), side ) );
		if ( build.ears ) chain( 'ear', [ { name: build.ears } ], side );
		for ( const wing of build.wings ?? [] ) chain( 'wing', wing.arm.map( ( name ) => ( { name } ) ), side );

	}
	for ( const name of [ build.head, build.jaw ] ) if ( name ) { const i = s.find( name ); part[ i ] = 0; run[ i ] = face; }
	return { part, run };

}

export function regionsOf( skin: Skin, s: Skeleton, build: Build, chains: Chains, marks: Record<string, Vec>, eye: Vec ): Regions {

	const P = skin.position, n = P.length / 3, foot = s.from[ s.find( build.head ) ], nose = marks.nose, axis = sub( foot, nose ), all = dot( axis, axis ), at = ( v: Vec ) => dot( sub( v, nose ), axis ) / all, middle = at( [ 0, eye[ 1 ], eye[ 2 ] ] );
	const { part, run } = runsOf( s, build, chains, ( v ) => { const t = at( v ); return clamp( t < middle ? t / middle : 1 + ( t - middle ) / ( 1 - middle ), 0, 2 ); } );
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
		// ( a throat's skin is stretched from the jaw to the breast: what goes with both of them lies on the neck )
		const both = share.neck[ i ] ? Math.min( share.head[ i ], share.trunk[ i ] ) : 0;
		share.head[ i ] -= both; share.trunk[ i ] -= both; share.neck[ i ] += 2 * both;

	}
	const hips = s.to[ s.find( build.trunk[ 0 ] ) ];
	return { share, along, long: size( sub( nose, hips ) ) };

}

/** A height, or a line of them: how far along the part, and how high there. */
export type Level = number | [ number, number ][];

/** A stretch of a body, told by what lies in it. What is left out does not matter. An edge given as the coordinate's own end is none. */
export interface Where {
	on?: Part | Part[];
	/** only what follows this bone, as a lower jaw does */
	of?: string;
	/** between these heights, from the belly at -1 to the back at 1 */
	high?: [ Level, Level ];
	/** between these shares of the way along the part ( `Regions.along` ) */
	along?: [ number, number ];
	/** in the hollow of the ear ( 1 ) or on its back ( 0 ), or between two shares of the way from the one to the other: its rim */
	inner?: boolean | [ number, number ];
	/** no further than this from a bare part of the body, or from an eye's middle ( in its radii ) */
	beside?: [ string, number ];
	/** no further than this from one of the body's marks: the chin, the nose, … */
	near?: [ string, number ];
	/** where the skin lies under what is round it, between so deep and so deep, in the kind's unit: seams, wrinkles, the lines between a shell's plates; below nought what stands out */
	hollow?: [ number, number ];
	/** no further than this from where one of its whiskers stands */
	whisker?: number;
	/** Along a line drawn beside an eye, as what an eye is lined with: its points by the eye's corners, -1 at the inner one and 1 at the outer one, and up from there, and how far to either side it reaches at each, all in halves of the opening's length. */
	line?: [ number, number, number ][];
	/** how softly it ends, how ragged its edge is, and how long the edge's bays are, in the body's length */
	soft?: number;
	ragged?: number;
	grain?: number;
}

/** What `where` asks for is answered against. */
export interface Ground { skin: Skin; bones: Skeleton; regions: Regions; parts: string[]; eyes: { at: Vec; radius: number }[]; marks: Record<string, Vec>; whiskers?: Vec[] }

const level = ( l: Level, t: number ) => {

	if ( typeof l === 'number' ) return l;
	let i = 0;
	while ( i < l.length - 2 && l[ i + 1 ][ 0 ] < t ) i ++;
	const [ [ a, p ], [ b, q ] ] = [ l[ i ], l[ i + 1 ] ];
	return p + ( q - p ) * smooth( a, b, t );

};
const span = ( x: number, [ a, b ]: [ number, number ], soft: number, low: number, high: number ) => ( a <= low ? 1 : smooth( a - soft, a + soft, x ) ) * ( b >= high ? 1 : smooth( b + soft, b - soft, x ) );

/** An eye's corners, of the left side, read off the rim of its lids: the inner one, then the outer one. */
function cornersOf( { skin, parts, marks }: Ground, { at, radius }: Ground['eyes'][ number ] ): [ Vec, Vec ] {

	const P = skin.position, lid = parts.indexOf( 'lid' ), rim: Vec[] = [];
	for ( let i = 0; i < P.length / 3; i ++ ) if ( P[ i * 3 ] > 0 && skin.part[ i ] === lid && skin.bare[ i ] > 0.5 ) { const v: Vec = [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ]; if ( size( sub( v, at ) ) < 2.4 * radius ) rim.push( v ); }
	if ( ! rim.length ) throw new Error( 'an eye is lined by the rim of its lids: this body has none' );
	// ( the two that lie farthest apart )
	const farthest = ( from: Vec ) => rim.reduce( ( a, b ) => size( sub( b, from ) ) > size( sub( a, from ) ) ? b : a ), a = farthest( at ), b = farthest( a );
	return size( sub( a, marks.nose ) ) < size( sub( b, marks.nose ) ) ? [ a, b ] : [ b, a ];

}

/** How far each point is from a line drawn beside the eyes, in the breadths that it has there. */
function fromLine( ground: Ground, line: [ number, number, number ][] ): Float32Array {

	const { skin, eyes } = ground, P = skin.position, N = skin.normal, n = P.length / 3, far = new Float32Array( n ).fill( Infinity ), most = 0.4 + Math.max( ...line.map( ( [ a, b, c ] ) => Math.hypot( a, b ) + 2 * c ) );
	for ( const eye of eyes ) {

		const [ inner, outer ] = cornersOf( ground, eye ), mid = blend( inner, outer, 0.5 ), half = size( sub( outer, inner ) ) / 2, back = unit( sub( outer, inner ) );
		// ( the plane it is drawn in is the skin's own round the eye )
		let out: Vec = [ 0, 0, 0 ];
		for ( let i = 0; i < n; i ++ ) if ( P[ i * 3 ] > 0 ) { const d = Math.hypot( P[ i * 3 ] - mid[ 0 ], P[ i * 3 + 1 ] - mid[ 1 ], P[ i * 3 + 2 ] - mid[ 2 ] ) / half; if ( d > 1.1 && d < 1.9 ) out = [ out[ 0 ] + N[ i * 3 ], out[ 1 ] + N[ i * 3 + 1 ], out[ 2 ] + N[ i * 3 + 2 ] ]; }
		out = squareTo( out, back );
		const up = cross( back, out ), sign = up[ 1 ] < 0 ? - 1 : 1;
		for ( let i = 0; i < n; i ++ ) {

			const d: Vec = [ ( Math.abs( P[ i * 3 ] ) - mid[ 0 ] ) / half, ( P[ i * 3 + 1 ] - mid[ 1 ] ) / half, ( P[ i * 3 + 2 ] - mid[ 2 ] ) / half ];
			if ( size( d ) > most ) continue;
			const x = dot( d, back ), y = sign * dot( d, up );
			for ( let k = 0; k < line.length - 1; k ++ ) {

				const [ ax, ay, aw ] = line[ k ], [ bx, by, bw ] = line[ k + 1 ], t = clamp( ( ( x - ax ) * ( bx - ax ) + ( y - ay ) * ( by - ay ) ) / ( ( bx - ax ) ** 2 + ( by - ay ) ** 2 || 1 ), 0, 1 );
				far[ i ] = Math.min( far[ i ], Math.hypot( x - ax - t * ( bx - ax ), y - ay - t * ( by - ay ) ) / ( aw + ( bw - aw ) * t ) );

			}

		}

	}
	return far;

}

const DEEP = new WeakMap<Skin, Float32Array>();

/** How deep each point lies under the skin round it once that is evened out, in the kind's unit. */
function hollowOf( skin: Skin ): Float32Array {

	const known = DEEP.get( skin );
	if ( known ) return known;
	const even = spread( skin, Float32Array.from( skin.position ), 3, 14 ), { position: P, normal: N } = skin, out = Float32Array.from( { length: P.length / 3 }, ( _, i ) => ( even[ i * 3 ] - P[ i * 3 ] ) * N[ i * 3 ] + ( even[ i * 3 + 1 ] - P[ i * 3 + 1 ] ) * N[ i * 3 + 1 ] + ( even[ i * 3 + 2 ] - P[ i * 3 + 2 ] ) * N[ i * 3 + 2 ] );
	DEEP.set( skin, out );
	return out;

}

/** How much of each point lies in a stretch, or in any of some, 0 to 1. */
export function within( ground: Ground, where: Where | Where[] | undefined, seed = 0 ): Float32Array {

	if ( Array.isArray( where ) ) { const each = where.map( ( w, k ) => within( ground, w, seed + 0.37 * k ) ); return each[ 0 ].map( ( _, i ) => Math.min( 1, each.reduce( ( s, e ) => s + e[ i ], 0 ) ) ); }
	const { skin, regions, parts, eyes } = ground, P = skin.position, n = P.length / 3, out = new Float32Array( n ).fill( 1 );
	if ( ! where ) return out;
	const on = where.on ? [ where.on ].flat() : [ ...PARTS ], soft = where.soft ?? 0.06, ragged = where.ragged ?? 0.05, grain = ( where.grain ?? 0.03 ) * regions.long;
	const far = where.beside && ( where.beside[ 0 ] === 'eye' ? null : besideOf( skin, parts.indexOf( where.beside[ 0 ] ), where.beside[ 1 ] * 2 ) ), line = where.line && fromLine( ground, where.line ), deep = where.hollow && hollowOf( skin ), held = where.of && [ 1, - 1 ].map( ( side ) => ground.bones.find( where.of!, side ) );
	for ( let i = 0; i < n; i ++ ) {

		const x = P[ i * 3 ] / grain + seed * 17.3, y = P[ i * 3 + 1 ] / grain, z = P[ i * 3 + 2 ] / grain, r = ragged ? ragged * ( noise3( x, y, z ) + 0.5 * noise3( 2.3 * x, 2.3 * y, 2.3 * z ) ) : 0;
		let k = 0;
		for ( const p of on ) {

			const s = regions.share[ p ][ i ], t = regions.along[ p ][ i ];
			if ( s ) k += s * ( where.along ? span( t + r, where.along, soft, 0, p === 'head' ? 2 : 1 ) : 1 ) * ( where.high ? span( skin.high[ i ] + 2 * r, [ level( where.high[ 0 ], t ), level( where.high[ 1 ], t ) ], 2 * soft, - 1, 1 ) : 1 );

		}
		if ( held ) { let w = 0; for ( let j = i * HELD; j < ( i + 1 ) * HELD; j ++ ) if ( held.includes( skin.bone[ j ] ) ) w += skin.held[ j ]; k *= smooth( 0.25, 0.75, w ); }
		if ( where.inner !== undefined ) k *= Array.isArray( where.inner ) ? span( skin.inner[ i ], where.inner, soft, 0, 1 ) : where.inner ? skin.inner[ i ] : 1 - skin.inner[ i ];
		if ( deep ) k *= smooth( where.hollow![ 0 ], where.hollow![ 1 ], deep[ i ] );
		if ( where.beside ) {

			const [ , reach ] = where.beside, d = far ? far[ i ] / reach : Math.min( ...eyes.flatMap( ( e ) => [ 1, - 1 ].map( ( s ) => Math.hypot( P[ i * 3 ] - s * e.at[ 0 ], P[ i * 3 + 1 ] - e.at[ 1 ], P[ i * 3 + 2 ] - e.at[ 2 ] ) / e.radius ) ) ) / reach;
			k *= smooth( 1 + 4 * soft, 1 - 4 * soft, d + 3 * r );

		}
		if ( line ) k *= smooth( 1 + 4 * soft, 1 - 4 * soft, line[ i ] + 2 * r );
		if ( where.near ) { const m = ground.marks[ where.near[ 0 ] ]; k *= smooth( 1 + 4 * soft, 1 - 4 * soft, Math.hypot( P[ i * 3 ] - m[ 0 ], P[ i * 3 + 1 ] - m[ 1 ], P[ i * 3 + 2 ] - m[ 2 ] ) / where.near[ 1 ] + 2 * r ); }
		if ( where.whisker && k ) { let d = Infinity; for ( const w of ground.whiskers ?? [] ) d = Math.min( d, Math.hypot( Math.abs( P[ i * 3 ] ) - w[ 0 ], P[ i * 3 + 1 ] - w[ 1 ], P[ i * 3 + 2 ] - w[ 2 ] ) ); k *= smooth( 1 + 4 * soft, 1 - 4 * soft, d / where.whisker + 2 * r ); }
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
		// ( over a wing, which rests spread, to its rear edge and a little toward its tip )
		if ( share.wing[ i ] ) f = blend( f, squareTo( [ Math.sign( P[ o ] ) * ( 0.25 + 0.5 * along.wing[ i ] ), 0, - 1 ], nn ), share.wing[ i ] );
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
