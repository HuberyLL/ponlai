// Shuts the mouth of a base that was sculpted with it open: the jaw is swung about its hinge until the lower
// lip's front lies behind the upper one's, less and less towards the mouth's corner, where the cheek holds it;
// then the lower lip's edge is laid along the upper one's, and the skin round it follows. And draws together the lips of a mouth that is shut but for a little ( `meet` ).
import { roundEach } from '../../../packages/render/creature/Skin.ts';
import { add, blend, size, sub } from '../../../packages/render/creature/Vec.ts';
import { alike, apart, bent } from './alike.mjs';
import { edgesOf, solve } from './springs.mjs';
import { placesOf, stretch } from './stretch.mjs';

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

/** How far from the lips the skin gives way as they are laid together, and how far off nothing is looked at any more, in shares of the shoulder's height. */
const GIVES = 0.12, ENDS = 0.3;

/**
 * Lays the lower lip along the upper one, as near to it and as far behind it as on a skin where the two meet: what follows the jaw about it goes along, the rest stays.
 * `skin`: as it lies now; `rest`: where the same points lie on that other skin; `upper`, `lower`: the points along the lips' edges; `share`: how much each point follows the jaw; `high`, `was`: how high the shoulder stands on the one and on the other.
 * `ajar`: the mouth stood open until now, so its corner hangs: that goes back to where it lies to the rest of the face on that other skin.
 * Gives the places, and how far a lip was drawn at most.
 */
export function meet( { P, I, n, middle }, rest, { upper, lower, share, high, was, ajar = false } ) {

	const at = ( P, i ) => [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ], mirror = ( v ) => [ - v[ 0 ], v[ 1 ], v[ 2 ] ], smooth = ( t ) => { const x = Math.max( 0, Math.min( 1, t ) ); return x * x * ( 3 - 2 * x ); }, off = ( i, j ) => size( sub( at( rest, i ), at( rest, j ) ) ), to = new Map( upper.map( ( i ) => [ i, at( P, i ) ] ) ), gives = new Map( lower.map( ( i ) => [ i, 1 ] ) );
	const far = Float64Array.from( { length: n }, ( _, i ) => Math.min( ...[ lower, upper ].map( ( l ) => l.reduce( ( least, j ) => Math.min( least, off( i, j ) ), Infinity ) ) ) / was );
	if ( ajar ) {

		const ids = apart( rest, Array.from( { length: n }, ( _, i ) => i ).filter( ( i ) => share[ i ] < 0.01 && far[ i ] > 0.055 && far[ i ] < 0.24 ), 200 ), both = ( P ) => ids.flatMap( ( i ) => middle[ i ] ? [ at( P, i ) ] : [ at( P, i ), mirror( at( P, i ) ) ] ), go = bent( both( rest ), both( P ), 0.02 ), run = [ 0 ];
		upper.forEach( ( i, k ) => { if ( k ) run.push( run[ k - 1 ] + off( i, upper[ k - 1 ] ) ); } );
		upper.forEach( ( i, k ) => { const t = smooth( ( run[ k ] / run.at( - 1 ) - 0.2 ) / 0.4 ); if ( t && ! middle[ i ] ) { to.set( i, blend( at( P, i ), go( at( rest, i ) ), t ) ); gives.set( i, Math.max( gives.get( i ) ?? 0, t ) ); } } );

	}
	const of = new Int32Array( n ).fill( - 1 ), from = [], J = [];
	for ( let t = 0; t < I.length; t += 3 ) if ( [ 0, 1, 2 ].every( ( k ) => far[ I[ t + k ] ] < ENDS ) ) for ( let k = 0; k < 3; k ++ ) { const i = I[ t + k ]; if ( of[ i ] < 0 ) { of[ i ] = from.length; from.push( i ); } J.push( of[ i ] ); }
	const now = Float64Array.from( from.flatMap( ( i ) => at( P, i ) ) ), pins = [], pin = ( i, to, area ) => pins.push( { corners: [ of[ i ], of[ i ], of[ i ] ], of: [ 1, 0, 0 ], to, area } );
	// ( how the lips lie to each other is turned and made larger as the upper one about there was )
	const lay = ( i, j ) => { const both = upper.filter( ( q ) => off( q, j ) < 0.03 * was ).flatMap( ( q ) => { const v = at( rest, q ), p = to.get( q ); return v[ 0 ] ? [ [ v, p ], [ mirror( v ), mirror( p ) ] ] : [ [ v, p ] ]; } ), go = alike( both.map( ( q ) => q[ 0 ] ), both.map( ( q ) => q[ 1 ] ) ); return sub( go( at( rest, i ) ), go( at( rest, j ) ) ); };
	for ( const i of new Set( lower ) ) if ( ! to.has( i ) ) { const j = upper.reduce( ( best, j ) => off( i, j ) < off( i, best ) ? j : best ), p = add( to.get( j ), lay( i, j ) ); to.set( i, middle[ i ] ? [ 0, p[ 1 ], p[ 2 ] ] : p ); }
	let most = 0;
	for ( const [ i, p ] of to ) { most = Math.max( most, size( sub( p, at( P, i ) ) ) ); pin( i, p, 0.002 * high * high ); }
	const area = new Float64Array( from.length ), near = ( i, list ) => { let most = 0; for ( const [ j, t ] of list ) most = Math.max( most, t * ( 1 - smooth( off( i, j ) / was / GIVES - 0.2 ) ) ); return most; }, above = [ ...gives ].filter( ( [ i ] ) => share[ i ] <= 0.02 || upper.includes( i ) );
	for ( let t = 0; t < J.length; t += 3 ) { const [ a, b, c ] = [ 0, 1, 2 ].map( ( k ) => at( now, J[ t + k ] ) ), [ u, v ] = [ sub( b, a ), sub( c, a ) ], s = Math.hypot( u[ 1 ] * v[ 2 ] - u[ 2 ] * v[ 1 ], u[ 2 ] * v[ 0 ] - u[ 0 ] * v[ 2 ], u[ 0 ] * v[ 1 ] - u[ 1 ] * v[ 0 ] ) / 6; for ( let k = 0; k < 3; k ++ ) area[ J[ t + k ] ] += s; }
	for ( const i of from ) if ( ! to.has( i ) ) { const holds = 1 - near( i, share[ i ] > 0.02 ? gives : ajar ? above : [] ); if ( holds > 0.01 ) pin( i, at( P, i ), area[ of[ i ] ] * holds ); }
	const met = placesOf( stretch( { P: now, I: J, middle: from.map( ( i ) => middle[ i ] ), edges: edgesOf( now, J ) }, pins, new Float64Array( from.length ).fill( 0.1 * high ), { turns: 4000, close: 1e-5 } ) ), places = Float64Array.from( P );
	from.forEach( ( i, k ) => { const f = 1 - smooth( ( far[ i ] / ENDS - 0.75 ) * 5 ); for ( let c = 0; c < 3; c ++ ) places[ i * 3 + c ] += f * ( met[ k * 3 + c ] - now[ k * 3 + c ] ); } );
	return { places, most };

}
