// The bones of something great that died here: a backbone along any line, ribs, a skull with horns. What lies under y = 0
// is in the ground, so the line's height says how deep it has sunk.
//
// All in metres; the line runs from the tail to the neck.
import { mulberry32, smoothstep } from '../../util/noise.ts';
import { type Vec, cross, unit } from '../../vegetation/grown/Axis.ts';
import type { Placed } from '../../making/Form.ts';
import type { Station } from '../../making/Lofted.ts';
import { grouped } from './Coiled.ts';
import { sized } from './Rounded.ts';

export interface Remains {
	/** where its backbone runs, from the tail to the neck */
	line: ReadonlyArray<Readonly<Vec>>;
	/** how far its ribs reach to either side at the broadest, metres */
	girth: number;
	/** which part of the line bears ribs, 0 the tail, 1 the neck, and how deep they hang against their breadth */
	chest?: readonly [ number, number ];
	deep?: number;
	/** how high the spines on its back stand against its girth */
	spines?: number;
	/** its skull: how long, metres, where it lies ( at the end of the line without it ), which way it looks, radians from + z toward + x, how far it has rolled over, and what grew from it */
	skull?: { long: number; at?: Vec; looks?: number; rolled?: number; horns?: Skull[ 'horns' ]; open?: number };
	/** the share of its ribs that is broken off or gone */
	lost?: number;
	seed?: number;
}
export interface Skull { horns?: 'back' | 'ram' | 'stag' | 'none'; open?: number; seed?: number }

const limb = ( line: ReadonlyArray<readonly [ number, number, number, number ]>, soft = 0, flat = 1 ): Placed => ( { form: { kind: 'limb', line, flat }, soft } ), plus = ( p: Readonly<Vec>, ...of: ReadonlyArray<readonly [ number, Vec ]> ): Vec => of.reduce( ( [ x, y, z ], [ k, v ] ): Vec => [ x + k * v[ 0 ], y + k * v[ 1 ], z + k * v[ 2 ] ], [ ...p ] as Vec );

/** A skull one long from the back of the head to the snout, which looks toward + z; its upper teeth hang from y = 0. */
export function skullOf( { horns = 'back', open = 0.3, seed = 1 }: Skull = {} ): Placed[] {

	const rng = mulberry32( seed * 1777 + 5 ), odd = ( by: number ) => by * ( 2 * rng() - 1 ), UPWARD: Vec = [ - 1, 0, 0 ], ca = Math.cos( open ), sa = Math.sin( open ), jaw = ( x: number, y: number, z: number ): Vec => [ x, 0.06 + y * ca - ( z - 0.05 ) * sa, 0.05 + ( z - 0.05 ) * ca + y * sa ], hole = ( at: Vec, size: Vec, turn?: Vec ): Placed => ( { form: { kind: 'ball', size }, at, less: true, soft: 0.012, turn } ), broad = ( z: number ) => 0.075 + 0.055 * smoothstep( 0.8, 0.4, z );
	return [
		{ form: { kind: 'lofted', side: UPWARD, square: 2.3, ends: [ 'round', 'round' ], line: [ [ 0, 0.19, 0.02, 0.12, 0.1, 0.1 ], [ 0, 0.2, 0.14, 0.17, 0.13, 0.13 ], [ 0, 0.17, 0.32, 0.175, 0.13, 0.13 ], [ 0, 0.12, 0.5, 0.12, 0.1, 0.1 ], [ 0, 0.095, 0.72, 0.09, 0.085, 0.08 ], [ 0, 0.085, 0.88, 0.085, 0.085, 0.07 ], [ 0, 0.055, 0.975, 0.05, 0.05, 0.045 ] ], worked: { folds: [ { line: [ [ 0, 0.16 ], [ 0.012, 0.3 ], [ - 0.01, 0.42 ], [ 0, 0.8 ] ], wide: 0.007, high: - 0.008, as: 'groove' } ], strands: [ { count: 23, deep: 0.003, waves: 0.02 } ] } }, soft: 0.01 },
		// the roof of its mouth is hollow
		{ form: { kind: 'lofted', side: UPWARD, square: 2.6, ends: [ 'round', 'round' ], line: [ [ 0, 0.0, 0.2, 0.09, 0.05 ], [ 0, - 0.01, 0.5, 0.065, 0.05 ], [ 0, - 0.01, 0.88, 0.05, 0.045 ] ] }, less: true, soft: 0.01 },
		...[ 1, - 1 ].flatMap( ( e ): Placed[] => [
			hole( [ e * 0.155, 0.215, 0.335 ], [ 0.13, 0.115, 0.15 ], [ 0, 0.45 * e, 0 ] ), hole( [ e * 0.15, 0.24, 0.1 ], [ 0.12, 0.1, 0.17 ] ), hole( [ e * 0.105, 0.11, 0.52 ], [ 0.06, 0.05, 0.13 ] ), hole( [ e * 0.04, 0.155, 0.88 ], [ 0.045, 0.06, 0.12 ] ),
			// the brow, the arch of the cheek
			limb( [ [ e * 0.055, 0.235, 0.46, 0.02 ], [ e * 0.13, 0.27, 0.38, 0.034 ], [ e * 0.17, 0.262, 0.27, 0.036 ], [ e * 0.16, 0.21, 0.17, 0.026 ] ], 0.035 ), limb( [ [ e * 0.1, 0.07, 0.52, 0.026 ], [ e * 0.172, 0.095, 0.36, 0.03 ], [ e * 0.2, 0.105, 0.19, 0.024 ], [ e * 0.14, 0.12, 0.02, 0.034 ] ], 0.03, 0.8 ),
			...Array.from( { length: 9 }, ( _, k ): Placed => { const z = 0.93 - 0.06 * k + odd( 0.008 ), fang = k === 1, l = ( fang ? 0.115 : 0.052 - 0.002 * k ) + odd( 0.014 ), x = e * ( broad( z ) - 0.004 ); return limb( [ [ x, 0.035, z, fang ? 0.027 : 0.021 ], [ x * 1.03, - 0.4 * l, z + 0.004, fang ? 0.0195 : 0.0125 ], [ x * 0.99, - l, z - 0.022, 0.003 ] ], 0.004 ); } ),
			// the lower jaw: a bar on either side, deep behind
			{ form: { kind: 'lofted', side: [ 1, 0, 0 ], ends: [ 'round', 'round' ], line: [ [ ...jaw( e * 0.155, 0.05, 0.04 ), 0.022, 0.05, 0.05 ], [ ...jaw( e * 0.16, - 0.03, 0.16 ), 0.02, 0.07, 0.07 ], [ ...jaw( e * 0.13, - 0.055, 0.42 ), 0.02, 0.042, 0.042 ], [ ...jaw( e * 0.075, - 0.05, 0.78 ), 0.02, 0.034, 0.034 ], [ ...jaw( e * 0.02, - 0.045, 0.92 ), 0.026, 0.034, 0.034 ] ] }, soft: 0.01 },
			...Array.from( { length: 8 }, ( _, k ): Placed => { const z = 0.87 - 0.064 * k + odd( 0.008 ), fang = k === 0, l = ( fang ? 0.1 : 0.045 ) + odd( 0.012 ), x = e * ( fang ? 0.05 : broad( z ) - 0.012 ); return limb( [ [ ...jaw( x, - 0.03, z ), fang ? 0.018 : 0.014 ], [ ...jaw( x, 0.5 * l, z + 0.004 ), fang ? 0.015 : 0.011 ], [ ...jaw( x, l, z - 0.01 ), 0.003 ] ], 0.004 ); } ),
			...horns === 'none' ? [] : [ { form: { kind: 'lofted', side: [ 1, 0, 0 ], ends: [ 'round', 'round' ], line: ( horns === 'ram' ? [ [ 0.11, 0.29, 0.14, 0.065 ], [ 0.2, 0.42, - 0.02, 0.066 ], [ 0.33, 0.37, - 0.2, 0.058 ], [ 0.4, 0.16, - 0.2, 0.046 ], [ 0.42, 0.02, - 0.03, 0.032 ], [ 0.46, 0.06, 0.14, 0.006 ] ] : horns === 'stag' ? [ [ 0.09, 0.28, 0.14, 0.04 ], [ 0.16, 0.46, 0.0, 0.034 ], [ 0.3, 0.6, - 0.22, 0.03 ], [ 0.42, 0.72, - 0.36, 0.022 ], [ 0.46, 0.92, - 0.4, 0.004 ] ] : [ [ 0.1, 0.27, 0.13, 0.06 ], [ 0.19, 0.4, - 0.06, 0.055 ], [ 0.33, 0.46, - 0.34, 0.043 ], [ 0.42, 0.4, - 0.6, 0.028 ], [ 0.43, 0.28, - 0.8, 0.005 ] ] ).map( ( [ x, y, z, r ] ): Station => [ e * x, y, z, r, r ] ), worked: horns === 'stag' ? { strands: [ { count: 7, deep: 0.006, waves: 0.03 } ] } : { scales: [ { count: 5, long: 0.42, high: 0.01, from: 0, to: 1, plates: true } ] } }, soft: 0.012 } as Placed ],
			...horns === 'stag' ? [ limb( [ [ e * 0.2, 0.5, - 0.06, 0.028 ], [ e * 0.22, 0.66, 0.02, 0.02 ], [ e * 0.21, 0.78, 0.1, 0.004 ] ], 0.01 ), limb( [ [ e * 0.33, 0.62, - 0.26, 0.026 ], [ e * 0.47, 0.64, - 0.24, 0.018 ], [ e * 0.56, 0.74, - 0.16, 0.004 ] ], 0.01 ) ] : [],
		] ),
	];

}

/** The backbone with what hangs on it, and the skull by itself: that may take a finer net. */
export function skeletonOf( { line, girth: G, chest = [ 0.45, 0.82 ], deep = 1.75, spines = 0.55, skull, lost = 0.12, seed = 1 }: Remains ): { bones: Placed[]; skull: Placed[] } {

	const rng = mulberry32( seed * 3301 + 19 ), odd = ( by: number ) => by * ( 2 * rng() - 1 ), UP: Vec = [ 0, 1, 0 ], out: Placed[] = [];
	// (the line, drawn smoothly through its places and measured)
	const fine: Vec[] = [], n = line.length;
	for ( let k = 0; k < n - 1; k ++ ) for ( let i = 0; i < 24; i ++ ) { const t = i / 24, [ a, b, c, d ] = [ line[ Math.max( 0, k - 1 ) ], line[ k ], line[ k + 1 ], line[ Math.min( n - 1, k + 2 ) ] ]; fine.push( [ 0, 1, 2 ].map( ( e ) => 0.5 * ( 2 * b[ e ] + ( c[ e ] - a[ e ] ) * t + ( 2 * a[ e ] - 5 * b[ e ] + 4 * c[ e ] - d[ e ] ) * t * t + ( 3 * b[ e ] - a[ e ] - 3 * c[ e ] + d[ e ] ) * t ** 3 ) ) as Vec ); }
	fine.push( [ ...line[ n - 1 ] ] );
	const run = [ 0 ];
	for ( let k = 1; k < fine.length; k ++ ) run.push( run[ k - 1 ] + Math.hypot( ...[ 0, 1, 2 ].map( ( e ) => fine[ k ][ e ] - fine[ k - 1 ][ e ] ) ) );
	const long = run[ run.length - 1 ], place = ( s: number ): { p: Vec; l: Vec } => { let k = 1; while ( k < fine.length - 1 && run[ k ] < s ) k ++; const t = ( s - run[ k - 1 ] ) / ( run[ k ] - run[ k - 1 ] ), q = fine[ Math.min( fine.length - 1, k + 1 ) ], o = fine[ Math.max( 0, k - 2 ) ]; return { p: [ 0, 1, 2 ].map( ( e ) => fine[ k - 1 ][ e ] + t * ( fine[ k ][ e ] - fine[ k - 1 ][ e ] ) ) as Vec, l: unit( [ q[ 0 ] - o[ 0 ], q[ 1 ] - o[ 1 ], q[ 2 ] - o[ 2 ] ] ) }; };
	for ( let s = 0.02 * G; s < long; ) {

		const t = s / long, c = 0.135 * G * ( 0.16 + 0.84 * smoothstep( 0, chest[ 0 ], t ) ) * ( 1 - 0.38 * smoothstep( chest[ 1 ] - 0.08, 1, t ) ), pitch = 2.15 * c, { p, l } = place( Math.min( long, s + pitch / 2 ) ), tip = odd( 0.06 ), over = unit( cross( UP, l ) ), side = unit( plus( over, [ tip, UP ] ) ), up = unit( cross( l, side ) ), one: Placed[] = [];
		s += pitch;
		// the body of the bone is drawn in at its waist; on it a spine that leans to the rear, on its sides two short wings
		const h = G * spines * ( 0.12 + 0.88 * smoothstep( 0.1, 0.5, t ) * ( 1 - 0.7 * smoothstep( 0.72, 1, t ) ) ) * ( 1 + odd( 0.1 ) ) * ( rng() < 0.8 * lost ? 0.35 + 0.4 * rng() : 1 ), falls = 0.42 + odd( 0.13 ), aside = odd( 0.1 ) * h;
		one.push(
			{ form: { kind: 'lofted', side, ends: [ 'cut', 'cut' ], line: [ [ ...plus( p, [ - 0.46 * pitch, l ] ), 1.02 * c, c ], [ ...plus( p, [ - 0.33 * pitch, l ] ), 0.97 * c, 0.95 * c ], [ ...p, 0.68 * c, 0.68 * c ], [ ...plus( p, [ 0.33 * pitch, l ] ), 0.97 * c, 0.95 * c ], [ ...plus( p, [ 0.46 * pitch, l ] ), 1.02 * c, c ] ] }, soft: 0.12 * c },
			{ form: { kind: 'lofted', side, ends: [ 'round', 'round' ], line: [ [ ...plus( p, [ 0.6 * c, up ] ), 0.4 * c, 0.62 * c ], [ ...plus( p, [ 0.9 * c + 0.4 * h, up ], [ - 0.45 * falls * h, l ], [ 0.4 * aside, side ] ), 0.16 * c, 0.42 * c ], [ ...plus( p, [ 0.9 * c + h, up ], [ - falls * h, l ], [ aside, side ] ), 0.2 * c, 0.34 * c ] ] }, soft: 0.12 * c },
			...[ 1, - 1 ].map( ( e ) => limb( [ [ ...plus( p, [ 0.5 * e * c, side ], [ 0.35 * c, up ] ), 0.36 * c ], [ ...plus( p, [ 1.75 * e * c, side ], [ 0.62 * c, up ], [ - 0.35 * c, l ] ), 0.2 * c ] ], 0.12 * c, 0.7 ) ),
		);
		// a rib to either side: out from the back, round, and in again below
		const k = ( t - chest[ 0 ] ) / ( chest[ 1 ] - chest[ 0 ] );
		if ( k > 0 && k < 1 ) for ( const e of [ 1, - 1 ] ) {

			const g = G * ( 0.5 + 0.5 * Math.sin( Math.PI * Math.min( 1, 0.12 + 0.85 * k ) ) ) * ( 1 + odd( 0.05 ) ), fate = rng(), whole = fate < 0.4 * lost ? 0 : fate < lost ? 0.35 + 0.4 * rng() : 1, back = 0.36 + 0.16 * k + odd( 0.06 ), splay = odd( 0.05 ), D = deep * g;
			if ( ! whole ) continue;
			const shape = ( [ [ 0.1, 0.06, 0 ], [ 0.42, 0.1, 0.08 ], [ 0.82, - 0.1, 0.24 ], [ 1.0, - 0.42, 0.45 ], [ 0.95, - 0.72, 0.7 ], [ 0.74, - 0.95, 0.9 ], [ 0.52, - 1.05, 1 ] ] as const ).map( ( [ x, y, b ], i ): Station => { const thick = [ 1.05, 0.95, 0.85, 0.8, 0.78, 0.82, 0.62 ][ i ] * 0.36 * c; return [ ...plus( p, [ e * ( x + splay * b ) * g, side ], [ y * D + ( y > 0 ? 2 * c * y : 0 ), up ], [ - back * b * g, l ] ), 1.65 * thick, 0.78 * thick ]; } ), keep = Math.max( 3, Math.round( whole * shape.length ) );
			one.push( { form: { kind: 'lofted', side: l, ends: [ 'round', whole < 1 ? 'cut' : 'round' ], line: shape.slice( 0, keep ), worked: { folds: [ { line: [ [ 0.5, 0.1 ], [ 0.5, 0.85 ] ], wide: 0.45 * c * 0.36, high: - 0.12 * c, as: 'groove' } ] } }, soft: 0.1 * c } );

		}
		out.push( { form: { kind: 'joined', of: one, soft: 0.06 * c } } );

	}
	const end = place( long - 0.001 * long );
	return { bones: grouped( out, 4 ), skull: skull ? sized( skullOf( { horns: skull.horns, open: skull.open, seed } ), skull.long, skull.at ?? plus( end.p, [ 0.04 * skull.long, end.l ], [ - 0.13 * skull.long, UP ] ), [ 0, skull.looks ?? Math.atan2( end.l[ 0 ], end.l[ 2 ] ), skull.rolled ?? 0 ] ) : [] };

}
