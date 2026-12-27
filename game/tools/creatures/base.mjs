// A bare sculpted animal as one skin, the base that others are pulled from: its points welded, its left
// half kept ( the right one is its mirror ), what lies inside its mouth told from what lies outside, and
// its lines found.
import { normalsOf, roundEach } from '../../../packages/render/creature/Skin.ts';
import { skinOf } from './moulded.mjs';
import { treeOf } from './near.mjs';
import { readMesh, readScan } from './scan.mjs';

export function welded( { position: P, index: I } ) {

	const at = new Map(), id = new Int32Array( P.length / 3 ), W = [];
	for ( let i = 0; i < id.length; i ++ ) {

		const key = [ 0, 1, 2 ].map( ( c ) => Math.round( P[ i * 3 + c ] * 1e3 ) ).join();
		if ( ! at.has( key ) ) { at.set( key, W.length / 3 ); W.push( P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ); }
		id[ i ] = at.get( key );

	}
	// ( two triangles on the same three points, back to back, are a flap without anything in it, over which no line can be followed )
	const flap = new Map(), gone = new Set();
	for ( let t = 0; t < I.length; t += 3 ) {

		const c = [ id[ I[ t ] ], id[ I[ t + 1 ] ], id[ I[ t + 2 ] ] ], first = c.indexOf( Math.min( ...c ) ), [ a, p, q ] = [ 0, 1, 2 ].map( ( k ) => c[ ( first + k ) % 3 ] ), other = flap.get( `${ a },${ q },${ p }` );
		if ( other === undefined || gone.has( other ) ) flap.set( `${ a },${ p },${ q }`, t ); else gone.add( t ).add( other );

	}
	return { P: Float64Array.from( W ), I: Uint32Array.from( I, ( i ) => id[ i ] ).filter( ( _, k ) => ! gone.has( k - k % 3 ) ) };

}

/** What hangs together with the most of the skin: an eyeball, a tongue or a tooth that lies loose in it goes. */
export function largest( { P, I } ) {

	const top = Int32Array.from( { length: P.length / 3 }, ( _, i ) => i ), root = ( i ) => { while ( top[ i ] !== i ) i = top[ i ] = top[ top[ i ] ]; return i; }, many = new Map();
	for ( let t = 0; t < I.length; t += 3 ) { top[ root( I[ t + 1 ] ) ] = root( I[ t ] ); top[ root( I[ t + 2 ] ) ] = root( I[ t ] ); }
	for ( let t = 0; t < I.length; t += 3 ) { const r = root( I[ t ] ); many.set( r, ( many.get( r ) ?? 0 ) + 1 ); }
	const [ most ] = [ ...many ].sort( ( a, b ) => b[ 1 ] - a[ 1 ] )[ 0 ], id = new Map(), points = [], left = [];
	for ( let t = 0; t < I.length; t += 3 ) if ( root( I[ t ] ) === most ) for ( let k = 0; k < 3; k ++ ) { const i = I[ t + k ]; if ( ! id.has( i ) ) { id.set( i, points.length / 3 ); points.push( P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ); } left.push( id.get( i ) ); }
	return { P: Float64Array.from( points ), I: Uint32Array.from( left ) };

}

/** The left half: cut along the middle, where points as near to it as `near` are set on it. The other half is its mirror. */
export function leftOf( { P, I }, near ) {

	const Q = Array.from( P ), x = ( i ) => Q[ i * 3 ], cut = new Map(), tri = [];
	for ( let i = 0; i < P.length; i += 3 ) if ( Math.abs( Q[ i ] ) < near ) Q[ i ] = 0;
	const middle = ( a, b ) => {

		const key = a < b ? `${ a },${ b }` : `${ b },${ a }`;
		if ( ! cut.has( key ) ) { const f = x( a ) / ( x( a ) - x( b ) ); cut.set( key, Q.length / 3 ); Q.push( 0, Q[ a * 3 + 1 ] + ( Q[ b * 3 + 1 ] - Q[ a * 3 + 1 ] ) * f, Q[ a * 3 + 2 ] + ( Q[ b * 3 + 2 ] - Q[ a * 3 + 2 ] ) * f ); }
		return cut.get( key );

	};
	for ( let t = 0; t < I.length; t += 3 ) {

		const c = [ I[ t ], I[ t + 1 ], I[ t + 2 ] ], out = [];
		if ( c.every( ( i ) => x( i ) <= 0 ) ) continue;
		for ( let k = 0; k < 3; k ++ ) { const a = c[ k ], b = c[ ( k + 1 ) % 3 ]; if ( x( a ) >= 0 ) out.push( a ); if ( x( a ) * x( b ) < 0 ) out.push( middle( a, b ) ); }
		for ( let k = 2; k < out.length; k ++ ) tri.push( out[ 0 ], out[ k - 1 ], out[ k ] );

	}
	// (points that no triangle is left with go, and slivers that the cut made with them)
	const id = new Map(), at = [], left = [];
	const keep = ( i ) => { if ( ! id.has( i ) ) { id.set( i, at.length / 3 ); at.push( Q[ i * 3 ], Q[ i * 3 + 1 ], Q[ i * 3 + 2 ] ); } return id.get( i ); };
	for ( let t = 0; t < tri.length; t += 3 ) { const [ a, b, c ] = tri.slice( t, t + 3 ); if ( a !== b && b !== c && c !== a ) left.push( keep( a ), keep( b ), keep( c ) ); }
	return { P: Float64Array.from( at ), I: Uint32Array.from( left ) };

}

/** A left half whose middle runs right round: a hole of the scan that lies across the middle is closed, or nothing could be read off along it. ( A head alone ends at its neck, and stays open there. ) */
function mended( { P, I } ) {

	const n = P.length / 3, on = new Set(), after = new Map(), ahead = new Set(), behind = new Set(), Q = Array.from( P ), tri = Array.from( I );
	for ( let t = 0; t < I.length; t += 3 ) for ( let k = 0; k < 3; k ++ ) on.add( I[ t + k ] * n + I[ t + ( k + 1 ) % 3 ] );
	for ( const key of on ) { const a = Math.floor( key / n ), b = key % n; if ( on.has( b * n + a ) ) continue; if ( P[ a * 3 ] === 0 && P[ b * 3 ] === 0 ) { ahead.add( a ); behind.add( b ); } else after.set( a, b ); }
	for ( const from of behind ) {

		if ( ahead.has( from ) || ! after.has( from ) ) continue;
		const way = [ from ];
		while ( after.has( way.at( - 1 ) ) && way.length <= after.size ) way.push( after.get( way.at( - 1 ) ) );
		if ( way.length < 3 || P[ way.at( - 1 ) * 3 ] !== 0 ) continue;
		const c = Q.length / 3;
		Q.push( 0, ...[ 1, 2 ].map( ( k ) => way.reduce( ( s, i ) => s + P[ i * 3 + k ], 0 ) / way.length ) );
		for ( let k = 1; k < way.length; k ++ ) tri.push( way[ k ], way[ k - 1 ], c );

	}
	return { P: Float64Array.from( Q ), I: Uint32Array.from( tri ) };

}

/** The way along the skin's edges through `points`, keeping to the sharpest ridge between them. */
function ridge( { P, I, N, start, round, tree }, points ) {

	const n = P.length / 3, sharp = new Float64Array( n );
	for ( let i = 0; i < n; i ++ ) for ( let k = start[ i ]; k < start[ i + 1 ]; k ++ ) { const j = round[ k ], x = P[ j * 3 ] - P[ i * 3 ], y = P[ j * 3 + 1 ] - P[ i * 3 + 1 ], z = P[ j * 3 + 2 ] - P[ i * 3 + 2 ]; sharp[ i ] = Math.max( sharp[ i ], - 2 * ( x * N[ i * 3 ] + y * N[ i * 3 + 1 ] + z * N[ i * 3 + 2 ] ) / ( x * x + y * y + z * z ) ); }
	// ( a place in the middle is one of the points there, or what the line closes off would be open beside it )
	const inMiddle = ( p ) => { let best = - 1, least = Infinity; for ( let i = 0; i < n; i ++ ) if ( P[ i * 3 ] === 0 ) { const d = Math.hypot( P[ i * 3 + 1 ] - p[ 1 ], P[ i * 3 + 2 ] - p[ 2 ] ); if ( d < least ) { least = d; best = i; } } return best; };
	const nearest = ( p ) => { if ( p[ 0 ] === 0 ) return inMiddle( p ); const { t, of } = tree.nearest( ...p ); return I[ t * 3 + of.indexOf( Math.max( ...of ) ) ]; }, stops = points.map( nearest ), way = [ stops[ 0 ] ];
	for ( let s = 1; s < stops.length; s ++ ) {

		const far = new Map( [ [ stops[ s - 1 ], 0 ] ] ), from = new Map(), open = new Set( [ stops[ s - 1 ] ] ), done = new Set();
		while ( open.size && ! done.has( stops[ s ] ) ) {

			let i = - 1;
			for ( const q of open ) if ( i < 0 || far.get( q ) < far.get( i ) ) i = q;
			open.delete( i ); done.add( i );
			for ( let k = start[ i ]; k < start[ i + 1 ]; k ++ ) {

				const j = round[ k ];
				if ( done.has( j ) ) continue;
				const d = far.get( i ) + Math.hypot( P[ j * 3 ] - P[ i * 3 ], P[ j * 3 + 1 ] - P[ i * 3 + 1 ], P[ j * 3 + 2 ] - P[ i * 3 + 2 ] ) / ( 0.15 + Math.min( 1, sharp[ j ] ) );
				if ( d < ( far.get( j ) ?? Infinity ) ) { far.set( j, d ); from.set( j, i ); open.add( j ); }

			}

		}
		const leg = [];
		for ( let i = stops[ s ]; i !== stops[ s - 1 ]; i = from.get( i ) ) leg.push( i );
		way.push( ...leg.reverse() );

	}
	return way;

}

/** A skin that is closed over the eye is opened there, for the lids to have a rim ( refine.mjs ): what lies nearer than `reach` to `at` goes. */
export function opened( { P, I }, { at, reach } ) {

	const gone = ( i ) => Math.hypot( P[ i * 3 ] - at[ 0 ], P[ i * 3 + 1 ] - at[ 1 ], P[ i * 3 + 2 ] - at[ 2 ] ) < reach, id = new Map(), left = [], points = [], keep = ( i ) => { if ( ! id.has( i ) ) { id.set( i, points.length / 3 ); points.push( P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ); } return id.get( i ); };
	for ( let t = 0; t < I.length; t += 3 ) { const c = [ I[ t ], I[ t + 1 ], I[ t + 2 ] ]; if ( ! c.some( gone ) ) left.push( ...c.map( keep ) ); }
	if ( left.length === I.length ) throw new Error( 'there is no skin where the eye is to be opened' );
	return { P: Float64Array.from( points ), I: Uint32Array.from( left ) };

}

/**
 * `base`: its file, which part of it is the skin, `ridges` ( lines along its sharp edges, each through a few
 * places ), `inside`: a place in its mouth, with the ridges that close it off, `hole`, where a skin that is closed
 * over the eye is opened, `sew`, where a gap in the middle is drawn together, and `one`, if loose pieces in it are to go. One that has no file is moulded round its `volumes` ( moulded.mjs ). The skin is the left half.
 */
export function readBase( file, base ) {

	const { nodes, scale, turn, move } = base, all = welded( base.volumes ? skinOf( base.volumes, base ) : file.endsWith( '.mesh' ) ? readMesh( file, { scale, turn, move } ) : readScan( file, { nodes, scale } ) ), left = leftOf( base.one ? largest( all ) : all, base.near ?? 0.3 ), half = base.only ? left : mended( left ), { P, I } = base.hole ? opened( half, base.hole ) : half;
	if ( base.sew ) { const { at, reach } = base.sew; for ( let k = 0; k < P.length; k += 3 ) if ( Math.hypot( P[ k ] - at[ 0 ], P[ k + 1 ] - at[ 1 ], P[ k + 2 ] - at[ 2 ] ) < reach ) P[ k ] = 0; }
	return known( { P, I }, base );

}

/** What all that comes after asks of a left half: its normals, its neighbours, its middle, its lines, what lies in its mouth, its holes. */
export function known( { P, I }, base = {} ) {

	const n = P.length / 3, N = normalsOf( P, I ), { start, round } = roundEach( I, n ), tree = treeOf( P, I );
	const middle = Uint8Array.from( { length: n }, ( _, i ) => Number( P[ i * 3 ] === 0 ) );
	for ( let i = 0; i < n; i ++ ) if ( middle[ i ] ) { const l = Math.hypot( N[ i * 3 + 1 ], N[ i * 3 + 2 ] ) || 1; N[ i * 3 ] = 0; N[ i * 3 + 1 ] /= l; N[ i * 3 + 2 ] /= l; }
	const skin = { P, I, n, N, middle, start, round, tree };
	skin.ridges = Object.fromEntries( Object.entries( base.ridges ?? {} ).map( ( [ name, points ] ) => [ name, ridge( skin, points ) ] ) );
	// what lies inside: everything that hangs together with the place in the mouth without crossing the lips
	skin.inside = new Uint8Array( n );
	if ( base.inside ) {

		const shut = new Set( base.inside.within.flatMap( ( r ) => skin.ridges[ r ] ) ), { t } = tree.nearest( ...base.inside.at ), open = [ I[ t * 3 ] ];
		skin.inside[ open[ 0 ] ] = 1;
		while ( open.length ) { const i = open.pop(); for ( let k = start[ i ]; k < start[ i + 1 ]; k ++ ) { const j = round[ k ]; if ( ! skin.inside[ j ] && ! shut.has( j ) ) { skin.inside[ j ] = 1; open.push( j ); } } }
		// ( of a head alone, with teeth and a tongue in its mouth, that may be half of all there is )
		const many = skin.inside.reduce( ( s, v ) => s + v, 0 );
		if ( many > ( base.only ? 0.6 : 0.25 ) * n ) throw new Error( 'the mouth of the base is not closed off by its lips' );

	}
	// the rims of its holes ( the eyes ), each a ring of points; the middle's own edge is none
	const on = new Set(), after = new Map();
	for ( let i = 0; i < I.length; i += 3 ) for ( let k = 0; k < 3; k ++ ) on.add( I[ i + k ] * n + I[ i + ( k + 1 ) % 3 ] );
	for ( const key of on ) { const a = Math.floor( key / n ), b = key % n; if ( ! on.has( b * n + a ) && ! ( middle[ a ] && middle[ b ] ) ) after.set( b, a ); }
	skin.rims = [];
	while ( after.size ) { const ring = [], [ first ] = after.keys(); for ( let i = first; after.has( i ); ) { const j = after.get( i ); ring.push( i ); after.delete( i ); i = j; } skin.rims.push( ring ); }
	return skin;

}
