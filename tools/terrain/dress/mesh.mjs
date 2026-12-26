// What is grown, as the arrays the page draws: a piece is a mesh of its own, in one file.
import { linearAt } from '../../../packages/terrain/kernel/chart.ts';

/** how many numbers each array of a piece holds for a corner; loose ground also has `shares`, one for each of its surfaces */
export const PER = { position: 3, normal: 4, skin: 4, more: 4 };

const byte = ( v ) => Math.max( 0, Math.min( 255, Math.round( v * 255 ) ) );

/** A grown mesh in small numbers. `more` is how wet a corner is, how much moss it holds, and what `extra` puts there. */
export function packed( m, extra ) {

	const n = m.position.length / 3, normal = new Int8Array( n * 4 ), skin = new Uint8Array( n * 4 ), more = new Uint8Array( n * 4 );
	for ( let v = 0; v < n; v ++ ) {

		for ( let a = 0; a < 3; a ++ ) {

			normal[ v * 4 + a ] = Math.round( Math.max( - 1, Math.min( 1, m.normal[ v * 3 + a ] ) ) * 127 );
			// (the eye tells dark colours apart more finely than light ones, and so do their roots)
			skin[ v * 4 + a ] = byte( Math.sqrt( m.skin[ v * 6 + a ] ) );

		}
		skin[ v * 4 + 3 ] = byte( m.skin[ v * 6 + 3 ] );
		more[ v * 4 ] = byte( m.skin[ v * 6 + 4 ] );
		more[ v * 4 + 1 ] = byte( m.skin[ v * 6 + 5 ] );
		if ( extra ) extra( v, more );

	}
	return { position: Float32Array.from( m.position ), normal, skin, more, index: Uint32Array.from( m.index ) };

}

/** loose ground is not drawn where it would be a wall: its face there looks up by less than the first of these; as far as it lies, and `BRINK` metres beyond, only the second, for a river has cut a bank into it and it ends in one, metres. At the rim of a high wall it ends `LIP` metres on, before it falls down that */
const WALL = [ 0.5, 0.12 ], BRINK = 2.5, LIP = 1.2;

/** The triangles of a square that belong to its storey and are no walls. */
export function standing( { position, index }, m ) {

	const { own, rim, edge, cell, i0, j0, w, h } = m, to = [];
	for ( let f = 0; f < index.length; f += 3 ) {

		const a = index[ f ] * 3, b = index[ f + 1 ] * 3, c = index[ f + 2 ] * 3, ux = position[ b ] - position[ a ], uy = position[ b + 1 ] - position[ a + 1 ], uz = position[ b + 2 ] - position[ a + 2 ], vx = position[ c ] - position[ a ], vy = position[ c + 1 ] - position[ a + 1 ], vz = position[ c + 2 ] - position[ a + 2 ];
		const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
		const x = ( position[ a ] + position[ b ] + position[ c ] ) / 3, z = ( position[ a + 2 ] + position[ b + 2 ] + position[ c + 2 ] ) / 3, out = linearAt( m, edge, x, z );
		const k = Math.min( h - 1, Math.max( 0, Math.floor( z / cell ) - j0 ) ) * w + Math.min( w - 1, Math.max( 0, Math.floor( x / cell ) - i0 ) );
		if ( own[ k ] && ! ( rim[ k ] && out > LIP ) && ny > WALL[ out < BRINK ? 1 : 0 ] * Math.hypot( nx, ny, nz ) ) to.push( index[ f ], index[ f + 1 ], index[ f + 2 ] );

	}
	return Uint32Array.from( to );

}

/** Hangs a strip down from the four sides of a square of `n` x `n` points, so that nothing shows between it and a coarser one beside it. */
export function skirted( m, n, per, deep ) {

	const ring = [];
	for ( let i = 0; i < n - 1; i ++ ) ring.push( i );
	for ( let j = 0; j < n - 1; j ++ ) ring.push( j * n + n - 1 );
	for ( let i = n - 1; i > 0; i -- ) ring.push( ( n - 1 ) * n + i );
	for ( let j = n - 1; j > 0; j -- ) ring.push( j * n );
	const count = m.position.length / 3;
	for ( const [ key, k ] of Object.entries( per ) ) {

		const a = m[ key ], to = m[ key ] = new a.constructor( a.length + ring.length * k );
		to.set( a );
		ring.forEach( ( v, q ) => to.set( a.subarray( v * k, v * k + k ), ( count + q ) * k ) );

	}
	ring.forEach( ( _, q ) => { m.position[ ( count + q ) * 3 + 1 ] -= deep; } );
	const used = new Uint8Array( count ), more = [];
	for ( const v of m.index ) used[ v ] = 1;
	ring.forEach( ( v, q ) => { const e = ( q + 1 ) % ring.length, w = ring[ e ]; if ( used[ v ] && used[ w ] ) more.push( v, w, count + e, v, count + e, count + q ); } );
	const index = new Uint32Array( m.index.length + more.length );
	index.set( m.index );
	index.set( more, m.index.length );
	m.index = index;

}

/**
 * Folds a strip `deep` metres into the rock along every edge that a window's mesh ends in: a coarser window beside it
 * may stand out further, and along a wall one would look in behind it, at nothing. They all lie in the outermost cells
 * of the window, which goes from `low` to `high` in cells of `cell` metres.
 */
export function hemmed( m, per, low, high, cell, deep ) {

	const { position, normal, index } = m, count = position.length / 3, outer = new Uint8Array( count ), ends = new Map();
	for ( let v = 0; v < count; v ++ ) for ( let a = 0; a < 3; a ++ ) if ( position[ v * 3 + a ] < low[ a ] + cell || position[ v * 3 + a ] > high[ a ] - cell ) outer[ v ] = 1;
	// (the two triangles at an edge go along it in opposite ways)
	for ( let f = 0; f < index.length; f += 3 ) for ( let e = 0; e < 3; e ++ ) {

		const a = index[ f + e ], b = index[ f + ( e + 1 ) % 3 ];
		if ( outer[ a ] && outer[ b ] && ! ends.delete( b * count + a ) ) ends.set( a * count + b, [ a, b ] );

	}
	if ( ! ends.size ) return;
	const folded = new Map(), more = [], fold = ( v ) => { if ( ! folded.has( v ) ) folded.set( v, count + folded.size ); return folded.get( v ); };
	for ( const [ a, b ] of ends.values() ) more.push( b, a, fold( a ), b, fold( a ), fold( b ) );
	for ( const [ key, k ] of Object.entries( per ) ) {

		const a = m[ key ], to = m[ key ] = new a.constructor( a.length + folded.size * k );
		to.set( a );
		for ( const [ v, n ] of folded ) to.set( a.subarray( v * k, v * k + k ), n * k );

	}
	for ( const [ v, n ] of folded ) for ( let a = 0; a < 3; a ++ ) m.position[ n * 3 + a ] -= normal[ v * 4 + a ] / 127 * deep;
	const all = m.index = new Uint32Array( index.length + more.length );
	all.set( index );
	all.set( more, index.length );

}

/** Several meshes as one. */
export function joined( pieces, per ) {

	const out = {}, points = pieces.reduce( ( s, m ) => s + m.position.length / 3, 0 );
	for ( const [ key, k ] of Object.entries( per ) ) {

		const to = out[ key ] = new pieces[ 0 ][ key ].constructor( points * k );
		let at = 0;
		for ( const m of pieces ) { to.set( m[ key ], at ); at += m[ key ].length; }

	}
	out.index = new Uint32Array( pieces.reduce( ( s, m ) => s + m.index.length, 0 ) );
	let at = 0, base = 0;
	for ( const m of pieces ) { for ( let i = 0; i < m.index.length; i ++ ) out.index[ at + i ] = m.index[ i ] + base; at += m.index.length; base += m.position.length / 3; }
	return out;

}

/** The arrays of a piece one after the other, each from a multiple of 4 on, as its file holds them, and where each begins. */
export function filed( m, keys ) {

	const parts = keys.map( ( key ) => [ key, m[ key ] ] ), at = {};
	let size = 0;
	for ( const [ key, a ] of parts ) { at[ key ] = [ size, a.length ]; size += Math.ceil( a.byteLength / 4 ) * 4; }
	const out = new Uint8Array( size );
	for ( const [ key, a ] of parts ) out.set( new Uint8Array( a.buffer, a.byteOffset, a.byteLength ), at[ key ][ 0 ] );
	return { out, at };

}
