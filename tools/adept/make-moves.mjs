// Makes the moves an adept fights and casts with (packages/adept/moves.data.ts) from captured people.
//
// A move is a whole body's: where its weight goes, which foot it steps with, how the trunk and both arms come after. None of that is to be written by hand. So it is taken as it was
// captured, and only how the performer holds himself is changed, as in make-strides.mjs: a boxer stoops and crouches, and an adept is upright.
//
// In this order:
// 1. the take, cut, and turned so that what it strikes at is straight ahead (`faces`: where the hips face as it begins, degrees to his left). One who has turned away by the end of it is turned on as he
//    steps, about the foot he stands on, so that his hips face so at the end (`ends`; not at all where it is null). `faces: "looks"` takes where he looks as he begins for straight ahead, and `ends: "same"`
//    brings him back to how he faced then. `swings` turns him so much farther by the blow (degrees; `"aims"`: until what he strikes with is straight ahead), and `mirrors` has the other side of him do it;
// 2. the mean of how the trunk nods and leans put where an adept has it (`trunk`; null: left as it is, of who falls or is struck), and so much of his crouch kept (`low`);
// 3. each foot held where it stands for as long as it does, and the way he goes taken from his hips: who plays it goes that way;
// 4. told as a stance's turns (packages/adept/Stance.ts), where the hands and the elbows are, and where the ankles are, RATE times a second.
//
// A performer shows a blow, and a fighter strikes: `within` has it fall so soon after he begins (s), all that comes before it the faster; `quick` has him go so many times as fast from when to when of the
// take; `dwells` keeps him so long in the end of it. `blows` and `opens` are told in seconds of the take from where it is cut wherever `linked` says what he strikes with (`blade`, `hand`).
// Cut a take from a stance to a stance (`stands`, `poises`: `stance`), however long that is: a row of moves goes on from the one's last rest to where the next is drawn back, and that is found here.
//
// Usage:
//   node tools/adept/make-moves.mjs [<move>,...]
//
// Options:
//   <move>,...   only tells of these, and writes nothing
//
// Input: the takes named below in artifacts/motion-takes, brought there as tools/motion/README.md says.
// Output: packages/adept/moves.data.ts, and a line for each move on stdout: how long it is, when its hand is fastest, how far he goes and how long each foot stands.
//
// GPU lock and browser: neither. Cost: seconds, CPU only.
//
// Exit codes: 0 written; 2 a take is missing.
import '../kit/help.mjs';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { readTake } from '../motion/take.mjs';
import { COUNT, J, MIRROR, STANDARD, chain } from '../../packages/motion/Skeleton.ts';
import { QUAT } from '../../packages/motion/index.ts';
import { LIMBS, T, TOES, TURNS, limbOf, newReach, newStance, stanceOf } from '../../packages/adept/Stance.ts';
import { soleOf } from '../../packages/adept/Tread.ts';

const ROOT = resolve( import.meta.dirname, '../..' ), OUT = resolve( ROOT, 'packages/adept/moves.data.ts' ), FPS = 30, RATE = 30;
const MOVES = JSON.parse( readFileSync( resolve( import.meta.dirname, 'moves.json' ), 'utf8' ) );
/** how an adept's trunk is pitched in the mean: the hips, the spine, the chest (degrees), and how much of what goes on about the mean is kept, of nodding and of leaning */
const TRUNK = [ 2, 1, - 2 ], NODS = 0.85, LEANS = 0.8, LOW = 0.8;
/** how far off whom a blade cuts stands from who holds it (legs) */
const BLADE = 1.65;
/** how slow the ball of a foot is that stands (legs/s), how low it is (legs), and for how long at the least (s) */
const SLOW = 0.55, NEAR = 0.07, STANDS = 0.1;
/** from what height on a foot is one that kicks (legs) */
const KICKS = 0.5;
const { fromVector, mul, seenFrom, toVector, turn, normalize } = QUAT, std = { offsets: STANDARD, leg: 1 }, DEG = Math.PI / 180;
const wrapped = ( a ) => Math.atan2( Math.sin( a ), Math.cos( a ) );
const mix = ( a, b, t ) => a + ( b - a ) * t;
const bell = ( x ) => Math.exp( - x * x );
const yawOf = ( q, o = 0 ) => Math.atan2( 2 * ( q[ o ] * q[ o + 2 ] + q[ o + 3 ] * q[ o + 1 ] ), 1 - 2 * ( q[ o ] ** 2 + q[ o + 1 ] ** 2 ) );
const smoothed = ( A, s ) => A.map( ( _, i ) => { let sum = 0, w = 0; for ( let k = - Math.ceil( s * 3 ); k <= Math.ceil( s * 3 ); k ++ ) { const j = Math.min( Math.max( i + k, 0 ), A.length - 1 ), g = Math.exp( - k * k / 2 / s / s ); sum += A[ j ] * g; w += g; } return sum / w; } );

function moveOf( name, { take: file, from, to, faces = 0, ends = null, low = LOW, trunk = TRUNK, nods = NODS, leans = LEANS, cutoff = file.startsWith( 'haley' ) ? 9 : 12, straight = 1, quick = [], swings = 0, blows = [], opens = null, linked = null, mirrors = false, within = null, dwells = 0 } ) {

	const source = file.split( '/' )[ 0 ], path = resolve( ROOT, 'artifacts/motion-takes', `${ file }.bvh` );
	if ( ! existsSync( path ) ) { console.error( `make-moves: no ${ path }` ); process.exit( 2 ); }
	const take = readTake( path, { source, cutoff } ), first = Math.round( from * FPS ), last = Math.min( Math.round( to * FPS ), take.count - 1 ), rows = [], v = new Float64Array( 3 );
	const raw = ( f ) => {

		const turns = new Float64Array( COUNT * 4 ), places = new Float64Array( COUNT * 3 );
		places.set( take.hips.subarray( f * 3, f * 3 + 3 ) );
		chain( take.local.slice( f * COUNT * 4, ( f + 1 ) * COUNT * 4 ), STANDARD, turns, places );
		if ( ! mirrors ) return { turns, places };
		const t = turns.slice(), p = places.slice();
		MIRROR.forEach( ( from, j ) => { turns.set( [ t[ from * 4 ], - t[ from * 4 + 1 ], - t[ from * 4 + 2 ], t[ from * 4 + 3 ] ], j * 4 ); places.set( [ - p[ from * 3 ], p[ from * 3 + 1 ], p[ from * 3 + 2 ] ], j * 3 ); } );
		return { turns, places };

	};
	let tall = 0;
	for ( let f = 0; f < take.count; f ++ ) tall = Math.max( tall, take.hips[ f * 3 + 1 ] );
	tall = Math.min( tall, 1 );
	// (from when to when of the take it goes so many times as fast: who performs a great blow takes his time over it. It gets faster and slower again within a tenth of a second)
	const paces = Array.from( { length: take.count }, ( _, f ) => quick.reduce( ( by, [ a, b, times ] ) => f / FPS >= a && f / FPS < b ? times : by, 1 ) ), frames = [], strikes = ( from + ( blows[ 0 ] ?? 0 ) ) * FPS;
	// (`within`: he strikes so soon after he begins, all that comes before it the faster; who shows a blow takes longer for it than who fights)
	if ( within ) { const all = blows[ 0 ] - 0.12, by = all / ( within - 0.12 ); for ( let f = first; f < strikes - 0.12 * FPS; f ++ ) paces[ f ] *= by; }
	// (`dwells`: so long he stays in the end of it, going on ever so slowly: a fighter snaps his fist back, and an adept's hand stays where it let something go)
	let dwelt = 0;
	if ( dwells ) { const lasts = ( by ) => { let sum = 0; for ( let u = - 12; u < 12; u += 0.05 ) sum += ( 1 / ( 1 - by * bell( u / 2.2 ) ) - 1 ) * 0.05 / FPS; return sum; }; for ( let a = 0, b = 0.995, k = 0; k < 30; k ++ ) { dwelt = ( a + b ) / 2; if ( lasts( dwelt ) < dwells ) a = dwelt; else b = dwelt; } }
	const smooth = smoothed( paces, 2.5 ), eased = ( f ) => smooth[ Math.floor( f ) ] * ( 1 - dwelt * bell( ( f - strikes - 1 ) / 2.2 ) );
	for ( let f = first; f <= last; f += eased( f ) ) frames.push( f );
	// (where a moment of the take, in seconds from where it is cut, has come to)
	const when = ( s ) => { const k = frames.findIndex( ( f ) => f >= ( from + s ) * FPS - 1e-6 ); return ( k < 0 ? frames.length - 1 : k ) / FPS; };
	if ( linked ) blows = blows.map( when );
	const between = ( f ) => {

		const i = Math.floor( f ), u = f - i, a = raw( i );
		if ( u < 1e-6 || i + 1 >= take.count ) return a;
		const b = raw( i + 1 );
		for ( let j = 0; j < COUNT; j ++ ) {

			const o = j * 4, same = [ 0, 1, 2, 3 ].reduce( ( sum, k ) => sum + a.turns[ o + k ] * b.turns[ o + k ], 0 ) < 0 ? - 1 : 1;
			for ( let k = 0; k < 4; k ++ ) a.turns[ o + k ] += ( b.turns[ o + k ] * same - a.turns[ o + k ] ) * u;
			normalize( a.turns, o );

		}
		for ( let k = 0; k < a.places.length; k ++ ) a.places[ k ] += ( b.places[ k ] - a.places[ k ] ) * u;
		return a;

	};
	// (`looks`: what he strikes at is where he looks as he stands in his stance)
	const begins = raw( first ), way = faces === 'looks' ? yawOf( begins.turns, J.head * 4 ) : yawOf( begins.turns, J.hips * 4 ) - faces * DEG, q = [ 0, Math.sin( - way / 2 ), 0, Math.cos( - way / 2 ) ];
	for ( const f of frames ) {

		const { turns: t0, places: p0 } = between( f ), turns = new Float64Array( COUNT * 4 ), places = new Float64Array( COUNT * 3 );
		for ( let j = 0; j < COUNT; j ++ ) {

			mul( turns, j * 4, q, 0, t0, j * 4 );
			turn( v, 0, q, 0, [ p0[ j * 3 ] - begins.places[ 0 ], p0[ j * 3 + 1 ], p0[ j * 3 + 2 ] - begins.places[ 2 ] ], 0 );
			places.set( v, j * 3 );

		}
		rows.push( { turns, places } );

	}
	const n = rows.length, standing = ( l ) => {

		const ball = ( l === 2 ? J.leftFoot : J.rightFoot ) + 1, high = rows.map( ( r ) => soleOf( r, STANDARD, l ) ), b = rows.map( ( r ) => [ r.places[ ball * 3 ], r.places[ ball * 3 + 2 ] ] ), floor = [ ...high ].sort( ( x, y ) => x - y )[ Math.floor( n * 0.15 ) ];
		const pace = b.map( ( _, i ) => { const p = b[ Math.max( i - 1, 0 ) ], r = b[ Math.min( i + 1, n - 1 ) ]; return Math.hypot( r[ 0 ] - p[ 0 ], r[ 1 ] - p[ 1 ] ) * FPS / ( Math.min( i + 1, n - 1 ) - Math.max( i - 1, 0 ) ); } ), on = pace.map( ( p, i ) => p < SLOW && high[ i ] - floor < NEAR );
		for ( let i = 0; i < n; ) { let j = i; while ( j < n && on[ j ] === on[ i ] ) j ++; if ( on[ i ] && j - i < STANDS * FPS ) on.fill( false, i, j ); i = j; }
		return { on, b, floor };

	};
	// (`aims`: what he strikes with is straight ahead of his hips at the blow)
	if ( swings === 'aims' ) {

		const k = Math.round( blows[ 0 ] * FPS ), pace = ( j ) => { const at = ( r ) => [ 0, 1, 2 ].map( ( d ) => r.places[ j * 3 + d ] - r.places[ d ] ), a = at( rows[ Math.max( k - 3, 0 ) ] ), b = at( rows[ Math.min( k + 1, n - 1 ) ] ); return Math.hypot( ...a.map( ( x, d ) => b[ d ] - x ) ); };
		// (that is the foot that is off the ground, or else the faster hand: an arm thrown back for balance may be quicker than the foot that kicks)
		const r = rows[ Math.min( k, n - 1 ) ], limb = [ J.leftFoot, J.rightFoot ].find( ( j ) => r.places[ j * 3 + 1 ] > KICKS ) ?? [ J.leftHand, J.rightHand ].reduce( ( a, b ) => pace( b ) > pace( a ) ? b : a ), way = Math.atan2( r.places[ limb * 3 ] - r.places[ 0 ], r.places[ limb * 3 + 2 ] - r.places[ 2 ] );
		swings = - wrapped( way ) / DEG;

	}
	// (`same`: as he began)
	if ( ends === 'same' ) ends = yawOf( rows[ 0 ].turns ) / DEG;
	if ( ends !== null ) {

		const [ L, R ] = [ 2, 3 ].map( standing ), free = rows.map( ( _, i ) => 2 - Number( L.on[ i ] ) - Number( R.on[ i ] ) + ( swings ? 0.15 : 0 ) ), more = swings * DEG, off = wrapped( ends * DEG - yawOf( rows[ n - 1 ].turns ) - more );
		// (`swings`: so much farther round by the blow, where that goes past whom it is meant for; and back from there)
		const at = Math.round( ( blows[ 0 ] ?? 0 ) * FPS ), share = ( from, to ) => { const all = free.slice( from, to ).reduce( ( a, x ) => a + x, 0 ) || 1; return ( i ) => i >= from && i < to ? free[ i ] / all : 0; }, into = share( 0, at ), back = share( swings ? at + 4 : 0, n );
		let round = 0, tx = 0, tz = 0;
		rows.forEach( ( r, i ) => {

			// (by so much more in this moment, about the foot that stands: where that is by now stays where it is)
			const by = more * into( i ) + off * back( i ), [ px, pz ] = L.on[ i ] ? L.b[ i ] : R.on[ i ] ? R.b[ i ] : [ r.places[ 0 ], r.places[ 2 ] ], was = [ px * Math.cos( round ) + pz * Math.sin( round ) + tx, pz * Math.cos( round ) - px * Math.sin( round ) + tz ];
			round += by;
			tx = was[ 0 ] - ( px * Math.cos( round ) + pz * Math.sin( round ) );
			tz = was[ 1 ] - ( pz * Math.cos( round ) - px * Math.sin( round ) );
			const w = [ 0, Math.sin( round / 2 ), 0, Math.cos( round / 2 ) ];
			for ( let j = 0; j < COUNT; j ++ ) { mul( r.turns, j * 4, w, 0, r.turns.slice( j * 4, j * 4 + 4 ), 0 ); turn( v, 0, w, 0, r.places.slice( j * 3, j * 3 + 3 ), 0 ); r.places.set( [ v[ 0 ] + tx, v[ 1 ], v[ 2 ] + tz ], j * 3 ); }

		} );

	}

	// which feet stand, and where
	const feet = [ 2, 3 ].map( ( l ) => {

		const end = l === 2 ? J.leftFoot : J.rightFoot, { on, b, floor } = standing( l ), at = rows.map( ( r ) => [ 0, 1, 2 ].map( ( k ) => r.places[ end * 3 + k ] ) );
		// (the ball stays where it is in the middle of the time it stands: what it is off by goes into and out of it in a few frames)
		const off = at.map( () => [ 0, 0 ] );
		for ( let i = 0; i < n; ) { let j = i; while ( j < n && on[ j ] === on[ i ] ) j ++; if ( on[ i ] ) { const m = b[ ( i + j ) >> 1 ]; for ( let k = i; k < j; k ++ ) off[ k ] = [ m[ 0 ] - b[ k ][ 0 ], m[ 1 ] - b[ k ][ 1 ] ]; for ( const [ e, d ] of [ [ i, - 1 ], [ j - 1, 1 ] ] ) for ( let k = 1; k <= 5; k ++ ) { const h = e + d * k, w = 1 - k / 6; if ( h < 0 || h >= n || on[ h ] ) break; off[ h ][ 0 ] += off[ e ][ 0 ] * w * w * ( 3 - 2 * w ); off[ h ][ 1 ] += off[ e ][ 1 ] * w * w * ( 3 - 2 * w ); } } i = j; }
		return { on, at: at.map( ( p, i ) => [ p[ 0 ] + off[ i ][ 0 ], p[ 1 ] - floor, p[ 2 ] + off[ i ][ 1 ] ] ), end };

	} );

	// which side each elbow (as the chest has it) and each knee is on. A limb that is straight has none: there it is that of the moments before and after
	const sides = [ 0, 1, 2, 3 ].map( ( l ) => {

		const ways = rows.map( ( r ) => {

			const { on, root, mid, end } = LIMBS[ l ], at = ( a, b ) => [ 0, 1, 2 ].map( ( k ) => r.places[ b * 3 + k ] - r.places[ a * 3 + k ] ), to = at( root, end ), bow = at( root, mid ), long = Math.hypot( ...to ), along = bow.reduce( ( a, x, k ) => a + x * to[ k ], 0 ) / long ** 2;
			const side = bow.map( ( x, k ) => ( x - to[ k ] * along ) / Math.hypot( ...bow ) );
			if ( l < 2 ) { const own = new Float64Array( 3 ); seenFrom( own, 0, r.turns, on * 4, side, 0 ); return [ ...own ]; }
			return side;

		} );
		return ways.map( ( _, i ) => {

			// (weighed by how far it is out of the line, twice over: what is measured of an all but straight limb is noise)
			const sum = [ 0, 0, 0 ];
			for ( let d = - 9; d <= 9; d ++ ) { const way = ways[ Math.min( Math.max( i + d, 0 ), n - 1 ) ], out = Math.hypot( ...way ), w = Math.exp( - d * d / 2 / ( 0.7 + 2.3 * Math.max( 1 - Math.hypot( ...ways[ i ] ) / 0.3, 0 ) ) ** 2 ) * out; for ( let k = 0; k < 3; k ++ ) sum[ k ] += way[ k ] * w; }
			const long = Math.hypot( ...sum ) || 1;
			return sum.map( ( x ) => x / long );

		} );

	} );

	// how he holds himself
	const told = rows.map( ( r ) => { const s = newStance(); stanceOf( { ...r, bends: new Float64Array( 40 ) }, std, s ); return s; } );
	const PARTS = [ T.hips, T.spine, T.chest ], seen = told.map( ( s ) => { const y = yawOf( s.turns ), back = [ 0, Math.sin( - y / 2 ), 0, Math.cos( - y / 2 ) ], own = new Float64Array( 4 ); mul( own, 0, back, 0, s.turns, 0 ); return PARTS.map( ( t, k ) => { const w = new Float64Array( 3 ); toVector( w, 0, k ? s.turns : own, k ? t * 4 : 0 ); return w; } ); } );
	const mean = PARTS.map( ( _, k ) => [ 0, 1, 2 ].map( ( c ) => seen.reduce( ( a, s ) => a + s[ k ][ c ], 0 ) / n ) );
	const bases = [ 0, 2 ].map( ( c ) => smoothed( rows.map( ( r ) => r.places[ c ] ), 4 ) ), x0 = bases[ 0 ][ 0 ], z0 = bases[ 1 ][ 0 ], out = [];
	told.forEach( ( s, i ) => {

		const turns = s.turns.slice(), y = yawOf( s.turns ), upright = [ 0, Math.sin( y / 2 ), 0, Math.cos( y / 2 ) ], own = new Float64Array( 4 );
		PARTS.forEach( ( t, k ) => {

			const w = trunk ? [ mix( mean[ k ][ 0 ], trunk[ k ] * DEG, straight ) + ( seen[ i ][ k ][ 0 ] - mean[ k ][ 0 ] ) * nods, seen[ i ][ k ][ 1 ], mean[ k ][ 2 ] * ( 1 - straight ) + ( seen[ i ][ k ][ 2 ] - mean[ k ][ 2 ] ) * leans ] : seen[ i ][ k ];
			if ( k ) fromVector( turns, t * 4, w, 0 ); else fromVector( own, 0, w, 0 ), mul( turns, 0, upright, 0, own, 0 );

		} );
		const bx = bases[ 0 ][ i ], bz = bases[ 1 ][ i ], r = rows[ i ], up = r.places[ 1 ] - ( feet[ 0 ].at[ i ][ 1 ] - r.places[ J.leftFoot * 3 + 1 ] ) * - 1;
		const arms = [ 0, 1 ].map( ( l ) => { const at = newReach(); limbOf( r, std, l, at ); return at; } ), row = [ ...turns.slice( 0, 7 * 4 ), ...arms.flatMap( ( { turned } ) => [ ...turned ] ), r.places[ 0 ] - bx, tall - ( tall - Math.min( up, tall * 1.6 ) ) * ( up < tall ? low : 1 ), r.places[ 2 ] - bz, ...arms.flatMap( ( { to }, l ) => [ ...to, ...sides[ l ][ i ] ] ) ];
		feet.forEach( ( { at, end }, l ) => row.push( at[ i ][ 0 ] - bx, at[ i ][ 1 ], at[ i ][ 2 ] - bz, ...r.turns.slice( end * 4, end * 4 + 4 ), s.numbers[ TOES + l ], ...sides[ l + 2 ][ i ] ) );
		row.push( bx - x0, bz - z0, feet[ 0 ].on[ i ] ? 1 : 0, feet[ 1 ].on[ i ] ? 1 : 0 );
		out.push( row );

	} );
	// (one sign along the move for every turn)
	const QUATS = [ ...Array( 9 ).keys() ].map( ( k ) => k * 4 ).concat( 54, 65 );
	for ( let i = 1; i < n; i ++ ) for ( const o of QUATS ) if ( [ 0, 1, 2, 3 ].reduce( ( a, k ) => a + out[ i ][ o + k ] * out[ i - 1 ][ o + k ], 0 ) < 0 ) for ( let k = 0; k < 4; k ++ ) out[ i ][ o + k ] *= - 1;
	// so many times a second
	const long = ( n - 1 ) / FPS, m = Math.round( long * RATE ), keys = [];
	for ( let k = 0; k <= m; k ++ ) { const f = Math.min( k / RATE * FPS, n - 1.0001 ), i = Math.floor( f ), u = f - i, row = out[ i ].map( ( x, c ) => c > 74 ? ( u < 0.5 ? x : out[ i + 1 ][ c ] ) : x + ( out[ i + 1 ][ c ] - x ) * u ); for ( const o of QUATS ) { const q4 = Float64Array.from( row.slice( o, o + 4 ) ); normalize( q4, 0 ); row.splice( o, 4, ...q4 ); } keys.push( row ); }
	const hands = [ J.leftHand, J.rightHand ].map( ( j ) => rows.map( ( r, i ) => i ? Math.hypot( ...[ 0, 1, 2 ].map( ( k ) => r.places[ j * 3 + k ] - rows[ i - 1 ].places[ j * 3 + k ] ) ) * FPS : 0 ) ), top = hands.map( ( h ) => h.indexOf( Math.max( ...h ) ) ), reach = rows[ top[ 1 ] ].places;
	console.log( `${ name.padEnd( 12 ) } ${ long.toFixed( 2 ) } s, ${ keys.length } keys | fastest left ${ ( top[ 0 ] / FPS ).toFixed( 2 ) } (${ hands[ 0 ][ top[ 0 ] ].toFixed( 1 ) }) right ${ ( top[ 1 ] / FPS ).toFixed( 2 ) } (${ hands[ 1 ][ top[ 1 ] ].toFixed( 1 ) }), which is then ${ ( Math.atan2( reach[ J.rightHand * 3 ] - reach[ 0 ], reach[ J.rightHand * 3 + 2 ] - reach[ 2 ] ) / DEG ).toFixed( 0 ) }° round | goes ${ ( bases[ 0 ][ n - 1 ] - x0 ).toFixed( 2 ) } aside ${ ( bases[ 1 ][ n - 1 ] - z0 ).toFixed( 2 ) } ahead, turns ${ ( told.slice( 1 ).reduce( ( a, s, i ) => a + Math.atan2( Math.sin( yawOf( s.turns ) - yawOf( told[ i ].turns ) ), Math.cos( yawOf( s.turns ) - yawOf( told[ i ].turns ) ) ), 0 ) / DEG ).toFixed( 0 ) }° | stand ${ feet.map( ( { on } ) => ( on.filter( Boolean ).length / n * 100 ).toFixed( 0 ) + ' %' ).join( ' ' ) } | lowest ${ Math.min( ...out.map( ( r ) => r[ 37 ] ) ).toFixed( 2 ) } of ${ tall.toFixed( 2 ) }` );
	// (where every joint and the end of a blade are from where he goes, for how well one move goes on into another)
	const spots = rows.map( ( r, i ) => {

		const at = [];
		for ( let j = 0; j < COUNT; j ++ ) at.push( r.places[ j * 3 ] - bases[ 0 ][ i ], r.places[ j * 3 + 1 ], r.places[ j * 3 + 2 ] - bases[ 1 ][ i ] );
		turn( v, 0, r.turns, J.rightHand * 4, [ - 0.42 * 0.9, 0, 0.907 * 0.9 ], 0 );
		at.push( ...[ 0, 1, 2 ].map( ( k ) => at[ J.rightHand * 3 + k ] + v[ k ] ) );
		return at;

	} );
	// (what he strikes with: a blade's end, or the hand or the foot that is fastest about the blow)
	let tip = COUNT;
	if ( linked === 'hand' ) { const k = Math.round( ( blows[ 0 ] ?? 0 ) * FPS ), pace = ( j ) => { let top = 0; for ( let i = Math.max( k - 5, 1 ); i <= Math.min( k + 1, n - 1 ); i ++ ) top = Math.max( top, Math.hypot( ...[ 0, 1, 2 ].map( ( d ) => spots[ i ][ j * 3 + d ] - spots[ i - 1 ][ j * 3 + d ] - spots[ i ][ d ] + spots[ i - 1 ][ d ] ) ) ); return top; }; tip = [ J.leftHand, J.rightHand, J.leftFoot, J.rightFoot ].reduce( ( a, b ) => pace( b ) > pace( a ) ? b : a ); }
	return { tip, blows, opens: linked && opens !== null ? when( opens ) : opens, keys, spots, stand: rows.map( ( _, i ) => feet.map( ( f ) => f.on[ i ] ) ) };

}

const only = process.argv[ 2 ]?.split( ',' ), made = Object.entries( MOVES ).filter( ( [ name ] ) => ! only || only.includes( name ) ).map( ( [ name, move ] ) => { const { keys, spots, stand, tip, blows, opens } = moveOf( name, move ); return [ name, { ...move, blows, opens }, keys, { spots, stand, tip } ]; } );

// Where one move goes on into another: a cut is finished and its blade has come to rest, and from then on it may be left about every EVERY rows: who is asked for the next one a little late is not
// to wait until he stands again. But never while the blade goes faster than CALM on its way back, where that would be seen as a second cut that is broken off half way. The next one is taken from before its blade is drawn back, at the moment that is most like the one that is left, every joint and the blade's end, in place and in speed. What is between is the way from
// the one to the other, and takes as long as that is far.
const WEIGHS = { pace: 0.1, feet: 0.06, waits: 0.12, tip: 0.06 }, RESTS = 0.16, EVERY = 5, CALM = 3, WAY = [ 0.24, 0.55, 0.6 ];
const tipOf = ( { spots: S, tip } ) => S.map( ( p, i ) => { const a = S[ Math.max( i - 1, 0 ) ], b = S[ Math.min( i + 1, S.length - 1 ) ], k = tip * 3; return Math.hypot( b[ k ] - a[ k ], b[ k + 1 ] - a[ k + 1 ], b[ k + 2 ] - a[ k + 2 ] ) * FPS / 2; } );
/** from when on a cut is over (rows), and until when the next has not begun: the last rest of its blade before it is drawn back for the blow */
function restsOf( [ , { blows = [], opens = 0, stance = false }, , S ] ) {

	const v = tipOf( S ), at = blows.map( ( b ) => Math.round( b * FPS ) );
	// (one may leave how he stands at any time, and come to it anywhere. A way out of something begins where it begins)
	if ( stance ) return { over: 0, until: v.length - 1 };
	if ( ! at.length ) return { over: Math.min( Math.round( opens * FPS ), v.length - 1 ), until: 0 };
	const top = Math.max( ...at.map( ( b ) => Math.max( ...v.slice( Math.max( b - 4, 0 ), b + 5 ) ) ) );
	let over = at.at( - 1 ) + 2;
	while ( over < v.length - 1 && ( v[ over ] > top * RESTS || v[ over + 1 ] < v[ over ] ) ) over ++;
	// (back from the blow: the top of the swing, where the blade turns round; and the draw before that)
	let turns = at[ 0 ] - 3;
	while ( turns > 0 && ! ( v[ turns ] <= v[ turns - 1 ] && v[ turns ] < top * 0.4 ) ) turns --;
	let most = 0, until = turns;
	for ( let k = turns; k >= 0; k -- ) most = Math.max( most, v[ k ] );
	while ( until > 0 && v[ until ] < most * 0.5 ) until --;
	while ( until > 0 && v[ until ] > most * 0.25 ) until --;
	return { over, until };

}
function link( one, other ) {

	const A = one[ 3 ], B = other[ 3 ], rate = ( S, i ) => { const p = S[ Math.max( i - 1, 0 ) ], q = S[ Math.min( i + 1, S.length - 1 ) ]; return q.map( ( x, k ) => ( x - p[ k ] ) * FPS / 2 ); }, from = restsOf( one ).over, to = restsOf( other ).until, leaves = tipOf( A ), takes = tipOf( B ), last = A.spots.length - 1, outs = [ from ];
	while ( outs.at( - 1 ) < last ) {

		// (the last calm row in reach, or else the first one after that)
		let i = Math.min( outs.at( - 1 ) + EVERY, last );
		while ( i > outs.at( - 1 ) && leaves[ i ] > CALM ) i --;
		if ( i === outs.at( - 1 ) ) for ( i = Math.min( i + EVERY, last ); i < last && leaves[ i ] > CALM; ) i ++;
		outs.push( i );

	}
	return outs.map( ( i ) => {

		const va = rate( A.spots, i );
		let best = [ Infinity, 0, 0 ];
		for ( let k = 0; k <= to; k ++ ) {

			const vb = rate( B.spots, k ), P = A.spots[ i ], Q = B.spots[ k ];
			let far = 0, off = 0;
			for ( let j = 0; j < P.length; j += 3 ) far += Math.hypot( P[ j ] - Q[ j ], P[ j + 1 ] - Q[ j + 1 ], P[ j + 2 ] - Q[ j + 2 ] ), off += WEIGHS.pace * Math.hypot( va[ j ] - vb[ j ], va[ j + 1 ] - vb[ j + 1 ], va[ j + 2 ] - vb[ j + 2 ] );
			far /= P.length / 3;
			off = far + off / ( P.length / 3 ) + WEIGHS.feet * ( Number( A.stand[ i ][ 0 ] !== B.stand[ k ][ 0 ] ) + Number( A.stand[ i ][ 1 ] !== B.stand[ k ][ 1 ] ) ) + WEIGHS.tip * takes[ k ] + WEIGHS.waits * ( other[ 1 ].blows?.length ? to - k : 0 ) / FPS;
			if ( off < best[ 0 ] ) best = [ off, k / FPS, Math.min( WAY[ 0 ] + WAY[ 1 ] * far, WAY[ 2 ] ) ];

		}
		return [ i / FPS, best[ 1 ], best[ 2 ] ];

	} );

}
for ( const one of made ) if ( one[ 1 ].linked ) { const { over, until } = restsOf( one ); console.log( `  ${ one[ 0 ] }: over at ${ ( over / FPS ).toFixed( 2 ) }, drawn back from ${ ( until / FPS ).toFixed( 2 ) } on (blow ${ one[ 1 ].blows })` ); }
const LINKED = made.filter( ( [ , { linked } ] ) => linked ), links = Object.fromEntries( LINKED.map( ( one ) => [ one[ 0 ], Object.fromEntries( LINKED.filter( ( other ) => other !== one && other[ 1 ].linked === one[ 1 ].linked ).map( ( other ) => {

	const ways = link( one, other );
	console.log( `  ${ one[ 0 ] } into ${ other[ 0 ] }: ${ ways.map( ( [ leaves, takes, way ] ) => `${ leaves.toFixed( 2 ) } > ${ takes.toFixed( 2 ) } in ${ way.toFixed( 2 ) }` ).join( ', ' ) }` );
	return [ other[ 0 ], ways ];

} ) ) ] ) );
if ( ! only ) writeFileSync( OUT, `// What an adept fights and casts with his whole body: captured people's moves, borne as an adept bears himself (Moves.ts says how they are read).
//
// Made by tools/adept/make-moves.mjs from tools/adept/moves.json, which names every take; change nothing here by hand. The takes are the Open Motion Project's of ACCAD, The Ohio
// State University (CC BY 3.0), the performance-capture lab's of the China University of Technology, Taiwan (CC BY 4.0), and Haley Tuffles's (free for any use); CREDITS.md.
import type { MoveKeys } from './Moves.ts';

export const MOVES = {
${ made.map( ( [ name, { blows = [], opens, hands = {}, blade = false, holds, points, bars = false, then, stance = false, trunk, nears = blade && blows.length ? BLADE : null }, keys ] ) => `\t${ name }: { links: ${ links[ name ] ? `{ ${ Object.entries( links[ name ] ).map( ( [ to, ways ] ) => `${ to }: [ ${ ways.map( ( told ) => `[ ${ told.map( ( x ) => + x.toFixed( 3 ) ).join( ', ' ) } ]` ).join( ', ' ) } ]` ).join( ', ' ) } }` : 'null' }, rate: ${ RATE }, blows: [ ${ blows.join( ', ' ) } ], opens: ${ opens ?? 'Infinity' }, holds: ${ holds ?? 'null' }, left: ${ JSON.stringify( hands.left ?? 'loose' ).replaceAll( '"', '\'' ) }, right: ${ JSON.stringify( hands.right ?? ( blade ? 'fist' : 'loose' ) ).replaceAll( '"', '\'' ) }, blade: ${ blade }, points: ${ points ? `[ ${ points.join( ', ' ) } ]` : 'null' }, bars: ${ bars }, nears: ${ nears }, then: ${ then ? `{ name: '${ then[ 0 ] }', after: ${ then[ 1 ] } }` : 'null' }, looks: ${ trunk !== null }, stance: ${ stance }, keys: [\n${ keys.map( ( r ) => `\t\t[ ${ r.map( ( x ) => Math.round( x * 1e3 ) ).join( ',' ) } ],` ).join( '\n' ) }\n\t] },` ).join( '\n' ) }
} as const satisfies Readonly<Record<string, MoveKeys>>;
` );
