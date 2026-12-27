// Unrolls a scanned animal, or a leg or a shell of one, into the map that all of its sort share ( sleeve.ts ):
// unroll.mjs <base> … --from <folder>
//
// `bases/<base>.mjs` tells where the scan is and a few places on it: `sleeves`, by the name each map gets, its `sort` and
// its `knots`, places in the middle of the body at the snout, the eye, the corner of the mouth, … ( SORTS ), with others on the way
// from one to the next where it bends ( `via` ). The line between
// them is found: it runs through the middle of each section, wherever the animal was bent when it was scanned. Along it, row
// by row and all the way round, the skin is measured on both sides. The map is the same on both: its broad shape is
// the mean of the two, its fine relief that of the better one ( `side` ). It is written into <folder>/sleeves/<map>.sleeve.
//
// What is not the body is left out and the skin drawn over the gap from round it: `without`, balls ( `r`, or three of them ) in which nothing counts ( a
// leg, a stand; with `deep`, so many times as far as the skin round it; with `over`, nor does what is seen behind it: an eye, a fin's root ), and `fins`, narrow ridges between two knots ( or `[ knot, share of the way to the next ]` ). Where a
// body is `plain`, between two knots, its relief is evened out: what grows there is the animal's own ( scales ).
// `jaw`: its mouth stood open, and is shut before anything else. `lip`: it stands open, and from this row of the snout's end on it is lips. `thick`: how thick its trunk is, of a body
// whose trunk the map does not tell ( a head alone, one that lies in a shell ).
//
// Printed: how long each stretch is and how thick, in shares of the thickest section, and how much of it had to be filled.
//
// GPU lock and browser: neither. Cost: a few seconds a map.
import '../../../tools/kit/qos.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { add, clamp, cross, dot, size, smooth, squareTo, sub, throughout, times, unit } from '../../../packages/render/creature/Vec.ts';
import { treeOf } from './near.mjs';
import { readMesh } from './scan.mjs';
import { COLUMNS, leanOf, ROUND, rowsOf, SORTS, writeSleeve } from './sleeve.ts';

/** Evened out along the rows and round the columns, by a bell so many rows and columns wide; it does not run over the ends of either, but goes back. */
function blurred( far, all, rows, columns ) {

	const bell = ( w ) => { const n = Math.ceil( 3 * w ), k = Array.from( { length: 2 * n + 1 }, ( _, i ) => Math.exp( - 0.5 * ( ( i - n ) / w ) ** 2 ) ), s = k.reduce( ( a, b ) => a + b ); return { n, k: k.map( ( v ) => v / s ) }; }, back = ( i, n ) => { const q = Math.abs( i ); return q > n ? 2 * n - q : q; };
	const pass = ( from, w, long, wide, at ) => { const { n, k } = bell( w ), to = new Float32Array( from.length ); for ( let i = 0; i < wide; i ++ ) for ( let j = 0; j < long; j ++ ) { let s = 0; for ( let q = - n; q <= n; q ++ ) s += k[ q + n ] * from[ at( back( j + q, long - 1 ), i ) ]; to[ at( j, i ) ] = s; } return to; };
	return pass( pass( far, rows, all, COLUMNS, ( j, i ) => j * COLUMNS + i ), columns, COLUMNS, all, ( j, i ) => i * COLUMNS + j );

}

/** Whether a place lies in a ball, or in one that is not as wide every way. */
const within = ( { at, r }, p ) => Array.isArray( r ) ? Math.hypot( ...p.map( ( v, c ) => ( v - at[ c ] ) / r[ c ] ) ) < 1 : size( sub( p, at ) ) < r;

/** What is not told is drawn from what lies round it, as a sheet hangs in a frame. */
function filled( far, all ) {

	const gap = [], q = Float64Array.from( far );
	for ( let i = 0; i < q.length; i ++ ) if ( Number.isNaN( q[ i ] ) ) gap.push( i );
	if ( ! gap.length ) return 0;
	const isGap = new Uint8Array( q.length );
	for ( const i of gap ) isGap[ i ] = 1;
	// ( first the nearest that is told, on its row or else on the next one, then evened out until it hangs )
	let left = gap.slice();
	while ( left.length ) {

		const next = [], now = [];
		for ( const i of left ) { const r = Math.floor( i / COLUMNS ), c = i % COLUMNS, near = [ c > 0 ? q[ i - 1 ] : NaN, c < ROUND ? q[ i + 1 ] : NaN, r > 0 ? q[ i - COLUMNS ] : NaN, r < all - 1 ? q[ i + COLUMNS ] : NaN ].filter( ( v ) => ! Number.isNaN( v ) ); if ( near.length ) now.push( [ i, near.reduce( ( a, b ) => a + b ) / near.length ] ); else next.push( i ); }
		if ( ! now.length ) throw new Error( 'a map with nothing on it' );
		for ( const [ i, v ] of now ) q[ i ] = v;
		left = next;

	}
	for ( let turn = 0; turn < 600; turn ++ ) for ( const i of gap ) {

		const r = Math.floor( i / COLUMNS ), c = i % COLUMNS, v = ( q[ c > 0 ? i - 1 : i + 1 ] + q[ c < ROUND ? i + 1 : i - 1 ] + q[ r > 0 ? i - COLUMNS : i + COLUMNS ] + q[ r < all - 1 ? i + COLUMNS : i - COLUMNS ] ) / 4;
		q[ i ] += 1.7 * ( v - q[ i ] );

	}
	far.set( q );
	return gap.length / far.length;

}

/** A mouth that stood open, shut: what lies under the line from its `hinge` through its `gap` ( both how high and how far ahead ) turns up about the hinge by so many degrees. */
function shut( P, { hinge: [ y, z ], gap, by } ) {

	const out = Float32Array.from( P ), long = Math.hypot( gap[ 0 ] - y, gap[ 1 ] - z ), gy = ( gap[ 0 ] - y ) / long, gz = ( gap[ 1 ] - z ) / long;
	for ( let i = 0; i < P.length; i += 3 ) {

		const dy = P[ i + 1 ] - y, dz = P[ i + 2 ] - z, ahead = dy * gy + dz * gz, under = dz * gy - dy * gz;
		if ( under <= 0 ) continue;
		const a = by * Math.PI / 180 * smooth( - 0.35 * long, 0.4 * long, ahead );
		out[ i + 1 ] = y + dy * Math.cos( a ) + dz * Math.sin( a );
		out[ i + 2 ] = z + dz * Math.cos( a ) - dy * Math.sin( a );

	}
	return out;

}

export function unrolled( { position, index: I }, { sort, knots, up = [ 0, 1, 0 ], ups = {}, without = [], fins = [], side = 'left', eye, reach = {}, free = [], plain = [], via = {}, lip, thick, stray = 0.33, jaw }, credit ) {

	const P = jaw ? shut( position, jaw ) : position, { at: rows, first, last, all } = rowsOf( sort ), names = SORTS[ sort ].knots, tree = treeOf( P, I ), given = names.map( ( k ) => { if ( ! knots[ k ] ) throw new Error( `no place for the knot ${ k }` ); return knots[ k ]; } );
	// the line through the knots; each stretch is cut into as many rows as its sort asks for
	const stops = names.flatMap( ( k, i ) => [ given[ i ], ...via[ k ] ?? [] ] ), gone = [ 0 ];
	for ( let i = 1; i < stops.length; i ++ ) gone.push( gone[ i - 1 ] + size( sub( stops[ i ], stops[ i - 1 ] ) ) );
	const run = given.map( ( p ) => gone[ stops.indexOf( p ) ] ), line = [ 0, 1, 2 ].map( ( c ) => throughout( gone, stops.map( ( p ) => p[ c ] ) ) ), told = Object.keys( ups ).length ? names.filter( ( k ) => ups[ k ] ) : null, way = ( r ) => told ? [ 0, 1, 2 ].map( ( c ) => throughout( told.map( ( k ) => rows[ k ] ), told.map( ( k ) => ups[ k ][ c ] ) )( r ) ) : up;
	const stop = ( r, value ) => { const q = clamp( r, first, last ); let k = 0; while ( k < names.length - 2 && q > rows[ names[ k + 1 ] ] ) k ++; const t = ( q - rows[ names[ k ] ] ) / ( rows[ names[ k + 1 ] ] - rows[ names[ k ] ] ); return value( k ) * ( 1 - t ) + value( k + 1 ) * t; };
	const most = names.map( ( k ) => reach[ k ] ?? Infinity ), limit = ( r ) => stop( r, ( k ) => Math.min( most[ k ], 1e6 ) );
	const told0 = ( j ) => { const d = stop( first + j, ( k ) => run[ k ] ); return line.map( ( f ) => f( d ) ); };
	let C = Array.from( { length: last - first + 1 }, ( _, j ) => told0( j ) );
	const frames = () => { const n = C.length, w = 5, T = C.map( ( _, j ) => unit( sub( C[ Math.min( n - 1, j + w ) ], C[ Math.max( 0, j - w ) ] ) ) ); return T.map( ( t, j ) => { const u = squareTo( way( first + j ), t ); return { t, u, s: cross( u, times( t, - 1 ) ) }; } ); };
	/** The furthest that the skin lies out there, within the reach of that row and out of all that does not count; `deep`: how far it is to be drawn in where something was left out. */
	const hollows = without.filter( ( q ) => q.deep ), furthest = ( o, d, far ) => {

		let best = NaN, from = 1e-6, deep = 0;
		for ( let k = 0; k < 40; k ++ ) { const m = tree.met( o, d, from, far ); if ( ! m ) break; const p = add( o, d, m.far ), w = without.find( ( q ) => within( q, p ) ); if ( w?.over ) return { best: NaN, deep: w.deep ?? 1 }; if ( w ) deep = Math.max( deep, w.deep ?? 1 ); else best = m.far; from = m.far * ( 1 + 1e-6 ) + 1e-6; }
		// ( a way that meets nothing, but for an open mouth's hollow )
		if ( Number.isNaN( best ) && ! deep && hollows.length ) for ( let k = 1; k < 24 && ! deep; k ++ ) deep = hollows.find( ( q ) => within( q, add( o, d, far * k / 24 ) ) )?.deep ?? 0;
		return { best, deep };

	};
	// the line is moved into the middle of its sections: to the side everywhere, up and down where the body is round ( behind the head ) unless the table says no
	for ( let turn = 0; turn < 6; turn ++ ) {

		const F = frames(), by = C.map( () => null ), N = 32;
		for ( let j = 0; j < C.length; j += 4 ) {

			const { u, s } = F[ j ], r = first + j, ring = [];
			for ( let k = 0; k < N; k ++ ) { const a = 2 * Math.PI * k / N, { best } = furthest( C[ j ], add( times( u, Math.cos( a ) ), s, Math.sin( a ) ), limit( r ) ); ring.push( best ); }
			// ( what one side does not tell, the other does )
			const R = ring.map( ( v, k ) => Number.isNaN( v ) ? ring[ ( N - k ) % N ] : v );
			if ( R.some( Number.isNaN ) ) continue;
			let area = 0, x = 0, y = 0;
			for ( let k = 0; k < N; k ++ ) { const a = 2 * Math.PI * k / N, q = R[ k ] ** 2; area += q / 2; x += q * R[ k ] * Math.sin( a ) / 3; y += q * R[ k ] * Math.cos( a ) / 3; }
			const own = sort !== 'body' || r > rows.nape && ! free.some( ( [ a, b ] ) => r >= rows[ a ] && r <= rows[ b ] );
			by[ j ] = [ x / area, own ? y / area : 0 ];

		}
		const known = by.flatMap( ( v, j ) => v ? [ j ] : [] ), move = C.map( ( _, j ) => { let sum = 0, x = 0, y = 0; for ( const k of known ) { const w = Math.exp( - 0.5 * ( ( k - j ) / 9 ) ** 2 ); sum += w; x += w * by[ k ][ 0 ]; y += w * by[ k ][ 1 ]; } if ( sum > 1e-6 ) return [ x / sum, y / sum ]; return known.length ? by[ known.reduce( ( a, b ) => Math.abs( b - j ) < Math.abs( a - j ) ? b : a ) ] : [ 0, 0 ]; } );
		// ( it never leaves the places told by more than a third of its reach: what it would follow there is not the body )
		C = C.map( ( p, j ) => { const q = add( add( p, F[ j ].s, move[ j ][ 0 ] ), F[ j ].u, move[ j ][ 1 ] ), o = told0( j ), d = sub( q, o ), off = size( d ), most = stray * limit( first + j ); return off > most ? add( o, d, most / off ) : q; } );

	}
	// ( what the sections' middles wander by from row to row is no bend of the body's )
	for ( let turn = 0; turn < 60; turn ++ ) C = C.map( ( p, j ) => j === 0 || j === C.length - 1 ? p : [ 0, 1, 2 ].map( ( c ) => p[ c ] / 2 + ( C[ j - 1 ][ c ] + C[ j + 1 ][ c ] ) / 4 ) );
	const rowAt = ( w ) => Array.isArray( w ) ? rows[ w[ 0 ] ] + w[ 1 ] * ( rows[ names[ names.indexOf( w[ 0 ] ) + 1 ] ] - rows[ w[ 0 ] ] ) : rows[ w ], F = frames(), n = C.length, sides = { left: new Float32Array( all * COLUMNS ), right: new Float32Array( all * COLUMNS ) }, drawnIn = new Float32Array( all * COLUMNS );
	for ( let r = 0; r < all; r ++ ) {

		const j = clamp( r - first, 0, n - 1 ), { t, u, s } = F[ j ], lean = leanOf( sort, r );
		for ( let c = 0; c < COLUMNS; c ++ ) for ( const [ name, sign ] of [ [ 'left', 1 ], [ 'right', - 1 ] ] ) {

			const a = Math.PI * c / ROUND, d = add( add( times( t, - Math.cos( lean ) ), u, Math.sin( lean ) * Math.cos( a ) ), s, sign * Math.sin( lean ) * Math.sin( a ) ), { best, deep } = furthest( C[ j ], d, limit( r ) );
			sides[ name ][ r * COLUMNS + c ] = best;
			if ( Number.isNaN( best ) ) drawnIn[ r * COLUMNS + c ] = Math.max( drawnIn[ r * COLUMNS + c ], deep );

		}

	}
	// what one side does not tell is taken from the other; a fin is a ridge that no section so broad as asked for fits into
	const { left, right } = sides, one = sides[ side ], two = side === 'left' ? right : left;
	for ( let i = 0; i < one.length; i ++ ) { if ( Number.isNaN( one[ i ] ) ) one[ i ] = two[ i ]; else if ( Number.isNaN( two[ i ] ) ) two[ i ] = one[ i ]; }
	for ( const { from, to, wide = 14, rise = 0.06 } of fins ) for ( let r = Math.round( rowAt( from ) ); r <= ( to === 'tip' ? all - 1 : rowAt( to ) ); r ++ ) for ( const map of [ one, two ] ) {

		const o = r * COLUMNS, w = Math.round( wide / 180 * ROUND ), at = ( c ) => map[ o + ( c < 0 ? - c : c > ROUND ? 2 * ROUND - c : c ) ], low = [], open = [];
		for ( let c = - w; c <= ROUND + w; c ++ ) { let v = Infinity; for ( let k = - w; k <= w; k ++ ) { const q = at( Math.max( - ROUND, Math.min( 2 * ROUND, c + k ) ) ); if ( q < v ) v = q; } low.push( v ); }
		for ( let c = 0; c <= ROUND; c ++ ) { let v = - Infinity; for ( let k = - w; k <= w; k ++ ) v = Math.max( v, low[ c + k + w ] ); open.push( v ); }
		const mean = open.reduce( ( a, b ) => a + b ) / open.length, fin = open.map( ( v, c ) => map[ o + c ] > v + rise * mean );
		for ( let c = 0; c <= ROUND; c ++ ) if ( [ - 2, - 1, 0, 1, 2 ].some( ( k ) => fin[ Math.abs( c + k ) > ROUND ? 2 * ROUND - c - k : Math.abs( c + k ) ] ) ) map[ o + c ] = NaN;

	}
	for ( let i = 0; i < one.length; i ++ ) if ( Number.isNaN( one[ i ] ) !== Number.isNaN( two[ i ] ) ) one[ i ] = two[ i ] = NaN;
	const gaps = filled( one, all );
	filled( two, all );
	for ( let i = 0; i < one.length; i ++ ) if ( drawnIn[ i ] > 0 && drawnIn[ i ] !== 1 ) { one[ i ] *= drawnIn[ i ]; two[ i ] *= drawnIn[ i ]; }
	const mean = blurred( one.map( ( v, i ) => ( v + two[ i ] ) / 2 ), all, 3, 3 ), own = blurred( one, all, 3, 3 ), smoothed = plain.length || lip ? blurred( mean, all, 6, 4 ) : mean, even = Float32Array.from( { length: all }, ( _, r ) => Math.max( 0, ...plain.map( ( [ a, b ] ) => smooth( rows[ a ] - 8, rows[ a ] + 8, r ) * ( b === 'tip' ? 1 : 1 - smooth( rows[ b ] - 8, rows[ b ] + 8, r ) ) ) ) );
	// ( the lips' inner edge is met aslant: it is evened out )
	if ( lip ) for ( let r = 0; r < all; r ++ ) even[ r ] = Math.max( even[ r ], 0.8 * smooth( lip - 14, lip - 4, r ) * ( 1 - smooth( first - 6, first + 8, r ) ) );
	const far = mean.map( ( v, i ) => { const e = even[ Math.floor( i / COLUMNS ) ]; return Math.max( 1e-4, ( v + one[ i ] - own[ i ] ) * ( 1 - e ) + smoothed[ i ] * e ); } );
	// ( where the map leaps, at a shell's rim or a gill's cover, the leap runs in teeth from row to row: they are drawn out along the rows )
	const leap = Float32Array.from( far, ( v, i ) => { const r = Math.floor( i / COLUMNS ), c = i % COLUMNS; let low = v, high = v; for ( const k of [ c > 0 ? i - 1 : i, c < ROUND ? i + 1 : i, r > 0 ? i - COLUMNS : i, r < all - 1 ? i + COLUMNS : i ] ) { low = Math.min( low, far[ k ] ); high = Math.max( high, far[ k ] ); } return smooth( 0.07, 0.14, ( high - low ) / high ); } ), about = blurred( leap, all, 2.5, 1.2 ), calm = blurred( far, all, 3.5, 1 );
	for ( let i = 0; i < far.length; i ++ ) far[ i ] += ( calm[ i ] - far[ i ] ) * Math.min( 1, 2 * about[ i ] );
	const step = new Float32Array( all ), rise = new Float32Array( all );
	for ( let r = 0; r < all; r ++ ) { const j = clamp( r - first, 0, n - 1 ), t = F[ j ].t; if ( r > first && r <= last ) step[ r ] = size( sub( C[ j ], C[ j - 1 ] ) ); rise[ r ] = Math.asin( clamp( - dot( t, unit( up ) ), - 1, 1 ) ); }
	let seen;
	if ( eye ) {

		let best = Infinity, j = 0;
		for ( let k = 0; k < rows.nape - first; k ++ ) { const d = Math.abs( dot( sub( eye.at, C[ k ] ), F[ k ].t ) ); if ( d < best ) { best = d; j = k; } }
		const d = sub( eye.at, C[ j ] ), a = dot( d, F[ j ].u ), b = Math.abs( dot( d, F[ j ].s ) );
		seen = { row: first + j, column: Math.atan2( b, a ) / Math.PI * ROUND, out: Math.hypot( a, b ), r: eye.r };

	}
	return { map: { sort, step, rise, far, ...( seen && { eye: seen } ), ...( lip && { lip } ), ...( thick && { thick } ), places: names.map( ( k ) => C[ rows[ k ] - first ] ), credit }, gaps, line: { at: Array.from( { length: all }, ( _, r ) => C[ clamp( r - first, 0, n - 1 ) ] ), back: Array.from( { length: all }, ( _, r ) => F[ clamp( r - first, 0, n - 1 ) ].t ), up: Array.from( { length: all }, ( _, r ) => F[ clamp( r - first, 0, n - 1 ) ].u ) } };

}

if ( import.meta.url === pathToFileURL( process.argv[ 1 ] ).href ) {

	const args = process.argv.slice( 2 ), at = args.indexOf( '--from' );
	if ( at < 0 || args.length < 3 ) throw new Error( 'unroll.mjs <base> … --from <folder>: the manual is this file\'s header' );
	const [ , folder ] = args.splice( at, 2 );
	mkdirSync( join( folder, 'sleeves' ), { recursive: true } );
	for ( const name of args ) {

		const { default: base } = await import( `./bases/${ name }.mjs` ), mesh = readMesh( join( folder, base.file ), base );
		for ( const [ called, given ] of Object.entries( base.sleeves ) ) {

			const { map, gaps } = unrolled( mesh, given, base.credit ), { at: rows, first, last } = rowsOf( map.sort ), names = SORTS[ map.sort ].knots, thick = ( r ) => map.far.subarray( r * COLUMNS, ( r + 1 ) * COLUMNS ).reduce( ( a, b ) => a + b ) / COLUMNS;
			let most = 0;
			for ( let r = first; r <= last; r ++ ) most = Math.max( most, thick( r ) );
			writeFileSync( join( folder, 'sleeves', `${ called }.sleeve` ), writeSleeve( map ) );
			console.log( `${ called }: ${ names.slice( 1 ).map( ( k, i ) => { let long = 0; for ( let r = rows[ names[ i ] ] + 1; r <= rows[ k ]; r ++ ) long += map.step[ r ]; return `${ k } ${ ( long / most ).toFixed( 2 ) } × ${ ( thick( rows[ k ] ) / most ).toFixed( 2 ) }`; } ).join( ', ' ) }; thickest ${ most.toFixed( 3 ) }; filled ${ ( gaps * 100 ).toFixed( 1 ) } %` );

		}

	}

}
