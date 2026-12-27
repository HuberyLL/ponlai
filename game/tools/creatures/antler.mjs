// Antlers, horns and tusks: beams that taper from root to tip and run into one another where one leaves
// another, as living bone does, with furrows along the way they grew. A few points tell a beam. How far each
// place near them lies from their surface is measured on a fine grid, and the surface is drawn where that is
// nothing ( surface nets, Gibson 1998 ).
import { add, cross, dot, mix, size, smooth, squareTo, sub, unit } from '../../../packages/render/creature/Vec.ts';
import { noise3 } from '../../../packages/render/util/noise.ts';
import { lineOf } from './cuts.mjs';

const key = ( x, y, z ) => ( x + 2048 ) * 16777216 + ( y + 2048 ) * 4096 + ( z + 2048 );

/** A beam drawn finely: its middle line with a frame that does not twist, and how thick it is there. */
function drawn( { path, r, flat = 1 }, step ) {

	const line = lineOf( path ), rough = Array.from( { length: 400 }, ( _, i ) => line.at( line.of( i / 399 ) ) ), long = rough.reduce( ( s, p, i ) => i ? s + size( sub( p, rough[ i - 1 ] ) ) : 0, 0 ), many = Math.max( 8, Math.ceil( long / step ) );
	const at = Array.from( { length: many + 1 }, ( _, i ) => line.at( line.of( i / many ) ) ), way = at.map( ( _, i ) => unit( sub( at[ Math.min( many, i + 1 ) ], at[ Math.max( 0, i - 1 ) ] ) ) );
	let side = squareTo( [ 1, 0, 0 ], way[ 0 ] );
	const sides = way.map( ( w ) => side = squareTo( side, w ) ), thick = lineOf( r.map( ( v ) => [ v, 0, 0 ] ) ), radius = at.map( ( _, i ) => Math.max( 0.2, thick.at( i / many * ( r.length - 1 ) )[ 0 ] ) ), most = Math.max( ...radius );
	return { at, way, sides, long, many, flat, r: radius, box: [ 0, 1, 2 ].map( ( c ) => [ Math.min( ...at.map( ( p ) => p[ c ] ) ) - 2.6 * most, Math.max( ...at.map( ( p ) => p[ c ] ) ) + 2.6 * most ] ) };

}

/**
 * One closed surface round all the beams. A beam: `path`, some points from its root to its tip; `r`, how thick it is
 * at them, evenly along it; `flat`, how much thinner it is one way than the other.
 * `cell`: the grid's; `join`: how full the crotch between two beams is, in their thickness; `furrow`: how deep the
 * furrows are, in the thickness, about `many` round the beam and each some `long` thicknesses long; `burr`: how far the
 * crown of beads round the first beam's root stands out, `at` a share of the way along it.
 * Told of every point: `along`, from its beam's root to its tip, and `deep`, how deep in a furrow it lies.
 */
export function antlerOf( beams, { cell = 2.4, join = 0.8, furrow = 0.14, many = 6, long = 7, burr = 0, at: crown = 0.1, seed = 1 } = {} ) {

	const lines = beams.map( ( b ) => drawn( b, cell * 1.2 ) );
	/** How far a place lies from the surface: less than nothing inside. */
	const measure = ( v, told ) => {

		let d = Infinity;
		lines.forEach( ( l, b ) => {

			if ( l.box.some( ( [ low, high ], c ) => v[ c ] < low || v[ c ] > high ) ) return;
			let k = 0, near = Infinity;
			for ( let i = 0; i <= l.many; i ++ ) { const q = l.at[ i ], e = ( v[ 0 ] - q[ 0 ] ) ** 2 + ( v[ 1 ] - q[ 1 ] ) ** 2 + ( v[ 2 ] - q[ 2 ] ) ** 2; if ( e < near ) { near = e; k = i; } }
			const go = Math.max( 0, Math.min( l.many, k + dot( sub( v, l.at[ k ] ), l.way[ k ] ) * l.many / l.long ) ), i = Math.min( l.many - 1, Math.floor( go ) ), f = go - i, w = l.way[ i ], s = l.sides[ i ], r = mix( l.r[ i ], l.r[ i + 1 ], f );
			const off = [ 0, 1, 2 ].map( ( c ) => v[ c ] - mix( l.at[ i ][ c ], l.at[ i + 1 ][ c ], f ) ), x = dot( off, s ), y = dot( off, cross( w, s ) ) / l.flat, far = Math.hypot( x, y, dot( off, w ) ) || 1e-6, c = x / far, e = y / far, t = go / l.many, run = t * l.long;
			// ( furrows where the noise turns its sign, broad ridges between them; they fade towards the polished tip )
			const n = noise3( c * many * 0.3 + 7.3 * b + seed, e * many * 0.3, run / ( long * r + 2 ) ), fine = noise3( c * many * 0.85, e * many * 0.85 + 3.1 * b, run / ( 0.6 * long * r + 2 ) ), cut = ( 1 - Math.min( 1, 3.4 * Math.abs( n ) ) ) * 0.8 + 0.3 * Math.max( 0, fine ), fade = 1 - smooth( 0.5, 1, t );
			const bead = burr && b === 0 ? burr * r * Math.exp( - ( ( ( run - crown * l.long ) / ( 0.4 * r ) ) ** 2 ) ) * ( 0.7 + 0.7 * noise3( c * 4.5, e * 4.5, run / 5 ) ) : 0;
			const m = far - ( r * ( 1 + 0.07 * noise3( c * 0.8 + b, e * 0.8, run / ( 2.2 * r + 2 ) ) - furrow * cut * fade ) + bead ), full = join * r, h = Math.max( 0, 1 - Math.abs( d - m ) / full );
			if ( told && m < d ) { told.along = t; told.deep = cut * fade; }
			d = Math.min( d, m ) - h * h * full / 4;

		} );
		return d;

	};

	// the grid's knots near the beams, each measured once
	const value = new Map(), at = ( x, y, z ) => { const q = key( x, y, z ); let v = value.get( q ); if ( v === undefined ) value.set( q, v = measure( [ x * cell, y * cell, z * cell ] ) ); return v; }, cells = new Map();
	for ( const l of lines ) l.at.forEach( ( p, i ) => {

		const r = l.r[ i ] * ( 1.35 + burr ) + 2 * cell, low = p.map( ( q ) => Math.floor( ( q - r ) / cell ) ), high = p.map( ( q ) => Math.ceil( ( q + r ) / cell ) );
		for ( let x = low[ 0 ]; x < high[ 0 ]; x ++ ) for ( let y = low[ 1 ]; y < high[ 1 ]; y ++ ) for ( let z = low[ 2 ]; z < high[ 2 ]; z ++ ) if ( ( x * cell - p[ 0 ] ) ** 2 + ( y * cell - p[ 1 ] ) ** 2 + ( z * cell - p[ 2 ] ) ** 2 < ( r + cell ) ** 2 ) cells.set( key( x, y, z ), [ x, y, z ] );

	} );
	const spot = new Map(), P = [], along = [], deep = [], I = [], EDGES = [ [ 0, 1 ], [ 2, 3 ], [ 4, 5 ], [ 6, 7 ], [ 0, 2 ], [ 1, 3 ], [ 4, 6 ], [ 5, 7 ], [ 0, 4 ], [ 1, 5 ], [ 2, 6 ], [ 3, 7 ] ], corner = ( k ) => [ k & 1, k >> 1 & 1, k >> 2 ];
	for ( const [ q, c ] of cells ) {

		const d = [ 0, 1, 2, 3, 4, 5, 6, 7 ].map( ( k ) => at( ...corner( k ).map( ( v, j ) => v + c[ j ] ) ) );
		if ( d.every( ( v ) => v > 0 ) || d.every( ( v ) => v <= 0 ) ) continue;
		let s = [ 0, 0, 0 ], n = 0;
		for ( const [ a, b ] of EDGES ) if ( ( d[ a ] > 0 ) !== ( d[ b ] > 0 ) ) { const t = d[ a ] / ( d[ a ] - d[ b ] ), u = corner( a ), w = corner( b ); s = s.map( ( v, j ) => v + mix( u[ j ], w[ j ], t ) ); n ++; }
		let v = s.map( ( q, j ) => ( c[ j ] + q / n ) * cell );
		// ( and brought onto the surface itself )
		for ( let turn = 0; turn < 2; turn ++ ) { const e = 0.2 * cell, h = measure( v ), g = [ 0, 1, 2 ].map( ( k ) => ( measure( v.map( ( q, j ) => j === k ? q + e : q ) ) - h ) / e ), l = Math.max( 0.3, size( g ) ); v = add( v, g, - Math.max( - 0.5 * cell, Math.min( 0.5 * cell, h / l ) ) / l ); }
		const told = {};
		measure( v, told );
		spot.set( q, P.length / 3 );
		P.push( ...v );
		along.push( told.along );
		deep.push( told.deep );

	}
	for ( const [ x, y, z ] of cells.values() ) for ( const [ d, e, f ] of [ [ [ 1, 0, 0 ], [ 0, 1, 0 ], [ 0, 0, 1 ] ], [ [ 0, 1, 0 ], [ 0, 0, 1 ], [ 1, 0, 0 ] ], [ [ 0, 0, 1 ], [ 1, 0, 0 ], [ 0, 1, 0 ] ] ] ) {

		const a = at( x, y, z ) > 0;
		if ( a === at( x + d[ 0 ], y + d[ 1 ], z + d[ 2 ] ) > 0 ) continue;
		const q = [ [ 0, 0 ], [ 1, 0 ], [ 1, 1 ], [ 0, 1 ] ].map( ( [ i, j ] ) => spot.get( key( x - i * e[ 0 ] - j * f[ 0 ], y - i * e[ 1 ] - j * f[ 1 ], z - i * e[ 2 ] - j * f[ 2 ] ) ) );
		if ( q.some( ( k ) => k === undefined ) ) continue;
		if ( a ) I.push( q[ 0 ], q[ 2 ], q[ 1 ], q[ 0 ], q[ 3 ], q[ 2 ] ); else I.push( q[ 0 ], q[ 1 ], q[ 2 ], q[ 0 ], q[ 2 ], q[ 3 ] );

	}
	return { position: Float32Array.from( P ), index: Uint32Array.from( I ), along: Float32Array.from( along ), deep: Float32Array.from( deep ) };

}

/** A beam that leaves another a `share` of the way along it, by some steps told from there. */
export function branch( { path }, share, r, ...steps ) {

	const line = lineOf( path ), from = line.at( line.of( share ) );
	return { path: [ from, ...steps.map( ( s ) => add( from, s ) ) ], r };

}
