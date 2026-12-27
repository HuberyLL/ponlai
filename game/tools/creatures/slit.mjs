// Cuts in a sculpted skin that leave every triangle away from them as it was: an eye is opened along the edge of its lids, and a mouth
// along its lips, whether it was sculpted shut, as one skin with a groove, or open, with something in it.
import { normalsOf, roundEach } from '../../../packages/render/creature/Skin.ts';
import { add, cross, dot, size, sub, times, unit } from '../../../packages/render/creature/Vec.ts';
import { cutWhere, mixOf } from './split.mjs';
import { lidLines } from './lids.ts';
import { largest } from './base.mjs';
import { refine } from './refine.mjs';

const at = ( P, i ) => [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ];

/** Only the triangles that are wanted, and the points that they have. `id`: where each point went, or -1. */
export function only( { P, I }, wanted ) {

	const id = new Int32Array( P.length / 3 ).fill( - 1 ), points = [], left = [];
	for ( let t = 0; t < I.length; t += 3 ) if ( wanted( I[ t ], I[ t + 1 ], I[ t + 2 ] ) ) for ( let k = 0; k < 3; k ++ ) { const i = I[ t + k ]; if ( id[ i ] < 0 ) { id[ i ] = points.length / 3; points.push( P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ); } left.push( id[ i ] ); }
	return { P: Float64Array.from( points ), I: Uint32Array.from( left ), id };

}

/**
 * The lines along which a skin ends, each as its points follow one another with the triangles on their left: closed ones as rings, and those that run from the middle back to it. Where two of them touch in one point each goes on
 * round the triangles that it came along.
 */
export function endsOf( { P, I } ) {

	const n = P.length / 3, third = new Map(), left = new Set(), out = [];
	for ( let t = 0; t < I.length; t += 3 ) for ( let k = 0; k < 3; k ++ ) third.set( I[ t + k ] * n + I[ t + ( k + 1 ) % 3 ], I[ t + ( k + 2 ) % 3 ] );
	const after = ( e ) => { const b = e % n; let c = third.get( e ); for ( let turn = 0; turn < 200 && third.has( c * n + b ); turn ++ ) c = third.get( c * n + b ); return b * n + c; };
	for ( const e of third.keys() ) { const a = Math.floor( e / n ), b = e % n; if ( ! third.has( b * n + a ) && ! ( P[ a * 3 ] === 0 && P[ b * 3 ] === 0 ) ) left.add( e ); }
	const walk = ( first ) => { const line = [ Math.floor( first / n ) ]; for ( let e = first; ; ) { left.delete( e ); const f = after( e ); if ( f === first ) return { line, ring: true }; line.push( e % n ); if ( ! left.has( f ) ) return { line, ring: false }; e = f; } };
	const into = new Set( [ ...left ].map( after ) );
	for ( const e of [ ...left ] ) if ( ! into.has( e ) ) out.push( walk( e ) );
	while ( left.size ) out.push( walk( left.values().next().value ) );
	return out;

}

/** A skin without any hole that runs round in itself but the one nearest to its `eye`: where a scan saw nothing, in a corner of a mouth or a nostril or under a sole, it is closed. */
export function stopped( { P, I }, eye ) {

	const middle = ( line ) => times( line.reduce( ( s, i ) => add( s, at( P, i ) ), [ 0, 0, 0 ] ), 1 / line.length ), all = endsOf( { P, I } ).filter( ( e ) => e.ring && e.line.length > 2 ).map( ( { line } ) => ( { line, at: middle( line ) } ) ).sort( ( a, b ) => b.line.length - a.line.length ), own = all.reduce( ( a, r ) => size( sub( r.at, eye.at ) ) < size( sub( a.at, eye.at ) ) ? r : a, all[ 0 ] ), rings = all.filter( ( r ) => r !== own ), n = P.length / 3;
	return { P: Float64Array.from( [ ...P, ...rings.flatMap( ( r ) => r.at ) ] ), I: Uint32Array.from( [ ...I, ...rings.flatMap( ( { line }, r ) => line.flatMap( ( i, k ) => [ line[ ( k + 1 ) % line.length ], i, n + r ] ) ) ] ) };

}

/** How far a place of the plane lies outside a closed line there; within it below nought. */
function outside( loop, x, y ) {

	let far = Infinity, within = false;
	for ( let i = 0, j = loop.length - 1; i < loop.length; j = i ++ ) {

		const [ a, b ] = loop[ i ], [ c, d ] = loop[ j ], u = c - a, v = d - b, t = Math.max( 0, Math.min( 1, ( ( x - a ) * u + ( y - b ) * v ) / ( u * u + v * v || 1 ) ) );
		far = Math.min( far, Math.hypot( x - a - u * t, y - b - v * t ) );
		if ( b > y !== d > y && x < a + ( y - b ) * u / v ) within = ! within;

	}
	return within ? - far : far;

}

/**
 * The skin without what lies between the lids of its `eye` ( lids.ts ): a sculpted ball, a closed skin, or the bottom of an empty socket, however deep. It is cut along the lids' edge as one sees that from ahead, and all that hangs
 * together within goes. So does the wall of the socket behind the lids, which one does not see from ahead: it faces the eye and lies further in than they do. The rim that is left is the lids' own edge. A nose or a brow that stands
 * before the lids stays. What was sculpted as a hole as wide as its lids is left as it is.
 */
export function eyeOpened( raw, eye ) {

	// ( fine enough there that a cut can follow the lids at all: some sockets have no more than a point or two )
	const { P, I } = refine( { P: raw.P, I: raw.I, middle: Uint8Array.from( { length: raw.P.length / 3 }, ( _, i ) => Number( raw.P[ i * 3 ] === 0 ) ), fields: {} }, ( ...v ) => ( 0.16 + Math.max( 0, size( sub( v, eye.at ) ) / eye.lid - 1.5 ) ) * eye.lid );

	const { above, below } = lidLines( eye ), across = unit( eye.across ), out = unit( eye.out ), up = cross( out, across ), seen = ( p ) => { const d = sub( p, eye.at ); return [ dot( d, across ) / eye.lid, dot( d, up ) / eye.lid, dot( d, out ) / eye.lid ]; };
	const loop = [ ...above, ...below.slice( 1, - 1 ).reverse() ].map( seen ), round = ( l ) => l.reduce( ( s, v, i ) => s + size( sub( v, l[ ( i + 1 ) % l.length ] ) ), 0 ), n = P.length / 3, within = new Float64Array( n ).fill( 1 ), open = [], value = new Float64Array( n ).fill( 1 );
	if ( endsOf( { P, I } ).some( ( { line, ring } ) => { const l = line.map( ( i ) => seen( at( P, i ) ) ); return ring && round( l ) > 0.8 * round( loop ) && size( times( l.reduce( ( s, v ) => add( s, v ), [ 0, 0, 0 ] ), 1 / l.length ) ) < 1.3; } ) ) return { P, I };
	for ( let i = 0; i < n; i ++ ) { const v = seen( at( P, i ) ), r = size( v ); if ( r > 4 ) continue; within[ i ] = outside( loop, v[ 0 ], v[ 1 ] ); if ( within[ i ] < 0 && r < 1.5 && ( v[ 2 ] < 0 || outside( loop.map( ( [ x, y, z ] ) => { const q = Math.hypot( x, y, z ); return [ x / q, y / q ]; } ), v[ 0 ] / r, v[ 1 ] / r ) < 0 ) ) { open.push( i ); value[ i ] = within[ i ]; } }
	if ( ! open.length ) throw new Error( 'there is no skin where the eye is to be opened' );
	const { start, round: next } = roundEach( I, n );
	const N = normalsOf( P, I ), behind = ( i ) => { const v = seen( at( P, i ) ), l = loop.reduce( ( a, b ) => Math.hypot( b[ 0 ] - v[ 0 ], b[ 1 ] - v[ 1 ] ) < Math.hypot( a[ 0 ] - v[ 0 ], a[ 1 ] - v[ 1 ] ) ? b : a ); return within[ i ] < Math.min( 1.6, 0.1 + 1.6 * ( l[ 2 ] - 0.03 - v[ 2 ] ) ) ? dot( at( N, i ), unit( sub( at( P, i ), eye.at ) ) ) - 0.1 : 1; };
	while ( open.length ) { const i = open.pop(); for ( let k = start[ i ]; k < start[ i + 1 ]; k ++ ) { const j = next[ k ]; if ( value[ j ] === 1 ) { const v = within[ j ] < 0 ? within[ j ] : Math.min( 0, behind( j ) ); value[ j ] = v || ( within[ j ] === 1 ? 0.5 : Math.max( 0.02, within[ j ] ) ); if ( v < 0 ) open.push( j ); } } }
	// ( one hole with an even rim: the line between what goes and what stays is smoothed, and of several holes the largest is the eye's )
	const mean = ( i, f ) => { let s = 0; for ( let k = start[ i ]; k < start[ i + 1 ]; k ++ ) s += f( next[ k ] ); return s / ( start[ i + 1 ] - start[ i ] ); }, near = Array.from( { length: n }, ( _, i ) => i ).filter( ( i ) => value[ i ] !== 1 ), firm = ( v ) => Math.max( - 0.15, Math.min( 0.15, v ) );
	for ( let turn = 0; turn < 4; turn ++ ) { const was = Float64Array.from( value, firm ); for ( const i of near ) value[ i ] = 0.4 * was[ i ] + 0.6 * mean( i, ( j ) => was[ j ] ); }
	const hole = new Int32Array( n ), many = [ 0 ];
	for ( const i of near ) if ( value[ i ] < 0 && ! hole[ i ] ) { const some = [ i ]; hole[ i ] = many.length; for ( const j of some ) for ( let k = start[ j ]; k < start[ j + 1 ]; k ++ ) { const q = next[ k ]; if ( value[ q ] < 0 && ! hole[ q ] ) { hole[ q ] = many.length; some.push( q ); } } many.push( some.length ); }
	const most = many.indexOf( Math.max( ...many ) );
	for ( const i of near ) if ( hole[ i ] !== most ) value[ i ] = Math.max( 0.02, value[ i ] );
	// ( scraps of the socket that hung on nothing but what was cut away go with it )
	const cut = cutWhere( I, value );
	return largest( { P: mixOf( cut.points, P, 3 ), I: cut.I } );

}

/** A line of points as places set evenly along it, no further than `step` from one another. */
export function evenly( line, step ) {

	const run = [ 0 ];
	for ( let i = 1; i < line.length; i ++ ) run.push( run[ i - 1 ] + size( sub( line[ i ], line[ i - 1 ] ) ) );
	const many = Math.max( 2, Math.ceil( run.at( - 1 ) / step ) + 1 );
	return Array.from( { length: many }, ( _, k ) => along( line, run, k / ( many - 1 ) ) );

}
const along = ( line, run, s ) => { let k = 1; while ( k < line.length - 1 && run[ k ] < s * run.at( - 1 ) ) k ++; const f = Math.max( 0, Math.min( 1, ( s * run.at( - 1 ) - run[ k - 1 ] ) / ( run[ k ] - run[ k - 1 ] || 1 ) ) ); return add( line[ k - 1 ], sub( line[ k ], line[ k - 1 ] ), f ); };

/** The place at a share of the way along a line of points. */
export const placeOn = ( line ) => { const run = [ 0 ]; for ( let i = 1; i < line.length; i ++ ) run.push( run[ i - 1 ] + size( sub( line[ i ], line[ i - 1 ] ) ) ); return ( s ) => along( line, run, s ); };

/** The cheapest way over the edges of a skin from one point to another among those that `may`: `price( i, j )` of going from one to the next. */
function wayOver( { start, round }, from, to, may, price ) {

	const cost = new Map( [ [ from, 0 ] ] ), before = new Map(), done = new Set(), heap = [ [ 0, from ] ];
	const push = ( e ) => { let k = heap.push( e ) - 1; while ( k && heap[ ( k - 1 ) >> 1 ][ 0 ] > heap[ k ][ 0 ] ) { const up = ( k - 1 ) >> 1; [ heap[ up ], heap[ k ] ] = [ heap[ k ], heap[ up ] ]; k = up; } };
	const pop = () => { const top = heap[ 0 ], end = heap.pop(); if ( heap.length ) { heap[ 0 ] = end; for ( let k = 0; ; ) { let q = k; for ( const c of [ 2 * k + 1, 2 * k + 2 ] ) if ( c < heap.length && heap[ c ][ 0 ] < heap[ q ][ 0 ] ) q = c; if ( q === k ) break; [ heap[ q ], heap[ k ] ] = [ heap[ k ], heap[ q ] ]; k = q; } } return top; };
	while ( heap.length ) {

		const [ c, i ] = pop();
		if ( done.has( i ) ) continue;
		if ( i === to ) { const way = [ to ]; while ( way[ 0 ] !== from ) way.unshift( before.get( way[ 0 ] ) ); return way; }
		done.add( i );
		for ( let k = start[ i ]; k < start[ i + 1 ]; k ++ ) { const j = round[ k ]; if ( done.has( j ) || j !== to && ! may( j ) ) continue; const d = c + price( i, j ); if ( d < ( cost.get( j ) ?? Infinity ) ) { cost.set( j, d ); before.set( j, i ); push( [ d, j ] ); } }

	}
	return null;

}

/**
 * A skin sculpted with its mouth shut, slit along the line where its lips meet, from the middle to the corner of the mouth: `line`, a few places near it. It goes from point to point of the skin, along the bottom of the groove
 * that it runs in, so that nothing is cut and it cannot come in pieces, whatever folds lie there. The skin above it and the skin below end there side by side.
 * `reach`: how far from the line it may go, which must be less than the way through a lip to its other side. `above`: the points of the upper lip's edge.
 */
export function lipsSlit( { P, I }, line, reach ) {

	const n = P.length / 3, N = normalsOf( P, I ), net = roundEach( I, n ), L = evenly( line, reach / 6 ), off = new Map(), far = ( i ) => { if ( ! off.has( i ) ) { const p = at( P, i ); off.set( i, Math.min( ...L.map( ( q ) => size( sub( p, q ) ) ) ) ); } return off.get( i ); };
	// ( how deep in a groove a point lies: how far, on the average, those round it rise over its own plane )
	const groove = ( i ) => { let s = 0, l = 0; for ( let k = net.start[ i ]; k < net.start[ i + 1 ]; k ++ ) { const d = sub( at( P, net.round[ k ] ), at( P, i ) ); s += dot( d, at( N, i ) ); l += size( d ); } return Math.max( 0, s / ( l || 1 ) ); };
	const nearest = ( p, may ) => { let best = - 1, least = Infinity; for ( let i = 0; i < n; i ++ ) { if ( ! may( i ) ) continue; const d = size( sub( at( P, i ), p ) ); if ( d < least ) { least = d; best = i; } } return best; };
	const middle = ( i ) => P[ i * 3 ] === 0, ends = new Set( endsOf( { P, I } ).flatMap( ( e ) => e.line ) ), from = nearest( L[ 0 ], middle ), to = nearest( L.at( - 1 ), ( i ) => ! middle( i ) && ! ends.has( i ) ), way = wayOver( net, from, to, ( i ) => ! middle( i ) && ! ends.has( i ) && far( i ) < reach, ( i, j ) => size( sub( at( P, i ), at( P, j ) ) ) * ( 1 + ( 3 * far( j ) / reach ) ** 2 ) / ( 0.15 + Math.min( 1, 4 * groove( j ) ) ) );
	if ( ! way || way.length < 4 ) throw new Error( `no way along the lips from ${ L[ 0 ].map( ( v ) => v.toFixed( 1 ) ) } to ${ L.at( - 1 ).map( ( v ) => v.toFixed( 1 ) ) }` );
	// what lies to the right of it is given points of its own, but for the last one
	const J = Uint32Array.from( I ), Q = Array.from( P ), on = new Map( way.map( ( i, k ) => [ i, k ] ) ), fans = new Map( way.map( ( i ) => [ i, [] ] ) ), step = ( i, j ) => Math.abs( ( on.get( i ) ?? - 9 ) - ( on.get( j ) ?? - 5 ) ) === 1;
	for ( let t = 0; t < I.length; t += 3 ) for ( let k = 0; k < 3; k ++ ) fans.get( I[ t + k ] )?.push( t );
	way.slice( 0, - 1 ).forEach( ( i, k ) => {

		// ( from the triangle that has the step from here to the next one the other way round, over all that hang together with it at this point without crossing the way )
		const all = fans.get( i ), next = way[ k + 1 ], right = [ all.find( ( t ) => [ 0, 1, 2 ].some( ( c ) => I[ t + c ] === next && I[ t + ( c + 1 ) % 3 ] === i ) ) ], id = Q.length / 3;
		if ( right[ 0 ] === undefined ) throw new Error( 'the skin ends beside the lips' );
		for ( let q = 0; q < right.length; q ++ ) for ( const j of [ 0, 1, 2 ].map( ( c ) => I[ right[ q ] + c ] ) ) if ( j !== i && ! step( i, j ) ) for ( const t of all ) if ( ! right.includes( t ) && [ 0, 1, 2 ].some( ( c ) => I[ t + c ] === j ) ) right.push( t );
		Q.push( ...at( P, i ) );
		for ( const t of right ) for ( let c = 0; c < 3; c ++ ) if ( I[ t + c ] === i ) J[ t + c ] = id;

	} );
	// ( from the middle to the corner of the left side what lies to the left of the way, seen from outside, is above it )
	return { P: Float64Array.from( Q ), I: J, above: way.slice( 0, - 1 ) };

}

/** The two lips of an open mouth: the points along the end of the skin there from the middle to the corner, the `upper` and the `lower`, which share the last, and the whole `line` as the skin goes along it; `corner`: a place near it; `above`: points of the upper one, where they are known. */
export function lipsOf( skin, corner, above = null ) {

	const { P } = skin, lines = endsOf( skin ).filter( ( e ) => ! e.ring && P[ e.line[ 0 ] * 3 ] === 0 && P[ e.line.at( - 1 ) * 3 ] === 0 ).map( ( { line } ) => ( { line, far: Math.min( ...line.map( ( i ) => size( sub( at( P, i ), corner ) ) ) ) } ) ).sort( ( a, b ) => a.far - b.far );
	if ( ! lines.length ) throw new Error( 'no line of lips runs from the middle back to it' );
	const { line } = lines[ 0 ], turn = line.reduce( ( m, i, k ) => size( sub( at( P, i ), corner ) ) < size( sub( at( P, line[ m ] ), corner ) ) ? k : m, 0 ), a = line.slice( 0, turn + 1 ), b = line.slice( turn ).reverse();
	// ( which of them is above is told by where the skin goes from it: in a shut mouth the lower one's edge may lie higher, behind the other )
	const rise = ( ids ) => { const some = new Set( ids.slice( 0, Math.max( 3, ids.length >> 1 ) ) ); let sum = 0, many = 0; for ( let t = 0; t < skin.I.length; t += 3 ) { const c = [ skin.I[ t ], skin.I[ t + 1 ], skin.I[ t + 2 ] ], on = c.filter( ( i ) => some.has( i ) ); if ( on.length && on.length < 3 ) { sum += c.reduce( ( s, i ) => s + P[ i * 3 + 1 ] / 3, 0 ) - on.reduce( ( s, i ) => s + P[ i * 3 + 1 ] / on.length, 0 ); many ++; } } return sum / many; };
	return ( above ? above.includes( a[ 0 ] ) : rise( a ) >= rise( b ) ) ? { upper: a, lower: b, line } : { upper: b, lower: a, line };

}
