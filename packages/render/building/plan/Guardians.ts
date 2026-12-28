// The beasts that guard: their heads, from a lion's short muzzle to a dragon's long one by one number; a beast that lies
// with its breast raised or rears, in scales or in curls; and the chains that hold it.
//
// Everything is said in the beast's own size, looks toward + z and stands on y = 0. A chain is iron and comes by itself.
import { type Rng, mulberry32 } from '../../util/noise.ts';
import { type Vec, cross, unit } from '../../vegetation/grown/Axis.ts';
import type { Form, Placed } from '../../making/Form.ts';
import type { Station, Worked } from '../../making/Lofted.ts';
import { curlOf, lockOf } from './Clouds.ts';
import { sized } from './Rounded.ts';

type At = readonly [ x: number, y: number, z: number, radius: number ];
const limb = ( line: readonly At[], soft = 0.01, flat = 1 ): Placed => ( { form: { kind: 'limb', line, flat }, soft } ), ball = ( at: Vec, size: Vec, soft = 0.01, more: Partial<Placed> = {} ): Placed => ( { form: { kind: 'ball', size }, at, soft, ...more } ), of = ( form: Form, soft = 0.01, more: Partial<Placed> = {} ): Placed => ( { form, soft, ...more } );
const both = ( make: ( e: 1 | - 1 ) => readonly Placed[] ): Placed[] => ( [ 1, - 1 ] as const ).flatMap( make );
/** A body that lies along + z with its back up: its front is its back. */
const UPWARD: Vec = [ - 1, 0, 0 ];

export interface BeastHead {
	/** how long its muzzle is before the eyes: 0.28 a lion's, 0.62 a dragon's */
	snout?: number;
	/** how far its jaws stand open, radians */
	open?: number;
	horns?: 'none' | 'stag' | 'ram' | 'one';
	/** what stands round its neck: locks like flames, curls like snails, nothing */
	mane?: 'locks' | 'curls' | 'none';
	whiskers?: boolean;
	seed?: number;
}

/** A head about 0.65 broad, the middle of its skull at 0. */
export function beastHead( { snout = 0.28, open = 0.42, horns = 'none', mane = 'curls', whiskers = false, seed = 1 }: BeastHead = {} ): Placed[] {

	const rng = mulberry32( seed * 2713 + 17 ), odd = ( by: number ) => by * ( 2 * rng() - 1 ), tip = 0.2 + snout, slim = 1 - 0.25 * ( snout - 0.28 ), out: Placed[] = [], ca = Math.cos( open ), sa = Math.sin( open );
	// ---- skull, muzzle, the lower jaw on its hinge
	const jaw = ( y: number, z: number, x = 0 ): Vec => [ x, - 0.13 + y * ca - ( z + 0.08 ) * sa, - 0.08 + ( z + 0.08 ) * ca + y * sa ], reach = tip - 0.05;
	out.push(
		ball( [ 0, 0.07, - 0.1 ], [ 0.64, 0.58, 0.66 ], 0.05 ),
		of( { kind: 'lofted', side: UPWARD, square: 2.5, ends: [ 'round', 'round' ], line: [ [ 0, 0.03, - 0.08, 0.28, 0.2, 0.13 ], [ 0, 0.03, 0.14, 0.225 * slim, 0.15, 0.115 ], [ 0, 0.015, 0.14 + 0.5 * snout, 0.185 * slim, 0.105, 0.1 ], [ 0, 0.015, tip - 0.06, 0.2 * slim, 0.12, 0.1 ], [ 0, 0.01, tip + 0.01, 0.16 * slim, 0.09, 0.085 ] ] }, 0.05 ),
		of( { kind: 'lofted', side: UPWARD, square: 2.5, ends: [ 'round', 'round' ], line: [ [ ...jaw( - 0.02, - 0.1 ), 0.24, 0.06, 0.12 ], [ ...jaw( - 0.03, 0.12 ), 0.2 * slim, 0.045, 0.125 ], [ ...jaw( - 0.03, 0.12 + 0.5 * ( reach - 0.12 ) ), 0.165 * slim, 0.04, 0.095 ], [ ...jaw( - 0.015, reach ), 0.135 * slim, 0.05, 0.1 ] ] }, 0.03 ),
		// (dark between them)
		of( { kind: 'lofted', side: UPWARD, square: 2.4, ends: [ 'round', 'round' ], line: [ [ 0, - 0.085, - 0.02, 0.17, 0.03 ], [ ...jaw( 0.05 + 0.03, 0.14 ), 0.15 * slim, 0.055 ], [ ...jaw( 0.09, reach - 0.06 ), 0.1 * slim, 0.08 ] ] }, 0.02, { less: true } ),
		// the tongue, its tip rolled up
		of( { kind: 'lofted', side: UPWARD, ends: [ 'round', 'round' ], line: [ [ ...jaw( 0.0, 0.02 ), 0.1, 0.035 ], [ ...jaw( 0.035, 0.2 ), 0.1, 0.035 ], [ ...jaw( 0.04, reach - 0.02 ), 0.085 * slim, 0.028 ], [ ...jaw( 0.075, reach + 0.05 ), 0.055 * slim, 0.022 ] ], worked: { folds: [ { line: [ [ 0, 0.1 ], [ 0, 0.95 ] ], wide: 0.014, high: - 0.02, as: 'groove' } ] } }, 0.01 ),
	);
	// ---- the nose, teeth, lips
	// (broad and low, its wings spread, a line from it to the lip)
	out.push( ball( [ 0, 0.085, tip + 0.03 ], [ 0.24 * slim, 0.1, 0.12 ], 0.03 ), limb( [ [ 0, 0.05, tip + 0.1, 0.012 ], [ 0, - 0.05, tip + 0.075, 0.014 ] ], 0.01 ) );
	out[ out.length - 1 ] = { ...out[ out.length - 1 ], less: true };
	const teeth = Math.round( 3 + 7 * snout );
	out.push( ...both( ( e ) => [
		ball( [ e * 0.12 * slim, 0.075, tip + 0.005 ], [ 0.13, 0.11, 0.15 ], 0.022, { turn: [ 0, 0.5 * e, 0 ] } ), ball( [ e * 0.118 * slim, 0.052, tip + 0.075 ], [ 0.085, 0.042, 0.09 ], 0.01, { less: true, turn: [ 0.3, 0.5 * e, - 0.35 * e ] } ),
		// the lip rises beside the nose, runs back along the jaw and rolls up behind the corner of the mouth
		limb( [ [ e * 0.03, - 0.055, tip + 0.045, 0.024 ], [ e * 0.13 * slim, - 0.05, tip - 0.01, 0.034 ], [ e * 0.185 * slim, - 0.075, 0.14 + 0.45 * snout, 0.032 ], [ e * 0.23, - 0.07, 0.1, 0.036 ], [ e * 0.265, - 0.15, - 0.01, 0.036 ] ], 0.02 ),
		limb( [ [ ...jaw( 0.0, reach - 0.01, e * 0.11 * slim ), 0.026 ], [ ...jaw( 0.0, 0.15 + 0.4 * snout, e * 0.165 * slim ), 0.028 ], [ ...jaw( 0.01, 0.02, e * 0.225 ), 0.034 ] ], 0.02 ),
		limb( [ [ e * 0.12 * slim, - 0.07, tip - 0.035, 0.03 ], [ e * 0.125 * slim, - 0.2, tip - 0.02, 0.006 ] ], 0.006 ), limb( [ [ ...jaw( 0.01, reach - 0.045, e * 0.095 * slim ), 0.028 ], [ ...jaw( 0.13, reach - 0.03, e * 0.1 * slim ), 0.006 ] ], 0.006 ),
		...Array.from( { length: teeth }, ( _, k ): Placed[] => { const t = ( k + 0.6 ) / teeth, z = tip - 0.1 - t * ( tip - 0.19 ), x = 0.13 * slim + 0.05 * t; return [ limb( [ [ e * x, - 0.08, z, 0.02 ], [ e * x, - 0.135 - odd( 0.012 ), z + 0.005, 0.006 ] ], 0.004 ), limb( [ [ ...jaw( 0.01, z - 0.02, e * ( x - 0.02 ) ), 0.018 ], [ ...jaw( 0.065 + odd( 0.01 ), z - 0.02, e * ( x - 0.02 ) ), 0.006 ] ], 0.004 ) ]; } ).flat(),
		// folds across the muzzle, where it snarls
		...Array.from( { length: 1 + Math.round( 4 * snout ) }, ( _, k ): Placed => { const z = tip - 0.1 - 0.085 * k; return limb( [ [ e * 0.03, 0.135 + 0.008 * k, z, 0.016 ], [ e * 0.12 * slim, 0.105 + 0.006 * k, z + 0.012, 0.02 ], [ e * 0.19 * slim, 0.03, z + 0.035, 0.012 ] ], 0.02 ); } ),
	] ) );
	// ---- the eye under its brow, the cheek, the ear, what grows from the head
	out.push( ...both( ( e ) => [
		ball( [ e * 0.205, 0.165, 0.13 ], [ 0.19, 0.16, 0.16 ], 0.03, { less: true } ), ball( [ e * 0.192, 0.155, 0.11 ], [ 0.165, 0.15, 0.165 ], 0.006 ), ball( [ e * 0.232, 0.15, 0.192 ], [ 0.042, 0.042, 0.03 ], 0.01, { less: true } ),
		limb( [ [ e * 0.085, 0.135, 0.222, 0.02 ], [ e * 0.17, 0.205, 0.222, 0.032 ], [ e * 0.265, 0.2, 0.14, 0.03 ], [ e * 0.32, 0.12, 0.03, 0.016 ] ], 0.014 ), limb( [ [ e * 0.095, 0.12, 0.215, 0.014 ], [ e * 0.17, 0.075, 0.215, 0.02 ], [ e * 0.265, 0.09, 0.13, 0.018 ] ], 0.014 ),
		limb( [ [ e * 0.04, 0.2, 0.235, 0.04 ], [ e * 0.15, 0.285, 0.21, 0.052 ], [ e * 0.27, 0.285, 0.11, 0.048 ], [ e * 0.34, 0.2, - 0.02, 0.028 ] ], 0.03 ),
		...[ 0, 1, 2 ].map( ( k ) => lockOf( [ e * ( 0.11 + 0.1 * k ), 0.3, 0.2 - 0.065 * k ], [ e * ( 0.25 + 0.25 * k ), 0.8 - 0.15 * k, - 0.35 ], [ e, - 0.1, - 1 ], 0.2 + 0.02 * k, 0.05, { lines: 1, curl: 0.5 } ) ),
		ball( [ e * 0.24, - 0.03, 0.0 ], [ 0.2, 0.24, 0.24 ], 0.05 ),
		...[ 0, 1, 2 ].map( ( k ) => lockOf( [ e * 0.27, - 0.02 - 0.1 * k, - 0.06 - 0.02 * k ], [ e * 0.75, - 0.05 - 0.22 * k, - 0.75 ], [ 0.2 * e, 1, - 0.2 ], 0.3 - 0.02 * k, 0.06, { lines: 1, curl: 0.27 } ) ),
		of( { kind: 'lofted', side: unit( [ - 0.5 * e, 0.2, 0.75 ] ), ends: [ 'round', 'round' ], line: [ [ e * 0.29, 0.24, - 0.12, 0.05, 0.035 ], [ e * 0.37, 0.31, - 0.2, 0.085, 0.035 ], [ e * 0.45, 0.35, - 0.3, 0.05, 0.022 ], [ e * 0.5, 0.36, - 0.38, 0.008, 0.01 ] ], worked: { folds: [ { line: [ [ e > 0 ? 0 : 0.5, 0.15 ], [ e > 0 ? 0 : 0.5, 0.85 ] ], wide: [ 0.035, 0.012 ], high: - 0.03, as: 'groove' }, { line: [ [ e > 0 ? 0.5 : 0, 0.15 ], [ e > 0 ? 0.5 : 0, 0.85 ] ], wide: [ 0.035, 0.012 ], high: - 0.03, as: 'groove' } ] } }, 0.015 ),
	] ) );
	// a beard under the chin
	for ( let k = - 2; k <= 2; k ++ ) out.push( lockOf( jaw( - 0.09, reach - 0.06 - 0.05 * Math.abs( k ), 0.055 * k ), [ 0.12 * k, - 1, - 0.15 ], [ 0.25 * k, 0.1, - 1 ], 0.24 - 0.03 * Math.abs( k ), 0.045, { lines: 1, curl: 0.4 } ) );
	if ( whiskers ) out.push( ...both( ( e ) => [ limb( [ [ e * 0.15 * slim, 0.06, tip - 0.01, 0.028 ], [ e * 0.33, 0.13, tip + 0.08, 0.025 ], [ e * 0.46, 0.02, tip - 0.1, 0.022 ], [ e * 0.5, - 0.16, tip - 0.3, 0.018 ], [ e * 0.62, - 0.18, tip - 0.5, 0.009 ] ], 0.01 ) ] ) );
	if ( horns === 'stag' ) out.push( ...both( ( e ) => [
		of( { kind: 'lofted', side: [ 1, 0, 0 ], ends: [ 'round', 'round' ], line: [ [ e * 0.12, 0.28, - 0.08, 0.055, 0.05 ], [ e * 0.17, 0.44, - 0.26, 0.048, 0.044 ], [ e * 0.25, 0.52, - 0.5, 0.042, 0.038 ], [ e * 0.33, 0.64, - 0.72, 0.034, 0.03 ], [ e * 0.34, 0.82, - 0.84, 0.01, 0.01 ] ], worked: { strands: [ { count: 5, deep: 0.01, waves: 0.03 } ] } }, 0.012 ),
		limb( [ [ e * 0.2, 0.47, - 0.36, 0.036 ], [ e * 0.26, 0.62, - 0.36, 0.03 ], [ e * 0.27, 0.74, - 0.3, 0.008 ] ], 0.014 ), limb( [ [ e * 0.28, 0.56, - 0.6, 0.032 ], [ e * 0.4, 0.62, - 0.68, 0.024 ], [ e * 0.48, 0.74, - 0.68, 0.007 ] ], 0.014 ),
	] ) );
	else if ( horns === 'ram' ) out.push( ...both( ( e ) => [ of( { kind: 'lofted', side: [ 1, 0, 0 ], ends: [ 'round', 'round' ], line: [ [ e * 0.15, 0.27, - 0.1, 0.075, 0.075 ], [ e * 0.24, 0.42, - 0.26, 0.078, 0.078 ], [ e * 0.36, 0.36, - 0.44, 0.068, 0.068 ], [ e * 0.43, 0.14, - 0.42, 0.054, 0.054 ], [ e * 0.46, 0.03, - 0.24, 0.038, 0.038 ], [ e * 0.5, 0.1, - 0.1, 0.01, 0.01 ] ], worked: { scales: [ { count: 5, long: 0.5, high: 0.018, from: 0, to: 1, plates: true } ] } }, 0.012 ) ] ) );
	else if ( horns === 'one' ) out.push( of( { kind: 'lofted', side: [ 1, 0, 0 ], ends: [ 'round', 'round' ], line: [ [ 0, 0.29, 0.02, 0.07, 0.07 ], [ 0, 0.46, - 0.06, 0.055, 0.055 ], [ 0, 0.62, - 0.2, 0.038, 0.038 ], [ 0, 0.72, - 0.38, 0.01, 0.01 ] ], worked: { scales: [ { count: 5, long: 0.6, high: 0.012, from: 0, to: 1, plates: true } ] } }, 0.014 ) );
	if ( mane === 'locks' ) for ( const [ row, count ] of [ [ 0, 11 ], [ 1, 13 ], [ 2, 9 ] ] as const ) for ( let k = 0; k < count; k ++ ) {

		// (from the crown round both sides to the throat, all swept back along the neck, each row out of the one before it)
		const a = ( k / ( count - 1 ) * 2 - 1 ) * ( 2.45 - 0.2 * row ), s = Math.sin( a ), c = Math.cos( a );
		out.push( lockOf( [ ( 0.29 - 0.03 * row ) * s, 0.05 + ( 0.27 - 0.03 * row ) * c, - 0.13 - 0.12 * row ], [ ( 0.62 - 0.14 * row ) * s, ( 0.62 - 0.12 * row ) * c + 0.05, - 1 ], [ 0.6 * s, 0.35 + 0.6 * c, 0.1 ], ( 0.37 + 0.1 * rng() ) * ( 1 + 0.17 * row ), 0.1, { lines: 2, curl: 0.34 + odd( 0.1 ) } ) );

	}
	else if ( mane === 'curls' ) for ( const [ up, count, from, r ] of [ [ 1.05, 6, 0.75, 0.095 ], [ 0.6, 9, 1.05, 0.105 ], [ 0.12, 11, 1.25, 0.11 ], [ - 0.38, 11, 1.25, 0.115 ], [ - 0.88, 9, 1.1, 0.115 ] ] as const ) for ( let k = 0; k < count; k ++ ) {

		const a = from + ( 2 * Math.PI - 2 * from ) * ( k + ( up > 0.3 && up < 1 || up < - 0.5 ? 0.5 : 0.3 ) ) / count, c = Math.cos( up ), n: Vec = [ Math.sin( a ) * c, Math.sin( up ), Math.cos( a ) * c ];
		out.push( curlOf( [ 0.36 * n[ 0 ], 0.04 + 0.35 * n[ 1 ], - 0.13 + 0.38 * n[ 2 ] ], n, r, a > Math.PI ? 1 : - 1, { deep: 0.85, start: 6.28 * rng() } ) );

	}
	return out;

}

/** A paw: its heel at `at`, its toes along `way` on a ground that looks along `up`; toes, each with its claw. */
export function pawOf( at: Vec, way: Vec, up: Vec, size: number, { toes = 4, claws = 0.45, spread = 0.95 }: { toes?: number; /** how long a claw is against the paw */ claws?: number; spread?: number } = {} ): Placed[] {

	const f = unit( way ), u = unit( up ), r = unit( cross( u, f ) ), s = size, to = ( a: number, b: number, c: number ): Vec => [ 0, 1, 2 ].map( ( k ) => at[ k ] + s * ( a * r[ k ] + b * u[ k ] + c * f[ k ] ) ) as Vec, out: Placed[] = [ of( { kind: 'lofted', side: r, ends: [ 'round', 'round' ], line: [ [ ...to( 0, 0.36, - 0.12 ), 0.4 * s, 0.34 * s ], [ ...to( 0, 0.36, 0.34 ), 0.5 * s, 0.32 * s ], [ ...to( 0, 0.26, 0.7 ), 0.46 * s, 0.22 * s ] ] }, 0.12 * s ) ];
	for ( let k = 0; k < toes; k ++ ) {

		const a = ( toes > 1 ? k / ( toes - 1 ) - 0.5 : 0 ) * spread, x = 1.0 * Math.sin( a ), z = Math.cos( a );
		out.push( limb( [ [ ...to( 0.62 * x, 0.32, 0.34 + 0.3 * z ), 0.19 * s ], [ ...to( 0.86 * x, 0.34, 0.42 + 0.62 * z ), 0.185 * s ], [ ...to( 1.0 * x, 0.17, 0.48 + 0.82 * z ), 0.14 * s ] ], 0.05 * s ), limb( [ [ ...to( 1.0 * x, 0.23, 0.48 + 0.84 * z ), 0.085 * s ], [ ...to( ( 1 + 0.42 * claws ) * x, 0.2, 0.52 + ( 0.84 + 0.6 * claws ) * z ), 0.06 * s ], [ ...to( ( 1 + 0.85 * claws ) * x, 0.02, 0.52 + ( 0.84 + claws ) * z ), 0.012 * s ] ], 0.02 * s ) );

	}
	return out;

}

export interface Guardian {
	/** it lies, its breast raised; or stands on its hind legs and strikes */
	stance?: 'couching' | 'rearing';
	hide?: 'scales' | 'curls';
	head?: BeastHead;
	wings?: boolean;
	/** how far it turns its head, radians, above 0 to its left */
	looks?: number;
	seed?: number;
}
export interface Held { stone: Placed[]; /** where the collar lies: its middle, the way through it, its radius */ collar: { at: Vec; way: Vec; radius: number }; high: number }

/** A beast of stone, about one high as it lies and 1.7 as it rears. */
export function guardian( { stance = 'couching', hide = 'scales', head = {}, wings = false, looks = 0, seed = 1 }: Guardian = {} ): Held {

	const rng = mulberry32( seed * 5023 + 3 ), odd = ( by: number ) => by * ( 2 * rng() - 1 ), rears = stance === 'rearing', out: Placed[] = [], sway = odd( 0.03 );
	// the trunk from the rump to the throat, its back up: low behind, the breast thrown forward, the neck in a bow
	const trunk: Station[] = rears ? [ [ sway, 0.3, - 0.4, 0.18, 0.15, 0.17 ], [ sway, 0.42, - 0.27, 0.23, 0.18, 0.21 ], [ 0, 0.62, - 0.12, 0.215, 0.17, 0.2 ], [ 0, 0.86, 0.0, 0.245, 0.19, 0.23 ], [ 0, 1.06, 0.06, 0.24, 0.18, 0.235 ], [ - sway, 1.24, 0.06, 0.155, 0.13, 0.16 ], [ - sway, 1.38, 0.08, 0.135, 0.12, 0.14 ] ] : [ [ sway, 0.2, - 0.76, 0.13, 0.13, 0.12 ], [ sway, 0.25, - 0.6, 0.2, 0.17, 0.19 ], [ sway, 0.26, - 0.3, 0.19, 0.15, 0.2 ], [ 0, 0.3, 0.0, 0.215, 0.17, 0.22 ], [ 0, 0.43, 0.17, 0.22, 0.17, 0.2 ], [ 0, 0.6, 0.2, 0.165, 0.14, 0.17 ], [ 0, 0.74, 0.17, 0.14, 0.125, 0.15 ] ];
	const worked: Worked = hide === 'scales' ? { scales: [ { count: 19, long: 1.05, high: 0.017, from: 0, to: 0.36, back: true }, { count: 9, long: 0.5, high: 0.022, from: 0.375, to: 0.6, plates: true } ] } : { folds: [ - 0.3, - 0.24, 0.24, 0.3 ].flatMap( ( u ) => [ 0.3, 0.38, 0.46 ].map( ( v ) => ( { line: [ [ u, v ], [ u * 1.2, v + 0.035 ], [ u * 1.45, v + 0.05 ] ] as const, wide: 0.012, high: - 0.008, as: 'groove' as const } ) ) ) };
	out.push( of( { kind: 'lofted', side: UPWARD, square: 2.1, ends: [ 'round', 'round' ], line: trunk, worked }, 0.04 ) );
	// a ridge down its back: spines that lie to the rear
	const spine = ( k: number ): readonly [ Vec, Vec, number ] => { const t = Math.min( trunk.length - 1.001, k ), i = Math.floor( t ), f = t - i, m = ( e: number ) => trunk[ i ][ e ]! + f * ( trunk[ i + 1 ][ e ]! - trunk[ i ][ e ]! ), way = unit( [ 0, 1, 2 ].map( ( a ) => trunk[ i + 1 ][ a ]! - trunk[ i ][ a ]! ) as Vec ), up = unit( cross( UPWARD, way ) ); return [ [ m( 0 ) + up[ 0 ] * m( 4 ), m( 1 ) + up[ 1 ] * m( 4 ), m( 2 ) + up[ 2 ] * m( 4 ) ], way, m( 3 ) ]; };
	const teeth = hide === 'scales' ? 17 : 0;
	for ( let k = 0; k < teeth; k ++ ) { const [ p, way, w ] = spine( 0.35 + ( trunk.length - 1.6 ) * k / teeth ), up = unit( cross( UPWARD, way ) ); out.push( lockOf( [ p[ 0 ] - 0.02 * up[ 0 ], p[ 1 ] - 0.02 * up[ 1 ], p[ 2 ] - 0.02 * up[ 2 ] ], [ 0, up[ 1 ] - 0.75 * way[ 1 ], up[ 2 ] - 0.75 * way[ 2 ] ], [ 0, - way[ 1 ], - way[ 2 ] ], 0.55 * w + 0.03, 0.032, { flat: 0.9, lines: 0, curl: 0.25 } ) ); }
	const curls = ( at: Vec, n: Vec, r: number ): Placed[] => [ curlOf( at, n, r, n[ 0 ] > 0 ? - 1 : 1, { deep: 0.4 } ), curlOf( [ at[ 0 ], at[ 1 ] - 1.35 * r, at[ 2 ] - 0.7 * r ], n, 0.72 * r, n[ 0 ] > 0 ? - 1 : 1, { deep: 0.4 } ) ], furred = ( line: Station[], side: Vec, soft: number ): Placed => of( { kind: 'lofted', side, ends: [ 'round', 'round' ], line, worked: hide === 'scales' ? { scales: [ { count: 13, long: 1, high: 0.011, from: 0, to: 1 } ] } : undefined }, soft );
	if ( rears ) out.push( ...both( ( e ) => {

		// the haunches carry it; one foreleg strikes, the other is drawn in
		const strikes = e > 0 ? 0.1 : 0;
		return [
			furred( [ [ e * 0.15, 0.45, - 0.24, 0.15, 0.2 ], [ e * 0.235, 0.37, - 0.05, 0.13, 0.17 ], [ e * 0.25, 0.27, 0.07, 0.085, 0.095 ] ], [ 1, 0, 0 ], 0.05 ), furred( [ [ e * 0.25, 0.29, 0.07, 0.083, 0.09 ], [ e * 0.24, 0.19, - 0.07, 0.063, 0.07 ], [ e * 0.235, 0.08, - 0.12, 0.056, 0.06 ] ], [ 1, 0, 0 ], 0.03 ), ...pawOf( [ e * 0.235, 0, - 0.13 ], [ 0.12 * e, 0, 1 ], [ 0, 1, 0 ], 0.175 ),
			furred( [ [ e * 0.17, 1.0, 0.08, 0.105, 0.14 ], [ e * 0.25, 0.86 + 0.5 * strikes, 0.22, 0.085, 0.1 ], [ e * 0.265, 0.78 + 0.9 * strikes, 0.36, 0.066, 0.07 ] ], [ 1, 0, 0 ], 0.04 ), furred( [ [ e * 0.265, 0.78 + 0.9 * strikes, 0.35, 0.064, 0.068 ], [ e * 0.25, 0.82 + 1.4 * strikes, 0.47, 0.054, 0.057 ], [ e * 0.23, 0.87 + 1.8 * strikes, 0.56, 0.05, 0.052 ] ], [ 1, 0, 0 ], 0.02 ), ...pawOf( [ e * 0.23, 0.82 + 1.8 * strikes, 0.55 ], [ - 0.1 * e, 0.12 + 2 * strikes, 1 ], [ 0, 1, - 0.12 - 2 * strikes ], 0.155, { claws: 0.6 } ),
			...curls( [ e * 0.272, 1.0, 0.03 ], [ e, 0.1, 0.1 ], 0.06 ), ...curls( [ e * 0.31, 0.43, - 0.14 ], [ e, 0.1, 0 ], 0.065 ),
		];

	} ) );
	else out.push( ...both( ( e ) => [
		// the haunch folded, its hock on the ground and the foot forward beside the belly; the forelegs stretched before the breast
		furred( [ [ e * 0.15, 0.3, - 0.6, 0.12, 0.16 ], [ e * 0.24, 0.24, - 0.44, 0.115, 0.17 ], [ e * 0.27, 0.15, - 0.3, 0.08, 0.1 ] ], [ 1, 0, 0 ], 0.05 ), limb( [ [ e * 0.27, 0.14, - 0.3, 0.07 ], [ e * 0.285, 0.07, - 0.48, 0.06 ], [ e * 0.29, 0.06, - 0.34, 0.058 ], [ e * 0.29, 0.06, - 0.22, 0.055 ] ], 0.03 ), ...pawOf( [ e * 0.29, 0, - 0.24 ], [ 0.1 * e, 0, 1 ], [ 0, 1, 0 ], 0.15 ),
		furred( [ [ e * 0.16, 0.42, 0.12, 0.09, 0.13 ], [ e * 0.225, 0.26, 0.1, 0.085, 0.1 ], [ e * 0.235, 0.12, 0.12, 0.068, 0.075 ] ], [ 1, 0, 0 ], 0.04 ), furred( [ [ e * 0.235, 0.1, 0.12, 0.065, 0.07 ], [ e * 0.23, 0.075, 0.3, 0.058, 0.06 ], [ e * 0.215, 0.07, 0.45, 0.055, 0.055 ] ], [ 1, 0, 0 ], 0.03 ), ...pawOf( [ e * 0.215, 0, 0.44 ], [ - 0.05 * e, 0, 1 ], [ 0, 1, 0 ], 0.165 ),
		...curls( [ e * 0.275, 0.4, 0.09 ], [ e, 0.1, 0.1 ], 0.06 ), ...curls( [ e * 0.315, 0.3, - 0.5 ], [ e, 0.1, 0 ], 0.065 ),
	] ) );
	// the tail laid up along the rump and rolled at its end in locks
	const T: Vec = rears ? [ 0, 0.22, - 0.5 ] : [ 0, 0.22, - 0.8 ];
	out.push( of( { kind: 'lofted', side: UPWARD, ends: [ 'round', 'round' ], line: [ [ T[ 0 ], T[ 1 ], T[ 2 ] + 0.1, 0.07, 0.06 ], [ T[ 0 ] + 0.05, T[ 1 ] - 0.08, T[ 2 ] - 0.08, 0.055, 0.05 ], [ T[ 0 ] + 0.16, T[ 1 ] - 0.1, T[ 2 ] - 0.1, 0.05, 0.048 ], [ T[ 0 ] + 0.27, T[ 1 ] + 0.02, T[ 2 ] - 0.04, 0.045, 0.044 ], [ T[ 0 ] + 0.25, T[ 1 ] + 0.18, T[ 2 ], 0.04, 0.04 ] ], worked: { scales: hide === 'scales' ? [ { count: 11, long: 1, high: 0.01, from: 0, to: 1 } ] : [] } }, 0.03 ), ...[ - 1, 0, 1 ].map( ( k ) => lockOf( [ T[ 0 ] + 0.25, T[ 1 ] + 0.17, T[ 2 ] ], [ 0.35 * k - 0.1, 1, 0.1 * k ], [ k || 0.4, 0.1, 0.4 ], 0.3 - 0.04 * Math.abs( k ), 0.06, { lines: 2, curl: 0.35 } ) ) );
	if ( wings ) out.push( ...both( ( e ) => { const [ x, y, z, tilt ] = rears ? [ 0.2, 1.02, - 0.02, 0.9 ] : [ 0.225, 0.42, 0.06, 0.35 ]; return [ 0, 1, 2, 3, 4 ].map( ( k ): Placed => { const a = tilt - 0.2 * k, l = 0.46 - 0.055 * k; return of( { kind: 'lofted', side: [ 0, Math.cos( a ), Math.sin( a ) ], ends: [ 'round', 'round' ], line: [ [ e * x, y - 0.03 * k, z, 0.045, 0.045 ], [ e * ( x + 0.035 ), y - 0.03 * k + 0.45 * l * Math.sin( a ), z - 0.45 * l * Math.cos( a ), 0.055, 0.03 ], [ e * ( x + 0.03 ), y - 0.03 * k + l * Math.sin( a + 0.1 ), z - l * Math.cos( a + 0.1 ), 0.03, 0.018 ], [ e * ( x + 0.02 ), y - 0.03 * k + 1.12 * l * Math.sin( a + 0.2 ), z - 1.12 * l * Math.cos( a + 0.2 ), 0.006, 0.008 ] ], worked: { strands: [ { count: 5, deep: 0.007, waves: 0.01 } ] } }, 0.006 ); } ); } ) );
	const last = trunk[ trunk.length - 1 ], size = rears ? 0.7 : 0.64, at: Vec = rears ? [ last[ 0 ], last[ 1 ] + 0.1, last[ 2 ] + 0.06 ] : [ 0, 0.83, 0.26 ];
	out.push( ...sized( beastHead( { mane: hide === 'curls' ? 'curls' : 'locks', ...head, seed } ), size, at, [ rears ? 0.1 : 0.06, looks, odd( 0.04 ) ] ) );
	return { stone: out, collar: rears ? { at: [ - sway, 1.24, 0.065 ], way: unit( [ 0, 1, 0.12 ] ), radius: 0.18 } : { at: [ 0, 0.585, 0.195 ], way: unit( [ 0, 1, - 0.1 ] ), radius: 0.195 }, high: ( rears ? 1.62 : 1.02 ) + ( head.horns === 'stag' ? 0.32 : head.horns === 'one' ? 0.2 : 0 ) };

}

/** Links of a chain that hangs between two places. `sag`: how far it hangs under the straight line, `long` and `wide` one link, `thick` half its bar, all metres. */
export function chainOf( from: Vec, to: Vec, { sag, long, wide, thick, rng }: { sag: number; long: number; wide: number; thick: number; rng?: Rng } ): Placed[] {

	const steps = 200, at = ( t: number ): Vec => [ from[ 0 ] + ( to[ 0 ] - from[ 0 ] ) * t, from[ 1 ] + ( to[ 1 ] - from[ 1 ] ) * t - 4 * sag * t * ( 1 - t ), from[ 2 ] + ( to[ 2 ] - from[ 2 ] ) * t ], run = [ 0 ];
	for ( let k = 1; k <= steps; k ++ ) { const a = at( ( k - 1 ) / steps ), b = at( k / steps ); run.push( run[ k - 1 ] + Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ) ); }
	const pitch = long - 2.3 * thick, count = Math.max( 1, Math.round( run[ steps ] / pitch ) ), place = ( s: number ): Vec => { let k = 1; while ( k < steps && run[ k ] < s ) k ++; return at( ( k - 1 + ( s - run[ k - 1 ] ) / ( run[ k ] - run[ k - 1 ] || 1 ) ) / steps ); }, out: Placed[] = [], h = long / 2 - wide / 2, r = wide / 2 - thick;
	for ( let k = 0; k < count; k ++ ) {

		const a = place( run[ steps ] * k / count ), b = place( run[ steps ] * ( k + 1 ) / count ), c: Vec = [ ( a[ 0 ] + b[ 0 ] ) / 2, ( a[ 1 ] + b[ 1 ] ) / 2, ( a[ 2 ] + b[ 2 ] ) / 2 ], f = unit( [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ] ), flat = unit( cross( Math.abs( f[ 1 ] ) > 0.95 ? [ 1, 0, 0 ] : [ 0, 1, 0 ], f ) ), turn = ( k % 2 ? 0.8 : - 0.75 ) + ( rng ? 0.3 * ( rng() - 0.5 ) : 0 ), n = cross( f, flat ), s: Vec = [ 0, 1, 2 ].map( ( e ) => flat[ e ] * Math.cos( turn ) + n[ e ] * Math.sin( turn ) ) as Vec;
		const ring = Array.from( { length: 13 }, ( _, i ): At => { const q = i / 12 * 2 * Math.PI, u = Math.cos( q ), v = Math.sin( q ), along = ( h > 0 ? h : 0 ) * Math.sign( Math.round( u * 1e6 ) ) * Math.min( 1, 3 * Math.abs( u ) ) + r * u; return [ c[ 0 ] + f[ 0 ] * along + s[ 0 ] * r * v, c[ 1 ] + f[ 1 ] * along + s[ 1 ] * r * v, c[ 2 ] + f[ 2 ] * along + s[ 2 ] * r * v, thick ]; } );
		out.push( limb( ring, 0 ) );

	}
	return out;

}

/** The iron on a beast held by its neck: the collar with its knobs, and a chain from it to each ring in the ground. */
export function shackles( { at, way, radius }: Held[ 'collar' ], rings: ReadonlyArray<Vec>, { thick, sag = 0.1, seed = 1 }: { /** half the bar of a link, in the beast's size */ thick: number; sag?: number; seed?: number } ): Placed[] {

	const rng = mulberry32( seed * 907 + 1 ), u = unit( cross( way, [ 0, 0, 1 ] ) ), v = cross( way, u ), on = ( a: number, r: number, y = 0 ): Vec => [ 0, 1, 2 ].map( ( e ) => at[ e ] + r * ( Math.cos( a ) * u[ e ] + Math.sin( a ) * v[ e ] ) + y * way[ e ] ) as Vec, t = thick, out: Placed[] = [];
	const hoops = 25, side: Vec[] = Array.from( { length: hoops }, () => [ ...way ] as Vec );
	out.push( of( { kind: 'lofted', side, square: 4, ends: [ 'cut', 'cut' ], line: Array.from( { length: hoops }, ( _, k ): Station => [ ...on( k / ( hoops - 1 ) * 2 * Math.PI, radius ), 2.3 * t, 0.75 * t ] ) }, 0 ), ...[ 1, - 1 ].map( ( e ) => limb( Array.from( { length: hoops }, ( _, k ): At => [ ...on( k / ( hoops - 1 ) * 2 * Math.PI, radius + 0.45 * t, 2.1 * e * t ), 0.55 * t ] ), 0 ) ), ...Array.from( { length: 14 }, ( _, k ) => ball( on( ( k + 0.5 ) / 14 * 2 * Math.PI, radius + 0.6 * t ), [ 1.7 * t, 1.7 * t, 1.7 * t ], 0 ) ) );
	for ( const r of rings ) {

		// (each chain leaves the collar on the side of its ring, through an eye)
		const d: Vec = [ r[ 0 ] - at[ 0 ], r[ 1 ] - at[ 1 ], r[ 2 ] - at[ 2 ] ], a = Math.atan2( d[ 0 ] * v[ 0 ] + d[ 1 ] * v[ 1 ] + d[ 2 ] * v[ 2 ], d[ 0 ] * u[ 0 ] + d[ 1 ] * u[ 1 ] + d[ 2 ] * u[ 2 ] ), eye = on( a, radius + 2.4 * t ), out_ = on( a, 1 ), n: Vec = unit( [ out_[ 0 ] - at[ 0 ], out_[ 1 ] - at[ 1 ], out_[ 2 ] - at[ 2 ] ] ), away = unit( [ d[ 0 ], 0, d[ 2 ] ] ), across = unit( cross( [ 0, 1, 0 ], away ) );
		out.push( limb( Array.from( { length: 11 }, ( _, k ): At => { const q = k / 10 * 2 * Math.PI; return [ ...[ 0, 1, 2 ].map( ( e ) => eye[ e ] + 2.4 * t * ( Math.cos( q ) * n[ e ] + Math.sin( q ) * way[ e ] ) ) as Vec, 0.95 * t ]; } ), 0 ) );
		const foot: Vec = [ r[ 0 ] - 3 * t * away[ 0 ], r[ 1 ] + 4.2 * t, r[ 2 ] - 3 * t * away[ 2 ] ], start: Vec = [ 0, 1, 2 ].map( ( e ) => eye[ e ] + 3 * t * n[ e ] ) as Vec;
		out.push( of( { kind: 'joined', of: chainOf( start, foot, { sag: sag * Math.hypot( ...d ), long: 9.2 * t, wide: 6 * t, thick: t, rng } ), soft: 0 }, 0 ) );
		// the ring that lies over, and the staple that holds it
		out.push( limb( Array.from( { length: 17 }, ( _, k ): At => { const q = k / 16 * 2 * Math.PI, c = Math.cos( q ), s = Math.sin( q ); return [ r[ 0 ] - 0.2 * t * away[ 0 ] + 5.2 * t * ( s * across[ 0 ] - 0.62 * ( 1 + c ) * away[ 0 ] ), r[ 1 ] + 1.6 * t + 5.2 * t * 0.5 * ( 1 + c ), r[ 2 ] - 0.2 * t * away[ 2 ] + 5.2 * t * ( s * across[ 2 ] - 0.62 * ( 1 + c ) * away[ 2 ] ), 1.35 * t ]; } ), 0 ), limb( [ - 1, - 0.7, 0, 0.7, 1 ].map( ( q ): At => [ r[ 0 ] + 2.6 * t * q * away[ 0 ], r[ 1 ] + ( Math.abs( q ) === 1 ? - 2 : Math.abs( q ) === 0.7 ? 1.6 : 3.6 ) * t, r[ 2 ] + 2.6 * t * q * away[ 2 ], 1.4 * t ] ), 0 ) );

	}
	return out;

}
