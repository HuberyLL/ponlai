// A beast on four legs made of the library's animals, each on its own skin ( beast.mjs ), by two things alone, and not one triangle is drawn anew for either:
//
// It is pulled. One animal is the host, and its form goes so much of the way towards another's: every bone as long and the flesh round it as thick as that one's, whatever pose the two were sculpted in,
// and its face from place to place ( the eyes, the nose, the ears, the lips, and where the skull is felt from within ). Its folds and muscles ride along.
//
// It is grafted. Another animal's head is set on its neck: both skins are cut along one plane, led to one ring over the length of the neck, and sewn.
//
// Whatever stands on it, a horn, a barbel, a wing's arm, is told on the cat and carried over ( yardstick.mjs ).
import { add, cross, dot, size, squareTo, sub, times, unit } from '../../../packages/render/creature/Vec.ts';
import { alike, apart, bent } from './alike.mjs';
import { known } from './base.mjs';
import { beastOf, headLong } from './beast.mjs';
import { buildOf, evened, rebuilt } from './build.mjs';
import { eyeOf, rimOf } from './eye.mjs';
import { heldIn, strip } from './jaws.mjs';
import { NECK, TAIL, fourLegged } from './joints.mjs';
import { treeOf } from './near.mjs';
import { endsOf, placeOn } from './slit.mjs';
import { cutWhere, mixOf } from './split.mjs';
import { alongNeck } from './weights.mjs';
import { CAT, HIGH, catSkin, nearestOn } from './yardstick.mjs';

const at = ( P, i ) => [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ], mirror = ( v ) => [ - v[ 0 ], v[ 1 ], v[ 2 ] ], both = ( list ) => list.flatMap( ( v ) => v[ 0 ] ? [ v, mirror( v ) ] : [ v ] ), smooth = ( t ) => { const x = Math.max( 0, Math.min( 1, t ) ); return x * x * ( 3 - 2 * x ); };
const inMiddle = ( go ) => ( v, i ) => { const p = go( v, i ); return v[ 0 ] === 0 ? [ 0, p[ 1 ], p[ 2 ] ] : p; }, overAll = ( P, go ) => { const Q = new P.constructor( P.length ); for ( let i = 0; i < P.length; i += 3 ) Q.set( go( [ P[ i ], P[ i + 1 ], P[ i + 2 ] ], i / 3 ), i ); return Q; }, overEach = ( table, go ) => table && Object.fromEntries( Object.entries( table ).map( ( [ k, v ] ) => [ k, Array.isArray( v?.[ 0 ] ) ? v.map( go ) : Array.isArray( v ) ? go( v ) : v ] ) );
const HEAD = /^(head|jaw|ear|eye)/, LEGS = /^(scapula|humerus|radius|hand|fingers|femur|tibia|foot|toes)/;

/** An animal of the library with all that is told of it by a place: its `neck` ( weights.mjs ), and on its face the nose, the nostril, the ear's rim, the lids' and where horns were sawn off. All stand equally high; a head alone is as it was sculpted. */
async function animalOf( folder, name ) {

	const { default: table } = await import( `./bases/${ name }.mjs` ), b = beastOf( folder, table ), { eye, nose, nostril, ear } = table.places ?? {};
	const { hoof, horn } = table.bare ?? {}, a = { ...b, name, neck: table.neck, bare: { ...hoof && { hoof }, ...horn && { horn } }, soft: table.soft ?? {}, face: { ...nose && { nose }, ...nostril && { nostril }, ...ear && { ear }, ...b.stumps.length && { stump: b.stumps.flat() }, eye: eye ?? rimOf( table.eye ) } }, k = table.only ? 1 : HIGH / b.joints.blade[ 1 ];
	return moved( a, ( v ) => times( v, k ) );

}

/** What is told of a head in the numbers of the animal that it is of lies so far off those of the body that it is set on. */
const AWAY = [ 1e5, 0, 0 ];

/** An animal carried whole. `go`: where a place goes. */
const moved = ( a, go ) => ( { ...a, P: overAll( a.P, inMiddle( go ) ), joints: overEach( a.joints, inMiddle( go ) ), neck: overEach( a.neck, inMiddle( go ) ), face: overEach( a.face, inMiddle( go ) ), linings: a.linings.map( ( l ) => ( { ...l, P: overAll( l.P, inMiddle( go ) ) } ) ), teeth: a.teeth.map( ( t ) => ( { ...t, position: overAll( t.position, go ) } ) ), bones: a.bones.map( ( b ) => ( { ...b, from: inMiddle( go )( b.from ), to: inMiddle( go )( b.to ) } ) ) } );

/** The joints from the bones that they were made into ( joints.mjs ). */
function jointsOf( bones ) {

	const b = Object.fromEntries( bones.map( ( q ) => [ q.name, q ] ) ), tail = bones.filter( ( q ) => q.name.startsWith( 'tail' ) );
	return {
		tail: [ tail[ 0 ].from, ...tail.map( ( q ) => q.to ) ], croup: b.pelvis.from, loin: b.loin.to, back: b.back.to, nape: [ b.neck1.from, ...NECK.map( ( q ) => b[ q ].to ) ], nose: b.head.to, jaw: b.jaw.from, chin: b.jaw.to, ear: b.ear.from, earTip: b.ear.to, eye: b.eye.from, look: b.eye.to,
		blade: b.scapula.from, shoulder: b.humerus.from, elbow: b.radius.from, wrist: b.hand.from, knuckle: b.fingers.from, finger: b.fingers.to, hip: b.femur.from, knee: b.tibia.from, hock: b.foot.from, ball: b.toes.from, toe: b.toes.to,
	};

}

/** So often each point's shares of the bones are evened out before the flesh is made thicker on one of them and not on the next. */
const PASSES = 24;

/** An animal in another build ( build.mjs ): the skin goes with its bones. */
function built( a, build ) {

	const b = buildOf( a.bones, build ), wide = a.names.length, W = new Float64Array( a.n * wide ), of = { withers: 'chest', breast: 'chest', poll: 'head', throat: 'head' };
	a.each.forEach( ( e, k ) => { for ( let i = 0; i < a.n; i ++ ) W[ i * wide + k ] = e[ i ]; } );
	const middle = Uint8Array.from( { length: a.n }, ( _, i ) => Number( a.P[ i * 3 ] === 0 ) ), P = rebuilt( a.P, evened( W, a.I, middle, a.names, build.even ?? PASSES ), a.names, b ), on = ( bone ) => inMiddle( ( v ) => b.carry( bone, 1, v ) );
	for ( let i = 0; i < a.n; i ++ ) if ( middle[ i ] ) P[ i * 3 ] = 0;
	return { ...a, P, bones: b.bones, joints: jointsOf( b.bones ), neck: a.neck && Object.fromEntries( Object.entries( a.neck ).map( ( [ k, v ] ) => [ k, of[ k ] ? on( of[ k ] )( v ) : v ] ) ), face: overEach( a.face, on( 'head' ) ), linings: a.linings.map( ( l ) => ( { ...l, P: overAll( l.P, ( v, i ) => add( times( on( 'head' )( v ), 1 - l.lower[ i ] ), on( 'jaw' )( v ), l.lower[ i ] ) ) } ) ), teeth: a.teeth.map( ( t ) => ( { ...t, position: overAll( t.position, on( t.bone ) ) } ) ) };

}

/** How long each bone is, and how thick the flesh on it lies: across it and from its front to its back, on the average over its skin. */
function measured( { P, I, n, own, names, each, bones } ) {

	const area = new Float64Array( n );
	for ( let t = 0; t < I.length; t += 3 ) { const [ a, b, c ] = [ at( P, I[ t ] ), at( P, I[ t + 1 ] ), at( P, I[ t + 2 ] ) ], s = size( cross( sub( b, a ), sub( c, a ) ) ) / 6; for ( let k = 0; k < 3; k ++ ) area[ I[ t + k ] ] += s; }
	return Object.fromEntries( bones.map( ( b ) => {

		const e = each[ names.indexOf( names.includes( b.name ) ? b.name : `${ b.name }.L` ) ], d = sub( b.to, b.from ), z = unit( d ), x = squareTo( [ 1, 0, 0 ], z ), y = cross( z, x ); let all = 0, across = 0, deep = 0;
		for ( let i = 0; i < own; i ++ ) { const w = e[ i ] ** 2 * area[ i ]; if ( ! w ) continue; const q = sub( at( P, i ), b.from ); all += w; across += w * Math.abs( dot( q, x ) ); deep += w * Math.abs( dot( q, y ) ); }
		return [ b.name, { long: size( d ), across: across / all, deep: deep / all } ];

	} ) );

}

/** What stands for each other in two builds: a bend in a trunk or a tail is told by its whole length, a paw by the leg over it. */
const STEMS = [ [ 'loin', 'back', 'chest', 'pelvis' ], NECK ], MOST = 1.6;

/** What makes one animal's build another's, or so much of it ( `by` ): for buildOf. The head as a whole is one size. */
function towards( a, o, by ) {

	const [ A, O ] = [ a, o ].map( measured ), ratio = ( v ) => Math.min( MOST, Math.max( 1 / MOST, v ) ) ** by, long = {}, girth = {}, tail = a.bones.filter( ( b ) => b.name.startsWith( 'tail' ) ).map( ( b ) => b.name ), head = ratio( headLong( o.joints ) / headLong( a.joints ) );
	for ( const { name } of a.bones ) { if ( HEAD.test( name ) ) { long[ name ] = girth[ name ] = head; continue; } const stem = [ ...STEMS, tail ].find( ( s ) => s.includes( name ) ) ?? [ name ], sum = ( M ) => stem.reduce( ( s, k ) => s + M[ k ].long, 0 ); long[ name ] = ratio( sum( O ) / sum( A ) ); girth[ name ] = [ 'across', 'deep' ].map( ( k ) => { if ( ! ( O[ name ][ k ] > 0 && A[ name ][ k ] > 0 ) ) throw new Error( `nothing of the skin follows the ${ name } of ${ O[ name ][ k ] > 0 ? a.name : o.name }` ); return ratio( O[ name ][ k ] / A[ name ][ k ] ); } ); }
	return { long, girth };

}

/** At which shares of the way from the middle to its corner each lip is told. */
const LIP = [ 0, 0.15, 0.3, 0.45, 0.6, 0.8, 1 ];

/** The places of a face by name. */
const faceOf = ( { P, lips, joints: { jaw, chin }, face } ) => ( { ...Object.fromEntries( Object.entries( face ).flatMap( ( [ k, l ] ) => l.map( ( v, i ) => [ `${ k }${ i }`, v ] ) ) ), jaw, chin, ...Object.fromEntries( [ 'upper', 'lower' ].flatMap( ( l ) => { const on = placeOn( Array.from( lips[ l ], ( i ) => at( P, i ) ) ); return ( l === 'upper' ? LIP : LIP.slice( 0, - 1 ) ).map( ( s, i ) => [ `${ l }${ i }`, s ? on( s ) : [ 0, ...on( s ).slice( 1 ) ] ] ); } ) ) } );

/** Which ways one feels for a skull from its middle: so far from straight ahead, and so far up from the side, degrees. */
const FROM = [ 30, 55, 80, 105, 130 ], UP = [ - 90, - 55, - 20, 15, 45, 70, 90 ];

/** Where a head's skin is met from the place `o` within it, its axes `z` ahead and `y` up. None where an ear grows or the neck begins. */
function felt( { P, I, own, names, each }, { o, y, z } ) {

	const share = ( like ) => names.reduce( ( s, b, k ) => like.test( b ) ? s.map( ( v, i ) => v + each[ k ][ i ] ) : s, new Float64Array( own ) ), ear = share( /^ear/ ), head = share( HEAD ), T = []; for ( let t = 0; t < I.length; t += 3 ) if ( I[ t ] < own && I[ t + 1 ] < own && I[ t + 2 ] < own ) T.push( t / 3 );
	const tree = treeOf( P, I, T );
	return FROM.flatMap( ( f ) => UP.map( ( u ) => {

		const [ a, b ] = [ f, u ].map( ( v ) => v * Math.PI / 180 ), d = add( times( z, Math.cos( a ) ), add( [ Math.cos( b ), 0, 0 ], y, Math.sin( b ) ), Math.sin( a ) ), way = Math.abs( u ) === 90 ? [ 0, d[ 1 ], d[ 2 ] ] : d, h = tree.met( [ 1e-3, o[ 1 ], o[ 2 ] ], way, 0, Infinity );
		if ( ! h ) return null;
		const c = [ 0, 1, 2 ].map( ( k ) => I[ h.t * 3 + k ] ), v = add( o, way, h.far );
		return c.some( ( i ) => ear[ i ] > 0.1 || head[ i ] < 0.6 ) ? null : Math.abs( u ) === 90 ? [ 0, v[ 1 ], v[ 2 ] ] : v;

	} ) );

}

/** The other animal's head as it would lie on this one's: laid on it by what both faces have. */
const laidOn = ( a, o ) => { const A = faceOf( a ), O = faceOf( o ), told = Object.keys( A ).filter( ( k ) => O[ k ] && /^(nose|eye|jaw|ear0|ear4)/.test( k ) ), go = alike( both( told.map( ( k ) => O[ k ] ) ), both( told.map( ( k ) => A[ k ] ) ) ); return moved( o, go ); };

/** How far each point is up the neck, from its foot, 0, to the skull, 1 ( weights.mjs, alongNeck ), and how much of it is the neck's or the head's at all. */
function neckOf( { P, own, names, each, neck: { withers, breast, poll, throat } } ) {

	const plane = ( above, below, ahead ) => { const d = unit( sub( above, below ) ), n = [ 0, - d[ 2 ] * ahead, d[ 1 ] * ahead ]; return ( v ) => dot( sub( v, below ), n ); }, foot = plane( withers, breast, 1 ), top = plane( poll, throat, - 1 ), of = names.flatMap( ( b, k ) => HEAD.test( b ) || b.startsWith( 'neck' ) ? [ each[ k ] ] : [] );
	return { up: Float64Array.from( { length: own }, ( _, i ) => { const v = at( P, i ), a = foot( v ), b = top( v ); return a <= 0 ? 0 : b <= 0 ? 1 : a / ( a + b ); } ), on: Float64Array.from( { length: own }, ( _, i ) => of.reduce( ( s, e ) => s + e[ i ], 0 ) ) };

}

/** How far the bent skin may miss a place that was only felt for, for being smoother. */
const FIRM = 0.02;

/** An animal whose face goes `by` so much of the way towards another's. `but`: of some of its places another share ( `ear`, `eye`, `nose`, … ). */
function faced( a, o, by, but = {} ) {

	const other = laidOn( a, o ), A = faceOf( a ), O = faceOf( other ), z = unit( sub( a.joints.nose, a.joints.nape.at( - 1 ) ) ), frame = { o: [ 0, ...add( times( add( A.eye0, A.eye4 ), 0.5 ), z, - 0.3 * headLong( a.joints ) ).slice( 1 ) ], z, y: [ 0, z[ 2 ], - z[ 1 ] ] }, [ F, G ] = [ a, other ].map( ( q ) => felt( q, frame ) );
	const pairs = [ ...Object.keys( A ).filter( ( k ) => O[ k ] ).map( ( k ) => [ A[ k ], O[ k ], but[ k.replace( /\d+$/, '' ) ] ?? by, 1e-3 ] ), ...F.flatMap( ( v, k ) => v && G[ k ] ? [ [ v, G[ k ], but.skull ?? by, FIRM ] ] : [] ) ].flatMap( ( [ v, w, s, f ] ) => { const to = add( times( v, 1 - s ), w, s ); return v[ 0 ] ? [ [ v, to, f ], [ mirror( v ), mirror( to ), f ] ] : [ [ v, [ 0, to[ 1 ], to[ 2 ] ], f ] ]; } );
	// ( the foot of the neck stays where it is, and what lies between bends )
	const neck = neckOf( a ), foot = apart( a.P, Array.from( { length: a.own }, ( _, i ) => i ).filter( ( i ) => neck.on[ i ] > 0.5 && neck.up[ i ] > 0.05 && neck.up[ i ] < 0.3 ), 40 ); for ( const i of foot ) { const v = at( a.P, i ); pairs.push( [ v, v, 1e-3 ], ...v[ 0 ] ? [ [ mirror( v ), mirror( v ), 1e-3 ] ] : [] ); }
	const go = inMiddle( bent( ...[ 0, 1, 2 ].map( ( c ) => pairs.map( ( p ) => p[ c ] ) ) ) ), whole = ( Q ) => { const from = [], to = []; for ( let i = 0; i < Q.length; i += 3 ) { const v = [ Q[ i ], Q[ i + 1 ], Q[ i + 2 ] ]; from.push( v ); to.push( go( v ) ); } const to2 = alike( from, to ); return overAll( Q, to2 ); };
	const joints = { ...a.joints, ...overEach( ( ( { nose, jaw, chin, ear, earTip, eye, look } ) => ( { nose, jaw, chin, ear, earTip, eye, look } ) )( a.joints ), go ) };
	return { ...a, P: overAll( a.P, ( v, i ) => { const s = i < a.own ? smooth( neck.on[ i ] * 2 ) * smooth( ( neck.up[ i ] - 0.05 ) / 0.35 ) : 1; return s ? add( times( v, 1 - s ), go( v ), s ) : v; } ), joints, bones: fourLegged( joints, TAIL ), face: overEach( a.face, go ), linings: a.linings.map( ( l ) => ( { ...l, P: overAll( l.P, go ) } ) ), teeth: a.teeth.map( ( t ) => ( { ...t, position: pieceWise( t, whole ) } ) ) };

}

/** Teeth moved one by one, each as a whole. */
function pieceWise( { position: P, index: I }, whole ) {

	const n = P.length / 3, top = Int32Array.from( { length: n }, ( _, i ) => i ), root = ( i ) => { while ( top[ i ] !== i ) i = top[ i ] = top[ top[ i ] ]; return i; }, pieces = new Map(), out = Float32Array.from( P );
	for ( let t = 0; t < I.length; t += 3 ) { top[ root( I[ t + 1 ] ) ] = root( I[ t ] ); top[ root( I[ t + 2 ] ) ] = root( I[ t ] ); }
	for ( let i = 0; i < n; i ++ ) { const r = root( i ); if ( ! pieces.has( r ) ) pieces.set( r, [] ); pieces.get( r ).push( i ); }
	for ( const ids of pieces.values() ) { const Q = whole( Float64Array.from( ids.flatMap( ( i ) => at( P, i ) ) ) ); ids.forEach( ( i, k ) => out.set( at( Q, k ), i * 3 ) ); }
	return out;

}

/** How far behind the skull the necks are cut, in the head's length, and how far the cut may be turned from straight across the host's neck, degrees. */
const BEHIND = 0.14, TURNS = Array.from( { length: 19 }, ( _, k ) => k * 5 - 45 );

/** How long the line is along which a plane cuts an animal's neck. */
function longRound( { P, I, own, names, each }, from, n ) {

	const of = names.flatMap( ( b, k ) => HEAD.test( b ) || b.startsWith( 'neck' ) ? [ each[ k ] ] : [] ), h = Float64Array.from( { length: own }, ( _, i ) => of.reduce( ( s, e ) => s + e[ i ], 0 ) > 0.02 ? dot( sub( at( P, i ), from ), n ) : NaN ); let all = 0;
	for ( let t = 0; t < I.length; t += 3 ) { const c = [ I[ t ], I[ t + 1 ], I[ t + 2 ] ]; if ( c.some( ( i ) => i >= own || Number.isNaN( h[ i ] ) ) ) continue; const q = []; for ( let k = 0; k < 3; k ++ ) { const i = c[ k ], j = c[ ( k + 1 ) % 3 ]; if ( h[ i ] > 0 !== h[ j ] > 0 ) q.push( add( at( P, i ), sub( at( P, j ), at( P, i ) ), h[ i ] / ( h[ i ] - h[ j ] ) ) ); } if ( q.length === 2 ) all += size( sub( q[ 0 ], q[ 1 ] ) ); }
	return all;

}

/** The gap that is left between two skins for the row of triangles that joins them, and how far to either side of it they are evened out, in the ring's own radius. */
const GAP = 0.05, EVEN = 0.45;

/**
 * An animal with another's head. `grow`: how much larger than its own that is. Both necks are cut a little behind the skull, and each is led to one ring between
 * the two over as much of it as there is, so neither is bent much.
 */
function grafted( a, o, grow = 1 ) {

	const nape = a.joints.nape.at( - 1 ), laid = laidOn( a, o ), d = moved( laid, ( v ) => add( nape, sub( v, nape ), grow ) ), way = unit( sub( nape, a.joints.nape.at( - 3 ) ) );
	// --- the plane: a little behind the skull, where every head still has a neck, and turned so that it cuts both of them across: where the two lines round them are shortest
	const from = add( nape, way, - BEHIND * headLong( a.joints ) ), turned = ( t ) => { const c = Math.cos( t ), s = Math.sin( t ); return [ 0, way[ 1 ] * c + way[ 2 ] * s, way[ 2 ] * c - way[ 1 ] * s ]; }, clear = ( n ) => Math.min( ...[ a, d ].flatMap( ( { joints: { ear, jaw } } ) => [ ear, jaw ].map( ( v ) => dot( sub( v, from ), n ) ) ) ) / headLong( a.joints );
	const tries = TURNS.map( ( t ) => turned( t * Math.PI / 180 ) ).filter( ( n ) => clear( n ) > 0.05 ).map( ( n ) => ( { n, long: [ a, d ].map( ( q ) => longRound( q, from, n ) ) } ) ), least = [ 0, 1 ].map( ( k ) => Math.min( ...tries.map( ( t ) => t.long[ k ] ) ) ), cost = ( { long } ) => long[ 0 ] / least[ 0 ] + long[ 1 ] / least[ 1 ];
	if ( ! tries.length ) throw new Error( `no plane parts the head of ${ d.name } from its neck and that of ${ a.name } too` );
	let across, off;

	// --- both cut there
	const cut = ( q, side ) => {

		// ( only a leg may reach beyond it )
		const legs = q.names.flatMap( ( b, k ) => LEGS.test( b ) ? [ q.each[ k ] ] : [] ), value = Float64Array.from( { length: q.n }, ( _, i ) => i >= q.own ? side : legs.reduce( ( s, e ) => s + e[ i ], 0 ) > 0.3 ? - side : side * off( at( q.P, i ) ) );
		const c = cutWhere( q.I, value ), skin = { P: mixOf( c.points, q.P, 3 ), I: c.I }, line = endsOf( skin ).filter( ( { ring, line } ) => ! ring && line.length > 6 && line.filter( ( i ) => Math.abs( off( at( skin.P, i ) ) ) < 0.02 * headLong( a.joints ) ).length > 0.9 * line.length )[ 0 ]?.line;
		if ( ! line ) return null;
		return { ...skin, n: c.points.length, points: c.points, line, inside: Uint8Array.from( c.points, ( [ p, r ] ) => q.inside[ p ] && q.inside[ r ] ), of: ( list ) => mixOf( c.points, list, 1 ) };

	};
	// ( the best of those that cut each neck in one line: one that is turned too far runs into the chest )
	let body, head;
	for ( const { n } of tries.sort( ( p, q ) => cost( p ) - cost( q ) ) ) { across = n; off = ( v ) => dot( sub( v, from ), n ); body = cut( a, - 1 ); head = body && cut( d, 1 ); if ( head ) break; }
	if ( ! head ) throw new Error( `no plane cuts the necks of ${ a.name } and ${ d.name } in one line each` );
	const up = [ 0, across[ 2 ], - across[ 1 ] ], heart = times( add( ...[ body, head ].map( ( { P, line } ) => [ 0, ...times( add( at( P, line[ 0 ] ), at( P, line.at( - 1 ) ) ), 0.5 ).slice( 1 ) ] ) ), 0.5 );
	// ( about the middle of the neck: how far round from its top, and how far out; a ring is told by its large form, that no fold is levelled )
	const round = ( v ) => { const q = sub( v, heart ), x = q[ 0 ], y = dot( q, up ); return [ Math.atan2( x, y ), Math.hypot( x, y ) ]; }, ringOf = ( { P, line } ) => { const l = line.map( ( i, k ) => [ ...round( at( P, i ) ), size( sub( at( P, i ), at( P, line[ Math.max( 0, k - 1 ) ] ) ) ) + size( sub( at( P, i ), at( P, line[ Math.min( line.length - 1, k + 1 ) ] ) ) ) ] ); return ( t ) => { let r = 0, all = 0; for ( const [ a, far, w ] of l ) for ( const b of [ a, - a, 2 * Math.PI - a ] ) { const g = w * Math.exp( - ( ( ( t - b ) / 0.16 ) ** 2 ) ); r += g * far; all += g; } return all > 1e-9 ? r / all : l[ 0 ][ 1 ]; }; };
	const rings = [ body, head ].map( ringOf ), radius = rings[ 0 ]( Math.PI / 2 ), long = [ 0.9 * Math.abs( off( a.joints.nape[ 0 ] ) ), 0.8 * Math.min( off( d.joints.jaw ), off( d.joints.ear ) ) + 0.1 * radius ].map( ( v ) => Math.max( v, 0.4 * radius ) ), share = long[ 0 ] / ( long[ 0 ] + long[ 1 ] ), goal = ( t ) => rings[ 0 ]( t ) + ( rings[ 1 ]( t ) - rings[ 0 ]( t ) ) * share;
	const led = ( { P, inside }, ring, reach, q ) => { const neck = q.names.flatMap( ( b, k ) => HEAD.test( b ) || b.startsWith( 'neck' ) ? [ q.each[ k ] ] : [] ); return ( v, i ) => { const s = Math.abs( off( v ) ) / reach; if ( s >= 1 || inside[ i ] ) return v; const [ t, r ] = round( v ), w = ( 1 - smooth( s ) ) * smooth( neck.reduce( ( m, e ) => m + e[ i ], 0 ) ), k = 1 + w * ( goal( t ) / ring( t ) - 1 ); return r ? add( v, sub( add( heart, across, dot( sub( v, heart ), across ) ), v ), 1 - k ) : v; }; };
	const each = ( q, c ) => q.each.map( c.of ), B = { ...body, names: a.names, each: each( a, body ) }, H = { ...head, names: d.names, each: each( d, head ) };
	B.P = overAll( B.P, inMiddle( led( B, rings[ 0 ], long[ 0 ], B ) ) ); H.P = overAll( H.P, inMiddle( led( H, rings[ 1 ], long[ 1 ], H ) ) );
	// ( and drawn apart by the width of the row between them )
	const gap = GAP * radius, parted = ( q, side ) => overAll( q.P, ( v, i ) => q.inside[ i ] ? v : add( v, across, side * gap / 2 * ( 1 - smooth( Math.abs( off( v ) ) / ( 4 * gap ) ) ) ) );
	B.P = parted( B, - 1 ); H.P = parted( H, 1 );

	// --- one skin of both. The head's own points come first, then the body's, then what is in the mouth
	const outer = Array.from( { length: H.n }, ( _, i ) => i ).filter( ( i ) => ! H.inside[ i ] ), inner = Array.from( { length: H.n }, ( _, i ) => i ).filter( ( i ) => H.inside[ i ] ), own = outer.length + B.n, n = own + inner.length, id = new Int32Array( H.n ); outer.forEach( ( i, k ) => { id[ i ] = k; } ); inner.forEach( ( i, k ) => { id[ i ] = own + k; } );
	const P = new Float64Array( n * 3 ), rest = new Float64Array( n * 3 ), set = ( list, wide, h, b ) => { for ( let i = 0; i < H.n; i ++ ) for ( let c = 0; c < wide; c ++ ) list[ id[ i ] * wide + c ] = h ? h[ i * wide + c ] : 0; for ( let i = 0; i < B.n; i ++ ) for ( let c = 0; c < wide; c ++ ) list[ ( outer.length + i ) * wide + c ] = b ? b[ i * wide + c ] : 0; return list; }; set( P, 3, H.P, B.P ); set( rest, 3, overAll( mixOf( head.points, d.rest, 3 ), ( v ) => add( v, AWAY ) ), mixOf( body.points, a.rest, 3 ) );
	const I = Uint32Array.from( [ ...Array.from( H.I, ( i ) => id[ i ] ), ...Array.from( B.I, ( i ) => i + outer.length ), ...strip( P, body.line.toReversed().map( ( i ) => i + outer.length ), head.line.map( ( i ) => id[ i ] ) ) ] ), inside = set( new Uint8Array( n ), 1, H.inside, null );
	evenedOut( P, I, ( v ) => 1 - smooth( Math.abs( off( v ) ) / ( EVEN * radius ) ), inside );

	const joints = { ...a.joints, ...Object.fromEntries( [ 'nose', 'jaw', 'chin', 'ear', 'earTip', 'eye', 'look' ].map( ( k ) => [ k, d.joints[ k ] ] ) ) }, neck = d.neck ? { ...a.neck, poll: d.neck.poll, throat: d.neck.throat } : a.neck, shares = a.names.map( ( b ) => { const h = d.names.indexOf( b ), k = a.names.indexOf( b ); return set( new Float64Array( n ), 1, h < 0 ? null : H.each[ h ], B.each[ k ] ); } ), back = new Map( head.points.map( ( [ p, r, f ], i ) => [ f ? - 1 : p, id[ i ] ] ) );
	// ( what of the other's neck goes with its head goes with this one's neck from here on )
	const chain = [ 'chest', ...NECK, 'head' ].map( ( b ) => a.names.indexOf( b ) ), was = chain.map( ( k ) => shares[ k ].slice() );
	alongNeck( P, shares, chain, neck );
	for ( let i = 0; i < n; i ++ ) if ( inside[ i ] ) chain.forEach( ( k, q ) => { shares[ k ][ i ] = was[ q ][ i ]; } );
	const far = ( list ) => list.map( ( v ) => ( { ...v, ...v.at && { at: add( v.at, AWAY ) }, ...v.points && { points: v.points.map( ( p ) => add( p, AWAY ) ) } } ) );
	return { ...a, bare: { ...a.bare, horn: far( d.bare.horn ?? [] ) }, soft: { ...a.soft, ...d.soft.horn && { horn: d.soft.horn } }, name: `${ a.name }+${ d.name }`, P, rest, I, n, own, inside, each: shares, joints, bones: fourLegged( joints, TAIL ), neck, face: d.face, lips: { upper: d.lips.upper.map( ( i ) => back.get( i ) ), lower: d.lips.lower.map( ( i ) => back.get( i ) ) }, linings: d.linings, teeth: d.teeth, seam: { from, across, radius } };

}

/** Evens out a skin where `much( v )` is above nought: each point goes towards the middle of its neighbours and then half as far back beyond, so that it does not shrink ( Taubin, A signal processing approach to fair surface design, 1995 ). */
function evenedOut( P, I, much, held, turns = 30 ) {

	const n = P.length / 3, w = Float64Array.from( { length: n }, ( _, i ) => held[ i ] ? 0 : much( at( P, i ) ) ), { start, round } = known( { P, I } );
	for ( let turn = 0; turn < turns; turn ++ ) for ( const by of [ 0.5, - 0.53 ] ) {

		const Q = P.slice();
		for ( let i = 0; i < n; i ++ ) if ( w[ i ] > 0 ) { const many = start[ i + 1 ] - start[ i ], half = P[ i * 3 ] === 0; let m = [ 0, 0, 0 ], all = 0; for ( let k = start[ i ]; k < start[ i + 1 ]; k ++ ) { const v = at( P, round[ k ] ); m = add( m, v ); all ++; if ( half && v[ 0 ] ) { m = add( m, mirror( v ) ); all ++; } } if ( many ) Q.set( add( at( P, i ), sub( times( m, 1 / all ), at( P, i ) ), by * w[ i ] ), i * 3 ); if ( half ) Q[ i * 3 ] = 0; }
		P.set( Q );

	}

}

/** Along the way from the middle of the mouth to its corner: how much of a lip hangs there. */
const HANGS = [ 0.4, 1, 1.2, 1.1, 1, 0.85, 0.6, 0.2 ];

/** An animal whose upper lip hangs over the lower one, `by` so much of the head's length, as a cat's and a dog's do: sculpted with a mouth that gapes, both were drawn back. The lower one goes in behind it. */
function hung( a, by ) {

	const long = headLong( a.joints ), jaw = a.each[ a.names.indexOf( 'jaw' ) ], reach = 0.1 * long, [ up, low ] = [ 'upper', 'lower' ].map( ( l ) => { const on = placeOn( Array.from( a.lips[ l ], ( i ) => at( a.P, i ) ) ); return HANGS.map( ( h, k ) => ( { h, v: on( k / ( HANGS.length - 1 ) ) } ) ); } );
	const near = ( line, v ) => { let sum = 0, all = 0, least = Infinity; for ( const { h, v: q } of line ) { const d = size( sub( v, q ) ), g = Math.exp( - ( ( d / ( 0.6 * reach ) ) ** 2 ) ); sum += g * h; all += g; least = Math.min( least, d ); } return all > 1e-12 ? sum / all * Math.exp( - ( ( least / reach ) ** 2 ) ) : 0; };
	const go = ( v, i ) => { const j = jaw[ i ], u = ( 1 - j ) * near( up, v ), l = j * near( low, v ), out = Math.min( 1, v[ 0 ] / ( 0.05 * long ) ); return add( v, [ ( 0.35 * u - 0.45 * l ) * out, - u, - 0.5 * l + 0.15 * u ], by * long ); };
	return { ...a, P: overAll( a.P, inMiddle( go ) ) };

}

/** The bones of a part that can be made larger. */
const PARTS = { ear: /^ear/, tail: /^tail/, legs: /^(humerus|radius|hand|fingers|femur|tibia|foot|toes)/, paws: /^(hand|fingers|foot|toes)/ };

/** How far a neck that is to rise by so much, and a face that is to point down by so much, turn each bone, degrees. */
function bearing( { joints: { nape, nose } }, rise, dip ) {

	const pitch = ( [ , y, z ], [ , v, w ] ) => Math.atan2( v - y, w - z ) * 180 / Math.PI, r = rise === undefined ? 0 : rise - pitch( nape[ 0 ], nape.at( - 1 ) ), d = dip === undefined ? 0 : - dip - pitch( nape.at( - 1 ), nose );
	return { neck1: - 0.3 * r, neck2: - 0.6 * r, neck3: - 0.9 * r, neck4: - r - 0.15 * ( d - r ), head: - d, jaw: - d, ear: - d, eye: - d };

}

/**
 * `host`: whose skin it is. `pull`: towards whose form, `[ animal, share ]`, its `body`, and its `head`, with `but`, the shares of some of the face's places alone. `head`: whose head it has instead. `grow`: how much larger
 * a part is made: `head`, `ear`, `tail`, `legs`, `paws`. `neck`: how steeply that rises as it stands at rest, and `nose`: how steeply its face points down, degrees. `flews`: how far the upper lip hangs over the lower one, in the head's length. `teeth`: whether it has any.
 */
export async function bodyOf( folder, { host, pull = {}, head = null, grow = {}, neck, nose, flews = 0, teeth = true } ) {

	const used = new Set( [ host ] ), get = ( name ) => { used.add( name ); return animalOf( folder, name ); };
	let a = await animalOf( folder, host ); const credit = [ CAT.credit, a.credit ];
	const of = async ( name ) => { const o = await get( name ); credit.push( o.credit ); return o; };
	if ( pull.body ) { const [ name, by ] = pull.body; a = built( a, towards( a, await of( name ), by ) ); }
	if ( head ) a = grafted( a, await of( head ), grow.head );
	else if ( grow.head ) a = built( a, { long: { head: grow.head, jaw: grow.head, ear: grow.head, eye: grow.head }, girth: { head: grow.head, jaw: grow.head, ear: grow.head, eye: grow.head } } );
	if ( pull.head ) { const [ name, by, but ] = pull.head; a = faced( a, await of( name ), by, but ); }
	if ( flews ) a = hung( a, flews );
	if ( pull.head || flews ) a = heldIn( a, eyeOf( a.face.eye ) );
	const parts = Object.fromEntries( Object.entries( grow ).filter( ( [ part ] ) => part !== 'head' ).flatMap( ( [ part, by ] ) => a.bones.filter( ( b ) => PARTS[ part ].test( b.name ) ).map( ( b ) => [ b.name, by ] ) ) );
	if ( Object.keys( parts ).length || neck !== undefined || nose !== undefined ) a = built( a, { lean: bearing( a, neck, nose ), long: parts, girth: parts, even: 4 } );
	a = moved( a, ( v ) => times( v, HIGH / a.joints.blade[ 1 ] ) );
	return standing( folder, a, { credit: [ ...new Set( credit ) ], teeth } );

}

/** What the tools that come after ask of a body, and what is told of its places from the animal itself: what is bare, where its skin is looked at closely. */
function standing( folder, a, { credit, teeth } ) {

	const { P, I, n, own, names, joints, face, lips } = a, S = catSkin( folder ), long = headLong( joints ), k = long / headLong( CAT.joints ), eye = eyeOf( face.eye ), middle = Uint8Array.from( { length: n }, ( _, i ) => Number( P[ i * 3 ] === 0 ) ), [ top, tip, foot, side ] = face.nose, wide = side[ 0 ], edge = ( l, r ) => { const on = placeOn( Array.from( lips[ l ], ( i ) => at( P, i ) ) ); return { kind: 'cord', name: l, points: r.map( ( _, i ) => on( i / ( r.length - 1 ) ) ), r: r.map( ( v ) => v * k ) }; };
	const pad = ( name, b, e ) => { const l = size( sub( e, b ) ); return { kind: 'ball', name, at: [ b[ 0 ], - 1, b[ 2 ] + 0.3 * l ], r: [ 0.78 * l, 6, l ] }; }, paw = ( b, e ) => ( { at: times( add( b, e ), 0.5 ), reach: 1.2 * size( sub( e, b ) ), cell: 1.8 } );

	// --- what is told of a place on the cat's own skin lies here: by the joints and the face's places that both have
	const cat = { ...faceOf( { P: S.P, lips: { upper: S.ridges.upperLip, lower: S.ridges.lowerLip }, joints: CAT.joints, face: CAT.places } ), ...flat( CAT.joints ), ...CAT.neck }, mine = { ...faceOf( a ), ...flat( joints ), ...a.neck }, told = Object.keys( cat ).filter( ( j ) => Array.isArray( mine[ j ] ) ), go = inMiddle( bent( both( told.map( ( j ) => cat[ j ] ) ), both( told.map( ( j ) => mine[ j ] ) ), 0.01 ) );
	const carry = ( v, reach = 6 ) => { const ways = [ [ 0, 0, 0 ], [ reach, 0, 0 ], [ - reach, 0, 0 ], [ 0, reach, 0 ], [ 0, - reach, 0 ], [ 0, 0, reach ], [ 0, 0, - reach ] ].map( ( d ) => add( v, d ) ), near = alike( ways, ways.map( go ) ); return Object.assign( ( q ) => { const p = near( q ); return v[ 0 ] || q[ 0 ] ? p : [ 0, p[ 1 ], p[ 2 ] ]; }, { size: near.size, turn: near.turn } ); };

	const mouth = ( names ) => { const wide = names.length, [ skull, jaw ] = [ 'head', 'jaw' ].map( ( b ) => names.indexOf( b ) ); return { linings: a.linings.map( ( { part, P, I, lower } ) => { const weights = new Float64Array( lower.length * wide ); lower.forEach( ( v, i ) => { weights[ i * wide + jaw ] = v; weights[ i * wide + skull ] = 1 - v; } ); return { part, P, I, weights }; } ), teeth: teeth ? a.teeth.map( ( t ) => ( { ...t, position: Float32Array.from( t.position ), bone: new Uint8Array( t.along.length ).fill( t.bone === 'jaw' ? jaw : skull ) } ) ) : [] }; };
	return {
		base: { P: a.rest, I, n, middle, inside: a.inside, own }, places: P, each: new Map( names.map( ( b, q ) => [ b, a.each[ q ] ] ) ), bones: a.bones, carry, nearby: ( v ) => nearestOn( S, v ), stumps: Array.from( { length: ( face.stump?.length ?? 0 ) / 2 }, ( _, i ) => ( { at: face.stump[ 2 * i ], r: size( sub( face.stump[ 2 * i + 1 ], face.stump[ 2 * i ] ) ) } ) ), long, mouth, credit, animal: a,
		plan: {
			marks: { nose: [ '', ...tip ], chin: [ '', 0, joints.chin[ 1 ] - 0.04 * long, joints.chin[ 2 ] ], corner: [ '', ...at( P, lips.upper.at( - 1 ) ) ], head: [ '', 0, ...times( add( face.eye[ 0 ], face.eye[ 4 ] ), 0.5 ).slice( 1 ) ] },
			eye: centred( eye ), look: times( eye.out, eye.ball ), cell: CAT.cell,
			fine: [ { at: add( eye.at, eye.out, 0.5 * eye.ball ), reach: 1.5 * eye.lid, cell: 0.9 }, { at: add( tip, [ 0, 0, 1 ], - 0.5 * wide ), reach: 1.8 * wide, cell: 1 }, { at: [ 0, 0.6 * tip[ 1 ] + 0.4 * eye.at[ 1 ], 0.6 * tip[ 2 ] + 0.4 * eye.at[ 2 ] ], reach: 0.4 * long, cell: 1.2 }, { at: [ 0, joints.jaw[ 1 ] * 0.4 + tip[ 1 ] * 0.6, joints.jaw[ 2 ] * 0.4 + tip[ 2 ] * 0.6 ], reach: 0.55 * long, cell: 2 }, { at: times( add( joints.ear, joints.earTip ), 0.5 ), reach: 0.8 * size( sub( joints.earTip, joints.ear ) ), cell: 1.8 }, paw( joints.knuckle, joints.finger ), paw( joints.ball, joints.toe ) ],
			bare: { lip: [ edge( 'upper', [ 1.2, 1.4, 1.6, 1.7, 1.8, 1.8 ] ), edge( 'lower', [ 1, 1.2, 1.5, 1.8, 1.8, 1.8 ] ) ], nose: leather( face.nose ), ...a.bare.hoof ? {} : { pad: [ pad( 'fore', joints.knuckle, joints.finger ), pad( 'hind', joints.ball, joints.toe ) ] }, ...Object.fromEntries( Object.entries( a.bare ).filter( ( [ , l ] ) => l.length ) ) }, soft: { nose: 2 * k, pad: 1.4, ...a.soft.hoof && { hoof: a.soft.hoof }, ...a.soft.horn && { horn: a.soft.horn } },
		},
	};

}

/** The eyeball behind the middle of its lids' opening, wherever that was sculpted: else it looks out from under one of them. */
const centred = ( { at: p, ball, lid, out, across, up, edge } ) => { const by = 0.35 * ( Math.max( ...edge.map( ( e ) => e.top ) ) + Math.min( ...edge.map( ( e ) => e.bottom ) ) ); return { at: add( p, up ?? [ 0, 1, 0 ], by ), ball, lid, out, across, up, edge: edge.map( ( e ) => ( { at: e.at, top: e.top - by, bottom: e.bottom - by } ) ) }; };

/** The leather of a nose: a band over the nostrils, from its tip out to where their wings end, and narrower down to its foot. */
const leather = ( [ top, tip, foot, side ] ) => { const high = Math.abs( top[ 1 ] - foot[ 1 ] ), row = [ 0, tip[ 1 ] - 0.1 * high, tip[ 2 ] - 0.1 * high ]; return [ { kind: 'cord', name: 'wings', points: [ row, add( times( row, 0.5 ), side, 0.5 ), side ], r: [ 0.34 * high, 0.32 * high, 0.16 * high ] }, { kind: 'cord', name: 'foot', points: [ row, add( times( row, 0.5 ), foot, 0.5 ), foot ], r: [ 0.34 * high, 0.36 * high, 0.2 * high ] } ]; };

/** Joints one by one; the lines of the neck and the tail in as many places on each. */
const flat = ( { nape, tail, look, ...one } ) => ( { ...one, ...Object.fromEntries( [ 0, 1 / 3, 2 / 3, 1 ].map( ( s, k ) => [ `nape${ k }`, placeOn( nape )( s ) ] ) ), ...Object.fromEntries( Array.from( { length: TAIL + 1 }, ( _, k ) => [ `tail${ k }`, placeOn( tail )( k / TAIL ) ] ) ) } );
