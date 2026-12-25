// The animals that guard a Chinese house, modelled: the lion at the gate, the small one on a drum stone,
// the file of beasts on a palace's ridge, the dragon that bites the ridge's end.
//
// Each is lumps and limbs run into one another, as a carver leaves them, with what is cut into the face
// on top: curls, brows, scales. It looks toward z and stands on y = 0; its size is its height.
import { type Carving, type Placed, type Point, type Stroke, type Vec, curl, disc, laid, scroll } from '../../../render/building.ts';

type At = readonly [ x: number, y: number, z: number, radius: number ];

const ball = ( at: Vec, size: Vec, more: Partial<Placed> = {} ): Placed => ( { form: { kind: 'ball', size }, at, ...more } );
const limb = ( line: readonly At[], more: Partial<Placed> = {}, flat = 1 ): Placed => ( { form: { kind: 'limb', line, flat }, ...more } );
/** On the left side and on the right. */
const both = ( of: ( e: 1 | - 1 ) => Placed[] ): Placed[] => [ ...of( 1 ), ...of( - 1 ) ];
/** How something is turned so that its front looks along `n`. */
const facing = ( [ x, y, z ]: Vec ): Vec => { const l = Math.hypot( x, y, z ); return [ - Math.asin( y / l ), Math.atan2( x, z ), 0 ]; };

/** A curl of the mane, wound like a snail, that looks along `n`. */
const snail = ( r: number ): Carving[] => [ { on: 'front', of: [ { line: scroll( 0, 0, 0.8 * r, 0.12 * r, 0.6, 1.7 ), wide: 0.12 * r, high: 0.2 * r, cut: true, swell: 'crest' } ] } ];
export const curled = ( at: Vec, n: Vec, r: number, soft = 0.12 * r ): Placed => ball( at, [ 2 * r, 2 * r, 1.7 * r ], { turn: facing( n ), carved: snail( r ), soft } );

/** Everything as large as `size` and put at `at`. */
export function sized( of: readonly Placed[], size: number, at: Vec = [ 0, 0, 0 ] ): Placed[] {

	const p2 = ( [ x, y ]: readonly [ number, number ] ): Point => [ x * size, y * size ], stroke = ( s: Stroke ): Stroke => ( { ...laid( [ s ], { size } )[ 0 ] } );
	return of.map( ( p ): Placed => {

		const f = p.form, form: Placed[ 'form' ] = f.kind === 'ball' || f.kind === 'box' ? { ...f, size: f.size.map( ( v ) => v * size ) as Vec } : f.kind === 'limb' ? { ...f, line: f.line.map( ( q ): At => [ q[ 0 ] * size, q[ 1 ] * size, q[ 2 ] * size, q[ 3 ] * size ] ) } : f.kind === 'sawn' ? { ...f, line: f.line.map( p2 ), thick: f.thick * size, holes: f.holes?.map( ( h ) => h.map( p2 ) ) } : f.kind === 'turned' ? { ...f, line: f.line.map( p2 ) } : f;
		return { ...p, form, at: ( p.at ?? [ 0, 0, 0 ] ).map( ( v, k ) => v * size + at[ k ] ) as Vec, soft: p.soft === undefined ? undefined : p.soft * size, carved: p.carved?.map( ( c ) => ( { ...c, of: c.of.map( stroke ), every: c.every === undefined ? undefined : c.every * size } ) ) };

	} );

}

/** A foot with four toes and their claws, its heel at `at`, pointing along z. */
const paw = ( [ x, y, z ]: Vec, s: number ): Placed[] => [
	ball( [ x, y + 0.42 * s, z + 0.1 * s ], [ 1.15 * s, 0.86 * s, 1.5 * s ], { soft: 0.2 * s } ),
	...[ - 0.42, - 0.15, 0.15, 0.42 ].flatMap( ( k ): Placed[] => [ ball( [ x + k * s, y + 0.3 * s, z + ( 0.86 - 0.5 * Math.abs( k ) ) * s ], [ 0.34 * s, 0.56 * s, 0.6 * s ], { soft: 0.05 * s } ), limb( [ [ x + k * s, y + 0.3 * s, z + ( 1.08 - 0.5 * Math.abs( k ) ) * s, 0.075 * s ], [ x + k * 1.04 * s, y + 0.08 * s, z + ( 1.2 - 0.5 * Math.abs( k ) ) * s, 0.025 * s ] ], { soft: 0.02 * s } ) ] ),
];

/** The head of a lion as the masons know it: brows that curl, round eyes, a broad nose, an open mouth, the mane in rows of snails. Its middle at 0, about 1 high. */
export function lionHead( rows: ReadonlyArray<readonly [ up: number, count: number, from: number, size: number ]> ): Placed[] {

	const R: Vec = [ 0.5, 0.48, 0.47 ], out: Placed[] = [
		ball( [ 0, 0, 0 ], [ 0.94, 0.9, 0.86 ] ),
		// the cheeks and the two halves of the muzzle, the chin under them
		...both( ( e ) => [ ball( [ e * 0.27, - 0.1, 0.27 ], [ 0.36, 0.36, 0.34 ], { soft: 0.06 } ), ball( [ e * 0.135, - 0.09, 0.5 ], [ 0.33, 0.25, 0.3 ], { soft: 0.05 } ) ] ),
		ball( [ 0, - 0.36, 0.33 ], [ 0.5, 0.2, 0.44 ], { soft: 0.05 } ), limb( [ [ - 0.2, - 0.33, 0.42, 0.045 ], [ - 0.12, - 0.35, 0.53, 0.05 ], [ 0.12, - 0.35, 0.53, 0.05 ], [ 0.2, - 0.33, 0.42, 0.045 ] ], { soft: 0.03 } ),
		// (the mouth is hollowed out between them, then the tongue and the teeth put in)
		ball( [ 0, - 0.245, 0.45 ], [ 0.52, 0.13, 0.5 ], { less: true, soft: 0.02 } ),
	], late: Placed[] = [
		limb( [ [ 0, - 0.31, 0.25, 0.09 ], [ 0, - 0.285, 0.44, 0.075 ], [ 0, - 0.3, 0.53, 0.045 ] ], { soft: 0.02 }, 1 ),
		...[ - 0.16, - 0.096, - 0.032, 0.032, 0.096, 0.16 ].flatMap( ( x ): Placed[] => [ ball( [ x, - 0.2, 0.585 - 1.4 * x * x ], [ 0.058, 0.075, 0.05 ], { soft: 0.006 } ), ball( [ 0.9 * x, - 0.3, 0.545 - 1.5 * x * x ], [ 0.052, 0.06, 0.045 ], { soft: 0.006 } ) ] ),
		...both( ( e ) => [ limb( [ [ e * 0.215, - 0.17, 0.5, 0.032 ], [ e * 0.212, - 0.29, 0.51, 0.012 ] ], { soft: 0.01 } ), limb( [ [ e * 0.2, - 0.33, 0.47, 0.028 ], [ e * 0.2, - 0.23, 0.485, 0.01 ] ], { soft: 0.01 } ) ] ),
		// the nose, its wings and the ridge up to the brow
		ball( [ 0, 0.03, 0.62 ], [ 0.2, 0.15, 0.15 ], { soft: 0.03 } ), limb( [ [ 0, 0.06, 0.58, 0.06 ], [ 0, 0.17, 0.46, 0.06 ], [ 0, 0.26, 0.4, 0.07 ] ], { soft: 0.05 } ),
		...both( ( e ) => [
			ball( [ e * 0.105, 0.0, 0.595 ], [ 0.13, 0.12, 0.14 ], { soft: 0.025 } ), ball( [ e * 0.075, - 0.025, 0.675 ], [ 0.05, 0.05, 0.08 ], { less: true, soft: 0.01 } ),
			// the lip rolls up beside it and ends in a curl
			limb( [ [ e * 0.03, - 0.13, 0.63, 0.026 ], [ e * 0.15, - 0.155, 0.6, 0.03 ], [ e * 0.27, - 0.12, 0.5, 0.034 ], [ e * 0.34, - 0.2, 0.38, 0.034 ], [ e * 0.33, - 0.3, 0.33, 0.03 ] ], { soft: 0.015 } ),
			...[ [ 0.1, - 0.07, 0.61 ], [ 0.17, - 0.1, 0.58 ], [ 0.17, - 0.04, 0.565 ] ].map( ( [ x, y, z ] ) => ball( [ e * x, y, z ], [ 0.03, 0.03, 0.03 ], { less: true, soft: 0.006 } ) ),
			// the eye in its lids, the pupil drilled
			ball( [ e * 0.2, 0.15, 0.385 ], [ 0.27, 0.25, 0.2 ], { less: true, soft: 0.04 } ), ball( [ e * 0.2, 0.15, 0.385 ], [ 0.175, 0.17, 0.17 ], { turn: facing( [ e * 0.25, 0, 1 ] ), carved: [ { on: 'front', of: [ disc( 0, 0, 0.028, { high: 0.022, cut: true } ), { line: Array.from( { length: 13 }, ( _, k ): Point => [ 0.05 * Math.cos( k / 6 * Math.PI ), 0.05 * Math.sin( k / 6 * Math.PI ) ] ), wide: 0.006, high: 0.008, cut: true } ] } ], soft: 0.004 } ),
			limb( [ [ e * 0.09, 0.14, 0.45, 0.018 ], [ e * 0.14, 0.235, 0.44, 0.022 ], [ e * 0.23, 0.25, 0.41, 0.022 ], [ e * 0.31, 0.18, 0.35, 0.018 ], [ e * 0.34, 0.09, 0.31, 0.014 ] ], { soft: 0.012 } ), limb( [ [ e * 0.09, 0.13, 0.45, 0.014 ], [ e * 0.17, 0.06, 0.46, 0.017 ], [ e * 0.27, 0.075, 0.4, 0.016 ], [ e * 0.34, 0.09, 0.31, 0.012 ] ], { soft: 0.012 } ),
			// brows: three curls to a side, over a heavy ridge
			limb( [ [ e * 0.04, 0.25, 0.46, 0.055 ], [ e * 0.17, 0.32, 0.42, 0.06 ], [ e * 0.33, 0.29, 0.33, 0.055 ] ], { soft: 0.03 } ), curled( [ e * 0.095, 0.315, 0.45 ], [ e * 0.15, 0.35, 1 ], 0.066 ), curled( [ e * 0.215, 0.355, 0.4 ], [ e * 0.35, 0.4, 1 ], 0.066 ), curled( [ e * 0.33, 0.325, 0.33 ], [ e * 0.6, 0.35, 1 ], 0.062 ),
			// ears laid back, hollow
			ball( [ e * 0.45, 0.2, 0.13 ], [ 0.13, 0.25, 0.24 ], { turn: [ 0.35, e * 0.35, e * - 0.25 ], soft: 0.02 } ), ball( [ e * 0.5, 0.2, 0.17 ], [ 0.09, 0.15, 0.14 ], { turn: [ 0.35, e * 0.35, e * - 0.25 ], less: true, soft: 0.02 } ),
			// the beard
			curled( [ e * 0.09, - 0.47, 0.42 ], [ e * 0.2, - 0.35, 1 ], 0.075 ), curled( [ e * 0.23, - 0.45, 0.35 ], [ e * 0.6, - 0.35, 1 ], 0.075 ), curled( [ e * 0.35, - 0.38, 0.25 ], [ e, - 0.3, 0.9 ], 0.075 ),
		] ),
	];
	// (the mane goes round from ear to ear by the back, each row set between those of the last)
	rows.forEach( ( [ up, count, from, size ], row ) => {

		for ( let k = 0; k < count; k ++ ) {

			const a = from + ( 2 * Math.PI - 2 * from ) * ( k + ( row % 2 ? 0.5 : 0.25 ) ) / count, c = Math.cos( up ), n: Vec = [ Math.sin( a ) * c, Math.sin( up ), Math.cos( a ) * c ];
			late.push( curled( [ n[ 0 ] * R[ 0 ], n[ 1 ] * R[ 1 ], n[ 2 ] * R[ 2 ] ], n, size ) );

		}

	} );
	return [ ...out, ...late ];

}

const MANE = [ [ 1.42, 3, 0.1, 0.085 ], [ 1.0, 8, 0.55, 0.095 ], [ 0.58, 11, 0.95, 0.1 ], [ 0.14, 11, 1.2, 0.105 ], [ - 0.3, 11, 1.2, 0.108 ], [ - 0.74, 9, 1.0, 0.11 ] ] as const;

/** The lion of a gate, sitting, one forepaw on a ball: 1 high to the top of its head. */
export const LION: readonly Placed[] = ( () => {

	const head = sized( lionHead( MANE ), 0.36, [ 0, 0.81, 0.13 ] );
	return [
		// the trunk, the breast, the haunches and the back's line
		limb( [ [ 0, 0.2, - 0.17, 0.165 ], [ 0, 0.4, - 0.1, 0.165 ], [ 0, 0.58, 0.0, 0.15 ], [ 0, 0.72, 0.06, 0.13 ] ] ), ball( [ 0, 0.47, 0.07 ], [ 0.36, 0.38, 0.28 ] ),
		...both( ( e ) => [
			ball( [ e * 0.15, 0.17, - 0.1 ], [ 0.19, 0.33, 0.37 ], { turn: [ - 0.35, 0, 0 ], soft: 0.025 } ), limb( [ [ e * 0.18, 0.09, - 0.17, 0.05 ], [ e * 0.185, 0.055, 0.02, 0.05 ] ], { soft: 0.03 } ), ...paw( [ e * 0.185, 0, 0.05 ], 0.1 ),
			ball( [ e * 0.145, 0.5, 0.05 ], [ 0.15, 0.27, 0.2 ], { turn: [ 0.3, 0, 0 ], soft: 0.03 } ),
			// (curls on the shoulder and at the back of the knee)
			curled( [ e * 0.218, 0.5, 0.0 ], [ e, 0.1, 0 ], 0.036, 0.012 ), curled( [ e * 0.21, 0.45, - 0.035 ], [ e, 0, - 0.2 ], 0.03, 0.012 ), curled( [ e * 0.238, 0.2, - 0.16 ], [ e, 0.1, - 0.2 ], 0.034, 0.012 ), curled( [ e * 0.232, 0.145, - 0.21 ], [ e, 0, - 0.4 ], 0.028, 0.012 ),
		] ),
		limb( [ [ - 0.125, 0.5, 0.09, 0.075 ], [ - 0.13, 0.3, 0.165, 0.058 ], [ - 0.13, 0.08, 0.175, 0.052 ] ], { soft: 0.035 } ), ...paw( [ - 0.13, 0, 0.185 ], 0.115 ),
		limb( [ [ 0.125, 0.5, 0.09, 0.075 ], [ 0.14, 0.37, 0.185, 0.058 ], [ 0.145, 0.25, 0.2, 0.05 ] ], { soft: 0.035 } ), ...paw( [ 0.145, 0.185, 0.205 ], 0.11 ),
		// the ball, a net of ribbons over it
		ball( [ 0.15, 0.1, 0.235 ], [ 0.2, 0.2, 0.2 ], { soft: 0.004, turn: [ 0.3, 0.3, 0.2 ], carved: ( [ 'front', 'back' ] as const ).map( ( on ) => ( { on, of: [ - 2, - 1, 0, 1, 2 ].flatMap( ( k ): Stroke[] => [ { line: [ [ k * 0.036, - 0.1 ], [ k * 0.036, 0.1 ] ], wide: 0.0055, high: 0.006 }, { line: [ [ - 0.1, k * 0.036 ], [ 0.1, k * 0.036 ] ], wide: 0.0055, high: 0.006 } ] ) } ) ) } ),
		// the collar with its bell and two tassels
		limb( Array.from( { length: 17 }, ( _, k ): At => { const a = k / 8 * Math.PI; return [ 0.185 * Math.sin( a ), 0.615 - 0.055 * Math.cos( a ), 0.055 + 0.175 * Math.cos( a ), 0.017 ]; } ), { soft: 0.004 } ),
		ball( [ 0, 0.505, 0.235 ], [ 0.085, 0.085, 0.075 ], { soft: 0.004, carved: [ { on: 'front', of: [ { line: [ [ - 0.05, 0.004 ], [ 0.05, 0.004 ] ], wide: 0.005, high: 0.006 }, { line: [ [ 0, - 0.012 ], [ 0, - 0.04 ] ], wide: 0.005, high: 0.01, cut: true }, disc( 0, - 0.012, 0.007, { high: 0.01, cut: true } ) ] } ] } ),
		...both( ( e ) => [ ball( [ e * 0.105, 0.52, 0.2 ], [ 0.045, 0.04, 0.045 ], { soft: 0.004 } ), limb( [ [ e * 0.105, 0.5, 0.205, 0.018 ], [ e * 0.112, 0.43, 0.205, 0.026 ], [ e * 0.112, 0.415, 0.203, 0.024 ] ], { soft: 0.004 }, 0.7 ) ] ),
		// the tail, flat up the back in flames
		limb( [ [ 0, 0.08, - 0.31, 0.04 ], [ 0, 0.2, - 0.335, 0.045 ], [ 0, 0.36, - 0.29, 0.05 ] ], { soft: 0.02 } ), ...[ [ 0, 0.44, 0.05 ], [ 0.05, 0.38, 0.042 ], [ - 0.05, 0.38, 0.042 ], [ 0.055, 0.3, 0.036 ], [ - 0.055, 0.3, 0.036 ] ].map( ( [ x, y, r ] ) => curled( [ x, y, - 0.27 - 0.1 * ( 0.44 - y ) ], [ 0.6 * Math.sign( x ), 0.1, - 1 ], r, 0.01 ) ),
		...head,
	];

} )();

/** A small one lying down, its chin on its paws, for the top of something: `size` long, about its foot's middle. It looks along - x. */
export function crouching( size: number, at: Vec ): Placed[] {

	const head = sized( lionHead( [ [ 1.3, 4, 0.2, 0.12 ], [ 0.7, 8, 0.8, 0.14 ], [ 0.15, 8, 1.2, 0.14 ], [ - 0.4, 7, 1.2, 0.14 ] ] ), 0.42, [ 0, 0.27, 0.3 ] );
	const lying: Placed[] = [
		limb( [ [ 0, 0.16, - 0.32, 0.15 ], [ 0, 0.2, - 0.05, 0.15 ], [ 0, 0.22, 0.2, 0.15 ] ] ),
		...both( ( e ) => [ ball( [ e * 0.14, 0.12, - 0.28 ], [ 0.16, 0.28, 0.32 ], { soft: 0.03 } ), limb( [ [ e * 0.16, 0.05, - 0.2, 0.045 ], [ e * 0.17, 0.045, - 0.02, 0.045 ] ], { soft: 0.02 } ), limb( [ [ e * 0.14, 0.16, 0.18, 0.06 ], [ e * 0.17, 0.05, 0.28, 0.05 ], [ e * 0.16, 0.045, 0.46, 0.05 ] ], { soft: 0.02 } ), ...paw( [ e * 0.16, - 0.01, 0.46 ], 0.1 ) ] ),
		limb( [ [ 0, 0.14, - 0.46, 0.05 ], [ 0.08, 0.2, - 0.44, 0.06 ], [ 0.1, 0.27, - 0.36, 0.05 ] ], { soft: 0.02 } ), ...head,
	];
	return sideways( sized( lying, size ), - 1, at );

}

/** The head of a dragon in the round, looking along z: its neck at 0, about 1 long. */
export function dragonHead( { horns = true, mane = 5 }: { horns?: boolean; mane?: number } = {} ): Placed[] {

	return [
		ball( [ 0, 0.1, 0.12 ], [ 0.5, 0.48, 0.62 ] ), limb( [ [ 0, 0.12, 0.25, 0.2 ], [ 0, 0.07, 0.6, 0.15 ], [ 0, 0.09, 0.8, 0.125 ] ], { soft: 0.05 } ), limb( [ [ 0, - 0.12, 0.08, 0.17 ], [ 0, - 0.27, 0.42, 0.105 ], [ 0, - 0.25, 0.68, 0.075 ] ], { soft: 0.04 } ),
		ball( [ 0, - 0.12, 0.62 ], [ 0.27, 0.2, 0.74 ], { less: true, soft: 0.02 } ), limb( [ [ 0, - 0.17, 0.3, 0.06 ], [ 0, - 0.155, 0.58, 0.05 ], [ 0, - 0.09, 0.76, 0.03 ], [ 0, - 0.13, 0.86, 0.015 ] ], { soft: 0.01 } ),
		ball( [ 0, 0.19, 0.86 ], [ 0.25, 0.15, 0.17 ], { soft: 0.03 } ),
		...both( ( e ) => [
			// nostrils that curl over, the lips, the fangs and the teeth behind them
			curled( [ e * 0.1, 0.2, 0.9 ], [ e * 0.7, 0.35, 1 ], 0.075 ), limb( [ [ e * 0.03, 0.02, 0.92, 0.035 ], [ e * 0.12, - 0.005, 0.84, 0.038 ], [ e * 0.17, - 0.02, 0.6, 0.042 ], [ e * 0.2, - 0.05, 0.4, 0.04 ], [ e * 0.21, - 0.16, 0.28, 0.036 ] ], { soft: 0.02 } ),
			limb( [ [ e * 0.03, - 0.2, 0.75, 0.03 ], [ e * 0.095, - 0.2, 0.66, 0.032 ], [ e * 0.14, - 0.19, 0.45, 0.034 ], [ e * 0.19, - 0.17, 0.3, 0.034 ] ], { soft: 0.015 } ),
			limb( [ [ e * 0.105, 0.0, 0.8, 0.034 ], [ e * 0.115, - 0.09, 0.83, 0.022 ], [ e * 0.12, - 0.155, 0.83, 0.007 ] ], { soft: 0.006 } ), limb( [ [ e * 0.085, - 0.19, 0.68, 0.028 ], [ e * 0.09, - 0.1, 0.7, 0.018 ], [ e * 0.09, - 0.05, 0.7, 0.006 ] ], { soft: 0.006 } ),
			...[ 0.68, 0.58, 0.48, 0.38 ].flatMap( ( z ) => [ ball( [ e * ( 0.2 - 0.12 * z ), - 0.055, z ], [ 0.045, 0.09, 0.07 ], { soft: 0.004 } ), ball( [ e * ( 0.19 - 0.13 * z ), - 0.165, z - 0.03 ], [ 0.04, 0.07, 0.06 ], { soft: 0.004 } ) ] ),
			// the eye, bulging under a brow of flames
			ball( [ e * 0.185, 0.225, 0.39 ], [ 0.16, 0.16, 0.16 ], { soft: 0.006, turn: facing( [ e, 0.25, 0.75 ] ), carved: [ { on: 'front', of: [ disc( 0, 0, 0.026, { high: 0.02, cut: true } ) ] } ] } ),
			limb( [ [ e * 0.12, 0.2, 0.5, 0.022 ], [ e * 0.2, 0.31, 0.44, 0.032 ], [ e * 0.27, 0.29, 0.3, 0.03 ], [ e * 0.27, 0.2, 0.24, 0.022 ] ], { soft: 0.015 } ), limb( [ [ e * 0.12, 0.17, 0.49, 0.018 ], [ e * 0.22, 0.135, 0.42, 0.024 ], [ e * 0.27, 0.17, 0.3, 0.02 ] ], { soft: 0.012 } ),
			...[ [ 0.11, 0.33, 0.47, 0.1 ], [ 0.18, 0.36, 0.38, 0.13 ], [ 0.23, 0.35, 0.28, 0.15 ] ].map( ( [ x, y, z, l ] ) => limb( [ [ e * x, y - 0.04, z, 0.04 ], [ e * ( x + 0.02 ), y + 0.05, z - 0.4 * l, 0.036 ], [ e * ( x + 0.04 ), y + 0.09, z - l, 0.024 ], [ e * ( x + 0.02 ), y + 0.14, z - 1.25 * l, 0.01 ] ], { soft: 0.012 } ) ),
			// the ear, and the horn that forks
			ball( [ e * 0.3, 0.2, 0.08 ], [ 0.11, 0.17, 0.3 ], { turn: [ 0.5, e * - 0.5, 0 ], soft: 0.02 } ), ball( [ e * 0.335, 0.21, 0.1 ], [ 0.06, 0.09, 0.2 ], { turn: [ 0.5, e * - 0.5, 0 ], less: true, soft: 0.015 } ),
			...horns ? [ limb( [ [ e * 0.1, 0.3, 0.14, 0.055 ], [ e * 0.15, 0.5, - 0.04, 0.048 ], [ e * 0.19, 0.6, - 0.24, 0.04 ], [ e * 0.17, 0.76, - 0.38, 0.026 ], [ e * 0.12, 0.86, - 0.36, 0.01 ] ], { soft: 0.02 } ), limb( [ [ e * 0.165, 0.53, - 0.1, 0.035 ], [ e * 0.22, 0.68, - 0.08, 0.024 ], [ e * 0.21, 0.77, - 0.03, 0.008 ] ], { soft: 0.015 } ) ] : [],
			// the mane streams back from the cheek, each lock with a curl at its end; the beard comes forward
			...Array.from( { length: mane }, ( _, k ) => { const t = k / Math.max( 1, mane - 1 ), y = 0.2 - 0.46 * t, z = 0.08 + 0.12 * t; return limb( [ [ e * 0.21, y, z, 0.05 ], [ e * 0.3, y + 0.03 - 0.1 * t, z - 0.2, 0.052 ], [ e * 0.33, y + 0.1 - 0.22 * t, z - 0.4, 0.045 ], [ e * 0.3, y + 0.2 - 0.32 * t, z - 0.52, 0.032 ], [ e * 0.27, y + 0.23 - 0.28 * t, z - 0.45, 0.018 ] ], { soft: 0.018 } ); } ),
			...[ 0.2, 0.38, 0.55 ].map( ( z, k ) => limb( [ [ e * ( 0.12 - 0.02 * k ), - 0.3, z, 0.035 ], [ e * ( 0.13 - 0.02 * k ), - 0.42, z - 0.02, 0.034 ], [ e * 0.12, - 0.5, z + 0.05, 0.024 ], [ e * 0.1, - 0.49, z + 0.11, 0.01 ] ], { soft: 0.012 } ) ),
		] ),
	];

}

/** scales or feathers in rows, each over the root of the next, as an arc cut under each */
const scaled = ( wide: number, high: number, s: number, deep: number ): Stroke[] => {

	const out: Stroke[] = [];
	for ( let j = 0, y = - high / 2; y < high / 2; j ++, y += 0.62 * s ) for ( let x = - wide / 2 + ( j % 2 ) * s / 2; x < wide / 2; x += s ) out.push( { line: Array.from( { length: 7 }, ( _, k ): Point => { const a = Math.PI * ( 1 + k / 6 ); return [ x + 0.52 * s * Math.cos( a ), y + 0.62 * s * Math.sin( a ) ]; } ), wide: 0.075 * s, high: deep, cut: true, swell: 'crest' } );
	return out;

};

/** A beast that sits up on its haunches, its forelegs straight, for the ridge of a roof: 1 high with its head. */
function sitting( head: readonly Placed[], { scales = false, mane = true }: { scales?: boolean; mane?: boolean } = {} ): Placed[] {

	const hide: Carving[] | undefined = scales ? [ { on: 'far', of: scaled( 0.6, 0.6, 0.055, 0.008 ) }, { on: 'near', of: scaled( 0.6, 0.6, 0.055, 0.008 ) } ] : undefined;
	return [
		limb( [ [ 0, 0.17, - 0.2, 0.13 ], [ 0, 0.36, - 0.12, 0.125 ], [ 0, 0.55, - 0.01, 0.11 ], [ 0, 0.7, 0.04, 0.095 ] ], { carved: hide } ), ball( [ 0, 0.47, 0.035 ], [ 0.24, 0.34, 0.2 ] ),
		...both( ( e ) => [
			ball( [ e * 0.105, 0.16, - 0.11 ], [ 0.14, 0.29, 0.32 ], { turn: [ - 0.35, 0, 0 ], soft: 0.02 } ), limb( [ [ e * 0.125, 0.05, - 0.16, 0.035 ], [ e * 0.13, 0.04, 0.02, 0.036 ] ], { soft: 0.02 } ), ...paw( [ e * 0.13, 0, 0.03 ], 0.075 ),
			limb( [ [ e * 0.085, 0.5, 0.05, 0.065 ], [ e * 0.1, 0.3, 0.115, 0.045 ], [ e * 0.1, 0.06, 0.12, 0.038 ] ], { soft: 0.025 } ), ...paw( [ e * 0.1, 0, 0.125 ], 0.085 ),
			// (flames at the shoulder and the hip)
			...[ [ 0.13, 0.52, 0.0, 0.07 ], [ 0.13, 0.46, - 0.02, 0.06 ], [ 0.155, 0.22, - 0.2, 0.06 ] ].map( ( [ x, y, z, l ] ) => limb( [ [ e * x, y, z, 0.022 ], [ e * ( x + 0.012 ), y + 0.4 * l, z - 0.7 * l, 0.017 ], [ e * x, y + 1.1 * l, z - 1.1 * l, 0.006 ] ], { soft: 0.006 } ) ),
		] ),
		...mane ? [ 0, 1, 2, 3, 4 ].map( ( k ) => limb( [ [ 0, 0.28 + 0.1 * k, - 0.25 + 0.055 * k, 0.03 ], [ 0, 0.34 + 0.1 * k, - 0.31 + 0.055 * k, 0.024 ], [ 0, 0.4 + 0.1 * k, - 0.32 + 0.055 * k, 0.008 ] ], { soft: 0.01 } ) ) : [],
		limb( [ [ 0, 0.1, - 0.31, 0.035 ], [ 0, 0.24, - 0.36, 0.04 ], [ 0, 0.4, - 0.37, 0.036 ], [ 0, 0.5, - 0.42, 0.01 ] ], { soft: 0.015 } ),
		...head,
	];

}

/** A horse's head on its arched neck, its mane cut short. */
const HORSE: Placed[] = [
	limb( [ [ 0, 0.62, 0.02, 0.1 ], [ 0, 0.78, 0.05, 0.08 ], [ 0, 0.9, 0.1, 0.07 ] ] ), limb( [ [ 0, 0.91, 0.12, 0.068 ], [ 0, 0.86, 0.24, 0.05 ], [ 0, 0.8, 0.33, 0.042 ] ], { soft: 0.02 } ),
	...both( ( e ) => [ ball( [ e * 0.045, 0.905, 0.165 ], [ 0.034, 0.034, 0.034 ], { soft: 0.004 } ), ball( [ e * 0.026, 0.82, 0.355 ], [ 0.026, 0.024, 0.03 ], { less: true, soft: 0.005 } ), limb( [ [ e * 0.035, 0.96, 0.09, 0.022 ], [ e * 0.045, 1.02, 0.09, 0.016 ], [ e * 0.04, 1.06, 0.1, 0.005 ] ], { soft: 0.008 } ), ball( [ e * 0.05, 0.86, 0.13 ], [ 0.04, 0.09, 0.1 ], { soft: 0.015 } ) ] ),
	limb( [ [ 0, 0.778, 0.345, 0.018 ], [ 0, 0.775, 0.26, 0.02 ] ], { less: true, soft: 0.004 }, 1 ),
	...Array.from( { length: 7 }, ( _, k ) => limb( [ [ 0, 0.63 + 0.05 * k, - 0.07 + 0.014 * k, 0.026 ], [ 0, 0.65 + 0.05 * k, - 0.115 + 0.016 * k, 0.018 ], [ 0, 0.63 + 0.05 * k, - 0.14 + 0.016 * k, 0.007 ] ], { soft: 0.006 } ) ),
];

/** A phoenix that sits as a hen does, its tail up behind it. */
export const PHOENIX: readonly Placed[] = [
	limb( [ [ 0, 0.3, - 0.12, 0.13 ], [ 0, 0.36, 0.04, 0.15 ], [ 0, 0.52, 0.1, 0.095 ], [ 0, 0.68, 0.08, 0.062 ], [ 0, 0.8, 0.1, 0.055 ] ], { carved: [ { on: 'far', of: scaled( 0.7, 0.8, 0.05, 0.007 ) }, { on: 'near', of: scaled( 0.7, 0.8, 0.05, 0.007 ) } ] } ),
	ball( [ 0, 0.855, 0.125 ], [ 0.115, 0.115, 0.14 ], { soft: 0.02 } ), limb( [ [ 0, 0.855, 0.18, 0.026 ], [ 0, 0.84, 0.24, 0.018 ], [ 0, 0.8, 0.27, 0.005 ] ], { soft: 0.008 } ), ...both( ( e ) => [ ball( [ e * 0.048, 0.87, 0.15 ], [ 0.026, 0.028, 0.03 ], { soft: 0.003 } ), limb( [ [ e * 0.015, 0.79, 0.18, 0.018 ], [ e * 0.018, 0.755, 0.185, 0.012 ] ], { soft: 0.005 } ) ] ),
	...[ 0, 1, 2 ].map( ( k ) => limb( [ [ 0, 0.905, 0.13 - 0.03 * k, 0.018 ], [ 0, 0.975 - 0.012 * k, 0.11 - 0.05 * k, 0.017 ], [ 0, 1.0 - 0.02 * k, 0.07 - 0.06 * k, 0.007 ] ], { soft: 0.005 } ) ),
	...both( ( e ) => [
		// (the wing: long feathers under two rows of short ones)
		...[ 0, 1, 2, 3, 4 ].map( ( k ) => limb( [ [ e * 0.135, 0.45 - 0.035 * k, 0.08, 0.026 ], [ e * ( 0.15 - 0.006 * k ), 0.42 - 0.042 * k, - 0.1, 0.027 ], [ e * ( 0.125 - 0.008 * k ), 0.45 - 0.05 * k, - 0.27 + 0.02 * k, 0.012 ] ], { soft: 0.003 }, 1 ) ),
		...[ 0, 1, 2, 3 ].map( ( k ) => limb( [ [ e * 0.15, 0.46 - 0.04 * k, 0.09, 0.026 ], [ e * 0.165, 0.44 - 0.043 * k, - 0.01, 0.022 ], [ e * 0.155, 0.44 - 0.045 * k, - 0.05, 0.01 ] ], { soft: 0.003 } ) ),
		limb( [ [ e * 0.06, 0.22, 0.05, 0.045 ], [ e * 0.06, 0.07, 0.07, 0.024 ], [ e * 0.06, 0.02, 0.08, 0.026 ] ], { soft: 0.015 } ), ...[ - 0.35, 0, 0.35 ].map( ( a ) => limb( [ [ e * 0.06, 0.02, 0.08, 0.02 ], [ e * 0.06 + 0.1 * Math.sin( a ), 0.016, 0.08 + 0.11 * Math.cos( a ), 0.012 ] ], { soft: 0.006 } ) ),
	] ),
	...[ - 2, - 1, 0, 1, 2 ].map( ( k ) => limb( [ [ 0.03 * k, 0.32, - 0.2, 0.04 ], [ 0.05 * k, 0.5, - 0.31, 0.042 ], [ 0.062 * k, 0.72 - 0.03 * Math.abs( k ), - 0.36, 0.045 ], [ 0.07 * k, 0.9 - 0.06 * Math.abs( k ), - 0.31, 0.04 ], [ 0.068 * k, 0.96 - 0.07 * Math.abs( k ), - 0.25, 0.016 ] ], { soft: 0.006 }, 1 ) ),
	limb( [ [ 0, 0.0, - 0.05, 0.05 ], [ 0, 0.2, - 0.08, 0.09 ] ], { soft: 0.03 } ),
];

/** The one who rides ahead of them all on a hen. */
export const RIDER: readonly Placed[] = [
	...sized( PHOENIX.slice( 0, - 6 ), 0.62 ), ...[ - 1, 0, 1 ].map( ( k ) => limb( [ [ 0.02 * k, 0.2, - 0.13, 0.03 ], [ 0.045 * k, 0.33, - 0.24, 0.036 ], [ 0.055 * k, 0.46, - 0.27, 0.03 ], [ 0.055 * k, 0.5, - 0.23, 0.012 ] ], { soft: 0.005 } ) ), limb( [ [ 0, 0.0, - 0.03, 0.035 ], [ 0, 0.14, - 0.05, 0.06 ] ], { soft: 0.02 } ),
	// the robe, the arms folded in the sleeves, the head and its cap
	limb( [ [ 0, 0.33, - 0.06, 0.105 ], [ 0, 0.46, - 0.05, 0.085 ], [ 0, 0.62, - 0.04, 0.075 ], [ 0, 0.69, - 0.04, 0.045 ] ], { soft: 0.02 } ), ball( [ 0, 0.79, - 0.03 ], [ 0.125, 0.155, 0.13 ], { soft: 0.012 } ), limb( [ [ 0, 0.85, - 0.045, 0.058 ], [ 0, 0.92, - 0.05, 0.05 ], [ 0, 0.975, - 0.06, 0.028 ] ], { soft: 0.004 } ), ball( [ 0, 0.785, 0.037 ], [ 0.022, 0.04, 0.03 ], { soft: 0.008 } ),
	...both( ( e ) => [ limb( [ [ e * 0.085, 0.62, - 0.04, 0.036 ], [ e * 0.11, 0.51, 0.0, 0.036 ], [ e * 0.045, 0.49, 0.065, 0.036 ] ], { soft: 0.012 } ), limb( [ [ e * 0.06, 0.46, 0.06, 0.03 ], [ e * 0.075, 0.36, 0.055, 0.036 ] ], { soft: 0.008 } ), limb( [ [ e * 0.075, 0.36, 0.0, 0.05 ], [ e * 0.125, 0.25, 0.04, 0.042 ], [ e * 0.12, 0.15, 0.04, 0.03 ] ], { soft: 0.015 } ), ball( [ e * 0.026, 0.8, 0.032 ], [ 0.02, 0.012, 0.014 ], { less: true, soft: 0.004 } ) ] ),
];

const up = ( head: readonly Placed[], size: number, at: Vec ): Placed[] => sized( head, size, at );
/** The file on a palace's ridge, in the order the rules give them. */
export const RIDGE_BEASTS = { dragon: sitting( up( dragonHead( { mane: 4 } ), 0.38, [ 0, 0.79, 0.04 ] ), { scales: true } ), phoenix: PHOENIX, lion: sitting( up( lionHead( [ [ 1.3, 4, 0.2, 0.12 ], [ 0.8, 8, 0.7, 0.125 ], [ 0.3, 9, 1.1, 0.13 ], [ - 0.2, 9, 1.2, 0.135 ], [ - 0.7, 7, 1.0, 0.14 ] ] ), 0.34, [ 0, 0.83, 0.09 ] ), { mane: false } ), horse: sitting( HORSE, { mane: false } ), rider: RIDER } as const;

/** Everything turned about y so that what looked along z looks along x ( `way` 1 ) or against it ( - 1 ), put at `at`. */
function sideways( of: readonly Placed[], way: 1 | - 1, at: Vec = [ 0, 0, 0 ] ): Placed[] {

	const go = ( [ x, y, z ]: Readonly<Vec> ): Vec => [ way * z, y, - way * x ];
	return of.map( ( p ): Placed => {

		const o = p.at ?? [ 0, 0, 0 ], t = p.turn ?? [ 0, 0, 0 ];
		if ( p.form.kind === 'limb' && ! p.turn ) return { ...p, at, form: { ...p.form, line: p.form.line.map( ( [ x, y, z, r ] ): At => [ ...go( [ x + o[ 0 ], y + o[ 1 ], z + o[ 2 ] ] ), r ] ) } };
		const q = go( o );
		return { ...p, at: [ at[ 0 ] + q[ 0 ], at[ 1 ] + q[ 1 ], at[ 2 ] + q[ 2 ] ], turn: [ t[ 0 ], t[ 1 ] + way * Math.PI / 2, t[ 2 ] ] };

	} );

}

/** The dragon that swallows a ridge's end: its jaws open along x, its tail rolled up over its back, a sword thrust through it to hold it there. 1 high, a slab as thick as said. */
export function ridgeEater( thick = 0.24 ): Placed[] {

	const body: Point[] = [ [ - 0.33, 0 ], [ - 0.33, 0 ], [ - 0.35, 0.2 ], [ - 0.36, 0.42 ], [ - 0.33, 0.62 ], [ - 0.25, 0.8 ], [ - 0.12, 0.9 ], [ 0.02, 0.9 ], [ 0.1, 0.8 ], [ 0.1, 0.66 ], [ 0.12, 0.54 ], [ 0.17, 0.46 ], [ 0.14, 0.34 ], [ 0.06, 0.24 ], [ 0.06, 0.12 ], [ 0.12, 0.05 ], [ 0.13, 0 ], [ 0.13, 0 ] ];
	const sides: Carving[] = ( [ 'front', 'back' ] as const ).map( ( on ) => {

		const f = on === 'front' ? 1 : - 1, m = ( of: Stroke[] ): Stroke[] => of.map( ( s ) => ( { ...s, line: s.line.map( ( [ x, y ] ): Point => [ f * x, y ] ) } ) );
		return { on, of: [ ...laid( scaled( 0.7, 0.62, 0.075, 0.012 ), { at: [ f * - 0.1, 0.62 ] } ), ...m( [ { line: [ [ - 0.31, 0.02 ], [ - 0.325, 0.22 ], [ - 0.335, 0.42 ], [ - 0.305, 0.61 ], [ - 0.225, 0.775 ], [ - 0.11, 0.87 ] ], wide: 0.018, high: 0.022 }, ...[ 0, 1, 2, 3 ].map( ( k ): Stroke => curl( [ - 0.2 + 0.02 * k, 0.1 + 0.02 * k ], [ - 0.27 + 0.12 * k, 0.17 - 0.03 * k ], 0.03, 1, 0.02, { high: 0.025 } ) ) ] ) ] };

	} );
	return [
		{ form: { kind: 'sawn', line: body, thick }, soft: 0.012, carved: sides },
		// the back of the neck in flames, the tail rolled up on top of it
		...[ 0, 1, 2, 3, 4 ].map( ( k ) => limb( [ [ - 0.33 + 0.014 * k * k * 0.4, 0.2 + 0.12 * k, 0, 0.05 ], [ - 0.4 + 0.008 * k * k, 0.27 + 0.12 * k, 0, 0.04 ], [ - 0.41 + 0.01 * k * k, 0.34 + 0.12 * k, 0, 0.012 ] ], { soft: 0.02 }, 1.3 ) ),
		limb( [ [ 0.0, 0.62, 0, 0.11 ], [ 0.05, 0.8, 0, 0.105 ], [ 0.0, 0.96, 0, 0.092 ], [ - 0.14, 1.02, 0, 0.08 ], [ - 0.26, 0.95, 0, 0.068 ], [ - 0.27, 0.83, 0, 0.056 ], [ - 0.18, 0.78, 0, 0.045 ], [ - 0.12, 0.84, 0, 0.034 ], [ - 0.15, 0.89, 0, 0.022 ] ], { soft: 0.02 }, 1.15 ),
		...[ 0, 1, 2 ].map( ( k ) => limb( [ [ 0.08 - 0.07 * k, 0.86 + 0.09 * k, 0, 0.05 ], [ 0.17 - 0.09 * k, 0.94 + 0.09 * k, 0, 0.04 ], [ 0.17 - 0.11 * k, 1.02 + 0.08 * k, 0, 0.012 ] ], { soft: 0.02 }, 1.2 ) ),
		// the sword's hilt, a fan
		limb( [ [ 0.2, 0.44, 0, 0.055 ], [ 0.235, 0.62, 0, 0.045 ] ], { soft: 0.01 } ), { form: { kind: 'sawn', thick: 0.07, line: [ [ - 0.035, 0 ], [ - 0.06, 0.05 ], [ - 0.085, 0.09 ], [ - 0.055, 0.12 ], [ 0, 0.13 ], [ 0.055, 0.12 ], [ 0.085, 0.09 ], [ 0.06, 0.05 ], [ 0.035, 0 ] ] }, at: [ 0.235, 0.62, 0 ], turn: [ 0, 0, - 0.18 ], soft: 0.006, carved: ( [ 'front', 'back' ] as const ).map( ( on ) => ( { on, of: [ - 0.05, - 0.025, 0, 0.025, 0.05 ].map( ( x ): Stroke => ( { line: [ [ 0.35 * x, 0.02 ], [ x, 0.11 ] ], wide: 0.005, high: 0.01, cut: true } ) ) } ) ) },
		...sideways( sized( dragonHead( { horns: false, mane: 5 } ), 0.56 ), 1, [ - 0.17, 0.27, 0 ] ),
		// (a small beast looks out behind)
		...sideways( sized( dragonHead( { horns: false, mane: 3 } ), 0.2 ), - 1, [ - 0.34, 0.5, 0 ] ),
	];

}

/** The dragon that spits the rain off a terrace: a head on the end of a beam of stone, along x. */
export const spout = (): Placed[] => [ { form: { kind: 'box', size: [ 0.9, 0.3, 0.34 ] }, at: [ - 0.5, - 0.02, 0 ], soft: 0.05 }, ...sideways( dragonHead( { horns: false, mane: 4 } ), 1 ), ...both( ( e ) => [ sideways( [ limb( [ [ e * 0.12, 0.36, 0.1, 0.06 ], [ e * 0.17, 0.42, - 0.14, 0.055 ], [ e * 0.2, 0.38, - 0.4, 0.045 ], [ e * 0.2, 0.31, - 0.62, 0.02 ] ], { soft: 0.02 } ) ], 1 )[ 0 ] ] ) ];
