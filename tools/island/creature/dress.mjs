// What a body wears besides its flesh: fins, a beak, a bird's legs and wings, the long feathers of its tail, claws. Each of them asks the body for places
// ( so far behind the eye, a quarter of the way down the flank ), and finds them on every body in the same way: on a map of its skin, row by row along its spine
// and all the way round ( sleeve.ts ). A body that was not unrolled has such a map too: it is read off its form here.
import { add, clamp, mix, size, smooth, sub, times, unit } from '../../../packages/render/creature/Vec.ts';
import { number, on } from './animal.mjs';
import { endOf, finOf } from './fins.mjs';
import { beakOf, legJoints, legOf, tailOf, wingOf } from './plucked.mjs';
import { COLUMNS, leanOf, placeOn, ROUND, rowsOf, SORTS } from './sleeve.ts';

const RAD = Math.PI / 180;

/** A place along a body as a row of its map: a knot, or so far from one to the next. */
export const rowFor = ( w ) => { const { at, last } = rowsOf( 'body' ), knots = SORTS.body.knots; if ( typeof w === 'string' ) return at[ w ]; const [ k, t ] = w; return mix( at[ k ], at[ knots[ knots.indexOf( k ) + 1 ] ] ?? last, t ); };

/** The map of a body: how far its skin is from its spine. `knots`: where along the spine each of the map's knots lies. */
export function mapOf( form, spine, knots, step = 2 ) {

	const { at: K, first, last, all } = rowsOf( 'body' ), names = SORTS.body.knots, X = Float64Array.from( { length: all }, ( _, r ) => { const q = clamp( r, first, last ); let k = 0; while ( k < names.length - 2 && q > K[ names[ k + 1 ] ] ) k ++; const a = K[ names[ k ] ], b = K[ names[ k + 1 ] ]; return mix( knots[ names[ k ] ], knots[ names[ k + 1 ] ], ( q - a ) / ( b - a ) ); } ), far = new Float32Array( all * COLUMNS ), line = lineAlong( spine, X );
	for ( let r = 0; r < all; r ++ ) for ( let c = 0, lean = leanOf( 'body', r ); c < COLUMNS; c ++ ) {

		const o = line.at[ r ], a = Math.PI * c / ROUND, s = Math.sin( lean ), way = add( add( times( line.back[ r ], - Math.cos( lean ) ), line.up[ r ], s * Math.cos( a ) ), [ 1, 0, 0 ], s * Math.sin( a ) );
		let l = 0, was = form.at( ...o ), now = was;
		while ( now < 0 && l < 2000 ) { was = now; l += step; now = form.at( ...add( o, way, l ) ); }
		far[ r * COLUMNS + c ] = Math.max( 1, now === was ? 1 : l - step * now / ( now - was ) );

	}
	const steps = new Float32Array( all );
	for ( let r = first + 1; r <= last; r ++ ) steps[ r ] = size( sub( line.at[ r ], line.at[ r - 1 ] ) );
	/** The row at a place of the spine. */
	const rowOf = ( x ) => { let a = first, b = last; while ( b - a > 1 ) { const m = ( a + b ) >> 1; if ( X[ m ] <= x ) a = m; else b = m; } return clamp( a + ( x - X[ a ] ) / ( X[ b ] - X[ a ] || 1 ), first, last ); };
	return { map: { sort: 'body', step: steps, far }, line, rowAt: rowFor, rowOf, X };

}

/** The map's own line, laid on the spine. */
export const lineAlong = ( spine, X ) => { const f = Array.from( X, ( x ) => on( spine, x ) ); return { at: f.map( ( o ) => o.at ), back: f.map( ( o ) => o.way ), up: f.map( ( o ) => o.up ) }; };

/** The joints along the body: how many links its trunk, its neck and its tail have, and what those of its trunk are called, from the hips on. */
export function jointsOf( { map, line }, { trunk = 6, neck = 4, tail = 8, names }, beyond = 0 ) {

	const { at, first, last } = rowsOf( 'body' ), run = [ 0 ];
	for ( let r = first + 1; r <= last; r ++ ) run.push( run[ r - first - 1 ] + map.step[ r ] );
	const along = ( row ) => { const q = Math.max( first, Math.min( last, row ) ) - first, k = Math.min( run.length - 2, Math.floor( q ) ); return mix( run[ k ], run[ k + 1 ], q - k ); }, place = ( s ) => { let k = 0; while ( k < run.length - 2 && run[ k + 1 ] < s ) k ++; const t = ( s - run[ k ] ) / ( run[ k + 1 ] - run[ k ] || 1 ), a = line.at[ first + k ], b = line.at[ first + k + 1 ]; return add( a, sub( b, a ), Math.max( 0, Math.min( 1, t ) ) ); };
	const s = Object.fromEntries( Object.keys( at ).map( ( k ) => [ k, along( at[ k ] ) ] ) ), cut = ( from, to, n ) => Array.from( { length: n + 1 }, ( _, i ) => mix( from, to, i / n ) ), T = cut( s.vent, s.breast, trunk ), N = cut( s.breast, s.nape, neck ), Z = cut( s.vent, s.tip, tail );
	const name = ( i ) => names?.[ i ] ?? ( i === 0 ? 'pelvis' : i === trunk - 1 ? 'chest' : `spine${ i }` ), bones = [], links = [];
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

/** How a row's flesh follows a chain of bones that meet at the rows `cuts`: evenly from one into the next about each joint. */
export function followed( row, cuts, names ) {

	const out = [];
	names.forEach( ( name, k ) => {

		const soft = ( j ) => 0.4 * Math.min( ( cuts[ j ] - ( cuts[ j - 1 ] ?? - Infinity ) ), ( cuts[ j + 1 ] ?? Infinity ) - cuts[ j ] ), w = ( k ? smooth( cuts[ k ] - soft( k ), cuts[ k ] + soft( k ), row ) : 1 ) * ( k < names.length - 1 ? 1 - smooth( cuts[ k + 1 ] - soft( k + 1 ), cuts[ k + 1 ] + soft( k + 1 ), row ) : 1 );
		if ( w > 0 ) out.push( [ name, w ] );

	} );
	const sum = out.reduce( ( s, [ , w ] ) => s + w, 0 );
	return out.map( ( [ n, w ] ) => [ n, w / sum ] );

}

/** The skins that are not the body's as the skin's file has them: each point follows the bones it names. */
export function skinsOf( { sheets = [], beak, leg, wing }, names ) {

	const all = [
		...sheets.map( ( { P, I, inner, high, each } ) => ( { part: 'fin', P, I, inner, high, held: ( name, i ) => each.get( name )?.[ i ] ?? 0 } ) ),
		...( beak?.skins ?? [] ).map( ( { bone, ...skin } ) => ( { ...skin, held: ( name ) => Number( name === bone ) } ) ),
		...[ leg?.skin, wing?.skin ].filter( Boolean ).map( ( { follows, ...skin } ) => ( { ...skin, held: ( name, i ) => follows.find( ( f ) => `${ f[ 0 ] }.L` === name )?.[ 1 ][ i ] ?? 0 } ) ),
	];
	return all.map( ( { held, ...skin } ) => ( { ...skin, weights: Float64Array.from( { length: skin.P.length / 3 * names.length }, ( _, i ) => held( names[ i % names.length ], Math.floor( i / names.length ) ) ) } ) );

}

/** Claws round the end of a limb's line, `many` of them, `spread` degrees to either side of straight ahead, so long and so thick at the root, their tips drawn down. */
export function clawsAt( form, line, { many = 5, spread = 60, long, r, droop = 0.5, stuff = 'claw' }, bone ) {

	const o = line.at.at( - 1 ), end = line.way.at( - 1 ), level = unit( [ end[ 0 ], 0, end[ 2 ] ] ), aside = [ level[ 2 ], 0, - level[ 0 ] ], thick = number( line.r, line.at.length - 1.001 );
	return Array.from( { length: many }, ( _, i ) => {

		const a = many > 1 ? spread * ( 1 - 2 * i / ( many - 1 ) ) * RAD : 0, way = unit( add( times( unit( end ), Math.cos( a ) ), aside, Math.sin( a ) ) );
		let l = 0; while ( l < 4 * thick && form.at( ...add( o, way, l ) ) < 0 ) l += 0.5;
		const from = add( add( o, way, l ), way, - 0.35 * long ), at = ( s, y ) => add( add( from, way, s * long ), [ 0, - 1, 0 ], y * droop * long );
		return { stuff, bone, path: [ from, at( 0.5, 0 ), at( 0.95, 0.12 ), at( 1.3, 0.42 ) ], r: [ r, r, 0.72 * r, 0.12 * r ] };

	} );

}

/** How high over the ground a body stands on a bird's legs, which are made and not its own: what lies so low is the ground. */
export const groundOf = ( { shanks }, body ) => shanks && legJoints( shanks, body ).stands;

/**
 * Everything of it that a card asks for ( `fins`, `beak`, `shanks`, `wings`, `tail`: packages/island/creature/Figure.ts ), put on a body: its skins, its bones, its horns, its marks,
 * and the `thigh` that the body's flesh runs into. `body`: its map, `joints`: how its spine bends.
 */
export function dressOf( { fins = {}, beak: bill, shanks, wings, tail: fan }, body, joints ) {

	const { map } = body, { at } = rowsOf( 'body' ), bones = [], sheets = Object.entries( fins ).map( ( [ name, f ] ) => finOf( name, f, body, joints ) );
	bones.push( ...sheets.flatMap( ( f ) => f.bones ) );
	// ( the head's radius: what lies below it, a neck or a breast that it is held before, is not of it )
	const eyeRow = Math.round( at.eye ), ring = map.far.subarray( eyeRow * COLUMNS, ( eyeRow + 1 ) * COLUMNS ), head = ring.reduce( ( a, b ) => a + Math.min( b, 1.3 * ring[ ROUND / 2 ] ), 0 ) / COLUMNS;
	const beak = bill && beakOf( bill, body, head ), wing = wings && wingOf( wings, body ), legs = shanks && legJoints( shanks, body ), leg = legs && legOf( shanks, legs );
	if ( beak ) bones.push( beak.jaw );
	if ( leg ) bones.push( ...[ [ 'femur', 'pelvis', legs.hip, legs.knee ], [ 'tibia', 'femur', legs.knee, legs.heel ], [ 'foot', 'tibia', legs.heel, legs.ball ], [ 'toes', 'foot', legs.ball, leg.toe ] ].map( ( [ name, parent, from, to ] ) => ( { name, parent, from, to } ) ) );
	if ( wing ) bones.push( ...wing.bones );
	if ( fan ) bones.push( ...tailOf( fan, body ) );
	return { bones, skins: { sheets, beak, leg, wing }, horns: leg?.horns ?? [], marks: Object.fromEntries( Object.entries( beak?.marks ?? {} ).map( ( [ k, v ] ) => [ k, v.slice( 1 ) ] ) ), thigh: leg?.thigh };

}

export { endOf, placeOn };
