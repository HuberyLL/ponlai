// The red fox ( Vulpes vulpes ): shoulder 0.38 m, head and body 0.66 m. Millimetres.
//
// The bones' lengths are measured on mounted skeletons, scaled to a skull of 145 mm; the outlines on
// photographs from the side and the front, less the fur that stands on them.
import type { Kind } from '../../render/creature/Creature.ts';
import type { Cord, Flesh } from '../../render/creature/Flesh.ts';
import type { Vec } from '../../render/creature/Vec.ts';
import { FOX_COAT } from './FoxCoat.ts';
import { EYE, LIDS } from './FoxHead.ts';
import { gallop, trot, walk } from './Gaits.ts';

const TAIL: Vec[] = [ [ 0, 322, - 235 ], [ 0, 298, - 269 ], [ 0, 268, - 299 ], [ 0, 236, - 326 ], [ 0, 204, - 353 ], [ 0, 174, - 383 ], [ 0, 147, - 415 ], [ 0, 123, - 449 ], [ 0, 102, - 486 ], [ 0, 84, - 524 ] ];

/** A paw's four toes: knuckle, joint, joint, tip; the inner two reach further. */
const toes = ( bone: string, x: number, z: number, wide: number, k = 1 ): Cord[] => [ - 1.45, - 0.5, 0.5, 1.45 ].map( ( s, i ) => {

	const outer = i === 0 || i === 3, X = x + s * wide * 0.8, W = x + s * wide * 1.02;
	const reach = outer ? [ - 3, 8, 16, 21 ] : [ 0, 13, 23, 29 ];
	return { kind: 'cord', name: `toe${ i }`, bone, blend: 3, points: [ [ X, 18, z + reach[ 0 ] * k ], [ ( X + W ) / 2, outer ? 14.5 : 16.5, z + reach[ 1 ] * k ], [ W, 9, z + reach[ 2 ] * k ], [ W, 6.6, z + reach[ 3 ] * k ] ], r: [ 5.6, 5.8, 5.4, 4.2 ] };

} );

const HEAD: Flesh[] = [
	{ kind: 'loft', name: 'cranium', in: 'head', bone: 'head', blend: 8, ends: [ 12, 9 ], sections: [
		{ at: [ 0, 8, - 82 ], wide: 18, up: 14, down: 14 },
		{ at: [ 0, 6, - 66 ], wide: 27, up: 31, down: 24 },
		{ at: [ 0, 5, - 45 ], wide: 30, up: 34, down: 28 },
		{ at: [ 0, 4, - 25 ], wide: 28.5, up: 31.5, down: 28 },
		{ at: [ 0, 2, - 8 ], wide: 25, up: 26.5, down: 25 },
		{ at: [ 0, 0, 6 ], wide: 13.6, up: 20.5, down: 22 },
		{ at: [ 0, - 4, 19 ], wide: 10.6, up: 11.5, down: 18 },
		{ at: [ 0, - 9, 34 ], wide: 10.5, up: 9.2, down: 14 },
	] },
	{ kind: 'loft', name: 'muzzle', in: 'head', bone: 'head', blend: 9, ends: [ 12, 7 ], sections: [
		{ at: [ 0, - 14, - 10 ], wide: 21, up: 19, down: 16, full: 1.9 },
		{ at: [ 0, - 14, 10 ], wide: 18.4, up: 19.5, down: 16, full: 1.8 },
		{ at: [ 0, - 16, 28 ], wide: 17.5, up: 19, down: 15.5, full: 1.75, fullBelow: 2.2 },
		{ at: [ 0, - 18, 42 ], wide: 15.5, up: 15.5, down: 15, full: 1.8, fullBelow: 2.4 },
		{ at: [ 0, - 20, 55 ], wide: 14.5, up: 12.5, down: 13.5, full: 1.9, fullBelow: 2.4 },
		{ at: [ 0, - 21, 65 ], wide: 13, up: 9.5, down: 12.5, full: 2, fullBelow: 2.3 },
		{ at: [ 0, - 22, 71 ], wide: 10, up: 8, down: 10 },
	] },
	{ kind: 'cord', name: 'zygoma', in: 'head', bone: 'head', blend: 14, points: [ [ 19, - 14, 10 ], [ 28, - 13, - 10 ], [ 34, - 10, - 30 ], [ 33, - 5, - 50 ] ], r: [ 6, 8, 9, 7 ] },
	{ kind: 'ball', name: 'masseter', in: 'head', bone: 'head', blend: 15, at: [ 24, - 22, - 28 ], r: [ 10, 20, 24 ] },
	{ kind: 'ball', name: 'cheek', in: 'head', bone: 'head', blend: 14, at: [ 15.5, - 25, - 4 ], r: [ 7, 13, 20 ], turn: [ 0, 16, 0 ] },
	{ kind: 'cord', name: 'brow', in: 'head', bone: 'head', blend: 11, points: [ [ 7.5, 5, 16 ], [ 13.5, 9.2, 6.5 ], [ 22, 9.8, - 4 ], [ 27, 7.4, - 17 ] ], r: [ 2.6, 3.8, 4.4, 4.5 ] },
	{ kind: 'ball', name: 'temple', in: 'head', bone: 'head', blend: 10, at: [ 21, 15, - 38 ], r: [ 11, 14, 24 ] },
	{ kind: 'loft', name: 'mandible', in: 'head', bone: 'jaw', blend: 2.4, ends: [ 6, 10 ], sections: [
		{ at: [ 0, - 37.5, 58.5 ], wide: 9, up: 9, down: 3.4 },
		{ at: [ 0, - 39, 50 ], wide: 11.6, up: 12, down: 5.8 },
		{ at: [ 0, - 40, 39 ], wide: 14.6, up: 14, down: 8 },
		{ at: [ 0, - 39.5, 22 ], wide: 17.8, up: 15, down: 11 },
		{ at: [ 0, - 36.5, 5 ], wide: 21.6, up: 16, down: 14 },
		{ at: [ 0, - 32, - 15 ], wide: 24, up: 14, down: 17, bone: 'head' },
		{ at: [ 0, - 26, - 38 ], wide: 25, up: 16, down: 18, bone: 'head' },
	] },
	{ kind: 'ball', name: 'whiskerpad', in: 'head', bone: 'head', blend: 6, at: [ 10.8, - 25, 56 ], r: [ 9.2, 9, 14.5 ], turn: [ 6, 8, 0 ] },
	{ kind: 'cord', name: 'upperLip', in: 'head', bone: 'head', blend: 7, points: [ [ 5.4, - 29.4, 69 ], [ 12, - 29.6, 59 ], [ 14.6, - 30, 44 ], [ 16.6, - 31, 28 ], [ 18.8, - 33, 11 ], [ 21, - 33, - 4 ] ], r: [ 4.2, 5, 5.2, 5, 5, 5 ] },
	{ kind: 'cord', name: 'mouth', in: 'head', bone: 'head', cut: true, blend: 1.6, points: [ [ 0, - 34.5, 74 ], [ 7, - 34.6, 69 ], [ 12, - 34.4, 58 ], [ 14.6, - 35, 44 ], [ 17.4, - 36, 28 ], [ 20.5, - 38, 10 ] ], r: [ 0.4, 0.5, 0.6, 0.8, 1, 1 ] },
	// the eye: a lid all over the ball, then the ball and the slit taken out of it
	{ kind: 'ball', name: 'lid', in: 'head', bone: 'head', blend: 8, at: EYE, r: [ 9.6, 9.6, 9.6 ] },
	{ kind: 'cord', name: 'lacrimal', in: 'head', bone: 'head', blend: 7, points: [ [ 14.6, - 6, 5 ], [ 11, - 8.5, 12 ] ], r: [ 3, 2.4 ] },
	{ kind: 'ball', name: 'socket', in: 'head', bone: 'head', cut: true, blend: 0.2, at: EYE, r: [ 8.3, 8.3, 8.3 ] },
	{ kind: 'lids', name: 'slit', in: 'head', bone: 'head', cut: true, blend: 0.6, at: EYE, ...LIDS, deep: 16, edge: [
		{ at: - 11.4, top: - 1.6, bottom: - 2.3 }, { at: - 8.6, top: 0.6, bottom: - 3 }, { at: - 5.4, top: 2.7, bottom: - 4 }, { at: - 2.4, top: 3.8, bottom: - 4.7 },
		{ at: 1, top: 4, bottom: - 4.6 }, { at: 4, top: 3.3, bottom: - 3.6 }, { at: 6.8, top: 1.8, bottom: - 1.8 }, { at: 8.8, top: 0.3, bottom: - 0.2 },
	] },
	// the nose: a pad with two nostrils that run out into a slit to the side, and the furrow under it
	{ kind: 'ball', name: 'nose', in: 'head', bone: 'head', blend: 1.6, at: [ 0, - 18.8, 70.9 ], r: [ 9, 6.7, 8.6 ] },
	{ kind: 'ball', name: 'noseLow', in: 'head', bone: 'head', blend: 3.5, at: [ 0, - 23.6, 70 ], r: [ 5, 5.6, 7 ] },
	{ kind: 'cord', name: 'nostril', in: 'head', bone: 'head', cut: true, blend: 1, points: [ [ 3.6, - 19.6, 80 ], [ 4.6, - 20.2, 74.5 ], [ 4.4, - 20, 69 ] ], r: [ 2.3, 2.1, 1.6 ] },
	{ kind: 'cord', name: 'nostrilSlit', in: 'head', bone: 'head', cut: true, blend: 0.7, points: [ [ 4.6, - 20.6, 78.5 ], [ 7.2, - 22.6, 76 ], [ 9.4, - 23.4, 71.5 ] ], r: [ 1.3, 0.8, 0.5 ] },
	{ kind: 'cord', name: 'philtrum', in: 'head', bone: 'head', cut: true, blend: 0.8, points: [ [ 0, - 21, 79.4 ], [ 0, - 26, 77.6 ], [ 0, - 33, 73.4 ] ], r: [ 0.4, 0.5, 0.35 ] },
	{ kind: 'ear', name: 'ear', in: 'head', bone: 'ear', blend: 9, at: [ 33, 5, - 61 ], tip: [ 65, 73, - 57 ], face: [ 0.55, - 0.1, 0.83 ], rows: [
		{ at: 0, round: 18, front: 100, back: 130, ridge: 15, thick: 3.6 },
		{ at: 0.18, round: 21.5, front: 88, back: 104, ridge: 18, thick: 3 },
		{ at: 0.36, round: 24, front: 72, back: 80, ridge: 18, thick: 2.4 },
		{ at: 0.56, round: 24, front: 55, back: 60, ridge: 14.5, thick: 2 },
		{ at: 0.76, round: 22, front: 38, back: 42, ridge: 9, thick: 1.7 },
		{ at: 0.91, round: 17, front: 24, back: 27, ridge: 4, thick: 1.5 },
		{ at: 1, round: 9, front: 10, back: 10, ridge: 1, thick: 1.4 },
	] },
	{ kind: 'ball', name: 'conch', in: 'head', bone: 'head', blend: 10, at: [ 29, 2, - 60 ], r: [ 13, 15, 19 ] },
];

/** Whiskers in rows on the lip, swept back, and a few over the eye and under the chin. */
const whiskers = () => {

	const all: NonNullable<Kind['whiskers']> = [], add = ( from: Vec, way: Vec, long: number, sag: number, r = 0.13 ) => {

		const l = Math.hypot( ...way ), d = way.map( ( v ) => v / l );
		all.push( { in: 'head', bone: 'head', r, points: [ 0, 0.3, 0.65, 1 ].map( ( s ): Vec => [ from[ 0 ] + d[ 0 ] * long * s - 0.1 * long * s * s, from[ 1 ] + d[ 1 ] * long * s - sag * s * s, from[ 2 ] + d[ 2 ] * long * s - 0.12 * long * s * s ] ) } );

	};
	for ( let row = 0; row < 4; row ++ ) for ( let k = 0; k < 5; k ++ ) add( [ 15.6 + k * 0.1 - row * 0.5, - 19.5 - row * 3.1 - k * 0.3, 62 - k * 4.4 - row * 0.8 ], [ 0.95 - k * 0.07, 0.3 - row * 0.22 - k * 0.02, - 0.45 - k * 0.16 ], 24 + k * 10 - row * 2, 5 + k * 2, 0.1 + k * 0.012 );
	add( [ 17, 13.5, 7 ], [ 0.4, 0.95, 0.1 ], 34, - 2, 0.1 );
	add( [ 19, 14.5, 4 ], [ 0.55, 0.9, - 0.05 ], 40, - 2, 0.1 );
	add( [ 21, 14.5, 1 ], [ 0.7, 0.8, - 0.2 ], 30, - 1, 0.09 );
	add( [ 6, - 47, 50 ], [ 0.4, - 0.85, - 0.4 ], 20, 2, 0.08 );
	add( [ 9, - 46.5, 44 ], [ 0.5, - 0.8, - 0.5 ], 24, 2, 0.08 );
	add( [ 27, - 29, - 6 ], [ 0.8, - 0.35, - 0.6 ], 34, 4, 0.09 );
	return all;

};

const claws = ( bone: string, x: number, z: number, wide: number, k = 1 ): NonNullable<Kind['claws']> => [ - 1.45, - 0.5, 0.5, 1.45 ].map( ( s, i ) => {

	const X = x + s * wide * 1.02, Z = z + ( i === 0 || i === 3 ? 21 : 29 ) * k;
	return { bone, points: [ [ X, 9.5, Z + 0.5 ], [ X, 9, Z + 5.5 ], [ X, 6.4, Z + 9.6 ], [ X, 2.2, Z + 12 ] ], r: [ 2, 1.75, 1.15, 0.2 ] };

} );

export const FOX: Kind = {
	name: 'fox',
	unit: 0.001,
	bones: [
		{ name: 'pelvis', from: [ 0, 343, - 160 ], to: [ 0, 322, - 235 ] },
		{ name: 'loin', parent: 'pelvis', from: [ 0, 343, - 160 ], to: [ 0, 347, - 60 ] },
		{ name: 'back', parent: 'loin', from: [ 0, 347, - 60 ], to: [ 0, 338, 50 ] },
		{ name: 'chest', parent: 'back', from: [ 0, 338, 50 ], to: [ 0, 312, 172 ] },
		{ name: 'neck1', parent: 'chest', from: [ 0, 312, 172 ], to: [ 0, 338, 220 ] },
		{ name: 'neck2', parent: 'neck1', from: [ 0, 338, 220 ], to: [ 0, 368, 258 ] },
		{ name: 'head', parent: 'neck2', from: [ 0, 392, 285 ], to: [ 0, 340, 421 ] },
		{ name: 'jaw', parent: 'head', from: [ 0, 371, 305 ], to: [ 0, 318, 398 ] },
		{ name: 'ear', parent: 'head', from: [ 37, 398, 290 ], to: [ 62, 468, 312 ] },
		{ name: 'eye', parent: 'head', from: [ 20.6, 377.2, 348.6 ], to: [ 22.7, 374.7, 357.3 ] },
		...TAIL.slice( 0, - 1 ).map( ( from, i ) => ( { name: `tail${ i + 1 }`, parent: i ? `tail${ i }` : 'pelvis', from, to: TAIL[ i + 1 ] } ) ),
		{ name: 'scapula', parent: 'chest', from: [ 24, 356, 124 ], to: [ 38, 290, 165 ] },
		{ name: 'humerus', parent: 'scapula', from: [ 38, 290, 165 ], to: [ 36, 200, 88 ] },
		{ name: 'radius', parent: 'humerus', from: [ 36, 200, 88 ], to: [ 32, 77, 95 ] },
		{ name: 'hand', parent: 'radius', from: [ 32, 77, 95 ], to: [ 32, 20, 104 ] },
		{ name: 'fingers', parent: 'hand', from: [ 32, 20, 104 ], to: [ 32, 7, 134 ] },
		{ name: 'femur', parent: 'pelvis', from: [ 33, 325, - 185 ], to: [ 37, 222, - 114 ] },
		{ name: 'tibia', parent: 'femur', from: [ 37, 222, - 114 ], to: [ 33, 104, - 198 ] },
		{ name: 'foot', parent: 'tibia', from: [ 33, 104, - 198 ], to: [ 33, 20, - 188 ] },
		{ name: 'toes', parent: 'foot', from: [ 33, 20, - 188 ], to: [ 33, 7, - 158 ] },
	],
	// (between the eyes, with the palate level)
	frames: { head: { at: [ 0, 376.8, 349.3 ], pitch: 15 } },
	flesh: [
		{ kind: 'loft', name: 'trunk', blend: 14, ends: [ 14, 22 ], sections: [
			{ at: [ 0, 318, - 238 ], wide: 18, up: 17, down: 20, bone: 'pelvis' },
			{ at: [ 0, 315, - 215 ], wide: 31, up: 36, down: 36, bone: 'pelvis' },
			{ at: [ 0, 315, - 185 ], wide: 39, up: 47, down: 46, bone: 'pelvis' },
			{ at: [ 0, 318, - 150 ], wide: 40, up: 50, down: 45, bone: 'pelvis' },
			{ at: [ 0, 320, - 105 ], wide: 38, up: 49, down: 42, bone: 'loin' },
			{ at: [ 0, 318, - 60 ], wide: 40, up: 50, down: 48, bone: 'loin' },
			{ at: [ 0, 312, - 10 ], wide: 45, up: 53, down: 61, full: 2.1, bone: 'back' },
			{ at: [ 0, 306, 45 ], wide: 48, up: 56, down: 71, full: 2.1, bone: 'back' },
			{ at: [ 0, 302, 95 ], wide: 45, up: 59, down: 75, bone: 'chest' },
			{ at: [ 0, 302, 135 ], wide: 38, up: 57, down: 70, bone: 'chest' },
			{ at: [ 0, 304, 165 ], wide: 30, up: 45, down: 52, bone: 'chest' },
		] },
		{ kind: 'loft', name: 'neck', blend: 16, ends: [ 24, 12 ], sections: [
			{ at: [ 0, 314, 150 ], wide: 33, up: 40, down: 56, bone: 'chest' },
			{ at: [ 0, 328, 195 ], wide: 34, up: 36, down: 48, bone: 'neck1' },
			{ at: [ 0, 348, 233 ], wide: 33, up: 38, down: 44, bone: 'neck2' },
			{ at: [ 0, 372, 266 ], wide: 32, up: 40, down: 43, bone: 'neck2' },
			{ at: [ 0, 388, 292 ], wide: 30, up: 27, down: 38, bone: 'head' },
		] },
		// (the tongue's root, the glands and loose skin: the line from the jaw to the breast runs aslant)
		{ kind: 'loft', name: 'throat', blend: 16, ends: [ 10, 14 ], sections: [
			{ at: [ 0, 353, 330 ], wide: 17, up: 10, down: 17, bone: 'head' },
			{ at: [ 0, 344, 306 ], wide: 25, up: 20, down: 31, bone: 'head' },
			{ at: [ 0, 325, 272 ], wide: 29, up: 24, down: 37, bone: 'neck2' },
			{ at: [ 0, 302, 230 ], wide: 29, up: 22, down: 32, bone: 'neck1' },
			{ at: [ 0, 282, 192 ], wide: 25, up: 18, down: 24, bone: 'chest' },
		] },
		{ kind: 'ball', name: 'breast', bone: 'chest', blend: 16, at: [ 0, 268, 166 ], r: [ 23, 32, 20 ] },
		{ kind: 'loft', name: 'arm', blend: 20, ends: [ 12, 8 ], sections: [
			{ at: [ 21, 356, 122 ], wide: 7, up: 16, down: 20, bone: 'scapula' },
			{ at: [ 28, 330, 132 ], wide: 12, up: 22, down: 30, bone: 'scapula' },
			{ at: [ 35, 300, 145 ], wide: 14.5, up: 23, down: 34, bone: 'scapula' },
			{ at: [ 37, 275, 140 ], wide: 15, up: 24, down: 36, bone: 'humerus' },
			{ at: [ 37, 245, 118 ], wide: 14.5, up: 22, down: 32, bone: 'humerus' },
			{ at: [ 36.5, 215, 98 ], wide: 13, up: 17, down: 21, bone: 'humerus' },
			{ at: [ 36, 195, 90 ], wide: 12, up: 14, down: 14, bone: 'radius' },
		] },
		{ kind: 'ball', name: 'elbow', bone: 'radius', blend: 7, at: [ 36.5, 207, 73 ], r: [ 5.5, 11, 6.5 ] },
		{ kind: 'loft', name: 'forearm', blend: 5, ends: [ 8, 13 ], sections: [
			{ at: [ 36, 203, 90 ], wide: 11.5, up: 13, down: 13, bone: 'radius' },
			{ at: [ 35, 180, 90 ], wide: 11, up: 12.5, down: 12, bone: 'radius' },
			{ at: [ 34, 150, 91 ], wide: 9.2, up: 10.5, down: 10, bone: 'radius' },
			{ at: [ 33, 115, 93 ], wide: 7.8, up: 8.8, down: 8.2, bone: 'radius' },
			{ at: [ 32.5, 90, 95 ], wide: 7.8, up: 8.4, down: 8.2, bone: 'radius' },
			{ at: [ 32, 77, 95.5 ], wide: 8.8, up: 8.4, down: 9, bone: 'hand' },
			{ at: [ 32, 62, 97 ], wide: 8.4, up: 7.4, down: 8, bone: 'hand' },
			{ at: [ 32, 42, 100 ], wide: 9.4, up: 7, down: 7.5, bone: 'hand' },
			{ at: [ 32, 25, 104 ], wide: 11, up: 7.6, down: 8, bone: 'fingers' },
		] },
		{ kind: 'ball', name: 'wristpad', bone: 'hand', blend: 3, at: [ 33, 71, 85 ], r: [ 4, 5, 4.5 ] },
		{ kind: 'cord', name: 'dewclaw', bone: 'hand', blend: 3, points: [ [ 25, 60, 97 ], [ 22.5, 51, 101 ] ], r: [ 4, 3.2 ] },
		...toes( 'fingers', 32, 104, 9.4 ),
		{ kind: 'ball', name: 'palm', bone: 'fingers', blend: 3, at: [ 32, 7.5, 106 ], r: [ 11, 6.5, 9 ] },
		{ kind: 'loft', name: 'thigh', blend: 20, ends: [ 14, 8 ], sections: [
			{ at: [ 27, 350, - 180 ], wide: 11, up: 38, down: 36, bone: 'pelvis' },
			{ at: [ 33, 325, - 180 ], wide: 18, up: 44, down: 48, bone: 'pelvis' },
			{ at: [ 36, 295, - 172 ], wide: 20.5, up: 45, down: 50, bone: 'femur' },
			{ at: [ 37, 262, - 155 ], wide: 19, up: 40, down: 45, bone: 'femur' },
			{ at: [ 37, 232, - 136 ], wide: 16, up: 28, down: 35, bone: 'femur' },
			{ at: [ 36, 208, - 138 ], wide: 13.5, up: 22, down: 26, bone: 'tibia' },
			{ at: [ 35, 180, - 152 ], wide: 11.5, up: 17, down: 19, bone: 'tibia' },
			{ at: [ 34, 150, - 171 ], wide: 9, up: 11.5, down: 12.5, bone: 'tibia' },
			{ at: [ 33.5, 125, - 188 ], wide: 7.6, up: 9, down: 9, bone: 'tibia' },
			{ at: [ 33, 105, - 198 ], wide: 8, up: 9.4, down: 9.5, bone: 'foot' },
			{ at: [ 33, 85, - 197 ], wide: 7.8, up: 8.2, down: 8.4, bone: 'foot' },
			{ at: [ 33, 55, - 194 ], wide: 7.8, up: 7.2, down: 7.6, bone: 'foot' },
			{ at: [ 33, 34, - 190 ], wide: 9.4, up: 7.4, down: 8, bone: 'foot' },
			{ at: [ 33, 22, - 187 ], wide: 10.6, up: 7.6, down: 8, bone: 'toes' },
		] },
		{ kind: 'ball', name: 'knee', bone: 'femur', blend: 8, at: [ 37, 226, - 113 ], r: [ 8, 12, 7 ] },
		{ kind: 'cord', name: 'achilles', bone: 'tibia', blend: 5, points: [ [ 35, 172, - 172 ], [ 34, 142, - 195 ], [ 33.5, 119, - 212 ] ], r: [ 5.5, 3.6, 4 ] },
		{ kind: 'ball', name: 'heel', bone: 'foot', blend: 5, at: [ 33.5, 112, - 213 ], r: [ 5, 8, 5.5 ] },
		...toes( 'toes', 33, - 188, 8.6, 0.96 ),
		{ kind: 'ball', name: 'sole', bone: 'toes', blend: 3, at: [ 33, 7.5, - 186 ], r: [ 10, 6.5, 8.5 ] },
		{ kind: 'loft', name: 'tail', blend: 12, ends: [ 10, 4 ], sections: TAIL.map( ( at, i ) => ( { at, wide: [ 15, 12.5, 10.5, 9, 8, 7, 6, 5.2, 4.4, 3 ][ i ], up: [ 15, 12.5, 10.5, 9, 8, 7, 6, 5.2, 4.4, 3 ][ i ], down: [ 15, 12.5, 10.5, 9, 8, 7, 6, 5.2, 4.4, 3 ][ i ], bone: `tail${ Math.min( 9, i + 1 ) }` } ) ) },
		...HEAD,
	],
	cell: 2.6,
	fine: [
		{ in: 'head', at: [ 0, - 16, 30 ], reach: 52, cell: 1.1 },
		{ in: 'head', at: [ 22, 0, 0 ], reach: 14, cell: 0.42 },
		{ in: 'head', at: [ 0, - 24, 70 ], reach: 14, cell: 0.45 },
		{ in: 'head', at: [ 50, 45, - 60 ], reach: 46, cell: 1 },
		{ at: [ 32, 8, 118 ], reach: 26, cell: 1.2 },
		{ at: [ 33, 8, - 174 ], reach: 26, cell: 1.2 },
	],
	box: { low: [ - 100, - 5, - 560 ], high: [ 100, 520, 450 ] },
	supple: { soft: 5, turns: 40 },
	coat: FOX_COAT,
	eyes: [ { bone: 'eye', in: 'head', at: EYE, radius: 8.2, look: [ 0.22, - 0.02, 0.97 ], iris: [ 0.27, 0.2, 0.085 ], inner: [ 0.4, 0.32, 0.16 ], broad: 0.74, pupil: [ 0.1, 0.32 ], white: [ 0.02, 0.014, 0.012 ] } ],
	whiskers: whiskers(),
	claws: [ ...claws( 'fingers', 32, 104, 9.4 ), ...claws( 'toes', 33, - 188, 8.6, 0.96 ) ],
	hide: { bare: [ 0.014, 0.012, 0.012 ], under: [ 0.13, 0.09, 0.07 ] },
	build: { trunk: [ 'pelvis', 'loin', 'back', 'chest' ], neck: [ 'neck1', 'neck2' ], head: 'head', jaw: 'jaw', ears: 'ear', eyes: 'eye', legs: [
		{ upper: 'femur', lower: 'tibia', foot: 'foot', toes: 'toes' },
		{ blade: 'scapula', upper: 'humerus', lower: 'radius', foot: 'hand', toes: 'fingers' },
	], swells: { loin: [ 0.02, 0.014 ], back: [ 0.034, 0.02 ], chest: [ 0.02, 0.012 ] } },
	gaits: { walk: walk( 325, 0.001 ), trot: trot( 325, 0.001 ), gallop: gallop( 325, 0.001 ) },
	breath: 0.4,
	acts: {
		// it stands, looks round at who is there, hears something and looks back
		look: { seconds: 6, loop: true, keys: [
			[ 0, { move: [ 4, - 4, 0 ], hips: [ 0, 0, 1.5 ], shoulders: [ - 2, 1, - 1 ], neck: [ - 26, 6, 0 ], head: [ - 4, 8, 0 ], ears: [ 0, 0, 0, 0 ], gaze: [ 2, 0 ], trail: [ 6, 8, 4, 6 ], feet: [ { at: [ 4, 0, - 34 ], slope: 8 }, { at: [ 2, 0, 26 ], slope: - 5 }, { at: [ 0, 0, 14 ], slope: - 3 }, { at: [ 0, 0, - 16 ], slope: 4 } ] } ],
			[ 1.4, { neck: [ - 27, 10, 0 ], head: [ - 4, 12, 0 ], gaze: [ 8, 0 ] } ],
			[ 2, { shoulders: [ - 2, 5, - 1 ], neck: [ - 24, 32, 4 ], head: [ 4, 52, 5 ], ears: [ 0, 0, 0, 0 ], gaze: [ 3, 1 ], trail: [ 6, 8, - 2, 10 ] } ],
			[ 3.3, { neck: [ - 24, 33, 4 ], head: [ 6, 54, 6 ], ears: [ 0, 0, 6, 4 ], gaze: [ 0, 1 ] } ],
			[ 3.6, { ears: [ 0, 0, 55, 10 ] } ],
			[ 4, { neck: [ - 25, 30, 3 ], head: [ 4, 48, 4 ], ears: [ 0, 0, 30, 6 ] } ],
			[ 4.8, { shoulders: [ - 2, 1, - 1 ], neck: [ - 27, 2, 0 ], head: [ - 5, 0, - 2 ], ears: [ 4, 0, 0, 0 ], gaze: [ - 4, 0 ], trail: [ 6, 8, 6, 2 ] } ],
		] },
	},
	trails: [ { bones: TAIL.slice( 1 ).map( ( _, i ) => `tail${ i + 1 }` ), swing: [ 7, 5 ], damp: 0.8, weight: 0.16 } ],
};
