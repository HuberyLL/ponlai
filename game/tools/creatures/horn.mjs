// What stands in the skin and does not bend: the base's own ( its claws ), each piece of which goes along with
// the skin round its root, turned and made larger or smaller as that was, and keeps its form; and what a
// table lets grow ( antlers, tusks ).
import { alike } from './alike.mjs';
import { antlerOf } from './antler.mjs';
import { welded } from './base.mjs';
import { readScan } from './scan.mjs';

/**
 * The left side's pieces of the base's `horn`. `places`: where the skin's points went; `weights`: each one's
 * shares of the bones, `wide` of them. Each piece follows the bone that the skin round it follows most; `keep` tells of a bone
 * whether what stands on it is wanted.
 */
export function hornOn( file, from, base, places, weights, wide, keep = () => true ) {

	const { P, I } = welded( readScan( file, { nodes: from.horn, scale: from.scale } ) ), n = P.length / 3, join = Int32Array.from( { length: n }, ( _, i ) => i ), root = ( i ) => { while ( join[ i ] !== i ) i = join[ i ] = join[ join[ i ] ]; return i; };
	for ( let t = 0; t < I.length; t += 3 ) { join[ root( I[ t + 1 ] ) ] = root( I[ t ] ); join[ root( I[ t + 2 ] ) ] = root( I[ t ] ); }
	const pieces = new Map(), out = { position: [], index: [], bone: [] }, id = new Int32Array( n ).fill( - 1 );
	for ( let i = 0; i < n; i ++ ) { const r = root( i ); if ( ! pieces.has( r ) ) pieces.set( r, [] ); pieces.get( r ).push( i ); }
	for ( const piece of pieces.values() ) {

		if ( piece.reduce( ( s, i ) => s + P[ i * 3 ], 0 ) < 0 ) continue;
		const beside = new Set();
		for ( const i of piece ) { const q = base.tree.nearest( P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ], undefined, 4 ); if ( q ) for ( let k = 0; k < 3; k ++ ) beside.add( base.I[ q.t * 3 + k ] ); }
		if ( beside.size < 4 ) throw new Error( `a piece of horn at ${ [ 0, 1, 2 ].map( ( c ) => P[ piece[ 0 ] * 3 + c ].toFixed( 0 ) ) } stands in no skin` );
		const all = [ ...beside ], carry = alike( ...[ base.P, places ].map( ( P ) => all.map( ( i ) => [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ] ) ) ), pull = Array.from( { length: wide }, ( _, k ) => all.reduce( ( s, i ) => s + weights[ i * wide + k ], 0 ) ), bone = pull.indexOf( Math.max( ...pull ) );
		if ( ! keep( bone ) ) continue;
		for ( const i of piece ) { id[ i ] = out.bone.length; out.bone.push( bone ); out.position.push( ...carry( [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ] ) ); }

	}
	for ( let t = 0; t < I.length; t += 3 ) if ( id[ I[ t ] ] >= 0 ) out.index.push( id[ I[ t ] ], id[ I[ t + 1 ] ], id[ I[ t + 2 ] ] );
	return pieceOf( 'claw', { position: Float32Array.from( out.position ), index: Uint32Array.from( out.index ), bone: Uint8Array.from( out.bone ) } );

}

/** One piece or more of a stuff. */
const pieceOf = ( stuff, { position, index, bone, along, deep } ) => { const n = position.length / 3; return { stuff, position, index, bone, along: along ?? new Float32Array( n ).fill( 0.5 ), deep: deep ?? new Float32Array( n ) }; };

/** Every piece of a horn moved as a whole, as its points `go` on the average; what goes nowhere is left out. `on`: the bone it stands on then. */
export function piecesMoved( { stuff, position: P, index: I, bone, along, deep }, go, on ) {

	const n = bone.length, join = Int32Array.from( { length: n }, ( _, i ) => i ), root = ( i ) => { while ( join[ i ] !== i ) i = join[ i ] = join[ join[ i ] ]; return i; }, pieces = new Map(), id = new Int32Array( n ).fill( - 1 ), out = { position: [], index: [], bone: [], along: [], deep: [] };
	for ( let t = 0; t < I.length; t += 3 ) { join[ root( I[ t + 1 ] ) ] = root( I[ t ] ); join[ root( I[ t + 2 ] ) ] = root( I[ t ] ); }
	for ( let i = 0; i < n; i ++ ) { const r = root( i ); if ( ! pieces.has( r ) ) pieces.set( r, [] ); pieces.get( r ).push( i ); }
	for ( const ids of pieces.values() ) {

		const from = ids.map( ( i ) => [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ] ), to = from.map( ( v ) => go( v, bone[ ids[ 0 ] ] ) );
		if ( ! to[ 0 ] ) continue;
		const whole = alike( from, to );
		ids.forEach( ( i, k ) => { id[ i ] = out.bone.length; out.bone.push( on( bone[ i ] ) ); out.along.push( along[ i ] ); out.deep.push( deep[ i ] ); out.position.push( ...whole( from[ k ] ) ); } );

	}
	for ( let t = 0; t < I.length; t += 3 ) if ( id[ I[ t ] ] >= 0 ) out.index.push( id[ I[ t ] ], id[ I[ t + 1 ] ], id[ I[ t + 2 ] ] );
	return pieceOf( stuff, { position: Float32Array.from( out.position ), index: Uint32Array.from( out.index ), bone: Uint8Array.from( out.bone ), along: Float32Array.from( out.along ), deep: Float32Array.from( out.deep ) } );

}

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
