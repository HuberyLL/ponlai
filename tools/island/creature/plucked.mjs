// What a bird has besides its body: its beak, its legs and feet, its wings' arms, and where the long feathers of its wings and its tail
// stand. Of a mounted bird only the body is unrolled ( sleeve.ts ); these are made anew, so any of them goes with any body, and
// a card tells each with a few numbers ( packages/island/creature/Figure.ts ).
//
// The beak is two pieces, the lower one on the jaw's bone, each drawn through sections: how high its ridge stands over the
// line where the two meet, how deep the lower one is under it, how broad they are. All its lengths are told by the head's radius at the eye.
// A leg is a feathered thigh, which is the body's own flesh, and a skin of its own from the heel down, with its scutes.
// The wings rest held out to the sides; the raven's bones and feathers are every wing's, longer or broader ( bases/raven.mjs ).
import { add, clamp, cross, dot, mix, size, smooth, sub, throughout, times, unit } from '../../../packages/render/creature/Vec.ts';
import { known, welded } from './base.mjs';
import raven from './bases/raven.mjs';
import { quillsOf } from './joints.mjs';
import { skinOf } from './moulded.mjs';
import { placeOn, ROUND, rowsOf } from './sleeve.ts';
import { solidsOf } from './volume.ts';

const RAD = Math.PI / 180;
/** A way in the body's middle plane, turned nose down. */
const tipped = ( [ , y, z ], a ) => [ 0, y * Math.cos( a * RAD ) - z * Math.sin( a * RAD ), z * Math.cos( a * RAD ) + y * Math.sin( a * RAD ) ];

/** The beak's two halves, left side, as skins of their own, and its jaw's bone. `head`: the head's radius at the eye. */
export function beakOf( { long, rows, bend = [ [ 0, 0 ], [ 1, 0 ] ], full = 2, down = 0, at = [ 0, 0 ], sunk = 0.6, nostril = [ 0.24, 52, 0.06 ], over = 0.94, short = 0.97 }, { map, line }, head ) {

	const { at: K, first } = rowsOf( 'body' ), ahead = tipped( times( line.back[ first ], - 1 ), down ), up = tipped( line.up[ first ], down ), root = add( add( placeOn( map, line, 0, 0 ), up, at[ 0 ] * head ), ahead, at[ 1 ] * head );
	const told = ( k ) => throughout( rows.map( ( r ) => r[ 0 ] ), rows.map( ( r ) => r[ k ] ) ), high = told( 1 ), deep = told( 2 ), wide = told( 3 ), bent = throughout( bend.map( ( b ) => b[ 0 ] ), bend.map( ( b ) => b[ 1 ] ) ), LONG = 90, ROUNDS = 30, IN = 6;
	const half = ( upper ) => {

		const P = [], I = [], inner = [], W = ROUNDS + IN + 1;
		for ( let i = 0; i <= LONG; i ++ ) {

			const q = i / LONG, s = q < 0.16 ? mix( - sunk, 0, q / 0.16 ) : ( 1 - ( 1 - ( q - 0.16 ) / 0.84 ) ** 1.35 ) * ( upper ? 1 : short ), k = clamp( s, 0, 1 ), blunt = upper ? 1 : Math.sqrt( Math.max( 0, 1 - Math.max( 0, k / short - 0.8 ) ** 2 / 0.04 ) ), h = Math.max( 0.004, upper ? high( k ) : deep( k ) * blunt ), w = Math.max( 0.004, wide( k ) * ( upper ? 1 : over * blunt ) ), y0 = bent( k );
			for ( let j = 0; j < W; j ++ ) {

				// ( the upper one from its ridge round to its edge and in under it; the lower one from its middle out to the edge and down to its keel )
				let x, y;
				const a = Math.PI / 2 * ( upper ? j / ROUNDS : ( j - IN ) / ROUNDS ), n = 2 / full;
				if ( upper ? j <= ROUNDS : j >= IN ) { const c = Math.abs( Math.cos( a ) ) ** n, t = Math.abs( Math.sin( a ) ) ** n; x = w * ( upper ? t : c ); y = h * ( upper ? c : - t ); } else { const t = upper ? 1 - ( j - ROUNDS ) / IN : j / IN; x = w * t; y = ( upper ? 0.18 * h : - 0.12 * h ) * ( 1 - t * t ); }
				// ( the nostril: a dent, longer than it is high )
				if ( upper && nostril && j <= ROUNDS ) { const [ ns, na, nr ] = nostril, d = Math.hypot( ( s - ns ) / nr, ( a / RAD - na ) / 14 ), f = 1 - 0.42 * ( 1 - smooth( 0.35, 1, d ) ); x *= f; y *= mix( 1, f, 0.5 ); }
				P.push( ...add( add( add( root, ahead, s * long * head ), up, ( y0 + y ) * head ), [ 1, 0, 0 ], j === 0 || j === W - 1 ? 0 : Math.max( 1e-2, x * head ) ) );
				inner.push( k );

			}

		}
		for ( let i = 0; i < LONG; i ++ ) for ( let j = 0; j < W - 1; j ++ ) { const a = i * W + j, b = a + W; I.push( a, b, a + 1, b, b + 1, a + 1 ); }
		const tip = P.length / 3, end = LONG * W;
		P.push( ...add( add( root, ahead, ( ( upper ? 1 : short ) * long + 0.01 ) * head ), up, bent( upper ? 1 : short ) * head ) ); inner.push( 1 );
		for ( let j = 0; j < W - 1; j ++ ) I.push( end + j, tip, end + j + 1 );
		return { part: 'beak', bone: upper ? 'head' : 'jaw', P: Float64Array.from( P ), I: Uint32Array.from( I ), inner: Float32Array.from( inner ), high: new Float32Array( inner.length ).fill( upper ? 1 : 0 ) };

	};
	const hinge = add( line.at[ K.eye ], line.up[ K.eye ], - 0.35 * head ), tip = ( s, y ) => add( add( root, ahead, s * long * head ), up, y * head );
	return { skins: [ half( true ), half( false ) ], jaw: { name: 'jaw', parent: 'head', from: hinge, to: tip( 0.98, bent( 0.98 ) - deep( 0.98 ) ) }, marks: { nose: [ '', ...tip( 1, bent( 1 ) ) ], chin: [ '', ...tip( 0.98, bent( 0.98 ) - deep( 0.98 ) ) ], corner: [ '', ...add( tip( 0, bent( 0 ) ), [ 1, 0, 0 ], wide( 0 ) * head ) ] } };

}

/** Where a leg's joints lie, and how high its foot's middle is over the ground: under the body, which is not yet lifted onto it. */
export function legJoints( { tibia, tarsus, r = 7, lean = [ 38, 24 ], at = [ 'waist', 0.4 ], apart = 0.5, low = 0.25, ahead = 0.34 }, { map, line, rowAt } ) {

	const row = rowAt( at ), k = Math.round( row ), wide = map.far[ k * ( ROUND + 1 ) + ROUND / 2 ], deep = map.far[ k * ( ROUND + 1 ) + ROUND ], hip = add( line.at[ k ], [ apart * wide, - low * deep, 0 ] );
	const knee = add( hip, [ 0.06 * tibia, - 0.3 * tibia, ahead * tibia ] ), heel = add( knee, [ 0, - Math.cos( lean[ 0 ] * RAD ) * tibia, - Math.sin( lean[ 0 ] * RAD ) * tibia ] ), ball = add( heel, [ 0, - Math.cos( lean[ 1 ] * RAD ) * tarsus, Math.sin( lean[ 1 ] * RAD ) * tarsus ] );
	return { hip, knee, heel, ball, stands: ball[ 1 ] - 1.05 * r };

}

/** A leg on its joints: the thigh, a solid for the body to run into; the skin from the heel down; its claws. */
export function legOf( { toes = 80, r = 7, thigh = 34, angles = [ 26, 0, - 28, 172 ], spans = [ 0.8, 1, 0.84, 0.5 ], web = false, claws = {}, scutes = 0.1 }, { knee, heel, ball } ) {

	const way = ( a ) => [ Math.sin( a * RAD ), 0, Math.cos( a * RAD ) ], thick = [ 1, 0.8, 0.94, 0.72, 0.88, 0.66, 0.74, 0.5 ].map( ( v ) => 0.92 * r * v ), top = add( ball, [ 0, 0.1 * r, 0 ] );
	const each = angles.map( ( a, i ) => { const long = toes * spans[ i ], fore = i < 3 || Math.abs( a ) < 90; return { a, long, points: thick.map( ( t, k ) => { const s = k / ( thick.length - 1 ), p = add( top, way( a + ( fore ? 1 : 0 ) * 5 * s * Math.sign( a ) ), s * long ); return [ p[ 0 ], ball[ 1 ] - 1.05 * r + t * 1.02 + 0.55 * r * ( 1 - s ) ** 3, p[ 2 ] ]; } ) }; } );
	const shank = sub( ball, heel ), along = ( t ) => add( heel, shank, t ), sections = [ [ - 0.03, 1.25, 1.2, 1.35 ], [ 0.06, 1.15, 1.1, 1.4 ], [ 0.18, 0.82, 1.05, 1.1 ], [ 0.6, 0.78, 1, 1 ], [ 0.9, 0.95, 1.05, 1.05 ], [ 1, 1.1, 1.05, 1.1 ] ].map( ( [ t, wide, up, down ] ) => ( { at: along( t ), wide: wide * r, up: up * r, down: down * r } ) );
	const volumes = [ { kind: 'loft', name: 'shank', sections, ends: [ r, 0.8 * r ], melt: 0.7 * r }, ...each.map( ( { points }, i ) => ( { kind: 'cord', name: `toe${ i }`, points, r: thick, melt: 0.7 * r } ) ) ];
	if ( web ) {

		// ( between two toes that point ahead: thin, its edge drawn in between their tips )
		const fore = each.filter( ( t ) => Math.abs( t.a ) < 90 ).sort( ( a, b ) => a.a - b.a ), flat = ball[ 1 ] - 0.45 * r, t = 0.15 * r;
		for ( let i = 1; i < fore.length; i ++ ) { const [ a, b ] = [ fore[ i - 1 ], fore[ i ] ]; volumes.push( { kind: 'made', name: `web${ i }`, melt: 0.35 * r, solid: { middle: ball, reach: 1.05 * Math.max( a.long, b.long ), at: ( x, y, z ) => { const dx = Math.abs( x ) - ball[ 0 ], dz = z - ball[ 2 ], far = Math.hypot( dx, dz ), g = Math.atan2( dx, dz ) / RAD, s = ( g - a.a ) / ( b.a - a.a ), out = far - mix( a.long, b.long, clamp( s, 0, 1 ) ) * ( 0.93 - 0.2 * Math.sin( Math.PI * clamp( s, 0, 1 ) ) ), beside = Math.max( - s, s - 1 ) * ( b.a - a.a ) * RAD * far; return Math.max( Math.abs( y - flat - 0.25 * r * Math.max( 0, 1 - far / ( 0.6 * toes ) ) ) - t, out, beside ); } } } ); }

	}
	const whole = welded( skinOf( volumes, { cell: clamp( 0.24 * r, 0.9, 2.2 ), melt: 0.7 * r, loose: 2 } ) ), id = new Map(), P = [], I = [];
	for ( let t = 0; t < whole.I.length; t += 3 ) { if ( whole.P[ whole.I[ t ] * 3 ] < 0 ) continue; for ( let k = 0; k < 3; k ++ ) { const i = whole.I[ t + k ]; if ( ! id.has( i ) ) { id.set( i, P.length / 3 ); P.push( whole.P[ i * 3 ], whole.P[ i * 3 + 1 ], whole.P[ i * 3 + 2 ] ); } I.push( id.get( i ) ); } }
	// scutes: plates across the front of the shank and the backs of the toes, each standing out a little where it ends
	const n = P.length / 3, inner = new Float32Array( n ), share = [ new Float64Array( n ), new Float64Array( n ), new Float64Array( n ) ], tall = size( shank ), down = times( shank, 1 / tall ), front = unit( cross( [ 1, 0, 0 ], down ) ), ahead = front[ 2 ] < 0 ? times( front, - 1 ) : front, wide = 1.1 * r, N = known( { P: Float64Array.from( P ), I: Uint32Array.from( I ) } ).N;
	for ( let i = 0; i < n; i ++ ) {

		const p = [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ], normal = [ N[ i * 3 ], N[ i * 3 + 1 ], N[ i * 3 + 2 ] ], t = dot( sub( p, heel ), down ) / tall, off = size( sub( p, along( clamp( t, 0, 1 ) ) ) ), onShank = 1 - smooth( 1.5 * r, 2.3 * r, off );
		let toe = null, least = Infinity;
		for ( const e of each ) { const d = way( e.a ), v = sub( p, ball ), s = clamp( dot( v, d ), 0, e.long ), q = Math.hypot( v[ 0 ] - d[ 0 ] * s, v[ 2 ] - d[ 2 ] * s ); if ( q < least ) { least = q; toe = s; } }
		const row = onShank > 0.5 && t < 0.93 ? t * tall / wide : ( toe ?? 0 ) / ( 0.75 * wide ), shows = onShank > 0.5 && t < 0.93 ? smooth( 0.1, 0.5, dot( normal, ahead ) ) * smooth( 0.02, 0.1, t ) : smooth( 0.25, 0.7, normal[ 1 ] ) * smooth( 0.1, 0.3, ( toe ?? 0 ) / toes ) * ( least < r ? 1 : 0 ), f = row - Math.floor( row ), rise = scutes * r * shows * ( Math.min( 1, f / 0.8 ) ** 0.7 * ( 1 - smooth( 0.84, 1, f ) ) - 0.4 );
		for ( let c = 0; c < 3; c ++ ) P[ i * 3 + c ] += normal[ c ] * rise;
		inner[ i ] = clamp( onShank > 0.5 ? 0.6 * t : 0.6 + 0.4 * ( toe ?? 0 ) / toes, 0, 1 );
		const foot = ( 1 - smooth( 0.88, 1.04, t ) ) * onShank, shin = 1 - smooth( - 0.12, 0.1, t );
		share[ 0 ][ i ] = shin; share[ 1 ][ i ] = ( 1 - shin ) * foot; share[ 2 ][ i ] = ( 1 - shin ) * ( 1 - foot );

	}
	const { long: nail = 2.6 * r, r: root = 0.62 * r, droop = 0.6, stuff = 'claw' } = claws, down1 = [ 0, - 1, 0 ];
	const horns = each.map( ( { a, points } ) => { const d = way( a ), end = add( points.at( - 1 ), [ 0, 0.12 * r, 0 ] ), at = ( s, y ) => add( add( end, d, s * nail ), down1, y * nail ); return { stuff, bone: 'toes', beams: [ { path: [ at( - 0.3, 0 ), at( 0.15, - 0.06 ), at( 0.55, 0.1 * droop ), at( 0.86, 0.5 * droop ), at( 0.96, 0.85 * droop ) ], r: [ root, root, 0.78 * root, 0.42 * root, 0.07 * root ] } ], cell: Math.max( 0.35, 0.2 * root ), furrow: 0 }; } );
	const mid = mix3( knee, heel, 0.5 ), end = mix3( knee, heel, 0.96 ), solid = solidsOf( [ { kind: 'cord', name: 'thigh', points: [ add( knee, [ - 4, 0.12 * thigh, - 0.35 * thigh ] ), mix3( knee, heel, 0.22 ), mid, mix3( knee, heel, 0.78 ), end ], r: [ thigh, 0.92 * thigh, 0.62 * thigh, mix( 1.5 * r, 0.62 * thigh, 0.35 ), 1.32 * r ] } ], {} )[ 0 ];
	return { thigh: { solid, thick: thigh }, skin: { part: 'leg', P: Float64Array.from( P ), I: Uint32Array.from( I ), inner, high: new Float32Array( n ), follows: [ [ 'tibia', share[ 0 ] ], [ 'foot', share[ 1 ] ], [ 'toes', share[ 2 ] ] ] }, horns, toe: each.reduce( ( a, b ) => b.a === 0 ? b : a ).points.at( - 1 ) };

}
const mix3 = ( a, b, t ) => add( a, sub( b, a ), t );

/** The raven's wing from its shoulder out, and how far it reaches without its feathers. */
const [ SHOULDER, ...ARM ] = raven.joints.wing, FROM = ( p ) => sub( p, SHOULDER ), REACH = FROM( ARM[ 2 ] )[ 0 ];

/** The bones of a wing's long feathers. `place`: where a place of the raven's wing lies on this one, `k` times as large. */
const pinionsOf = ( place, k, { hand, broad, many } ) => raven.fans.filter( ( f ) => f.quill !== 'rectrix' ).flatMap( ( f, q ) => quillsOf( { ...f, many: many[ q ], root: f.root.map( place ), long: f.long.map( ( [ s, l ] ) => [ s, l * k * ( q ? broad : hand ) ] ) } ) );

/** The same wing for a body on the skin that all beasts on four legs share: its arm is a limb that grows out of the withers ( sprout.mjs ), behind the shoulder blade, told on that skin. */
export function sproutedWing( { long, hand = 1, broad = 1, many = [ 10, 11, 3 ], flesh = 0.4 }, root = [ 26, 452, 176 ] ) {

	const k = long / REACH, r = [ 27, 24, 21, 19, 17, 14, 11, 8, 5 ].map( ( v ) => v * k * flesh );
	return { limbs: [ { name: 'wing', parent: 'chest', level: true, from: root, way: [ 0.8, 0.6, 0 ], rest: [ 1, 0, 0 ], joints: ARM.map( ( p ) => times( FROM( p ), k ) ), long, links: 3, r, hole: 0.8 * r[ 0 ], step: 5 * k } ], quills: pinionsOf( ( p ) => add( root, FROM( p ), k ), k, { hand, broad, many } ) };

}

/** A wing's arm as a skin of its own, its bones, and the bones of its long feathers. `long`: from the shoulder to the hand's tip; `hand` and `broad`: how long the outer feathers and the inner ones are against the raven's of that size. */
export function wingOf( { long, hand = 1, broad = 1, many = [ 10, 11, 3 ], at = [ 'breast', 0.1 ], high = 0.34, sunk = 0.16, flesh = 0.4 }, { map, line, rowAt } ) {

	const k = long / REACH, row = rowAt( at ), skin = placeOn( map, line, row, high * ROUND ), shoulder = add( skin, sub( line.at[ Math.round( row ) ], skin ), sunk ), place = ( p ) => add( shoulder, FROM( p ), k ), joints = [ shoulder, ...ARM.map( place ) ], names = [ 'wing1', 'wing2', 'wing3' ];
	const part = ( a, b, w, h ) => ( { kind: 'loft', name: 'arm', sections: [ 0, 0.33, 0.67, 1 ].map( ( t ) => ( { at: mix3( a, b, t ), wide: k * flesh * mix( w[ 0 ], w[ 1 ], t ), up: k * flesh * mix( h[ 0 ], h[ 1 ], t ), down: k * flesh * mix( h[ 0 ], h[ 1 ], t ) } ) ), melt: 5 * k } );
	const [ s, e, w, t ] = joints, volumes = [ part( s, e, [ 17, 13 ], [ 11, 8 ] ), part( e, w, [ 13, 9 ], [ 8, 6 ] ), part( w, t, [ 9, 4 ], [ 5, 2.6 ] ), part( add( s, [ 0, 0, 6 * k ] ), add( w, [ 0, 0, - 2 * k ] ), [ 12, 8 ], [ 2.8, 2.8 ] ) ], whole = welded( skinOf( volumes, { cell: 3.4 * k, melt: 5 * k, loose: 2 } ) );
	const id = new Map(), P = [], I = [];
	for ( let q = 0; q < whole.I.length; q += 3 ) { if ( whole.P[ whole.I[ q ] * 3 ] < 0 ) continue; for ( let c = 0; c < 3; c ++ ) { const i = whole.I[ q + c ]; if ( ! id.has( i ) ) { id.set( i, P.length / 3 ); P.push( whole.P[ i * 3 ], whole.P[ i * 3 + 1 ], whole.P[ i * 3 + 2 ] ); } I.push( id.get( i ) ); } }
	const n = P.length / 3, share = names.map( () => new Float64Array( n ) );
	for ( let i = 0; i < n; i ++ ) { const p = [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ], far = names.map( ( _, b ) => { const a = joints[ b ], d = sub( joints[ b + 1 ], a ), q = clamp( dot( sub( p, a ), d ) / dot( d, d ), 0, 1 ); return size( sub( p, add( a, d, q ) ) ); } ), least = Math.min( ...far ), ws = far.map( ( f ) => Math.exp( - ( f - least ) / ( 5 * k ) ) ), sum = ws.reduce( ( a, b ) => a + b ); ws.forEach( ( v, b ) => { share[ b ][ i ] = v / sum; } ); }
	return { skin: { part: 'arm', P: Float64Array.from( P ), I: Uint32Array.from( I ), inner: new Float32Array( n ), high: new Float32Array( n ), follows: names.map( ( name, b ) => [ name, share[ b ] ] ) }, bones: [ ...names.map( ( name, b ) => ( { name, parent: b ? names[ b - 1 ] : 'chest', from: joints[ b ], to: joints[ b + 1 ] } ) ), ...pinionsOf( place, k, { hand, broad, many } ) ] };

}

/** The bones of a tail's long feathers: `long` at the outermost and in the middle, `turn` as quillsOf has it, `droop`: how far they hang below the body's own line there. */
export function tailOf( { long, many = 6, turn = [ 66, 88 ], droop = 0, wide = 0.7, over = 0.15 }, { map, line } ) {

	const { last } = rowsOf( 'body' ), end = line.at[ last ], back = line.back[ last ], up = line.up[ last ], w = wide * map.far[ last * ( ROUND + 1 ) + ROUND / 2 ], h = map.far[ last * ( ROUND + 1 ) ], slope = Math.asin( clamp( - back[ 1 ], - 1, 1 ) ) / RAD + droop, at = ( x, y, z ) => add( add( add( end, [ 1, 0, 0 ], x ), up, y ), back, z );
	return quillsOf( { quill: 'rectrix', on: 'tail1', many, root: [ at( w, over * h - 0.1 * h, - 0.4 * h ), at( 0.55 * w, over * h, - 0.15 * h ), at( 0.12 * w, over * h + 0.04 * h, 0 ) ], turn: [ [ 0, turn[ 0 ] ], [ 1, turn[ 1 ] ] ], long: [ [ 0, long[ 0 ] ], [ 1, long[ 1 ] ] ], droop: [ [ 0, slope ], [ 1, slope + 1 ] ] } );

}
