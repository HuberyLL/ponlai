// A body that no animal lends its own to: one skin round volumes that run into one another ( volume.ts ), and which bone
// each place of it follows. It stands where a sculpted one is read from a file; all that comes after is the same.
import { solidsOf } from './volume.ts';

/** How far a point is outside them all, the one passing into the next over a breadth `melt`. */
export function melted( solids, melts ) {

	return ( x, y, z ) => {

		const ax = Math.abs( x );
		let d = 1e9;
		for ( let i = 0; i < solids.length; i ++ ) {

			const s = solids[ i ], k = melts[ i ], f = Math.hypot( ax - s.middle[ 0 ], y - s.middle[ 1 ], z - s.middle[ 2 ] ) - s.reach;
			if ( f > d + k ) continue;
			const e = s.at( ax, y, z ), h = k > 0 ? Math.max( 0, k - Math.abs( d - e ) ) / k : 0;
			d = Math.min( d, e ) - h * h * h * k / 6;

		}
		return d;

	};

}

/**
 * The skin round `volumes`, both halves, its points about `cell` apart. Each volume names the `bone` it is the flesh of and
 * may say how softly it passes into the others ( `melt`, else the list's ). `loose`: from how many boxes away the skin may
 * still pass through one, for volumes whose distance is further from the true one. The surface lies where the melted distance is
 * nought: one point to every box of a grid that it passes through, moved onto it.
 */
export function skinOf( volumes, { cell, melt, loose = 1.25 } ) {

	const solids = solidsOf( volumes, {} ), at = melted( solids, volumes.map( ( v ) => v.melt ?? melt ) ), B = 8, wide = B * cell;
	const low = [ 0, 1, 2 ].map( ( c ) => Math.min( ...solids.map( ( s ) => ( c ? s.middle[ c ] : - Math.abs( s.middle[ 0 ] ) ) - s.reach ) ) - 2 * cell ), high = [ 0, 1, 2 ].map( ( c ) => Math.max( ...solids.map( ( s ) => Math.abs( c ? s.middle[ c ] : s.middle[ 0 ] ) * ( c ? Math.sign( s.middle[ c ] ) || 1 : 1 ) + s.reach ) ) + 2 * cell );
	// ( the grid is laid so that none of its planes is the body's middle )
	const many = [ 0, 1, 2 ].map( ( c ) => Math.ceil( ( high[ c ] - low[ c ] ) / wide ) + 1 ), from = [ - many[ 0 ] * wide / 2 + cell / 2, low[ 1 ], low[ 2 ] ];
	const N = [ many[ 0 ] * B + 2, many[ 1 ] * B + 2, many[ 2 ] * B + 2 ], key = ( i, j, k ) => i + N[ 0 ] * ( j + N[ 1 ] * k ), value = new Map(), place = ( i, c ) => from[ c ] + i * cell;
	const f = ( i, j, k ) => { const q = key( i, j, k ); let v = value.get( q ); if ( v === undefined ) value.set( q, v = at( place( i, 0 ), place( j, 1 ), place( k, 2 ) ) ); return v; };
	const P = [], I = [], point = new Map();
	const boxes = [];
	for ( let a = 0; a < many[ 0 ]; a ++ ) for ( let b = 0; b < many[ 1 ]; b ++ ) for ( let c = 0; c < many[ 2 ]; c ++ ) if ( Math.abs( at( from[ 0 ] + ( a + 0.5 ) * wide, from[ 1 ] + ( b + 0.5 ) * wide, from[ 2 ] + ( c + 0.5 ) * wide ) ) < wide * loose ) boxes.push( [ a * B, b * B, c * B ] );
	const CORNERS = [ [ 0, 0, 0 ], [ 1, 0, 0 ], [ 0, 1, 0 ], [ 1, 1, 0 ], [ 0, 0, 1 ], [ 1, 0, 1 ], [ 0, 1, 1 ], [ 1, 1, 1 ] ], EDGES = [ [ 0, 1 ], [ 2, 3 ], [ 4, 5 ], [ 6, 7 ], [ 0, 2 ], [ 1, 3 ], [ 4, 6 ], [ 5, 7 ], [ 0, 4 ], [ 1, 5 ], [ 2, 6 ], [ 3, 7 ] ];
	const each = ( go ) => { for ( const [ a, b, c ] of boxes ) for ( let k = c; k < c + B; k ++ ) for ( let j = b; j < b + B; j ++ ) for ( let i = a; i < a + B; i ++ ) go( i, j, k ); };
	each( ( i, j, k ) => {

		const v = CORNERS.map( ( [ x, y, z ] ) => f( i + x, j + y, k + z ) );
		if ( v.every( ( q ) => q > 0 ) || v.every( ( q ) => q <= 0 ) ) return;
		const p = [ 0, 0, 0 ];
		let n = 0;
		for ( const [ a, b ] of EDGES ) if ( v[ a ] > 0 !== v[ b ] > 0 ) { const t = v[ a ] / ( v[ a ] - v[ b ] ); for ( let c = 0; c < 3; c ++ ) p[ c ] += CORNERS[ a ][ c ] + ( CORNERS[ b ][ c ] - CORNERS[ a ][ c ] ) * t; n ++; }
		const q = [ place( i + p[ 0 ] / n, 0 ), place( j + p[ 1 ] / n, 1 ), place( k + p[ 2 ] / n, 2 ) ], e = 0.2 * cell;
		for ( let turn = 0; turn < 3; turn ++ ) { const d = at( ...q ), g = [ 0, 1, 2 ].map( ( c ) => { const a = q.slice(), b = q.slice(); a[ c ] += e; b[ c ] -= e; return ( at( ...a ) - at( ...b ) ) / ( 2 * e ); } ), l = g[ 0 ] ** 2 + g[ 1 ] ** 2 + g[ 2 ] ** 2; if ( l < 1e-6 ) break; for ( let c = 0; c < 3; c ++ ) q[ c ] -= Math.max( - 0.4 * cell, Math.min( 0.4 * cell, d * g[ c ] / l ) ); }
		point.set( key( i, j, k ), P.length / 3 );
		P.push( ...q );

	} );
	// ( a face to every edge of the grid that passes through the skin, between the four boxes round it )
	each( ( i, j, k ) => {

		const v = f( i, j, k ) > 0;
		for ( const [ a, b, c, p, q ] of [ [ 1, 0, 0, [ 0, 1, 0 ], [ 0, 0, 1 ] ], [ 0, 1, 0, [ 0, 0, 1 ], [ 1, 0, 0 ] ], [ 0, 0, 1, [ 1, 0, 0 ], [ 0, 1, 0 ] ] ] ) {

			if ( f( i + a, j + b, k + c ) > 0 === v ) continue;
			const g = [ [ 0, 0 ], [ 1, 0 ], [ 1, 1 ], [ 0, 1 ] ].map( ( [ m, n ] ) => point.get( key( i - m * p[ 0 ] - n * q[ 0 ], j - m * p[ 1 ] - n * q[ 1 ], k - m * p[ 2 ] - n * q[ 2 ] ) ) );
			if ( g.some( ( t ) => t === undefined ) ) continue;
			const [ r, s, t, u ] = v ? [ g[ 0 ], g[ 3 ], g[ 2 ], g[ 1 ] ] : g;
			I.push( r, s, t, r, t, u );

		}

	} );
	return { position: Float64Array.from( P ), index: Uint32Array.from( I ) };

}

/** Which bone each place of the skin is the flesh of, where that is clear, as weightsOn wants it ( weights.mjs ): that of the volume it lies on. A chain's bones count as its first one. */
export function fleshOf( volumes, { P, I, n, middle }, chains = [] ) {

	const solids = solidsOf( volumes, {} ), first = new Map( chains.flatMap( ( c ) => c.bones.map( ( b ) => [ b, c.bones[ 0 ] ] ) ) ), bone = volumes.map( ( v ) => first.get( v.bone ) ?? v.bone ), soft = volumes.map( ( v ) => v.soft ?? 0.3 * ( v.r ? Math.min( ...[ v.r ].flat() ) : Math.min( ...v.sections.map( ( s ) => s.wide ) ) ) );
	const area = new Float64Array( n ), pins = [], far = ( i, j ) => [ 0, 1, 2 ].map( ( c ) => P[ i * 3 + c ] - P[ j * 3 + c ] );
	for ( let t = 0; t < I.length; t += 3 ) { const u = far( I[ t + 1 ], I[ t ] ), v = far( I[ t + 2 ], I[ t ] ), s = Math.hypot( u[ 1 ] * v[ 2 ] - u[ 2 ] * v[ 1 ], u[ 2 ] * v[ 0 ] - u[ 0 ] * v[ 2 ], u[ 0 ] * v[ 1 ] - u[ 1 ] * v[ 0 ] ) / 6; for ( let k = 0; k < 3; k ++ ) area[ I[ t + k ] ] += s; }
	for ( let i = 0; i < n; i ++ ) {

		let best = - 1, least = Infinity;
		const d = solids.map( ( s ) => s.at( P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ) );
		d.forEach( ( v, k ) => { if ( v < least ) { least = v; best = k; } } );
		const next = Math.min( ...d.filter( ( _, k ) => bone[ k ] !== bone[ best ] ) );
		if ( next - least > 0.5 * soft[ best ] ) pins.push( { corners: [ i, i, i ], of: [ 1, 0, 0 ], area: area[ i ], bone: bone[ best ], soft: soft[ best ], middle: middle[ i ] } );

	}
	return { pins, chains };

}
