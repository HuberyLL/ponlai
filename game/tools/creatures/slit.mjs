// Cuts in a sculpted skin that leave every triangle away from them as it was: an eye is opened along the edge of its lids, and a mouth
// along its lips, whether it was sculpted shut, as one skin with a groove, or open, with something in it.
import { normalsOf, roundEach } from '../../../packages/render/creature/Skin.ts';
import { add, cross, dot, size, sub, times, unit } from '../../../packages/render/creature/Vec.ts';
import { cutWhere, mixOf } from './feet.mjs';
import { lidLines } from './lids.ts';

const at = ( P, i ) => [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ];

/** Only the triangles that are wanted, and the points that they have. `id`: where each point went, or -1. */
export function only( { P, I }, wanted ) {

	const id = new Int32Array( P.length / 3 ).fill( - 1 ), points = [], left = [];
	for ( let t = 0; t < I.length; t += 3 ) if ( wanted( I[ t ], I[ t + 1 ], I[ t + 2 ] ) ) for ( let k = 0; k < 3; k ++ ) { const i = I[ t + k ]; if ( id[ i ] < 0 ) { id[ i ] = points.length / 3; points.push( P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ); } left.push( id[ i ] ); }
	return { P: Float64Array.from( points ), I: Uint32Array.from( left ), id };

}

/** The lines along which a skin ends, each as its points follow one another with the triangles on their left: closed ones as rings, and those that run from the middle back to it. */
export function endsOf( { P, I } ) {

	const n = P.length / 3, on = new Set(), next = new Map(), into = new Set(), out = [];
	for ( let t = 0; t < I.length; t += 3 ) for ( let k = 0; k < 3; k ++ ) on.add( I[ t + k ] * n + I[ t + ( k + 1 ) % 3 ] );
	for ( const e of on ) { const a = Math.floor( e / n ), b = e % n; if ( ! on.has( b * n + a ) && ! ( P[ a * 3 ] === 0 && P[ b * 3 ] === 0 ) ) { next.set( a, b ); into.add( b ); } }
	const walk = ( first ) => { const line = [ first ]; for ( let i = first; next.has( i ); ) { const j = next.get( i ); next.delete( i ); if ( j === first ) return { line, ring: true }; line.push( j ); i = j; } return { line, ring: false }; };
	for ( const i of [ ...next.keys() ] ) if ( ! into.has( i ) ) out.push( walk( i ) );
	while ( next.size ) out.push( walk( next.keys().next().value ) );
	return out;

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
 * The skin without what lies between the lids of its `eye` ( lids.ts ), as one sees it from the eyeball's middle: a sculpted ball, or a closed skin. `deep`: where a table says so, what lies nearer to that
 * middle than so many times the ball that the lids arch over is no skin of the face but the back of a lid or what is left of a ball, and goes as well.
 */
export function eyeOpened( { P, I }, eye, deep = 0 ) {

	const { above, below } = lidLines( eye ), across = unit( eye.across ), out = unit( eye.out ), up = cross( out, across ), seen = ( p ) => { const d = sub( p, eye.at ), r = size( d ) || 1; return [ dot( d, across ) / r, dot( d, up ) / r, dot( d, out ) / r, r / eye.lid ]; };
	const loop = [ ...above, ...below.slice( 1, - 1 ).reverse() ].map( seen ), n = P.length / 3, value = new Float64Array( n ).fill( 1 ), back = new Uint8Array( n );
	for ( let i = 0; i < n; i ++ ) { const [ x, y, z, r ] = seen( at( P, i ) ); if ( r > 2.4 || z < 0.1 ) continue; value[ i ] = outside( loop, x, y ); if ( r < deep && value[ i ] > 0 ) back[ i ] = 1; }
	const cut = cutWhere( I, value ), skin = { P: mixOf( cut.points, P, 3 ), I: cut.I }, gone = ( i ) => { const [ a, b, t ] = cut.points[ i ]; return back[ a ] && ( t === 0 || back[ b ] ); };
	return only( skin, ( a, b, c ) => ! gone( a ) && ! gone( b ) && ! gone( c ) );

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
