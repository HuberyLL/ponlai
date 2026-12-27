// Lays the skin that all beasts on four legs share ( shared.mjs ) onto another sculpted or scanned animal, and keeps the shape it has then:
// lay.mjs <base> --from <folder> [--finest 0.006] [--posed]
//
// `bases/<base>.mjs` names the animal's file, its joints, its lips and the places that all of them have ( `places` ). First every bone's flesh of the
// shared skin is taken to the animal's bone and made as thick as the animal is there. Then the skin is drawn to the animal's by what both have by
// name, its lips, its lids, the rim of its ear and the line of its back and its belly, share by share along each, and by what lies nearest, both ways, in shorter and
// shorter waves: so a leg finds its leg first and a wrinkle its wrinkle last. What can hardly be seen ( the bottom of an ear, the cleft between two toes ) is followed the less. What the
// animal has behind its lips and its lids is not followed, nor what its table names `away`, nor its hooves, which are taken as they are ( feet.mjs ); the inside of the shared skin's mouth goes along
// with its lips. A mouth that was sculpted open is shut at the end.
//
// Of a statue the head alone may be of use ( `only`; what lies past one of the planes `beyond` is not followed, and ears that its table does not name are the shared skin's own ): the rest is the shared
// skin then, as large as that head asks for and turned as it is, and the shape is kept as it lies on the shared skin's own neck.
//
// Out comes <folder>/shapes/<base>.shape: the shared skin's points on that animal, its shoulder as high as in every other shape, with its joints and its
// lids. It is made of a downloaded model and stays out of git as that does.
//
// `--posed` keeps the shape as it is before the first wave, for a look at where a fold comes from.
//
// Printed after each wave: how far the two skins lie apart, in hundredths of the shoulder's height, how much the skin was squeezed, how many triangles were turned over.
// GPU lock and browser: neither. Cost: about two minutes.
import '../../../tools/kit/qos.mjs';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { normalsOf } from '../../../packages/render/creature/Skin.ts';
import { add, cross, dot, size, squareTo, sub, times, unit } from '../../../packages/render/creature/Vec.ts';
import { alike } from './alike.mjs';
import { readBase } from './base.mjs';
import { fourLegged } from './joints.mjs';
import { treeOf } from './near.mjs';
import { FEET, HIGH, SHARED, cutOff, downFrom, eyeOf, frameOf, lined, rimOf, sharedSkin } from './shared.mjs';
import { healed } from './heal.mjs';
import { meet, shut } from './shut.mjs';
import { edgesOf, solve } from './springs.mjs';
import { placesOf, stretch } from './stretch.mjs';

const args = process.argv.slice( 2 ), option = ( name, or ) => { const i = args.indexOf( name ); if ( i < 0 ) { if ( or === undefined ) throw new Error( `${ name } is missing; the manual is this file's header` ); return or; } return args.splice( i, 2 )[ 1 ]; };
const folder = option( '--from' ), finest = Number( option( '--finest', 0.006 ) ), posedOnly = args.includes( '--posed' ) && !! args.splice( args.indexOf( '--posed' ), 1 ), [ name ] = args, table = new URL( `./bases/${ name }.mjs`, import.meta.url );
if ( ! name || ! existsSync( table ) ) throw new Error( `no table for '${ name }' in bases/` );
const began = Date.now(), say = ( ...a ) => console.log( `${ ( ( Date.now() - began ) / 1000 ).toFixed( 0 ).padStart( 4 ) } s `, ...a );
const { default: told } = await import( table ), at = ( P, i ) => [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ], mirror = ( v ) => [ - v[ 0 ], v[ 1 ], v[ 2 ] ], smooth = ( t ) => { const x = Math.max( 0, Math.min( 1, t ) ); return x * x * ( 3 - 2 * x ); };

const S = sharedSkin( folder ), { I, n } = S, alone = told.only && onHead( told ), own = alone ? alone.own : told, high = alone ? alone.go.size * HIGH : own.joints.blade[ 1 ], whole = high / HIGH, rims = [ SHARED, own ].map( ( b ) => b.places.eye ?? rimOf( b.eye ) ), eyes = rims.map( eyeOf );
// ( an eye's bone goes from the ball's middle the way it looks )
let joints = { ...own.joints, eye: eyes[ 1 ].at, look: add( eyes[ 1 ].at, eyes[ 1 ].out, eyes[ 1 ].ball ) };
say( 'the shared skin:', n, 'points' );

/** The table of a head as that of a whole animal: what it does not name is the shared skin's, brought to it as the two heads lie to each other. */
function onHead( head ) {

	const named = ( b ) => { const { at } = eyeOf( b.places.eye ?? rimOf( b.eye ) ), { nose, jaw, chin, nape, ear } = b.joints; return [ nose, jaw, chin, nape.at( - 1 ), at, mirror( at ), ...head.joints.ear ? [ ear, mirror( ear ) ] : [] ]; }, go = alike( named( SHARED ), named( head ) );
	const moved = ( v ) => Array.isArray( v[ 0 ] ) ? v.map( moved ) : v[ 0 ] ? go( v ) : [ 0, ...go( v ).slice( 1 ) ], all = ( list ) => Object.fromEntries( Object.entries( list ).map( ( [ k, v ] ) => [ k, moved( v ) ] ) ), rest = all( SHARED.joints );
	return { go, own: { paws: false, ...head, joints: { ...rest, ...head.joints, nape: [ ...rest.nape.slice( 0, - 1 ), head.joints.nape.at( - 1 ) ] }, neck: all( SHARED.neck ), places: { ...head.places, ear: head.places.ear ?? moved( SHARED.places.ear ) } } };

}

/** What is kept of a shape: its places at the size all of them have, and what lies in it; those of a head alone as they lie on the shared skin's neck. */
function keep( P ) {

	const s = HIGH / high, o = alone ? alone.go( [ 0, 0, 0 ] ) : [ 0, 0, 0 ], back = ( v ) => { if ( ! alone ) return times( v, s ); const d = times( sub( v, o ), s ), T = alone.go.turn; return [ 0, 1, 2 ].map( ( c ) => T[ 0 ][ c ] * d[ 0 ] + T[ 1 ][ c ] * d[ 1 ] + T[ 2 ][ c ] * d[ 2 ] ); }, sized = ( v ) => Array.isArray( v[ 0 ] ) ? v.map( sized ) : back( v ), all = ( list ) => Object.fromEntries( Object.entries( list ).map( ( [ k, v ] ) => [ k, sized( v ) ] ) );
	const head = Buffer.from( JSON.stringify( { name, credit: own.credit, points: n, joints: all( joints ), neck: all( own.neck ), rim: sized( rims[ 1 ] ) } ) ), room = Buffer.alloc( 4 + ( 4 - head.length % 4 ) % 4, ' ' );
	room.writeUInt32LE( head.length + room.length - 4 );
	mkdirSync( join( folder, 'shapes' ), { recursive: true } );
	writeFileSync( join( folder, 'shapes', `${ name }.shape` ), Buffer.concat( [ room.subarray( 0, 4 ), head, room.subarray( 4 ), Buffer.from( Float32Array.from( Array.from( { length: n }, ( _, i ) => back( at( P, i ) ) ).flat() ).buffer ) ] ) );
	say( `shapes/${ name }.shape` );

}
if ( own === SHARED ) { keep( S.P ); process.exit(); }

// --- the animal, and what of it is followed
const T = readBase( join( folder, own.file ), lined( own ) ), gone = Uint8Array.from( T.inside ), lids = rims.map( lidsOf ), bonesT = fourLegged( joints, S.bones.filter( ( b ) => b.name.startsWith( 'tail' ) ).length );
{
	// ( behind the lids: what hangs together there without crossing their edge, begun with what is seen from the ball's middle through it )
	const e = eyes[ 1 ], f = frameOf( e.at, add( e.at, e.out ), e.across ), seen = ( v ) => { const d = sub( v, e.at ), z = dot( d, f.z ); return [ Math.atan2( dot( d, f.x ), z ), Math.atan2( dot( d, f.y ), z ) ]; }, loop = lids[ 1 ].flatMap( ( arc ) => [ 0, 0.25, 0.5, 0.75 ].map( ( t ) => seen( arc( t ) ) ) ), first = [];
	for ( let i = 0; i < T.n; i ++ ) {

		const v = at( T.P, i );
		if ( own.away?.some( ( a ) => size( sub( v, a.at ) ) < a.reach ) || own.beyond?.some( ( b ) => dot( sub( v, b.at ), b.way ) > 0 ) ) gone[ i ] = 1;
		if ( size( sub( v, e.at ) ) > 1.3 * e.lid || dot( sub( v, e.at ), f.z ) < 0 ) continue;
		const [ x, y ] = seen( v ); let odd = false;
		for ( let k = 0, j = loop.length - 1; k < loop.length; j = k ++ ) if ( loop[ k ][ 1 ] > y !== loop[ j ][ 1 ] > y && x < ( loop[ j ][ 0 ] - loop[ k ][ 0 ] ) * ( y - loop[ k ][ 1 ] ) / ( loop[ j ][ 1 ] - loop[ k ][ 1 ] ) + loop[ k ][ 0 ] ) odd = ! odd;
		if ( odd ) first.push( i );

	}
	// ( where the lids' edge cuts nothing off, there is a clean hole, or only what is seen through the lids is left out )
	const behind = cutOff( T, Array.from( { length: 8 }, ( _, k ) => T.ridges[ `lid${ k }` ] ?? [] ).flat(), e.at, 3 * e.lid );
	( behind.length ? behind : first ).forEach( ( i ) => { gone[ i ] = 1; } );
	say( `behind its lids: ${ behind.length } points cut off by their edge, ${ first.length } seen through it` );
	// ( a foot that is not laid, and a leg from its last joint but one )
	if ( own.hooves || own.paws === false ) for ( const foot of Object.values( FEET ) ) { const b = bonesT.find( ( q ) => q.name === foot.bone ), d = sub( b.to, b.from ); downFrom( T.P, bonesT, foot, ( i ) => size( sub( at( T.P, i ), add( b.from, d, 0.9 ) ) ) < 0.5 * high ).forEach( ( v, i ) => { if ( v > 0.14 ) gone[ i ] = 1; } ); }

}
const outsideOf = ( I, gone ) => Array.from( { length: I.length / 3 }, ( _, t ) => t ).filter( ( t ) => ! gone[ I[ t * 3 ] ] && ! gone[ I[ t * 3 + 1 ] ] && ! gone[ I[ t * 3 + 2 ] ] ), areaOf = ( P, I ) => { const area = new Float64Array( P.length / 3 ); for ( let t = 0; t < I.length; t += 3 ) { const [ a, b, c ] = [ 0, 1, 2 ].map( ( k ) => at( P, I[ t + k ] ) ), s = size( cross( sub( b, a ), sub( c, a ) ) ) / 6; for ( let k = 0; k < 3; k ++ ) area[ I[ t + k ] ] += s; } return area; };
// ( the shared skin without the inside of its mouth, and without its paws where the animal has other feet, as a skin of its own )
const aside = Uint8Array.from( S.inside, ( v, i ) => v || own.hooves || own.paws === false ? Number( v || S.down.fore[ i ] > 0.08 || S.down.hind[ i ] > 0.08 ) : 0 ), kept = outsideOf( I, aside ), of = new Int32Array( n ).fill( - 1 ), from = [], J = Uint32Array.from( kept.flatMap( ( t ) => [ 0, 1, 2 ].map( ( k ) => { const i = I[ t * 3 + k ]; if ( of[ i ] < 0 ) { of[ i ] = from.length; from.push( i ); } return of[ i ]; } ) ) ), m = from.length, only = ( list ) => Float64Array.from( from.flatMap( ( i ) => at( list, i ) ) ), outer = only( S.P ), outerN = normalsOf( outer, J ), middle = Uint8Array.from( from, ( i ) => S.middle[ i ] );
const openT = outsideOf( T.I, gone ), treeT = treeOf( T.P, T.I, openT ), treeS = treeOf( outer, J ), areaT = areaOf( T.P, T.I ), areaS = areaOf( outer, J );
say( `${ name }: ${ T.n } points in the half, ${ gone.reduce( ( s, v ) => s + v, 0 ) } of them not followed; its eye at ${ eyes[ 1 ].at.map( ( v ) => v.toFixed( 1 ) ).join( ' ' ) }, ball ${ eyes[ 1 ].ball.toFixed( 1 ) }` );

/** The edge of the lids as eight arcs between the places named on it, each a curve from 0 to 1; its two corners stay sharp. */
function lidsOf( rim ) {

	const line = ( p ) => { const q = [ sub( times( p[ 0 ], 2 ), p[ 1 ] ), ...p, sub( times( p.at( - 1 ), 2 ), p.at( - 2 ) ) ]; return p.slice( 1 ).map( ( _, i ) => ( t ) => { const [ a, b, c, d ] = q.slice( i, i + 4 ); return [ 0, 1, 2 ].map( ( k ) => 0.5 * ( 2 * b[ k ] + ( c[ k ] - a[ k ] ) * t + ( 2 * a[ k ] - 5 * b[ k ] + 4 * c[ k ] - d[ k ] ) * t * t + ( 3 * b[ k ] - a[ k ] - 3 * c[ k ] + d[ k ] ) * t ** 3 ) ); } ); };
	return [ ...line( rim.slice( 0, 5 ) ), ...line( [ ...rim.slice( 4 ), rim[ 0 ] ] ) ];

}

/** How open each point lies: how many of the ways out from it meet nothing near by. */
function openly( P, I, N, tree, h ) {

	const ways = Array.from( { length: 16 }, ( _, k ) => { const z = Math.sqrt( 1 - ( k + 0.5 ) / 16 ), r = Math.sqrt( 1 - z * z ), a = k * 2.39996; return [ r * Math.cos( a ), r * Math.sin( a ), z ]; } ), out = new Float64Array( P.length / 3 );
	for ( let i = 0; i < out.length; i ++ ) { const z = at( N, i ), x = unit( squareTo( Math.abs( z[ 0 ] ) < 0.8 ? [ 1, 0, 0 ] : [ 0, 1, 0 ], z ) ), y = cross( z, x ), o = add( at( P, i ), z, 0.002 * h ); let free = 0; for ( const w of ways ) if ( ! tree.met( o, add( add( times( x, w[ 0 ] ), y, w[ 1 ] ), z, w[ 2 ] ), 0, 0.1 * h ) ) free ++; out[ i ] = smooth( ( free / 16 - 0.08 ) / 0.4 ); }
	return out;

}
const openS = openly( outer, J, outerN, treeOf( S.P, I ), HIGH ), openTo = openly( T.P, T.I, T.N, treeOf( T.P, T.I ), high );

// ( the shared skin's lids turn in behind their edge: that goes along with them )
for ( const i of cutOff( S, Array.from( { length: 8 }, ( _, k ) => S.ridges[ `lid${ k }` ] ).flat(), eyes[ 0 ].at, 3 * eyes[ 0 ].lid ) ) openS[ of[ i ] ] = 0;

// --- first pose: every bone's flesh taken to the other's bone, as thick there as the other's is
const side = ( base, b ) => b.name === 'ear' ? sub( base.places.ear[ 3 ], base.places.ear[ 1 ] ) : undefined, framesOf = ( base, bones ) => new Map( bones.map( ( b ) => [ b.name, frameOf( b.from, b.to, side( base, b ) ) ] ) ), frames = [ framesOf( SHARED, S.bones ), framesOf( own, bonesT ) ];
const STEPS = [ 0.1, 0.3, 0.5, 0.7, 0.9 ], WAYS = 12;
/** How far along the animal's bone lies what lies so far along the shared skin's, and how much it is stretched there. A face is not longer everywhere alike: its ears, its eyes and its nose each lie where they do on the animal, and so does the corner of the mouth on the jaw. */
const longer = new Map( S.bones.map( ( { name: b } ) => {

	const [ f, g ] = frames.map( ( q ) => q.get( b ) ), named = { head: ( base, e ) => [ times( add( base.places.ear[ 0 ], base.places.ear[ 4 ] ), 0.5 ), e.at ], jaw: ( base ) => [ ( base.ridges.lowerLip ?? base.ridges.lower ).at( - 1 ) ] }[ b ], on = ( f, v ) => dot( sub( v, f.o ), f.z );
	const knots = [ [ 0, 0 ], ...named ? ( ( x, y ) => x.map( ( v, i ) => [ on( f, v ), on( g, y[ i ] ) ] ) )( named( SHARED, eyes[ 0 ] ), named( own, eyes[ 1 ] ) ) : [], [ f.long, g.long ] ].sort( ( x, y ) => x[ 0 ] - y[ 0 ] ).filter( ( k, i, all ) => ! i || i === all.length - 1 || k[ 0 ] > 0.06 * f.long && k[ 0 ] < 0.94 * f.long && k[ 1 ] > 0.06 * g.long && k[ 1 ] < 0.94 * g.long );
	if ( knots.some( ( k, i ) => i && k[ 1 ] <= knots[ i - 1 ][ 1 ] ) ) throw new Error( `along its ${ b } the named places come in another order than on the shared skin` );
	// ( a curve through them that never turns back: Fritsch and Carlson, Monotone piecewise cubic interpolation, 1980 )
	const d = knots.slice( 1 ).map( ( k, i ) => ( k[ 1 ] - knots[ i ][ 1 ] ) / ( k[ 0 ] - knots[ i ][ 0 ] ) ), m = knots.map( ( _, i ) => i === 0 ? d[ 0 ] : i === knots.length - 1 ? d.at( - 1 ) : 2 * d[ i - 1 ] * d[ i ] / ( d[ i - 1 ] + d[ i ] ) );
	return [ b, ( z ) => {

		if ( z <= knots[ 0 ][ 0 ] ) return [ knots[ 0 ][ 1 ] + m[ 0 ] * ( z - knots[ 0 ][ 0 ] ), m[ 0 ] ];
		if ( z >= knots.at( - 1 )[ 0 ] ) return [ knots.at( - 1 )[ 1 ] + m.at( - 1 ) * ( z - knots.at( - 1 )[ 0 ] ), m.at( - 1 ) ];
		let i = 0; while ( knots[ i + 1 ][ 0 ] < z ) i ++;
		const h = knots[ i + 1 ][ 0 ] - knots[ i ][ 0 ], t = ( z - knots[ i ][ 0 ] ) / h, [ p, q ] = [ knots[ i ][ 1 ], knots[ i + 1 ][ 1 ] ];
		return [ p * ( 1 + 2 * t ) * ( 1 - t ) ** 2 + h * m[ i ] * t * ( 1 - t ) ** 2 + q * t * t * ( 3 - 2 * t ) + h * m[ i + 1 ] * t * t * ( t - 1 ), ( 6 * ( q - p ) * t * ( 1 - t ) / h ) + m[ i ] * ( 1 - t ) * ( 1 - 3 * t ) + m[ i + 1 ] * t * ( 3 * t - 2 ) ];

	} ];

} ) );
/** How much thicker the animal is than the shared skin round a bone, at a few places along it and all round: by how far the skin lies from the bone, looking out from it. Where one of the two has none there, what is beside it counts. */
const thicker = new Map( S.bones.map( ( { name: b } ) => {

	const both = [ [ treeS, frames[ 0 ].get( b ), HIGH ], [ treeT, frames[ 1 ].get( b ), high ] ], inMiddle = both.every( ( [ , f, h ] ) => Math.abs( f.o[ 0 ] ) + Math.abs( f.z[ 0 ] ) < 1e-3 * h );
	let table = STEPS.map( ( s ) => Array.from( { length: WAYS }, ( _, q ) => {

		// ( beside a head that is alone there is nothing to measure by )
		if ( alone && ! /^(head|jaw|ear|eye)/.test( b ) ) return whole;
		const a = q * 2 * Math.PI / WAYS, far = both.map( ( [ tree, f, h ], side ) => { const z = s * both[ 0 ][ 1 ].long, o = add( f.o, f.z, side ? longer.get( b )( z )[ 0 ] : z ), d = add( times( f.x, Math.cos( a ) ), f.y, Math.sin( a ) ); if ( inMiddle ) d[ 0 ] = Math.abs( d[ 0 ] ); else if ( d[ 0 ] < - 0.5 && o[ 0 ] < 0.02 * h ) return null; return tree.met( [ Math.max( o[ 0 ], 0.004 * h ), o[ 1 ], o[ 2 ] ], d, 0, 0.5 * h )?.far; } );
		return far[ 0 ] && far[ 1 ] ? Math.max( 0.25 * whole, Math.min( 4.5 * whole, far[ 1 ] / far[ 0 ] ) ) : null;

	} ) );
	const seen = table.flat().filter( ( v ) => v !== null ).sort( ( x, y ) => x - y ), most = seen.length ? seen[ seen.length >> 1 ] : whole;
	// ( one way that looks past an edge says nothing: the middle one of three )
	const turnOf = ( row, q ) => row[ ( q + WAYS ) % WAYS ], mid = ( v ) => v.sort( ( x, y ) => x - y )[ 1 ];
	for ( let k = 0; k < 6; k ++ ) table = table.map( ( row, i ) => row.map( ( v, q ) => { if ( v !== null ) return v; const near = [ turnOf( row, q - 1 ), turnOf( row, q + 1 ), table[ i - 1 ]?.[ q ], table[ i + 1 ]?.[ q ] ].filter( ( w ) => w !== null && w !== undefined ); return near.length ? near.reduce( ( s, w ) => s + w, 0 ) / near.length : null; } ) );
	table = table.map( ( row ) => row.map( ( v ) => v ?? most ) );
	table = table.map( ( row ) => row.map( ( v, q ) => mid( [ turnOf( row, q - 1 ), v, turnOf( row, q + 1 ) ] ) ) );
	for ( let k = 0; k < 2; k ++ ) table = table.map( ( row, i ) => row.map( ( v, q ) => 0.4 * v + 0.15 * ( turnOf( row, q - 1 ) + turnOf( row, q + 1 ) + ( table[ i - 1 ] ?? row )[ q ] + ( table[ i + 1 ] ?? row )[ q ] ) ) );
	return [ b, table ];

} ) );
// ( it passes evenly from each bone of a chain to the next; the pelvis looks back, so its places run the other way round )
for ( const chain of [ [ 'pelvis', 'loin', 'back', 'chest', 'neck1', 'neck2', 'neck3', 'neck4', 'head' ], [ 'scapula', 'humerus', 'radius', 'hand' ], [ 'femur', 'tibia', 'foot' ] ] ) {

	const turned = ( table ) => table.toReversed().map( ( row ) => row.map( ( _, q ) => row[ ( WAYS - q ) % WAYS ] ) ), read = ( b ) => b === 'pelvis' ? turned( thicker.get( b ) ) : thicker.get( b );
	let rows = chain.flatMap( read );
	for ( let k = 0; k < 4; k ++ ) rows = rows.map( ( row, i ) => row.map( ( v, q ) => 0.5 * v + 0.25 * ( ( rows[ i - 1 ] ?? row )[ q ] + ( rows[ i + 1 ] ?? row )[ q ] ) ) );
	chain.forEach( ( b, i ) => { const table = rows.slice( i * STEPS.length, ( i + 1 ) * STEPS.length ); thicker.set( b, b === 'pelvis' ? turned( table ) : table ); } );

}
for ( const b of [ 'jaw', 'eye' ] ) { const by = thicker.get( 'head' ).flat(); thicker.set( b, STEPS.map( () => Array( WAYS ).fill( by.reduce( ( s, v ) => s + v, 0 ) / by.length ) ) ); }
{ const wide = [ SHARED, own ].map( ( b ) => size( sub( b.places.ear[ 3 ], b.places.ear[ 1 ] ) ) ); thicker.set( 'ear', STEPS.map( () => Array( WAYS ).fill( wide[ 1 ] / wide[ 0 ] ) ) ); }
const lineOn = ( skin, k ) => skin.ridges[ `${ k }Lip` ] ?? skin.ridges[ k ];
const edgesS = edgesOf( S.P, I ), areaWhole = areaOf( S.P, I );
/**
 * Where the shared skin's points come to lie as its bones are taken to the animal's. Each stretch of skin is turned and stretched as its bones are, and all of it joined
 * together again: so it folds in no joint, where what the bones carry would overlap. Where they agree, it lies where they carry it.
 */
const posedBy = ( frames ) => {

	const go = new Map( S.bones.map( ( { name: b } ) => { const [ a, c ] = frames.map( ( f ) => f.get( b ) ), table = thicker.get( b ), on = longer.get( b ); return [ b, ( v ) => {

		const q = sub( v, a.o ), x = dot( q, a.x ), y = dot( q, a.y ), z = dot( q, a.z ), s = Math.max( 0, Math.min( STEPS.length - 1, ( z / a.long - STEPS[ 0 ] ) / ( STEPS[ 1 ] - STEPS[ 0 ] ) ) ), i = Math.min( STEPS.length - 2, Math.floor( s ) ), w = ( Math.atan2( y, x ) / 2 / Math.PI + 1 ) % 1 * WAYS, j = Math.floor( w ) % WAYS, f = w - Math.floor( w ), row = ( r ) => table[ r ][ j ] * ( 1 - f ) + table[ r ][ ( j + 1 ) % WAYS ] * f, g = row( i ) * ( 1 - s + i ) + row( i + 1 ) * ( s - i ), [ far, l ] = on( z );
		return [ add( add( add( c.o, c.x, x * g ), c.y, y * g ), c.z, far ), [ 0, 1, 2 ].flatMap( ( r ) => [ 0, 1, 2 ].map( ( k ) => g * ( c.x[ r ] * a.x[ k ] + c.y[ r ] * a.y[ k ] ) + l * c.z[ r ] * a.z[ k ] ) ) ];

	} ]; } ) ), hung = S.names.map( ( b ) => [ go.get( b.replace( /\.[LR]$/, '' ) ), b.endsWith( '.R' ) ] ), out = new Float64Array( n * 3 ), M = new Float64Array( n * 9 ), FLIP = [ 1, - 1, - 1, - 1, 1, 1, - 1, 1, 1 ];
	for ( let i = 0; i < n; i ++ ) {

		const v = at( S.P, i ); let sum = [ 0, 0, 0 ];
		hung.forEach( ( [ f, right ], k ) => { const w = S.each[ k ][ i ]; if ( ! w ) return; const [ p, turned ] = f( right ? mirror( v ) : v ); sum = add( sum, right ? mirror( p ) : p, w ); for ( let c = 0; c < 9; c ++ ) M[ i * 9 + c ] += w * turned[ c ] * ( right ? FLIP[ c ] : 1 ); } );
		if ( S.middle[ i ] ) sum[ 0 ] = 0;
		out.set( sum, i * 3 );

	}
	const { a, b, w } = edgesS, goal = new Float64Array( a.length * 3 ), off = new Float64Array( n ), all = new Float64Array( n );
	for ( let e = 0; e < a.length; e ++ ) {

		const i = a[ e ], j = b[ e ], v = sub( at( S.P, j ), at( S.P, i ) ), g = [ 0, 3, 6 ].map( ( r ) => ( ( M[ i * 9 + r ] + M[ j * 9 + r ] ) * v[ 0 ] + ( M[ i * 9 + r + 1 ] + M[ j * 9 + r + 1 ] ) * v[ 1 ] + ( M[ i * 9 + r + 2 ] + M[ j * 9 + r + 2 ] ) * v[ 2 ] ) / 2 ), miss = size( sub( sub( at( out, j ), at( out, i ) ), g ) );
		goal.set( g, e * 3 );
		for ( const k of [ i, j ] ) { off[ k ] += miss; all[ k ] += size( g ); }

	}
	const hold = Float64Array.from( { length: n }, ( _, i ) => ( 1 - smooth( off[ i ] / all[ i ] / 0.4 ) ) * areaWhole[ i ] / ( 0.05 * HIGH ) ** 2 + 1e-9 ), joined = new Float64Array( n * 3 );
	for ( let c = 0; c < 3; c ++ ) {

		const D = hold.slice(), r = new Float64Array( n ), x = new Float64Array( n );
		for ( let i = 0; i < n; i ++ ) { x[ i ] = out[ i * 3 + c ]; if ( c === 0 && S.middle[ i ] ) D[ i ] = 1e6; r[ i ] = D[ i ] * x[ i ]; }
		for ( let e = 0; e < a.length; e ++ ) { const v = w[ e ] * goal[ e * 3 + c ]; r[ a[ e ] ] -= v; r[ b[ e ] ] += v; }
		solve( D, a, b, w, r, x, 1e-6 );
		for ( let i = 0; i < n; i ++ ) joined[ i * 3 + c ] = c === 0 && S.middle[ i ] ? 0 : x[ i ];

	}
	return joined;

};
const posed = posedBy( frames );

/** The line where a half skin meets its mirror: for each point on it the points next to it. */
const outline = ( P, I, middle ) => { const many = new Map(), next = new Map(), n = P.length / 3; for ( let t = 0; t < I.length; t += 3 ) for ( let k = 0; k < 3; k ++ ) { const a = I[ t + k ], b = I[ t + ( k + 1 ) % 3 ]; if ( middle[ a ] && middle[ b ] ) { const key = Math.min( a, b ) * n + Math.max( a, b ); many.set( key, ( many.get( key ) ?? 0 ) + 1 ); } } for ( const [ key, c ] of many ) if ( c === 1 ) { const a = Math.floor( key / n ), b = key % n; for ( const [ i, j ] of [ [ a, b ], [ b, a ] ] ) next.set( i, [ ...next.get( i ) ?? [], j ] ); } return next; };
const outlines = [ outline( outer, J, middle ), outline( T.P, T.I, T.middle ) ];

// --- what both have by name: places and lines on the shared skin, and where each goes
const marks = [], big = high * high * 0.002, spot = ( P, I, h ) => [ 0, 1, 2 ].map( ( c ) => h.of.reduce( ( s, o, k ) => s + o * P[ I[ h.t * 3 + k ] * 3 + c ], 0 ) );
// ( `last`: it holds to the end; else only until the skins lie near each other )
const pin = ( corners, of, to, w, last ) => marks.push( { corners, of, to, area: big * w, last } ), mark = ( a, b, w = 1, last = false ) => { const h = treeS.nearest( ...a ); pin( [ 0, 1, 2 ].map( ( c ) => J[ h.t * 3 + c ] ), h.of, spot( T.P, T.I, treeT.nearest( ...b ) ), w, last ); };
/** Two lines along the two skins, each a way from point to point, tied share by share. */
const tie = ( a, b, step, w, last ) => {

	const run = ( P ) => { const s = [ 0 ]; for ( let i = 1; i < P.length; i ++ ) s.push( s[ i - 1 ] + size( sub( P[ i ], P[ i - 1 ] ) ) ); return s; }, A = a.map( ( i ) => at( outer, i ) ), s = run( A );
	let B = b.map( ( i ) => at( T.P, i ) );
	// ( the way along the edges goes in little steps to and fro )
	for ( let k = 0; k < 3; k ++ ) B = B.map( ( v, i ) => i && i < B.length - 1 ? add( times( v, 0.5 ), add( B[ i - 1 ], B[ i + 1 ] ), 0.25 ) : v );
	const t = run( B ), many = Math.max( 1, Math.round( t.at( - 1 ) / ( step * high ) ) ), find = ( run, g ) => { let i = 0; while ( i < run.length - 2 && run[ i + 1 ] < g ) i ++; return [ i, Math.max( 0, Math.min( 1, ( g - run[ i ] ) / ( run[ i + 1 ] - run[ i ] || 1 ) ) ) ]; };
	for ( let k = 0; k <= many; k ++ ) { const [ i, f ] = find( s, k / many * s.at( - 1 ) ), [ j, g ] = find( t, k / many * t.at( - 1 ) ); pin( [ a[ i ], a[ i + 1 ], a[ i + 1 ] ], [ 1 - f, f, 0 ], add( B[ j ], sub( B[ j + 1 ], B[ j ] ), g ), w, last ); }
	// ( where each point of the first line goes; on one that is held every point is told, however close they stand, or it goes astray )
	const goes = a.map( ( _, i ) => { const [ j, g ] = find( t, s[ i ] / s.at( - 1 ) * t.at( - 1 ) ); return add( B[ j ], sub( B[ j + 1 ], B[ j ] ), g ); } );
	if ( last ) a.forEach( ( i, k ) => pin( [ i, i, i ], [ 1, 0, 0 ], goes[ k ], w / 4, true ) );
	return goes;

};
const outward = ( list ) => list.map( ( i ) => of[ i ] );
for ( const k of own.hooves || own.paws === false ? [] : [ 'finger', 'toe' ] ) mark( SHARED.joints[ k ], own.joints[ k ] );
for ( const k of [ 'nose', 'nostril' ] ) SHARED.places[ k ].forEach( ( v, i ) => { const to = own.places[ k ]?.[ i ]; if ( to ) mark( v, to, 0.3, true ); } );
for ( const k of told.places?.ear || ! alone ? [ 'ear0', 'ear1', 'ear2', 'ear3' ] : [] ) tie( outward( lineOn( S, k ) ), lineOn( T, k ), 0.012, 0.15, true );
const [ upper, lower ] = [ 'upper', 'lower' ].map( ( k ) => outward( lineOn( S, k ) ) ), ajar = size( sub( ...[ 'upper', 'lower' ].map( ( k ) => at( T.P, lineOn( T, k )[ 0 ] ) ) ) ) > 0.03 * high;
{
	// the lips; those of a mouth that is shut lie along one line, so the lower one goes where the upper one does, as it lies to it on the shared skin
	const lies = tie( upper, lineOn( T, 'upper' ), 0.012, 0.3, true ), [ a, c ] = frames.map( ( f ) => f.get( 'head' ) ), wide = thicker.get( 'head' ).flat().reduce( ( s, v ) => s + v, 0 ) / STEPS.length / WAYS;
	if ( ajar ) tie( lower, lineOn( T, 'lower' ), 0.012, 0.3, true );
	else for ( const i of new Set( lower ) ) { const v = at( outer, i ), k = upper.reduce( ( best, j, q ) => size( sub( at( outer, j ), v ) ) < size( sub( at( outer, upper[ best ] ), v ) ) ? q : best, 0 ), d = sub( v, at( outer, upper[ k ] ) ); if ( i !== upper[ k ] ) pin( [ i, i, i ], [ 1, 0, 0 ], add( add( add( lies[ k ], c.x, wide * dot( d, a.x ) ), c.y, wide * dot( d, a.y ) ), c.z, wide * dot( d, a.z ) ), 0.05, true ); }
}
{
	// the middle line of the head, over the nose to the skull and under the chin to the throat, and that of the tail to its tip; in between the skin finds its way by what lies nearest
	const way = ( next, a, b ) => { const from = new Map( [ [ a, - 1 ] ] ), open = [ a ]; for ( let k = 0; k < open.length && ! from.has( b ); k ++ ) for ( const j of next.get( open[ k ] ) ) if ( ! from.has( j ) ) { from.set( j, open[ k ] ); open.push( j ); } if ( ! from.has( b ) ) return null; const out = []; for ( let i = b; i >= 0; i = from.get( i ) ) out.push( i ); return out.reverse(); };
	const stops = [ [ SHARED, outer, J, middle, treeS, outward( lineOn( S, 'upper' ) ), outward( lineOn( S, 'lower' ) ) ], [ own, T.P, T.I, T.middle, treeOf( T.P, T.I ), lineOn( T, 'upper' ), lineOn( T, 'lower' ) ] ].map( ( [ base, P, I, middle, tree, upper, lower ] ) => {

		const next = outlines[ base === own ? 1 : 0 ], ids = [ ...next.keys() ], near = ( v ) => ids.reduce( ( best, i ) => { const d = size( sub( at( P, i ), v ) ); return d < best[ 1 ] ? [ i, d ] : best; }, [ - 1, Infinity ] )[ 0 ], j = base.joints, ray = ( v, d ) => near( add( [ 0, v[ 1 ], v[ 2 ] ], d, tree.met( [ 0.004 * j.blade[ 1 ], v[ 1 ], v[ 2 ] ], d, 0, Infinity )?.far ?? 0 ) ), root = j.tail[ 0 ], skull = j.nape.at( - 1 ), end = near( j.tail.at( - 1 ) ), square = ( a, b, c ) => { const way = unit( add( unit( sub( a, b ) ), unit( sub( b, c ) ) ) ); return unit( [ 0, way[ 2 ], - way[ 1 ] ] ); }, over = square( j.nose, skull, j.nape.at( - 2 ) ), behind = square( j.croup, root, j.tail[ 1 ] );
		const nose = [ near( at( P, upper[ 0 ] ) ), ...[ 2, 1, 0 ].map( ( k ) => near( base.places.nose[ k ] ) ) ], chin = [ near( at( P, lower[ 0 ] ) ), near( add( j.chin, base === SHARED || ! alone ? [ 0, - 1, 0 ] : alone.go.turn.map( ( r ) => - r[ 1 ] ), 0.03 * ( base === SHARED ? HIGH : high ) ) ) ];
		if ( alone ) return { next, top: [ nose ], under: [ chin ] };
		return { next, top: [ [ ...nose, ray( skull, over ) ], [ ray( root, behind ), end ] ], under: [ [ ...chin, ray( skull, times( over, - 1 ) ) ], [ ray( root, times( behind, - 1 ) ), end ] ] };

	} );
	for ( const which of [ 'top', 'under' ] ) stops[ 0 ][ which ].forEach( ( line, q ) => { for ( let k = 1; k < line.length; k ++ ) {

		const [ a, b ] = stops.map( ( s ) => way( s.next, s[ which ][ q ][ k - 1 ], s[ which ][ q ][ k ] ) ), [ l, r ] = [ [ a, outer, HIGH ], [ b, T.P, high ] ].map( ( [ w, P, h ] ) => w ? w.reduce( ( s, i, x ) => x ? s + size( sub( at( P, i ), at( P, w[ x - 1 ] ) ) ) : 0, 0 ) / h : 0 );
		if ( ! l || ! r || Math.abs( Math.log( l / r ) ) > 2 ) say( `the ${ which } line's piece ${ q } ${ k } is left out: ${ l.toFixed( 2 ) } long on the shared skin, ${ r.toFixed( 2 ) } on this` ); else if ( ! b.some( ( i ) => gone[ i ] ) ) tie( a, b, 0.05, 0.6, false );

	} } );
}
{
	// the edge of the hole behind the shared skin's lids lies to the animal's as to its own
	const [ e, f ] = eyes, a = frameOf( e.at, add( e.at, e.out ), e.across ), b = frameOf( f.at, add( f.at, f.out ), f.across ), r = f.ball / e.ball, ring = S.rims.map( ( q ) => q.map( ( i ) => of[ i ] ) ).find( ( q ) => q.every( ( i ) => i >= 0 ) && size( sub( times( q.reduce( ( s, i ) => add( s, at( outer, i ) ), [ 0, 0, 0 ] ), 1 / q.length ), e.at ) ) < 1.5 * e.ball );
	if ( ! ring ) throw new Error( 'the shared skin has no hole for its eye' );
	const samples = lids.map( ( arcs ) => arcs.flatMap( ( arc, k ) => Array.from( { length: 24 }, ( _, q ) => [ arc( q / 24 ), k, q / 24 ] ) ) );
	// ( and the lids' own edge on the animal's )
	S.ridges.lid0.concat( ...[ 1, 2, 3, 4, 5, 6, 7 ].map( ( k ) => S.ridges[ `lid${ k }` ] ) ).forEach( ( id ) => { const i = of[ id ], v = at( outer, i ), [ , k, t ] = samples[ 0 ].reduce( ( best, s ) => size( sub( s[ 0 ], v ) ) < size( sub( best[ 0 ], v ) ) ? s : best ); if ( ! ring.includes( i ) ) pin( [ i, i, i ], [ 1, 0, 0 ], lids[ 1 ][ k ]( t ), 0.15, true ); } );
	for ( const i of ring ) { const v = at( outer, i ), [ p, k, t ] = samples[ 0 ].reduce( ( best, s ) => size( sub( s[ 0 ], v ) ) < size( sub( best[ 0 ], v ) ) ? s : best ), d = sub( v, p ); pin( [ i, i, i ], [ 1, 0, 0 ], add( add( add( lids[ 1 ][ k ]( t ), b.x, dot( d, a.x ) * r ), b.y, dot( d, a.y ) * r ), b.z, dot( d, a.z ) * r ), 12 / ring.length, true ); }
}
say( marks.length, 'places known by name' );

// --- closer and closer
const facesOf = ( P, I ) => { const F = new Float64Array( I.length ); for ( let t = 0; t < I.length; t += 3 ) { const f = cross( sub( at( P, I[ t + 1 ] ), at( P, I[ t ] ) ), sub( at( P, I[ t + 2 ] ), at( P, I[ t ] ) ) ), s = size( f ); if ( s > 1e-12 ) F.set( times( f, 1 / s ), t ); } return F; };
// ( first the head by its names alone, along the skin, while the body stays: so an eye that looks aside is turned aside before anything is matched there, and the two lips
// of an open mouth part, that lie close together on the shared skin )
const first = only( posed ), headly = Float64Array.from( from, ( i ) => smooth( S.names.reduce( ( s, b, k ) => s + ( /^(head|jaw|ear|eye)/.test( b ) ? S.each[ k ][ i ] : 0 ), 0 ) ) );
const start = placesOf( stretch( { P: first, I: J, middle, edges: edgesOf( first, J ) }, [ ...marks.filter( ( p ) => headly[ p.corners[ 0 ] ] > 0.5 ), ...from.flatMap( ( _, i ) => headly[ i ] < 1 ? [ { corners: [ i, i, i ], of: [ 1, 0, 0 ], to: at( first, i ), area: areaS[ i ] * whole * whole * ( 1 - headly[ i ] ) } ] : [] ) ], new Float64Array( m ).fill( 0.1 * high ), { turns: 4000, close: 1e-5 } ) );
const faceT = facesOf( T.P, T.I ), rest = { P: start, I: J, middle, edges: edgesOf( start, J ) }, broad = Float64Array.from( openS, ( o ) => 0.05 * ( 1 - o ) );
for ( const [ bone, wave ] of Object.entries( own.broad ?? {} ) ) S.names.forEach( ( b, k ) => { if ( b.replace( /\d*(\.[LR])?$/, '' ) === bone ) for ( let i = 0; i < m; i ++ ) broad[ i ] += S.each[ k ][ from[ i ] ] * wave; } );
// ( where a skin ends, at a hole or at the lips, what lies nearest is no more than the end )
const endOf = ( P, I, middle ) => { const n = P.length / 3, on = new Set(), end = new Uint8Array( n ); for ( let t = 0; t < I.length; t += 3 ) for ( let k = 0; k < 3; k ++ ) on.add( I[ t + k ] * n + I[ t + ( k + 1 ) % 3 ] ); for ( const key of on ) { const a = Math.floor( key / n ), b = key % n; if ( ! on.has( b * n + a ) && ! ( middle[ a ] && middle[ b ] ) ) end[ a ] = end[ b ] = 1; } return end; };
const endT = endOf( T.P, Uint32Array.from( openT.flatMap( ( t ) => [ T.I[ t * 3 ], T.I[ t * 3 + 1 ], T.I[ t * 3 + 2 ] ] ) ), T.middle ), endS = endOf( outer, J, middle ), atEnd = ( end, I, h ) => h.of.reduce( ( s, o, k ) => s + ( end[ I[ h.t * 3 + k ] ] ? 0 : o ), 0 ) < 1e-6;
// ( round a head that is alone the skin stays as the bones took it, and so do ears that are not the statue's )
const follows = Float64Array.from( from, ( i, k ) => alone ? smooth( ( headly[ k ] - 0.45 ) / 0.5 ) * ( told.places.ear ? 1 : 1 - smooth( 3 * S.names.reduce( ( s, b, q ) => s + ( /^ear/.test( b ) ? S.each[ q ][ i ] : 0 ), 0 ) ) ) : 1 );
if ( alone ) follows.forEach( ( f, i ) => { if ( f < 1 ) pin( [ i, i, i ], [ 1, 0, 0 ], at( start, i ), areaS[ i ] * whole * whole * 4 * ( 1 - f ) / big, true ); } );
/** Towards where a head was cut off its statue it is followed less and less. */
const within = ( v ) => own.beyond ? smooth( Math.min( ...own.beyond.map( ( b ) => - dot( sub( v, b.at ), b.way ) ) ) / ( 0.035 * high ) ) : 1;
let now = start, answer, faces, tree;
const part = ( v, s ) => v[ Math.min( v.length - 1, Math.floor( s * v.length ) ) ];
const judge = ( what ) => {

	faces = facesOf( now, J ); tree = treeOf( now, J );
	const H = high / 100, a = [], b = [], squeezed = [], N = normalsOf( now, J );
	for ( let i = 0; i < m; i ++ ) if ( openS[ i ] > 0.5 ) a.push( [ treeT.nearest( ...at( now, i ) ).far / H, at( now, i ) ] );
	for ( let i = 0; i < T.n; i ++ ) if ( ! gone[ i ] && openTo[ i ] > 0.5 ) b.push( [ tree.nearest( ...at( T.P, i ) ).far / H, at( T.P, i ) ] );
	let over = 0;
	for ( let t = 0; t < J.length; t += 3 ) {

		const [ p, r ] = [ outer, now ].map( ( Q ) => [ 0, 1, 2 ].map( ( k ) => at( Q, J[ t + k ] ) ) ), e = sub( p[ 1 ], p[ 0 ] ), x = unit( e ), y = cross( unit( cross( e, sub( p[ 2 ], p[ 0 ] ) ) ), x ), u = size( e ), v = sub( p[ 2 ], p[ 0 ] ), vx = dot( v, x ), vy = dot( v, y );
		if ( ! ( vy > 1e-9 && u > 1e-9 ) ) continue;
		const A = times( sub( r[ 1 ], r[ 0 ] ), 1 / u ), B = times( sub( sub( r[ 2 ], r[ 0 ] ), times( A, vx ) ), 1 / vy ), aa = dot( A, A ), bb = dot( B, B ), w = ( aa + bb ) / 2, d = Math.sqrt( ( ( aa - bb ) / 2 ) ** 2 + dot( A, B ) ** 2 );
		squeezed.push( Math.sqrt( ( w + d ) / Math.max( 1e-12, w - d ) ) );
		if ( dot( at( faces, t / 3 ), add( add( at( N, J[ t ] ), at( N, J[ t + 1 ] ) ), at( N, J[ t + 2 ] ) ) ) < 0 ) over ++;

	}
	squeezed.sort( ( x, y ) => x - y );
	const told = ( l ) => { l.sort( ( x, y ) => x[ 0 ] - y[ 0 ] ); return `${ [ 0.5, 0.9, 0.99 ].map( ( s ) => part( l, s )[ 0 ].toFixed( 2 ) ).join( ' ' ) }, worst ${ l.at( - 1 )[ 0 ].toFixed( 1 ) } at ${ l.at( - 1 )[ 1 ].map( Math.round ).join( ' ' ) }`; };
	say( `${ what }: half, 90 %, 99 % within ${ told( a ) } | back ${ told( b ) } | squeezed ${ part( squeezed, 0.5 ).toFixed( 2 ) } ${ part( squeezed, 0.9 ).toFixed( 2 ) }, over 8: ${ squeezed.filter( ( s ) => s > 8 ).length }, turned over ${ over }` );

};
judge( 'posed' );
if ( posedOnly ) { const P = posed.slice(); from.forEach( ( i, k ) => P.set( at( now, k ), i * 3 ) ); keep( P ); process.exit(); }
/** Where the skin was folded or drawn out too far it is spread evenly again. */
const even = () => {

	const N = facesOf( T.P, T.I ), held = new Uint8Array( m ), firm = ( list ) => list.forEach( ( i ) => { held[ i ] = 1; } );
	firm( [ ...upper, ...lower, ...[ 0, 1, 2, 3 ].flatMap( ( k ) => outward( lineOn( S, `ear${ k }` ) ) ) ] ); marks.forEach( ( p ) => { if ( p.last && p.corners[ 0 ] === p.corners[ 1 ] ) firm( p.corners ); } );
	const onto = ( v, n ) => { const h = treeT.nearest( ...v, ( t ) => N[ t * 3 ] * n[ 0 ] + N[ t * 3 + 1 ] * n[ 1 ] + N[ t * 3 + 2 ] * n[ 2 ] > 0.4, 0.03 * high ), to = h && ! atEnd( endT, T.I, h ) ? spot( T.P, T.I, h ) : null; return to && within( to ) > 0.5 ? to : null; };
	const { places, before, after } = healed( { P: now, I: J, middle }, outer, { edges: edgesOf( outer, J ), held, onto } );
	now = places; judge( `spread evenly, ${ before } folded or drawn out before, ${ after } after` );

};
// a wave's length, how far a place may lie to be followed, how much alike the two must look there: the first two are shares of the shoulder's height
for ( const [ wave, limit, agree ] of [ [ 1.2, 0.3, 0.2 ], [ 0.4, 0.16, 0.45 ], [ 0.15, 0.1, 0.5 ], [ 0.06, 0.07, 0.5 ], [ 0.025, 0.05, 0.5 ], [ 0.012, 0.04, 0.5 ], [ 0.006, 0.03, 0.5 ] ] ) {

	if ( wave < ( own.finest ?? finest ) ) break;
	const N = normalsOf( now, J ), far = limit * high, pins = marks.map( ( m ) => ( { ...m, area: m.last ? m.area : m.area * Math.min( 1, ( wave / 0.4 ) ** 2 ) } ) ), like = ( F, v ) => ( t ) => F[ t * 3 ] * v[ 0 ] + F[ t * 3 + 1 ] * v[ 1 ] + F[ t * 3 + 2 ] * v[ 2 ] > agree;
	for ( let i = 0; i < m; i ++ ) if ( openS[ i ] * follows[ i ] > 0.01 ) { const h = treeT.nearest( ...at( now, i ), like( faceT, at( N, i ) ), far ); if ( h && ! atEnd( endT, T.I, h ) ) { const to = spot( T.P, T.I, h ); pins.push( { corners: [ i, i, i ], of: [ 1, 0, 0 ], to, area: areaS[ i ] * whole * whole * openS[ i ] * follows[ i ] * within( to ) } ); } }
	for ( let i = 0; i < T.n; i ++ ) if ( ! gone[ i ] && openTo[ i ] > 0.01 ) { const h = tree.nearest( ...at( T.P, i ), like( faces, at( T.N, i ) ), far ); if ( h && ! atEnd( endS, J, h ) ) { const f = follows[ J[ h.t * 3 ] ] * within( at( T.P, i ) ); if ( f > 0.01 ) pins.push( { corners: [ 0, 1, 2 ].map( ( k ) => J[ h.t * 3 + k ] ), of: h.of, to: at( T.P, i ), area: areaT[ i ] * 0.6 * openTo[ i ] * f } ); } }
	// ( the outline, which is all that is seen of a crest or a keel, finds the outline )
	{
		const lines = [ [ now, N, outlines[ 0 ], ( i ) => openS[ i ] * follows[ i ] > 0.3 ], [ T.P, T.N, outlines[ 1 ], ( i ) => ! gone[ i ] && openTo[ i ] > 0.01 ] ].map( ( [ P, N, next, use ] ) => ( { P, N, use, ids: [ ...next.keys() ].filter( use ), pieces: [ ...next ].flatMap( ( [ i, l ] ) => l.filter( ( j ) => j > i && use( i ) && use( j ) ).map( ( j ) => [ i, j ] ) ), long: ( i ) => next.get( i ).reduce( ( s, j ) => s + size( sub( at( P, i ), at( P, j ) ) ) / 2, 0 ) } ) );
		lines.forEach( ( { P, N, ids, long }, q ) => { const to = lines[ 1 - q ]; for ( const i of ids ) {

			const v = at( P, i ), n = at( N, i ); let best = null, least = 1.5 * far;
			for ( const [ a, b ] of to.pieces ) { const p = at( to.P, a ), e = sub( at( to.P, b ), p ), t = Math.max( 0, Math.min( 1, dot( sub( v, p ), e ) / ( dot( e, e ) || 1 ) ) ), on = add( p, e, t ), d = size( sub( v, on ) ); if ( d < least && dot( n, unit( add( times( at( to.N, a ), 1 - t ), at( to.N, b ), t ) ) ) > agree ) { least = d; best = [ a, b, t, on ]; } }
			if ( best ) pins.push( { ...q ? { corners: [ best[ 0 ], best[ 1 ], best[ 1 ] ], of: [ 1 - best[ 2 ], best[ 2 ], 0 ], to: v } : { corners: [ i, i, i ], of: [ 1, 0, 0 ], to: best[ 3 ] }, area: long( i ) * 0.02 * high } );

		} } );
	}
	answer = stretch( rest, pins, Float64Array.from( broad, ( b ) => Math.max( b, wave ) * high ), { from: answer, turns: 1500, close: 1e-4 } );
	now = placesOf( answer );
	judge( `wave ${ wave }` );
	// ( a fold is taken out before the finer waves are followed, which would only press it flat )
	if ( wave < 0.1 ) even();

}

// --- a mouth that is open is shut, on the shared skin's own lips; then the lips meet all along as the shared skin's do, the lower one drawn up behind the upper one, whatever a mouth was doing when it was sculpted
{
	const jaw = S.each[ S.names.indexOf( 'jaw' ) ], share = Float64Array.from( from, ( i ) => jaw[ i ] );
	if ( ajar ) { const s = shut( { P: now, I: J, n: m, middle, ridges: { upper, lower } }, { name: 'jaw', from: joints.jaw, to: joints.chin }, share ); now = s.places; joints = { ...joints, chin: s.jaw.to }; say( `its mouth is shut by ${ ( s.by * 180 / Math.PI ).toFixed( 1 ) }°` ); }
	const met = meet( { P: now, I: J, n: m, middle }, outer, { upper, lower, share, high, was: HIGH, ajar } );
	now = met.places; say( `its lips meet: drawn by up to ${ ( met.most / high * 100 ).toFixed( 1 ) } hundredths of the shoulder's height` );
}

// --- what was left aside, the inside of the mouth and the paws: as the bones take it, and moved on as the skin was where it hangs on it. Where the inside of a cheek
// lies close under the skin, it lies as close under it there, and nowhere outside of it
const taken = posedBy( [ frames[ 0 ], framesOf( own, fourLegged( joints, bonesT.filter( ( b ) => b.name.startsWith( 'tail' ) ).length ) ) ] ), places = new Float64Array( n * 3 );
{
	const within = Uint32Array.from( Array.from( { length: I.length / 3 }, ( _, t ) => t ).filter( ( t ) => aside[ I[ t * 3 ] ] || aside[ I[ t * 3 + 1 ] ] || aside[ I[ t * 3 + 2 ] ] ).flatMap( ( t ) => [ I[ t * 3 ], I[ t * 3 + 1 ], I[ t * 3 + 2 ] ] ) ), { a, b, w } = edgesOf( S.P, within ), hold = new Float64Array( n ).fill( 1e-9 ), move = [ 0, 1, 2 ].map( () => new Float64Array( n ) ), N = normalsOf( now, J ), skin = treeOf( now, J );
	const held = ( i, to, w ) => { hold[ i ] = w; to.forEach( ( v, c ) => { move[ c ][ i ] = w * ( v - taken[ i * 3 + c ] ); } ); }, on = ( P, h ) => [ 0, 1, 2 ].map( ( k ) => h.of.reduce( ( s, o, q ) => s + o * P[ J[ h.t * 3 + q ] * 3 + k ], 0 ) );
	for ( let i = 0; i < m; i ++ ) held( from[ i ], at( now, i ), 1e5 );
	const thick = thicker.get( 'head' ).flat().reduce( ( s, v ) => s + v, 0 ) / STEPS.length / WAYS, deep = new Float64Array( n );
	for ( let i = 0; i < n; i ++ ) if ( S.inside[ i ] ) { const h = treeS.nearest( ...at( S.P, i ) ), close = 1 - smooth( h.far / ( 0.05 * HIGH ) ); deep[ i ] = h.far * thick; if ( close > 0.01 ) held( i, add( on( now, h ), unit( on( N, h ) ), - deep[ i ] ), 0.3 * close ); }
	for ( let turn = 0; ; turn ++ ) {

		move.forEach( ( r, c ) => { const x = solve( hold, a, b, w, r, new Float64Array( n ) ); for ( let i = 0; i < n; i ++ ) places[ i * 3 + c ] = of[ i ] >= 0 ? now[ of[ i ] * 3 + c ] : c || ! S.middle[ i ] ? taken[ i * 3 + c ] + x[ i ] : 0; } );
		let out = 0;
		for ( let i = 0; i < n; i ++ ) if ( S.inside[ i ] ) { const v = at( places, i ), h = skin.nearest( ...v ), least = Math.min( 0.4 * deep[ i ], 0.008 * high ), n = unit( on( N, h ) ); if ( dot( sub( v, on( now, h ) ), n ) > - least ) { out ++; held( i, add( on( now, h ), n, - 1.5 * least ), 10 ); } }
		if ( turn ) say( `the inside of the mouth: ${ out } points lie too near to the skin` );
		if ( ! out || turn === 4 ) break;

	}
}

keep( places );
