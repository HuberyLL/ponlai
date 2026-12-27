// The one skin that all beasts on four legs have in common: the cat's, whose lids, lips, ears and toes are sculpted in full. It is laid
// once onto every other animal of the library ( lay.mjs ), and since all of them then have the same points, any of them can be mixed with
// any other, place by place ( mixed.mjs ). What is told of a point once, by its own place on the cat, holds in every shape: which bone it
// follows, which part of the body it belongs to, how fine the skin has to be there, what is bare.
import { join } from 'node:path';
import { skeletonOf } from '../../../packages/render/creature/Bones.ts';
import { add, cross, dot, size, squareTo, sub, times, unit } from '../../../packages/render/creature/Vec.ts';
import { readBase } from './base.mjs';
import cat from './bases/cat.mjs';
import { NECK, fourLegged, pinsOn } from './joints.mjs';
import { kept } from './kept.mjs';
import { lidLines } from './lids.ts';
import { alongNeck, evenAlong, weightsOn } from './weights.mjs';

export const SHARED = cat;
/** How high the top of the shoulder blade stands in every shape: they are kept at one size, that a hair's length means the same on each. */
export const HIGH = cat.joints.blade[ 1 ];

/** A base's table with the lines that every shape has besides its lips: the rim of its ear and the edge of its lids, each piece between two of the places named there ( `ear0` …, `lid0` … ). */
export const lined = ( base ) => {

	const { ear, eye } = base.places, pieces = ( name, points ) => points.slice( 1 ).map( ( p, i ) => [ `${ name }${ i }`, [ points[ i ], p ] ] );
	return { ...base, ridges: { ...base.ridges, ...Object.fromEntries( [ ...pieces( 'ear', ear ), ...eye ? pieces( 'lid', [ ...eye, eye[ 0 ] ] ) : [] ] ) } };

};

/** The leather of its nose, on this skin: as far as the four places at the nose go that every shape was laid by, its upper edge, its tip, its foot and its side ( bases/, `places` ). */
export const LEATHER = [ { kind: 'ball', name: 'nose', at: [ 0, 439, 481 ], r: [ 15.5, 11.2, 12 ], base: true } ];

/** So many links has the tail of all of them. */
export const TAIL = 8;

/** The skin's left half as readBase gives it, with its `bones`, the skeleton's `names`, and `each`: for every one of those its share at every point. `folder` holds the scans. */
export function sharedSkin( folder ) {

	const skin = readBase( join( folder, SHARED.file ), lined( SHARED ) ), bones = fourLegged( SHARED.joints, TAIL ), { names } = skeletonOf( bones ), of = ( b ) => names.indexOf( b );
	const each = kept( join( folder, 'kept/shared.weights' ), [ 'shared.mjs', 'base.mjs', 'scan.mjs', 'joints.mjs', 'weights.mjs', 'springs.mjs', 'cuts.mjs' ], SHARED, () => {

		const { pins, chains } = pinsOn( skin, bones ), each = weightsOn( skin, pins, names );
		for ( const c of chains ) evenAlong( skin.P, each, c.bones.map( of ), c.path );
		alongNeck( skin.P, each, [ 'chest', ...NECK, 'head' ].map( of ), SHARED.neck );
		return each;

	} );
	// ( sculpted open at the bottom, its nostril and its ear let one see into the mouth where they are wide: they are closed with triangles between the points that they have, told after all others; so many corners are `sculpted` )
	const eye = SHARED.places.eye.reduce( ( s, v ) => add( s, v, 1 / SHARED.places.eye.length ), [ 0, 0, 0 ] ), ends = skin.rims.filter( ( r ) => size( sub( r.reduce( ( s, i ) => add( s, [ skin.P[ i * 3 ], skin.P[ i * 3 + 1 ], skin.P[ i * 3 + 2 ] ], 1 / r.length ), [ 0, 0, 0 ] ), eye ) ) > 12 );
	const closed = ends.flatMap( ( r ) => { const out = []; for ( let a = 0, b = r.length - 1, k = 0; b - a > 1; k ++ ) out.push( ...k % 2 ? [ r[ a ], r[ b - 1 ], r[ b -- ] ] : [ r[ a ], r[ a + 1 ], r[ b ] ] ), k % 2 || a ++; return out; } );
	return { ...skin, I: Uint32Array.from( [ ...skin.I, ...closed ] ), sculpted: skin.I.length, rims: skin.rims.filter( ( r ) => ! ends.includes( r ) ), bones, names, each, down: Object.fromEntries( Object.entries( FEET ).map( ( [ leg, foot ] ) => [ leg, downFrom( skin.P, bones, foot, ( i ) => names.reduce( ( s, b, k ) => s + ( foot.of.test( b ) ? each[ k ][ i ] : 0 ), 0 ) > 0.5 ) ] ) ) };

}

/** Where a foot begins: on which bone, at which share of it, and whose skin lies there. Above the wrist, that the knee of a hoofed animal comes with its hoof. */
export const FEET = { fore: { bone: 'radius', share: 0.86, of: /^(radius|hand|fingers)/ }, hind: { bone: 'foot', share: 0.26, of: /^(foot|toes)/ } };

/** How far each point lies beyond the place where a foot begins, in shares of that bone; what is not of that leg lies at - Infinity. */
export function downFrom( P, bones, { bone, share }, mine ) {

	const b = bones.find( ( q ) => q.name === bone ), d = sub( b.to, b.from ), l = dot( d, d );
	return Float64Array.from( { length: P.length / 3 }, ( _, i ) => mine( i ) ? dot( sub( [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ], b.from ), d ) / l - share : - Infinity );

}

/** What a closed line of edges cuts off from the rest of a skin, near to `at`. */
export function cutOff( { P, n, start, round }, edge, at, reach ) {

	const shut = new Set( edge ), piece = new Int32Array( n ).fill( - 1 ), many = [], out = [];
	for ( let s = 0; s < n; s ++ ) if ( piece[ s ] < 0 && ! shut.has( s ) ) { const open = [ s ]; piece[ s ] = many.length; many.push( 0 ); while ( open.length ) { const i = open.pop(); many[ piece[ s ] ] ++; for ( let k = start[ i ]; k < start[ i + 1 ]; k ++ ) { const j = round[ k ]; if ( piece[ j ] < 0 && ! shut.has( j ) ) { piece[ j ] = piece[ s ]; open.push( j ); } } } }
	const rest = many.indexOf( Math.max( ...many ) );
	for ( let i = 0; i < n; i ++ ) if ( piece[ i ] >= 0 && piece[ i ] !== rest && size( sub( [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ], at ) ) < reach ) out.push( i );
	return out;

}

/** How far from the ball's middle the lids arch, and how large the ball is, against half the way between the two corners of the lids. */
const LID = 1.11, BALL = 1.055;

/** An eye from the edge of its lids, eight places from the inner corner over the top to the outer one and back below: what lids.ts draws it by. */
export function eyeOf( rim ) {

	const [ a, b ] = [ rim[ 0 ], rim[ 4 ] ], half = size( sub( b, a ) ) / 2, across = unit( sub( b, a ) ), mid = times( add( a, b ), 0.5 );
	// ( the way it looks: square to the edge as a whole )
	let n = [ 0, 0, 0 ];
	rim.forEach( ( p, i ) => { n = add( n, cross( sub( p, mid ), sub( rim[ ( i + 1 ) % rim.length ], mid ) ) ); } );
	let out = unit( squareTo( n, across ) );
	if ( out[ 0 ] + out[ 2 ] < 0 ) out = times( out, - 1 );
	const lid = LID * half, near = 0.73 * lid, high = Math.sqrt( lid ** 2 - near ** 2 ), deep = high - ( half - near ) * near / high, at = add( mid, out, - deep ), side = cross( out, across ), up = side[ 1 ] < 0 ? times( side, - 1 ) : side;
	const seen = ( p ) => { const d = sub( p, at ); return [ dot( d, across ), dot( d, up ) ]; }, line = ( ids ) => ids.map( ( i ) => seen( rim[ i ] ) ), above = line( [ 0, 1, 2, 3, 4 ] ), below = line( [ 0, 7, 6, 5, 4 ] );
	const high2 = ( l, x ) => { let k = 0; while ( k < l.length - 2 && l[ k + 1 ][ 0 ] < x ) k ++; const t = Math.max( 0, Math.min( 1, ( x - l[ k ][ 0 ] ) / ( l[ k + 1 ][ 0 ] - l[ k ][ 0 ] || 1 ) ) ); return l[ k ][ 1 ] + ( l[ k + 1 ][ 1 ] - l[ k ][ 1 ] ) * t; };
	return { at, ball: BALL * half, lid, out, across, up, edge: [ - 1, - 0.72, - 0.38, 0, 0.38, 0.72, 1 ].map( ( s ) => ( { at: s * half, top: high2( above, s * half ), bottom: high2( below, s * half ) } ) ) };

}

/** The same eight places from an eye that is told by its ball and its lids' lines. */
export const rimOf = ( eye ) => { const { above, below } = lidLines( { across: [ 1, 0, 0 ], out: [ 0, 0, 1 ], ...eye } ), on = ( line, s ) => { const g = s * ( line.length - 1 ), i = Math.min( line.length - 2, Math.floor( g ) ); return add( line[ i ], sub( line[ i + 1 ], line[ i ] ), g - i ); }; return [ ...[ 0, 0.25, 0.5, 0.75, 1 ].map( ( s ) => on( above, s ) ), ...[ 0.75, 0.5, 0.25 ].map( ( s ) => on( below, s ) ) ]; };

/** A bone's own axes: `z` along it, `x` to the animal's left, or towards `aside`, as far as that is square to it; `o` where it begins, `long`. */
export const frameOf = ( from, to, aside = [ 1, 0, 0 ] ) => { const z = unit( sub( to, from ) ), x = unit( squareTo( aside, z ) ); return { x, y: cross( z, x ), z, o: from, long: size( sub( to, from ) ) }; };
