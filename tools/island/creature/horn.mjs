// What stands in the skin and does not bend: the base's own ( its claws ), each piece of which goes along with
// the skin round its root, turned and made larger or smaller as that was, and keeps its form; and what a
// table lets grow ( antlers, tusks ).
import { antlerOf } from './antler.mjs';
import { welded } from './base.mjs';
import { readScan } from './scan.mjs';

/** The turn, the size and the way that bring points `A` nearest to `B` ( Horn 1987 ). */
function fit( A, B ) {

	const n = A.length / 3, mid = ( P ) => [ 0, 1, 2 ].map( ( c ) => { let s = 0; for ( let i = 0; i < n; i ++ ) s += P[ i * 3 + c ]; return s / n; } ), a = mid( A ), b = mid( B ), S = new Float64Array( 9 );
	let p = 0, q = 0;
	for ( let i = 0; i < n; i ++ ) for ( let r = 0; r < 3; r ++ ) { const x = A[ i * 3 + r ] - a[ r ]; p += x * x; q += ( B[ i * 3 + r ] - b[ r ] ) ** 2; for ( let c = 0; c < 3; c ++ ) S[ r * 3 + c ] += x * ( B[ i * 3 + c ] - b[ c ] ); }
	const [ xx, xy, xz, yx, yy, yz, zx, zy, zz ] = S, N = [ [ xx + yy + zz, yz - zy, zx - xz, xy - yx ], [ yz - zy, xx - yy - zz, xy + yx, zx + xz ], [ zx - xz, xy + yx, yy - xx - zz, yz + zy ], [ xy - yx, zx + xz, yz + zy, zz - xx - yy ] ], lift = Math.max( ...N.map( ( r ) => r.reduce( ( s, v ) => s + Math.abs( v ), 0 ) ) );
	let u = [ 1, 0.01, 0.01, 0.01 ];
	for ( let t = 0; t < 2000; t ++ ) { const v = N.map( ( r, i ) => r.reduce( ( s, k, j ) => s + k * u[ j ], lift * u[ i ] ) ), l = Math.hypot( ...v ); u = v.map( ( k ) => k / l ); }
	const [ w, x, y, z ] = u, k = Math.sqrt( q / p ), R = [ [ 1 - 2 * ( y * y + z * z ), 2 * ( x * y - z * w ), 2 * ( x * z + y * w ) ], [ 2 * ( x * y + z * w ), 1 - 2 * ( x * x + z * z ), 2 * ( y * z - x * w ) ], [ 2 * ( x * z - y * w ), 2 * ( y * z + x * w ), 1 - 2 * ( x * x + y * y ) ] ];
	return ( v ) => R.map( ( r, c ) => b[ c ] + k * r.reduce( ( s, m, j ) => s + m * ( v[ j ] - a[ j ] ), 0 ) );

}

/**
 * The left side's pieces of the base's `horn`. `places`: where the skin's points went; `weights`: each one's
 * shares of the bones, `wide` of them. Each piece follows the bone that the skin round it follows most.
 */
export function hornOn( file, from, base, places, weights, wide, near = 4 ) {

	const { P, I } = welded( readScan( file, { nodes: from.horn, scale: from.scale } ) ), n = P.length / 3, join = Int32Array.from( { length: n }, ( _, i ) => i ), root = ( i ) => { while ( join[ i ] !== i ) i = join[ i ] = join[ join[ i ] ]; return i; };
	for ( let t = 0; t < I.length; t += 3 ) { join[ root( I[ t + 1 ] ) ] = root( I[ t ] ); join[ root( I[ t + 2 ] ) ] = root( I[ t ] ); }
	const pieces = new Map(), out = { position: [], index: [], bone: [] }, id = new Int32Array( n ).fill( - 1 );
	for ( let i = 0; i < n; i ++ ) { const r = root( i ); if ( ! pieces.has( r ) ) pieces.set( r, [] ); pieces.get( r ).push( i ); }
	for ( const piece of pieces.values() ) {

		if ( piece.reduce( ( s, i ) => s + P[ i * 3 ], 0 ) < 0 ) continue;
		const beside = new Set();
		for ( const i of piece ) { const q = base.tree.nearest( P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ], undefined, near ); if ( q ) for ( let k = 0; k < 3; k ++ ) beside.add( base.I[ q.t * 3 + k ] ); }
		if ( beside.size < 4 ) throw new Error( `a piece of horn at ${ [ 0, 1, 2 ].map( ( c ) => P[ piece[ 0 ] * 3 + c ].toFixed( 0 ) ) } stands in no skin` );
		const all = [ ...beside ], carry = fit( all.flatMap( ( i ) => [ ...base.P.subarray( i * 3, i * 3 + 3 ) ] ), all.flatMap( ( i ) => [ ...places.subarray( i * 3, i * 3 + 3 ) ] ) ), pull = Array.from( { length: wide }, ( _, k ) => all.reduce( ( s, i ) => s + weights[ i * wide + k ], 0 ) ), bone = pull.indexOf( Math.max( ...pull ) );
		for ( const i of piece ) { id[ i ] = out.bone.length; out.bone.push( bone ); out.position.push( ...carry( [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ] ) ); }

	}
	for ( let t = 0; t < I.length; t += 3 ) if ( id[ I[ t ] ] >= 0 ) out.index.push( id[ I[ t ] ], id[ I[ t + 1 ] ], id[ I[ t + 2 ] ] );
	return pieceOf( 'claw', { position: Float32Array.from( out.position ), index: Uint32Array.from( out.index ), bone: Uint8Array.from( out.bone ) } );

}

/** One piece or more of a stuff. */
const pieceOf = ( stuff, { position, index, bone, along, deep } ) => { const n = position.length / 3; return { stuff, position, index, bone, along: along ?? new Float32Array( n ).fill( 0.5 ), deep: deep ?? new Float32Array( n ) }; };

/** What the table lets grow: `horns`, each of a `stuff`, on a `bone`, of `beams` ( antler.mjs ) that begin under the skin, in the resting body's coordinates. */
export const grownHorns = ( horns, names ) => horns.map( ( { stuff, bone, beams, ...how } ) => { const a = antlerOf( beams, how ); return pieceOf( stuff, { ...a, bone: new Uint8Array( a.along.length ).fill( names.indexOf( names.includes( bone ) ? bone : `${ bone }.L` ) ) } ); } );

/** All of an animal's horn in one, and what stuffs there are. */
export function allHorn( pieces ) {

	const stuffs = [ ...new Set( pieces.map( ( p ) => p.stuff ) ) ], from = [ 0 ], joined = ( key, Type ) => { const out = new Type( pieces.reduce( ( s, p ) => s + p[ key ].length, 0 ) ); let at = 0; for ( const p of pieces ) { out.set( p[ key ], at ); at += p[ key ].length; } return out; };
	for ( const p of pieces ) from.push( from.at( - 1 ) + p.bone.length );
	const index = joined( 'index', Uint32Array );
	pieces.reduce( ( at, p, i ) => { for ( let k = 0; k < p.index.length; k ++ ) index[ at + k ] += from[ i ]; return at + p.index.length; }, 0 );
	return { stuffs, horn: { position: joined( 'position', Float32Array ), index, bone: joined( 'bone', Uint8Array ), stuff: Uint8Array.from( pieces.flatMap( ( p ) => Array.from( p.bone, () => stuffs.indexOf( p.stuff ) ) ) ), along: joined( 'along', Float32Array ), deep: joined( 'deep', Float32Array ) } };

}
