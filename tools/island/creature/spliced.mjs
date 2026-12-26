// A body put together from any animals of the library, whatever each of them is: a head of one on the trunk of another on the legs of a third, or
// any stretch of it between two of them.
//
// Every animal is told in the same way and by nothing but its bones: they are a few lines, one from its nose to the tip of its tail, one down each
// leg, one out along each ear. A place on it, on its skin or beside it, is told by the line it is nearest to: how far along that, and how far off and to which
// side, against how thick the animal is there. So a place on one animal has its place on every other, and none of them has to be laid on another by hand.
// What each brings is its form ( how far a place is outside it, whole.mjs ), so an open mouth, a fold and a toe come along as they are.
//
// The sum, line by line: the forms of the animals that share a stretch, each by its share ( distance fields drawn over one another by corresponding
// places and then added: Cohen-Or, Solomovici & Levin 1998 ); where one stretch passes into the next so do the shares. The lines are then melted into one body.
// They are all brought to one size by how thick they are where they meet, so nothing has to be fitted.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { add, blend, clamp, cross, dot, mix, size, smooth, squareTo, sub, throughout, times, turnBetween, turned, unit } from '../../../packages/render/creature/Vec.ts';
import { bodyOf, formOf, scanOf } from './whole.mjs';
import { readScan, readMesh } from './scan.mjs';

const LEGS = { fore: [ 'scapula', 'humerus', 'radius', 'hand', 'fingers' ], hind: [ 'femur', 'tibia', 'foot', 'toes' ] }, FINE = 14;
/** The spine's stretches, from the nose back; where each ends the next begins. */
const STRETCH = [ 'head', 'neck', 'trunk', 'tail' ];

/** An animal that was laid under the skin of all beasts on four legs knows its joints already; so many places are its bones. */
async function jointed( folder, name, { file, scale = 1, joints: j, neck, places, one, nodes, credit } ) {

	const at = join( folder, file ), mesh = file.endsWith( '.mesh' ) ? readMesh( at, { scale } ) : readScan( at, { nodes, scale } ), cell = 2.8, form = formOf( mesh, cell, () => true, { plugs: [], leaves: j.ear ? [ { at: blend( j.ear, j.earTip, 0.5 ), r: 0.9 * size( sub( j.earTip, j.ear ) ), thick: 3 } ] : [], loose: false } );
	const nape = j.nape, bones = [], put = ( parent, names, line ) => { const all = [ 0 ]; for ( let i = 1; i < line.length; i ++ ) all.push( all[ i - 1 ] + size( sub( line[ i ], line[ i - 1 ] ) ) ); const along = ( s ) => { let k = 0; while ( k < line.length - 2 && all[ k + 1 ] < s ) k ++; return blend( line[ k ], line[ k + 1 ], ( s - all[ k ] ) / ( all[ k + 1 ] - all[ k ] || 1 ) ); }, P = line.length === names.length + 1 ? line : names.concat( 0 ).map( ( _, i ) => along( all.at( - 1 ) * i / names.length ) ); names.forEach( ( b, i ) => bones.push( { name: b, parent: i ? names[ i - 1 ] : parent, from: P[ i ], to: P[ i + 1 ] } ) ); };
	put( null, [ 'pelvis' ], [ j.croup, j.tail[ 0 ] ] ); put( 'pelvis', [ 'loin', 'back', 'chest' ], [ j.croup, j.loin, j.back, nape[ 0 ] ] ); put( 'chest', [ 'neck1', 'neck2', 'neck3', 'neck4' ], nape ); put( 'neck4', [ 'head' ], [ nape.at( - 1 ), j.nose ] ); put( 'head', [ 'jaw' ], [ j.jaw, j.chin ] );
	put( 'pelvis', [ 1, 2, 3, 4, 5, 6, 7, 8 ].map( ( k ) => `tail${ k }` ), j.tail );
	if ( j.ear ) put( 'head', [ 'ear' ], [ j.ear, j.earTip ] );
	put( 'pelvis', LEGS.hind, [ j.hip, j.knee, j.hock, j.ball, j.toe ] ); put( 'chest', LEGS.fore, [ j.blade, j.shoulder, j.elbow, j.wrist, j.knuckle, j.finger ] );
	const rim = places?.eye, mean = rim && times( rim.reduce( ( a, b ) => add( a, b ), [ 0, 0, 0 ] ), 1 / rim.length ), wide = rim && Math.max( ...rim.map( ( p ) => size( sub( p, mean ) ) ) );
	return { form, bones, cell, high: 452, sharp: 4, thick: 0.035, eye: rim && { at: mean, r: 1.05 * wide, open: 0.7, proud: 0.2 }, credit: [ credit ], many: mesh.index.length / 3, fine: [], claws: [], bare: {}, marks: { nose: j.nose, chin: j.chin, corner: add( j.jaw, sub( j.chin, j.jaw ), 0.5 ), head: neck?.poll ?? nape.at( - 1 ), tail: j.tail.at( - 1 ) } };

}

/** A long animal that was told for its map knows its line; that is its bones. */
async function unrolled( folder, name, { file, turn, credit, sleeves } ) {

	const { knots: k, via = {}, eye, without = [] } = sleeves[ name ], mesh = readMesh( join( folder, file ), { turn } ), long = size( sub( k.breast, k.vent ) );
	// ( brought to a size at which its trunk is about 100 thick, as its map is )
	const r0 = Object.values( sleeves[ name ].reach ).reduce( ( a, b ) => Math.max( a, b ) ) * 0.42, by = 100 / r0, to = ( v ) => times( v, by ), low = - r0;
	const mid = [ ...Object.values( k ), ...Object.values( via ).flat() ].sort( ( a, b ) => a[ 2 ] - b[ 2 ] ).filter( ( v, i, l ) => ! i || v[ 2 ] - l[ i - 1 ][ 2 ] > 1e-3 ), aside = throughout( mid.map( ( v ) => v[ 2 ] ), mid.map( ( v ) => v[ 0 ] ) );
	for ( let i = 0; i < mesh.position.length; i += 3 ) { mesh.position[ i ] -= aside( clamp( mesh.position[ i + 2 ], mid[ 0 ][ 2 ], mid.at( - 1 )[ 2 ] ) ); for ( let c = 0; c < 3; c ++ ) mesh.position[ i + c ] *= by; }
	const holes = without.map( ( { at, r } ) => ( { at: to( at ), r: [ r ].flat()[ 0 ] * by } ) ), cell = Math.max( 4, long * by / 1100 ), form = formOf( mesh, cell, () => true, { plugs: holes.map( ( h ) => ( { ...h, r: 0.9 * h.r } ) ), leaves: [], loose: false } ), bones = [];
	const line = ( a, b, n, names, parent ) => { const pts = [ k[ a ], ...via[ a ] ?? [], k[ b ] ].map( to ).map( ( p ) => [ 0, p[ 1 ], p[ 2 ] ] ), all = [ 0 ]; for ( let i = 1; i < pts.length; i ++ ) all.push( all[ i - 1 ] + size( sub( pts[ i ], pts[ i - 1 ] ) ) ); const at = ( s ) => { let q = 0; while ( q < pts.length - 2 && all[ q + 1 ] < s ) q ++; return blend( pts[ q ], pts[ q + 1 ], ( s - all[ q ] ) / ( all[ q + 1 ] - all[ q ] ) ); }; names.forEach( ( b2, i ) => bones.push( { name: b2, parent: i ? names[ i - 1 ] : parent, from: at( all.at( - 1 ) * i / n ), to: at( all.at( - 1 ) * ( i + 1 ) / n ) } ) ); };
	const flip = ( v ) => [ 0, v[ 1 ] * by, v[ 2 ] * by ];
	bones.push( { name: 'pelvis', parent: null, from: blend( flip( k.vent ), flip( k.waist ), 0.1 ), to: flip( k.vent ) } );
	bones.push( { name: 'loin', parent: 'pelvis', from: blend( flip( k.vent ), flip( k.waist ), 0.1 ), to: flip( k.waist ) }, { name: 'chest', parent: 'loin', from: flip( k.waist ), to: flip( k.breast ) } );
	bones.push( ...[ 0, 1, 2, 3 ].map( ( i ) => ( { name: `neck${ i + 1 }`, parent: i ? `neck${ i }` : 'chest', from: blend( flip( k.breast ), flip( k.nape ), i / 4 ), to: blend( flip( k.breast ), flip( k.nape ), ( i + 1 ) / 4 ) } ) ), { name: 'head', parent: 'neck4', from: flip( k.nape ), to: flip( k.snout ) } );
	line( 'vent', 'tip', 8, [ 1, 2, 3, 4, 5, 6, 7, 8 ].map( ( q ) => `tail${ q }` ), 'pelvis' );
	return { form, bones, cell, high: 200, sharp: 4, thick: 0.1, eye: eye && { at: to( [ Math.abs( eye.at[ 0 ] - aside( eye.at[ 2 ] ) ), eye.at[ 1 ], eye.at[ 2 ] ] ), r: eye.r * by }, credit: [ credit ], many: mesh.index.length / 3, fine: [], claws: [], bare: {}, marks: { nose: flip( k.snout ), chin: add( flip( k.snout ), [ 0, - 20, - 10 ] ), corner: add( flip( k.gape ), [ 40, - 10, 0 ] ), head: flip( k.eye ), tail: flip( k.tip ) }, low };

}

const known = new Map();
/** Any animal of the library, however it was told, as its form and its bones. */
export async function animalOf( folder, name ) {

	if ( known.has( name ) ) return known.get( name );
	const file = join( import.meta.dirname, 'bases', `${ name }.mjs` );
	if ( ! existsSync( file ) ) throw new Error( `the library has no '${ name }'` );
	const { default: base } = await import( pathToFileURL( file ).href ), a = base.whole ? await scanOf( folder, name ) : base.sleeves ? await unrolled( folder, name, base ) : await jointed( folder, name, base );
	spread( a.form );
	a.lines = linesOf( a );
	a.part = parted( a );
	known.set( name, a );
	return a;

}

/** A line through places, drawn round at its corners, with what is to its left and above it all along: `s` counts the places. */
function lineOf( places, up0, round = true ) {

	const at = [], s = [];
	for ( let i = 0; i < places.length - 1; i ++ ) for ( let q = 0; q < FINE; q ++ ) { at.push( blend( places[ i ], places[ i + 1 ], q / FINE ) ); s.push( i + q / FINE ); }
	at.push( places.at( - 1 ) ); s.push( places.length - 1 );
	if ( round ) for ( let turn = 0; turn < 10; turn ++ ) { const was = at.slice(); for ( let i = 1; i < at.length - 1; i ++ ) at[ i ] = blend( was[ i ], blend( was[ i - 1 ], was[ i + 1 ], 0.5 ), 0.5 ); }
	const way = at.map( ( _, i ) => unit( sub( at[ Math.min( at.length - 1, i + 1 ) ], at[ Math.max( 0, i - 1 ) ] ) ) ), up = [ squareTo( up0, way[ 0 ] ) ];
	for ( let i = 1; i < at.length; i ++ ) up.push( squareTo( turned( turnBetween( way[ i - 1 ], way[ i ] ), up[ i - 1 ] ), way[ i ] ) );
	return { places, at, s, way, up, side: way.map( ( w, i ) => cross( up[ i ], w ) ) };

}

/** Everything at a place between two of the line's own. */
const on = ( line, x ) => { const i = clamp( Math.floor( x ), 0, line.at.length - 2 ), t = x - i, m = ( a ) => blend( a[ i ], a[ i + 1 ], t ); return { at: m( line.at ), way: unit( m( line.way ) ), up: unit( m( line.up ) ), side: unit( m( line.side ) ) }; };

/** How thick the form is along a line: the middle one of what is met on all sides. */
function thickOf( { form }, line, most, from = Infinity, up = [ 0, 0, 1 ], reach = 24, turns = 3 ) {

	// ( from there on it is set in the middle of what it runs through )
	for ( let turn = 0; turn < turns && from < line.at.length; turn ++ ) { const off = line.at.map( ( o, i ) => { if ( i < from ) return null; let v = [ 0, 0, 0 ], n = 0; for ( let q = 0; q < 16; q ++ ) { const a = Math.PI * ( q + 0.5 ) / 8, d = add( times( line.up[ i ], Math.cos( a ) ), line.side[ i ], Math.sin( a ) ); let l = 0; while ( l < reach && form.at( ...add( o, d, l ) ) >= 0 ) l += 1.5; if ( l >= reach ) continue; while ( l < most && form.at( ...add( o, d, l ) ) < 0 ) l += 1.5; if ( l >= most ) continue; v = add( v, d, l ); n ++; } return n > 9 ? times( v, 1.6 / 16 ) : null; } ); for ( let i = 1; i < line.at.length - 1; i ++ ) { let v = [ 0, 0, 0 ], n = 0; for ( let k = Math.max( 0, i - 5 ); k <= Math.min( line.at.length - 1, i + 5 ); k ++ ) if ( off[ k ] ) { v = add( v, off[ k ] ); n ++; } if ( n > 4 ) { const m = times( v, 1 / n ); if ( line.at[ i ][ 0 ] === 0 ) m[ 0 ] = 0; line.at[ i ] = add( line.at[ i ], m ); } } }
	if ( from < line.at.length ) Object.assign( line, lineOf( line.at.filter( ( _, i ) => i % FINE === 0 ), up ) );

	const step = 1.5, r = line.at.map( ( o, i ) => {

		const met = Array.from( { length: 16 }, ( _, q ) => { const a = Math.PI * ( q + 0.5 ) / 8, d = add( times( line.up[ i ], Math.cos( a ) ), line.side[ i ], Math.sin( a ) ); let l = 0; while ( l < 60 && form.at( ...add( o, d, l ) ) >= 0 ) l += step; if ( l >= 60 ) return 0; while ( l < most && form.at( ...add( o, d, l ) ) < 0 ) l += step; return l; } ).sort( ( a, b ) => a - b );
		return Math.max( 2, ( met[ 6 ] + met[ 7 ] + met[ 8 ] + met[ 9 ] ) / 4 );

	} );
	for ( let turn = 0; turn < 12; turn ++ ) { const was = r.slice(); for ( let i = 0; i < r.length; i ++ ) r[ i ] = 0.5 * was[ i ] + 0.25 * ( was[ Math.max( 0, i - 1 ) ] + was[ Math.min( r.length - 1, i + 1 ) ] ); }
	return r;

}

/** A spine set midway between the back and the belly, from the head's end on. */
function middled( { form }, line ) {

	const from = 4 * FINE, at = line.at.slice(), met = ( o, d ) => { let l = 0; while ( l < 160 && form.at( ...add( o, d, l ) ) >= 0 ) l += 2; if ( l >= 160 ) return null; const near = l; while ( l < 420 && form.at( ...add( o, d, l ) ) < 0 ) l += 2; return [ near, l ]; };
	for ( let turn = 0; turn < 6; turn ++ ) {

		const off = at.map( ( o, i ) => { if ( i < from ) return 0; const a = met( o, line.up[ i ] ), b = met( o, times( line.up[ i ], - 1 ) ); if ( a && b && ! a[ 0 ] && ! b[ 0 ] ) return ( a[ 1 ] - b[ 1 ] ) / 2; const c = ! a ? b : ! b ? a : a[ 0 ] < b[ 0 ] ? a : b; return c ? ( c === a ? 1 : - 1 ) * ( c[ 0 ] + c[ 1 ] ) / 2 : 0; } );
		for ( let k = 0; k < 14; k ++ ) { const was = off.slice(); for ( let i = from; i < off.length; i ++ ) off[ i ] = 0.5 * was[ i ] + 0.25 * ( was[ i - 1 ] + was[ Math.min( off.length - 1, i + 1 ) ] ); }
		for ( let i = from; i < at.length; i ++ ) at[ i ] = add( at[ i ], line.up[ i ], 0.8 * off[ i ] );

	}
	return lineOf( at.filter( ( _, i ) => i % FINE === 0 ), [ 0, 1, 0 ] );

}

/** How far the skin is from a line upward, downward and sideward, evened out along it. */
function roundOf( { form }, line ) {

	const met = ( i, d ) => { let l = 0; while ( l < 60 && form.at( ...add( line.at[ i ], d, l ) ) >= 0 ) l += 2; if ( l >= 60 ) return line.r[ i ]; while ( l < 3 * line.r[ i ] && form.at( ...add( line.at[ i ], d, l ) ) < 0 ) l += 2; return l; }, all = [ line.up, line.up.map( ( v ) => times( v, - 1 ) ), line.side ].map( ( w ) => line.at.map( ( _, i ) => Math.min( met( i, w[ i ] ), 1.7 * line.r[ i ] ) ) );
	for ( const r of all ) for ( let turn = 0; turn < 25; turn ++ ) { const was = r.slice(); for ( let i = 0; i < r.length; i ++ ) r[ i ] = 0.5 * was[ i ] + 0.25 * ( was[ Math.max( 0, i - 1 ) ] + was[ Math.min( r.length - 1, i + 1 ) ] ); }
	return all;

}

function linesOf( a ) {

	const B = new Map( a.bones.map( ( b ) => [ b.name, b ] ) ), out = {}, run = ( n ) => { const names = []; for ( let k = 1; B.has( `${ n }${ k }` ); k ++ ) names.push( B.get( `${ n }${ k }` ) ); return names; };
	const cut = ( pts, n ) => { const all = [ 0 ]; for ( let i = 1; i < pts.length; i ++ ) all.push( all[ i - 1 ] + size( sub( pts[ i ], pts[ i - 1 ] ) ) ); return Array.from( { length: n + 1 }, ( _, i ) => { const s = all.at( - 1 ) * i / n; let k = 0; while ( k < pts.length - 2 && all[ k + 1 ] < s ) k ++; return blend( pts[ k ], pts[ k + 1 ], ( s - all[ k ] ) / ( all[ k + 1 ] - all[ k ] || 1 ) ); } ); };
	// ( the spine: 4 places to a stretch but the head, which is straight )
	const head = B.get( 'head' ), neck = run( 'neck' ), trunk = a.bones.filter( ( b ) => ! /^(head|jaw|neck|tail|ear|barbel|eye)/.test( b.name ) && b.from[ 0 ] === 0 && b.to[ 0 ] === 0 ), tail = run( 'tail' ), pelvis = B.get( 'pelvis' );
	const N = [ head.to, head.from ], K = cut( [ head.from, ...neck.slice().reverse().map( ( b ) => b.from ) ], 4 ), T = cut( [ K.at( - 1 ), ...trunk.filter( ( b ) => b !== pelvis ).reverse().map( ( b ) => b.from ), pelvis.to ], 4 ), Z = tail.length ? cut( [ pelvis.to, ...tail.map( ( b ) => b.to ) ], 4 ) : cut( [ pelvis.to, add( pelvis.to, unit( sub( pelvis.to, pelvis.from ) ), 6 ) ], 4 );
	out.spine = { ...lineOf( [ ...cut( N, 4 ), ...K.slice( 1 ), ...T.slice( 1 ), ...Z.slice( 1 ) ], [ 0, 1, 0 ] ) };
	// ( between its back and its belly it runs in the middle, wherever the joints were read )
	out.spine = middled( a, out.spine );
	out.spine.r = thickOf( a, out.spine, 400 );
	out.spine.round = roundOf( a, out.spine );
	for ( const [ leg, names ] of Object.entries( LEGS ) ) { const b = names.map( ( n ) => B.get( n ) ).filter( Boolean ); if ( b.length < 4 ) continue; const own = b.length === 5 ? b.slice( 1 ) : b; out[ leg ] = lineOf( [ own[ 0 ].from, ...own.map( ( q ) => q.to ) ], [ 0, 0, 1 ] ); { const r = out[ leg ].r = thickOf( a, out[ leg ], 200, Math.round( 0.9 * FINE ) ), most = [ 1.7, 2.2 ]; for ( const [ k, up ] of [ [ 1, 2 ], [ 0, 1 ] ] ) for ( let i = 0; i <= FINE; i ++ ) { const j = k * FINE + i; r[ j ] = Math.min( r[ j ], mix( most[ k ], 1, i / FINE ) * r[ up * FINE ] ); } } out[ leg ].blade = b.length === 5 ? b[ 0 ] : null; }
	if ( B.has( 'barbel1' ) ) { const b = run( 'barbel' ); out.barbel = lineOf( [ b[ 0 ].from, ...b.map( ( q ) => q.to ) ], [ 0, 1, 0 ] ); out.barbel.r = thickOf( a, out.barbel, 120, 4, [ 0, 1, 0 ] ); }
	if ( B.has( 'ear' ) ) { const e = B.get( 'ear' ); out.ear = lineOf( [ e.from, e.to ], [ 0, 0, 1 ] ); out.ear.r = out.ear.at.map( () => 0.8 * size( sub( e.to, e.from ) ) ); }
	return out;

}

/** A form knows how far a place is from its skin only near that; here it learns it everywhere ( fast sweeping, Zhao 2005 ), so that two forms can be added. */
function spread( { field: F, N, cell } ) {

	const [ X, Y, Z ] = N, XY = X * Y, known = 1.6 * cell, D = new Float32Array( F.length );
	for ( let q = 0; q < F.length; q ++ ) D[ q ] = Math.abs( F[ q ] ) < known ? Math.abs( F[ q ] ) : 1e6;
	for ( let turn = 0; turn < 8; turn ++ ) {

		const [ di, dj, dk ] = [ turn & 1 ? - 1 : 1, turn & 2 ? - 1 : 1, turn & 4 ? - 1 : 1 ];
		for ( let c = 0, k = dk > 0 ? 0 : Z - 1; c < Z; c ++, k += dk ) for ( let b = 0, j = dj > 0 ? 0 : Y - 1; b < Y; b ++, j += dj ) for ( let a = 0, i = di > 0 ? 0 : X - 1; a < X; a ++, i += di ) {

			const q = i + X * j + XY * k;
			if ( D[ q ] < known ) continue;
			let u = Math.min( i ? D[ q - 1 ] : 1e6, i < X - 1 ? D[ q + 1 ] : 1e6 ), v = Math.min( j ? D[ q - X ] : 1e6, j < Y - 1 ? D[ q + X ] : 1e6 ), w = Math.min( k ? D[ q - XY ] : 1e6, k < Z - 1 ? D[ q + XY ] : 1e6 ), t;
			if ( u > v ) { t = u; u = v; v = t; } if ( v > w ) { t = v; v = w; w = t; } if ( u > v ) { t = u; u = v; v = t; }
			let d = u + cell;
			if ( d > v ) { d = 0.5 * ( u + v + Math.sqrt( Math.max( 0, 2 * cell * cell - ( u - v ) ** 2 ) ) ); if ( d > w ) d = ( u + v + w + Math.sqrt( Math.max( 0, ( u + v + w ) ** 2 - 3 * ( u * u + v * v + w * w - cell * cell ) ) ) ) / 3; }
			if ( d < D[ q ] ) D[ q ] = d;

		}

	}
	for ( let q = 0; q < F.length; q ++ ) if ( D[ q ] >= known && D[ q ] < 1e6 ) F[ q ] = F[ q ] < 0 ? - D[ q ] : D[ q ];

}

/**
 * What of an animal hangs on each of its lines: every place of its flesh belongs to the line that is nearest through the flesh. Each line's own form comes of it, cut where the
 * next begins, a little over that, so that two of the same animal melt into what it was.
 */
function parted( { form, lines, cell } ) {

	const c = 2 * cell, { low, high } = form, N = [ 0, 1, 2 ].map( ( e ) => Math.ceil( ( high[ e ] - low[ e ] ) / c ) + 2 ), all = N[ 0 ] * N[ 1 ] * N[ 2 ], X = N[ 0 ], Y = N[ 0 ] * N[ 1 ], key = ( i, j, k ) => i + X * j + Y * k, flesh = new Uint8Array( all );
	for ( let k = 0, q = 0; k < N[ 2 ]; k ++ ) for ( let j = 0; j < N[ 1 ]; j ++ ) for ( let i = 0; i < N[ 0 ]; i ++, q ++ ) flesh[ q ] = Number( form.at( low[ 0 ] + i * c, low[ 1 ] + j * c, low[ 2 ] + k * c ) < 0.35 * c );
	const around = []; for ( let k = - 1; k <= 1; k ++ ) for ( let j = - 1; j <= 1; j ++ ) for ( let i = - 1; i <= 1; i ++ ) if ( i || j || k ) around.push( [ i, j, k, i + X * j + Y * k, Math.hypot( i, j, k ) ] );
	const names = Object.keys( lines ), far = names.map( ( n ) => {

		const d = new Float32Array( all ).fill( 1e6 ), rings = [ [] ], put = ( q, v ) => { if ( v < d[ q ] - 1e-3 ) { d[ q ] = v; ( rings[ Math.floor( 3 * v ) ] ??= [] ).push( q ); } };
		for ( const o of lines[ n ].at ) { const b = o.map( ( v, e ) => Math.round( ( ( e ? v : Math.abs( v ) ) - low[ e ] ) / c ) ); let best = - 1, least = Infinity; for ( let k = - 3; k <= 3; k ++ ) for ( let j = - 3; j <= 3; j ++ ) for ( let i = - 3; i <= 3; i ++ ) { const p = [ b[ 0 ] + i, b[ 1 ] + j, b[ 2 ] + k ]; if ( p.some( ( v, e ) => v < 0 || v >= N[ e ] ) ) continue; const q = key( ...p ), l = Math.hypot( i, j, k ); if ( flesh[ q ] && l < least ) { least = l; best = q; } } if ( best >= 0 ) put( best, least ); }
		// ( first through the flesh alone, then a little way out of it )
		for ( let r = 0; r < rings.length; r ++ ) for ( let m = 0; m < ( rings[ r ]?.length ?? 0 ); m ++ ) { const q = rings[ r ][ m ], v = d[ q ]; if ( Math.floor( 3 * v ) < r ) continue; const i = q % X, j = Math.floor( q / X ) % N[ 1 ], k = Math.floor( q / Y ); for ( const [ e, f, g, by, l ] of around ) if ( i + e >= 0 && i + e < X && j + f >= 0 && j + f < N[ 1 ] && k + g >= 0 && k + g < N[ 2 ] && flesh[ q + by ] ) put( q + by, v + l ); }
		let edge = []; for ( let q = 0; q < all; q ++ ) if ( flesh[ q ] && d[ q ] < 1e6 ) edge.push( q );
		for ( let turn = 0; turn < 5; turn ++ ) { const next = []; for ( const q of edge ) { const i = q % X, j = Math.floor( q / X ) % N[ 1 ], k = Math.floor( q / Y ); for ( const [ e, f, g, by, l ] of around ) if ( l === 1 && i + e >= 0 && i + e < X && j + f >= 0 && j + f < N[ 1 ] && k + g >= 0 && k + g < N[ 2 ] && ! flesh[ q + by ] && d[ q + by ] >= 1e6 ) { d[ q + by ] = d[ q ]; next.push( q + by ); } } edge = next; }
		return d;

	} );
	return Object.fromEntries( names.map( ( n, m ) => {

		const own = new Float32Array( all );
		for ( let q = 0; q < all; q ++ ) { let other = 1e6; for ( let o = 0; o < names.length; o ++ ) if ( o !== m ) other = Math.min( other, far[ o ][ q ] ); own[ q ] = clamp( 0.5 * ( far[ m ][ q ] - other ) * c, - 300, 300 ); if ( n === 'spine' && own[ q ] > - 10 && far[ m ][ q ] < 1e6 ) { const t = told( lines.spine, [ low[ 0 ] + ( q % X ) * c, low[ 1 ] + ( Math.floor( q / X ) % N[ 1 ] ) * c, low[ 2 ] + Math.floor( q / Y ) * c ] ); if ( t.x > 6 * FINE && t.x < 13 * FINE ) { const [ u, d, e ] = lines.spine.round.map( ( l ) => number( l, t.x ) ); own[ q ] = Math.min( own[ q ], ( Math.hypot( t.up / ( t.up > 0 ? u : d ), t.side / ( 0.8 * e ) ) - 1 ) * Math.min( u, d, e ) ); } } }
		const lap = 7, read = ( p ) => { const v = p.map( ( w, e ) => clamp( ( w - low[ e ] ) / c, 0, N[ e ] - 1.001 ) ), [ i, j, k ] = v.map( Math.floor ), [ a, b, g ] = [ v[ 0 ] - i, v[ 1 ] - j, v[ 2 ] - k ], q = key( i, j, k ), row = ( o ) => own[ o ] + ( own[ o + 1 ] - own[ o ] ) * a; return mix( mix( row( q ), row( q + X ), b ), mix( row( q + Y ), row( q + X + Y ), b ), g ); };
		return [ n, ( p ) => { const x = [ Math.abs( p[ 0 ] ), p[ 1 ], p[ 2 ] ], d = form.at( ...x ); return d > 2 * cell ? d : Math.max( d, read( x ) - lap ); } ];

	} ) );

}

/** Where a place is told by a line: how far along, and how far off it upward, sideward and beyond its ends. */
function told( line, p ) {

	let best = 0, least = Infinity;
	const n = line.at.length;
	for ( let i = 0; i < n; i ++ ) { const o = line.at[ i ], d = ( p[ 0 ] - o[ 0 ] ) ** 2 + ( p[ 1 ] - o[ 1 ] ) ** 2 + ( p[ 2 ] - o[ 2 ] ) ** 2; if ( d < least ) { least = d; best = i; } }
	let x = best;
	for ( const k of [ best - 1, best ] ) if ( k >= 0 && k < n - 1 ) { const a = line.at[ k ], d = sub( line.at[ k + 1 ], a ), t = clamp( dot( sub( p, a ), d ) / dot( d, d ), 0, 1 ), e = size( sub( p, add( a, d, t ) ) ) ** 2; if ( e < least - 1e-9 ) { least = e; x = k + t; } }
	const f = on( line, x ), v = sub( p, f.at );
	return { x, up: dot( v, f.up ), side: dot( v, f.side ), on: dot( v, f.way ), far: Math.sqrt( least ) };

}

const number = ( list, x ) => { const i = clamp( Math.floor( x ), 0, list.length - 2 ); return mix( list[ i ], list[ i + 1 ], x - i ); };

/**
 * `parts`: whose each stretch of the spine is ( `head`, `neck`, `trunk`, `tail` ), and whose the `fore` and the `hind` legs and the `ear`: an animal's name, or shares of several.
 * `grow`, `long`: how much larger or longer than theirs. `at`: how far along the trunk the legs stand ( 0 at its front ), if not where they do on the animal they are of.
 * `size`: how thick its trunk is. `naked`: lines that wear a skin of their own, by the name of that skin.
 * `line`: how steeply each stretch rises towards the front, degrees, if not as theirs do.
 */
export async function splicedOf( folder, { parts, grow = {}, long = {}, at: stand = {}, line: bent = {}, eyes, cell = 3, melt = 0.35, links, size: large = 100, naked = {} } ) {

	const shares = Object.fromEntries( Object.entries( parts ).map( ( [ k, v ] ) => { const all = typeof v === 'string' ? { [ v ]: 1 } : v, sum = Object.values( all ).reduce( ( a, b ) => a + b ); return [ k, Object.fromEntries( Object.entries( all ).map( ( [ n, w ] ) => [ n, w / sum ] ) ) ]; } ) );
	const A = Object.fromEntries( await Promise.all( [ ...new Set( Object.values( shares ).flatMap( ( s ) => Object.keys( s ) ) ) ].map( async ( n ) => [ n, await animalOf( folder, n ) ] ) ) );
	const total = ( of, get ) => Object.entries( of ).reduce( ( s, [ n, w ] ) => s + w * get( A[ n ], n ), 0 ), places = 17, FIRST = ( k ) => STRETCH.indexOf( k ) * 4;
	for ( const k of STRETCH ) shares[ k ] ??= shares.trunk;
	// --- one size for all: each animal's trunk is 100 thick; a head or a neck of another is as thick as that is where it meets it
	const wide = Object.fromEntries( Object.entries( A ).map( ( [ n, a ] ) => { const r = a.lines.spine.r.slice( 8 * FINE, 12 * FINE ).sort( ( x, y ) => x - y ); return [ n, large / r[ Math.floor( 0.8 * r.length ) ] ]; } ) ), scale = Object.fromEntries( STRETCH.map( ( k ) => [ k, Object.fromEntries( Object.keys( shares[ k ] ).map( ( n ) => [ n, wide[ n ] * ( grow[ k ] ?? 1 ) ] ) ) ] ) );
	const rAt = ( k, x ) => total( shares[ k ], ( a, n ) => scale[ k ][ n ] * number( a.lines.spine.r, x * FINE ) );
	for ( const [ k, next, x ] of [ [ 'neck', 'trunk', 8 ], [ 'head', 'neck', 4 ], [ 'tail', 'trunk', 12 ] ] ) for ( const n of Object.keys( shares[ k ] ) ) if ( ! ( n in shares[ next ] ) ) scale[ k ][ n ] = rAt( next, x ) / number( A[ n ].lines.spine.r, x * FINE ) * ( grow[ k ] ?? 1 );
	// --- the line of the new spine: each step as long as theirs, and as steep, or as the card says
	const steps = Array.from( { length: ( places - 1 ) }, ( _, i ) => { const k = STRETCH[ i >> 2 ]; let v = [ 0, 0, 0 ]; for ( const [ n, w ] of Object.entries( shares[ k ] ) ) { const L = A[ n ].lines.spine; v = add( v, sub( L.places[ i + 1 ], L.places[ i ] ), w * scale[ k ][ n ] * ( long[ k ] ?? 1 ) ); } const l = size( v ), b = bent[ k ]; if ( b === undefined ) return v; const deg = Array.isArray( b ) ? mix( b[ 0 ], b[ 1 ], ( i % 4 + 0.5 ) / 4 ) : b, r = deg * Math.PI / 180; return [ 0, - l * Math.sin( r ), - l * Math.cos( r ) ]; } );
	const spots = [ [ 0, 0, 0 ] ];
	for ( const v of steps ) spots.push( add( spots.at( - 1 ), v ) );
	const spine = lineOf( spots, [ 0, 1, 0 ] ), shareAt = ( x ) => { const s = x / FINE, k = clamp( Math.floor( s / 4 ), 0, 3 ), f = s / 4 - k, out = new Map(), give = ( q, w ) => { if ( w > 0 ) for ( const [ n, v ] of Object.entries( shares[ STRETCH[ q ] ] ) ) { const e = out.get( n ) ?? [ 0, 0 ]; e[ 0 ] += w * v; e[ 1 ] += w * v * scale[ STRETCH[ q ] ][ n ]; out.set( n, e ); } }, a = f < 0.3 && k > 0 ? 0.5 - 0.5 * smooth( 0, 0.3, f ) : 0, b = f > 0.7 && k < 3 ? 0.5 * smooth( 0.7, 1, f ) : 0; give( k - 1, a ); give( k + 1, b ); give( k, 1 - a - b ); return [ ...out ].map( ( [ n, [ w, z ] ] ) => [ A[ n ], w, z / w ] ); };
	const along = spine.at.map( ( _, i ) => shareAt( i ) );
	spine.r = along.map( ( of, i ) => of.reduce( ( s, [ a, w, z ] ) => s + w * z * a.lines.spine.r[ i ], 0 ) );
	// --- the legs and the ears: where they stand on the animals they are of, told by the spine there
	const lines = [ { name: 'spine', line: spine, of: ( x ) => shareAt( x ), melt: 0 } ];
	const headed = Object.keys( shares.head );
	if ( headed.length === 1 && A[ headed[ 0 ] ].lines.barbel ) shares.barbel ??= { [ headed[ 0 ] ]: 1 };
	// ( a head brings its own ears, if no others are asked for: they may stand so far back that they lie by the neck )
	if ( ! shares.ear && headed.some( ( n ) => A[ n ].lines.ear ) ) shares.ear = Object.fromEntries( Object.entries( shares.head ).filter( ( [ n ] ) => A[ n ].lines.ear ) );
	const LEG = ( k ) => k in LEGS, ONHEAD = ( k ) => k === 'ear' || k === 'barbel';
	for ( const k of [ 'fore', 'hind', 'ear', 'barbel' ] ) {

		if ( ! shares[ k ] ) continue;
		const of = shares[ k ], sizes = Object.fromEntries( Object.keys( of ).map( ( n ) => [ n, ( ONHEAD( k ) ? scale.head[ n ] ?? wide[ n ] : wide[ n ] ) * ( grow[ k ] ?? ( LEG( k ) ? grow.legs : 1 ) ?? 1 ) ] ) ), first = Object.keys( of )[ 0 ];
		// ( its root, by the spine of its own animal, set on this one )
		const root = ( () => { let x = 0, up = 0, side = 0; for ( const [ n, w ] of Object.entries( of ) ) { const L = A[ n ].lines, t = told( L.spine, L[ k ].at[ 0 ] ), r = number( L.spine.r, t.x ); x += w * t.x; up += w * t.up / r; side += w * t.side / r; } if ( stand[ k ] !== undefined ) x = ( 8 + 4 * stand[ k ] ) * FINE; const f = on( spine, x ), r = number( spine.r, x ); return add( add( f.at, f.up, up * r ), f.side, side * r ); } )();
		const spotsOf = ( n ) => A[ n ].lines[ k ].places, many = spotsOf( first ).length, P = [ root ];
		for ( let i = 1; i < many; i ++ ) P.push( add( P[ i - 1 ], Object.entries( of ).reduce( ( v, [ n, w ] ) => { const q = spotsOf( n ); return add( v, sub( q[ i ], q[ i - 1 ] ), w * sizes[ n ] * ( long[ k ] ?? 1 ) ); }, [ 0, 0, 0 ] ) ) );
		const line = lineOf( P, k === 'barbel' ? [ 0, 1, 0 ] : [ 0, 0, 1 ], k !== 'ear' ), list = Object.entries( of ).map( ( [ n, w ] ) => [ A[ n ], w, sizes[ n ] ] );
		line.r = line.at.map( ( _, i ) => list.reduce( ( s, [ a, w, z ] ) => s + w * z * a.lines[ k ].r[ i ], 0 ) );
		lines.push( { name: k, line, of: () => list, places: P } );

	}
	// --- it stands on its feet
	const low = Math.min( ...lines.filter( ( l ) => l.name in LEGS ).map( ( l ) => l.places.at( - 1 )[ 1 ] - 0.8 * l.line.r.at( - 1 ) ), lines.length > 1 ? Infinity : Math.min( ...spine.at.map( ( p, i ) => p[ 1 ] - spine.r[ i ] ) ) );
	if ( Number.isFinite( low ) ) for ( const { line, places: q } of lines ) for ( const list of [ line.at, q ].filter( Boolean ) ) list.forEach( ( p, i ) => { list[ i ] = [ p[ 0 ], p[ 1 ] - low, p[ 2 ] ]; } );
	const same = ( k ) => { const s = Object.keys( shares[ k ] ?? {} ), h = Object.keys( shares[ k === 'ear' ? 'head' : 'trunk' ] ); return s.length === h.length && s.every( ( n ) => h.includes( n ) ); };
	/** A place's distance by one line: that of every animal's flesh that hangs on it, each by its share. */
	const by = ( { name, line, of }, p ) => {

		const t = told( line, p ), r = number( line.r, t.x ), x = t.x / FINE;
		if ( t.far > 5 * r + 60 ) return t.far - 3 * r;
		let d = 0;
		for ( const [ a, w, z ] of of( t.x ) ) { const L = a.lines[ name ], k = number( L.r, t.x ) / r, f = on( L, t.x ); d += w * a.part[ name ]( add( add( add( f.at, f.up, t.up * k ), f.side, t.side * k ), f.way, t.on / z ) ) / k; }
		// ( where a leg was, the trunk is as round as it is elsewhere )
		return name === 'spine' && x > 8 && x < 12.4 ? Math.min( d, Math.hypot( t.up, t.side, t.on ) - 0.7 * r ) : d;

	};
	const form = { at: ( x, y, z ) => { const p = [ Math.abs( x ), y, z ]; let d = Infinity; for ( const l of lines ) { const e = by( l, p ); if ( d === Infinity ) { d = e; continue; } const k = l.name === 'ear' ? 4 : melt * l.line.r[ l.name === 'barbel' ? 0 : FINE ], h = Math.max( 0, k - Math.abs( d - e ) ) / k; d = Math.min( d, e ) - h * h * h * k / 6; } return d; } };
	const all = lines.flatMap( ( { line } ) => line.at.map( ( p, i ) => [ p, 1.8 * line.r[ i ] ] ) ), lo = [ 0, 1, 2 ].map( ( c ) => Math.min( ...all.map( ( [ p, r ] ) => p[ c ] - r ) ) ), hi = [ 0, 1, 2 ].map( ( c ) => Math.max( ...all.map( ( [ p, r ] ) => p[ c ] + r ) ) );
	// ( asked once at every place of a grid, and read from there )
	const grid = gridOf( form.at, [ - 3 * cell, lo[ 1 ] - 4 * cell, lo[ 2 ] - 4 * cell ], hi, cell );
	const lead = A[ Object.entries( shares.head ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] )[ 0 ][ 0 ] ], carry = ( a, v ) => { const L = a.lines.spine, t = told( L, v ), k = number( spine.r, t.x ) / number( L.r, t.x ), f = on( spine, t.x ), z = along[ Math.round( t.x ) ].find( ( [ q ] ) => q === a )?.[ 2 ] ?? k; return { at: add( add( add( f.at, f.up, t.up * k ), f.side, t.side * k ), f.way, t.on * z ), k }; };
	// --- its bones, on the same lines
	const bones = [], span = ( a, b, n ) => Array.from( { length: n + 1 }, ( _, i ) => on( spine, mix( a, b, i / n ) * FINE ).at ), chain = ( parent, names, pts ) => names.forEach( ( n, i ) => bones.push( { name: n, ...( i ? { parent: names[ i - 1 ] } : parent && { parent } ), from: pts[ i ], to: pts[ i + 1 ] } ) );
	const trunkLinks = links ?? Math.max( 4, Math.round( ( spine.at.slice( 8 * FINE, 12 * FINE ).reduce( ( s, p, i, l ) => s + ( i ? size( sub( p, l[ i - 1 ] ) ) : 0 ), 0 ) ) / 130 ) ), T = span( 12, 8, trunkLinks ), mids = trunkLinks === 4 ? [ 'loin', 'back', 'chest' ] : [ ...Array.from( { length: trunkLinks - 2 }, ( _, i ) => `spine${ i + 1 }` ), 'chest' ];
	chain( null, [ 'pelvis' ], [ T[ 1 ], T[ 0 ] ] ); chain( 'pelvis', mids, T.slice( 1 ) ); chain( 'chest', [ 'neck1', 'neck2', 'neck3', 'neck4' ], span( 8, 4, 4 ) ); chain( 'neck4', [ 'head' ], span( 4, 0, 1 ) );
	chain( 'pelvis', Array.from( { length: 8 }, ( _, i ) => `tail${ i + 1 }` ), span( 12, 16, 8 ) );
	const near = ( p ) => { let best = null, least = Infinity; for ( const b of bones ) if ( /^(pelvis|loin|back|chest|spine)/.test( b.name ) ) { const d = size( sub( blend( b.from, b.to, 0.5 ), p ) ); if ( d < least ) { least = d; best = b.name; } } return best; };
	const jaw = lead.bones.find( ( b ) => b.name === 'jaw' );
	if ( jaw ) chain( 'head', [ 'jaw' ], [ carry( lead, jaw.from ).at, carry( lead, jaw.to ).at ] );
	for ( const l of lines ) if ( l.name in LEGS ) { const blades = Object.keys( shares[ l.name ] ).map( ( n ) => A[ n ] ).filter( ( a ) => a.lines[ l.name ].blade ), on2 = near( l.places[ 0 ] ); if ( blades.length ) { const f = l.places[ 0 ], b = blades[ 0 ].lines[ l.name ], z = l.line.r[ 0 ] / b.r[ 0 ]; chain( on2, LEGS.fore, [ add( f, sub( b.blade.from, b.places[ 0 ] ), z ), ...l.places ] ); } else chain( on2, LEGS[ l.name ].slice( - 4 ), l.places ); } else if ( l.name === 'ear' ) chain( 'head', [ 'ear' ], [ l.line.at[ 0 ], l.line.at.at( - 1 ) ] ); else if ( l.name === 'barbel' ) chain( 'head', l.places.slice( 1 ).map( ( _, i ) => `barbel${ i + 1 }` ), l.places );
	if ( ! shares.ear && headed.length && A[ headed[ 0 ] ].lines.ear ) { const e = headed.map( ( n ) => A[ n ] ).filter( ( a ) => a.lines.ear ), go = ( q ) => times( e.reduce( ( v, a ) => add( v, carry( a, a.lines.ear.places[ q ] ).at ), [ 0, 0, 0 ] ), 1 / e.length ); chain( 'head', [ 'ear' ], [ go( 0 ), go( 1 ) ] ); }
	// --- what was told of a place on the head it has goes there with it
	const mean = ( get ) => { let v = [ 0, 0, 0 ], sum = 0, r = 0; for ( const [ n, w ] of Object.entries( shares.head ) ) { const g = get( A[ n ] ); if ( ! g ) continue; const c = carry( A[ n ], Array.isArray( g ) ? g : g.at ); v = add( v, c.at, w ); r += w * ( g.r ?? 0 ) * c.k; sum += w; } return { at: times( v, 1 / sum ), r: r / sum }; }, eye = lead.eye && { ...lead.eye, out: undefined, ...mean( ( a ) => a.eye ) };
	const headAt = on( spine, 1.6 * FINE ).at, headR = 2.4 * number( spine.r, 2 * FINE );
	return bodyOf( {
		form: grid, bones, cell, high: 400, sharp: 4, thick: 0.05, eye, credit: Object.values( A ).flatMap( ( a ) => a.credit ), many: Object.values( A ).reduce( ( s, a ) => s + a.many, 0 ), claws: [],
		fine: [ { at: headAt, reach: headR, cell: 2.8 }, ...lines.filter( ( l ) => l.name in LEGS ).map( ( l ) => ( { at: l.places.at( - 2 ), reach: 2.2 * l.line.r.at( - 1 ) + 20, cell: 3.4 } ) ) ],
		bare: { ...Object.fromEntries( Object.entries( naked ).map( ( [ part, names ] ) => [ part, names.flatMap( ( n ) => { if ( n === 'head' ) return Array.from( { length: 12 }, ( _, i ) => ( { at: spine.at[ i * 5 ], r: Array( 3 ).fill( 1.5 * spine.r[ i * 5 ] ) } ) ); const l = lines.find( ( q ) => q.name === n )?.line; return l ? l.at.filter( ( _, i ) => i % 4 === 0 ).map( ( at, i ) => ( { at, r: Array( 3 ).fill( ( n === 'ear' ? 1.1 : 1.9 ) * l.r[ i * 4 ] ) } ) ) : []; } ) ] ) ), ...Object.fromEntries( Object.entries( lead.bare ).map( ( [ part, balls ] ) => [ part, balls.filter( ( b ) => told( lead.lines.spine, b.at ).x < 5 * FINE ).map( ( b ) => { const c = carry( lead, b.at ); return { at: c.at, r: b.r.map( ( v ) => v * c.k ) }; } ) ] ) ) },
		marks: { ...Object.fromEntries( [ 'nose', 'chin', 'corner', 'head' ].map( ( m ) => [ m, mean( ( a ) => a.marks[ m ] ).at ] ) ), tail: spine.at.at( - 1 ) },
	}, eyes );

}

/** A form asked at every place of a grid. */
function gridOf( at, low, high, cell ) {

	const N = [ 0, 1, 2 ].map( ( c ) => Math.ceil( ( high[ c ] - low[ c ] ) / cell ) + 3 ), F = new Float32Array( N[ 0 ] * N[ 1 ] * N[ 2 ] ), key = ( i, j, k ) => i + N[ 0 ] * ( j + N[ 1 ] * k ), B = 4;
	// ( coarsely first: where that is far from the skin what lies between is told by it )
	for ( let k = 0; k < N[ 2 ]; k += B ) for ( let j = 0; j < N[ 1 ]; j += B ) for ( let i = 0; i < N[ 0 ]; i += B ) {

		const o = [ low[ 0 ] + ( i + B / 2 ) * cell, low[ 1 ] + ( j + B / 2 ) * cell, low[ 2 ] + ( k + B / 2 ) * cell ], d = at( ...o ), far = Math.abs( d ) > 1.9 * B * cell;
		for ( let c = k; c < Math.min( N[ 2 ], k + B ); c ++ ) for ( let b = j; b < Math.min( N[ 1 ], j + B ); b ++ ) for ( let a = i; a < Math.min( N[ 0 ], i + B ); a ++ ) F[ key( a, b, c ) ] = far ? d : at( low[ 0 ] + a * cell, low[ 1 ] + b * cell, low[ 2 ] + c * cell );

	}
	const X = N[ 0 ], Y = N[ 0 ] * N[ 1 ];
	return { low, high, middle: [ 0, ( low[ 1 ] + high[ 1 ] ) / 2, ( low[ 2 ] + high[ 2 ] ) / 2 ], reach: size( [ high[ 0 ], ( high[ 1 ] - low[ 1 ] ) / 2, ( high[ 2 ] - low[ 2 ] ) / 2 ] ), at: ( x, y, z ) => {

		const p = [ ( Math.abs( x ) - low[ 0 ] ) / cell, ( y - low[ 1 ] ) / cell, ( z - low[ 2 ] ) / cell ], c = p.map( ( v, e ) => clamp( v, 0, N[ e ] - 1.001 ) ), [ i, j, k ] = c.map( Math.floor ), u = c[ 0 ] - i, v = c[ 1 ] - j, w = c[ 2 ] - k, q = key( i, j, k ), row = ( o ) => F[ o ] + ( F[ o + 1 ] - F[ o ] ) * u;
		return Math.hypot( p[ 0 ] - c[ 0 ], p[ 1 ] - c[ 1 ], p[ 2 ] - c[ 2 ] ) * cell + mix( mix( row( q ), row( q + X ), v ), mix( row( q + Y ), row( q + X + Y ), v ), w );

	} };

}
