// A body mixed from unrolled animals ( sleeve.ts ), as a base that all that comes after takes as it takes a sculpted one.
//
// Of which animals each stretch of it is, how long and how thick against theirs, which way its line runs at rest and where its
// joints lie on it: a card says ( packages/island/creature/Figure.ts ), and nothing else has to be told of a new animal.
// The maps are added row by row, the sum is laid along its line, legs and shell are laid beside it in the same way, and
// one skin is drawn round them all ( moulded.mjs ), made fine where it is looked at, and set to the last digit on the form
// that the maps tell.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { add, cross, mix, size, smooth, squareTo, sub, throughout, times, unit } from '../../../packages/render/creature/Vec.ts';
import { known, leftOf, opened, welded } from './base.mjs';
import { endOf, finOf } from './fins.mjs';
import { melted, skinOf } from './moulded.mjs';
import { grownHorns } from './horn.mjs';
import { beakOf, legJoints, legOf, tailOf, wingOf } from './plucked.mjs';
import { refine } from './refine.mjs';
import { COLUMNS, laid, leanOf, placeOn, readSleeve, regionsAlong, ROUND, rowsOf, sleeve, SORTS, through } from './sleeve.ts';
import { solidsOf } from './volume.ts';

/** So thick is the thickest section of the trunk on every animal, in the mean: they are all brought to it before they are mixed. */
const THICK = 100, THIN = 3.2;
const STRETCHES = { head: [ 'snout', 'nape' ], neck: [ 'nape', 'breast' ], trunk: [ 'breast', 'vent' ], tail: [ 'vent', 'tip' ] };
const RAD = Math.PI / 180;

export function sleeveOf( folder, name ) {

	const file = join( folder, 'sleeves', `${ name }.sleeve` );
	if ( ! existsSync( file ) ) throw new Error( `the library has no '${ name }' ( unroll.mjs makes it )` );
	return readSleeve( readFileSync( file ) );

}

const meanOf = ( { far }, r ) => { let s = 0; for ( let c = 0; c < COLUMNS; c ++ ) s += far[ r * COLUMNS + c ]; return s / COLUMNS; };
/** By how much a map is brought to the common size; one that has a head alone tells how thick its trunk would be. */
const sizeOf = ( map ) => { const { at } = rowsOf( map.sort ); let most = 0; for ( let r = at.breast; r <= at.vent; r ++ ) most = Math.max( most, meanOf( map, r ) ); return THICK / ( map.thick ?? most ); };

/** Rows of a map made wider and higher by a pair of numbers a row: each place moves with the section, and the section is told anew. */
function widened( far, of ) {

	const out = new Float32Array( far.length ), ring = new Float64Array( COLUMNS * 2 );
	for ( let r = 0; r < far.length / COLUMNS; r ++ ) {

		const [ wide, high ] = of( r ), o = r * COLUMNS;
		if ( Math.abs( wide - high ) < 1e-4 ) { for ( let c = 0; c < COLUMNS; c ++ ) out[ o + c ] = far[ o + c ] * wide; continue; }
		for ( let c = 0; c < COLUMNS; c ++ ) { const a = Math.PI * c / ROUND, x = far[ o + c ] * Math.sin( a ) * wide, y = far[ o + c ] * Math.cos( a ) * high; ring[ c * 2 ] = Math.atan2( x, y ); ring[ c * 2 + 1 ] = Math.hypot( x, y ); }
		for ( let c = 0, k = 0; c < COLUMNS; c ++ ) { const a = Math.PI * c / ROUND; while ( k < ROUND - 1 && ring[ k * 2 + 2 ] < a ) k ++; const t = Math.max( 0, Math.min( 1, ( a - ring[ k * 2 ] ) / ( ring[ k * 2 + 2 ] - ring[ k * 2 ] || 1 ) ) ); out[ o + c ] = mix( ring[ k * 2 + 1 ], ring[ k * 2 + 3 ], t ); }

	}
	return out;

}

/** The body's one map: every stretch the sum of its animals. */
function summed( folder, { mix: shares, grow = {}, long = {}, girth = [] } ) {

	const { at, all, first, last } = rowsOf( 'body' ), of = regionsAlong( 'body', STRETCHES ), names = [ ...new Set( Object.values( shares ).flatMap( ( s ) => Object.keys( s ) ) ) ], maps = names.map( ( n ) => sleeveOf( folder, n ) ), sizes = maps.map( sizeOf );
	const far = new Float32Array( all * COLUMNS ), step = new Float32Array( all ), rise = new Float32Array( all ), eye = { row: 0, column: 0, out: 0, r: 0 };
	let seen = 0;
	for ( const [ stretch, on ] of Object.entries( of ) ) {

		const share = shares[ stretch ] ?? shares.body, sum = Object.values( share ).reduce( ( a, b ) => a + b, 0 ), thick = grow[ stretch ] ?? 1, far_ = long[ stretch ] ?? 1;
		for ( const [ name, part ] of Object.entries( share ) ) {

			const i = names.indexOf( name ), map = maps[ i ], k = sizes[ i ] * part / sum;
			for ( let r = 0; r < all; r ++ ) { if ( ! on[ r ] ) continue; step[ r ] += on[ r ] * k * map.step[ r ] * far_; rise[ r ] += on[ r ] * part / sum * map.rise[ r ]; for ( let c = 0; c < COLUMNS; c ++ ) far[ r * COLUMNS + c ] += on[ r ] * k * thick * map.far[ r * COLUMNS + c ]; }
			if ( stretch === 'head' && map.eye ) { seen += part; for ( const key of [ 'row', 'column' ] ) eye[ key ] += part * map.eye[ key ]; for ( const key of [ 'out', 'r' ] ) eye[ key ] += part * sizes[ i ] * thick * map.eye[ key ]; }

		}

	}
	// ( shares beyond the whole may draw a section in to nothing: a tenth of its mean is the least; and a tail runs out no thinner than a skin can be drawn round )
	for ( let r = at.vent; r <= last; r ++ ) { const mean = meanOf( { far }, r ), by = mean < THIN ? THIN / mean : 1; for ( let c = 0; c < COLUMNS; c ++ ) far[ r * COLUMNS + c ] *= by; }
	for ( let r = 0; r < all; r ++ ) { const least = 0.1 * meanOf( { far }, r ); for ( let c = 0; c < COLUMNS; c ++ ) far[ r * COLUMNS + c ] = Math.max( least, far[ r * COLUMNS + c ] ); }
	const knots = Object.keys( at ), rowAt = ( w ) => { if ( typeof w === 'string' ) return at[ w ]; const [ k, t ] = w, n = knots.indexOf( k ); return mix( at[ k ], at[ knots[ n + 1 ] ] ?? last, t ); };
	const keys = girth.map( ( { on, reach, wide = 1, high = 1 } ) => { const m = rowAt( on ); return { m, a: rowAt( reach[ 0 ] ), b: rowAt( reach[ 1 ] ), wide, high }; } ), swelled = keys.length ? widened( far, ( r ) => keys.reduce( ( [ w, h ], k ) => { const t = r < k.m ? smooth( k.a, k.m, r ) : k.b > k.m ? 1 - smooth( k.m, k.b, r ) : 1; return [ w * ( 1 + ( k.wide - 1 ) * t ), h * ( 1 + ( k.high - 1 ) * t ) ]; }, [ 1, 1 ] ) ) : far;
	for ( const key of Object.keys( eye ) ) eye[ key ] /= seen || 1;
	return { map: { sort: 'body', step, rise, far: swelled }, eye: seen ? eye : null, rowAt, lip: maps.map( ( m, i ) => ( { lip: m.lip, w: ( shares.head ?? shares.body )[ names[ i ] ] ?? 0 } ) ).sort( ( a, b ) => b.w - a.w )[ 0 ].lip, credit: [ ...new Set( maps.map( ( m ) => m.credit ) ) ], first, last };

}

/**
 * A bird's face made round again where its beak was cut off: from behind the eye the head runs out ahead as the half of an egg does, `long` times as
 * far as it did on the birds it is of. `eye`: moved out onto it by whoever lays it.
 */
function faced( { step, far }, { long = 1, full = 2.2, from = 0.5 } = {} ) {

	const { at, first } = rowsOf( 'body' ), g = Math.round( mix( at.gape, at.nape, 0.12 ) ), ring = Float64Array.from( { length: COLUMNS }, ( _, c ) => { let s = 0, w = 0; for ( let r = g - 8; r <= g + 8; r ++ ) { const k = Math.exp( - 0.5 * ( ( r - g ) / 4 ) ** 2 ); s += k * far[ r * COLUMNS + c ]; w += k; } return s / w; } );
	let ahead = 0;
	const before = new Float64Array( g + 1 );
	for ( let r = g; r > first; r -- ) before[ r - 1 ] = before[ r ] + step[ r ];
	for ( let c = 0; c < COLUMNS; c ++ ) ahead += far[ c ] / COLUMNS;
	const deep = long * ( before[ first ] + ahead ), thin = ( x ) => x >= deep ? 0 : ( 1 - Math.max( 0, x / deep ) ** full ) ** ( 1 / full );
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

/** The bones of a leg, by the pair it is of. */
const LEGS = { fore: [ 'humerus', 'radius', 'hand', 'fingers' ], hind: [ 'femur', 'tibia', 'foot', 'toes' ] };

/**
 * What else an animal is unrolled into, laid where it lay on it: the sum of the maps `<animal>-<part>`. `moved`: from its place there, `long`: how much
 * further its knots lie from the first one, `ends`: how far its last knot is moved, the others with it in their share, `grow`: how much thicker it is, for all of it or
 * knot by knot, `wide` and `high`: its sections.
 */
function partOf( folder, part, { of, grow = 1, long = 1, wide = 1, high = 1, move = [ 0, 0, 0 ], ends = [ 0, 0, 0 ] }, body, front ) {

	const names = Object.keys( of ), sum = names.reduce( ( s, n ) => s + of[ n ], 0 ), maps = names.map( ( n ) => sleeveOf( folder, `${ n }-${ part }` ) ), owners = names.map( ( n ) => sleeveOf( folder, n ) ), { sort } = maps[ 0 ], { at, all, first, last } = rowsOf( sort ), knots = SORTS[ sort ].knots, waist = body.line.at[ rowsOf( 'body' ).at.waist ];
	const far = new Float32Array( all * COLUMNS ), places = knots.map( () => [ 0, 0, 0 ] ), thick = Array.isArray( grow ) ? throughout( knots.map( ( k ) => at[ k ] ), grow ) : () => grow;
	maps.forEach( ( map, i ) => {

		const w = of[ names[ i ] ] / sum, k = sizeOf( owners[ i ] ), from = owners[ i ].places[ SORTS.body.knots.indexOf( 'waist' ) ];
		for ( let j = 0; j < far.length; j ++ ) far[ j ] += w * k * map.far[ j ] * thick( Math.max( first, Math.min( last, Math.floor( j / COLUMNS ) ) ) );
		places.forEach( ( p, q ) => { places[ q ] = add( p, sub( map.places[ q ], from ), w * k ); } );

	} );
	const root = places[ 0 ], whole = size( sub( places.at( - 1 ), root ) ), own = places.map( ( p ) => add( add( add( add( root, sub( p, root ), long ), ends, size( sub( p, root ) ) / whole ), move ), waist ) ), map = { sort, far: wide === high ? far.map( ( v ) => v * wide ) : widened( far, () => [ wide, high ] ) };
	if ( sort === 'shell' ) for ( const p of own ) p[ 0 ] = 0;
	return { map, line: through( sort, own, front ), rows: { at, all, first, last }, credit: maps.map( ( m ) => m.credit ) };

}

/** How a row's flesh follows a chain of bones that meet at the rows `cuts`: evenly from one into the next about each joint. */
function followed( row, cuts, names ) {

	const out = [];
	names.forEach( ( name, k ) => {

		const soft = ( j ) => 0.4 * Math.min( ( cuts[ j ] - ( cuts[ j - 1 ] ?? - Infinity ) ), ( cuts[ j + 1 ] ?? Infinity ) - cuts[ j ] ), w = ( k ? smooth( cuts[ k ] - soft( k ), cuts[ k ] + soft( k ), row ) : 1 ) * ( k < names.length - 1 ? 1 - smooth( cuts[ k + 1 ] - soft( k + 1 ), cuts[ k + 1 ] + soft( k + 1 ), row ) : 1 );
		if ( w > 0 ) out.push( [ name, w ] );

	} );
	const sum = out.reduce( ( s, [ , w ] ) => s + w, 0 );
	return out.map( ( [ n, w ] ) => [ n, w / sum ] );

}

/** Claws round the end of a foot, `many` of them `spread` degrees to either side of straight ahead, so long and so thick at the root, their tips drawn down. */
function clawsOf( { map, line, rows: { all, last } }, { many = 5, spread = 60, long, r, droop = 0.5, stuff = 'claw' }, bone ) {

	return Array.from( { length: many }, ( _, i ) => {

		const a = many > 1 ? spread * ( 1 - 2 * i / ( many - 1 ) ) : 0, row = last + ( all - 1 - last ) * ( 1 - Math.abs( a ) / 90 ), column = a >= 0 ? 0 : ROUND, k = Math.min( all - 1.001, row ), skin = placeOn( map, line, k, column ), way = unit( add( times( line.back[ last ], Math.cos( a * RAD ) ), line.up[ last ], Math.sin( a * RAD ) ) ), from = add( skin, way, - 0.35 * long ), down = [ 0, - 1, 0 ];
		return { stuff, bone, beams: [ { path: [ from, add( from, way, 0.5 * long ), add( add( from, way, 0.95 * long ), down, 0.12 * droop * long ), add( add( from, way, 1.3 * long ), down, 0.42 * droop * long ) ], r: [ r, r, 0.72 * r, 0.12 * r ] } ], cell: Math.max( 0.5, 0.22 * r ), furrow: 0 };

	} );

}

/** The joints along the body: how many links its trunk, its neck and its tail have. */
function jointsOf( { map, line, rowAt }, { trunk = 6, neck = 4, tail = 8 }, beyond = 0 ) {

	const { at, first, last } = rowsOf( 'body' ), run = [ 0 ];
	for ( let r = first + 1; r <= last; r ++ ) run.push( run[ r - first - 1 ] + map.step[ r ] );
	const along = ( row ) => { const q = Math.max( first, Math.min( last, row ) ) - first, k = Math.min( run.length - 2, Math.floor( q ) ); return mix( run[ k ], run[ k + 1 ], q - k ); }, place = ( s ) => { let k = 0; while ( k < run.length - 2 && run[ k + 1 ] < s ) k ++; const t = ( s - run[ k ] ) / ( run[ k + 1 ] - run[ k ] || 1 ), a = line.at[ first + k ], b = line.at[ first + k + 1 ]; return add( a, sub( b, a ), Math.max( 0, Math.min( 1, t ) ) ); };
	const s = Object.fromEntries( Object.keys( at ).map( ( k ) => [ k, along( at[ k ] ) ] ) ), cut = ( from, to, n ) => Array.from( { length: n + 1 }, ( _, i ) => mix( from, to, i / n ) ), T = cut( s.vent, s.breast, trunk ), N = cut( s.breast, s.nape, neck ), Z = cut( s.vent, s.tip, tail );
	const name = ( i ) => i === 0 ? 'pelvis' : i === trunk - 1 ? 'chest' : `spine${ i }`, bones = [], links = [];
	const put = ( called, parent, from, to ) => { bones.push( { name: called, ...parent && { parent }, from: place( from ), to: place( to ) } ); links.push( { name: called, from: Math.min( from, to ), to: Math.max( from, to ) } ); };
	put( 'pelvis', null, T[ 1 ], T[ 0 ] );
	for ( let i = 1; i < trunk; i ++ ) put( name( i ), name( i - 1 ), T[ i ], T[ i + 1 ] );
	for ( let i = 0; i < neck; i ++ ) put( `neck${ i + 1 }`, i ? `neck${ i }` : 'chest', N[ i ], N[ i + 1 ] );
	put( 'head', `neck${ neck }`, s.nape, 0 );
	for ( let i = 0; i < tail; i ++ ) put( `tail${ i + 1 }`, i ? `tail${ i }` : 'pelvis', Z[ i ], Z[ i + 1 ] );
	// ( a fin at its end bends on as the tail does )
	if ( beyond ) for ( let i = 0; i < 2; i ++ ) { const end = place( s.tip ), back = line.back[ at.tip ], a = beyond * i / 2, b = beyond * ( i + 1 ) / 2; bones.push( { name: `tail${ tail + i + 1 }`, parent: `tail${ tail + i }`, from: add( end, back, a ), to: add( end, back, b ) } ); links.push( { name: `tail${ tail + i + 1 }`, from: s.tip + a, to: s.tip + b } ); }
	links.sort( ( a, b ) => a.from - b.from );
	/** How what lies so far along follows them: one passes into the next evenly about the joint between them, as far as half the shorter one. */
	const sharesAt = ( d ) => {

		const out = [];
		let k = links.findIndex( ( l ) => d < l.to );
		if ( k < 0 ) k = links.length - 1;
		const l = links[ k ], half = ( o ) => o ? 0.5 * Math.min( l.to - l.from, o.to - o.from ) : 0, before = half( links[ k - 1 ] ), after = half( links[ k + 1 ] );
		const a = before ? 0.5 * Math.max( 0, 1 - ( d - l.from ) / before ) ** 2 : 0, b = after ? 0.5 * Math.max( 0, 1 - ( l.to - d ) / after ) ** 2 : 0;
		if ( a > 0 ) out.push( [ links[ k - 1 ].name, a ] );
		if ( b > 0 ) out.push( [ links[ k + 1 ].name, b ] );
		out.push( [ l.name, 1 - a - b ] );
		return out;

	};
	return { bones, sharesAt, shares: ( row ) => sharesAt( along( row ) ), along, place, s };

}

/** An eye in the skin at a place that looks `out` and whose skin runs back along `behind`: an opening, round or longer than it is open, on a ball that lies `proud` of the skin by a share of its size. */
export function socket( at, out, behind, r, { long = 1, open = 1, proud = 0.3, slant = 0 } ) {

	const back = squareTo( behind, out ), above = squareTo( [ 0, 1, 0 ], out ), across = squareTo( add( back, above, Math.tan( slant * RAD ) ), out ), up = cross( across, out )[ 1 ] < 0 ? times( cross( across, out ), - 1 ) : cross( across, out ), middle = add( at, out, - r * ( 1 - proud ) ), a = 0.84 * r;
	const edge = [ - 1, - 0.92, - 0.7, - 0.38, 0, 0.38, 0.7, 0.92, 1 ].map( ( x ) => { const h = a * open * Math.sqrt( Math.max( 0, 1 - x * x ) ); return { at: x * a * long, top: h, bottom: - h }; } );
	return { eye: { at: middle, ball: r, lid: r * 1.045, out, across, up, edge }, look: times( out, 2 * r ), hole: { at, reach: 0.72 * a * Math.min( 1, open ) }, r };

}

/** An eye's opening: round, or longer than it is open, on a ball that looks the way the skin looks there. */
function eyeOf( { map, line }, eye, { size: large = 1, up: raise = 0, ahead = 0, ...how } ) {

	const r = eye.r * large, row = eye.row - ahead, column = eye.column - raise, at = placeOn( map, line, row, column ), d = 7, along = sub( placeOn( map, line, row + d, column ), placeOn( map, line, row - d, column ) ), round = sub( placeOn( map, line, row, column + d ), placeOn( map, line, row, column - d ) );
	let out = unit( cross( along, round ) );
	if ( out[ 0 ] < 0 ) out = times( out, - 1 );
	return socket( at, out, line.back[ Math.round( row ) ], r, how );

}

/** Every point of the skin set on the form itself: along the way in which that grows, a little at a time. */
export function settled( { P, I, middle }, at, cell ) {

	const Q = Float64Array.from( P ), e = 0.12 * cell;
	for ( let i = 0; i < Q.length; i += 3 ) {

		// ( the way it grows is asked once, a point moves by less than that turns )
		const mid = middle[ i / 3 ], d0 = at( Q[ i ], Q[ i + 1 ], Q[ i + 2 ] ), g = [ mid ? 0 : ( at( Q[ i ] + e, Q[ i + 1 ], Q[ i + 2 ] ) - d0 ) / e, ( at( Q[ i ], Q[ i + 1 ] + e, Q[ i + 2 ] ) - d0 ) / e, ( at( Q[ i ], Q[ i + 1 ], Q[ i + 2 ] + e ) - d0 ) / e ], l = Math.max( 0.25, g[ 0 ] ** 2 + g[ 1 ] ** 2 + g[ 2 ] ** 2 );
		for ( let turn = 0, d = d0; turn < 3 && Math.abs( d ) > 0.01 * e; turn ++, d = at( Q[ i ], Q[ i + 1 ], Q[ i + 2 ] ) ) {

			const by = Math.max( - cell, Math.min( cell, d / l ) );
			for ( let c = 0; c < 3; c ++ ) Q[ i + c ] -= by * g[ c ];
			if ( ! mid && Q[ i ] < 1e-3 ) Q[ i ] = 1e-3;

		}

	}
	return { P: Q, I, middle };

}

/** The base and what else pull.mjs asks of a body that its card tells as a figure. */
export function rolledOf( folder, figure ) {

	const body = summed( folder, figure ), { at, first, last, all } = rowsOf( 'body' ), { map } = body, told = figure.line ?? {}, knots = Object.keys( at ), straight = figure.stands ? map.rise : new Float32Array( all );
	// ( lying on the ground: its line is as high everywhere as its belly is deep there, but for the head, which is held level )
	if ( figure.lies ) for ( let r = first + 1; r < last; r ++ ) { const a = Math.max( first, r - 9 ), b = Math.min( last, r + 9 ); let run = 0; for ( let k = a + 1; k <= b; k ++ ) run += map.step[ k ]; straight[ r ] = smooth( at.nape, at.breast, r ) * Math.atan2( map.far[ a * COLUMNS + ROUND ] - map.far[ b * COLUMNS + ROUND ], run ); }
	if ( figure.beak ) {

		faced( map, figure.face );
		// ( where the neck comes out of the breast the sections turn about, and their edges stand out: they are evened out along the rows )
		const was = map.far.slice(), w = 9;
		for ( let r = at.nape - 10; r < at.tip; r ++ ) { const on = 0.9 * smooth( at.nape - 10, at.nape + 20, r ); for ( let c = 0; c < COLUMNS; c ++ ) { let s = 0, sum = 0; for ( let k = Math.max( first, r - 2 * w ); k <= Math.min( last, r + 2 * w ); k ++ ) { const e = Math.exp( - 0.5 * ( ( k - r ) / w ) ** 2 ); s += e * was[ k * COLUMNS + c ]; sum += e; } map.far[ r * COLUMNS + c ] = mix( was[ r * COLUMNS + c ], s / sum, on ); } }

	}
	// ( an open mouth: the map is shut over it, so the hollow's bottom is drawn in from the lips )
	const hollow = body.lip && ( figure.mouth ?? 0.2 ) < 1;
	if ( hollow ) for ( let r = 0; r < first; r ++ ) for ( let c = 0; c < COLUMNS; c ++ ) map.far[ r * COLUMNS + c ] *= mix( figure.mouth ?? 0.2, 1, smooth( body.lip - 9, body.lip + 2, r ) );
	// ( where a fin stands round the tail's end, that is no ball but runs out flat )
	if ( Object.values( figure.fins ?? {} ).some( ( f ) => ! f.on ) ) for ( let r = last + 1; r < all; r ++ ) { const a = Math.PI / 2 * ( r - last ) / ( all - 1 - last ), short = 0.6 * map.far[ last * COLUMNS + ROUND / 2 ]; for ( let c = 0; c < COLUMNS; c ++ ) map.far[ r * COLUMNS + c ] = 1 / Math.hypot( Math.cos( a ) / map.far[ last * COLUMNS + c ], Math.sin( a ) / short ); }
	// which way its line runs at rest: as the animals it is of stood, straight, or as the card says at the knots it names
	const named = knots.filter( ( k ) => told[ k ] !== undefined ), given = named.length ? throughout( named.map( ( k ) => at[ k ] ), named.map( ( k ) => told[ k ] * RAD ) ) : null;
	body.line = laid( map, given ? Float32Array.from( { length: all }, ( _, r ) => given( r ) + ( figure.lies ? straight[ r ] : 0 ) ) : straight, 'vent', [ 0, figure.lies ? map.far[ at.vent * COLUMNS + ROUND ] : 0, 0 ] );
	const fins = figure.fins ?? {}, joints = jointsOf( body, figure.links ?? {}, endOf( fins ) ), head = joints.s.nape, reach = map.far.subarray( 0, at.nape * COLUMNS ).reduce( ( a, b ) => Math.max( a, b ), 0 );
	// what it has besides: a shell, legs; it stands on them, so all of it is lifted until they are on the ground
	const shell = figure.shell && partOf( folder, 'shell', figure.shell, body, [ 0, 1, 0 ] ), limbs = Object.entries( figure.limbs ?? {} ).map( ( [ pair, l ] ) => { const made = partOf( folder, pair, l, body, [ 0, 0, 1 ] ); return { ...made, pair, names: LEGS[ pair ], claws: l.claws ? clawsOf( made, l.claws, LEGS[ pair ][ 3 ] ) : [] }; } );
	if ( limbs.length ) {

		let low = Infinity;
		for ( const { map: m, line, rows, claws } of limbs ) { for ( let r = rows.at.ball; r < rows.all - 1; r ++ ) for ( let c = 0; c < COLUMNS; c += 4 ) low = Math.min( low, placeOn( m, line, r, c )[ 1 ] ); for ( const { beams } of claws ) low = Math.min( low, beams[ 0 ].path.at( - 1 )[ 1 ] ); }
		const lift = ( at ) => at.forEach( ( p, i ) => { at[ i ] = [ p[ 0 ], p[ 1 ] - low, p[ 2 ] ]; } );
		for ( const { at } of [ body.line, ...shell ? [ shell.line ] : [], ...limbs.map( ( l ) => l.line ) ] ) lift( at );
		for ( const l of limbs ) for ( const { beams } of l.claws ) lift( beams[ 0 ].path );
		for ( const b of joints.bones ) for ( const k of [ 'from', 'to' ] ) b[ k ] = [ b[ k ][ 0 ], b[ k ][ 1 ] - low, b[ k ][ 2 ] ];

	}
	// ( a bird's legs are made, not unrolled: it is lifted onto them in the same way )
	const { shanks, wings, tail: fan, beak: bill } = figure;
	let legs = shanks && legJoints( shanks, body );
	if ( legs ) { const { stands } = legs, up = ( p ) => [ p[ 0 ], p[ 1 ] - stands, p[ 2 ] ]; body.line.at = body.line.at.map( up ); for ( const b of joints.bones ) { b.from = up( b.from ); b.to = up( b.to ); } legs = { ...legJoints( shanks, body ) }; }
	const leg = legs && legOf( shanks, legs ), solid = sleeve( map, body.line ), others = [ ...shell ? [ { ...shell, name: 'shell' } ] : [], ...limbs.map( ( l ) => ( { ...l, name: l.pair } ) ) ].map( ( o ) => ( { ...o, solid: sleeve( o.map, o.line ), melt: o.name === 'shell' ? 0 : figure.limbs[ o.name ].melt ?? 6 } ) );
	if ( leg ) others.push( { name: 'thigh', solid: leg.thigh.solid, thick: leg.thigh.thick, melt: 0.6 * leg.thigh.thick } );
	const volumes = [ { kind: 'made', name: 'body', solid }, ...others.map( ( o ) => ( { kind: 'made', name: o.name, solid: o.solid, melt: o.melt } ) ) ];
	let thin = Infinity;
	for ( let r = first; r <= last - 4; r ++ ) thin = Math.min( thin, meanOf( map, r ) );
	const cell = Math.max( THICK / 26, Math.min( THICK / 9, 0.62 * thin ) ), melt = figure.melt ?? 0, field = melted( solidsOf( volumes, {} ), volumes.map( ( v ) => v.melt ?? melt ) );
	const half = leftOf( welded( skinOf( volumes, { cell, melt, loose: 2 } ) ), 0.02 * cell ), middleOf = ( P ) => Uint8Array.from( { length: P.length / 3 }, ( _, i ) => Number( P[ i * 3 ] === 0 ) );
	const nearHead = Array.from( { length: 5 }, ( _, i ) => ( { at: joints.place( joints.s.nape * i / 4 ), reach: 0.9 * reach, cell: ( head + reach ) / 150 } ) ), fine = [ ...nearHead, ...others.map( ( o ) => ( { at: o.solid.middle, reach: o.solid.reach, cell: o.name === 'shell' ? 3.2 : 3.6 } ) ), ...figure.fine ?? [] ];
	const wanted = ( x, y, z ) => fine.reduce( ( least, f ) => Math.min( least, f.cell + 0.2 * Math.max( 0, Math.hypot( x - f.at[ 0 ], y - f.at[ 1 ], z - f.at[ 2 ] ) - f.reach ) ), 1.6 * cell );
	const set = settled( refine( { ...half, middle: middleOf( half.P ), fields: {} }, wanted ), field, cell ), eye = body.eye && eyeOf( body, body.eye, figure.eyes ?? {} ), { P, I } = eye ? opened( set, eye.hole ) : set, base = known( { P, I } );
	const bones = [ ...joints.bones, ...eye ? [ { name: 'eye', parent: 'head', from: eye.eye.at, to: add( eye.eye.at, eye.look ) } ] : [] ], each = new Map(), share = ( name ) => { if ( ! each.has( name ) ) each.set( name, new Float64Array( base.n ) ); return each.get( name ); };
	// ( of which of them a place is the skin: the one it lies on; where a leg leaves the body its skin is held fast by it )
	const trunk = ( d ) => joints.shares( d ), limbOf = ( o, row ) => followed( row, [ 0, o.rows.at.knee, o.rows.at.heel, o.rows.at.ball ], o.names.map( ( n ) => `${ n }.L` ) );
	for ( let i = 0; i < base.n; i ++ ) {

		const p = [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ], own = solid.at( ...p ), d = others.map( ( o ) => o.solid.at( ...p ) ), k = d.reduce( ( a, v, j ) => v < ( a < 0 ? own : d[ a ] ) ? j : a, - 1 ), o = others[ k ];
		if ( ! o ) { for ( const [ name, w ] of trunk( solid.row( ...p ) ) ) share( name )[ i ] += w; continue; }
		if ( o.name === 'shell' ) { share( 'shell' )[ i ] = 1; continue; }
		if ( o.name === 'thigh' ) { const held = 1 - smooth( 0, 0.9 * o.thick, own ); share( 'tibia.L' )[ i ] += 1 - held; if ( held > 0 ) for ( const [ name, w ] of trunk( solid.row( ...p ) ) ) share( name )[ i ] += w * held; continue; }
		const row = o.solid.row( ...p ), off = Math.min( own, ...d.filter( ( _, j ) => others[ j ].name === 'shell' ) ), held = 1 - smooth( 0, 0.7 * meanOf( o.map, Math.floor( row ) ), off );
		for ( const [ name, w ] of limbOf( o, row ) ) share( name )[ i ] += w * ( 1 - held );
		if ( held > 0 ) for ( const [ name, w ] of own <= off + 1e-6 || ! shell ? trunk( solid.row( ...p ) ) : [ [ 'shell', 1 ] ] ) share( name )[ i ] += w * held;

	}
	if ( shell ) { const end = ( r, k ) => add( shell.line.at[ k ], shell.line.back[ k ], ( r ? 1 : - 1 ) * shell.map.far[ r * COLUMNS ] ); bones.push( { name: 'shell', parent: 'pelvis', from: end( 0, shell.rows.first ), to: end( shell.rows.all - 1, shell.rows.last ) } ); }
	for ( const { pair, names, rows, line } of limbs ) { const K = [ rows.at.root, rows.at.knee, rows.at.heel, rows.at.ball, rows.last ].map( ( r ) => line.at[ r ] ); names.forEach( ( name, k ) => bones.push( { name, parent: k ? names[ k - 1 ] : pair === 'fore' ? 'chest' : 'pelvis', from: K[ k ], to: K[ k + 1 ] } ) ); }
	const sheets = Object.entries( fins ).map( ( [ name, f ] ) => finOf( name, f, body, joints ) );
	bones.push( ...sheets.flatMap( ( f ) => f.bones ) );
	const on = ( row, column ) => [ '', ...placeOn( map, body.line, row, column ) ], beak = bill && beakOf( bill, body, meanOf( map, at.eye ) ), wing = wings && wingOf( wings, body );
	if ( beak ) bones.push( beak.jaw );
	if ( leg ) bones.push( ...[ [ 'femur', 'pelvis', legs.hip, legs.knee ], [ 'tibia', 'femur', legs.knee, legs.heel ], [ 'foot', 'tibia', legs.heel, legs.ball ], [ 'toes', 'foot', legs.ball, leg.toe ] ].map( ( [ name, parent, from, to ] ) => ( { name, parent, from, to } ) ) );
	if ( wing ) bones.push( ...wing.bones );
	if ( fan ) bones.push( ...tailOf( fan, body ) );
	/** The skins that are not the body's: each point follows the bones it names. */
	const linings = ( names ) => [ ...sheets.map( ( { P, I, inner, high, each: held } ) => ( { part: 'fin', P, I, inner, high, held: ( name, i ) => held.get( name )?.[ i ] ?? 0 } ) ), ...( beak?.skins ?? [] ).map( ( { bone, ...skin } ) => ( { ...skin, held: ( name ) => Number( name === bone ) } ) ), ...[ leg?.skin, wing?.skin ].filter( Boolean ).map( ( { follows, ...skin } ) => ( { ...skin, held: ( name, i ) => follows.find( ( f ) => `${ f[ 0 ] }.L` === name )?.[ 1 ][ i ] ?? 0 } ) ) ].map( ( { held, ...skin } ) => ( { ...skin, weights: Float64Array.from( { length: skin.P.length / 3 * names.length }, ( _, i ) => held( names[ i % names.length ], Math.floor( i / names.length ) ) ) } ) );
	return {
		base, places: base.P.slice(), bones, each, chains: [], mouth: ( names ) => ( { linings: linings( names ), teeth: [] } ), claws: ( names ) => grownHorns( [ ...limbs.flatMap( ( l ) => l.claws ), ...leg?.horns ?? [] ], names ), credit: [ ...new Set( [ ...body.credit, ...others.flatMap( ( o ) => o.credit ) ] ) ], eye, map, line: body.line, joints,
		plan: {
			bones, cell: 1e6, fine: [ { at: [ 0, 0, 0 ], reach: 0, cell: 1e6 } ], soft: { mouth: 4 },
			bare: hollow ? { mouth: [ { kind: 'ball', name: 'mouth', at: placeOn( map, body.line, 0, 0 ), r: [ 0, 1, 2 ].map( () => 0.8 * meanOf( map, Math.round( body.lip ) ) ) } ] } : {}, eye: eye?.eye, look: eye?.look, frames: { head: { at: [ 0, 0, 0 ], pitch: 0 } },
			marks: { nose: on( 0, 0 ), chin: on( first * 0.6, ROUND ), corner: on( at.gape, 0.62 * ROUND ), head: [ '', ...body.line.at[ Math.round( mix( at.eye, at.nape, 0.3 ) ) ] ], tail: on( all - 1.001, 0 ) , ...beak?.marks },
		},
		say: `${ base.n } points, ${ ( joints.s.tip ).toFixed( 0 ) } long, its head ${ head.toFixed( 0 ) }`,
	};

}

