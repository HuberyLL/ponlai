// The animals that guard a Chinese house, modelled: the lion at the gate, the small one on a drum stone,
// the file of beasts on a palace's ridge, the dragon that bites the ridge's end.
//
// Each is lumps and limbs run into one another, as a carver leaves them, with what is cut into the face
// on top: curls, brows, scales. It looks toward z and stands on y = 0; its size is its height.
import { type Carving, type Placed, type Point, type DrawnStroke as Stroke, type BuildingVec as Vec, curl, disc, laid, ring, scroll } from '../../../../packages/render/building.ts';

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

		const f = p.form, form: Placed[ 'form' ] = f.kind === 'ball' || f.kind === 'box' ? { ...f, size: f.size.map( ( v ) => v * size ) as Vec } : f.kind === 'limb' ? { ...f, line: f.line.map( ( q ): At => [ q[ 0 ] * size, q[ 1 ] * size, q[ 2 ] * size, q[ 3 ] * size ] ) } : f.kind === 'sawn' ? { ...f, line: f.line.map( p2 ), thick: f.thick * size, holes: f.holes?.map( ( h ) => h.map( p2 ) ) } : f.kind === 'turned' ? { ...f, line: f.line.map( p2 ) } : f.kind === 'joined' ? { ...f, soft: f.soft === undefined ? undefined : f.soft * size, of: sized( f.of, size ) } : f;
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
			ball( [ e * 0.195, 0.14, 0.4 ], [ 0.24, 0.17, 0.18 ], { less: true, turn: [ 0, 0, e * - 0.22 ], soft: 0.03 } ), ball( [ e * 0.19, 0.14, 0.372 ], [ 0.17, 0.125, 0.15 ], { turn: [ 0, e * 0.25, e * - 0.22 ], soft: 0.004, carved: [ { on: 'front', of: [ disc( 0, 0.004, 0.024, { high: 0.012, cut: true } ) ] } ] } ),
			limb( [ [ e * 0.1, 0.15, 0.45, 0.014 ], [ e * 0.18, 0.208, 0.445, 0.02 ], [ e * 0.27, 0.185, 0.39, 0.02 ], [ e * 0.34, 0.1, 0.32, 0.013 ] ], { soft: 0.018 } ), limb( [ [ e * 0.1, 0.135, 0.45, 0.013 ], [ e * 0.17, 0.077, 0.455, 0.018 ], [ e * 0.26, 0.075, 0.405, 0.018 ], [ e * 0.34, 0.095, 0.32, 0.012 ] ], { soft: 0.02 } ),
			// brows: three curls to a side, over a heavy ridge
			limb( [ [ e * 0.035, 0.225, 0.485, 0.055 ], [ e * 0.16, 0.278, 0.46, 0.068 ], [ e * 0.29, 0.262, 0.385, 0.066 ], [ e * 0.38, 0.17, 0.29, 0.045 ] ], { soft: 0.03 } ), curled( [ e * 0.085, 0.325, 0.465 ], [ e * 0.15, 0.45, 1 ], 0.062 ), curled( [ e * 0.205, 0.36, 0.42 ], [ e * 0.35, 0.5, 1 ], 0.064 ), curled( [ e * 0.325, 0.33, 0.345 ], [ e * 0.6, 0.45, 1 ], 0.06 ),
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

/** A whorl of the mane that stands out of a slab's side, `e` which side. */
const boss = ( x: number, y: number, z: number, r: number, e: 1 | - 1, soft = 0.006 ): Placed => ball( [ x, y, e * z ], [ 2 * r, 2 * r, 1.05 * r ], { turn: e > 0 ? [ 0, 0, 0 ] : [ 0, Math.PI, 0 ], carved: snail( r ), soft } );
const drawnOnBoth = ( of: Stroke[] ): Carving[] => [ { on: 'front', of }, { on: 'back', of: laid( of, { flip: true } ) } ];

/**
 * The dragon that swallows a ridge's end: a slab of clay, 1 high and as thick as said, that is all head below and tail above, the
 * tail rolled up over its back; the ridge comes along x into its jaws, and a sword's hilt stands behind, thrust through to hold it there.
 */
export function ridgeEater( thick = 0.24 ): Placed[] {

	const h = thick / 2, line = ( points: Point[], wide: number | number[], high: number, more: Partial<Stroke> = {} ): Stroke => ( { line: points, wide, high, ...more } );
	const slab: Point[] = [
		[ - 0.382, 0 ], [ - 0.382, 0 ], [ - 0.391, 0.211 ], [ - 0.38, 0.344 ], [ - 0.362, 0.489 ], [ - 0.333, 0.598 ], [ - 0.256, 0.664 ], [ - 0.167, 0.693 ], [ - 0.067, 0.676 ], [ 0.033, 0.689 ], [ 0.133, 0.756 ], [ 0.206, 0.822 ],
		// the roll of the tail
		[ 0.222, 0.889 ], [ 0.278, 0.96 ], [ 0.367, 0.997 ], [ 0.467, 1 ], [ 0.567, 0.967 ], [ 0.628, 0.9 ], [ 0.65, 0.822 ], [ 0.628, 0.733 ], [ 0.561, 0.656 ], [ 0.489, 0.589 ], [ 0.447, 0.531 ], [ 0.447, 0.531 ],
		// the upper jaw, the throat, and what is left of the lower one beside the ridge
		[ 0.5, 0.487 ], [ 0.556, 0.462 ], [ 0.65, 0.444 ], [ 0.702, 0.427 ], [ 0.718, 0.396 ], [ 0.698, 0.373 ], [ 0.611, 0.364 ], [ 0.5, 0.347 ], [ 0.4, 0.309 ], [ 0.322, 0.287 ], [ 0.291, 0.253 ], [ 0.302, 0.206 ], [ 0.351, 0.187 ], [ 0.391, 0.142 ], [ 0.411, 0.067 ], [ 0.413, 0 ], [ 0.413, 0 ],
	];
	const scale = ( [ x, y ]: Point ): Stroke => line( Array.from( { length: 7 }, ( _, k ): Point => { const a = Math.PI * ( 1.08 + 0.84 * k / 6 ); return [ x + 0.042 * Math.cos( a ), y + 0.02 + 0.042 * Math.sin( a ) ]; } ), 0.0042, 0.009, { cut: true, swell: 'crest' } );
	const side: Stroke[] = [
		// scales up the neck and into the roll, then the rim that winds in over them
		...( [ [ 0.38, 0.931 ], [ 0.436, 0.942 ], [ 0.491, 0.92 ], [ 0.524, 0.876 ], [ 0.469, 0.882 ], [ 0.433, 0.833 ], [ 0.487, 0.827 ], [ 0.527, 0.811 ], [ 0.382, 0.784 ], [ 0.436, 0.776 ], [ 0.48, 0.769 ], [ 0.322, 0.756 ], [ 0.267, 0.74 ], [ 0.376, 0.733 ], [ 0.236, 0.698 ], [ 0.289, 0.696 ], [ 0.333, 0.702 ], [ 0.182, 0.728 ], [ 0.2, 0.655 ], [ 0.262, 0.655 ] ] as Point[] ).map( scale ),
		line( [ [ 0.402, 0.887 ], [ 0.364, 0.853 ], [ 0.306, 0.862 ], [ 0.272, 0.907 ], [ 0.32, 0.962 ], [ 0.422, 0.98 ], [ 0.518, 0.95 ], [ 0.569, 0.893 ], [ 0.561, 0.809 ], [ 0.5, 0.742 ], [ 0.422, 0.698 ], [ 0.358, 0.653 ], [ 0.331, 0.589 ], [ 0.362, 0.531 ] ], [ 0.008, 0.013, 0.017, 0.019, 0.02, 0.02, 0.02, 0.02, 0.02, 0.02, 0.02, 0.02, 0.018, 0.012 ], 0.026 ),
		line( [ [ 0.229, 0.82 ], [ 0.169, 0.756 ], [ 0.096, 0.693 ], [ 0.011, 0.662 ], [ - 0.067, 0.647 ] ], [ 0.016, 0.018, 0.018, 0.013, 0.005 ], 0.02 ),
		// a flame behind the eye, the ear before it
		line( [ [ 0.036, 0.529 ], [ 0.044, 0.589 ], [ 0.096, 0.633 ], [ 0.133, 0.678 ], [ 0.191, 0.716 ] ], [ 0.02, 0.025, 0.024, 0.018, 0.004 ], 0.024 ), line( [ [ 0.229, 0.658 ], [ 0.196, 0.689 ], [ 0.169, 0.676 ], [ 0.173, 0.638 ], [ 0.22, 0.613 ], [ 0.278, 0.611 ] ], [ 0.008, 0.015, 0.019, 0.02, 0.018, 0.01 ], 0.024 ),
		// the lip in two folds, from the nose round the corner of the mouth, and the lid under the eye
		line( [ [ 0.227, 0.1 ], [ 0.211, 0.206 ], [ 0.204, 0.267 ], [ 0.22, 0.328 ], [ 0.267, 0.364 ], [ 0.333, 0.387 ], [ 0.422, 0.409 ], [ 0.522, 0.42 ], [ 0.622, 0.409 ], [ 0.704, 0.389 ] ], 0.017, 0.024 ), line( [ [ 0.26, 0.13 ], [ 0.243, 0.211 ], [ 0.236, 0.264 ], [ 0.249, 0.31 ], [ 0.287, 0.337 ], [ 0.347, 0.356 ], [ 0.436, 0.376 ], [ 0.536, 0.383 ], [ 0.622, 0.374 ] ], 0.011, 0.016 ),
		line( [ [ 0.351, 0.451 ], [ 0.293, 0.42 ], [ 0.222, 0.427 ], [ 0.18, 0.469 ], [ 0.169, 0.513 ] ], [ 0.008, 0.015, 0.018, 0.015, 0.008 ], 0.018 ), line( [ [ 0.42, 0.47 ], [ 0.5, 0.452 ], [ 0.58, 0.44 ], [ 0.65, 0.424 ] ], [ 0.004, 0.011, 0.011, 0.004 ], 0.012 ),
		{ ...ring( 0.053, { wide: 0.009, high: 0.014 } ), line: ring( 0.053, { high: 1 } ).line.map( ( [ x, y ] ): Point => [ x + 0.267, y + 0.478 ] ) },
		// the plume of the mane, each lock with a curl at its end
		...( [ [ - 0.342, 0.54, 1 ], [ - 0.324, 0.602, 1 ], [ - 0.271, 0.64, 1 ], [ - 0.211, 0.66, 1 ], [ - 0.151, 0.67, - 1 ], [ - 0.091, 0.658, - 1 ], [ - 0.047, 0.622, - 1 ], [ - 0.029, 0.553, - 1 ] ] as const ).map( ( [ x, y, way ] ) => curl( [ - 0.182, 0.498 ], [ x, y ], 0.021, way, 0.0195, { high: 0.026 } ) ),
		// the beard, a long feather
		line( [ [ - 0.253, 0.224 ], [ - 0.178, 0.196 ], [ - 0.078, 0.173 ], [ 0, 0.118 ], [ 0.058, 0.029 ] ], [ 0.014, 0.046, 0.05, 0.042, 0.008 ], 0.02, { over: 0.026 } ), ...[ - 0.026, - 0.004, 0.018 ].map( ( d ) => line( [ [ - 0.24, 0.222 + 0.3 * d ], [ - 0.178, 0.196 + d ], [ - 0.078 + 0.4 * d, 0.173 + d ], [ 0.4 * d, 0.118 + d ], [ 0.05, 0.034 + 0.3 * d ] ], 0.0045, 0.009, { cut: true, swell: 'crest' } ) ),
	];
	const hilt: Point[] = [ [ - 0.217, 0.6 ], [ - 0.217, 0.6 ], [ - 0.222, 0.74 ], [ - 0.198, 0.783 ], [ - 0.233, 0.84 ], [ - 0.244, 0.887 ], [ - 0.222, 0.916 ], [ - 0.186, 0.916 ], [ - 0.186, 0.916 ], [ - 0.172, 0.949 ], [ - 0.142, 0.95 ], [ - 0.142, 0.95 ], [ - 0.107, 0.973 ], [ - 0.068, 0.952 ], [ - 0.068, 0.952 ], [ - 0.034, 0.952 ], [ - 0.012, 0.92 ], [ - 0.012, 0.92 ], [ 0.029, 0.916 ], [ 0.041, 0.882 ], [ 0.028, 0.833 ], [ 0, 0.783 ], [ - 0.004, 0.733 ], [ 0.004, 0.6 ], [ 0.004, 0.6 ] ];
	const fan: Stroke[] = [
		...( [ [ - 0.171, 0.8, - 0.2, 0.88, 1 ], [ - 0.144, 0.8, - 0.158, 0.915, 1 ], [ - 0.11, 0.8, - 0.108, 0.93, - 1 ], [ - 0.08, 0.8, - 0.062, 0.915, - 1 ], [ - 0.053, 0.8, - 0.018, 0.882, - 1 ] ] as const ).map( ( [ x, y, u, v, way ] ) => curl( [ x, y ], [ u, v ], 0.0135, way, 0.0095, { high: 0.013 } ) ),
		line( [ [ - 0.205, 0.784 ], [ - 0.11, 0.774 ], [ 0.002, 0.784 ] ], 0.0085, 0.012 ), ...[ 1, - 1 ].map( ( e ) => curl( [ - 0.108 + e * 0.085, 0.75 ], [ - 0.108 + e * 0.03, 0.726 ], 0.014, e > 0 ? - 1 : 1, 0.011, { high: 0.012 } ) ),
	];
	return [
		{ form: { kind: 'sawn', line: hilt, thick: 0.62 * thick }, at: [ 0, 0, - 0.02 ], soft: 0.004, carved: drawnOnBoth( fan ) },
		{ form: { kind: 'sawn', line: slab, thick }, soft: 0.006, carved: drawnOnBoth( side ) },
		// the nose, blunt, right across
		limb( [ [ 0.672, 0.412, - 0.8 * h, 0.036 ], [ 0.672, 0.412, 0.8 * h, 0.036 ] ], { soft: 0.016 } ), limb( [ [ 0.44, 0.49, 0, 0.03 ], [ 0.56, 0.46, 0, 0.03 ], [ 0.65, 0.44, 0, 0.028 ] ], { soft: 0.02 }, 2.4 ),
		...both( ( e ) => [
			boss( 0.636, 0.437, 0.92 * h, 0.03, e ),
			// the eye in its ring under a heavy brow, and the bump of the forehead
			ball( [ 0.267, 0.478, e * ( h - 0.002 ) ], [ 0.079, 0.079, 0.075 ], { soft: 0.002 } ), limb( [ [ 0.095, 0.564, e * h, 0.014 ], [ 0.161, 0.533, e * ( h + 0.004 ), 0.026 ], [ 0.25, 0.54, e * ( h + 0.01 ), 0.032 ], [ 0.333, 0.552, e * ( h + 0.004 ), 0.027 ], [ 0.375, 0.534, e * h, 0.016 ] ], { soft: 0.008 } ), ball( [ 0.267, 0.612, e * ( h - 0.004 ) ], [ 0.17, 0.082, 0.07 ], { soft: 0.012 } ),
			// the teeth of the upper jaw
			ball( [ 0.452, 0.345, e * 0.72 * h ], [ 0.06, 0.082, 0.07 ], { soft: 0.003 } ), ball( [ 0.394, 0.316, e * 0.75 * h ], [ 0.045, 0.06, 0.06 ], { soft: 0.003 } ), ball( [ 0.348, 0.296, e * 0.75 * h ], [ 0.042, 0.05, 0.06 ], { soft: 0.003 } ),
			// whorls of the mane down the cheek, the lump of the jaw
			boss( 0.05, 0.45, h, 0.069, e ), boss( - 0.078, 0.358, h, 0.062, e ), boss( 0.058, 0.331, h, 0.055, e ), boss( 0.078, 0.23, h, 0.052, e ), boss( 0.138, 0.153, h, 0.05, e ), boss( 0.173, 0.075, h, 0.036, e ), boss( - 0.205, 0.485, h, 0.062, e ), boss( - 0.127, 0.427, h, 0.037, e ),
			ball( [ 0.315, 0.095, e * ( h - 0.012 ) ], [ 0.19, 0.17, 0.066 ], { soft: 0.016 } ), boss( 0.33, 0.185, 0.85 * h, 0.034, e ), limb( [ [ 0.25, 0.17, e * h, 0.012 ], [ 0.3, 0.15, e * ( h + 0.014 ), 0.018 ], [ 0.37, 0.1, e * ( h + 0.012 ), 0.018 ], [ 0.395, 0.03, e * h, 0.012 ] ], { soft: 0.008 } ),
			// a foot with four claws
			limb( [ [ - 0.225, 0.43, e * h, 0.03 ], [ - 0.27, 0.385, e * ( h + 0.004 ), 0.036 ], [ - 0.302, 0.343, e * ( h + 0.004 ), 0.032 ] ], { soft: 0.012 } ),
			...[ [ [ - 0.32, 0.333 ], [ - 0.353, 0.293 ], [ - 0.351, 0.229 ] ], [ [ - 0.296, 0.322 ], [ - 0.309, 0.271 ], [ - 0.291, 0.229 ] ], [ [ - 0.269, 0.338 ], [ - 0.244, 0.296 ], [ - 0.258, 0.249 ] ], [ [ - 0.278, 0.376 ], [ - 0.227, 0.362 ], [ - 0.207, 0.333 ] ] ].map( ( [ a, b, c ] ) => limb( [ [ a[ 0 ], a[ 1 ], e * ( h + 0.006 ), 0.02 ], [ b[ 0 ], b[ 1 ], e * ( h + 0.012 ), 0.016 ], [ c[ 0 ], c[ 1 ], e * ( h + 0.002 ), 0.004 ] ], { soft: 0.006 } ) ),
		] ),
	];

}

/** The beast with horns that ends the file on a sloping ridge: a dragon's head that looks along x, raised, its mane a standing slab behind it. 1 high without the horns. */
export function hornedBeast(): Placed[] {

	const wave = ( k: number ): Stroke => ( { line: [ [ 0.25 - 0.01 * k, 0.34 + 0.052 * k ], [ 0.16, 0.4 + 0.052 * k ], [ 0.09, 0.42 + 0.056 * k ], [ 0.03, 0.5 + 0.054 * k ], [ - 0.05, 0.53 + 0.053 * k ], [ - 0.1 + 0.004 * k, 0.61 + 0.047 * k ] ], wide: [ 0.008, 0.017, 0.019, 0.019, 0.016, 0.005 ], high: 0.022 } );
	const slab: Point[] = [ [ - 0.24, 0 ], [ - 0.24, 0 ], [ - 0.22, 0.2 ], [ - 0.185, 0.42 ], [ - 0.15, 0.62 ], [ - 0.125, 0.8 ], [ - 0.094, 0.91 ], [ - 0.03, 0.985 ], [ 0.05, 1 ], [ 0.13, 0.985 ], [ 0.18, 0.93 ], [ 0.22, 0.86 ], [ 0.3, 0.7 ], [ 0.29, 0.5 ], [ 0.31, 0.3 ], [ 0.28, 0.12 ], [ 0.24, 0 ], [ 0.24, 0 ] ];
	return [
		{ form: { kind: 'sawn', line: slab, thick: 0.27 }, carved: drawnOnBoth( [
			...Array.from( { length: 9 }, ( _, k ) => wave( k ) ),
			// flames over the chest
			...[ 0, 1, 2 ].map( ( k ) => curl( [ 0.22 - 0.14 * k, 0.03 ], [ 0.17 - 0.12 * k, 0.21 - 0.03 * k ], 0.026, k % 2 ? 1 : - 1, 0.026, { high: 0.018 } ) ),
		] ) },
		limb( [ [ 0.08, 0.19, 0, 0.17 ], [ 0.15, 0.38, 0, 0.165 ], [ 0.27, 0.62, 0, 0.15 ] ], { soft: 0.02 }, 0.95 ),
		// the head, its long jaws and the nose that turns up
		ball( [ 0.38, 0.76, 0 ], [ 0.38, 0.32, 0.33 ], { soft: 0.03 } ), limb( [ [ 0.42, 0.765, 0, 0.13 ], [ 0.58, 0.755, 0, 0.1 ], [ 0.71, 0.74, 0, 0.082 ] ], { soft: 0.02 }, 1.2 ), limb( [ [ 0.73, 0.8, - 0.05, 0.045 ], [ 0.735, 0.8, 0.05, 0.045 ] ], { soft: 0.02 } ),
		limb( [ [ 0.32, 0.58, 0, 0.1 ], [ 0.5, 0.565, 0, 0.074 ], [ 0.68, 0.585, 0, 0.055 ] ], { soft: 0.02 }, 1.5 ),
		limb( [ [ 0.9, 0.665, 0, 0.034 ], [ 0.66, 0.648, 0, 0.026 ], [ 0.46, 0.625, 0, 0.012 ] ], { less: true, soft: 0.006 }, 7 ), limb( [ [ 0.42, 0.63, 0, 0.05 ], [ 0.64, 0.64, 0, 0.045 ] ], { soft: 0.004 }, 1.9 ),
		...both( ( e ) => [
			curled( [ 0.762, 0.785, e * 0.07 ], [ 0.6, 0.1, e ], 0.036 ), limb( [ [ 0.8, 0.7, e * 0.03, 0.017 ], [ 0.74, 0.69, e * 0.085, 0.019 ], [ 0.62, 0.69, e * 0.118, 0.02 ], [ 0.5, 0.672, e * 0.145, 0.02 ], [ 0.42, 0.625, e * 0.158, 0.018 ], [ 0.4, 0.57, e * 0.15, 0.014 ] ], { soft: 0.008 } ), limb( [ [ 0.72, 0.612, e * 0.05, 0.016 ], [ 0.62, 0.606, e * 0.1, 0.018 ], [ 0.5, 0.595, e * 0.13, 0.018 ], [ 0.42, 0.575, e * 0.145, 0.014 ] ], { soft: 0.008 } ),
			limb( [ [ 0.68, 0.68, e * 0.095, 0.022 ], [ 0.685, 0.635, e * 0.1, 0.015 ], [ 0.68, 0.605, e * 0.1, 0.005 ] ], { soft: 0.003 } ), ...[ 0.63, 0.59, 0.55 ].map( ( x ) => ball( [ x, 0.65, e * 0.115 ], [ 0.034, 0.05, 0.03 ], { soft: 0.003 } ) ),
			// the eye and the brow, the ear behind them
			ball( [ 0.43, 0.8, e * 0.137 ], [ 0.088, 0.082, 0.08 ], { turn: facing( [ 0.45, 0.05, e ] ), soft: 0.004, carved: [ { on: 'front', of: [ disc( 0, 0, 0.017, { high: 0.008, cut: true } ) ] } ] } ),
			limb( [ [ 0.535, 0.832, e * 0.085, 0.018 ], [ 0.46, 0.874, e * 0.125, 0.029 ], [ 0.37, 0.862, e * 0.155, 0.03 ], [ 0.3, 0.8, e * 0.165, 0.018 ] ], { soft: 0.012 } ), limb( [ [ 0.52, 0.77, e * 0.12, 0.012 ], [ 0.44, 0.744, e * 0.158, 0.016 ], [ 0.35, 0.762, e * 0.165, 0.013 ] ], { soft: 0.01 } ),
			limb( [ [ 0.29, 0.79, e * 0.155, 0.026 ], [ 0.23, 0.835, e * 0.175, 0.034 ], [ 0.16, 0.9, e * 0.18, 0.01 ] ], { soft: 0.01 } ), limb( [ [ 0.26, 0.82, e * 0.204, 0.01 ], [ 0.2, 0.868, e * 0.206, 0.01 ] ], { less: true, soft: 0.005 } ),
			// horns that rise and bend forward, a knob at the foot of each
			limb( [ [ 0.42, 0.87, e * 0.07, 0.046 ], [ 0.365, 0.95, e * 0.1, 0.04 ], [ 0.29, 1.05, e * 0.14, 0.035 ], [ 0.265, 1.16, e * 0.16, 0.029 ], [ 0.31, 1.25, e * 0.155, 0.021 ], [ 0.4, 1.285, e * 0.14, 0.008 ] ], { soft: 0.012 } ), limb( [ [ 0.41, 0.91, e * 0.085, 0.034 ], [ 0.47, 0.965, e * 0.095, 0.024 ], [ 0.485, 0.985, e * 0.095, 0.016 ] ], { soft: 0.012 } ),
			// whorls behind the cheek and down the neck, a beard of curls
			boss( 0.31, 0.655, 0.15, 0.05, e ), boss( 0.245, 0.565, 0.15, 0.044, e ), boss( 0.12, 0.36, 0.145, 0.055, e ), boss( - 0.02, 0.385, 0.135, 0.05, e ), boss( - 0.13, 0.33, 0.135, 0.042, e ), boss( 0.22, 0.42, 0.148, 0.038, e ),
			...[ 0.58, 0.48, 0.39 ].map( ( x, k ) => limb( [ [ x, 0.545, e * ( 0.07 + 0.02 * k ), 0.026 ], [ x - 0.03, 0.47, e * ( 0.08 + 0.02 * k ), 0.024 ], [ x + 0.01, 0.415, e * ( 0.08 + 0.02 * k ), 0.016 ], [ x + 0.04, 0.44, e * ( 0.08 + 0.02 * k ), 0.007 ] ], { soft: 0.01 } ) ),
		] ),
	];

}

/** The dragon that spits the rain off a terrace, on the end of a beam of stone, looking along x: its neck at 0, 1 long. The nose rolls up over a lip that hangs like a curtain, the eye lies deep under one heavy brow. */
export function spout(): Placed[] {

	const roll: Point = [ 0.838, 0.232 ], line = ( points: Point[], wide: number, high: number, more: Partial<Stroke> = {} ): Stroke => ( { line: points, wide, high, ...more } );
	/** the rim of the lip: from the roll down the front, then back to the corner of the mouth */
	const rim: Point[] = [ [ 0.972, 0.2 ], [ 0.988, 0.135 ], [ 0.972, 0.07 ], [ 0.928, 0.015 ], [ 0.868, - 0.02 ], [ 0.805, - 0.05 ], [ 0.75, - 0.092 ], [ 0.7, - 0.128 ], [ 0.645, - 0.132 ], [ 0.606, - 0.098 ], [ 0.566, - 0.092 ], [ 0.525, - 0.132 ], [ 0.482, - 0.14 ], [ 0.448, - 0.112 ] ];
	const inside = ( by: number ): Point[] => rim.map( ( [ x, y ], i ): Point => { const a = rim[ Math.max( 0, i - 1 ) ], b = rim[ Math.min( rim.length - 1, i + 1 ) ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ); return [ x + by * ( b[ 1 ] - a[ 1 ] ) / l, y - by * ( b[ 0 ] - a[ 0 ] ) / l ]; } );
	/** fine lines side by side, as hair is cut */
	const combed = ( points: Point[], count: number, by: Point ): Stroke[] => Array.from( { length: count }, ( _, k ) => line( points.map( ( [ x, y ] ): Point => [ x + k * by[ 0 ], y + k * by[ 1 ] ] ), 0.0038, 0.0055, { cut: true, swell: 'crest' } ) );
	const side: Stroke[] = [
		// the rim of the lip in two beads
		line( inside( 0.012 ), 0.0085, 0.008 ), line( inside( 0.03 ), 0.0045, 0.006, { cut: true, swell: 'crest' } ),
		// a thread of moustache curls round the wing of the nose and waves back over the cheek
		{ line: [ [ 0.645, 0.082 ], [ 0.684, 0.07 ], [ 0.7, 0.032 ], [ 0.676, 0.002 ], [ 0.625, 0.0 ], [ 0.57, 0.018 ], [ 0.515, 0.014 ], [ 0.468, - 0.018 ], [ 0.42, - 0.014 ], [ 0.38, - 0.034 ], [ 0.335, - 0.022 ] ], wide: [ 0.008, 0.013, 0.015, 0.015, 0.014, 0.013, 0.012, 0.011, 0.01, 0.008, 0.005 ], high: 0.017 },
		// tongues of flame behind the corner of the mouth, and the beard under the cheek
		...( [ [ 0.405, - 0.085, 0.045 ], [ 0.4, - 0.135, 0.05 ] ] as const ).map( ( [ x, y, l ] ): Stroke => ( { line: [ [ x, y ], [ x - 0.4 * l, y + 0.2 * l ], [ x - 0.85 * l, y - 0.02 * l ], [ x - 1.5 * l, y + 0.3 * l ] ], wide: [ 0.008, 0.012, 0.009, 0.002 ], high: 0.007 } ) ),
		...[ 0, 0.021, 0.04 ].map( ( d ) => line( [ [ 0.66, - 0.232 - d ], [ 0.585, - 0.25 - d ], [ 0.51, - 0.226 - d ], [ 0.43, - 0.25 - d ], [ 0.35, - 0.222 - d ], [ 0.27, - 0.24 - d ], [ 0.18, - 0.215 - d ] ], 0.0045, 0.006, { cut: true, swell: 'crest' } ) ),
		// the hair of the brow, combed back over it
		...combed( [ [ 0.53, 0.246 ], [ 0.475, 0.222 ], [ 0.42, 0.176 ], [ 0.37, 0.122 ], [ 0.31, 0.095 ] ], 5, [ - 0.013, 0.0105 ] ), ...combed( [ [ 0.34, 0.2 ], [ 0.28, 0.2 ], [ 0.22, 0.17 ], [ 0.15, 0.17 ] ], 4, [ 0.004, 0.0125 ] ),
		// the mane behind the cheek: fans of hair about each snail
		...[ [ 0.088, 0.045 ], [ 0.07, - 0.075 ], [ 0.1, - 0.19 ] ].flatMap( ( [ x, y ] ) => [ 0.052, 0.064, 0.076, 0.088 ].map( ( r ) => line( Array.from( { length: 9 }, ( _, k ): Point => { const a = Math.PI * ( 0.62 + 0.76 * k / 8 ); return [ x + r * Math.cos( a ), y + r * Math.sin( a ) ]; } ), 0.004, 0.006, { cut: true, swell: 'crest' } ) ) ),
		// scales on the neck
		...laid( scaled( 0.52, 0.34, 0.075, 0.008 ), { at: [ - 0.19, 0 ], turn: - Math.PI / 2 } ),
	];
	const mass: Placed = { form: { kind: 'joined', soft: 0.04, of: [
		limb( [ [ - 0.98, 0, 0, 0.258 ], [ - 0.3, 0, 0, 0.258 ], [ 0.08, - 0.012, 0, 0.262 ] ], { soft: 0.02 }, 0.9 ),
		ball( [ 0.1, - 0.03, 0 ], [ 0.56, 0.55, 0.49 ] ), ball( [ 0.34, 0.03, 0 ], [ 0.6, 0.45, 0.43 ] ), limb( [ [ 0.36, 0, 0, 0.18 ], [ 0.58, 0.01, 0, 0.15 ], [ 0.72, 0.05, 0, 0.13 ] ], {}, 1.05 ),
		...both( ( e ) => [ ball( [ 0.255, - 0.105, e * 0.135 ], [ 0.31, 0.28, 0.25 ], { soft: 0.014 } ), ball( [ 0.41, 0.165, e * 0.085 ], [ 0.36, 0.18, 0.22 ], { soft: 0.03 } ), ball( [ 0.545, 0.045, e * 0.125 ], [ 0.25, 0.1, 0.13 ], { soft: 0.02 } ) ] ),
		// the lip, cut as a slab, and what rolls up at its top
		{ form: { kind: 'sawn', thick: 0.335, line: [ [ 0.76, 0.15 ], [ 0.8, 0.22 ], [ 0.88, 0.26 ], ...rim, [ 0.448, - 0.112 ], [ 0.46, 0.0 ], [ 0.55, 0.075 ], [ 0.66, 0.1 ] ] }, soft: 0.012 },
		limb( [ [ 0.93, 0.21, 0, 0.055 ], [ 0.945, 0.13, 0, 0.055 ], [ 0.915, 0.055, 0, 0.045 ] ], { soft: 0.05 }, 2.3 ),
		// the jaw, its lip a roll all round
		limb( [ [ 0.04, - 0.2, 0, 0.1 ], [ 0.36, - 0.235, 0, 0.085 ], [ 0.62, - 0.222, 0, 0.074 ], [ 0.765, - 0.185, 0, 0.055 ] ], { soft: 0.025 }, 1.9 ),
		{ form: { kind: 'limb', line: [ [ 0.47, - 0.185, 0.165, 0.02 ], [ 0.62, - 0.182, 0.155, 0.034 ], [ 0.755, - 0.15, 0.118, 0.038 ], [ 0.812, - 0.138, 0.05, 0.036 ], [ 0.812, - 0.138, - 0.05, 0.036 ], [ 0.755, - 0.15, - 0.118, 0.038 ], [ 0.62, - 0.182, - 0.155, 0.034 ], [ 0.47, - 0.185, - 0.165, 0.02 ] ] }, soft: 0.012 },
	] }, carved: [ { on: 'front', of: side }, { on: 'back', of: laid( side, { flip: true } ) }, { on: 'far', of: [
		// clouds in low relief on the front of the lip
		...[ 0.03, 0.085, 0.14, 0.195 ].flatMap( ( y, j ) => ( j % 2 ? [ - 0.112, 0, 0.112 ] : [ - 0.056, 0.056 ] ).flatMap( ( x ) => [ 0.056, 0.043 ].map( ( r ) => line( Array.from( { length: 9 }, ( _, k ): Point => { const a = Math.PI * ( 0.04 + 0.92 * k / 8 ); return [ x + r * Math.cos( a ), y + 0.85 * r * Math.sin( a ) ]; } ), 0.0042, 0.006, { cut: true, swell: 'crest' } ) ) ) ),
	] } ] };
	const end: Carving[ 'of' ] = [ disc( - 0.018, - 0.022, 0.08, { high: 0.013, over: 0.012, swell: 'flat' } ), { line: scroll( - 0.018, - 0.022, 0.066, 0.05, 1.3, 0.8 ), wide: 0.0038, high: 0.005, cut: true, swell: 'crest', on: true } ];
	return [
		mass,
		{ form: { kind: 'turned', line: [ [ - 0.166, 0 ], [ - 0.166, 0 ], [ - 0.166, 0.095 ], [ - 0.158, 0.116 ], [ - 0.13, 0.128 ], [ 0, 0.133 ], [ 0.13, 0.128 ], [ 0.158, 0.116 ], [ 0.166, 0.095 ], [ 0.166, 0 ], [ 0.166, 0 ] ] }, at: [ ...roll, 0 ], turn: [ 0, Math.PI / 2, 0 ], soft: 0.016, carved: [ { on: 'near', of: end }, { on: 'far', of: laid( end, { flip: true } ) } ] },
		// the mouth, sawn through under the lip, then filled again behind the teeth
		limb( [ [ 1.0, - 0.075, 0, 0.05 ], [ 0.84, - 0.098, 0, 0.046 ], [ 0.7, - 0.152, 0, 0.022 ], [ 0.5, - 0.165, 0, 0.013 ] ], { less: true, soft: 0.006 }, 8 ), limb( [ [ 0.44, - 0.14, 0, 0.055 ], [ 0.66, - 0.13, 0, 0.055 ], [ 0.73, - 0.1, 0, 0.05 ] ], { soft: 0.004 }, 2.1 ),
		...[ - 0.105, - 0.063, - 0.021, 0.021, 0.063, 0.105 ].map( ( z ) => ( { form: { kind: 'box', size: [ 0.03, 0.05, 0.038 ] }, at: [ 0.815 - 1.7 * z * z, - 0.062, z ], soft: 0.004 } as Placed ) ),
		...both( ( e ) => [
			...[ 0.765, 0.725, 0.685 ].map( ( x, k ) => ( { form: { kind: 'box', size: [ 0.036, 0.05, 0.03 ] }, at: [ x, - 0.072 - 0.015 * k, e * ( 0.122 + 0.1 * ( 0.765 - x ) ) ], soft: 0.004 } as Placed ) ),
			limb( [ [ 0.6, - 0.075, e * 0.158, 0.024 ], [ 0.612, - 0.125, e * 0.17, 0.018 ], [ 0.588, - 0.17, e * 0.17, 0.006 ] ], { soft: 0.004 } ),
			// the wing of the nose behind the roll
			ball( [ 0.662, 0.146, e * 0.088 ], [ 0.15, 0.225, 0.165 ], { turn: [ 0, 0, 0.42 ], soft: 0.012 } ), ball( [ 0.715, 0.222, e * 0.135 ], [ 0.045, 0.034, 0.06 ], { less: true, soft: 0.01 } ),
			// the eye: a hollow, the ball in it with its lids, and the brow over all
			ball( [ 0.468, 0.098, e * 0.232 ], [ 0.25, 0.17, 0.16 ], { less: true, turn: [ 0, 0, 0.42 ], soft: 0.022 } ),
			ball( [ 0.472, 0.096, e * 0.155 ], [ 0.172, 0.112, 0.118 ], { turn: [ 0, 0, 0.42 ], soft: 0.004, carved: [ { on: e > 0 ? 'front' : 'back', of: laid( [ line( Array.from( { length: 13 }, ( _, k ): Point => { const a = 2 * Math.PI * k / 12; return [ 0.026 + 0.021 * Math.cos( a ), 0.021 * Math.sin( a ) ]; } ), 0.0035, 0.005, { cut: true, swell: 'crest' } ), ...[ - 0.03, - 0.047 ].map( ( x ) => line( [ [ x - 0.006, - 0.045 ], [ x + 0.004, 0 ], [ x - 0.006, 0.045 ] ], 0.0035, 0.0045, { cut: true, swell: 'crest' } ) ) ], { flip: e < 0 } ) } ] } ),
			limb( [ [ 0.592, 0.15, e * 0.1, 0.028 ], [ 0.55, 0.196, e * 0.132, 0.044 ], [ 0.48, 0.206, e * 0.158, 0.056 ], [ 0.4, 0.162, e * 0.184, 0.058 ], [ 0.325, 0.096, e * 0.2, 0.05 ], [ 0.262, 0.058, e * 0.212, 0.04 ] ], { soft: 0.03 } ),
			// the ear, a leaf with a snail at its root
			limb( [ [ 0.252, 0.05, e * 0.222, 0.034 ], [ 0.18, 0.082, e * 0.236, 0.05 ], [ 0.112, 0.122, e * 0.24, 0.036 ], [ 0.07, 0.15, e * 0.24, 0.012 ] ], { soft: 0.008 } ), limb( [ [ 0.225, 0.064, e * 0.282, 0.014 ], [ 0.165, 0.092, e * 0.288, 0.024 ], [ 0.105, 0.128, e * 0.276, 0.014 ] ], { less: true, soft: 0.008 } ), curled( [ 0.252, 0.012, e * 0.228 ], [ 0.15, - 0.1, e ], 0.034 ),
			// the horn lies back along the top
			limb( [ [ 0.33, 0.2, e * 0.09, 0.036 ], [ 0.17, 0.236, e * 0.112, 0.046 ], [ - 0.02, 0.254, e * 0.13, 0.044 ], [ - 0.2, 0.262, e * 0.142, 0.038 ], [ - 0.34, 0.262, e * 0.146, 0.03 ] ], { soft: 0.012 } ), limb( [ [ 0.07, 0.25, e * 0.124, 0.036 ], [ 0.02, 0.29, e * 0.13, 0.026 ], [ - 0.005, 0.302, e * 0.13, 0.018 ] ], { soft: 0.014 } ),
			// snails: at the chin, and down the neck behind the cheek
			curled( [ 0.6, - 0.2, e * 0.148 ], [ 0.1, - 0.12, e ], 0.042 ), curled( [ 0.088, 0.045, e * 0.226 ], [ 0, 0.1, e ], 0.036 ), curled( [ 0.07, - 0.075, e * 0.23 ], [ 0, - 0.05, e ], 0.038 ), curled( [ 0.1, - 0.19, e * 0.198 ], [ 0, - 0.4, e ], 0.036 ),
		] ),
	];

}
