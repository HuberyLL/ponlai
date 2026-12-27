// An animal mixed from the library's: place by place so much of this one's form and so much of that one's, all on the one skin that they share ( shared.mjs, lay.mjs ).
//
// What is mixed is not where the points lie but how each triangle of the skin is turned and stretched against the shared skin's own ( Sumner and Popović, Deformation transfer
// for triangle meshes, 2004 ): the turns as quaternions, the stretches by their logarithms, so that a share may be more than one against one below nought, which exaggerates.
// The skin is then put together again from its triangles. Then it is set on its feet ( feet.mjs ), its body tilted until fore and hind feet stand on one ground. Its joints lie in its flesh
// as they lie in that of the animals it has it from.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { add, cross, dot, size, sub, times, unit } from '../../../packages/render/creature/Vec.ts';
import { alike, apart, bent } from './alike.mjs';
import { lineOf } from './cuts.mjs';
import { cutWhere, footing, hoovesOf, mixOf, sewn } from './feet.mjs';
import { hornOn } from './horn.mjs';
import { fourLegged } from './joints.mjs';
import { mouthOn } from './mouth.mjs';
import { treeOf } from './near.mjs';
import { HIGH, LEATHER, SHARED, TAIL, eyeOf, sharedSkin } from './shared.mjs';
import { meet } from './shut.mjs';
import { edgesOf, solve } from './springs.mjs';

const at = ( P, i ) => [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ], mirror = ( v ) => [ - v[ 0 ], v[ 1 ], v[ 2 ] ], smooth = ( t ) => { const x = Math.max( 0, Math.min( 1, t ) ); return x * x * ( 3 - 2 * x ); };

/** A shape of the library: the shared skin's places on that animal, its joints and its lids. */
export function shapeOf( folder, name ) {

	const b = readFileSync( join( folder, 'shapes', `${ name }.shape` ) ), long = b.readUInt32LE( 0 ), head = JSON.parse( b.toString( 'utf8', 4, 4 + long ) );
	return { ...head, key: createHash( 'sha1' ).update( b ).digest( 'hex' ), P: Float64Array.from( new Float32Array( b.buffer.slice( b.byteOffset + 4 + long, b.byteOffset + 4 + long + head.points * 12 ) ) ) };

}

/** The body's regions by the bones that their skin follows, each with the wider one that speaks for it where a recipe does not name it. */
const REGIONS = {
	front: { of: /^(chest|scapula)/, in: 'trunk' }, belly: { of: /^(back|loin|spine)/, in: 'trunk' }, rump: { of: /^pelvis/, in: 'trunk' }, trunk: { in: 'body' }, neck: { of: /^neck/, in: 'body' }, tail: { of: /^tail/, in: 'body' },
	fore: { of: /^(humerus|radius|hand|fingers)/, in: 'legs' }, hind: { of: /^(femur|tibia|foot|toes)/, in: 'legs' }, legs: { in: 'body' }, ear: { of: /^ear/, in: 'head' }, head: { of: /^(head|jaw|eye)/, in: 'body' },
};
/** Those of the face, by a place on the shared skin's own head that each lies round, and how far it reaches. */
const FACE = { nose: { at: [ 0, 443, 484 ], reach: 15 }, muzzle: { at: [ 0, 432, 462 ], reach: 24 }, chin: { at: [ 0, 412, 452 ], reach: 18 }, eye: { at: [ 36, 475, 450 ], reach: 19 }, brow: { at: [ 26, 502, 442 ], reach: 24 }, cheek: { at: [ 48, 448, 404 ], reach: 34 }, skull: { at: [ 0, 524, 380 ], reach: 48 } };

// --- how a triangle is turned and stretched
const inverse = ( [ a, b, c, d, e, f, g, h, i ] ) => { const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, D = 1 / ( ( a * A + b * B + c * C ) || 1e-30 ); return [ A * D, ( c * h - b * i ) * D, ( b * f - c * e ) * D, B * D, ( a * i - c * g ) * D, ( c * d - a * f ) * D, C * D, ( b * g - a * h ) * D, ( a * e - b * d ) * D ]; };
const by = ( A, B ) => { const out = new Array( 9 ); for ( let r = 0; r < 3; r ++ ) for ( let c = 0; c < 3; c ++ ) out[ r * 3 + c ] = A[ r * 3 ] * B[ c ] + A[ r * 3 + 1 ] * B[ 3 + c ] + A[ r * 3 + 2 ] * B[ 6 + c ]; return out; }, over = ( M ) => [ M[ 0 ], M[ 3 ], M[ 6 ], M[ 1 ], M[ 4 ], M[ 7 ], M[ 2 ], M[ 5 ], M[ 8 ] ];
/** The two edges of a triangle and its upright, which grows as its sides do. */
const frame = ( P, a, b, c ) => { const o = at( P, a ), e = sub( at( P, b ), o ), f = sub( at( P, c ), o ), g = cross( e, f ), s = 1 / Math.sqrt( size( g ) || 1e-18 ); return [ e[ 0 ], f[ 0 ], g[ 0 ] * s, e[ 1 ], f[ 1 ], g[ 1 ] * s, e[ 2 ], f[ 2 ], g[ 2 ] * s ]; };
const turnIn = ( J ) => { let R = J; for ( let k = 0; k < 16; k ++ ) { const X = over( inverse( R ) ); let d = 0; R = R.map( ( v, i ) => { const w = ( v + X[ i ] ) / 2; d += Math.abs( w - v ); return w; } ); if ( d < 1e-10 ) break; } return R; };
const quaternion = ( R ) => { const t = R[ 0 ] + R[ 4 ] + R[ 8 ]; let q; if ( t > 0 ) { const s = Math.sqrt( t + 1 ) * 2; q = [ ( R[ 7 ] - R[ 5 ] ) / s, ( R[ 2 ] - R[ 6 ] ) / s, ( R[ 3 ] - R[ 1 ] ) / s, s / 4 ]; } else { const k = R[ 0 ] > R[ 4 ] && R[ 0 ] > R[ 8 ] ? 0 : R[ 4 ] > R[ 8 ] ? 1 : 2, l = ( k + 1 ) % 3, m = ( k + 2 ) % 3, e = ( r, c ) => R[ r * 3 + c ], s = Math.sqrt( Math.max( 1e-12, 1 + e( k, k ) - e( l, l ) - e( m, m ) ) ) * 2; q = [ 0, 0, 0, ( e( m, l ) - e( l, m ) ) / s ]; q[ k ] = s / 4; q[ l ] = ( e( k, l ) + e( l, k ) ) / s; q[ m ] = ( e( k, m ) + e( m, k ) ) / s; } return q[ 3 ] < 0 ? q.map( ( v ) => - v ) : q; };
const turnOf = ( [ x, y, z, w ] ) => [ 1 - 2 * ( y * y + z * z ), 2 * ( x * y - z * w ), 2 * ( x * z + y * w ), 2 * ( x * y + z * w ), 1 - 2 * ( x * x + z * z ), 2 * ( y * z - x * w ), 2 * ( x * z - y * w ), 2 * ( y * z + x * w ), 1 - 2 * ( x * x + y * y ) ];
/** A function of a symmetric matrix by its own directions ( Jacobi's turns ). */
const along = ( S, f ) => {

	const A = [ [ S[ 0 ], S[ 1 ], S[ 2 ] ], [ S[ 1 ], S[ 4 ], S[ 5 ] ], [ S[ 2 ], S[ 5 ], S[ 8 ] ] ], V = [ [ 1, 0, 0 ], [ 0, 1, 0 ], [ 0, 0, 1 ] ];
	for ( let sweep = 0; sweep < 8 && Math.abs( A[ 0 ][ 1 ] ) + Math.abs( A[ 0 ][ 2 ] ) + Math.abs( A[ 1 ][ 2 ] ) > 1e-13; sweep ++ ) for ( const [ p, q ] of [ [ 0, 1 ], [ 0, 2 ], [ 1, 2 ] ] ) {

		if ( ! A[ p ][ q ] ) continue;
		const h = ( A[ q ][ q ] - A[ p ][ p ] ) / ( 2 * A[ p ][ q ] ), t = Math.sign( h || 1 ) / ( Math.abs( h ) + Math.sqrt( h * h + 1 ) ), c = 1 / Math.sqrt( t * t + 1 ), s = t * c;
		for ( let k = 0; k < 3; k ++ ) { const a = A[ k ][ p ], b = A[ k ][ q ]; A[ k ][ p ] = c * a - s * b; A[ k ][ q ] = s * a + c * b; }
		for ( let k = 0; k < 3; k ++ ) { const a = A[ p ][ k ], b = A[ q ][ k ]; A[ p ][ k ] = c * a - s * b; A[ q ][ k ] = s * a + c * b; const u = V[ k ][ p ], v = V[ k ][ q ]; V[ k ][ p ] = c * u - s * v; V[ k ][ q ] = s * u + c * v; }

	}
	const l = [ 0, 1, 2 ].map( ( k ) => f( A[ k ][ k ] ) ), out = new Array( 9 );
	for ( let r = 0; r < 3; r ++ ) for ( let c = 0; c < 3; c ++ ) out[ r * 3 + c ] = V[ r ][ 0 ] * V[ c ][ 0 ] * l[ 0 ] + V[ r ][ 1 ] * V[ c ][ 1 ] * l[ 1 ] + V[ r ][ 2 ] * V[ c ][ 2 ] * l[ 2 ];
	return out;

};
/** A mix makes no little stretch of skin more than so many times longer or shorter than it is on the shared one, but where the animals that it is of have it so themselves. */
const MOST = Math.log( 5 );

/** Which bones meet in a joint: their skin tells where it lies. */
const MEET = {
	croup: [ 'pelvis', 'loin' ], loin: [ 'loin', 'back' ], back: [ 'back', 'chest' ], nape0: [ 'chest', 'neck1' ], nape1: [ 'neck1', 'neck2', 'neck3' ], nape2: [ 'neck2', 'neck3', 'neck4' ], nape3: [ 'neck4', 'head' ], nose: [ 'head' ], jaw: [ 'head', 'jaw' ], chin: [ 'jaw' ], ear: [ 'head', 'ear' ], earTip: [ 'ear' ],
	blade: [ 'chest', 'scapula', 'back' ], shoulder: [ 'scapula', 'humerus' ], elbow: [ 'humerus', 'radius' ], wrist: [ 'radius', 'hand' ], knuckle: [ 'hand', 'fingers' ], finger: [ 'fingers' ], hip: [ 'pelvis', 'femur' ], knee: [ 'femur', 'tibia' ], hock: [ 'tibia', 'foot' ], ball: [ 'foot', 'toes' ], toe: [ 'toes' ],
	withers: [ 'chest', 'neck1', 'back' ], breast: [ 'chest', 'neck1' ], poll: [ 'neck4', 'head' ], throat: [ 'neck4', 'head', 'jaw' ],
};
/** An animal's joints and the places that its neck is told by, one by one, the lines of its neck and its tail in as many places on each. */
function placesOf( { joints: { nape, tail, eye, look, ...one }, neck } ) {

	const n = lineOf( nape ), t = lineOf( tail );
	return { ...one, ...neck, ...Object.fromEntries( [ 0, 1, 2, 3 ].map( ( k ) => [ `nape${ k }`, n.at( n.of( k / 3 ) ) ] ) ), ...Object.fromEntries( Array.from( { length: TAIL + 1 }, ( _, k ) => [ `tail${ k }`, t.at( t.of( k / TAIL ) ) ] ) ) };

}

/**
 * `mix`: for each region of the body its shares of the library's animals, e.g. { body: { lioness: 1 }, head: { lioness: 0.6, dog: 0.4 } }; a region that is not named is as the wider one that it lies in.
 * `grow`: how much larger a region is made. `neck`: how steeply that rises as it stands at rest, and `nose`: how steeply its face points down, degrees, where that is not as with the animals it is of. `feet`: whose feet it stands on, or { fore, hind }, and `paws`: how much larger they are than the leg asks for. `teeth`: whether it has any ( a cat's; without a word only what does not stand on hooves alone ).
 *
 * Out comes the left half: its `base`, which is the skin before it was moved, for all that is told by a place on it ( with hooves sewn on, where it has them ), the points' `places` now, `each` bone's shares
 * of them by name, and what else a table tells of an animal ( joints.mjs, standing ).
 */
export async function mixedOf( folder, { mix, grow = {}, neck, nose, feet, paws = 1, teeth } ) {

	const S = sharedSkin( folder ), { I, n } = S, m = I.length / 3, used = [ ...new Set( [ ...Object.values( mix ).flatMap( ( r ) => Object.keys( r ) ), ...feet ? Object.values( typeof feet === 'string' ? { feet } : feet ) : [] ] ) ], shapes = Object.fromEntries( await Promise.all( used.map( async ( k ) => [ k, { ...shapeOf( folder, k ), table: ( await import( `./bases/${ k }.mjs` ) ).default } ] ) ) );
	const share = ( like ) => { const s = new Float64Array( n ); S.names.forEach( ( b, k ) => { if ( like.test( b ) ) for ( let i = 0; i < n; i ++ ) s[ i ] += S.each[ k ][ i ]; } ); return s; };

	// --- the regions, and what each point has of every animal
	const told = ( r, table ) => { for ( let q = r; q; q = REGIONS[ q ]?.in ?? ( FACE[ q ] ? 'head' : null ) ) if ( table[ q ] !== undefined ) return [ table[ q ], q ]; throw new Error( `the recipe says nothing of ${ r }: name it, or 'body'` ); }, unknown = [ ...Object.keys( mix ), ...Object.keys( grow ) ].find( ( r ) => r !== 'body' && ! REGIONS[ r ] && ! FACE[ r ] );
	if ( unknown ) throw new Error( `there is no region '${ unknown }': ${ [ 'body', ...Object.keys( REGIONS ), ...Object.keys( FACE ) ].join( ', ' ) }` );
	const regions = Object.entries( REGIONS ).filter( ( [ r, { of } ] ) => of && r !== 'head' ).map( ( [ r, { of } ] ) => [ r, share( of ) ] ), head = share( REGIONS.head.of ), face = Object.entries( FACE ).map( ( [ r, { at: o, reach } ] ) => [ r, Float64Array.from( { length: n }, ( _, i ) => head[ i ] * Math.exp( - ( ( S.P[ i * 3 ] - o[ 0 ] ) ** 2 + ( S.P[ i * 3 + 1 ] - o[ 1 ] ) ** 2 + ( S.P[ i * 3 + 2 ] - o[ 2 ] ) ** 2 ) / reach ** 2 ) ) ] );
	// ( what of the head lies in no part of the face is the head's )
	const plain = head.map( ( h ) => 0.05 * h ); { const all = Float64Array.from( { length: n }, ( _, i ) => face.reduce( ( s, [ , f ] ) => s + f[ i ], plain[ i ] ) ); for ( const f of [ plain, ...face.map( ( q ) => q[ 1 ] ) ] ) for ( let i = 0; i < n; i ++ ) f[ i ] *= all[ i ] ? head[ i ] / all[ i ] : 0; }
	const much = Object.fromEntries( used.map( ( k ) => [ k, new Float64Array( n ) ] ) ), large = new Float64Array( n );
	for ( const [ r, s ] of [ ...regions, [ 'head', plain ], ...face ] ) {

		const [ of, where ] = told( r, mix ), all = Object.values( of ).reduce( ( a, v ) => a + v, 0 ), wide = ( grow[ r ] ?? 1 ) * ( r !== 'head' && ( FACE[ r ] || r === 'ear' ) ? grow.head ?? 1 : 1 );
		for ( const [ k, v ] of Object.entries( of ) ) { if ( shapes[ k ].table.only && ! ( where === 'head' || FACE[ where ] ) ) throw new Error( `of ${ k } the library has the head alone; the recipe asks for its ${ where }` ); if ( r === 'tail' && shapes[ k ].table.tail === false ) throw new Error( `the tail of ${ k } was not laid; the recipe has to name another's under 'tail'` ); for ( let i = 0; i < n; i ++ ) much[ k ][ i ] += s[ i ] * v / all; }
		for ( let i = 0; i < n; i ++ ) large[ i ] += s[ i ] * Math.log( wide );

	}

	// --- how far its neck, its head and its legs are turned from how those animals bore them, at every point
	const pitch = ( [ , y, z ], [ , v, w ] ) => Math.atan2( v - y, w - z ), borne = ( r, from, to ) => { const of = Object.entries( told( r, mix )[ 0 ] ), all = of.reduce( ( s, [ , v ] ) => s + v, 0 ); return of.reduce( ( s, [ k, v ] ) => s + v / all * pitch( from( shapes[ k ].joints ), to( shapes[ k ].joints ) ), 0 ); };
	const rise = neck === undefined ? 0 : neck * Math.PI / 180 - borne( 'neck', ( j ) => j.nape[ 0 ], ( j ) => j.nape.at( - 1 ) ), dip = nose === undefined ? 0 : - nose * Math.PI / 180 - borne( 'head', ( j ) => j.nape.at( - 1 ), ( j ) => j.nose ), bears = { neck1: 0.3 * rise, neck2: 0.6 * rise, neck3: 0.9 * rise, neck4: rise + 0.15 * ( dip - rise ), head: dip, jaw: dip, ear: dip }, raised = new Float64Array( n );
	// ( a leg that steps far out on the animals it is of is set under the body again, its paw as flat as it was: how far the wrist lies ahead of the shoulder and the hock of the hip, degrees, on those that stand )
	for ( const [ leg, top, end, upper, lower, least, most ] of [ [ 'fore', 'shoulder', 'wrist', 'humerus', 'radius', - 20, - 7 ], [ 'hind', 'hip', 'hock', 'femur', 'tibia', - 29, 3 ] ] ) { const of = Object.entries( told( leg, mix )[ 0 ] ), ahead = of.reduce( ( s, [ k, v ] ) => { const { joints: { [ top ]: a, [ end ]: b } } = shapes[ k ]; return s + v * Math.atan2( b[ 2 ] - a[ 2 ], a[ 1 ] - b[ 1 ] ); }, 0 ) / of.reduce( ( s, [ , v ] ) => s + v, 0 ) * 180 / Math.PI; bears[ upper ] = bears[ lower ] = ( Math.max( least, Math.min( most, ahead ) ) - ahead ) * Math.PI / 180; }
	if ( Object.values( bears ).some( Boolean ) ) S.names.forEach( ( b, k ) => { const by = bears[ b.replace( /\.[LR]$/, '' ) ]; if ( by ) for ( let i = 0; i < n; i ++ ) raised[ i ] += by * S.each[ k ][ i ]; } );

	// --- the triangles, mixed, and the skin put together from them
	const { a, b, w } = edgesOf( S.P, I ), E = a.length, find = new Map(), goal = new Float64Array( E * 3 ), many = new Uint8Array( E ), Q = new Float64Array( m * 4 ), L = new Float64Array( m * 9 ), most = new Float64Array( m ).fill( MOST );
	for ( let e = 0; e < E; e ++ ) find.set( a[ e ] * n + b[ e ], e );
	const back = Array.from( { length: m }, ( _, t ) => inverse( frame( S.P, I[ t * 3 ], I[ t * 3 + 1 ], I[ t * 3 + 2 ] ) ) ), round = roundOf( I, n );
	for ( const k of used ) {

		if ( ! much[ k ].some( ( v ) => v ) ) continue;
		const { P } = shapes[ k ], q = new Float64Array( m * 4 ), S = Array( m );
		for ( let t = 0; t < m; t ++ ) { const J = by( frame( P, I[ t * 3 ], I[ t * 3 + 1 ], I[ t * 3 + 2 ] ), back[ t ] ), R = turnIn( J ); q.set( quaternion( R ), t * 4 ); S[ t ] = by( over( R ), J ); }
		// ( a triangle that was turned over as the skin was laid goes as those round it do )
		const sure = Uint8Array.from( { length: m }, ( _, t ) => { const near = round( t ), s = [ 0, 0, 0, 0 ]; for ( const u of near ) { const d = q[ u * 4 ] * q[ t * 4 ] + q[ u * 4 + 1 ] * q[ t * 4 + 1 ] + q[ u * 4 + 2 ] * q[ t * 4 + 2 ] + q[ u * 4 + 3 ] * q[ t * 4 + 3 ]; s[ 0 ] += Math.abs( d ); } return Number( s[ 0 ] / near.length > 0.8 ); } );
		for ( let t = 0; t < m; t ++ ) {

			const o = ( much[ k ][ I[ t * 3 ] ] + much[ k ][ I[ t * 3 + 1 ] ] + much[ k ][ I[ t * 3 + 2 ] ] ) / 3;
			if ( ! o ) continue;
			let some = [ t ];
			if ( ! sure[ t ] ) { some = round( t ).filter( ( u ) => sure[ u ] ); if ( ! some.length ) some = [ t ]; }
			const s = along( [ 0, 1, 2, 3, 4, 5, 6, 7, 8 ].map( ( c ) => some.reduce( ( v, u ) => v + S[ u ][ c ], 0 ) / some.length ), ( v ) => { const l = Math.max( - 4, Math.min( 4, Math.log( Math.max( 1e-6, v ) ) ) ); most[ t ] = Math.max( most[ t ], Math.abs( l ) ); return l; } );
			for ( const u of some ) for ( let c = 0; c < 4; c ++ ) Q[ t * 4 + c ] += o * q[ u * 4 + c ] / some.length;
			for ( let c = 0; c < 9; c ++ ) L[ t * 9 + c ] += o * s[ c ];

		}

	}
	for ( let t = 0; t < m; t ++ ) {

		const c = [ I[ t * 3 ], I[ t * 3 + 1 ], I[ t * 3 + 2 ] ], q = [ 0, 1, 2, 3 ].map( ( k ) => Q[ t * 4 + k ] ), l = Math.hypot( ...q ) || 1, g = ( large[ c[ 0 ] ] + large[ c[ 1 ] ] + large[ c[ 2 ] ] ) / 3, up = ( raised[ c[ 0 ] ] + raised[ c[ 1 ] ] + raised[ c[ 2 ] ] ) / 3, J = by( by( [ 1, 0, 0, 0, Math.cos( up ), Math.sin( up ), 0, - Math.sin( up ), Math.cos( up ) ], turnOf( q.map( ( v ) => v / l ) ) ), along( L.subarray( t * 9, t * 9 + 9 ), ( v ) => Math.exp( Math.max( - most[ t ], Math.min( most[ t ], v ) ) + g ) ) );
		for ( let k = 0; k < 3; k ++ ) { const i = Math.min( c[ k ], c[ ( k + 1 ) % 3 ] ), j = Math.max( c[ k ], c[ ( k + 1 ) % 3 ] ), e = find.get( i * n + j ), v = sub( at( S.P, j ), at( S.P, i ) ); for ( let r = 0; r < 3; r ++ ) goal[ e * 3 + r ] += J[ r * 3 ] * v[ 0 ] + J[ r * 3 + 1 ] * v[ 1 ] + J[ r * 3 + 2 ] * v[ 2 ]; many[ e ] ++; }

	}
	let P = new Float64Array( n * 3 );
	for ( let c = 0; c < 3; c ++ ) {

		const D = new Float64Array( n ).fill( 1e-9 ), r = new Float64Array( n ), x = Float64Array.from( { length: n }, ( _, i ) => used.reduce( ( s, k ) => s + much[ k ][ i ] * shapes[ k ].P[ i * 3 + c ], 0 ) );
		D[ 0 ] += 1e-3; r[ 0 ] = D[ 0 ] * x[ 0 ];
		if ( c === 0 ) for ( let i = 0; i < n; i ++ ) if ( S.middle[ i ] ) { D[ i ] = 1e6; r[ i ] = 0; }
		for ( let e = 0; e < E; e ++ ) { const v = w[ e ] * goal[ e * 3 + c ] / many[ e ]; r[ a[ e ] ] -= v; r[ b[ e ] ] += v; }
		solve( D, a, b, w, r, x, 1e-6 );
		for ( let i = 0; i < n; i ++ ) P[ i * 3 + c ] = c === 0 && S.middle[ i ] ? 0 : x[ i ];

	}
	// ( its two jaws hang together by the corners of the mouth alone: its lips are laid to each other again )
	P = meet( { P, I, n, middle: S.middle }, S.P, { upper: S.ridges.upperLip, lower: S.ridges.lowerLip, share: S.each[ S.names.indexOf( 'jaw' ) ], high: HIGH, was: HIGH } ).places;

	// --- its feet, and the ground under them
	const whose = ( leg ) => { const f = typeof feet === 'string' ? feet : feet?.[ leg ]; if ( f ) return f; const of = told( leg, mix )[ 0 ]; return Object.keys( of ).reduce( ( x, y ) => of[ y ] > of[ x ] ? y : x ); }, stands = Object.fromEntries( Object.entries( S.down ).map( ( [ leg, down ] ) => {

		const name = whose( leg ), shape = shapes[ name ], ids = Array.from( { length: n }, ( _, i ) => i ), round = ids.filter( ( i ) => down[ i ] > - 0.35 && down[ i ] < 0.1 );
		if ( shape.table.paws === false ) throw new Error( `the ${ leg } feet of ${ name } were not laid; the recipe has to name others under 'feet'` );
		return [ leg, { name, shape, down, round, below: ids.filter( ( i ) => down[ i ] > 0 ), hoof: shape.table.hooves ? hoovesOf( folder, shape.table, S, shape )[ leg ] : null } ];

	} ) );
	const set = ( { shape, down, round, below, hoof } ) => {

		const on = ( P ) => round.map( ( i ) => at( P, i ) ), go = footing( on( shape.P ), on( P ), paws ), foot = { go, low: Infinity };
		if ( ! hoof ) { foot.P = below.map( ( i ) => { const f = smooth( down[ i ] / 0.35 ), p = add( times( at( P, i ), 1 - f ), go( at( shape.P, i ) ), f ); foot.low = Math.min( foot.low, p[ 1 ] ); return p; } ); return foot; }
		// ( where the leg ends the hoof is as the leg is, and a hand's breadth below as it was sculpted )
		const near = Uint32Array.from( Array.from( { length: m }, ( _, t ) => t ).filter( ( t ) => [ 0, 1, 2 ].every( ( k ) => down[ I[ t * 3 + k ] ] > - 0.2 && down[ I[ t * 3 + k ] ] < 0.13 ) ).flatMap( ( t ) => [ I[ t * 3 ], I[ t * 3 + 1 ], I[ t * 3 + 2 ] ] ) ), tree = treeOf( shape.P, near );
		foot.near = Array.from( { length: hoof.deep.length }, ( _, i ) => { const f = 1 - smooth( hoof.deep[ i ] / ( 0.2 * HIGH ) ); return f > 0 ? { f, h: tree.nearest( ...at( hoof.P, i ) ) } : null; } );
		foot.as = ( i, list ) => { const { f, h } = foot.near[ i ]; return [ f, h.of.reduce( ( s, o, k ) => s + o * list[ near[ h.t * 3 + k ] ], 0 ) ]; };
		foot.P = Array.from( { length: hoof.deep.length }, ( _, i ) => { const q = go( at( hoof.P, i ) ); if ( ! foot.near[ i ] ) return q; const { f, h } = foot.near[ i ], spot = ( P ) => h.of.reduce( ( s, o, k ) => add( s, at( P, near[ h.t * 3 + k ] ), o ), [ 0, 0, 0 ] ); return add( q, sub( spot( P ), go( spot( shape.P ) ) ), f ); } );
		foot.low = Math.min( ...foot.P.map( ( p ) => p[ 1 ] ) );
		return foot;

	};
	// --- its joints, each as it lies in the flesh of the animals that this flesh is from
	const at0 = placesOf( { joints: SHARED.joints, neck: SHARED.neck } ), theirs = Object.fromEntries( used.map( ( k ) => [ k, placesOf( shapes[ k ] ) ] ) ), tail = [ 'pelvis', ...S.bones.filter( ( q ) => q.name.startsWith( 'tail' ) ).map( ( q ) => q.name ) ], tree = S.tree;
	const lies = ( j ) => {

		const o = at0[ j ], bones = j.startsWith( 'tail' ) ? tail : MEET[ j ], on = S.names.flatMap( ( b, k ) => bones.includes( b.replace( /\.[LR]$/, '' ) ) ? [ S.each[ k ] ] : [] ), wide = 1.2 * tree.nearest( ...o ).far + 0.03 * HIGH, middle = o[ 0 ] === 0, band = [], hang = [];
		for ( let i = 0; i < n; i ++ ) { if ( S.inside[ i ] ) continue; const f = on.reduce( ( s, e ) => s + e[ i ], 0 ) * Math.exp( - ( ( size( sub( at( S.P, i ), o ) ) / wide ) ** 2 ) ); if ( f > 1e-3 ) { band.push( i ); hang.push( f ); } }
		const of = Object.fromEntries( used.map( ( k ) => [ k, Math.max( 0, band.reduce( ( s, i, q ) => s + hang[ q ] * much[ k ][ i ], 0 ) ) ] ) ), all = Object.values( of ).reduce( ( s, v ) => s + v, 0 ), both = ( P ) => { const v = band.map( ( i ) => at( P, i ) ); return middle ? [ ...v, ...v.map( mirror ) ] : v; };
		const p = used.reduce( ( s, k ) => of[ k ] / all > 1e-3 ? add( s, alike( both( shapes[ k ].P ), both( P ), middle ? [ ...hang, ...hang ] : hang )( theirs[ k ][ j ] ), of[ k ] / all ) : s, [ 0, 0, 0 ] );
		return middle ? [ 0, p[ 1 ], p[ 2 ] ] : p;

	};

	let set2;
	for ( let k = 0; k < 4; k ++ ) {

		set2 = Object.fromEntries( Object.entries( stands ).map( ( [ leg, s ] ) => [ leg, set( s ) ] ) );
		const z = Object.fromEntries( Object.entries( set2 ).map( ( [ leg, f ] ) => [ leg, f.P.reduce( ( s, p ) => s + p[ 2 ], 0 ) / f.P.length ] ) ), tilt = Math.atan2( set2.fore.low - set2.hind.low, z.fore - z.hind ), c = Math.cos( tilt ), s = Math.sin( tilt ), low = set2.fore.low;
		for ( let i = 0; i < n; i ++ ) { const y = P[ i * 3 + 1 ] - low, d = P[ i * 3 + 2 ] - z.fore; P[ i * 3 + 1 ] = y * c - d * s; P[ i * 3 + 2 ] = z.fore + d * c + y * s; }

	}
	// ( and all of them are kept at one size )
	{ const k = HIGH / lies( 'blade' )[ 1 ]; for ( let i = 0; i < P.length; i ++ ) P[ i ] *= k; }
	set2 = Object.fromEntries( Object.entries( stands ).map( ( [ leg, s ] ) => [ leg, set( s ) ] ) );
	for ( const [ leg, { below, hoof } ] of Object.entries( stands ) ) if ( ! hoof ) below.forEach( ( i, k ) => P.set( set2[ leg ].P[ k ], i * 3 ) );

	const found = Object.fromEntries( Object.keys( at0 ).map( ( j ) => [ j, lies( j ) ] ) );
	for ( const [ leg, { hoof } ] of Object.entries( stands ) ) if ( hoof ) for ( const [ j, v ] of Object.entries( hoof.joints ) ) found[ j ] = set2[ leg ].go( v );
	const on = ( v ) => { const h = tree.nearest( ...v ); return ( P ) => h.of.reduce( ( s, o, k ) => add( s, at( P, I[ h.t * 3 + k ] ), o ), [ 0, 0, 0 ] ); }, rim = SHARED.places.eye.map( ( v ) => on( v )( P ) ), eye = eyeOf( rim ), list = ( name, many ) => Array.from( { length: many }, ( _, k ) => found[ `${ name }${ k }` ] );
	const joints = { ...Object.fromEntries( Object.keys( SHARED.joints ).filter( ( j ) => found[ j ] ).map( ( j ) => [ j, found[ j ] ] ) ), nape: list( 'nape', 4 ), tail: list( 'tail', TAIL + 1 ), eye: eye.at, look: add( eye.at, eye.out, eye.ball ) };
	/** What carries a place on the shared skin, or a little above or below it, and what is told from there, to where it lies now: turned and made larger as the skin was within a `reach` of `v`. */
	const carry = ( v, reach = 6 ) => {

		const near = [], hang = [], both = ( P ) => near.flatMap( ( i ) => v[ 0 ] ? [ at( P, i ) ] : [ at( P, i ), mirror( at( P, i ) ) ] );
		for ( let i = 0; i < n; i ++ ) { const d = size( sub( at( S.P, i ), v ) ) / reach; if ( d < 2.4 && ! S.inside[ i ] ) { near.push( i ); hang.push( ...Array( v[ 0 ] ? 1 : 2 ).fill( Math.exp( - d * d ) ) ); } }
		if ( near.length < 3 ) throw new Error( `the place ${ v } lies too far from the shared skin` );
		const go = alike( both( S.P ), both( P ), hang );
		return Object.assign( ( q ) => { const p = go( q ); return v[ 0 ] || q[ 0 ] ? p : [ 0, p[ 1 ], p[ 2 ] ]; }, { size: go.size, turn: go.turn } );

	};

	// --- its mouth: what lies behind the lips is bent with the skin round it, each jaw's with that jaw's, and a tooth goes as a whole
	const jaw = S.each[ S.names.indexOf( 'jaw' ) ], lips = [ ...S.ridges.upperLip, ...S.ridges.lowerLip ].map( ( i ) => at( S.P, i ) ), rimAway = Float64Array.from( { length: n }, ( _, i ) => S.inside[ i ] ? lips.reduce( ( s, v ) => Math.min( s, size( sub( at( S.P, i ), v ) ) ), Infinity ) : 0 );
	// ( and none of it comes through a cheek or a chin, however much thinner they are here than on the shared skin: from below, from the side and from the front the outside of the shut mouth is met first )
	const shut = Uint32Array.from( [ ...I, ...between( S.P, S.ridges.upperLip, S.ridges.lowerLip ) ] ), outside = treeOf( P, shut, Array.from( { length: shut.length / 3 }, ( _, t ) => t ).filter( ( t ) => t >= m || ! [ 0, 1, 2 ].some( ( k ) => S.inside[ I[ t * 3 + k ] ] ) ) ), WAYS = [ [ 1, - 1, 110 ], [ 1, 1, 300 ], [ 0, 1, 260 ], [ 2, 1, 300 ] ];
	/** How much a place lies behind what is met first on the way to it from so far off, by its axis and from which end: from below ( not so far that its feet are met ), from above, from the left, from the front. What would lie further out than 25 is no part of the mouth there. */
	const behind = ( p, [ c, s, far ] ) => { const d = [ 0, 0, 0 ], o = [ Math.max( 0.2, p[ 0 ] ), p[ 1 ], p[ 2 ] ]; d[ c ] = - s; o[ c ] += s * far; const h = outside.met( o, d, 0, far + 25 ); return h ? far - h.far : null; };
	const tucked = ( p, least ) => { const q = p.slice(); for ( let turn = 0; turn < 5; turn ++ ) for ( const w of WAYS ) { const deep = behind( q, w ); if ( deep !== null && deep < least ) q[ w[ 0 ] ] += w[ 1 ] * ( deep - least ); }
		// ( and by the skin next to it, for what lies outside where none of those ways leads )
		for ( let turn = 0; turn < 3; turn ++ ) { const h = outside.nearest( ...q ), [ a, b, c ] = [ 0, 1, 2 ].map( ( k ) => at( P, shut[ h.t * 3 + k ] ) ); if ( h.t >= m ) break; const n = unit( cross( sub( b, a ), sub( c, a ) ) ), on = [ 0, 1, 2 ].map( ( k ) => a[ k ] * h.of[ 0 ] + b[ k ] * h.of[ 1 ] + c[ k ] * h.of[ 2 ] ), out = dot( sub( q, on ), n ); if ( out < - 0.8 * least ) break; on.forEach( ( v, k ) => { q[ k ] = v - least * n[ k ]; } ); }
		return q; };
	// ( where a lip is thin under a nostril, being laid further in brings it out there, and in a short head it stands up into the eyeball: whatever is still outside, or so close under the skin that what lies between two such points would cross a nostril, or in the eye, goes towards the middle of the mouth, as far as it has to )
	const seam = [ ...S.ridges.upperLip, ...S.ridges.lowerLip ].map( ( i ) => at( P, i ) ), front = Math.max( ...seam.map( ( v ) => v[ 2 ] ) ) - 6;
	const out = ( q ) => { const deep = 1.15 * eye.ball - size( sub( [ Math.abs( q[ 0 ] ), q[ 1 ], q[ 2 ] ], eye.at ) ), h = outside.nearest( ...q ); if ( deep > 0 ) return deep; if ( h.t >= m || h.far > 8 ) return - Infinity; const [ a, b, c ] = [ 0, 1, 2 ].map( ( k ) => at( P, shut[ h.t * 3 + k ] ) ); return dot( sub( q, a.map( ( v, k ) => v * h.of[ 0 ] + b[ k ] * h.of[ 1 ] + c[ k ] * h.of[ 2 ] ) ), unit( cross( sub( b, a ), sub( c, a ) ) ) ); };
	const middleOf = ( q ) => { const z = Math.min( q[ 2 ], front ), near = seam.toSorted( ( a, b ) => Math.abs( a[ 2 ] - z ) - Math.abs( b[ 2 ] - z ) ).slice( 0, 4 ); return [ Math.min( q[ 0 ], 0.5 ), near.reduce( ( v, p ) => v + p[ 1 ] / 4, 0 ), z ]; };
	const kept = ( q, least ) => { if ( q[ 0 ] < 0.5 || out( q ) <= - least ) return q; const to = middleOf( q ); let best = q, far = out( q ); for ( let k = 1; k <= 16; k ++ ) { const p = add( times( q, 1 - k / 16 ), to, k / 16 ), o = out( p ); if ( o <= - least ) return p; if ( o < far ) { best = p; far = o; } } return best; };
	/** Neither may what lies between two of them come out, as where one went to the left of a nostril and the next to its right: both ends of such an edge go on towards the middle. Only for those that may (`own`). */
	const drawnIn = ( Q, tri, own ) => {

		const all = edgesOf( Q, tri ); let some = Array.from( { length: all.a.length }, ( _, e ) => e ).filter( ( e ) => own( all.a[ e ] ) && own( all.b[ e ] ) );
		for ( let turn = 0; turn < 12 && some.length; turn ++ ) {

			const go = new Set( some.flatMap( ( e ) => { const p = at( Q, all.a[ e ] ), q = at( Q, all.b[ e ] ); return size( sub( p, q ) ) > 1.5 && [ 0.25, 0.5, 0.75 ].some( ( k ) => out( add( times( p, 1 - k ), q, k ) ) > - 0.4 ) ? [ all.a[ e ], all.b[ e ] ] : []; } ) );
			for ( const i of go ) { const q = at( Q, i ); Q.set( add( times( q, 0.72 ), middleOf( q ), 0.28 ), i * 3 ); }
			some = some.filter( ( e ) => go.has( all.a[ e ] ) || go.has( all.b[ e ] ) );

		}

	};
	// ( a cheek is a finger thick )
	for ( let i = 0; i < n; i ++ ) if ( S.inside[ i ] ) { const deep = Math.min( 5, 0.35 * rimAway[ i ] ); if ( deep < 0.2 ) continue; const p = kept( tucked( at( P, i ), deep ), 0.7 * deep ); P.set( S.middle[ i ] ? [ 0, p[ 1 ], p[ 2 ] ] : p, i * 3 ); }
	{ const deep = rimAway.map( ( v ) => Math.min( 5, 0.35 * v ) ); drawnIn( P, I, ( i ) => S.inside[ i ] && deep[ i ] > 1 ); }
	const bones = fourLegged( joints, TAIL ), file = join( folder, SHARED.file ), some = Object.values( stands ).some( ( s ) => ! s.hoof );
	/** What its mouth holds and the claws that it stands on, on the bones of these `names`. */
	const mouth = ( names ) => {

		const m = mouthOn( file, SHARED, names ), low = names.indexOf( 'jaw' ), wide = names.length, gum = m.linings.find( ( l ) => l.part === 'gum' ), held = treeOf( gum.P, gum.I ), by = Array.from( { length: n }, ( _, i ) => i ).filter( ( i ) => held.nearest( ...at( S.P, i ), undefined, 18 ) );
		const bend = [ by.filter( ( i ) => jaw[ i ] < 0.5 ), by.filter( ( i ) => jaw[ i ] >= 0.5 ) ].map( ( ids ) => { const few = apart( S.P, ids, 240 ), both = ( P ) => few.flatMap( ( i ) => S.middle[ i ] ? [ at( P, i ) ] : [ at( P, i ), mirror( at( P, i ) ) ] ); return bent( both( S.P ), both( P ) ); } );
		const gone = ( v, l ) => { const p = l <= 0 ? bend[ 0 ]( v ) : l >= 1 ? bend[ 1 ]( v ) : add( times( bend[ 0 ]( v ), 1 - l ), bend[ 1 ]( v ), l ); return Math.abs( v[ 0 ] ) < 1e-3 ? [ v[ 0 ], p[ 1 ], p[ 2 ] ] : p; };
		return {
			linings: m.linings.map( ( l ) => { const Q = l.P.slice(); for ( let i = 0; i < Q.length / 3; i ++ ) { const v = at( l.P, i ), p = kept( tucked( gone( v, l.weights[ i * wide + low ] ), 1.6 ), 1.6 ); Q.set( Math.abs( v[ 0 ] ) < 1e-3 ? [ v[ 0 ], p[ 1 ], p[ 2 ] ] : p, i * 3 ); } drawnIn( Q, l.I, () => true ); return { ...l, P: Q }; } ),
			teeth: teeth ?? some ? m.teeth.map( ( t ) => ( { ...t, position: byPiece( t, ( v ) => gone( v, Number( t.bone[ 0 ] === low ) ), ( p ) => WAYS.every( ( w ) => ( behind( p, w ) ?? 1 ) > 0.4 ), ( p ) => sub( tucked( p, 2 ), p ) ) } ) ) : [],
		};

	};
	const claws = ( names ) => { const legs = Object.entries( stands ).filter( ( [ , s ] ) => ! s.hoof ).map( ( [ leg ] ) => leg === 'fore' ? /^(hand|fingers)/ : /^(foot|toes)/ ), wide = names.length, weights = new Float64Array( n * wide ); if ( ! legs.length ) return []; S.names.forEach( ( b, k ) => { const to = names.indexOf( b ); for ( let i = 0; i < n; i ++ ) weights[ i * wide + to ] = S.each[ k ][ i ]; } ); return [ hornOn( file, SHARED, S, P, weights, wide, ( b ) => legs.some( ( l ) => l.test( names[ b ] ) ) ) ]; };

	// --- hooves are sewn on where the legs end
	let base = { P: S.P, I, n, middle: S.middle, inside: S.inside, tree }, places = P, each = new Map( S.names.map( ( b, k ) => [ b, S.each[ k ] ] ) );
	const hoofed = Object.entries( stands ).filter( ( [ , s ] ) => s.hoof ), AWAY = 1e5, bare = { ...SHARED.bare, nose: LEATHER }, soft = { ...SHARED.soft }, own = [];
	if ( hoofed.length ) {

		const value = Float64Array.from( { length: n }, ( _, i ) => hoofed.reduce( ( v, [ , s ] ) => Math.min( v, - s.down[ i ] ), 1 ) ), cut = cutWhere( I, value );
		if ( cut.rings.length !== hoofed.length ) throw new Error( `the shared skin's legs are cut in ${ cut.rings.length } rings, for ${ hoofed.length } hooved feet` );
		const all = { rest: [ ...mixOf( cut.points, S.P, 3 ) ], P: [ ...mixOf( cut.points, P, 3 ) ], I: [ ...cut.I ], middle: cut.points.map( ( [ a, b ] ) => S.middle[ a ] && S.middle[ b ] ), inside: cut.points.map( ( [ a, b ] ) => S.inside[ a ] && S.inside[ b ] ), each: new Map( [ ...each ].map( ( [ b, e ] ) => [ b, [ ...mixOf( cut.points, e, 1 ) ] ] ) ) }, midOf = ( ring ) => ring.reduce( ( s, i ) => s + all.rest[ i * 3 + 2 ], 0 ) / ring.length;
		hoofed.forEach( ( [ leg, { hoof } ], q ) => {

			// ( what is told of a hoof is told by its place on its own base, so far away that nothing of the shared skin's is near )
			const from = all.P.length / 3, ring = cut.rings.find( ( r ) => leg === 'fore' ? midOf( r ) > 0 : midOf( r ) < 0 ), off = [ AWAY * ( q + 1 ), 0, 0 ], k = hoof.deep.length;
			for ( const p of set2[ leg ].P ) all.P.push( ...p );
			for ( let i = 0; i < k; i ++ ) all.rest.push( ...add( at( hoof.rest, i ), off ) );
			all.middle.push( ...Array( k ).fill( 0 ) ); all.inside.push( ...Array( k ).fill( 0 ) );
			for ( const [ b, e ] of all.each ) { const w = hoof.weights[ b ], own = each.get( b ); for ( let i = 0; i < k; i ++ ) { const v = w ? w[ i ] : 0; if ( ! set2[ leg ].near[ i ] ) { e.push( v ); continue; } const [ f, as ] = set2[ leg ].as( i, own ); e.push( v + ( as - v ) * f ); } }
			for ( const i of hoof.I ) all.I.push( i + from );
			all.I.push( ...sewn( all.P, ring, Array.from( hoof.ring, ( i ) => i + from ) ) );
			own.push( { leg, off, from: stands[ leg ].shape.table } );

		} );
		base = { P: Float64Array.from( all.rest ), I: Uint32Array.from( all.I ), n: all.P.length / 3, middle: Uint8Array.from( all.middle ), inside: Uint8Array.from( all.inside ) };
		places = Float64Array.from( all.P ); each = new Map( [ ...all.each ].map( ( [ b, e ] ) => [ b, Float64Array.from( e ) ] ) );
		bare.hoof = own.flatMap( ( { leg, off, from } ) => from.bare.hoof.filter( ( v ) => v.name === leg ).map( ( v ) => ( { ...v, at: add( v.at, off ) } ) ) ); soft.hoof = Math.max( ...own.map( ( o ) => o.from.soft.hoof * HIGH / o.from.joints.blade[ 1 ] ) );
		if ( hoofed.length === 2 ) delete bare.pad; else bare.pad = bare.pad.filter( ( v ) => ! hoofed.some( ( [ leg ] ) => leg === v.name ) );

	}
	const told2 = SHARED.fine.filter( ( f ) => ! hoofed.some( ( [ leg ] ) => size( sub( f.at, SHARED.joints[ leg === 'fore' ? 'knuckle' : 'ball' ] ) ) < 60 ) ).map( ( f ) => { const go = carry( nearestOn( S, f.at ) ); return { at: go( f.at ), reach: f.reach * go.size, cell: f.cell * Math.min( 1.6, Math.max( 0.8, go.size ) ) }; } ), hoofs = hoofed.map( ( [ leg ] ) => { const [ a, b ] = ( leg === 'fore' ? [ 'knuckle', 'finger' ] : [ 'ball', 'toe' ] ).map( ( j ) => joints[ j ] ); return { at: times( add( a, b ), 0.5 ), reach: 0.8 * size( sub( a, b ) ), cell: 2.2 }; } );
	return {
		base, places, each, bones, carry, nearby: ( v ) => nearestOn( S, v ), mouth, claws, credit: [ ...new Set( [ SHARED.credit, ...used.map( ( k ) => shapes[ k ].credit ) ] ) ],
		plan: { neck: { withers: found.withers, breast: found.breast, poll: found.poll, throat: found.throat }, marks: Object.fromEntries( Object.entries( SHARED.marks ).map( ( [ k, [ , ...v ] ] ) => [ k, [ '', ...carry( v )( v ) ] ] ) ), eye: { at: eye.at, ball: eye.ball, lid: eye.lid, out: eye.out, across: eye.across, up: eye.up, edge: eye.edge }, look: times( eye.out, eye.ball ), cell: SHARED.cell, fine: [ ...told2, ...hoofs ], bare, soft },
	};

}

/** Triangles from one line of points to another beside it, each step on that one of them that is less far on its way. */
function between( P, one, two ) {

	const run = ( ids ) => { const s = [ 0 ]; for ( let k = 1; k < ids.length; k ++ ) s.push( s[ k - 1 ] + size( sub( at( P, ids[ k ] ), at( P, ids[ k - 1 ] ) ) ) ); return s.map( ( v ) => v / s.at( - 1 ) ); }, a = run( one ), b = run( two ), out = [];
	for ( let i = 0, j = 0; i < one.length - 1 || j < two.length - 1; ) if ( j === two.length - 1 || i < one.length - 1 && a[ i + 1 ] < b[ j + 1 ] ) out.push( one[ i ], one[ ++ i ], two[ j ] ); else out.push( one[ i ], two[ j ], two[ ++ j ] );
	return out;

}

/** Every tooth turned and made larger as a whole, as `go` takes its points on the average, `set` back by its root, and made smaller about that until all of it `fits`. */
function byPiece( { position: P, index: I, along }, go, fits, set ) {

	const n = P.length / 3, join = Int32Array.from( { length: n }, ( _, i ) => i ), root = ( i ) => { while ( join[ i ] !== i ) i = join[ i ] = join[ join[ i ] ]; return i; }, pieces = new Map(), out = Float32Array.from( P );
	for ( let t = 0; t < I.length; t += 3 ) { join[ root( I[ t + 1 ] ) ] = root( I[ t ] ); join[ root( I[ t + 2 ] ) ] = root( I[ t ] ); }
	for ( let i = 0; i < n; i ++ ) { const r = root( i ); if ( ! pieces.has( r ) ) pieces.set( r, [] ); pieces.get( r ).push( i ); }
	for ( const ids of pieces.values() ) {

		const from = ids.map( ( i ) => at( P, i ) ), whole = alike( from, ids.map( ( i ) => go( at( P, i ), i ) ) ), held = ids.filter( ( i ) => along[ i ] < 0.25 ), root = times( held.reduce( ( s, i ) => add( s, whole( at( P, i ) ) ), [ 0, 0, 0 ] ), 1 / held.length ), back = set( root ), foot = add( root, back );
		let now = from.map( ( v ) => add( whole( v ), back ) );
		for ( let k = 0; k < 14 && ! now.every( fits ); k ++ ) now = now.map( ( p ) => add( foot, sub( p, foot ), 0.88 ) );
		ids.forEach( ( i, k ) => out.set( now[ k ], i * 3 ) );

	}
	return out;

}

/** The nearest place on the outside of the shared skin. */
export const nearestOn = ( S, v ) => { const h = S.tree.nearest( ...v, ( t ) => ! [ 0, 1, 2 ].some( ( k ) => S.inside[ S.I[ t * 3 + k ] ] ) ); return h.of.reduce( ( s, o, k ) => add( s, at( S.P, S.I[ h.t * 3 + k ] ), o ), [ 0, 0, 0 ] ); };

/** The triangles that share a corner with one. */
function roundOf( I, n ) {

	const start = new Uint32Array( n + 1 ), list = new Uint32Array( I.length );
	for ( const i of I ) start[ i + 1 ] ++;
	for ( let i = 0; i < n; i ++ ) start[ i + 1 ] += start[ i ];
	const next = start.slice();
	I.forEach( ( i, k ) => { list[ next[ i ] ++ ] = Math.floor( k / 3 ); } );
	return ( t ) => { const out = new Set(); for ( let k = 0; k < 3; k ++ ) { const i = I[ t * 3 + k ]; for ( let o = start[ i ]; o < start[ i + 1 ]; o ++ ) if ( list[ o ] !== t ) out.add( list[ o ] ); } return [ ...out ]; };

}

/** What stands for a skull and for a jaw as a whole: a place on the shared skin, and how far round it is looked at. */
const WHOLE = { head: [ [ 0, 522, 392 ], 42 ], jaw: [ [ 0, 409, 444 ], 26 ] };

/**
 * What a card lets stand and swell on its animal, taken from the shared skin's coordinates, in which it is given, to the mixed one's: each with the skin about its root. So the
 * same antlers stand on any skull. `horns` ( horn.mjs ), `limbs` ( sprout.mjs; one that is `level` keeps its size and its way ) with the `quills` that stand on them, and of its `build` the `swells` and `creases` ( build.mjs ).
 */
export function planted( { horns, limbs, quills, build, ...plan }, { carry, nearby } ) {

	// ( a horn that stands in the middle stays there; what stands in a bone begins where the skin about its root lies now, but looks the way that the whole of the skull or the jaw does, whatever a brow or a lip was bent to there )
	const onBone = ( bone, root ) => { const at = carry( nearby( root ), 16 )( root ), whole = carry( ...WHOLE[ bone ] ); return Object.assign( ( v ) => add( at, turned( whole, sub( v, root ) ), whole.size ), { size: whole.size, turn: whole.turn } ); };
	const turned = ( go, v ) => go.turn.map( ( r ) => r[ 0 ] * v[ 0 ] + r[ 1 ] * v[ 1 ] + r[ 2 ] * v[ 2 ] ), sized = ( go, r ) => Array.isArray( r ) ? r.map( ( v ) => v * go.size ) : r * go.size;
	return { ...plan,
		...horns && { horns: horns.map( ( { beams, cell, ...h } ) => { const go = onBone( h.bone, beams[ 0 ].path[ 0 ] ); return { ...h, cell: cell * go.size, beams: beams.map( ( b ) => ( { ...b, path: b.path.map( ( v ) => { const w = go( v ); return b.path.every( ( q ) => q[ 0 ] === 0 ) ? [ 0, w[ 1 ], w[ 2 ] ] : w; } ), r: sized( go, b.r ) } ) ) }; } ) },
		...limbs && { limbs: limbs.map( ( l ) => { const go = carry( nearby( l.from ), 16 ); if ( l.level ) return { ...l, from: go( l.from ) }; return { ...l, from: go( l.from ), way: turned( go, l.way ), rest: turned( go, l.rest ), long: l.long * go.size, r: sized( go, l.r ), hole: l.hole * go.size, step: l.step * go.size }; } ) },
		...quills && { quills: quills.map( ( q ) => { const { from } = limbs.find( ( l ) => q.parent.startsWith( l.name ) ), by = sub( carry( nearby( from ), 16 )( from ), from ); return { ...q, from: add( q.from, by ), to: add( q.to, by ) }; } ) },
		...build && { build: { ...build, ...build.swells && { swells: build.swells.map( ( w ) => { const go = carry( nearby( w.at ), 14 ); return { ...w, at: go( w.at ), reach: sized( go, w.reach ), ...w.move && { move: sized( go, w.move ) } }; } ) }, ...build.creases && { creases: build.creases.map( ( c ) => { const go = carry( nearby( c.path[ c.path.length >> 1 ] ), 14 ); return { ...c, path: c.path.map( go ), heart: go( c.heart ), wide: c.wide * go.size, deep: c.deep * go.size }; } ) } } },
	};

}
