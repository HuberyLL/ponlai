// Straightens an animal that was sculpted or scanned as it turned its head or stepped, so that its two halves are each other's mirror:
// straight.mjs <base> --from <folder>
//
// `stood` in bases/<base>.mjs tells how it stands in the file: { file, scale, turn, move } bring that to x its left, y up, z ahead; `floor`: what lies below is cut off; `core`: how far below the line of its back the trunk's
// middle lies; `spine`: its joints from the tail to the nose ( tail, croup, loin, back, nape, nose ), wherever they lie; `under`: the middle of its underside below each of those, by which it is seen how far it leans; `left`, `right`: those of its legs, blade to finger and hip to toe. `apart`: how much further from the middle one of these joints is to come, where it walked with one foot before the other. A stretch of skin follows the bones near it, each counted by how thick its flesh is, and
// the bones go to where they lie in an animal that looks straight ahead and stands square: the middle ones into the middle, as long as they are, those of the legs to the middle between the left one and the right one.
//
// Out comes <folder>/thin/<base>-straight.mesh, which the table's `file` names. It is made of a downloaded model and stays out of git as that does.
// GPU lock and browser: neither. Cost: under a minute.
import '../../../tools/kit/qos.mjs';
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { add, blend, cross, dot, size, squareTo, sub, times, unit } from '../../../packages/render/creature/Vec.ts';
import { largest, welded } from './base.mjs';
import { treeOf } from './near.mjs';
import { readMesh } from './scan.mjs';
import { edgesOf, solve } from './springs.mjs';

const args = process.argv.slice( 2 ), option = ( name ) => { const i = args.indexOf( name ); if ( i < 0 ) throw new Error( `${ name } is missing; the manual is this file's header` ); return args.splice( i, 2 )[ 1 ]; }, folder = option( '--from' ), [ name ] = args, table = new URL( `./bases/${ name }.mjs`, import.meta.url );
if ( ! name || ! existsSync( table ) ) throw new Error( `no table for '${ name }' in bases/` );
const { default: { stood } } = await import( table );
if ( ! stood ) throw new Error( `the table of ${ name } does not tell how it stands ( 'stood' )` );

const { spine, under, left, right, floor, core, apart = {} } = stood, high = ( left.blade[ 1 ] + right.blade[ 1 ] ) / 2 - floor, { P, I } = largest( welded( readMesh( join( folder, stood.file ), stood ) ) ), n = P.length / 3, at = ( P, i ) => [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ], mirror = ( v ) => [ - v[ 0 ], v[ 1 ], v[ 2 ] ];

// --- its bones, as they lie and as they are to lie
const line = [ spine.tail, spine.croup, spine.loin, spine.back, ...spine.nape, spine.nose ], names = [ 'pelvis', 'loin', 'back', 'chest', 'neck', 'neck', 'neck', 'head' ], go = [];
{ let z = line[ 1 ][ 2 ]; const flat = ( a, b ) => Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ); line.forEach( ( v, i ) => { if ( i > 1 ) z += flat( line[ i - 1 ], v ); go.push( [ 0, v[ 1 ], i ? z : line[ 1 ][ 2 ] - flat( line[ 0 ], line[ 1 ] ) ] ); } ); }
const square = Object.fromEntries( Object.keys( left ).map( ( j ) => [ j, times( add( left[ j ], mirror( right[ j ] ) ), 0.5 ) ] ) );
// ( the legs' own middle: the body may stand a little across )
const across = ( j ) => ( left[ j ][ 0 ] + right[ j ][ 0 ] ) / 2;
for ( const j of Object.keys( square ) ) square[ j ][ 0 ] = ( left[ j ][ 0 ] - right[ j ][ 0 ] ) / 2 + ( apart[ j ] ?? 0 );
const LEGS = [ [ 'scapula', 'blade', 'shoulder' ], [ 'humerus', 'shoulder', 'elbow' ], [ 'radius', 'elbow', 'wrist' ], [ 'hand', 'wrist', 'knuckle' ], [ 'fingers', 'knuckle', 'finger' ], [ 'femur', 'hip', 'knee' ], [ 'tibia', 'knee', 'hock' ], [ 'foot', 'hock', 'ball' ], [ 'toes', 'ball', 'toe' ] ];
/** How thick the flesh lies round each, in shares of the shoulder's height. */
const FLESH = { pelvis: 0.27, loin: 0.27, back: 0.28, chest: 0.27, neck: 0.17, head: 0.14, scapula: 0.07, humerus: 0.075, radius: 0.045, hand: 0.032, fingers: 0.036, femur: 0.1, tibia: 0.055, foot: 0.032, toes: 0.036 };
const bones = [
	...names.map( ( name, i ) => { const trunk = i < 4, down = ( v, k ) => trunk && k < 4 ? add( v, [ 0, - core, 0 ] ) : v; return { name, from: line[ i ], to: line[ i + 1 ], goes: [ go[ i ], go[ i + 1 ] ], flesh: [ down( line[ i ], i ), down( line[ i + 1 ], i + 1 ) ], up: sub( blend( line[ i ], line[ i + 1 ], 0.5 ), blend( under[ i ], under[ i + 1 ], 0.5 ) ) }; } ),
	...[ [ left, 1 ], [ right, - 1 ] ].flatMap( ( [ leg, s ] ) => LEGS.map( ( [ name, a, b ] ) => ( { name, from: leg[ a ], to: leg[ b ], goes: [ a, b ].map( ( j ) => [ s * square[ j ][ 0 ], square[ j ][ 1 ], square[ j ][ 2 ] ] ), flesh: [ leg[ a ], leg[ b ] ] } ) ) ),
];
const frame = ( from, to, up ) => { const z = unit( sub( to, from ) ), x = up ? unit( cross( up, z ) ) : unit( squareTo( [ 1, 0, 0 ], z ) ); return { x, y: cross( z, x ), z, o: from, long: size( sub( to, from ) ) }; };

// --- how much of each bone every point follows: by how near it lies to its flesh, evened out along the skin
const { a, b, w } = edgesOf( P, I ), E = a.length, area = new Float64Array( n ), far = bones.map( ( { flesh: [ from, to ], name } ) => { const d = sub( to, from ), l = dot( d, d ), thick = FLESH[ name ] * high; return Float64Array.from( { length: n }, ( _, i ) => { const v = sub( at( P, i ), from ), t = Math.max( 0, Math.min( 1, dot( v, d ) / l ) ); return size( sub( v, times( d, t ) ) ) / thick; } ); } );
for ( let t = 0; t < I.length; t += 3 ) { const [ p, q, r ] = [ 0, 1, 2 ].map( ( k ) => at( P, I[ t + k ] ) ), s = size( cross( sub( q, p ), sub( r, p ) ) ) / 6; for ( let k = 0; k < 3; k ++ ) area[ I[ t + k ] ] += s; }
const share = bones.map( () => new Float64Array( n ) );
for ( let i = 0; i < n; i ++ ) { const least = Math.min( ...far.map( ( f ) => f[ i ] ) ), s = far.map( ( f ) => Math.exp( - ( ( ( f[ i ] - least ) / 0.3 ) ** 2 ) ) ), all = s.reduce( ( x, y ) => x + y, 0 ); s.forEach( ( v, k ) => { share[ k ][ i ] = v / all; } ); }
const wide = ( 0.035 * high ) ** 2, pass = w.map( ( v ) => v * wide ), even = share.map( ( s ) => solve( area, a, b, pass, s.map( ( v, i ) => v * area[ i ] ), s.slice(), 1e-4 ) );

// --- the skin, put together from how each stretch of it is turned
const out = new Float64Array( n * 3 ), M = new Float64Array( n * 9 );
bones.forEach( ( { from, to, goes, up }, k ) => {

	const f = frame( from, to, up ), g = frame( ...goes, up && [ 0, 1, 0 ] ), l = g.long / f.long, R = [ 0, 1, 2 ].flatMap( ( r ) => [ 0, 1, 2 ].map( ( c ) => g.x[ r ] * f.x[ c ] + g.y[ r ] * f.y[ c ] + l * g.z[ r ] * f.z[ c ] ) );
	for ( let i = 0; i < n; i ++ ) { const s = even[ k ][ i ]; if ( s < 1e-4 ) continue; const v = sub( at( P, i ), from ); for ( let r = 0; r < 3; r ++ ) { out[ i * 3 + r ] += s * ( goes[ 0 ][ r ] + R[ r * 3 ] * v[ 0 ] + R[ r * 3 + 1 ] * v[ 1 ] + R[ r * 3 + 2 ] * v[ 2 ] ); for ( let c = 0; c < 3; c ++ ) M[ i * 9 + r * 3 + c ] += s * R[ r * 3 + c ]; } }

} );
const goal = new Float64Array( E * 3 ), Q = new Float32Array( n * 3 );
for ( let e = 0; e < E; e ++ ) { const i = a[ e ], j = b[ e ], v = sub( at( P, j ), at( P, i ) ); for ( let r = 0; r < 3; r ++ ) goal[ e * 3 + r ] = ( ( M[ i * 9 + r * 3 ] + M[ j * 9 + r * 3 ] ) * v[ 0 ] + ( M[ i * 9 + r * 3 + 1 ] + M[ j * 9 + r * 3 + 1 ] ) * v[ 1 ] + ( M[ i * 9 + r * 3 + 2 ] + M[ j * 9 + r * 3 + 2 ] ) * v[ 2 ] ) / 2; }
for ( let c = 0; c < 3; c ++ ) {

	const D = area.map( ( v ) => v / ( 0.12 * high ) ** 2 ), r = D.map( ( v, i ) => v * out[ i * 3 + c ] );
	for ( let e = 0; e < E; e ++ ) { const v = w[ e ] * goal[ e * 3 + c ]; r[ a[ e ] ] -= v; r[ b[ e ] ] += v; }
	solve( D, a, b, w, r, Float64Array.from( { length: n }, ( _, i ) => out[ i * 3 + c ] ), 1e-6 ).forEach( ( v, i ) => { Q[ i * 3 + c ] = v; } );

}

// --- what is left of a lean is taken out: over a grid of its side view, how far the middle between its left side and its right one lies from where it should ( the middle one of those round about, that an ear held otherwise or a horn says nothing ); its legs, which stand where they were put, are not asked
{
	const tree = treeOf( Q, I ), step = 0.03 * high, reach = 4, low = [ 1, 2 ].map( ( c ) => { let v = Infinity; for ( let i = c; i < Q.length; i += 3 ) v = Math.min( v, Q[ i ] ); return v; } ), many = [ 1, 2 ].map( ( c, k ) => { let v = - Infinity; for ( let i = c; i < Q.length; i += 3 ) v = Math.max( v, Q[ i ] ); return Math.ceil( ( v - low[ k ] ) / step ) + 1; } ), cell = ( y, z ) => y * many[ 1 ] + z;
	const belly = ( z ) => { let i = 0; while ( i < go.length - 2 && go[ i + 1 ][ 2 ] < z ) i ++; const t = Math.max( 0, Math.min( 1, ( z - go[ i ][ 2 ] ) / ( go[ i + 1 ][ 2 ] - go[ i ][ 2 ] ) ) ); return under[ i ][ 1 ] + ( under[ i + 1 ][ 1 ] - under[ i ][ 1 ] ) * t; };
	const off = Float64Array.from( { length: many[ 0 ] * many[ 1 ] }, ( _, k ) => { const y = low[ 0 ] + Math.floor( k / many[ 1 ] ) * step, z = low[ 1 ] + k % many[ 1 ] * step, [ l, r ] = [ 1, - 1 ].map( ( s ) => tree.met( [ s * high, y, z ], [ - s, 0, 0 ], 0, 2 * high )?.far ); return l !== undefined && r !== undefined && y > belly( z ) ? ( r - l ) / 2 : NaN; } );
	const round = ( k, use ) => { const y = Math.floor( k / many[ 1 ] ), z = k % many[ 1 ], list = []; for ( let a = Math.max( 0, y - reach ); a <= Math.min( many[ 0 ] - 1, y + reach ); a ++ ) for ( let b = Math.max( 0, z - reach ); b <= Math.min( many[ 1 ] - 1, z + reach ); b ++ ) { const v = use[ cell( a, b ) ]; if ( ! Number.isNaN( v ) ) list.push( [ v, Math.exp( - ( ( a - y ) ** 2 + ( b - z ) ** 2 ) / 5 ) ] ); } return list; };
	const middle = off.map( ( _, k ) => { const list = round( k, off ).sort( ( a, b ) => a[ 0 ] - b[ 0 ] ), all = list.reduce( ( s, v ) => s + v[ 1 ], 0 ); let sum = 0; for ( const [ v, w ] of list ) if ( ( sum += w ) >= all / 2 ) return v; return NaN; } );
	let even = middle.map( ( _, k ) => { const list = round( k, middle ), all = list.reduce( ( s, v ) => s + v[ 1 ], 0 ); return all ? list.reduce( ( s, [ v, w ] ) => s + v * w, 0 ) / all : NaN; } );
	for ( let turn = 0; turn < 40 && even.some( Number.isNaN ); turn ++ ) even = even.map( ( v, k ) => { if ( ! Number.isNaN( v ) ) return v; const list = round( k, even ); return list.length ? list.reduce( ( s, q ) => s + q[ 0 ], 0 ) / list.length : NaN; } );
	let most = 0;
	for ( let i = 0; i < n; i ++ ) { const y = ( Q[ i * 3 + 1 ] - low[ 0 ] ) / step, z = ( Q[ i * 3 + 2 ] - low[ 1 ] ) / step, a = Math.min( many[ 0 ] - 2, Math.floor( y ) ), b = Math.min( many[ 1 ] - 2, Math.floor( z ) ), f = y - a, g = z - b, v = ( even[ cell( a, b ) ] * ( 1 - g ) + even[ cell( a, b + 1 ) ] * g ) * ( 1 - f ) + ( even[ cell( a + 1, b ) ] * ( 1 - g ) + even[ cell( a + 1, b + 1 ) ] * g ) * f; const s = Math.max( 0, Math.min( 1, ( Q[ i * 3 + 1 ] - belly( Q[ i * 3 + 2 ] ) ) / ( 0.12 * high ) + 0.7 ) ); Q[ i * 3 ] -= s * v; most = Math.max( most, s * Math.abs( v ) ); }
	console.log( `its middle lay up to ${ ( most / high * 100 ).toFixed( 1 ) } hundredths of its height aside` );
}

// --- without what it stands on
const id = new Int32Array( n ).fill( - 1 ), points = [], J = [];
for ( let t = 0; t < I.length; t += 3 ) if ( [ 0, 1, 2 ].every( ( k ) => P[ I[ t + k ] * 3 + 1 ] > floor ) ) for ( let k = 0; k < 3; k ++ ) { const i = I[ t + k ]; if ( id[ i ] < 0 ) { id[ i ] = points.length / 3; points.push( Q[ i * 3 ], Q[ i * 3 + 1 ] - floor, Q[ i * 3 + 2 ] ); } J.push( id[ i ] ); }
writeFileSync( join( folder, 'thin', `${ name }-straight.mesh` ), Buffer.concat( [ Buffer.from( Uint32Array.of( points.length / 3, J.length / 3 ).buffer ), Buffer.from( Float32Array.from( points ).buffer ), Buffer.from( Uint32Array.from( J ).buffer ) ] ) );
console.log( `thin/${ name }-straight.mesh: ${ points.length / 3 } points; its legs' middle was at ${ [ 'blade', 'wrist', 'hip', 'hock' ].map( ( j ) => across( j ).toFixed( 1 ) ).join( ', ' ) }, that of its back at ${ line.map( ( v ) => v[ 0 ] ).join( ', ' ) }` );
console.log( `joints now: ${ JSON.stringify( { spine: go.map( ( v ) => [ 0, v[ 1 ] - floor, + v[ 2 ].toFixed( 1 ) ] ), ...Object.fromEntries( Object.entries( square ).map( ( [ j, v ] ) => [ j, [ + v[ 0 ].toFixed( 1 ), + ( v[ 1 ] - floor ).toFixed( 1 ), + v[ 2 ].toFixed( 1 ) ] ] ) ) } ) }` );
