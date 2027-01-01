// The heads of machines: what they are known by.
//
// Each is told as it looks ahead, x to its left, y up and z before it, in lengths of itself from the chin to the crown,
// and comes as forms by what they are made of: a face laid on a skull, a helmet with nobody in it, a case with a glass
// before its eyes. Which stuff each of these is belongs to the list.
import { type MadeVec as Vec, type Placed, type Point } from '../../../../packages/render/making.ts';
import { twice } from './Kit.ts';

type At = readonly [ x: number, y: number, z: number, radius: number ];
type Station = readonly [ x: number, y: number, z: number, wide: number, front: number, back?: number ];
export const limb = ( line: readonly At[], soft = 0, more: Partial<Placed> = {} ): Placed => ( { form: { kind: 'limb', line }, soft, ...more } );
export const ball = ( at: Vec, size: Vec, soft = 0, more: Partial<Placed> = {} ): Placed => ( { form: { kind: 'ball', size }, at, soft, ...more } );
export const block = ( at: Vec, size: Vec, more: Partial<Placed> = {} ): Placed => ( { form: { kind: 'box', size }, at, ...more } );
export const both = ( make: ( e: 1 | - 1 ) => readonly Placed[] ): Placed[] => ( [ 1, - 1 ] as const ).flatMap( make );
/** A body along a line of places, its breadth along x. */
export const loft = ( line: readonly Station[], more: { square?: number; soft?: number; less?: boolean; cut?: boolean; straight?: boolean } = {} ): Placed => ( { form: { kind: 'lofted', side: [ 1, 0, 0 ], square: more.square ?? 2, straight: more.straight, ends: more.cut ? [ 'cut', 'cut' ] : [ 'round', 'round' ], line }, soft: more.soft ?? 0, less: more.less } );
/** Turned about an upright line: heights and radii. */
export const upright = ( line: readonly Point[], at: Vec = [ 0, 0, 0 ], more: Partial<Placed> & { ribs?: { count: number; deep: number }; hollow?: boolean } = {} ): Placed => { const { ribs, hollow, ...rest } = more; return { form: { kind: 'joined', of: [ { form: { kind: 'turned', line, ribs, hollow }, turn: [ 0, 0, Math.PI / 2 ] } ] }, at, ...rest }; };

/** What a head is made of, by part; `jaw` and what stands in it goes with a joint of its own. */
export interface HeadParts { skull: Placed[]; face: Placed[]; trim: Placed[]; glass: Placed[]; teeth?: Placed[]; jaw?: Placed[]; lower?: Placed[] }
export type Head =
	| { as: 'mask' } & Parameters<typeof maskOf>[ 0 ] | { as: 'helm' } & Parameters<typeof helmOf>[ 0 ] | { as: 'lantern' } | { as: 'visor' } & Parameters<typeof visorOf>[ 0 ]
	| { as: 'eyes' } | { as: 'hound' } & Parameters<typeof houndOf>[ 0 ] | { as: 'beaked' } & Parameters<typeof beakedOf>[ 0 ];
export const headOf = ( n: Head ): HeadParts => { switch ( n.as ) { case 'mask': return maskOf( n ); case 'helm': return helmOf( n ); case 'lantern': return lanternOf(); case 'visor': return visorOf( n ); case 'eyes': return eyesOf(); case 'hound': return houndOf( n ); case 'beaked': return beakedOf( n ); } };

/** It ends below and above in what is nearly a point, for a round end is as large as what it closes. */
const EGG: readonly Station[] = [ [ 0, 0.0, 0.08, 0.006, 0.007, 0.005 ], [ 0, 0.004, 0.08, 0.05, 0.058, 0.04 ], [ 0, 0.018, 0.078, 0.098, 0.115, 0.075 ], [ 0, 0.05, 0.072, 0.142, 0.163, 0.108 ], [ 0, 0.16, 0.05, 0.215, 0.23, 0.17 ], [ 0, 0.36, 0.015, 0.285, 0.315, 0.3 ], [ 0, 0.56, - 0.01, 0.315, 0.335, 0.36 ], [ 0, 0.76, - 0.025, 0.3, 0.3, 0.355 ], [ 0, 0.92, - 0.035, 0.2, 0.2, 0.25 ], [ 0, 0.97, - 0.036, 0.13, 0.13, 0.16 ], [ 0, 0.992, - 0.036, 0.066, 0.066, 0.082 ], [ 0, 1, - 0.036, 0.008, 0.008, 0.01 ] ];
const larger = ( line: readonly Station[], by: number ): Station[] => line.map( ( [ x, y, z, w, f, b = f ] ): Station => [ x, y, z, w + by, f + by, b + by ] );

/** A calm face as a mask before a smooth skull. `jaw`: the lines beside the mouth where the chin is let in; `crest`: what sits on its crown. */
function maskOf( n: { jaw?: boolean; crest?: 'knot' | 'spire'; /** nothing but the face, open behind and at its eyes, for somebody to wear: whole or down to the lip, with horns and tusks or without */ worn?: { half?: boolean; horns?: boolean; tusks?: boolean; /** ridges that go out from the root of its nose over brow and temples */ rays?: boolean } } ): HeadParts {

	const skull: Placed[] = [ loft( larger( EGG, - 0.012 ) ) ], trim: Placed[] = [];
	// ---- a face: the front of the same egg, a little further out, cut off behind the cheeks and over the brow
	const f = ( y: number, x = 0 ): number => { const i = Math.max( 1, EGG.findIndex( ( s ) => s[ 1 ] >= y ) ), a = EGG[ i - 1 ], b = EGG[ i ], t = ( y - a[ 1 ] ) / ( b[ 1 ] - a[ 1 ] ), at = ( k: 2 | 3 | 4 ) => a[ k ] + ( b[ k ] - a[ k ] ) * t, w = at( 3 ) + 0.016; return at( 2 ) + ( at( 4 ) + 0.016 ) * Math.sqrt( Math.max( 0, 1 - ( x / w ) ** 2 ) ); };
	const face: Placed[] = [
		loft( larger( EGG, 0.016 ) ),
		// the brow, the nose out of it with its wings, the cheeks
		...both( ( e ) => [ limb( [ [ e * 0.025, 0.515, f( 0.515 ) - 0.012, 0.018 ], [ e * 0.11, 0.548, f( 0.548, 0.11 ) - 0.012, 0.02 ], [ e * 0.215, 0.52, f( 0.52, 0.215 ) - 0.012, 0.012 ] ], 0.035 ), ball( [ e * 0.034, 0.312, f( 0.312 ) + 0.006 ], [ 0.05, 0.042, 0.06 ], 0.018 ), ball( [ e * 0.15, 0.33, f( 0.33, 0.15 ) - 0.025 ], [ 0.17, 0.16, 0.1 ], 0.06 ) ] ),
		limb( [ [ 0, 0.52, f( 0.52 ) - 0.006, 0.018 ], [ 0, 0.42, f( 0.42 ) + 0.02, 0.018 ], [ 0, 0.325, f( 0.325 ) + 0.042, 0.027 ] ], 0.028 ),
		// the eyes: a hollow under the brow, a lid in it that is all but shut
		...both( ( e ) => [ ball( [ e * 0.118, 0.452, f( 0.452, 0.118 ) + 0.012 ], [ 0.15, 0.085, 0.07 ], 0.03, { less: true } ), ball( [ e * 0.116, 0.446, f( 0.446, 0.116 ) - 0.042 ], [ 0.142, 0.088, 0.1 ], 0.008 ), limb( [ [ e * 0.05, 0.436, f( 0.436, 0.05 ) - 0.002, 0.005 ], [ e * 0.085, 0.427, f( 0.427, 0.085 ) + 0.006, 0.007 ], [ e * 0.135, 0.428, f( 0.428, 0.135 ) + 0.004, 0.007 ], [ e * 0.18, 0.441, f( 0.441, 0.18 ) - 0.004, 0.004 ] ], 0.003, { less: true } ) ] ),
		// the mouth, small and closed, and the chin
		limb( [ [ - 0.062, 0.212, f( 0.212, 0.062 ) - 0.012, 0.01 ], [ - 0.02, 0.222, f( 0.222 ) - 0.003, 0.016 ], [ 0.02, 0.222, f( 0.222 ) - 0.003, 0.016 ], [ 0.062, 0.212, f( 0.212, 0.062 ) - 0.012, 0.01 ] ], 0.016 ), limb( [ [ - 0.045, 0.19, f( 0.19, 0.045 ) - 0.012, 0.011 ], [ 0, 0.186, f( 0.186 ) - 0.004, 0.018 ], [ 0.045, 0.19, f( 0.19, 0.045 ) - 0.012, 0.011 ] ], 0.016 ), limb( [ [ - 0.064, 0.206, f( 0.206, 0.064 ) + 0.004, 0.005 ], [ 0, 0.204, f( 0.204 ) + 0.014, 0.0055 ], [ 0.064, 0.206, f( 0.206, 0.064 ) + 0.004, 0.005 ] ], 0.003, { less: true } ), ball( [ 0, 0.075, f( 0.075 ) - 0.02 ], [ 0.12, 0.09, 0.07 ], 0.04 ),
	];
	if ( n.jaw ) face.push( ...both( ( e ) => [ limb( [ 0.215, 0.15, 0.09, 0.03 ].map( ( y ): At => [ e * ( 0.078 + 0.012 * ( 0.215 - y ) ), y, f( Math.max( 0.031, y ), 0.08 ) + 0.002, 0.0065 ] ), 0.001, { less: true } ) ] ) );
	// ( ridges over brow and temples, laid on before its edge is cut )
	if ( n.worn?.rays ) face.push( ...both( ( e ) => Array.from( { length: 9 }, ( _, k ) => { const a = - 0.42 + 0.235 * k, c = Math.cos( a ), s = Math.sin( a ), from = 0.085 + 0.13 * Math.max( 0, 1 - Math.abs( a - 0.02 ) / 0.62 ), to = Math.min( 0.31 / Math.max( 0.05, c ), s > 0 ? 0.215 / s : 0.2 / Math.max( 0.05, - s ), 0.34 ); return limb( [ 0, 0.15, 0.35, 0.6, 0.8, 1 ].map( ( t ): At => { const r = from + ( to - from ) * t, x = 0.012 + r * c, y = 0.475 + r * s; return [ e * x, y, f( y, x ) + 0.004, 0.0115 * ( 0.12 + 1.6 * Math.sqrt( t ) * ( 1 - t ) ) ]; } ), 0.003 ); } ) ) );
	// ( it ends in a line from the temple down before the ear, and in an arch over the brow )
	face.push( { form: { kind: 'sawn', thick: 2, line: [ [ - 1, - 0.5 ], [ 0.02, - 0.5 ], [ 0.01, 0.05 ], [ - 0.02, 0.32 ], [ - 0.05, 0.55 ], [ - 0.045, 0.66 ], [ - 0.02, 0.7 ], [ 0.1, 0.705 ], [ 0.5, 0.705 ], [ 0.5, 0.705 ], [ 0.5, 1.4 ], [ - 1, 1.4 ] ] }, turn: [ 0, - Math.PI / 2, 0 ], less: true, soft: 0.006 } );
	if ( n.worn ) {

		const { half, horns, tusks } = n.worn;
		// ( thin all over, and shut under the chin )
		face.push( { ...loft( larger( EGG, 0.005 ).map( ( [ x, y, ...more ] ): Station => [ x, y + 0.026 * Math.max( 0, 1 - y / 0.3 ), ...more ] ) ), less: true }, { form: { kind: 'box', size: [ 2, 0.4, 2 ] }, at: [ 0, 0.012 - 0.2, 0 ], less: true, soft: 0.004 }, ...both( ( e ) => [ { form: { kind: 'ball', size: [ 0.18, 0.088, 0.34 ] }, at: [ e * 0.116, 0.447, f( 0.447, 0.116 ) - 0.03 ], turn: [ 0, 0, e * 0.12 ], less: true, soft: 0.004 } as Placed ] ) );
		// ( the upper half ends under the nose and runs down over the cheeks )
		if ( half ) face.push( { form: { kind: 'sawn', thick: 2, line: [ ...twice( [ - 0.6, - 0.4 ], [ 0.6, - 0.4 ], [ 0.6, 0.1 ] ), [ 0.3, 0.14 ], [ 0.19, 0.19 ], [ 0.09, 0.275 ], [ 0, 0.285 ], [ - 0.09, 0.275 ], [ - 0.19, 0.19 ], [ - 0.3, 0.14 ], ...twice( [ - 0.6, 0.1 ] ) ] }, less: true, soft: 0.006 } );
		if ( horns ) trim.push( ...both( ( e ) => [ limb( [ [ e * 0.15, 0.615, f( 0.615, 0.15 ) - 0.03, 0.046 ], [ e * 0.2, 0.75, f( 0.66, 0.15 ) + 0.03, 0.037 ], [ e * 0.235, 0.9, f( 0.66, 0.15 ) + 0.0, 0.025 ], [ e * 0.215, 1.04, f( 0.66, 0.15 ) - 0.08, 0.005 ] ] ) ] ) );
		if ( tusks ) trim.push( ...both( ( e ) => [ limb( [ [ e * 0.092, 0.2, f( 0.2, 0.092 ) + 0.002, 0.016 ], [ e * 0.105, 0.26, f( 0.26, 0.105 ) + 0.03, 0.013 ], [ e * 0.1, 0.32, f( 0.31, 0.1 ) + 0.05, 0.003 ] ] ) ] ) );
		return { skull: [], face: [ { form: { kind: 'joined', of: face } } ], trim, glass: [] };

	}
	// ---- a band round the head where the mask is tied on, and what sits on its crown
	trim.push( loft( [ [ 0, 0.665, - 0.012, 0.325, 0.342, 0.374 ], [ 0, 0.7, - 0.014, 0.326, 0.34, 0.375 ], [ 0, 0.735, - 0.018, 0.318, 0.328, 0.37 ] ], { cut: true } ) );
	if ( n.crest === 'knot' ) { trim.push( upright( [ [ 0, 0 ], ...twice( [ 0, 0.13 ], [ 0.03, 0.13 ] ), [ 0.045, 0.115 ], ...twice( [ 0.05, 0.1 ], [ 0.17, 0.115 ], [ 0.19, 0.125 ], [ 0.205, 0.115 ] ), [ 0.215, 0 ] ], [ 0, 0.95, - 0.05 ] ), limb( [ [ - 0.2, 1.055, - 0.05, 0.012 ], [ 0.2, 1.055, - 0.05, 0.012 ] ] ), ball( [ 0.2, 1.055, - 0.05 ], [ 0.045, 0.045, 0.045 ] ) ); skull.push( ball( [ 0, 1.15, - 0.05 ], [ 0.17, 0.1, 0.17 ] ) ); }
	if ( n.crest === 'spire' ) trim.push( upright( [ [ 0, 0 ], ...twice( [ 0, 0.12 ], [ 0.03, 0.12 ] ), [ 0.05, 0.05 ], [ 0.09, 0.04 ], [ 0.13, 0.062 ], [ 0.18, 0.04 ], [ 0.25, 0.014 ], [ 0.32, 0.004 ], [ 0.33, 0 ] ], [ 0, 0.96, - 0.04 ] ) );
	return { skull, face, trim, glass: [] };

}

/** A body along z with its back up. */
const ahead = ( line: readonly Station[], more: { square?: number; soft?: number; less?: boolean; cut?: boolean } = {} ): Placed => ( { form: { kind: 'lofted', side: [ - 1, 0, 0 ], square: more.square ?? 2, ends: more.cut ? [ 'cut', 'cut' ] : [ 'round', 'round' ], line }, soft: more.soft ?? 0, less: more.less } );

/** A helmet on nobody: a ribbed bowl with a brim, a guard before mouth and chin, and between the two only dark. */
function helmOf( { horns, spike = 0.34, worn }: { horns?: boolean; spike?: number; /** for somebody to put on: with nothing in it */ worn?: boolean } = {} ): HeadParts {

	const bowl: Placed[] = [
		upright( [ ...twice( [ 0, 0.4 ], [ 0.05, 0.405 ] ), [ 0.18, 0.39 ], [ 0.33, 0.335 ], [ 0.45, 0.235 ], [ 0.53, 0.11 ], [ 0.55, 0.0 ], [ 0.535, 0.0 ], [ 0.515, 0.107 ], [ 0.438, 0.222 ], [ 0.322, 0.318 ], [ 0.176, 0.374 ], ...twice( [ 0, 0.385 ] ) ], [ 0, 0.55, - 0.03 ], { ribs: { count: 8, deep: 0.009 }, hollow: true } ),
		// ( the cheeks: plates that hang from the bowl before the ears )
		...both( ( e ) => [ { form: { kind: 'joined', soft: 0.006, of: [ loft( [ [ e * 0.355, 0.56, 0.05, 0.022, 0.16, 0.15 ], [ e * 0.355, 0.36, 0.06, 0.022, 0.16, 0.13 ], [ e * 0.32, 0.16, 0.09, 0.02, 0.12, 0.09 ], [ e * 0.27, 0.03, 0.12, 0.018, 0.06, 0.05 ] ], { square: 4 } ), limb( [ [ e * 0.385, 0.47, 0.05, 0.016 ], [ e * 0.385, 0.34, 0.06, 0.016 ], [ e * 0.35, 0.18, 0.09, 0.012 ] ], 0.02 ) ] } } ] ),
	];
	const face: Placed[] = [
		// ( the lower face, shut, drawn forward to a ridge, with slits to breathe through )
		{ form: { kind: 'joined', of: [ loft( [ [ 0, - 0.02, 0.1, 0.17, 0.2, 0.1 ], [ 0, 0.12, 0.08, 0.26, 0.31, 0.1 ], [ 0, 0.27, 0.06, 0.315, 0.37, 0.1 ], [ 0, 0.385, 0.06, 0.32, 0.35, 0.1 ] ], { square: 1.75, cut: true } ), loft( [ [ 0, - 0.2, 0.08, 0.14, 0.17, 0.12 ], [ 0, 0.12, 0.05, 0.235, 0.29, 0.1 ], [ 0, 0.27, 0.03, 0.29, 0.35, 0.1 ], [ 0, 0.6, 0.03, 0.29, 0.33, 0.1 ] ], { square: 1.75, less: true } ), { ...block( [ 0, 0.2, - 0.42 ], [ 1.2, 1.2, 1 ] ), less: true }, ...both( ( e ) => [ 0, 1, 2 ].map( ( k ): Placed => limb( [ [ e * ( 0.05 + 0.045 * k ), 0.23 - 0.012 * k, 0.6, 0.0085 ], [ e * ( 0.05 + 0.045 * k ), 0.12 - 0.012 * k, 0.6, 0.0085 ] ], 0.001 ) ) ).map( ( p ): Placed => ( { ...p, less: true, form: p.form.kind === 'limb' ? { kind: 'limb', line: p.form.line, flat: 40 } : p.form } ) ) ] } },
	];
	const trim: Placed[] = [
		upright( [ ...twice( [ - 0.035, 0.395 ], [ - 0.035, 0.425 ], [ 0.045, 0.425 ], [ 0.045, 0.395 ] ), ...twice( [ - 0.035, 0.395 ] ) ], [ 0, 0.55, - 0.03 ], { hollow: true } ),
		// ( the brim over the eyes, pointed like a leaf in its middle )
		loft( [ [ 0, 0.545, 0.33, 0.29, 0.1, 0.1 ], [ 0, 0.6, 0.31, 0.27, 0.085, 0.1 ], [ 0, 0.66, 0.29, 0.17, 0.075, 0.1 ], [ 0, 0.76, 0.24, 0.05, 0.07, 0.1 ] ], { square: 2.2, soft: 0.01 } ),
		upright( [ [ 0, 0 ], ...twice( [ 0, 0.11 ], [ 0.025, 0.11 ] ), [ 0.045, 0.06 ], [ 0.08, 0.05 ], [ 0.12, 0.07 ], [ 0.16, 0.045 ], [ 0.6 * spike, 0.022 ], [ spike, 0.004 ], [ spike + 0.01, 0 ] ], [ 0, 1.08, - 0.03 ] ),
	];
	if ( horns ) trim.push( ...both( ( e ) => [ limb( [ [ e * 0.3, 0.78, 0.08, 0.06 ], [ e * 0.5, 0.86, 0.1, 0.05 ], [ e * 0.63, 1.04, 0.09, 0.034 ], [ e * 0.62, 1.26, 0.04, 0.008 ] ] ), ball( [ e * 0.31, 0.78, 0.08 ], [ 0.17, 0.17, 0.17 ] ) ] ) );
	return { skull: worn ? [] : [ loft( larger( EGG, - 0.02 ) ) ], face: [ ...face, ...bowl ], trim, glass: [] };

}

/** A lantern of stone for a head: a cap with turned-up corners on a chamber that is open to all sides, a stone in it. */
function lanternOf(): HeadParts {

	const square = ( y: number, high: number, wide: number ): Placed => block( [ 0, y, 0 ], [ wide, high, wide ] );
	const cap: Placed = { form: { kind: 'joined', soft: 0.01, of: [ loft( [ [ 0, 0.68, 0, 0.5, 0.5 ], [ 0, 0.745, 0, 0.49, 0.49 ], [ 0, 0.8, 0, 0.36, 0.36 ], [ 0, 0.9, 0, 0.22, 0.22 ], [ 0, 1.0, 0, 0.13, 0.13 ] ], { square: 7, cut: true } ), ...( [ [ 1, 1 ], [ 1, - 1 ], [ - 1, 1 ], [ - 1, - 1 ] ] as const ).map( ( [ a, b ] ) => limb( [ [ 0.12 * a, 0.98, 0.12 * b, 0.034 ], [ 0.3 * a, 0.83, 0.3 * b, 0.036 ], [ 0.46 * a, 0.755, 0.46 * b, 0.042 ], [ 0.56 * a, 0.79, 0.56 * b, 0.028 ] ], 0.02 ) ) ] } };
	const hole = ( turn: number ): Placed => ( { form: { kind: 'sawn', thick: 0.5, line: [ [ - 0.17, 0.2 ], [ - 0.17, 0.2 ], [ 0.17, 0.2 ], [ 0.17, 0.2 ], [ 0.17, 0.46 ], [ 0.1, 0.56 ], [ 0, 0.6 ], [ - 0.1, 0.56 ], [ - 0.17, 0.46 ] ] }, turn: [ 0, turn, 0 ], at: [ 0.4 * Math.sin( turn ), 0, 0.4 * Math.cos( turn ) ], less: true } );
	return {
		skull: [ { form: { kind: 'joined', of: [ square( 0.4, 0.56, 0.66 ), { ...square( 0.4, 0.46, 0.44 ), less: true }, ...[ 0, 1, 2, 3 ].map( ( k ) => hole( k * Math.PI / 2 ) ) ] } }, square( 0.09, 0.12, 0.8 ), square( 0.0, 0.1, 0.62 ) ],
		face: [ cap ], trim: [ upright( [ [ 0, 0 ], ...twice( [ 0, 0.15 ], [ 0.04, 0.15 ] ), [ 0.06, 0.08 ], [ 0.12, 0.12 ], [ 0.19, 0.09 ], [ 0.27, 0.0 ] ], [ 0, 0.99, 0 ] ) ],
		glass: [ upright( [ [ - 0.2, 0 ], [ - 0.17, 0.06 ], ...twice( [ - 0.1, 0.12 ], [ 0.06, 0.12 ], [ 0.2, 0.0 ] ) ], [ 0, 0.36, 0 ] ) ],
	};

}

/** A smooth case with a glass before its eyes, a drum over each ear. */
function visorOf( { slim = 1 }: { slim?: number } = {} ): HeadParts {

	const egg: Station[] = [ [ 0, - 0.036, 0.062, 0.006, 0.007, 0.005 ], [ 0, - 0.031, 0.062, 0.05, 0.058, 0.04 ], [ 0, - 0.017, 0.062, 0.102, 0.118, 0.08 ], [ 0, 0.015, 0.06, 0.155, 0.178, 0.123 ], [ 0, 0.14, 0.05, 0.235, 0.27, 0.19 ], [ 0, 0.36, 0.02, 0.29, 0.33, 0.31 ], [ 0, 0.58, 0, 0.31, 0.34, 0.36 ], [ 0, 0.78, - 0.02, 0.29, 0.3, 0.34 ], [ 0, 0.92, - 0.03, 0.195, 0.205, 0.235 ], [ 0, 0.968, - 0.03, 0.128, 0.136, 0.156 ], [ 0, 0.991, - 0.03, 0.066, 0.07, 0.08 ], [ 0, 1, - 0.03, 0.008, 0.008, 0.01 ] ].map( ( [ x, y, z, w, f, b ] ) => [ x, y, z, slim * w, f, b ] );
	const window: Placed = { form: { kind: 'sawn', thick: 1.2, line: [ [ - 0.235, 0.36 ], [ - 0.12, 0.3 ], [ 0.12, 0.3 ], [ 0.235, 0.36 ], [ 0.27, 0.52 ], [ 0.225, 0.64 ], [ 0.1, 0.68 ], [ - 0.1, 0.68 ], [ - 0.225, 0.64 ], [ - 0.27, 0.52 ] ] }, at: [ 0, 0, 0.66 ], less: true, soft: 0.006 }, glass = loft( larger( egg, - 0.014 ), {} );
	const round = ( e: 1 | - 1, line: readonly Point[] ): Placed => ( { form: { kind: 'turned', line: e > 0 ? line : line.map( ( [ a, b ] ): Point => [ - a, b ] ) }, at: [ e * 0.285 * slim, 0.47, - 0.03 ] } );
	return {
		skull: [ { form: { kind: 'joined', of: [ loft( larger( egg, - 0.03 ), {} ) ] } }, ...both( ( e ) => [ round( e, [ [ - 0.06, 0 ], ...twice( [ - 0.06, 0.135 ], [ 0.045, 0.135 ], [ 0.045, 0.1 ], [ 0.03, 0.1 ] ), [ 0.03, 0 ] ] ) ] ) ],
		face: [ { form: { kind: 'joined', of: [ loft( egg ), window, { ...loft( larger( egg, - 0.032 ) ), less: true }, limb( [ [ 0, 0.99, 0.1, 0.004 ], [ 0, 0.99, - 0.6, 0.004 ] ], 0, { less: true } ),
			// ( where its lower jaw and the shell of its skull are put together )
			...both( ( e ) => [ limb( [ [ e * 0.17, 0.0, 0.36, 0.0055 ], [ e * 0.215, 0.3, 0.3, 0.0055 ] ], 0.001, { less: true } ), limb( [ [ e * 0.33, 0.6, 0.05, 0.006 ], [ e * 0.3, 0.78, - 0.02, 0.006 ], [ e * 0.2, 0.935, - 0.04, 0.006 ], [ 0, 1.0, - 0.045, 0.006 ] ], 0.001, { less: true } ) ] ) ] } } ],
		trim: both( ( e ) => [ round( e, [ [ 0.03, 0 ], ...twice( [ 0.03, 0.085 ], [ 0.055, 0.085 ] ), [ 0.064, 0.06 ], ...twice( [ 0.064, 0.03 ], [ 0.05, 0.026 ] ), [ 0.05, 0 ] ] ) ] ), glass: [ glass ],
	};

}

/** What sees for a machine that needs no face: a low case with its corners off, two lenses in its front and a strip of glass over them, from the joint of its neck ahead. */
function eyesOf(): HeadParts {

	const case_ = ( by: number, more: { less?: boolean } = {} ): Placed => ahead( [ [ 0, 0.02, - 0.12, 0.3 + by, 0.2 + by, 0.2 + by ], [ 0, 0.02, 0.1, 0.42 + by, 0.27 + by, 0.25 + by ], [ 0, 0.0, 0.6, 0.44 + by, 0.25 + by, 0.25 + by ], [ 0, - 0.02, 0.98, 0.38 + by, 0.18 + by, 0.2 + by ] ], { square: 5, cut: true, ...more } ), eye = ( e: 1 | - 1, line: readonly Point[] ): Placed => ( { form: { kind: 'joined', of: [ { form: { kind: 'turned', line }, turn: [ 0, - Math.PI / 2, 0 ] } ] }, at: [ e * 0.2, - 0.05, 0.98 ] } ), strip = ( by: number, deep: number ): Placed => ( { form: { kind: 'box', size: [ 0.62 + by, 0.07 + by, deep ] }, at: [ 0, 0.115, 0.98 ], soft: 0.01 } );
	return {
		skull: [ { form: { kind: 'joined', of: [ case_( 0 ), { ...strip( 0.01, 0.12 ), less: true }, ...both( ( e ) => [ { ...eye( e, [ [ - 0.14, 0 ], ...twice( [ - 0.14, 0.095 ], [ 0.1, 0.095 ] ), [ 0.1, 0 ] ] ), less: true } ] ) ] } } ],
		trim: both( ( e ) => [ eye( e, [ [ - 0.12, 0 ], ...twice( [ - 0.12, 0.092 ], [ 0.03, 0.092 ], [ 0.03, 0.074 ], [ - 0.03, 0.056 ] ), [ - 0.03, 0 ] ] ) ] ), glass: [ strip( 0, 0.04 ), ...both( ( e ) => [ eye( e, [ [ - 0.05, 0 ], ...twice( [ - 0.05, 0.057 ] ), [ - 0.02, 0.052 ], [ 0.002, 0.03 ], [ 0.008, 0 ] ] ) ] ) ], face: [],
	};

}

/** The head of a hunting beast put together from plates, looking ahead from the joint of its neck, 1 long to its nose; its jaw by itself, from its own joint. */
function houndOf( { ears = 'pricked', snout = 1, horns = false }: { ears?: 'pricked' | 'round'; snout?: number; /** two that run back, each with a branch, and a barbel on each side of the nose */ horns?: boolean } = {} ): HeadParts & { jaw: Placed[]; teeth: Placed[]; lower: Placed[] } {

	const s = snout, z = ( v: number ) => v < 0.45 ? v : 0.45 + ( v - 0.45 ) * s, w = 1.12 - 0.12 * s;
	const skull: Placed[] = [
		ahead( [ [ 0, 0.02, - 0.06, 0.17, 0.15, 0.16 ], [ 0, 0.05, 0.12, 0.25, 0.2, 0.2 ], [ 0, 0.04, 0.33, 0.245, 0.185, 0.17 ], [ 0, - 0.01, z( 0.5 ), 0.165 * w, 0.13, 0.1 ], [ 0, - 0.045, z( 0.76 ), 0.115 * w, 0.105, 0.07 ], [ 0, - 0.07, z( 0.98 ), 0.09 * w, 0.085, 0.05 ] ], { square: 2.5 } ),
		// ( the bridge of the nose, a plate of its own, and the nose )
		ahead( [ [ 0, 0.15, 0.32, 0.06, 0.075, 0.1 ], [ 0, 0.09, z( 0.5 ), 0.05, 0.06, 0.1 ], [ 0, 0.025, z( 0.92 ), 0.045, 0.045, 0.1 ] ], { square: 3, soft: 0.004 } ), ball( [ 0, 0.0, z( 1.0 ) ], [ 0.115, 0.085, 0.09 ], 0.01 ), ...both( ( e ) => [ ball( [ e * 0.04, 0.0, z( 1.035 ) ], [ 0.03, 0.032, 0.04 ], 0.006, { less: true } ),
			// ( hollows for the eyes, brows that shut them in from above )
			ball( [ e * 0.2, 0.095, 0.36 ], [ 0.13, 0.12, 0.2 ], 0.02, { less: true } ), limb( [ [ e * 0.05, 0.165, 0.46, 0.022 ], [ e * 0.15, 0.195, 0.4, 0.036 ], [ e * 0.245, 0.165, 0.27, 0.03 ], [ e * 0.28, 0.09, 0.12, 0.014 ] ], 0.012 ), limb( [ [ e * 0.1, 0.03, z( 0.52 ), 0.018 ], [ e * 0.2, 0.035, 0.36, 0.024 ], [ e * 0.265, 0.03, 0.2, 0.03 ] ], 0.014 ) ] ),
	];
	const ear = ( e: 1 | - 1 ): Placed[] => ears === 'pricked' ? [ { form: { kind: 'joined', soft: 0.01, of: [ loft( [ [ 0, - 0.05, 0, 0.085, 0.045, 0.03 ], [ 0, 0.08, 0, 0.1, 0.05, 0.03 ], [ 0, 0.23, 0, 0.055, 0.035, 0.022 ], [ 0, 0.36, 0, 0.008, 0.01 ] ] ), { ...loft( [ [ 0, 0.0, 0.05, 0.05, 0.035, 0.02 ], [ 0, 0.09, 0.05, 0.062, 0.03, 0.02 ], [ 0, 0.22, 0.036, 0.028, 0.02, 0.015 ], [ 0, 0.28, 0.026, 0.006, 0.01 ] ] ), less: true } ] }, at: [ e * 0.155, 0.19, 0.02 ], turn: [ - 0.28, 0.35 * e, - 0.26 * e ] } ] : [ { form: { kind: 'joined', soft: 0.01, of: [ ball( [ 0, 0.05, 0 ], [ 0.2, 0.22, 0.07 ] ), ball( [ 0, 0.055, 0.035 ], [ 0.13, 0.15, 0.05 ], 0.01, { less: true } ) ] }, at: [ e * 0.18, 0.19, 0.02 ], turn: [ - 0.2, 0.4 * e, - 0.5 * e ] } ];
	const tooth = ( at: Vec, long: number, r: number ): Placed => limb( [ [ at[ 0 ], at[ 1 ], at[ 2 ], r ], [ at[ 0 ], at[ 1 ] - 0.6 * long, at[ 2 ] + 0.01, 0.7 * r ], [ at[ 0 ], at[ 1 ] - long, at[ 2 ] - 0.005, 0.12 * r ] ] ), row = ( y: number, e: number, up: boolean ): Placed[] => [ 0, 1, 2, 3 ].map( ( k ) => { const q = z( 0.84 - 0.1 * k ); return tooth( [ e * ( 0.07 + 0.017 * k ) * w, y, q ], ( up ? - 1 : 1 ) * 0.04, 0.015 ); } );
	const J = 0.2, jaw: Placed[] = [ ahead( [ [ 0, - 0.03, - 0.02, 0.18, 0.05, 0.08 ], [ 0, - 0.07, z( 0.45 ) - J, 0.135 * w, 0.03, 0.075 ], [ 0, - 0.105, z( 0.76 ) - J, 0.09 * w, 0.025, 0.06 ], [ 0, - 0.12, z( 0.94 ) - J, 0.072 * w, 0.025, 0.05 ] ], { square: 2.6 } ), ahead( [ [ 0, 0.02, 0.05, 0.1, 0.03 ], [ 0, - 0.02, z( 0.5 ) - J, 0.085 * w, 0.03 ], [ 0, - 0.065, z( 0.88 ) - J, 0.045 * w, 0.03 ] ], { less: true, soft: 0.01 } ) ];
	return {
		skull, jaw, face: both( ear ), trim: both( ( e ) => [ ...horns ? [ limb( [ [ e * 0.1, 0.2, 0.12, 0.036 ], [ e * 0.17, 0.36, - 0.08, 0.034 ], [ e * 0.22, 0.44, - 0.34, 0.027 ], [ e * 0.27, 0.56, - 0.56, 0.008 ] ] ), limb( [ [ e * 0.185, 0.385, - 0.14, 0.024 ], [ e * 0.24, 0.52, - 0.13, 0.018 ], [ e * 0.27, 0.64, - 0.2, 0.005 ] ], 0.012 ), limb( [ [ e * 0.07, - 0.02, z( 0.98 ), 0.012 ], [ e * 0.17, 0.05, z( 1.1 ), 0.011 ], [ e * 0.3, 0.0, z( 1.05 ), 0.009 ], [ e * 0.4, 0.09, z( 0.86 ), 0.003 ] ] ) ] : [], { form: { kind: 'turned', line: ( [ [ - 0.05, 0 ], ...twice( [ - 0.05, 0.1 ], [ 0.02, 0.1 ], [ 0.035, 0.085 ], [ 0.035, 0.05 ], [ 0.022, 0.045 ] ), [ 0.022, 0.0 ] ] as Point[] ).map( ( [ a, b ] ): Point => [ e * a, b ] ) }, at: [ e * 0.2, - 0.1, J ] } ] ), glass: both( ( e ) => [ ball( [ e * 0.168, 0.09, 0.375 ], [ 0.085, 0.075, 0.1 ] ) ] ),
		teeth: both( ( e ) => [ tooth( [ e * 0.066 * w, - 0.1, z( 0.93 ) ], 0.12, 0.023 ), ...row( - 0.1, e, false ) ] ), lower: both( ( e ) => [ tooth( [ e * 0.058 * w, - 0.1, z( 0.88 ) - J ], - 0.1, 0.02 ), ...row( - 0.07, e, true ).map( ( p ): Placed => ( { form: { kind: 'joined', of: [ p ] }, at: [ 0, - 0.01, - J - 0.03 ] } ) ) ] ),
	};

}

/** A bird's: a skull no larger than its eyes ask, a beak hooked or straight, 1 long to its tip. */
function beakedOf( { hooked = true, crest = 5 }: { hooked?: boolean; crest?: number } = {} ): HeadParts {

	return {
		skull: [ ahead( [ [ 0, - 0.02, - 0.12, 0.15, 0.13, 0.15 ], [ 0, 0.02, 0.1, 0.21, 0.19, 0.19 ], [ 0, 0.01, 0.3, 0.18, 0.15, 0.15 ], [ 0, - 0.02, 0.46, 0.1, 0.09, 0.09 ] ] ), ...both( ( e ) => [ limb( [ [ e * 0.08, 0.1, 0.42, 0.018 ], [ e * 0.17, 0.12, 0.3, 0.03 ], [ e * 0.2, 0.09, 0.14, 0.018 ] ], 0.012 ) ] ) ],
		trim: [ ahead( [ [ 0, 0.005, 0.38, 0.1, 0.09, 0.035 ], [ 0, 0.0, 0.58, 0.07, 0.075, 0.03 ], [ 0, - 0.03, 0.82, 0.036, 0.05, 0.026 ], [ 0, hooked ? - 0.09 : - 0.05, 0.98, 0.01, 0.018, 0.016 ], ...hooked ? [ [ 0, - 0.15, 0.985, 0.004, 0.006, 0.006 ] as Station ] : [] ], { square: 1.8 } ), ahead( [ [ 0, - 0.055, 0.36, 0.085, 0.012, 0.05 ], [ 0, - 0.055, 0.58, 0.055, 0.01, 0.042 ], [ 0, - 0.065, 0.84, 0.016, 0.008, 0.016 ] ], { square: 1.8 } ) ],
		face: Array.from( { length: crest }, ( _, k ): Placed => limb( [ [ 0, 0.15 - 0.012 * k, 0.12 - 0.07 * k, 0.022 ], [ 0, 0.26 - 0.015 * k, - 0.04 - 0.1 * k, 0.018 ], [ 0, 0.4 - 0.05 * k, - 0.2 - 0.13 * k, 0.02 ], [ 0, 0.47 - 0.06 * k, - 0.27 - 0.14 * k, 0.006 ] ] ) ),
		glass: both( ( e ) => [ ball( [ e * 0.17, 0.055, 0.27 ], [ 0.07, 0.085, 0.085 ] ) ] ),
	};

}
