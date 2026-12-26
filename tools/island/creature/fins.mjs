// Fins: thin sheets held out by rays, which run from the body to the sheet's edge and part in two on the way. Where one stands
// is told by the body's own map ( sleeve.ts ), so the same fins fit every fish; a card says how long its rays are and how they lean.
//
// A fin in the middle ( on the back, under the belly, at the end of the tail ) follows the bones of the body under it; one of a
// pair has two bones of its own. A `blade` has no rays to be seen: it is solid, thickest behind its front edge, as a shark's fin and a whale's flipper are.
import { add, blend, cross, mix, size, smooth, squareTo, sub, throughout, times, unit } from '../../../packages/render/creature/Vec.ts';
import { placeOn, ROUND } from './sleeve.ts';

const RAD = Math.PI / 180, LONG = 44, EACH = 8;

/**
 * `fin`: as a card tells it ( packages/island/creature/Figure.ts ). `body`: its map, its `line`, `rowAt`, a place on it as a row;
 * `joints`: how its bones run ( rolled.mjs ). Gives a skin of its own: the left half of one in the middle, or the left one of a pair, with
 * the `bones` that are its own and what each of its points follows; `out`, how far from the root it is, and `ray`, how near to a ray, both 0 to 1.
 */
export function finOf( name, fin, { map, line, rowAt }, joints ) {

	const { rays, many = 16, thick = 3, cut = 0.12, curl = 0, sunk = 0.1, spine = 1, cup = 0, ripple = 0, blade } = fin, end = ! fin.on, middle = end || fin.at === undefined || fin.at === 0 || fin.at === 180;
	const told = ( k ) => rays.length === 1 ? () => rays[ 0 ][ k ] : throughout( rays.map( ( r ) => r[ 0 ] ), rays.map( ( r ) => r[ k ] ) ), long = told( 1 ), lean = told( 2 ), T = many * EACH;
	/** Its root there, the way straight out of the body, and the way back along it. */
	let root;
	if ( end ) {

		// ( round the end of the tail, from its upper edge to its lower one )
		const r = rowAt( 'tip' ), high = 0.94 * map.far[ Math.round( r ) * ( ROUND + 1 ) ], low = 0.94 * map.far[ Math.round( r ) * ( ROUND + 1 ) + ROUND ], at = line.at[ Math.round( r ) ], up = line.up[ Math.round( r ) ], back = line.back[ Math.round( r ) ];
		root = ( t ) => ( { at: add( at, up, mix( high, - low, t ) ), out: back, back: up, row: r } );

	} else {

		const [ a, b ] = fin.on.map( rowAt ), [ c, d ] = [ fin.at ?? 0 ].flat().concat( [ fin.at ?? 0 ].flat() ).map( ( v ) => v / 180 * ROUND );
		root = ( t ) => { const row = mix( a, b, t ), column = mix( c, d, t ), k = Math.round( row ), at = placeOn( map, line, row, column ), out = middle ? times( line.up[ k ], fin.at === 180 ? - 1 : 1 ) : unit( sub( at, blend( line.at[ Math.floor( row ) ], line.at[ Math.floor( row ) + 1 ], row - Math.floor( row ) ) ) ); return { at, out, back: line.back[ k ], row }; };

	}
	const mid = root( 0.5 ), far = Math.max( ...rays.map( ( r ) => r[ 1 ] ) );
	// ( the sheet's own plane: out of the body, a pair's laid back or down as the card says, and along it )
	let flat = middle ? [ 1, 0, 0 ] : unit( cross( mid.out, mid.back ) );
	if ( ! middle && flat[ 1 ] < 0 ) flat = times( flat, - 1 );
	const P = [], I = [], out = [], ray = [], rows = [], sheet = [];
	for ( let i = 0; i <= T; i ++ ) {

		const t = i / T, R = root( t ), beam = Math.abs( Math.cos( Math.PI * many * t ) ) ** 3, L = long( t ) * ( 1 - cut * ( 1 - Math.abs( Math.cos( 2 * Math.PI * many * t ) ) ) ), O = middle ? R.out : squareTo( R.out, flat ), B = squareTo( R.back, O );
		let at = add( R.at, R.out, - sunk * Math.min( far, 100 ) );
		for ( let j = 0; j <= LONG; j ++ ) {

			const s = j / LONG, a = ( lean( t ) + curl * s ) * RAD, way = add( times( O, Math.cos( a ) ), B, Math.sin( a ) );
			if ( j ) at = add( at, way, ( L + sunk * Math.min( far, 100 ) ) / LONG );
			const twice = Math.abs( Math.cos( 2 * Math.PI * many * t ) ) ** 3, r = mix( beam, twice, smooth( 0.4, 0.75, s ) ), edge = j === LONG || i === 0 || i === T, h = edge ? 0 : blade ? mix( blade[ 0 ], blade[ 1 ], s ** 0.8 ) * 2.6 * Math.sqrt( t ) * ( 1 - t ) * Math.sqrt( 1 - s ** 6 ) : thick * ( 0.16 + 0.84 * r ) * ( 1 - 0.72 * s ) * ( 1 + 1.8 * spine * Math.exp( - ( ( t * many / 0.7 ) ** 2 ) ) );
			sheet.push( middle ? at : add( at, flat, far * ( - cup * s * s + ripple * s * Math.sin( 9 * t + 2.2 * s ) ) ) );
			P.push( h ); out.push( s ); ray.push( r ); rows.push( R.row );

		}

	}
	const W = LONG + 1, all = [], quads = ( id, turn ) => { for ( let i = 0; i < T; i ++ ) for ( let j = 0; j < LONG; j ++ ) { const q = [ i * W + j, i * W + j + 1, ( i + 1 ) * W + j + 1, ( i + 1 ) * W + j ].map( id ); all.push( ...( turn ? [ q[ 0 ], q[ 2 ], q[ 1 ], q[ 0 ], q[ 3 ], q[ 2 ] ] : [ q[ 0 ], q[ 1 ], q[ 2 ], q[ 0 ], q[ 2 ], q[ 3 ] ] ) ); } };
	const n = sheet.length, points = sheet.map( ( p, k ) => add( p, flat, P[ k ] ) ), faces = [ 0, W, 1 ].map( ( k ) => points[ Math.floor( T / 2 ) * W + 10 + k ] ), turn = ( ( a, b, c ) => { const g = cross( sub( b, a ), sub( c, a ) ); return g[ 0 ] * flat[ 0 ] + g[ 1 ] * flat[ 1 ] + g[ 2 ] * flat[ 2 ] > 0; } )( ...faces );
	quads( ( k ) => k, turn );
	const own = Array.from( { length: n }, ( _, k ) => k );
	// ( the other face of a pair's: they share their edge )
	if ( ! middle ) { const other = new Map(), id = ( k ) => { if ( P[ k ] === 0 ) return k; if ( ! other.has( k ) ) { other.set( k, points.length ); points.push( add( sheet[ k ], flat, - P[ k ] ) ); own.push( k ); } return other.get( k ); }; quads( id, ! turn ); }
	for ( const i of all ) I.push( i );
	const each = new Map(), put = ( b, i, w ) => { if ( w <= 0 ) return; if ( ! each.has( b ) ) each.set( b, new Float64Array( points.length ) ); each.get( b )[ i ] += w; };
	let bones = [];
	if ( ! middle ) {

		const m = ( s ) => sheet[ Math.floor( T / 2 ) * W + Math.round( s * LONG ) ], under = joints.shares( mid.row ).reduce( ( a, b ) => b[ 1 ] > a[ 1 ] ? b : a )[ 0 ];
		bones = [ { name: `${ name }1`, parent: under, from: m( 0.08 ), to: m( 0.5 ) }, { name: `${ name }2`, parent: `${ name }1`, from: m( 0.5 ), to: m( 1 ) } ];

	}
	points.forEach( ( p, i ) => {

		const k = own[ i ], s = out[ k ], body = middle ? 1 : 1 - smooth( 0.02, 0.24, s ), late = smooth( 0.36, 0.8, s );
		for ( const [ b, w ] of end ? joints.sharesAt( joints.s.tip + size( sub( p, line.at[ Math.round( rows[ k ] ) ] ) ) * Math.max( 0, 1 - 0.3 * Math.abs( k / n - 0.5 ) ) ) : joints.shares( rows[ k ] ) ) put( b, i, body * w );
		if ( ! middle ) { put( `${ name }1.L`, i, ( 1 - body ) * ( 1 - late ) ); put( `${ name }2.L`, i, ( 1 - body ) * late ); }

	} );
	return { name, bones, each, P: Float64Array.from( points.flatMap( ( p ) => middle ? [ Math.max( 0, p[ 0 ] ), p[ 1 ], p[ 2 ] ] : p ) ), I: Uint32Array.from( I ), inner: Float32Array.from( own, ( k ) => out[ k ] ), high: Float32Array.from( own, ( k ) => ray[ k ] ) };

}

/** How far a fin at the tail's end reaches beyond it. */
export const endOf = ( fins ) => Math.max( 0, ...Object.values( fins ).filter( ( f ) => ! f.on ).map( ( f ) => Math.max( ...f.rays.map( ( [ , l, a ] ) => l * Math.cos( a * RAD ) ) ) ) );
