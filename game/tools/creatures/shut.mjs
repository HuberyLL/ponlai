// Shuts the mouth of a base that was sculpted with it open: the jaw is swung about its hinge until the lower
// lip's front lies behind the upper one's, less and less towards the mouth's corner, where the cheek holds it;
// then the lower lip's edge is laid along the upper one's, and the skin round it follows.
import { roundEach } from '../../../packages/render/creature/Skin.ts';
import { size, sub } from '../../../packages/render/creature/Vec.ts';
import { edgesOf, solve } from './springs.mjs';

/** A line of points along the skin without the spurs that lead out of it and back, and how far along it each lies, 0 to 1. */
function along( P, ids ) {

	const way = [];
	for ( const i of ids ) { const at = way.indexOf( i ); if ( at >= 0 ) way.length = at; way.push( i ); }
	const at = way.map( ( i ) => [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ] ), run = [ 0 ];
	for ( let i = 1; i < at.length; i ++ ) run.push( run[ i - 1 ] + size( sub( at[ i ], at[ i - 1 ] ) ) );
	const s = run.map( ( v ) => v / run.at( - 1 ) );
	return { way, at, s, of: ( t ) => { let k = 1; while ( k < s.length - 1 && s[ k ] < t ) k ++; const f = Math.max( 0, Math.min( 1, ( t - s[ k - 1 ] ) / ( s[ k ] - s[ k - 1 ] || 1 ) ) ); return at[ k - 1 ].map( ( v, c ) => v + ( at[ k ][ c ] - v ) * f ); } };

}

/** How far the skin follows the lip's edge, in shares of the jaw's length. */
const REACH = 0.11;

/** How the lower lip's edge lies by the upper one's, in shares of the jaw's length: nearer to the middle, higher, and in front behind it. */
const EDGES = { in: 0.007, up: - 0.002, back: 0.012 };
/** So a cat's own lies, tucked in behind the upper one: nothing is seen between the two. */
export const TUCKED = { in: 0.022, up: 0.012, back: 0.034 };

/** `base`: as readBase gives it, with the ridges `upper` and `lower` along the lips' edges; `jaw`: that bone ( from its hinge to the chin ); `share`: how much each point follows it. `lies`: as EDGES. Gives the places of the shut mouth, and the bone as it lies then. */
export function shut( { P, I, n, middle, ridges }, jaw, share, lies = EDGES ) {

	const upper = along( P, ridges.upper ), lower = along( P, ridges.lower ), angle = ( v ) => Math.atan2( v[ 1 ] - jaw.from[ 1 ], v[ 2 ] - jaw.from[ 2 ] ), by = angle( upper.at[ 0 ] ) - angle( lower.at[ 0 ] ), long = size( sub( jaw.to, jaw.from ) );
	const swung = ( v, a ) => { const y = v[ 1 ] - jaw.from[ 1 ], z = v[ 2 ] - jaw.from[ 2 ], c = Math.cos( a ), s = Math.sin( a ); return [ v[ 0 ], jaw.from[ 1 ] + y * c + z * s, jaw.from[ 2 ] + z * c - y * s ]; };
	const Q = new Float64Array( P.length );
	for ( let i = 0; i < n; i ++ ) Q.set( swung( [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ], by * share[ i ] ), i * 3 );
	// what is still wanting at the lips dies away over the skin round them
	// ( the upper lip gives a little too, by the corner: its edge is read again )
	const edge = along( Q, ridges.upper ), { a, b, w } = edgesOf( Q, I ), { start, round } = roundEach( I, n ), hold = new Float64Array( n ), move = [ 0, 1, 2 ].map( () => new Float64Array( n ) );
	for ( let i = 0; i < n; i ++ ) { let d = 0; for ( let k = start[ i ]; k < start[ i + 1 ]; k ++ ) d += Math.hypot( Q[ i * 3 ] - Q[ round[ k ] * 3 ], Q[ i * 3 + 1 ] - Q[ round[ k ] * 3 + 1 ], Q[ i * 3 + 2 ] - Q[ round[ k ] * 3 + 2 ] ); hold[ i ] = ( d / ( start[ i + 1 ] - start[ i ] ) / ( REACH * long ) ) ** 2; }
	for ( const i of upper.way ) hold[ i ] = 1e4;
	lower.way.forEach( ( i, k ) => { const s = lower.s[ k ], to = edge.of( s ), free = Math.min( 1, ( 1 - s ) * 5 ) * long; hold[ i ] = 1e4; [ Math.max( 0, to[ 0 ] - lies.in * free * Math.min( 1, to[ 0 ] / 5 ) ), to[ 1 ] + lies.up * free, to[ 2 ] - lies.back * free * Math.max( 0, 1 - to[ 0 ] / ( 0.09 * long ) ) ].forEach( ( v, c ) => { move[ c ][ i ] = 1e4 * ( v - Q[ i * 3 + c ] ); } ); } );
	move.forEach( ( r, c ) => solve( hold, a, b, w, r, new Float64Array( n ) ).forEach( ( v, i ) => { Q[ i * 3 + c ] += v; } ) );
	for ( let i = 0; i < n; i ++ ) if ( middle[ i ] ) Q[ i * 3 ] = 0;
	return { places: Q, jaw: { ...jaw, to: swung( jaw.to, by ) }, by };

}
