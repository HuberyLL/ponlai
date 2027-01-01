// Makes the drives a body lets its spells go with (packages/adept/drives.data.ts) from a person's captured strokes.
//
// Who throws something out of his hand does it from the ground up: his hips turn away and back again, his chest after them, and the arm comes last. That is what a pose written by
// hand has nothing of. So the drive alone is taken from somebody who was captured striking: how his hips and his trunk turn, where his hips go over his feet and how low, and how
// the arm that has no part in it goes along. How he holds himself is taken out: of nodding and leaning only what goes on about its mean is kept. The hand that casts is not in it.
//
// Usage:
//   node tools/adept/make-drives.mjs
//
// Options: none.
//
// Input: the takes of the Open Motion Project (ACCAD, CC BY 3.0) and of Haley Tuffles (CREDITS.md) in artifacts/motion-takes, brought there as tools/motion/README.md says.
// Output: packages/adept/drives.data.ts, and a line for each stroke on stdout: how far the hips and the chest turn (degrees) and how low the hips go (legs).
//
// GPU lock and browser: neither. Cost: seconds, CPU only.
//
// Exit codes: 0 written; 2 a take is missing.
import '../kit/help.mjs';
import { existsSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { readTake } from '../motion/take.mjs';
import { COUNT, J, STANDARD, chain } from '../../packages/motion/Skeleton.ts';
import { QUAT } from '../../packages/motion/index.ts';
import { AT, EACH, LIMB, T, newStance, stanceOf } from '../../packages/adept/Stance.ts';

const ROOT = resolve( import.meta.dirname, '../..' ), OUT = resolve( ROOT, 'packages/adept/drives.data.ts' ), RATE = 30, HZ = 7;
/** each as for the right hand. (`within`: from when to when of the take its blow is, where it has more than one, s; `hand`: the one he strikes with; a cross of the left is what the body does as the right hand is drawn across to its own side; `before`, `after`: how much of
 * it is kept about the moment the hand is out, s) */
const DRIVES = {
	thrust: { take: 'accad.fighter/Male2_E4_CrossRight', hand: 'right', before: 0.75, after: 1 },
	shove: { take: 'accad.fighter/Male2_E14_BodyCrossRight', hand: 'right', before: 0.85, after: 1 },
	sweep: { take: 'accad.fighter/Male2_E3_CrossLeft', hand: 'left', before: 0.75, after: 1 },
	heave: { take: 'haley/ThrowObjectUpwards', hand: 'right', before: 0.9, after: 0.8, within: [ 0.7, 1.5 ] },
};
const { toVector, turn, mul } = QUAT, std = { offsets: STANDARD, leg: 1 }, DEG = Math.PI / 180;

function driveOf( name, { take: file, hand, before, after, within = [ 0, Infinity ] } ) {

	const path = resolve( ROOT, 'artifacts/motion-takes', `${ file }.bvh` );
	if ( ! existsSync( path ) ) { console.error( `make-drives: no ${ path }` ); process.exit( 2 ); }
	const take = readTake( path, { source: file.split( '/' )[ 0 ], cutoff: HZ } ), rows = Array.from( { length: take.count }, ( _, f ) => {

		const turns = new Float64Array( COUNT * 4 ), places = new Float64Array( COUNT * 3 );
		places.set( take.hips.subarray( f * 3, f * 3 + 3 ) );
		chain( take.local.slice( f * COUNT * 4, ( f + 1 ) * COUNT * 4 ), STANDARD, turns, places );
		return { turns, places };

	} );
	// when the hand is out: farthest from the chest, soon after it was fastest; and which way that is
	const h = J[ `${ hand }Hand` ] * 3, c = J.chest * 3, out = rows.map( ( { places: p } ) => [ 0, 1, 2 ].map( ( k ) => p[ h + k ] - p[ c + k ] ) ), pace = out.map( ( v, i ) => i ? Math.hypot( ...v.map( ( x, k ) => x - out[ i - 1 ][ k ] ) ) : 0 ), its = pace.map( ( x, i ) => i >= within[ 0 ] * RATE && i <= within[ 1 ] * RATE ? x : 0 ), fast = its.indexOf( Math.max( ...its ) );
	let blow = fast;
	for ( let i = fast; i < Math.min( fast + 8, rows.length ); i ++ ) if ( Math.hypot( ...out[ i ] ) > Math.hypot( ...out[ blow ] ) ) blow = i;
	const way = Math.atan2( out[ blow ][ 0 ], out[ blow ][ 2 ] ), q = [ 0, Math.sin( - way / 2 ), 0, Math.cos( - way / 2 ) ];
	const first = blow - Math.round( before * RATE ), last = blow + Math.round( after * RATE ), told = [];
	for ( let f = first; f <= last; f ++ ) {

		// (what a take is too short for goes on as it begins and ends)
		const { turns: t0, places: p0 } = rows[ Math.min( Math.max( f, 0 ), rows.length - 1 ) ], turns = new Float64Array( COUNT * 4 ), places = new Float64Array( COUNT * 3 ), v = new Float64Array( 3 );
		const feet = [ J.leftFoot, J.rightFoot ].map( ( j ) => [ p0[ j * 3 ], p0[ j * 3 + 2 ] ] ), mid = [ ( feet[ 0 ][ 0 ] + feet[ 1 ][ 0 ] ) / 2, ( feet[ 0 ][ 1 ] + feet[ 1 ][ 1 ] ) / 2 ];
		for ( let j = 0; j < COUNT; j ++ ) {

			mul( turns, j * 4, q, 0, t0, j * 4 );
			turn( v, 0, q, 0, [ p0[ j * 3 ] - mid[ 0 ], p0[ j * 3 + 1 ], p0[ j * 3 + 2 ] - mid[ 1 ] ], 0 );
			places.set( v, j * 3 );

		}
		const s = newStance();
		stanceOf( { turns, places, bends: new Float64Array( 40 ) }, std, s );
		const row = [];
		for ( const part of [ T.hips, T.spine, T.chest ] ) { toVector( v, 0, s.turns, part * 4 ); row.push( ...v ); }
		row.push( s.numbers[ AT ], places[ J.hips * 3 + 1 ], s.numbers[ AT + 2 ] );
		// (the arm that does not strike)
		const free = LIMB + ( hand === 'right' ? 0 : 1 ) * EACH;
		for ( let k = 0; k < 4; k ++ ) row.push( s.numbers[ free + k ] );
		told.push( row );

	}
	const mean = told[ 0 ].map( ( _, k ) => told.reduce( ( a, r ) => a + r[ k ], 0 ) / told.length ), tall = Math.max( ...rows.map( ( { places } ) => places[ J.hips * 3 + 1 ] ) );
	// (turning is told from the way he strikes; all else from its mean: his crouch and his stoop are a boxer's)
	const TURNS = [ 1, 4, 7 ], kept = told.map( ( r ) => r.map( ( x, k ) => k === 10 ? x - tall : TURNS.includes( k ) ? x : x - mean[ k ] ) );
	// (as for the right hand: of the strokes of the left that is what they are already, for they stand for the right hand's way back)
	const yaw = kept.map( ( r ) => r[ 1 ] ), chest = kept.map( ( r ) => r[ 1 ] + r[ 4 ] + r[ 7 ] ), span = ( A ) => ( ( Math.max( ...A ) - Math.min( ...A ) ) / DEG ).toFixed( 0 );
	console.log( `${ name }: hips ${ ( yaw[ 0 ] / DEG ).toFixed( 0 ) } to ${ ( yaw[ Math.round( before * RATE ) ] / DEG ).toFixed( 0 ) } at the blow, ${ span( yaw ) } in all; chest ${ ( chest[ 0 ] / DEG ).toFixed( 0 ) } to ${ ( chest[ Math.round( before * RATE ) ] / DEG ).toFixed( 0 ) }, ${ span( chest ) }; hips ${ Math.min( ...kept.map( ( r ) => r[ 10 ] ) ).toFixed( 3 ) } low, ${ Math.min( ...kept.map( ( r ) => r[ 11 ] ) ).toFixed( 2 ) } to ${ Math.max( ...kept.map( ( r ) => r[ 11 ] ) ).toFixed( 2 ) } ahead` );
	return { blow: Math.round( before * RATE ), keys: kept.map( ( r ) => r.map( ( x ) => Math.round( x * 1e3 ) ) ) };

}

const all = Object.entries( DRIVES ).map( ( [ name, drive ] ) => [ name, driveOf( name, drive ) ] );
writeFileSync( OUT, `// How a body drives what it lets go: a captured person's hips and trunk as he strikes, without how he holds himself (Drive.ts says how they are read).
//
// Made by tools/adept/make-drives.mjs; change nothing here by hand. From the Open Motion Project of ACCAD, The Ohio State University, CC BY 3.0, and (heave) from
// Haley Tuffles (CREDITS.md).
import type { DriveKeys } from './Drive.ts';

export const DRIVES = {
${ all.map( ( [ name, { blow, keys } ] ) => `\t${ name }: { blow: ${ blow }, keys: [\n${ keys.map( ( r ) => `\t\t[ ${ r.join( ', ' ) } ],` ).join( '\n' ) }\n\t] },` ).join( '\n' ) }
} as const satisfies Readonly<Record<string, DriveKeys>>;
` );
