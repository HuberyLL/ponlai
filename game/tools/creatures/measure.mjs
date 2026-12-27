// Writes the table of a new source for the library ( bases/ ) from a few places seen on a picture of its side: measure.mjs <name> --from <folder> [--out table.mjs] [--marks marks.json]
//
// <folder>/seen/<name>.json tells what was seen: { file, credit, like, turn, middle, side: { … }, … }. `like`: the source already in bases/ whose head it resembles most, with its mouth as open; `turn` ( pitch, yaw, roll )
// brings x to its left and z ahead; `middle`: where its middle plane then lies ( 0 ); `side`: places as [ z, y ] on the file's own scale after that turn:
//   head: nose ( its tip ), lip and under ( the front of the upper and the lower one, `under` only of an open mouth ), corner ( of the mouth ), chin, eye ( its middle ), ear ( where it stands ), tip ( of the ear ), skull ( where the neck meets it ), jaw ( its joint )
//   body, unless `only`: tail ( [ root, …, tip ] ), croup, blade ( the top of the shoulder ), root ( of the neck ), shoulder, elbow, wrist, knuckle, finger, hip, knee, hock, ball, toe
// `beyond` ( [ [ z, y ], [ dz, dy ] ]: what lies past that plane is not followed ) and `away` ( [ z, y, reach ], in the middle of what is met there; with a fourth, x ) are told on the same scale.
// Whatever else a table holds ( `bare`, `soft`, `sawn`, … ) goes into it as it stands under `also`, in the table's units; `without`: what the model does not have of `nostril` and, of a head alone, `ear`; `places`: single ones found wrong on the picture, by name and number ( "eye.3": [ x, y, z ] ), in those units too.
//
// The head of `like` is brought to the new one by the places seen, and then drawn onto it by what lies nearest, bending less and less stiffly; so it carries its own lids, lips, nostrils and the rims of its ears there. Each of those lines then moves to
// the sharp edge close by it, as a whole. The joints of the legs go to the middle of the leg where they were seen, those of the spine and the neck lie as deep under the back as they do on `like`.
//
// A head that is held a little aside is set straight first: the plane it is its own mirror in is found, and the head turned into the middle, the neck with it less and less towards its root. The skin as it stands then is <folder>/thin/<name>-even.mesh,
// which the table names. One that looks well aside, or an animal that steps, is for straight.mjs.
//
// Look at the marks before the table is used: a wrong lid is seen at once and is set right under `places`. GPU lock and browser: neither. Cost: seconds.
import '../../../tools/kit/qos.mjs';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { add, cross, dot, size, squareTo, sub, times, unit } from '../../../packages/render/creature/Vec.ts';
import { alike, apart, bent } from './alike.mjs';
import { largest, readBase, welded } from './base.mjs';
import { eyeOf, rimOf } from './eye.mjs';
import { treeOf } from './near.mjs';
import { readMesh } from './scan.mjs';
import { HIGH, lined } from './yardstick.mjs';

const args = process.argv.slice( 2 ), option = ( name ) => { const i = args.indexOf( name ); return i < 0 ? null : args.splice( i, 2 )[ 1 ]; }, folder = option( '--from' ), out = option( '--out' ), marksTo = option( '--marks' ), [ name ] = args;
if ( ! name || ! folder || ! existsSync( join( folder, 'seen', `${ name }.json` ) ) ) throw new Error( 'the manual is this file\'s header' );
const told = JSON.parse( readFileSync( join( folder, 'seen', `${ name }.json` ), 'utf8' ) ), { side, only = false, also = {}, places: fixed = {} } = told, { default: like } = await import( new URL( `./bases/${ told.like }.mjs`, import.meta.url ) );
const at = ( P, i ) => [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ], smooth = ( t ) => { const x = Math.max( 0, Math.min( 1, t ) ); return x * x * ( 3 - 2 * x ); };

// --- the two animals: the new one with its shoulder as high as in every shape, or its head as long as the other's
const long = ( a, b ) => Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ] ), flat = ( v ) => [ v[ 2 ], v[ 1 ] ], from = only ? long( side.skull, side.nose ) : side.blade[ 1 ] - ( told.floor ?? 0 ), scale = told.scale ?? ( only ? long( flat( like.joints.nape.at( - 1 ) ), flat( like.joints.nose ) ) : HIGH ) / from;
const round1 = ( v ) => Array.isArray( v ) ? v.map( round1 ) : Math.round( v * 10 ) / 10, scaled = Number( scale.toPrecision( 6 ) ), move = [ - ( told.middle ?? 0 ) * scaled, - ( only ? side.skull[ 1 ] : told.floor ?? 0 ) * scaled, - ( only ? side.skull[ 0 ] : ( side.croup[ 0 ] + side.root[ 0 ] ) / 2 ) * scaled ].map( ( v ) => Number( v.toFixed( 3 ) ) + 0 );
const seen = ( [ z, y ] ) => [ 0, y * scaled + move[ 1 ], z * scaled + move[ 2 ] ], file = { file: `thin/${ name }-even.mesh`, credit: told.credit, near: told.near ?? 0.4, one: true };
const head = size( sub( like.joints.nose, like.joints.nape.at( - 1 ) ) ), headB = long( side.skull, side.nose ) * scaled;
even();
const A = readBase( join( folder, like.file ), lined( like ) ), B = readBase( join( folder, file.file ), file ), big = only ? headB : HIGH;

/** The whole skin with its head in the middle, as large as the table has it. */
function even() {

	const { P, I } = largest( welded( readMesh( join( folder, told.file ?? `thin/${ name }.mesh` ), { turn: told.turn, scale: scaled, move } ) ) ), n = P.length / 3, skull = seen( side.skull ), nose = seen( side.nose ), root = side.root && seen( side.root ), o = add( skull, sub( nose, skull ), 0.45 ), reach = 0.7 * headB;
	const turned = ( v, yaw, roll, aside ) => { const [ x, y, z ] = sub( v, o ), a = x * Math.cos( yaw ) + z * Math.sin( yaw ), b = z * Math.cos( yaw ) - x * Math.sin( yaw ); return add( o, [ a * Math.cos( roll ) - y * Math.sin( roll ) + aside, a * Math.sin( roll ) + y * Math.cos( roll ), b ] ); }, back = ( v, yaw, roll, aside ) => { const [ x, y, z ] = sub( v, add( o, [ aside, 0, 0 ] ) ), a = x * Math.cos( roll ) + y * Math.sin( roll ), b = y * Math.cos( roll ) - x * Math.sin( roll ); return add( o, [ a * Math.cos( yaw ) - z * Math.sin( yaw ), b, z * Math.cos( yaw ) + a * Math.sin( yaw ) ] ); };
	const near = ( i, f = 1 ) => size( sub( at( P, i ), o ) ) < f * reach, use = Array.from( { length: I.length / 3 }, ( _, t ) => t ).filter( ( t ) => near( I[ t * 3 ], 1.4 ) ), tree = treeOf( P, I, use ), ids = Array.from( { length: n }, ( _, i ) => i ).filter( ( i ) => near( i ) ), some = ids.filter( ( _, k ) => k % Math.ceil( ids.length / 3000 ) === 0 );
	let yaw = 0, roll = 0, aside = 0, left = 0;
	for ( let k = 0; k < 24; k ++ ) {

		// ( the mirrored head's nearest places on the real one, the worst third left out: half of what lies between the two is taken out )
		const pairs = some.map( ( i ) => { const v = turned( at( P, i ), yaw, roll, aside ), m = [ - v[ 0 ], v[ 1 ], v[ 2 ] ], h = tree.nearest( ...back( m, yaw, roll, aside ) ); return [ m, turned( [ 0, 1, 2 ].map( ( c ) => h.of.reduce( ( s, w, q ) => s + w * P[ I[ h.t * 3 + q ] * 3 + c ], 0 ) ), yaw, roll, aside ), h.far ]; } ).sort( ( a, b ) => a[ 2 ] - b[ 2 ] ).slice( 0, some.length * 0.66 | 0 );
		const go = alike( pairs.map( ( p ) => p[ 0 ] ), pairs.map( ( p ) => p[ 1 ] ) ), R = go.turn; left = pairs[ pairs.length >> 1 ][ 2 ];
		yaw -= Math.atan2( R[ 0 ][ 2 ] - R[ 2 ][ 0 ], R[ 0 ][ 0 ] + R[ 2 ][ 2 ] ) / 2; roll -= Math.atan2( R[ 1 ][ 0 ] - R[ 0 ][ 1 ], R[ 0 ][ 0 ] + R[ 1 ][ 1 ] ) / 2; aside -= go( o )[ 0 ] / 2;

	}
	const deg = ( a ) => ( a * 180 / Math.PI ).toFixed( 1 ), long2 = root && dot( sub( skull, root ), sub( skull, root ) ), axis = root && [ root, skull, nose ], off = ( v ) => Math.min( ...[ 0, 1 ].map( ( k ) => { const d = sub( axis[ k + 1 ], axis[ k ] ), t = Math.max( 0, Math.min( 1, dot( sub( v, axis[ k ] ), d ) / dot( d, d ) ) ); return size( sub( sub( v, axis[ k ] ), times( d, t ) ) ); } ) ), out = new Float32Array( n * 3 );
	for ( let i = 0; i < n; i ++ ) { const v = at( P, i ), s = root ? smooth( dot( sub( v, root ), sub( skull, root ) ) / long2 ) * ( 1 - smooth( ( off( v ) / HIGH - 0.32 ) / 0.12 ) ) : 1; out.set( s ? add( times( v, 1 - s ), turned( v, yaw, roll, aside ), s ) : v, i * 3 ); }
	writeFileSync( join( folder, file.file ), Buffer.concat( [ Buffer.from( Uint32Array.of( n, I.length / 3 ).buffer ), Buffer.from( out.buffer ), Buffer.from( Uint32Array.from( I ).buffer ) ] ) );
	console.log( `its head was turned by ${ deg( - yaw ) }°, leant by ${ deg( - roll ) }°, ${ ( - aside / headB * 100 ).toFixed( 1 ) } % of its length aside; its halves differ by ${ ( left / headB * 100 ).toFixed( 2 ) } % then` );
	if ( Math.abs( yaw ) > 0.21 ) console.log( 'that is much: straight.mjs does it better' );

}

/** The skin as it is met from the animal's left, at a height and a length; the outer side of a limb and its inner one. */
const across = ( v ) => { const o = [ 1e4, v[ 1 ], v[ 2 ] ], a = B.tree.met( o, [ - 1, 0, 0 ], 0, 1e4 ), b = a && B.tree.met( o, [ - 1, 0, 0 ], a.far + 1e-3 * big, 1e4 ); return a ? [ 1e4 - a.far, b ? 1e4 - b.far : 0 ] : null; };
const onSkin = ( v ) => { const x = across( v ); if ( x ) return [ x[ 0 ], v[ 1 ], v[ 2 ] ]; const h = B.tree.nearest( ...v ); return spot( B, h ); }, spot = ( { P, I }, h ) => [ 0, 1, 2 ].map( ( c ) => h.of.reduce( ( s, o, k ) => s + o * P[ I[ h.t * 3 + k ] * 3 + c ], 0 ) );

// --- its head, by the other's
const rim = like.places.eye ?? rimOf( like.eye ), mid = ( list ) => times( list.reduce( ( s, v ) => add( s, v ), [ 0, 0, 0 ] ), 1 / list.length ), upper = like.ridges.upperLip ?? like.ridges.upper, lower = like.ridges.lowerLip ?? like.ridges.lower, ears = like.places.ear, j = like.joints;
const pairs = [
	[ j.nape.at( - 1 ), side.skull, 'in' ], [ like.places.nose[ 1 ], side.nose, 'in' ], [ upper[ 0 ], side.lip, 'in' ], [ lower[ 0 ], side.under ?? side.lip, 'in' ], [ upper.at( - 1 ), side.corner ], [ j.chin, side.chin, 'in' ], [ mid( rim ), side.eye ], [ j.jaw, side.jaw, 'in' ],
	...ears && side.tip ? [ [ times( add( ears[ 0 ], ears[ 4 ] ), 0.5 ), side.ear ], [ ears[ 2 ], side.tip, 'end' ] ] : [],
].filter( ( p ) => p[ 1 ] ).map( ( [ v, s, how ] ) => { const w = seen( s ); if ( how === 'in' ) return [ v, w ]; if ( ! how ) return [ v, onSkin( w ) ]; let best = w, least = Infinity; for ( let i = 0; i < B.n; i ++ ) { const d = Math.hypot( B.P[ i * 3 + 1 ] - w[ 1 ], B.P[ i * 3 + 2 ] - w[ 2 ] ); if ( d < least ) { least = d; best = at( B.P, i ); } } return [ v, best ]; } );
const mirror = ( v ) => [ - v[ 0 ], v[ 1 ], v[ 2 ] ], both = ( list ) => list.flatMap( ( [ a, b, w ] ) => a[ 0 ] > 1e-6 ? [ [ a, b, w ], [ mirror( a ), mirror( b ), w ] ] : [ [ a, [ 0, b[ 1 ], b[ 2 ] ], w ] ] );
const first = alike( ...[ 0, 1 ].map( ( k ) => both( pairs ).map( ( p ) => p[ k ] ) ) ), ahead = unit( sub( j.nose, j.nape.at( - 1 ) ) ), rough = bent( ...[ 0, 1 ].map( ( k ) => both( pairs ).map( ( p ) => p[ k ] ) ), 0.02 );
let warp = rough;
{
	const N = A.N, near = [], faces = new Float64Array( B.I.length ), gone = ( v ) => like.away?.some( ( a ) => size( sub( v, a.at ) ) < a.reach ) || like.beyond?.some( ( b ) => dot( sub( v, b.at ), b.way ) > 0 );
	for ( let t = 0; t < B.I.length; t += 3 ) { const [ p, q, r ] = [ 0, 1, 2 ].map( ( k ) => at( B.P, B.I[ t + k ] ) ), f = cross( sub( q, p ), sub( r, p ) ), s = size( f ); if ( s > 1e-12 ) faces.set( times( f, 1 / s ), t ); }
	for ( let i = 0; i < A.n; i ++ ) if ( ! A.inside[ i ] ) { const v = at( A.P, i ), z = dot( sub( v, j.nape.at( - 1 ) ), ahead ) / head; if ( z > 0.12 && z < 1.3 && ! gone( v ) ) near.push( i ); }
	const all = apart( A.P, near, 260 ), T = first.turn;
	for ( const [ many, firm, reach, turns ] of [ [ 60, 0.3, 0.22, 4 ], [ 110, 0.08, 0.14, 4 ], [ 180, 0.03, 0.1, 4 ], [ 260, 0.012, 0.07, 4 ] ] ) for ( let k = 0; k < turns; k ++ ) {

		const met = all.slice( 0, many ).map( ( i ) => { const v = at( A.P, i ), m = at( N, i ), q = warp( v ), e = 0.01 * head, d = warp( add( v, m, e ) ), n = unit( sub( d, q ) ), h = B.tree.nearest( ...q, ( t ) => faces[ t * 3 ] * n[ 0 ] + faces[ t * 3 + 1 ] * n[ 1 ] + faces[ t * 3 + 2 ] * n[ 2 ] > 0.5, reach * headB ); return h ? [ v, spot( B, h ), firm, h.far ] : null; } ).filter( Boolean );
		// ( what lies far off beside the others has found something else )
		const far = met.map( ( p ) => p[ 3 ] ).sort( ( a, b ) => a - b )[ met.length * 0.8 | 0 ], good = met.filter( ( p ) => p[ 3 ] <= 2 * far + 1e-6 );
		// ( nothing stands twice at one place, or the plate cannot be found )
		const list = both( [ ...pairs.map( ( p ) => [ ...p, many < 200 ? 0.03 : 0.12 ] ), ...good.filter( ( g ) => pairs.every( ( p ) => size( sub( p[ 0 ], g[ 0 ] ) ) > 0.005 * head ) ) ] );
		warp = bent( list.map( ( p ) => p[ 0 ] ), list.map( ( p ) => p[ 1 ] ), list.map( ( p ) => p[ 2 ] ) );
		if ( k === turns - 1 ) console.log( `${ many } places: ${ good.length } found theirs, half of them within ${ ( good.map( ( p ) => p[ 3 ] ).sort( ( a, b ) => a - b )[ good.length >> 1 ] / headB * 100 ).toFixed( 2 ) } % of the head's length` );

	}
}

// --- what is an edge on the other is one here
const grid = new Map(), cell = 0.02 * headB, keyOf = ( v ) => v.map( ( q ) => Math.floor( q / cell ) ).join();
for ( let i = 0; i < B.n; i ++ ) { const k = keyOf( at( B.P, i ) ); if ( ! grid.has( k ) ) grid.set( k, [] ); grid.get( k ).push( i ); }
const round = ( v, reach ) => { const [ a, b ] = [ - 1, 1 ].map( ( s ) => v.map( ( q ) => Math.floor( ( q + s * reach ) / cell ) ) ), out = []; for ( let x = a[ 0 ]; x <= b[ 0 ]; x ++ ) for ( let y = a[ 1 ]; y <= b[ 1 ]; y ++ ) for ( let z = a[ 2 ]; z <= b[ 2 ]; z ++ ) for ( const i of grid.get( `${ x },${ y },${ z }` ) ?? [] ) if ( size( sub( at( B.P, i ), v ) ) < reach ) out.push( i ); return out; };
const known = new Map();
/** How sharply the skin bends at a point, the way it does so most, seen over so wide a patch that a scan's grain says nothing: over an edge ( `bend` 1 ) or into a crease ( - 1 ). */
const sharp = ( i, wide, bend ) => {

	const key = i * 4 + bend + 1; if ( known.has( key ) ) return known.get( key );
	const v = at( B.P, i ), ways = new Float64Array( 8 ), many = new Float64Array( 8 ), near = round( v, wide ), n = unit( near.reduce( ( s, k ) => add( s, at( B.N, k ) ), at( B.N, i ) ) ), x = unit( squareTo( Math.abs( n[ 0 ] ) < 0.8 ? [ 1, 0, 0 ] : [ 0, 1, 0 ], n ) ), y = cross( n, x );
	for ( const k of near ) { const d = sub( at( B.P, k ), v ), l = dot( d, d ); if ( l < ( 0.25 * wide ) ** 2 || dot( at( B.N, k ), n ) < - 0.8 ) continue; const q = Math.floor( ( Math.atan2( dot( d, y ), dot( d, x ) ) / Math.PI + 1 ) * 4 ) % 8; ways[ q ] += - 2 * dot( d, n ) / l; many[ q ] ++; }
	let best = 0; for ( let q = 0; q < 4; q ++ ) if ( many[ q ] && many[ q + 4 ] ) best = Math.max( best, bend * ( ways[ q ] / many[ q ] + ways[ q + 4 ] / many[ q + 4 ] ) / 2 );
	known.set( key, best ); return best;

};
/** Whether a point is seen from its side, from before or from in between: what lies in the mouth or behind a lip is no edge of it. */
const OUT = [ [ 1, 0, 0 ], [ 0, 0, 1 ], [ 1, 0, 1 ], [ 2, - 1, 1 ], [ 2, 1, 1 ] ].map( unit ), seenFrom = ( i ) => OUT.some( ( d ) => ! B.tree.met( add( add( at( B.P, i ), at( B.N, i ), 0.004 * headB ), d, 0.004 * headB ), d, 0, 0.6 * headB ) );
/** The way of a line that runs along the edges near it: each of its places has the points round about to choose from, and those beside it go the same way ( Viterbi 1967 ). */
const along = ( list, reach, bend ) => {

	const wide = 0.016 * headB, some = list.map( ( { v, middle, set } ) => { if ( set ) return [ { p: set, d: sub( set, v ), s: 0 } ]; const near = round( v, reach ).filter( ( i ) => ( ! middle || B.middle[ i ] ) && seenFrom( i ) ), all = near.map( ( i ) => ( { p: at( B.P, i ), d: sub( at( B.P, i ), v ), s: sharp( i, wide, bend ) } ) ); return all.length ? all : [ { p: spot( B, B.tree.nearest( ...v ) ), d: [ 0, 0, 0 ], s: 0 } ]; } );
	const tops = some.flatMap( ( l ) => [ Math.max( ...l.map( ( c ) => c.s ) ) ] ).sort( ( a, b ) => a - b ), most = tops[ tops.length >> 1 ] || 1;
	const rows = some.map( ( l ) => l.map( ( c ) => ( { ...c, cost: 0.35 * dot( c.d, c.d ) / reach ** 2 - Math.min( 1.2, c.s / most ) } ) ).sort( ( a, b ) => a.cost - b.cost ).slice( 0, 90 ) );
	for ( let k = 1; k < rows.length; k ++ ) for ( const c of rows[ k ] ) { let least = Infinity; for ( const b of rows[ k - 1 ] ) { const d = sub( c.d, b.d ), t = b.cost + 1.6 * dot( d, d ) / reach ** 2; if ( t < least ) { least = t; c.from = b; } } c.cost += least; }
	const out = []; for ( let c = rows.at( - 1 ).reduce( ( a, b ) => a.cost < b.cost ? a : b ); c; c = c.from ) out.push( c.p ); return out.reverse();

};
const goes = ( v ) => { const w = warp( v ); return v[ 0 ] < 1e-6 ? [ 0, w[ 1 ], w[ 2 ] ] : w; }, wideEye = size( sub( warp( rim[ 4 ] ), warp( rim[ 0 ] ) ) ), wideMouth = size( sub( warp( upper.at( - 1 ) ), warp( upper[ 0 ] ) ) ), marks = {};
const line = ( name, list, reach, bend = 1 ) => ( reach ? along( list.map( ( v, i ) => ( { v: goes( v ), middle: v[ 0 ] < 1e-6, set: fixed[ `${ name }.${ i }` ] } ) ), reach, bend ) : list.map( ( v, i ) => fixed[ `${ name }.${ i }` ] ?? spot( B, B.tree.nearest( ...goes( v ) ) ) ) ).map( ( p, i ) => marks[ `${ name }.${ i }` ] = list[ i ][ 0 ] < 1e-6 ? [ 0, p[ 1 ], p[ 2 ] ] : p );
// ( the lips of a mouth that is shut meet in a crease )
const eye = line( 'eye', rim, 0.16 * wideEye ), up = line( 'upperLip', upper, ( told.lips ?? 0.2 ) * wideMouth, side.under ? 1 : - 1 ), low = line( 'lowerLip', lower, ( told.lips ?? 0.2 ) * wideMouth, side.under ? 1 : - 1 );
low[ low.length - 1 ] = marks[ `lowerLip.${ low.length - 1 }` ] = up.at( - 1 );
const nose = line( 'nose', like.places.nose, 0 ), nostril = line( 'nostril', like.places.nostril, 0 ), wideEar = ears && size( sub( warp( ears[ 1 ] ), warp( ears[ 3 ] ) ) ), ear = ears && side.tip ? line( 'ear', ears, 0.18 * wideEar ) : null;

// --- its joints
const joints = {}, neck = {}, skull = seen( side.skull );
Object.assign( joints, { nose: seen( side.nose ), jaw: goes( j.jaw ), chin: goes( j.chin ), ...ear ? { ear: goes( j.ear ?? mid( ears ) ), earTip: ear[ 2 ] } : {} } );
if ( only ) joints.nape = [ skull ]; else {

	// ( from above and from below, since between two seen places the line may leave a hollow back )
	const above = ( v ) => { const h = B.tree.met( [ 0.01 * HIGH, 1e4, v[ 2 ] ], [ 0, - 1, 0 ], 0, 2e4 ), l = B.tree.met( [ 0.01 * HIGH, - 1e4, v[ 2 ] ], [ 0, 1, 0 ], 0, 2e4 ); if ( ! h || ! l ) throw new Error( 'its back was not found' ); return [ 1e4 - h.far, l.far - 1e4 ]; };
	const root = seen( side.root ), croup = seen( side.croup ), a0 = j.nape[ 0 ], share = ( v ) => ( v[ 2 ] - j.croup[ 2 ] ) / ( a0[ 2 ] - j.croup[ 2 ] ), spineAt = ( v ) => { const s = share( v ), z = croup[ 2 ] + s * ( root[ 2 ] - croup[ 2 ] ), y = croup[ 1 ] + s * ( root[ 1 ] - croup[ 1 ] ), [ high, low ] = above( [ 0, y, z ] ), oldHigh = A.tree.met( [ 0.01 * HIGH, v[ 1 ], v[ 2 ] ], [ 0, 1, 0 ], 0, 1e4 )?.far ?? 0, oldLow = A.tree.met( [ 0.01 * HIGH, v[ 1 ], v[ 2 ] ], [ 0, - 1, 0 ], 0, 1e4 )?.far ?? 1; return [ 0, high - ( high - low ) * oldHigh / ( oldHigh + oldLow ), z ]; };
	joints.tail = side.tail.map( seen ); joints.croup = croup; joints.loin = side.loin ? seen( side.loin ) : spineAt( j.loin ); joints.back = side.back ? seen( side.back ) : spineAt( j.back );
	// ( along the neck, and square to it, as on the other )
	const frame = ( a, b ) => { const z = unit( sub( b, a ) ), l = size( sub( b, a ) ); return { z, y: [ 0, z[ 2 ], - z[ 1 ] ], l }; }, f = frame( a0, j.nape.at( - 1 ) ), g = frame( root, skull ), carried = ( v ) => { const d = sub( v, a0 ); return add( add( root, g.z, dot( d, f.z ) / f.l * g.l ), g.y, dot( d, f.y ) / f.l * g.l ); };
	joints.nape = [ root, ...j.nape.slice( 1, - 1 ).map( ( v ) => side.nape ? seen( side.nape ) : carried( v ) ), skull ];
	// ( and from there out to the skin )
	const outTo = ( o, v, w ) => { const d = sub( v, w ), way = unit( add( times( g.z, dot( d, f.z ) ), g.y, dot( d, f.y ) ) ), h = B.tree.met( [ 0.01 * HIGH, o[ 1 ], o[ 2 ] ], way, 0, 1e4 ); return h ? add( o, way, h.far ) : carried( v ); };
	neck.withers = outTo( root, like.neck.withers, a0 ); neck.breast = outTo( root, like.neck.breast, a0 ); neck.poll = outTo( skull, like.neck.poll, j.nape.at( - 1 ) ); neck.throat = outTo( skull, like.neck.throat, j.nape.at( - 1 ) );
	const wide = ( tree, v ) => tree.met( [ 1e4, v[ 1 ], v[ 2 ] ], [ - 1, 0, 0 ], 0, 1e4 );
	for ( const k of [ 'blade', 'shoulder', 'hip' ] ) { const v = seen( side[ k ] ), a = wide( A.tree, j[ k ] ), b = wide( B.tree, v ); v[ 0 ] = a && b ? j[ k ][ 0 ] / ( 1e4 - a.far ) * ( 1e4 - b.far ) : j[ k ][ 0 ]; if ( k === 'blade' ) v[ 0 ] = Math.min( v[ 0 ], 1.6 * j.blade[ 0 ] ); joints[ k ] = v; }
	for ( const k of [ 'elbow', 'wrist', 'knuckle', 'finger', 'knee', 'hock', 'ball', 'toe' ] ) { const v = seen( side[ k ] ), x = across( v ); if ( ! x ) { joints[ k ] = spot( B, B.tree.nearest( j[ k ][ 0 ], v[ 1 ], v[ 2 ] ) ); continue; } v[ 0 ] = [ 'elbow', 'knee' ].includes( k ) && x[ 1 ] < 0.4 * x[ 0 ] ? 0.72 * x[ 0 ] : ( x[ 0 ] + x[ 1 ] ) / 2; joints[ k ] = v; }
	for ( const k of [ 'elbow', 'knee' ] ) { const w = joints[ k === 'elbow' ? 'wrist' : 'hock' ][ 0 ], h = joints[ k === 'elbow' ? 'shoulder' : 'hip' ][ 0 ]; joints[ k ][ 0 ] = Math.max( Math.min( w, h ) * 0.9, Math.min( Math.max( w, h ) * 1.15, joints[ k ][ 0 ] ) ); }
	const L = joints; if ( Object.values( L ).flat( 2 ).some( ( v ) => ! Number.isFinite( v ) ) ) throw new Error( 'a joint was not found' );

}
for ( const [ k, v ] of Object.entries( fixed ) ) if ( joints[ k ] ) joints[ k ] = v; else if ( neck[ k ] ) neck[ k ] = v;
// ( lips that are drawn along one slit are a mouth that is shut )
const slit = low.reduce( ( all, v ) => all + Math.min( ...up.slice( 1 ).map( ( b, i ) => { const d = sub( b, up[ i ] ), t = Math.max( 0, Math.min( 1, dot( sub( v, up[ i ] ), d ) / ( dot( d, d ) || 1 ) ) ); return size( sub( sub( v, up[ i ] ), times( d, t ) ) ); } ) ), 0 ) / low.length < 0.04 * wideMouth;
const inside = side.under && ! slit ? { inside: { at: mouth(), within: [ 'upperLip', 'lowerLip' ] } } : {};
const cuts = told.beyond && { beyond: told.beyond.map( ( [ p, way ] ) => ( { at: seen( p ), way: unit( [ 0, way[ 1 ], way[ 0 ] ] ).map( ( v ) => Math.round( v * 1000 ) / 1000 ) } ) ) }, balls = told.away && { away: told.away.map( ( [ z, y, reach, x ] ) => { const v = seen( [ z, y ] ), a = across( v ); return { at: [ x !== undefined ? x * scaled : a ? ( a[ 0 ] + a[ 1 ] ) / 2 : 0, v[ 1 ], v[ 2 ] ], reach: reach * scaled }; } ) };
const table = { ...file, ...only ? { only: true } : {}, ridges: { upperLip: up, lowerLip: low }, ...inside, joints, ...only ? {} : { neck }, places: Object.fromEntries( Object.entries( { eye, nose, nostril, ...ear ? { ear } : {} } ).filter( ( [ k ] ) => ! told.without?.includes( k ) ) ), ...cuts, ...balls, ...also };

/** A place inside its mouth: the first from which nothing leads out but over the lips ( of a mouth that is a slit, what is nearest to its middle may be its skin ). */
function mouth() {

	const back = mid( [ upper.at( - 1 ), lower.at( - 1 ) ] ), front = mid( [ upper[ 0 ], lower[ 0 ] ] ), tried = [ goes( like.inside?.at ?? mid( [ upper[ 0 ], upper.at( - 1 ), lower[ 0 ] ] ) ) ];
	for ( const t of [ 0.5, 0.75, 0.3, 0.9, 1.1, 1.3 ] ) for ( const x of [ 0.1, 0.4, 0.7 ] ) for ( const y of [ 0, 0.06, - 0.06 ] ) tried.push( [ back[ 0 ] * x, front[ 1 ] + ( back[ 1 ] - front[ 1 ] ) * t + y * wideMouth, front[ 2 ] + ( back[ 2 ] - front[ 2 ] ) * t ] );
	for ( const v of tried ) { const at = round1( v ); try { if ( readBase( join( folder, file.file ), { ...file, ...only ? { only } : {}, ridges: { upperLip: up, lowerLip: low }, inside: { at, within: [ 'upperLip', 'lowerLip' ] } } ).inside.reduce( ( a, b ) => a + b, 0 ) > 30 ) return at; } catch { /* it leads out: the next */ } }
	throw new Error( 'its mouth is not closed off by its lips: a lip was not found, or it is no open mouth ( side.under )' );

}
const written = ( v, deep = 1 ) => {

	const pad = '\t'.repeat( deep );
	if ( Array.isArray( v ) ) return v.length ? `[ ${ v.map( ( w ) => written( w, 9 ) ).join( ', ' ) } ]` : '[]';
	if ( typeof v === 'string' ) return `'${ v.replaceAll( '\'', '\\\'' ) }'`;
	if ( typeof v === 'number' ) { const s = Object.is( v, - 0 ) ? 0 : v; return s < 0 ? `- ${ - s }` : `${ s }`; }
	if ( typeof v !== 'object' ) return String( v );
	const items = Object.entries( v ).map( ( [ k, w ] ) => `${ k }: ${ written( w, deep + 1 ) }` );
	return deep > 2 ? `{ ${ items.join( ', ' ) } }` : `{\n${ items.map( ( i ) => `${ pad }${ i },` ).join( '\n' ) }\n${ pad.slice( 1 ) }}`;

}, rounded = ( v, k ) => k === 'way' || k === 'near' ? v : Array.isArray( v ) ? v.map( ( w ) => rounded( w ) ) : typeof v === 'number' ? round1( v ) + 0 : v && typeof v === 'object' ? Object.fromEntries( Object.entries( v ).map( ( [ q, w ] ) => [ q, rounded( w, q ) ] ) ) : v;
if ( out ) writeFileSync( out, `${ ( told.about ?? [ `The ${ name }.` ] ).map( ( l ) => `// ${ l }` ).join( '\n' ) }\nexport default ${ written( rounded( table ) ) };\n` );
if ( marksTo ) writeFileSync( marksTo, JSON.stringify( { ...marks, ...Object.fromEntries( Object.entries( { ...joints, ...neck } ).flatMap( ( [ k, v ] ) => Array.isArray( v[ 0 ] ) ? v.map( ( w, i ) => [ `${ k }.${ i }`, w ] ) : [ [ k, v ] ] ) ) } ) );
const e = eyeOf( eye );
console.log( `${ name }: its eye at ${ e.at.map( ( v ) => v.toFixed( 0 ) ).join( ' ' ) } looks ${ e.out.map( ( v ) => v.toFixed( 2 ) ).join( ' ' ) }, ball ${ e.ball.toFixed( 1 ) }; the lids are ${ ( smooth( 1 ) * wideEye ).toFixed( 1 ) } wide, the mouth ${ wideMouth.toFixed( 0 ) } long` );
