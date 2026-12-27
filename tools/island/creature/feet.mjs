// The feet that a mixed animal stands on ( mixed.mjs ). Paws are the shared skin's own, in the form that they have on the animal they are taken from. A hoof cannot be made
// of a cat's toes: it is taken as it was sculpted, from above the wrist and from below the hock, and sewn onto the shared skin's leg there. Either stands as flat as it did
// on its own animal, whatever the leg above it does.
import { basename, extname, join } from 'node:path';
import { skeletonOf } from '../../../packages/render/creature/Bones.ts';
import { add, cross, dot, size, sub, times, unit } from '../../../packages/render/creature/Vec.ts';
import { alike } from './alike.mjs';
import { readBase } from './base.mjs';
import { fourLegged, pinsOn } from './joints.mjs';
import { kept } from './kept.mjs';
import { treeOf } from './near.mjs';
import { FEET, HIGH, eyeOf, rimOf } from './shared.mjs';
import { weightsOn } from './weights.mjs';

const at = ( P, i ) => [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ];

/**
 * What of a skin lies where `value` is above nought, cut clean along that line. Every point of it is a mix of two of the skin's, [ a, b, the share of b ]; `rings`: the points
 * along each cut, one after the other as the triangles beside it go round.
 */
export function cutWhere( I, value ) {

	const n = value.length, V = Float64Array.from( value ), least = new Float64Array( n ).fill( Infinity );
	// ( a point that all but lies on the line is set on it, that no sliver is left )
	for ( let t = 0; t < I.length; t += 3 ) for ( let k = 0; k < 3; k ++ ) { const a = I[ t + k ], b = I[ t + ( k + 1 ) % 3 ]; if ( V[ a ] * V[ b ] < 0 ) for ( const i of [ a, b ] ) least[ i ] = Math.min( least[ i ], Math.abs( V[ i ] / ( V[ a ] - V[ b ] ) ) ); }
	for ( let i = 0; i < n; i ++ ) if ( least[ i ] < 0.2 ) V[ i ] = 0;
	const id = new Map(), points = [], left = [], on = new Map(), keep = ( a, b ) => {

		const key = Math.min( a, b ) * n + Math.max( a, b );
		if ( ! id.has( key ) ) { id.set( key, points.length ); points.push( a === b ? [ a, a, 0 ] : [ Math.min( a, b ), Math.max( a, b ), V[ Math.min( a, b ) ] / ( V[ Math.min( a, b ) ] - V[ Math.max( a, b ) ] ) ] ); }
		return id.get( key );

	}, line = ( p ) => points[ p ][ 0 ] !== points[ p ][ 1 ] || V[ points[ p ][ 0 ] ] === 0;
	for ( let t = 0; t < I.length; t += 3 ) {

		const c = [ I[ t ], I[ t + 1 ], I[ t + 2 ] ], out = [];
		if ( ! c.some( ( i ) => V[ i ] > 0 ) ) continue;
		for ( let k = 0; k < 3; k ++ ) { const a = c[ k ], b = c[ ( k + 1 ) % 3 ]; if ( V[ a ] >= 0 ) out.push( keep( a, a ) ); if ( V[ a ] * V[ b ] < 0 ) out.push( keep( a, b ) ); }
		for ( let k = 2; k < out.length; k ++ ) left.push( out[ 0 ], out[ k - 1 ], out[ k ] );

	}
	for ( let t = 0; t < left.length; t += 3 ) for ( let k = 0; k < 3; k ++ ) on.set( left[ t + k ] * points.length + left[ t + ( k + 1 ) % 3 ], true );
	const next = new Map();
	for ( const key of on.keys() ) { const a = Math.floor( key / points.length ), b = key % points.length; if ( ! on.has( b * points.length + a ) && line( a ) && line( b ) ) next.set( a, b ); }
	const rings = [];
	while ( next.size ) { const ring = [], [ first ] = next.keys(); for ( let i = first; next.has( i ); ) { const j = next.get( i ); ring.push( i ); next.delete( i ); i = j; } rings.push( ring ); }
	return { points, I: Uint32Array.from( left ), rings };

}

/** What a list of mixed points makes of a list of numbers, `wide` a point. */
export const mixOf = ( points, list, wide ) => { const out = new Float64Array( points.length * wide ); points.forEach( ( [ a, b, t ], i ) => { for ( let c = 0; c < wide; c ++ ) out[ i * wide + c ] = list[ a * wide + c ] * ( 1 - t ) + list[ b * wide + c ] * t; } ); return out; };

/**
 * The two hoofed feet of a base, `fore` and `hind`, each in the size that all shapes are kept in: its skin with its cut `ring`, how `deep` below that each point lies, which bones it follows, its joints and,
 * for what is told of a place on it ( bare, how fine ), where it lay on its base. `S`: the shared skin; `shape`: as it was laid onto this base. The base is cut a little below the line at which the shared skin
 * ends, as it lies there: the two rings run side by side, with room for one row of triangles between them.
 */
export const hoovesOf = ( folder, base, S, shape ) => kept( join( folder, 'kept', `${ basename( base.file, extname( base.file ) ) }.hooves` ), [ 'feet.mjs', 'shared.mjs', 'base.mjs', 'scan.mjs', 'joints.mjs', 'weights.mjs', 'springs.mjs', 'cuts.mjs', 'near.mjs' ], [ base, shape.key ], () => {

	const eye = eyeOf( base.places.eye ?? rimOf( base.eye ) ), joints = { ...base.joints, eye: eye.at, look: add( eye.at, eye.out, eye.ball ) }, bones = fourLegged( joints ), { names } = skeletonOf( bones ), skin = readBase( join( folder, base.file ), base ), each = weightsOn( skin, pinsOn( skin, bones ).pins, names ), s = HIGH / joints.blade[ 1 ];
	return Object.fromEntries( Object.entries( FEET ).map( ( [ leg, foot ] ) => {

		const all = S.down[ leg ], long = size( sub( ...[ 'to', 'from' ].map( ( k ) => S.bones.find( ( b ) => b.name === foot.bone )[ k ] ) ) ), known = Uint32Array.from( Array.from( { length: S.I.length / 3 }, ( _, t ) => t ).filter( ( t ) => ! [ 0, 1, 2 ].some( ( k ) => all[ S.I[ t * 3 + k ] ] < - 0.5 ) ).flatMap( ( t ) => [ S.I[ t * 3 ], S.I[ t * 3 + 1 ], S.I[ t * 3 + 2 ] ] ) ), tree = treeOf( shape.P, known );
		const follows = ( i ) => names.reduce( ( v, b, k ) => v + ( foot.of.test( b ) ? each[ k ][ i ] : 0 ), 0 ) > 0.3, down = Float64Array.from( { length: skin.n }, ( _, i ) => { if ( ! follows( i ) ) return - 1; const h = tree.nearest( ...times( at( skin.P, i ), s ) ); return h.of.reduce( ( v, o, k ) => v + o * all[ known[ h.t * 3 + k ] ], 0 ) - 5 / long; } );
		const { points, I, rings: [ ring, ...more ] } = cutWhere( skin.I, down ), rest = mixOf( points, skin.P, 3 );
		if ( ! ring || more.length ) throw new Error( `the ${ leg } leg of ${ base.file } is cut in ${ ring ? more.length + 1 : 0 } rings and not in one` );
		const P = rest.map( ( v ) => v * s ), way = unit( sub( joints[ leg === 'fore' ? 'knuckle' : 'ball' ], joints[ leg === 'fore' ? 'wrist' : 'hock' ] ) ), mid = times( ring.reduce( ( m, i ) => add( m, at( P, i ) ), [ 0, 0, 0 ] ), 1 / ring.length );
		return [ leg, { P, rest, I, ring: Uint32Array.from( ring ), deep: Float64Array.from( { length: points.length }, ( _, i ) => Math.max( 0, dot( sub( at( P, i ), mid ), way ) ) ), weights: Object.fromEntries( names.flatMap( ( b, k ) => { const w = mixOf( points, each[ k ], 1 ); return w.some( ( v ) => v > 0 ) ? [ [ b, w ] ] : []; } ) ), joints: Object.fromEntries( ( leg === 'fore' ? [ 'wrist', 'knuckle', 'finger' ] : [ 'ball', 'toe' ] ).map( ( j ) => [ j, times( joints[ j ], s ) ] ) ) } ];

	} ) );

} );

/** Where a foot goes under a leg: turned about the upright alone, that it stands as flat as it did, and as large as the leg is there. `was`, `is`: the leg's skin about the place where it begins, on the foot's own animal and on this one. `by`: a dial for its size. */
export function footing( was, is, by = 1 ) {

	const a = alike( was, is ), turn = Math.atan2( a.turn[ 0 ][ 2 ] - a.turn[ 2 ][ 0 ], a.turn[ 0 ][ 0 ] + a.turn[ 2 ][ 2 ] ), c = Math.cos( turn ), s = Math.sin( turn ), k = a.size * by, mid = ( P ) => times( P.reduce( ( m, v ) => add( m, v ), [ 0, 0, 0 ] ), 1 / P.length ), from = mid( was ), to = mid( is );
	return Object.assign( ( v ) => { const d = sub( v, from ); return add( to, [ k * ( c * d[ 0 ] + s * d[ 2 ] ), k * d[ 1 ], k * ( c * d[ 2 ] - s * d[ 0 ] ) ] ); }, { size: k, turn } );

}

/** The row of triangles between two rings, `a` as its own triangles go round it and `b` likewise ( they run against each other, for they look at each other across the gap ): of all rows the one whose ways across are shortest together. */
export function sewn( P, a, b ) {

	const B = b.toReversed(), far = ( i, j ) => size( sub( at( P, i ), at( P, j ) ) );
	let first = [ 0, 0 ], least = Infinity;
	a.forEach( ( i, x ) => B.forEach( ( j, y ) => { const d = far( i, j ); if ( d < least ) { least = d; first = [ x, y ]; } } ) );
	const A = [ ...a.slice( first[ 0 ] ), ...a.slice( 0, first[ 0 ] + 1 ) ], C = [ ...B.slice( first[ 1 ] ), ...B.slice( 0, first[ 1 ] + 1 ) ], wide = C.length, cost = new Float64Array( A.length * wide ), out = [];
	for ( let i = 0; i < A.length; i ++ ) for ( let j = 0; j < wide; j ++ ) cost[ i * wide + j ] = ( i || j ? Math.min( i ? cost[ ( i - 1 ) * wide + j ] : Infinity, j ? cost[ i * wide + j - 1 ] : Infinity ) : 0 ) + far( A[ i ], C[ j ] );
	for ( let i = A.length - 1, j = wide - 1; i || j; ) if ( ! j || i && cost[ ( i - 1 ) * wide + j ] < cost[ i * wide + j - 1 ] ) { out.push( A[ i ], A[ i - 1 ], C[ j ] ); i --; } else { out.push( C[ j - 1 ], C[ j ], A[ i ] ); j --; }
	return out;

}

/** How large the largest hole between a sewn row and what it joins would be turned: the least of the cosines between neighbours' faces, for a check. */
export function creaseOf( P, I ) {

	const n = P.length / 3, face = new Map(); let least = 1;
	for ( let t = 0; t < I.length; t += 3 ) { const [ a, b, c ] = [ at( P, I[ t ] ), at( P, I[ t + 1 ] ), at( P, I[ t + 2 ] ) ], f = cross( sub( b, a ), sub( c, a ) ), l = size( f ) || 1; for ( let k = 0; k < 3; k ++ ) { const i = I[ t + k ], j = I[ t + ( k + 1 ) % 3 ], other = face.get( j * n + i ); if ( other ) least = Math.min( least, dot( times( f, 1 / l ), other ) ); face.set( i * n + j, times( f, 1 / l ) ); } }
	return least;

}
