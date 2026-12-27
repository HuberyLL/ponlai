// What a base has in its mouth besides its skin: the gums with the palate, the tongue, the teeth. The skin's own
// lips and cheeks end behind them, so all of it is seen once the mouth opens.
import { leftOf, welded } from './base.mjs';
import { treeOf } from './near.mjs';
import { readScan } from './scan.mjs';

const smooth = ( a, b, x ) => { const t = Math.max( 0, Math.min( 1, ( x - a ) / ( b - a ) ) ); return t * t * ( 3 - 2 * t ); };

/**
 * `base`: its table's; `mouth` there names the model's parts: `gums`, `tongue`, and of the teeth those of the `head` and
 * those of the `jaw`. Gums and tongue are skins of their own, each point `P` with its shares of the `names`' bones; which
 * jaw a gum goes with is told by the teeth that are nearer to it, and where both are far, by the cheeks and the throat,
 * it is drawn out between the two. A tooth keeps its form and goes with its jaw.
 */
export function mouthOn( file, { mouth, scale }, names ) {

	const wide = names.length, [ head, jaw ] = [ 'head', 'jaw' ].map( ( b ) => names.indexOf( b ) ), half = ( nodes ) => leftOf( welded( readScan( file, { nodes, scale } ) ), 0.05 );
	const [ above, below ] = [ mouth.teeth.head, mouth.teeth.jaw ].map( half ), [ up, low ] = [ above, below ].map( ( { P, I } ) => treeOf( P, I ) );
	const soft = ( part, { P, I }, share ) => { const n = P.length / 3, weights = new Float64Array( n * wide ); for ( let i = 0; i < n; i ++ ) { const w = share( P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ); weights[ i * wide + jaw ] = w; weights[ i * wide + head ] = 1 - w; } return { part, P, I, weights }; };
	const gums = half( mouth.gums ), tongue = half( mouth.tongue ), span = tongue.P.reduce( ( [ a, b ], v, i ) => i % 3 === 2 ? [ Math.min( a, v ), Math.max( b, v ) ] : [ a, b ], [ Infinity, - Infinity ] );
	return {
		linings: [
			soft( 'gum', gums, ( x, y, z ) => { const a = up.nearest( x, y, z ).far, b = low.nearest( x, y, z ).far; return smooth( 0.38, 0.62, a / ( a + b ) ); } ),
			// ( a tongue lies in the jaw; its root hangs in the throat, half way between the two )
			soft( 'tongue', tongue, ( x, y, z ) => 0.5 + 0.5 * smooth( 0, 0.45, ( z - span[ 0 ] ) / ( span[ 1 ] - span[ 0 ] ) ) ),
		],
		teeth: [ [ above, head ], [ below, jaw ] ].map( ( [ { P, I }, bone ] ) => { const n = P.length / 3; return { stuff: 'tooth', position: Float32Array.from( P ), index: I, bone: new Uint8Array( n ).fill( bone ), along: alongTeeth( P, I ), deep: new Float32Array( n ) }; } ),
	};

}

/** How far each point of some teeth lies from its own tooth's root, 0, to its tip, 1: along the longest way through it. */
function alongTeeth( P, I ) {

	const n = P.length / 3, join = Int32Array.from( { length: n }, ( _, i ) => i ), root = ( i ) => { while ( join[ i ] !== i ) i = join[ i ] = join[ join[ i ] ]; return i; }, out = new Float32Array( n ), pieces = new Map();
	for ( let t = 0; t < I.length; t += 3 ) { join[ root( I[ t + 1 ] ) ] = root( I[ t ] ); join[ root( I[ t + 2 ] ) ] = root( I[ t ] ); }
	for ( let i = 0; i < n; i ++ ) { const r = root( i ); if ( ! pieces.has( r ) ) pieces.set( r, [] ); pieces.get( r ).push( i ); }
	for ( const piece of pieces.values() ) {

		// ( upper teeth point down, lower ones up: the thinner end is the tip )
		const y = piece.map( ( i ) => P[ i * 3 + 1 ] ), low = Math.min( ...y ), high = Math.max( ...y ), at = ( v ) => ( v - low ) / ( high - low || 1 ), wide = ( end ) => { const some = piece.filter( ( _, k ) => Math.abs( at( y[ k ] ) - end ) < 0.25 ); return Math.max( ...[ 0, 2 ].map( ( c ) => { const v = some.map( ( i ) => P[ i * 3 + c ] ); return Math.max( ...v ) - Math.min( ...v ); } ) ); }, tip = wide( 1 ) < wide( 0 ) ? 1 : 0;
		piece.forEach( ( i, k ) => { out[ i ] = tip ? at( y[ k ] ) : 1 - at( y[ k ] ); } );

	}
	return out;

}
