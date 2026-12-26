// Any animal of the library as its form and its lines, however its base tells it: what bodies are put together from ( spliced.mjs ).
//
// A base ( `bases/<name>.mjs` ) tells an animal in one of three ways, by what it was. A scan or a sculpture with its bones ( `whole`, whole.mjs ). A bare
// skin of a beast on four legs with its joints ( `joints` ), or its head alone ( `only` ), which is given a neck to stand on. A long body that had to be cleaned
// first, of fins, of legs, of what it lay on, and was drawn as a map along its line ( `sleeves`, unroll.mjs ). Here they all become the same:
//   form   how far any place is outside it, everywhere, on a grid ( `at` ), with no hollow in it;
//   lines  its spine from the nose to the tip of its tail, its legs, its ears, its trunk: drawn through its bones and set in the middle of the flesh by itself, with how thick it is along them ( `r` );
//   part   the form of what hangs on each of its lines, by its name.
// They all come at one size: a trunk is about 100 thick, or a head alone 180 long.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { add, blend, clamp, cross, dot, mix, size, smooth, squareTo, sub, times, turnBetween, turned, unit } from '../../../packages/render/creature/Vec.ts';
import { shapeOf } from './mixed.mjs';
import { readMesh, readScan } from './scan.mjs';
import { sharedSkin } from './shared.mjs';
import { COLUMNS, laid, leanOf, placeOn, readSleeve, ROUND, rowsOf, sleeve, SORTS, through } from './sleeve.ts';
import { formOf, scanOf } from './whole.mjs';

export const LEGS = { fore: [ 'scapula', 'humerus', 'radius', 'hand', 'fingers' ], hind: [ 'femur', 'tibia', 'foot', 'toes' ] };
/** So many steps from one place of a line to the next; the spine has four to each of its stretches: head, neck, trunk and tail. */
export const FINE = 14;

/** Bones along places: as many as there are names, evenly where there are not as many places. */
function chained( bones, parent, names, line ) {

	const all = [ 0 ];
	for ( let i = 1; i < line.length; i ++ ) all.push( all[ i - 1 ] + size( sub( line[ i ], line[ i - 1 ] ) ) );
	const along = ( s ) => { let k = 0; while ( k < line.length - 2 && all[ k + 1 ] < s ) k ++; return blend( line[ k ], line[ k + 1 ], ( s - all[ k ] ) / ( all[ k + 1 ] - all[ k ] || 1 ) ); }, P = line.length === names.length + 1 ? line : [ ...names, 0 ].map( ( _, i ) => along( all.at( - 1 ) * i / names.length ) );
	names.forEach( ( name, i ) => bones.push( { name, parent: i ? names[ i - 1 ] : parent, from: P[ i ], to: P[ i + 1 ] } ) );

}
const NECK = [ 1, 2, 3, 4 ].map( ( k ) => `neck${ k }` ), TAIL = [ 1, 2, 3, 4, 5, 6, 7, 8 ].map( ( k ) => `tail${ k }` );

/** How much of a line lies in the flesh. */
const filled = ( form, places ) => { let n = 0, all = 0; for ( let i = 1; i < places.length; i ++ ) for ( let q = 0; q < 8; q ++ ) { all ++; if ( form.at( ...blend( places[ i - 1 ], places[ i ], q / 8 ) ) < 0 ) n ++; } return n / all; };

/** A bare skin with its joints. */
async function jointed( folder, name, base ) {

	const by = base.only ? 180 / size( sub( base.joints.nose, base.joints.nape.at( - 1 ) ) ) : 452 / base.joints.blade[ 1 ], to = ( v ) => times( v, by ), j = Object.fromEntries( Object.entries( base.joints ).map( ( [ k, v ] ) => [ k, Array.isArray( v[ 0 ] ) ? v.map( to ) : to( v ) ] ) ), cell = base.only ? 2.2 : 2.8, bones = [], rim = base.places?.eye?.map( to );
	const at = join( folder, base.file ), scale = ( base.scale ?? 1 ) * by, mesh = base.file.endsWith( '.mesh' ) ? readMesh( at, { scale, turn: base.turn, move: base.move && to( base.move ) } ) : readScan( at, { nodes: base.nodes, scale } );
	const nape = j.nape.at( - 1 ), mean = rim && times( rim.reduce( ( a, b ) => add( a, b ), [ 0, 0, 0 ] ), 1 / rim.length ), wide = rim && Math.max( ...rim.map( ( p ) => size( sub( p, mean ) ) ) ), eye = rim ? { at: mean, r: 1.05 * wide, rim } : j.eye && { at: j.eye, r: base.eye.ball * by, out: unit( base.eye.out ) };
	// ( the socket is closed before the air is let in, and an ear is no thinner than can be drawn )
	const plugs = eye ? [ { at: [ eye.at[ 0 ] * 0.86, eye.at[ 1 ], eye.at[ 2 ] - 0.1 * eye.r ], r: 1.12 * eye.r } ] : [], leaves = j.ear ? [ { at: blend( j.ear, j.earTip, 0.5 ), r: 0.9 * size( sub( j.earTip, j.ear ) ), thick: 3 } ] : [];
	let form;
	if ( base.only ) {

		// ( where it was cut it is closed, and goes on as a neck as thick as it was there )
		const cuts = base.beyond.map( ( b ) => ( { at: to( b.at ), way: b.way } ) ), back = cuts.find( ( c ) => c.way[ 2 ] < - 0.5 )?.way ?? [ 0, - 0.35, - 0.94 ], way = unit( [ 0, Math.min( back[ 1 ], - 0.3 ), back[ 2 ] ] ), mid = blend( nape, j.nose, 0.5 ), away = ( base.away ?? [] ).map( ( a ) => ( { at: to( a.at ), r: a.reach * by } ) ), of = ( p ) => cuts.every( ( c ) => dot( sub( p, c.at ), c.way ) < 14 ) && size( sub( p, mid ) ) < 260 && away.every( ( a ) => size( sub( [ Math.abs( p[ 0 ] ), p[ 1 ], p[ 2 ] ], [ Math.abs( a.at[ 0 ] ), a.at[ 1 ], a.at[ 2 ] ] ) ) > a.r ), stubs = away.map( ( a ) => ( { at: add( [ Math.abs( a.at[ 0 ] ), a.at[ 1 ], a.at[ 2 ] ], unit( sub( mid, a.at ) ), 0.45 * a.r ), r: 0.86 * a.r } ) ), bare = formOf( mesh, cell, of, { plugs: [ ...plugs, ...stubs ], leaves, cuts } );
		let r = 0, n = 0;
		for ( let q = 0; q < 16; q ++ ) { const a = Math.PI * ( q + 0.5 ) / 8, up = unit( [ 0, - way[ 2 ], way[ 1 ] ] ), d = add( times( up, Math.cos( a ) ), [ 1, 0, 0 ], Math.sin( a ) ); let l = 0; while ( l < 160 && bare.at( ...add( nape, d, l ) ) < 0 ) l += 2; if ( l > 6 && l < 160 ) { r += l; n ++; } }
		r = n ? 0.92 * r / n : 60;
		// ( and it reaches forward into what there is of the head, a mask it may be )
		const cut = cuts.find( ( c ) => c.way[ 2 ] < - 0.5 ), ahead = []; for ( let t = 0.1; cut && t < 0.7 && dot( sub( blend( nape, j.nose, t - 0.1 ), cut.at ), cut.way ) > - 0.4 * r; t += 0.1 ) ahead.push( { at: blend( nape, j.nose, t ), r: 0.86 * r } );
		form = formOf( mesh, cell, of, { plugs: [ ...plugs, ...stubs ], leaves, cuts, balls: [ ...Array.from( { length: 12 }, ( _, i ) => ( { at: add( nape, way, i * 0.5 * r ), r } ) ), ...ahead ] } );
		chained( bones, null, [ 'pelvis' ], [ add( nape, way, 9 * r ), add( nape, way, 10 * r ) ] ); chained( bones, 'pelvis', [ 'loin', 'back', 'chest' ], [ add( nape, way, 9 * r ), add( nape, way, 4 * r ) ] ); chained( bones, 'chest', NECK, [ add( nape, way, 4 * r ), nape ] );

	} else {

		form = formOf( mesh, cell, () => true, { plugs, leaves } );
		// ( a skin that is open somewhere is a hollow one: then what was laid of it on the shared skin stands for it )
		if ( filled( form, [ j.croup, j.loin, j.back, j.nape[ 0 ] ] ) < 0.8 ) { const S = sharedSkin( folder ), shape = shapeOf( folder, name ), n = S.n, P = new Float32Array( n * 6 ), I = new Uint32Array( S.I.length * 2 ); for ( let i = 0; i < n; i ++ ) for ( let c = 0; c < 3; c ++ ) { P[ i * 3 + c ] = shape.P[ i * 3 + c ]; P[ ( n + i ) * 3 + c ] = ( c ? 1 : - 1 ) * shape.P[ i * 3 + c ]; } for ( let t = 0; t < S.I.length; t += 3 ) { I.set( [ S.I[ t ], S.I[ t + 1 ], S.I[ t + 2 ] ], t ); I.set( [ n + S.I[ t ], n + S.I[ t + 2 ], n + S.I[ t + 1 ] ], S.I.length + t ); } form = formOf( { position: P, index: I }, cell, () => true, { plugs, leaves } ); form.laid = true; }
		chained( bones, null, [ 'pelvis' ], [ j.croup, j.tail[ 0 ] ] ); chained( bones, 'pelvis', [ 'loin', 'back', 'chest' ], [ j.croup, j.loin, j.back, j.nape[ 0 ] ] ); chained( bones, 'chest', NECK, j.nape );
		chained( bones, 'pelvis', TAIL, j.tail ); chained( bones, 'pelvis', LEGS.hind, [ j.hip, j.knee, j.hock, j.ball, j.toe ] ); chained( bones, 'chest', LEGS.fore, [ j.blade, j.shoulder, j.elbow, j.wrist, j.knuckle, j.finger ] );

	}
	chained( bones, 'neck4', [ 'head' ], [ nape, j.nose ] ); chained( bones, 'head', [ 'jaw' ], [ j.jaw, j.chin ] );
	if ( j.ear ) chained( bones, 'head', [ 'ear' ], [ j.ear, j.earTip ] );
	return { form, bones, cell, eye, only: base.only, credit: [ base.credit ], many: mesh.index.length / 3, bare: {}, marks: { nose: j.nose, chin: j.chin, corner: add( j.jaw, sub( j.chin, j.jaw ), 0.5 ), head: base.neck ? to( base.neck.poll ) : nape, tail: j.tail?.at( - 1 ) ?? nape } };

}

/**
 * A bird's face made round again where its beak was cut off: from behind the eye the head runs out ahead as the half of an egg does, `long` times as
 * far as it did on the birds it is of. `eye`: moved out onto it by whoever lays it.
 */
export function faced( { step, far }, { long = 1, full = 2.2, from = 0.5 } = {} ) {

	const { at, first } = rowsOf( 'body' ), g = Math.round( mix( at.gape, at.nape, 0.12 ) ), ring = Float64Array.from( { length: COLUMNS }, ( _, c ) => { let s = 0, w = 0; for ( let r = g - 8; r <= g + 8; r ++ ) { const k = Math.exp( - 0.5 * ( ( r - g ) / 4 ) ** 2 ); s += k * far[ r * COLUMNS + c ]; w += k; } return s / w; } );
	let ahead = 0;
	const before = new Float64Array( g + 1 );
	for ( let r = g; r > first; r -- ) before[ r - 1 ] = before[ r ] + step[ r ];
	for ( let c = 0; c < COLUMNS; c ++ ) ahead += far[ c ] / COLUMNS;
	const deep = long * ( before[ first ] + ahead ), room = Math.min( 1, 0.7 * deep / before[ first ] );
	// ( of a flat face the rows are drawn together: the middle that the foremost fan out from stays inside it )
	if ( room < 1 ) for ( let r = g; r > first; r -- ) { step[ r ] *= room; before[ r - 1 ] = before[ r ] + step[ r ]; }
	const thin = ( x ) => x >= deep ? 0 : ( 1 - Math.max( 0, x / deep ) ** full ) ** ( 1 / full );
	for ( let r = 0; r < g; r ++ ) {

		const lean = leanOf( 'body', r ), x0 = r > first ? before[ r ] : before[ first ], keep = smooth( mix( g, at.eye, from ), g, r );
		for ( let c = 0; c < COLUMNS; c ++ ) {

			let a = 0, b = 3 * deep;
			for ( let turn = 0; turn < 30; turn ++ ) { const d = ( a + b ) / 2; if ( d * Math.sin( lean ) < ring[ c ] * thin( x0 + d * Math.cos( lean ) ) ) a = d; else b = d; }
			if ( r === 0 ) a = b = deep - x0;
			far[ r * COLUMNS + c ] = mix( a, far[ r * COLUMNS + c ], keep );

		}

	}

}

/** A long body from its map, cleaned of all that is not it; with a turtle's shell and its legs, which are maps of their own. */
async function mapped( folder, name, { face } ) {

	const read = ( n ) => { const file = join( folder, 'sleeves', `${ n }.sleeve` ); return existsSync( file ) ? readSleeve( readFileSync( file ) ) : null; }, map = read( name ), { at, first, last, all } = rowsOf( 'body' ), C = COLUMNS, mean = ( far, r ) => { let s = 0; for ( let c = 0; c < C; c ++ ) s += far[ r * C + c ]; return s / C; };
	let most = 0; for ( let r = at.breast; r <= at.vent; r ++ ) most = Math.max( most, mean( map.far, r ) );
	const by = 100 / ( map.thick ?? most ), far = map.far.map( ( v ) => v * by ), step = map.step.map( ( v ) => v * by ), bare = {};
	if ( face ) {

		faced( { step, far }, face );
		// ( where a bird's neck comes out of its breast the sections turn about, and their edges stand out: they are evened out along the rows )
		const was = far.slice(), w = 9;
		for ( let r = at.nape - 10; r < at.tip; r ++ ) { const on = 0.9 * smooth( at.nape - 10, at.nape + 20, r ); for ( let c = 0; c < C; c ++ ) { let s = 0, sum = 0; for ( let k = Math.max( first, r - 2 * w ); k <= Math.min( last, r + 2 * w ); k ++ ) { const e = Math.exp( - 0.5 * ( ( k - r ) / w ) ** 2 ); s += e * was[ k * C + c ]; sum += e; } far[ r * C + c ] = mix( was[ r * C + c ], s / sum, on ); } }

	}
	// ( a mouth that stood open is shut: the hollow's bottom is drawn in from the lips )
	if ( map.lip ) for ( let r = 0; r < first; r ++ ) for ( let c = 0; c < C; c ++ ) far[ r * C + c ] *= mix( 0.2, 1, smooth( map.lip - 9, map.lip + 2, r ) );
	const line = laid( { sort: 'body', step }, map.rise, 'vent', [ 0, 0, 0 ] ), solid = sleeve( { sort: 'body', far }, line ), on = ( row, column ) => placeOn( { sort: 'body', far }, line, row, column );
	if ( map.lip ) bare.mouth = [ { at: on( 0, 0 ), r: Array( 3 ).fill( 0.8 * mean( far, Math.round( map.lip ) ) ) } ];
	const low = [ 0, Infinity, Infinity ], high = [ - Infinity, - Infinity, - Infinity ]; let long = 0;
	for ( let r = 0; r < all; r ++ ) { long += r ? step[ r ] : 0; for ( let c = 0; c < C; c += 4 ) { const p = on( Math.min( r, all - 1.001 ), c ); for ( let e = 0; e < 3; e ++ ) { low[ e ] = Math.min( low[ e ], p[ e ] ); high[ e ] = Math.max( high[ e ], p[ e ] ); } } }
	const cell = clamp( long / 1300, 2.2, 5 ), grid = gridOf( solid.at, [ - 3 * cell, low[ 1 ] - 4 * cell, low[ 2 ] - 4 * cell ], high.map( ( v ) => v + 4 * cell ), cell ), bones = [], spot = ( k ) => line.at[ at[ k ] ], stretch = ( a, b, n ) => Array.from( { length: n + 1 }, ( _, i ) => line.at[ Math.round( mix( at[ a ], at[ b ], i / n ) ) ] ), between = ( t ) => line.at[ Math.round( mix( at.vent, at.waist, t ) ) ];
	chained( bones, null, [ 'pelvis' ], [ between( 0.2 ), spot( 'vent' ) ] ); chained( bones, 'pelvis', [ 'loin', 'spine2', 'spine3', 'back', 'chest' ], [ ...[ 0.2, 0.6, 1 ].map( between ), ...[ 0.35, 0.7, 1 ].map( ( t ) => line.at[ Math.round( mix( at.waist, at.breast, t ) ) ] ) ] );
	chained( bones, 'chest', NECK, stretch( 'breast', 'nape', 4 ) ); chained( bones, 'neck4', [ 'head' ], [ spot( 'nape' ), on( 0, 0 ) ] ); chained( bones, 'pelvis', TAIL, stretch( 'vent', 'tip', 8 ) );
	// ( what was unrolled beside it lies where it lay on it )
	const own = {}, credit = [ map.credit ];
	for ( const [ part, sort, ahead ] of [ [ 'fore', 'limb', [ 0, 0, 1 ] ], [ 'hind', 'limb', [ 0, 0, 1 ] ], [ 'shell', 'shell', [ 0, 1, 0 ] ] ] ) {

		const m = read( `${ name }-${ part }` );
		if ( ! m ) continue;
		const places = m.places.map( ( p ) => add( spot( 'waist' ), sub( p, map.places[ SORTS.body.knots.indexOf( 'waist' ) ] ), by ) );
		if ( part === 'shell' ) for ( const p of places ) p[ 0 ] = 0;
		own[ part ] = sleeve( { sort, far: m.far.map( ( v ) => v * by ) }, through( sort, places, ahead ) );
		if ( part === 'shell' ) chained( bones, 'pelvis', [ 'shell1', 'shell2' ], places ); else chained( bones, part === 'fore' ? 'chest' : 'pelvis', LEGS[ part ].slice( - 4 ), places );
		credit.push( m.credit );

	}
	// ( near its skin the map itself is asked: a small head has more to tell than a grid holds )
	const form = { ...grid, at: ( x, y, z ) => { const d = grid.at( x, y, z ); return Math.abs( d ) < 2.5 * cell ? solid.at( x, y, z ) : d; } }, eye = map.eye && { at: on( map.eye.row, map.eye.column ), r: map.eye.r * by };
	return {
		form, bones, cell, eye, own, across: 100, shelled: Boolean( own.shell ), credit: [ ...new Set( credit ) ], many: 0, bare, spots: Object.fromEntries( Object.entries( at ).map( ( [ k, r ] ) => [ k, line.at[ r ] ] ) ),
		/** from its nose to where its head ends */
		face: [ on( 0, 0 ), ...[ 0, 0.25, 0.5, 0.75, 1 ].map( ( t ) => line.at[ Math.round( mix( at.snout, at.nape, t ) ) ] ) ],
		marks: { nose: on( 0, 0 ), chin: on( first * 0.6, ROUND ), corner: on( at.gape, 0.62 * ROUND ), head: line.at[ Math.round( mix( at.eye, at.nape, 0.3 ) ) ], tail: line.at[ last ] },
	};

}

const known = new Map();
/** Any animal of the library, however it was told, as its form and its bones. */
export async function animalOf( folder, name ) {

	if ( known.has( name ) ) return known.get( name );
	const file = join( import.meta.dirname, 'bases', `${ name }.mjs` );
	if ( ! existsSync( file ) ) throw new Error( `the library has no '${ name }'` );
	const { default: base } = await import( pathToFileURL( file ).href ), a = base.whole ? await scanOf( folder, name ) : base.sleeves ? await mapped( folder, name, base ) : await jointed( folder, name, base );
	if ( a.form.laid ) a.laid = true;
	spread( a.form );
	a.lines = linesOf( a );
	a.knots = knotsOf( a );
	a.part = { ...parted( { ...a, lines: Object.fromEntries( Object.entries( a.lines ).filter( ( [ n ] ) => ! a.own?.[ n ] ) ) } ), ...Object.fromEntries( Object.entries( a.own ?? {} ).map( ( [ n, solid ] ) => [ n, ( p ) => solid.at( ...p ) ] ) ) };
	known.set( name, a );
	return a;

}

/** A line through places, drawn round at its corners, with what is to its left and above it all along: `s` counts the places. */
export function lineOf( places, up0, round = true ) {

	const at = [], s = [];
	for ( let i = 0; i < places.length - 1; i ++ ) for ( let q = 0; q < FINE; q ++ ) { at.push( blend( places[ i ], places[ i + 1 ], q / FINE ) ); s.push( i + q / FINE ); }
	at.push( places.at( - 1 ) ); s.push( places.length - 1 );
	if ( round ) for ( let turn = 0; turn < 10; turn ++ ) { const was = at.slice(); for ( let i = 1; i < at.length - 1; i ++ ) at[ i ] = blend( was[ i ], blend( was[ i - 1 ], was[ i + 1 ], 0.5 ), 0.5 ); }
	const way = at.map( ( _, i ) => unit( sub( at[ Math.min( at.length - 1, i + 1 ) ], at[ Math.max( 0, i - 1 ) ] ) ) ), up = [ squareTo( up0, way[ 0 ] ) ];
	for ( let i = 1; i < at.length; i ++ ) up.push( squareTo( turned( turnBetween( way[ i - 1 ], way[ i ] ), up[ i - 1 ] ), way[ i ] ) );
	return { places, at, s, way, up, side: way.map( ( w, i ) => cross( up[ i ], w ) ) };

}

/** Everything at a place between two of the line's own. */
export const on = ( line, x ) => { const i = clamp( Math.floor( x ), 0, line.at.length - 2 ), t = x - i, m = ( a ) => blend( a[ i ], a[ i + 1 ], t ); return { at: m( line.at ), way: unit( m( line.way ) ), up: unit( m( line.up ) ), side: unit( m( line.side ) ) }; };

/** How thick the form is along a line: the middle one of what is met on all sides. */
function thickOf( { form }, line, most, from = Infinity, up = [ 0, 0, 1 ], outer = 0 ) {

	// ( from there on it is set in the middle of what it runs through )
	for ( let turn = 0; turn < 3 && from < line.at.length; turn ++ ) { const off = line.at.map( ( o, i ) => { if ( i < from ) return null; let v = [ 0, 0, 0 ], n = 0; for ( let q = 0; q < 16; q ++ ) { const a = Math.PI * ( q + 0.5 ) / 8, d = add( times( line.up[ i ], Math.cos( a ) ), line.side[ i ], Math.sin( a ) ); let l = 0; while ( l < 24 && form.at( ...add( o, d, l ) ) >= 0 ) l += 1.5; if ( l >= 24 ) continue; while ( l < most && form.at( ...add( o, d, l ) ) < 0 ) l += 1.5; if ( l >= most ) continue; v = add( v, d, l ); n ++; } return n > 9 ? times( v, 1.6 / 16 ) : null; } ); for ( let i = 1; i < line.at.length - 1; i ++ ) { let v = [ 0, 0, 0 ], n = 0; for ( let k = Math.max( 0, i - 5 ); k <= Math.min( line.at.length - 1, i + 5 ); k ++ ) if ( off[ k ] ) { v = add( v, off[ k ] ); n ++; } if ( n > 4 ) { const m = times( v, 1 / n ); if ( line.at[ i ][ 0 ] === 0 ) m[ 0 ] = 0; line.at[ i ] = add( line.at[ i ], m ); } } }
	if ( from < line.at.length ) Object.assign( line, lineOf( line.at.filter( ( _, i ) => i % FINE === 0 ), up ) );

	const step = 1.5, r = line.at.map( ( o, i ) => {

		const met = Array.from( { length: 16 }, ( _, q ) => { const a = Math.PI * ( q + 0.5 ) / 8, d = add( times( line.up[ i ], Math.cos( a ) ), line.side[ i ], Math.sin( a ) ); let l = 0; if ( i < outer ) { l = 150; while ( l > 0 && form.at( ...add( o, d, l ) ) >= 0 ) l -= step; return l; } while ( l < 60 && form.at( ...add( o, d, l ) ) >= 0 ) l += step; if ( l >= 60 ) return 0; while ( l < most && form.at( ...add( o, d, l ) ) < 0 ) l += step; return l; } ).sort( ( a, b ) => a - b );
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
	const head = B.get( 'head' ), neck = run( 'neck' ), trunk = a.bones.filter( ( b ) => ! /^(head|jaw|neck|tail|ear|barbel|eye|shell)/.test( b.name ) && b.from[ 0 ] === 0 && b.to[ 0 ] === 0 ), tail = run( 'tail' ), pelvis = B.get( 'pelvis' );
	const N = a.face ?? [ head.to, head.from ], K = cut( [ head.from, ...neck.slice().reverse().map( ( b ) => b.from ) ], 4 ), T = cut( [ K.at( - 1 ), ...trunk.filter( ( b ) => b !== pelvis ).reverse().map( ( b ) => b.from ), pelvis.to ], 4 ), Z = tail.length ? cut( [ pelvis.to, ...tail.map( ( b ) => b.to ) ], 4 ) : cut( [ pelvis.to, add( pelvis.to, unit( sub( pelvis.to, pelvis.from ) ), 6 ) ], 4 );
	out.spine = { ...lineOf( [ ...cut( N, 4 ), ...K.slice( 1 ), ...T.slice( 1 ), ...Z.slice( 1 ) ], [ 0, 1, 0 ] ) };
	// ( between its back and its belly it runs in the middle, wherever the joints were read; a map's own line does so already )
	if ( ! a.face ) out.spine = middled( a, out.spine );
	// ( a head is as thick as it is seen, though its mouth may stand open )
	out.spine.r = thickOf( a, out.spine, 400, Infinity, [ 0, 1, 0 ], 3.6 * FINE );
	out.spine.round = roundOf( a, out.spine );
	for ( const [ leg, names ] of Object.entries( LEGS ) ) { const b = names.map( ( n ) => B.get( n ) ).filter( Boolean ); if ( b.length < 4 ) continue; const own = b.length === 5 ? b.slice( 1 ) : b; out[ leg ] = lineOf( [ own[ 0 ].from, ...own.map( ( q ) => q.to ) ], [ 0, 0, 1 ] ); { const r = out[ leg ].r = thickOf( { form: a.own?.[ leg ] ?? a.form }, out[ leg ], 200, Math.round( 0.9 * FINE ) ), most = [ 1.7, 2.2 ]; for ( const [ k, up ] of [ [ 1, 2 ], [ 0, 1 ] ] ) for ( let i = 0; i <= FINE; i ++ ) { const j = k * FINE + i; r[ j ] = Math.min( r[ j ], mix( most[ k ], 1, i / FINE ) * r[ up * FINE ] ); } } out[ leg ].blade = b.length === 5 ? b[ 0 ] : null; }
	if ( B.has( 'barbel1' ) ) { const b = run( 'barbel' ); out.barbel = lineOf( [ b[ 0 ].from, ...b.map( ( q ) => q.to ) ], [ 0, 1, 0 ] ); out.barbel.r = thickOf( a, out.barbel, 120, 4, [ 0, 1, 0 ] ); }
	if ( B.has( 'shell1' ) ) { out.shell = lineOf( [ B.get( 'shell1' ).from, B.get( 'shell1' ).to, B.get( 'shell2' ).to ], [ 0, 1, 0 ] ); out.shell.r = thickOf( { form: a.own.shell }, out.shell, 400, Infinity, [ 0, 1, 0 ] ); }
	if ( B.has( 'ear' ) ) { const e = B.get( 'ear' ); out.ear = lineOf( [ e.from, e.to ], [ 0, 0, 1 ] ); out.ear.r = out.ear.at.map( () => 0.8 * size( sub( e.to, e.from ) ) ); }
	return out;

}

/** Where along its spine the places lie that every animal has ( sleeve.ts ): what stands on the body asks for them. */
function knotsOf( { spots, lines: { spine }, eye, marks } ) {

	const F = FINE, x = ( p, or ) => p ? told( spine, p ).x : or, snout = spots ? x( spots.snout ) : clamp( 0.8 * number( spine.r, 0.6 * F ) / size( sub( spine.places[ 1 ], spine.places[ 0 ] ) ) * F, 0.2 * F, F ), at = clamp( x( spots?.eye ?? eye?.at, 1.7 * F ), snout + 3, 3.2 * F );
	return { snout, eye: at, gape: clamp( x( spots?.gape ?? marks.corner, 2.4 * F ), at + 3, 3.7 * F ), nape: 4 * F, breast: 8 * F, waist: x( spots?.waist, 10 * F ), vent: 12 * F, tip: 16 * F };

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
export function told( line, p ) {

	let best = 0, least = Infinity;
	const n = line.at.length;
	for ( let i = 0; i < n; i ++ ) { const o = line.at[ i ], d = ( p[ 0 ] - o[ 0 ] ) ** 2 + ( p[ 1 ] - o[ 1 ] ) ** 2 + ( p[ 2 ] - o[ 2 ] ) ** 2; if ( d < least ) { least = d; best = i; } }
	let x = best;
	for ( const k of [ best - 1, best ] ) if ( k >= 0 && k < n - 1 ) { const a = line.at[ k ], d = sub( line.at[ k + 1 ], a ), t = clamp( dot( sub( p, a ), d ) / dot( d, d ), 0, 1 ), e = size( sub( p, add( a, d, t ) ) ) ** 2; if ( e < least - 1e-9 ) { least = e; x = k + t; } }
	const f = on( line, x ), v = sub( p, f.at );
	return { x, up: dot( v, f.up ), side: dot( v, f.side ), on: dot( v, f.way ), far: Math.sqrt( least ) };

}

export const number = ( list, x ) => { const i = clamp( Math.floor( x ), 0, list.length - 2 ); return mix( list[ i ], list[ i + 1 ], x - i ); };

/** A form asked at every place of a grid. */
export function gridOf( at, low, high, cell ) {

	const N = [ 0, 1, 2 ].map( ( c ) => Math.ceil( ( high[ c ] - low[ c ] ) / cell ) + 3 ), F = new Float32Array( N[ 0 ] * N[ 1 ] * N[ 2 ] ), key = ( i, j, k ) => i + N[ 0 ] * ( j + N[ 1 ] * k ), B = 4;
	// ( coarsely first: where that is far from the skin what lies between is told by it )
	for ( let k = 0; k < N[ 2 ]; k += B ) for ( let j = 0; j < N[ 1 ]; j += B ) for ( let i = 0; i < N[ 0 ]; i += B ) {

		const o = [ low[ 0 ] + ( i + B / 2 ) * cell, low[ 1 ] + ( j + B / 2 ) * cell, low[ 2 ] + ( k + B / 2 ) * cell ], d = at( ...o ), far = Math.abs( d ) > 1.9 * B * cell;
		for ( let c = k; c < Math.min( N[ 2 ], k + B ); c ++ ) for ( let b = j; b < Math.min( N[ 1 ], j + B ); b ++ ) for ( let a = i; a < Math.min( N[ 0 ], i + B ); a ++ ) F[ key( a, b, c ) ] = far ? d : at( low[ 0 ] + a * cell, low[ 1 ] + b * cell, low[ 2 ] + c * cell );

	}
	let inner = null;
	const X = N[ 0 ], Y = N[ 0 ] * N[ 1 ], middle = [ 0, ( low[ 1 ] + high[ 1 ] ) / 2, ( low[ 2 ] + high[ 2 ] ) / 2 ];
	return {
		low, high, field: F, N, cell, middle, reach: size( [ high[ 0 ], ( high[ 1 ] - low[ 1 ] ) / 2, ( high[ 2 ] - low[ 2 ] ) / 2 ] ),
		/** how low its flesh reaches; and all of it moved, up and along */
		lowest: () => { let y = Infinity; for ( let q = 0; q < F.length; q ++ ) if ( F[ q ] < 0 ) y = Math.min( y, low[ 1 ] + Math.floor( q / X ) % N[ 1 ] * cell + F[ q ] ); return y; },
		move: ( by ) => { inner?.move( by ); for ( const v of [ low, high, middle ] ) for ( const c of [ 1, 2 ] ) v[ c ] += by[ c ]; },
		/** a finer grid of the same for a part of it, which is asked there */
		within: ( g ) => { inner = g; },
		at: ( x, y, z ) => {

			if ( inner && Math.abs( x ) < inner.high[ 0 ] && y > inner.low[ 1 ] && y < inner.high[ 1 ] && z > inner.low[ 2 ] && z < inner.high[ 2 ] ) return inner.at( x, y, z );
			const p = [ ( Math.abs( x ) - low[ 0 ] ) / cell, ( y - low[ 1 ] ) / cell, ( z - low[ 2 ] ) / cell ], c = p.map( ( v, e ) => clamp( v, 0, N[ e ] - 1.001 ) ), [ i, j, k ] = c.map( Math.floor ), u = c[ 0 ] - i, v = c[ 1 ] - j, w = c[ 2 ] - k, q = key( i, j, k ), row = ( o ) => F[ o ] + ( F[ o + 1 ] - F[ o ] ) * u;
			return Math.hypot( p[ 0 ] - c[ 0 ], p[ 1 ] - c[ 1 ], p[ 2 ] - c[ 2 ] ) * cell + mix( mix( row( q ), row( q + X ), v ), mix( row( q + Y ), row( q + X + Y ), v ), w );

		},
	};

}
