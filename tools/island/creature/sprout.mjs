// Lets a limb grow out of a pulled skin that its base has not: another tail, a wing's arm. The skin is opened
// where the limb begins and runs on as its tube, so that both are one surface: nothing is put on. Horns and
// claws, which are of another stuff, stand in the skin instead ( horn.mjs ).
import { add, cross, dot, size, squareTo, sub, times, unit } from '../../../packages/render/creature/Vec.ts';
import { lineOf } from './cuts.mjs';
import { treeOf } from './near.mjs';

const smooth = ( a, b, x ) => { const t = Math.max( 0, Math.min( 1, ( x - a ) / ( b - a ) ) ); return t * t * ( 3 - 2 * t ); };

/** Where on the skin a limb begins: where the way out from a place inside the body leaves it. */
export function rootOf( { P, I }, { from, way } ) {

	const met = treeOf( P, I ).met( from, unit( way ), 0, Infinity );
	if ( ! met ) throw new Error( `nothing of the skin lies ${ way } of ${ from }` );
	return add( from, unit( way ), met.far );

}

/** The triangles of the skin's opening round `root`, all in one piece, and its rim in the order in which they went round it. */
function opening( { P, I, middle }, root, out, hole ) {

	const n = P.length / 3, T = I.length / 3, at = ( i ) => [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ], of = new Map(), close = [];
	for ( let t = 0; t < T; t ++ ) if ( [ 0, 1, 2 ].some( ( k ) => size( sub( at( I[ t * 3 + k ] ), root ) ) < 3 * hole ) ) { close.push( t ); for ( let k = 0; k < 3; k ++ ) { const i = I[ t * 3 + k ]; if ( ! of.has( i ) ) of.set( i, [] ); of.get( i ).push( t ); } }
	const inside = ( i ) => ! middle[ i ] && size( sub( at( i ), root ) ) < hole, first = [ ...of.keys() ].reduce( ( a, b ) => size( sub( at( b ), root ) ) < size( sub( at( a ), root ) ) ? b : a );
	const seen = new Set( [ first ] ), gone = new Set(), more = [ first ];
	while ( more.length ) for ( const t of of.get( more.pop() ) ) { gone.add( t ); for ( let k = 0; k < 3; k ++ ) { const i = I[ t * 3 + k ]; if ( ! seen.has( i ) && inside( i ) ) { seen.add( i ); more.push( i ); } } }
	for ( let turn = 0; turn < 40; turn ++ ) {

		const edges = new Set(), next = new Map(), twice = new Set();
		for ( const t of gone ) for ( let k = 0; k < 3; k ++ ) edges.add( I[ t * 3 + k ] * n + I[ t * 3 + ( k + 1 ) % 3 ] );
		for ( const e of edges ) { const a = Math.floor( e / n ), b = e % n; if ( edges.has( b * n + a ) ) continue; if ( next.has( a ) ) twice.add( a ); next.set( a, b ); }
		// ( a place that its rim touches twice, or a notch in it, is opened too )
		let grown = false;
		for ( const i of twice ) for ( const t of of.get( i ) ) if ( ! gone.has( t ) ) { gone.add( t ); grown = true; }
		if ( ! twice.size ) for ( const t of close ) if ( ! gone.has( t ) && [ 0, 1, 2 ].filter( ( k ) => edges.has( I[ t * 3 + ( k + 1 ) % 3 ] * n + I[ t * 3 + k ] ) ).length > 1 ) { gone.add( t ); grown = true; }
		if ( grown ) continue;
		const rings = [];
		for ( const from of next.keys() ) if ( ! rings.some( ( r ) => r.includes( from ) ) ) { const ring = []; let i = from; do { ring.push( i ); i = next.get( i ); } while ( i !== from ); rings.push( ring ); }
		if ( rings.length !== 1 ) throw new Error( `the skin opens in ${ rings.length } rims at ${ root.map( ( v ) => v.toFixed( 0 ) ) }` );
		return { gone, ring: rings[ 0 ] };

	}
	throw new Error( `the skin does not open in one rim at ${ root.map( ( v ) => v.toFixed( 0 ) ) }` );

}

/**
 * `skin`: points `P`, triangles `I`, which lie in the `middle`, and its `fields`, as refine.mjs gives them; the field
 * `weights` holds each point's shares of the bones. `limb`: its `path` from the root out, its radius at even steps
 * along that ( `r` ), how wide it opens the skin ( `hole` ), and its `bones`: which of the shares each link of it is.
 */
export function sprout( skin, { path, r, hole, bones } ) {

	const { P, I, middle, fields } = skin, at = ( i ) => [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ], line = lineOf( path ), out = unit( sub( path[ 1 ], path[ 0 ] ) ), { gone, ring } = opening( skin, path[ 0 ], out, hole ), m = ring.length;
	// ( the rim lies askew to the limb: over a stretch as long as that needs its rings turn square to it )
	const askew = Math.max( ...ring.map( ( i ) => Math.abs( dot( sub( at( i ), path[ 0 ] ), out ) ) ) ), flare = Math.max( 1.6 * hole, 2.4 * askew ), end = r[ r.length - 1 ];
	const step = Math.max( 0.8, 2 * Math.PI * r[ 1 ] / m ), many = Math.max( 8, Math.ceil( line.long / step ) ), U0 = squareTo( [ 0, 1, 0 ], out ), V0 = cross( out, U0 );
	const angle = ( i ) => { const d = sub( at( i ), path[ 0 ] ); return Math.atan2( dot( d, V0 ), dot( d, U0 ) ); };
	let round = 0, sx = 0, sy = 0;
	for ( let j = 0; j < m; j ++ ) { const d = angle( ring[ ( j + 1 ) % m ] ) - angle( ring[ j ] ); round += d - 2 * Math.PI * Math.round( d / ( 2 * Math.PI ) ); }
	const turn = Math.sign( round );
	ring.forEach( ( i, j ) => { const a = angle( i ) - turn * 2 * Math.PI * j / m; sx += Math.cos( a ); sy += Math.sin( a ); } );
	const phase = Math.atan2( sy, sx ), Q = Array.from( P ), J = [], mid = Array.from( middle ), names = Object.keys( fields ), more = names.map( ( f ) => Array.from( fields[ f ].data ) );
	for ( let t = 0; t < I.length / 3; t ++ ) if ( ! gone.has( t ) ) J.push( I[ t * 3 ], I[ t * 3 + 1 ], I[ t * 3 + 2 ] );
	const radius = ( s ) => { const x = s * ( r.length - 1 ), k = Math.min( r.length - 2, Math.floor( x ) ), close = Math.max( 0, 1 - ( 1 - s ) * line.long / end ); return ( r[ k ] + ( r[ k + 1 ] - r[ k ] ) * ( x - k ) ) * Math.sqrt( 1 - close * close ); };
	const put = ( p, i, s ) => {

		// ( the skin's own bones let go within the flare, then link after link takes over )
		const own = 1 - smooth( 0, 1.3 * flare / line.long, s ), u = line.of( s ), k = Math.min( bones.length - 1, Math.floor( u ) ), f = u - k, before = k > 0 ? 0.5 * ( 1 - smooth( 0, 0.5, f ) ) : 0, after = k < bones.length - 1 ? 0.5 * smooth( 0.5, 1, f ) : 0;
		Q.push( ...p ); mid.push( 0 );
		names.forEach( ( name, q ) => {

			const { wide } = fields[ name ], a = more[ q ], o = a.length;
			for ( let c = 0; c < wide; c ++ ) a.push( ( name === 'weights' ? own : 1 ) * a[ i * wide + c ] );
			if ( name !== 'weights' ) return;
			a[ o + bones[ k ] ] += ( 1 - own ) * ( 1 - before - after );
			if ( before ) a[ o + bones[ k - 1 ] ] += ( 1 - own ) * before;
			if ( after ) a[ o + bones[ k + 1 ] ] += ( 1 - own ) * after;

		} );
		return Q.length / 3 - 1;

	};
	// rings with as many points as the rim, turned along the path without twist
	let last = ring, U = U0;
	for ( let k = 1; k < many; k ++ ) {

		const s = k / many, u = line.of( s ), c = line.at( u ), d = line.way( u ), rad = radius( s ), on = smooth( 0, flare, s * line.long );
		U = squareTo( U, d );
		const V = cross( d, U ), row = ring.map( ( i, j ) => { const a = phase + turn * 2 * Math.PI * j / m, to = add( add( c, U, Math.cos( a ) * rad ), V, Math.sin( a ) * rad ), from = add( at( i ), out, s * line.long ); return put( from.map( ( v, q ) => v + ( to[ q ] - v ) * on ), i, s ); } );
		for ( let j = 0; j < m; j ++ ) { const q = ( j + 1 ) % m; J.push( last[ j ], last[ q ], row[ q ], last[ j ], row[ q ], row[ j ] ); }
		last = row;

	}
	const tip = put( path[ path.length - 1 ], ring[ 0 ], 1 );
	for ( let j = 0; j < m; j ++ ) J.push( last[ j ], last[ ( j + 1 ) % m ], tip );

	// the corner that it makes with the skin is filled as flesh fills it
	const corner = new Map(), near = ( i ) => { const d = Math.hypot( Q[ i * 3 ] - path[ 0 ][ 0 ], Q[ i * 3 + 1 ] - path[ 0 ][ 1 ], Q[ i * 3 + 2 ] - path[ 0 ][ 2 ] ); return mid[ i ] ? 0 : smooth( 2.6 * hole, 1.2 * hole, d ); };
	for ( let t = 0; t < J.length; t += 3 ) for ( let k = 0; k < 3; k ++ ) { const i = J[ t + k ]; if ( ! corner.has( i ) ) { const w = near( i ); if ( w ) corner.set( i, { w, to: new Set() } ); } const e = corner.get( i ); if ( e ) { e.to.add( J[ t + ( k + 1 ) % 3 ] ); e.to.add( J[ t + ( k + 2 ) % 3 ] ); } }
	for ( let turn = 0; turn < 60; turn ++ ) for ( const [ i, { w, to } ] of corner ) for ( let c = 0; c < 3; c ++ ) { let s = 0; for ( const j of to ) s += Q[ j * 3 + c ]; Q[ i * 3 + c ] += 0.5 * w * ( s / to.size - Q[ i * 3 + c ] ); }

	// without the points that no triangle is left with
	const id = new Int32Array( Q.length / 3 ).fill( - 1 ), keep = [], of = ( a, w, T ) => { const o = new T( keep.length * w ); keep.forEach( ( i, k ) => { for ( let c = 0; c < w; c ++ ) o[ k * w + c ] = a[ i * w + c ]; } ); return o; };
	for ( const i of J ) if ( id[ i ] < 0 ) { id[ i ] = keep.length; keep.push( i ); }
	return { P: of( Q, 3, Float64Array ), I: Uint32Array.from( J, ( i ) => id[ i ] ), middle: of( mid, 1, Uint8Array ), fields: Object.fromEntries( names.map( ( name, q ) => [ name, { ...fields[ name ], data: of( more[ q ], fields[ name ].wide, Float64Array ) } ] ) ) };

}
