// An animal of the library on its own skin, not one of whose triangles is drawn anew: its eyes opened along the edge of their lids, its mouth along its lips and shut, the one mouth
// that all of them have put in behind ( jaws.mjs ), and every point told which bones it follows. All that a card can ask for is made of these: one is the host, its form is pulled towards
// another's, another's head is set on its neck ( body.mjs ).
//
// Its table ( bases/ ) names its places: the joints, the lids' edge, the nose, the ear, the lips. A mouth that was sculpted open has its two lips under `ridges` and a place in it under `inside`;
// one that was sculpted shut the line where they meet, `lips`, or that of both ridges. Horns that it was sculpted with are sawn off where `sawn` says so. What is `bare` on it of hoof and horn is told in its own numbers. A head alone ( `only` ) is a beast of one bone and what hangs on it.
import { basename, extname, join } from 'node:path';
import { skeletonOf } from '../../../packages/render/creature/Bones.ts';
import { roundEach } from '../../../packages/render/creature/Skin.ts';
import { add, dot, size, sub, times, unit } from '../../../packages/render/creature/Vec.ts';
import { known, readBase } from './base.mjs';
import { eyeOf, rimOf } from './eye.mjs';
import { jawsOf, mouthed, passed } from './jaws.mjs';
import { NECK, TAIL, fourLegged, pinsOn } from './joints.mjs';
import { kept } from './kept.mjs';
import { TUCKED, shut } from './shut.mjs';
import { endsOf, eyeOpened, lipsOf, lipsSlit, only, placeOn, stopped } from './slit.mjs';
import { cutWhere, mixOf } from './split.mjs';
import { alongNeck, evenAlong, weightsOn } from './weights.mjs';

const CODE = [ 'beast.mjs', 'slit.mjs', 'refine.mjs', 'jaws.mjs', 'base.mjs', 'scan.mjs', 'joints.mjs', 'weights.mjs', 'springs.mjs', 'cuts.mjs', 'yardstick.mjs', 'eye.mjs', 'shut.mjs', 'mouth.mjs', 'alike.mjs', 'lids.ts', 'split.mjs' ];
const at = ( P, i ) => [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ];

/** A head's length from the nape to the nose, and so many of them is a beast high at its shoulder. */
export const headLong = ( { nape, nose } ) => size( sub( nose, nape.at( - 1 ) ) );
const TALL = 3;

/** Of a head alone: the bones that hang on it. */
const headed = ( j ) => [ { name: 'head', from: j.nape.at( - 1 ), to: j.nose }, { name: 'jaw', parent: 'head', from: j.jaw, to: j.chin }, { name: 'ear', parent: 'head', from: j.ear, to: j.earTip }, { name: 'eye', parent: 'head', from: j.eye, to: j.look } ];

/** Where its lips meet, from the middle to the corner. */
const seamOf = ( { lips, ridges } ) => { if ( lips ) return lips; const [ a, b ] = [ placeOn( ridges.upperLip ), placeOn( ridges.lowerLip ) ]; return Array.from( { length: 9 }, ( _, k ) => times( add( a( k / 8 ), b( k / 8 ) ), 0.5 ) ).map( ( v, k ) => k ? v : [ 0, v[ 1 ], v[ 2 ] ] ); };

/**
 * What of a head goes with its jaw. The bones alone do not tell it, for in a shut mouth the lower lip lies as near to the skull as to the jaw, and the upper one often hangs over it: before the mouth's corner it is told by which
 * lip a point hangs together with, behind it all goes with the jaw that is under the line from there to the hinge. Near the line and by the hinge nothing is told, there the skin stretches.
 */
function jawed( { P, I, n }, pins, lips, { jaw, chin } ) {

	const [ , y, z ] = sub( chin, jaw ), long = Math.hypot( y, z ), on = ( v ) => { const a = v[ 1 ] - jaw[ 1 ], b = v[ 2 ] - jaw[ 2 ]; return [ ( a * y + b * z ) / long ** 2, ( a * z - b * y ) / long ** 2 ]; };
	const line = [ [ 0, 0 ], ...lips.lower.map( ( i ) => on( at( P, i ) ) ).sort( ( a, b ) => a[ 0 ] - b[ 0 ] ) ], corner = on( at( P, lips.lower.at( - 1 ) ) )[ 0 ], lip = ( a ) => { let k = 1; while ( k < line.length - 1 && line[ k ][ 0 ] < a ) k ++; const [ p, q ] = [ line[ k - 1 ], line[ k ] ], f = Math.max( 0, Math.min( 1, ( a - p[ 0 ] ) / ( q[ 0 ] - p[ 0 ] || 1 ) ) ); return p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * f; };
	const edge = new Map( [ ...lips.upper.map( ( i ) => [ i, 'head' ] ), ...lips.lower.map( ( i ) => [ i, 'jaw' ] ) ] ), soft = pins.find( ( q ) => q.bone === 'jaw' )?.soft ?? 0.01 * long;
	edge.delete( lips.upper.at( - 1 ) );
	const below = passed( { P, I }, [ ...edge ].map( ( [ i, bone ] ) => [ i, Number( bone === 'jaw' ) ] ) ), under = ( i, a, h ) => a > corner ? below[ i ] > 0.5 : h < lip( a );
	return pins.filter( ( { corners: [ i ], bone } ) => {

		if ( bone !== 'jaw' && bone !== 'head' ) return true;
		const [ a, h ] = on( at( P, i ) );
		return ! edge.has( i ) && ( a < 0.3 || ! under( i, a, h ) ) && bone === 'head';

	} ).concat( Array.from( { length: n }, ( _, i ) => i ).flatMap( ( i ) => {

		const v = at( P, i ), [ a, h ] = on( v ), told = edge.get( i ) ?? ( a > 0.3 && a < 1.6 && h > - 1.2 && ( a > corner ? below[ i ] > 0.6 : h < lip( a ) - 0.16 ) ? 'jaw' : null );
		return told && Math.abs( v[ 0 ] ) < long ? [ { corners: [ i, i, i ], of: [ 1, 0, 0 ], area: 1, bone: told, soft, middle: v[ 0 ] === 0 } ] : [];

	} ) );

}

/** A jaw's hinge, set so that the lower lip comes to lie behind the upper one when it is shut, not before it: what is marked on a gaping head is no more than a guess of where the bone turns. Lips that touch already tell nothing of it. */
function hinged( hinge, upper, lower, long ) {

	let h = hinge;
	if ( size( sub( unit( sub( upper, h ) ), unit( sub( lower, h ) ) ) ) < 0.05 ) return h;
	for ( let turn = 0; turn < 12; turn ++ ) { const u = sub( upper, h ), l = sub( lower, h ), over = size( l ) - size( u ) + 0.03 * long; if ( over < 1e-3 ) break; const way = sub( unit( l ), unit( u ) ), rate = dot( way, unit( l ) ) - dot( way, unit( u ) ); h = add( h, way, over / rate ); }
	return [ 0, h[ 1 ], h[ 2 ] ];

}

/**
 * A skin without what stands out of it beyond a plane through `at`, square to `way`: a horn, the neck that a head was sculpted on, as far as it hangs together with the place nearest to its `tip`. The hole is closed.
 * `stumps`: where that is, the middle of the cut and a place as far out from it as the cut is wide: a horn that a card gives stands there.
 */
function sawnOff( { P, I }, { at: o, way, tip }, stumps ) {

	const n = P.length / 3, { start, round } = roundEach( I, n ), w = unit( way ), value = Float64Array.from( { length: n }, ( _, i ) => Math.abs( dot( sub( at( P, i ), o ), w ) ) + 1e-6 ), beyond = ( i ) => dot( sub( at( P, i ), o ), w ) > 0;
	let first = 0;
	for ( let i = 1; i < n; i ++ ) if ( size( sub( at( P, i ), tip ) ) < size( sub( at( P, first ), tip ) ) ) first = i;
	const open = [ first ]; value[ first ] *= - 1;
	while ( open.length ) { const i = open.pop(); for ( let k = start[ i ]; k < start[ i + 1 ]; k ++ ) { const j = round[ k ]; if ( value[ j ] > 0 && beyond( j ) ) { value[ j ] *= - 1; open.push( j ); } } }
	// ( each line of the cut is closed about its middle: one all round, or half of one from the skin's middle to that again )
	const { points, I: J } = cutWhere( I, value ), Q = mixOf( points, P, 3 ), cuts = endsOf( { P: Q, I: J } ).filter( ( { line } ) => line.filter( ( i ) => points[ i ][ 0 ] !== points[ i ][ 1 ] ).length > 0.3 * line.length ).map( ( { ring, line } ) => { const m = times( line.reduce( ( s, i ) => add( s, at( Q, i ) ), [ 0, 0, 0 ] ), 1 / line.length ), middle = ring ? m : [ 0, m[ 1 ], m[ 2 ] ]; return { ring, line, middle, wide: line.reduce( ( s, i ) => s + size( sub( at( Q, i ), middle ) ), 0 ) / line.length }; } );
	// ( points that lay near the plane were set on it, so the edge has teeth: it is evened along itself )
	for ( const { ring, line } of cuts ) for ( let turn = 0; turn < 8; turn ++ ) { const was = line.map( ( i ) => at( Q, i ) ), l = was.length; for ( let k = ring ? 0 : 1; k < ( ring ? l : l - 1 ); k ++ ) Q.set( add( times( was[ k ], 0.5 ), add( was[ ( k + l - 1 ) % l ], was[ ( k + 1 ) % l ] ), 0.25 ), line[ k ] * 3 ); }
	// ( what was cut before beyond this plane went with it )
	for ( const { ring, middle, wide } of cuts ) if ( ring ) { const gone = stumps.findIndex( ( [ q ] ) => size( sub( q, middle ) ) < 2 * wide ); stumps.splice( gone < 0 ? stumps.length : gone, gone < 0 ? 0 : 1, [ middle, add( middle, w, wide ) ] ); }
	return { P: Float64Array.from( [ ...Q, ...cuts.flatMap( ( c ) => c.middle ) ] ), I: Uint32Array.from( [ ...J, ...cuts.flatMap( ( { ring, line }, q ) => line.slice( ring ? 0 : 1 ).flatMap( ( i, k ) => [ i, line[ ring ? ( k + line.length - 1 ) % line.length : k ], points.length + q ] ) ) ] ) };

}

/** An animal by its table: its left half `P`, `I`, what is `inside` its mouth, its `bones`, their `names` and the shares `each` has of every point, its `joints`, its `eye` ( lids.ts ), its lips' points, the `linings` and `teeth` of its mouth; `rest`: where each point lay as it was sculpted. */
export function beastOf( folder, table ) {

	const file = join( folder, table.file );
	return kept( join( folder, 'kept', `${ basename( file, extname( file ) ) }.beast` ), CODE, table, () => {

		const { ridges, inside, ...plain } = table, eye = eyeOf( table.places?.eye ?? rimOf( table.eye ) ), long = headLong( table.joints ), corner = ( table.lips ?? ridges.upperLip ).at( - 1 ), raw = readBase( file, plain ), stumps = [];
		let skin = stopped( eyeOpened( ( table.sawn ?? [] ).reduce( ( s, h ) => sawnOff( s, h, stumps ), raw ), eye ), eye );
		if ( inside ) { const k = known( skin, { ...table, ridges } ), edge = new Set( [ ...k.ridges.upperLip, ...k.ridges.lowerLip ] ), gone = ( i ) => k.inside[ i ]; skin = only( skin, ( a, b, c ) => ! gone( a ) && ! gone( b ) && ! gone( c ) && ! ( edge.has( a ) && edge.has( b ) && edge.has( c ) ) ); skin.above = Array.from( k.ridges.upperLip, ( i ) => skin.id[ i ] ).filter( ( i ) => i >= 0 ); }
		else skin = lipsSlit( skin, seamOf( table ), table.reach ?? 0.06 * long );
		const lips = lipsOf( skin, corner, skin.above );
		// ( the cut goes from point to point of the skin, in teeth: each lip's edge is evened along itself )
		for ( const ids of [ lips.upper, lips.lower ] ) for ( let turn = 0; turn < 6; turn ++ ) { const was = ids.map( ( i ) => at( skin.P, i ) ); for ( let k = 0; k < ids.length - 1; k ++ ) { const a = was[ k - 1 ] ?? [ - was[ 1 ][ 0 ], was[ 1 ][ 1 ], was[ 1 ][ 2 ] ]; skin.P.set( add( times( was[ k ], 0.5 ), add( a, was[ k + 1 ] ), 0.25 ), ids[ k ] * 3 ); } }
		skin = known( skin );
		const rest = skin.P.slice();

		const { jaw, chin } = table.joints;
		let joints = { ...table.joints, jaw: inside ? hinged( jaw, at( skin.P, lips.upper[ 0 ] ), at( skin.P, lips.lower[ 0 ] ), size( sub( chin, jaw ) ) ) : jaw, eye: eye.at, look: add( eye.at, eye.out, eye.ball ) }, bones = joints.shoulder ? fourLegged( joints, TAIL ) : headed( joints );
		const { names } = skeletonOf( bones ), of = ( b ) => names.indexOf( b ), { pins, chains } = pinsOn( skin, bones, joints.shoulder ? null : TALL * long ), each = weightsOn( skin, jawed( skin, pins, lips, joints ), names );
		for ( const c of chains ) evenAlong( skin.P, each, c.bones.map( of ), c.path );
		if ( table.neck ) alongNeck( skin.P, each, [ 'chest', ...NECK, 'head' ].map( of ), table.neck );
		let { P } = skin, gape = 0;
		if ( inside ) { const s = shut( { ...skin, ridges: { upper: lips.upper, lower: lips.lower } }, bones.find( ( b ) => b.name === 'jaw' ), each[ of( 'jaw' ) ], TUCKED ); P = s.places; gape = s.by; joints = { ...joints, chin: s.jaw.to }; bones = bones.map( ( b ) => b.name === 'jaw' ? s.jaw : b ); }
		const m = mouthed( jawsOf( folder ), { P, I: skin.I, N: known( { P, I: skin.I } ).N, lower: each[ of( 'jaw' ) ] }, lips, { joints, eye } ), n = skin.n, all = m.P.length / 3;
		// ( what is in the mouth goes with the jaw or with the head )
		const shares = names.map( ( b, k ) => { const out = new Float64Array( all ); out.set( each[ k ] ); if ( b === 'jaw' || b === 'head' ) for ( let i = n; i < all; i ++ ) out[ i ] = b === 'jaw' ? m.lower[ i ] : 1 - m.lower[ i ]; return out; } );
		return { P: m.P, rest: Float64Array.from( [ ...rest, ...m.P.subarray( rest.length ) ] ), I: m.I, n: all, inside: m.inside, own: n, each: shares, names, bones, joints, eye, lips: { upper: Uint32Array.from( lips.upper ), lower: Uint32Array.from( lips.lower ) }, linings: m.linings, teeth: m.teeth, stumps, gape, credit: table.credit };

	} );

}
