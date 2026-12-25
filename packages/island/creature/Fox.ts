// The red fox ( Vulpes vulpes ): shoulder 0.38 m, head and body 0.66 m. Millimetres.
//
// The bones' joints are measured on two mounted skeletons, for a skull of 147 mm. The skin over them is
// pulled to what tools/island/creature/measures/fox.mjs measures on scans and pictures of the same size.
import type { Kind } from '../../render/creature/Creature.ts';
import type { Vec } from '../../render/creature/Vec.ts';
import { FOX_COAT } from './FoxCoat.ts';
import { EYE, WHISKERS } from './FoxHead.ts';
import { gallop, trot, walk } from './Gaits.ts';

const TAIL: Vec[] = [ [ 0, 322, - 235 ], [ 0, 298, - 269 ], [ 0, 268, - 299 ], [ 0, 236, - 326 ], [ 0, 204, - 353 ], [ 0, 174, - 383 ], [ 0, 147, - 415 ], [ 0, 123, - 449 ], [ 0, 102, - 486 ], [ 0, 84, - 524 ] ];

/** Whiskers in rows on the lip, swept back, and a few over the eye and under the chin. */
const whiskers = () => {

	const all: NonNullable<Kind['whiskers']> = [], add = ( from: Vec, way: Vec, long: number, sag: number, r = 0.13 ) => {

		const l = Math.hypot( ...way ), d = way.map( ( v ) => v / l );
		all.push( { in: 'head', bone: 'head', r, points: [ 0, 0.3, 0.65, 1 ].map( ( s ): Vec => [ from[ 0 ] + d[ 0 ] * long * s - 0.1 * long * s * s, from[ 1 ] + d[ 1 ] * long * s - sag * s * s, from[ 2 ] + d[ 2 ] * long * s - 0.12 * long * s * s ] ) } );

	};
	WHISKERS.forEach( ( root, i ) => { const row = Math.floor( i / 5 ), k = i % 5; add( root, [ 0.95 - k * 0.07, 0.3 - row * 0.22 - k * 0.02, - 0.45 - k * 0.16 ], 24 + k * 10 - row * 2, 5 + k * 2, 0.12 + k * 0.014 ); } );
	add( [ 15.4, 11.6, 5.5 ], [ 0.35, 0.75, 0.55 ], 38, 3, 0.1 );
	add( [ 16.4, 11.4, 4 ], [ 0.45, 0.62, 0.65 ], 42, 4, 0.1 );
	add( [ 16.8, 12.6, 3 ], [ 0.55, 0.8, 0.3 ], 32, 2, 0.09 );
	add( [ 6, - 49.5, 52 ], [ 0.4, - 0.85, - 0.4 ], 20, 2, 0.08 );
	add( [ 8, - 51.5, 45 ], [ 0.5, - 0.8, - 0.5 ], 24, 2, 0.08 );
	add( [ 27, - 29, - 6 ], [ 0.8, - 0.35, - 0.6 ], 34, 4, 0.09 );
	return all;

};

export const FOX: Kind = {
	name: 'fox',
	unit: 0.001,
	bones: [
		{ name: 'pelvis', from: [ 0, 351, - 160 ], to: [ 0, 324, - 233 ] },
		{ name: 'loin', parent: 'pelvis', from: [ 0, 351, - 160 ], to: [ 0, 357, - 60 ] },
		{ name: 'back', parent: 'loin', from: [ 0, 357, - 60 ], to: [ 0, 347, 50 ] },
		{ name: 'chest', parent: 'back', from: [ 0, 347, 50 ], to: [ 0, 326, 172 ] },
		{ name: 'neck1', parent: 'chest', from: [ 0, 326, 172 ], to: [ 0, 352, 222 ] },
		{ name: 'neck2', parent: 'neck1', from: [ 0, 352, 222 ], to: [ 0, 378, 263 ] },
		{ name: 'head', parent: 'neck2', from: [ 0, 392, 285 ], to: [ 0, 340, 421 ] },
		{ name: 'jaw', parent: 'head', from: [ 0, 371, 305 ], to: [ 0, 318, 398 ] },
		{ name: 'ear', parent: 'head', from: [ 37, 397, 291.5 ], to: [ 68, 462, 321 ] },
		{ name: 'eye', parent: 'head', from: [ 24.5, 377.2, 348.6 ], to: [ 26.6, 374.7, 357.3 ] },
		...TAIL.slice( 0, - 1 ).map( ( from, i ) => ( { name: `tail${ i + 1 }`, parent: i ? `tail${ i }` : 'pelvis', from, to: TAIL[ i + 1 ] } ) ),
		{ name: 'scapula', parent: 'chest', from: [ 24, 356, 124 ], to: [ 38, 290, 165 ] },
		{ name: 'humerus', parent: 'scapula', from: [ 38, 290, 165 ], to: [ 36, 200, 88 ] },
		{ name: 'radius', parent: 'humerus', from: [ 36, 200, 88 ], to: [ 32, 77, 95 ] },
		{ name: 'hand', parent: 'radius', from: [ 32, 77, 95 ], to: [ 32, 20, 104 ] },
		{ name: 'fingers', parent: 'hand', from: [ 32, 20, 104 ], to: [ 32, 7, 134 ] },
		{ name: 'femur', parent: 'pelvis', from: [ 33, 325, - 185 ], to: [ 37, 218, - 108 ] },
		{ name: 'tibia', parent: 'femur', from: [ 37, 218, - 108 ], to: [ 33, 104, - 198 ] },
		{ name: 'foot', parent: 'tibia', from: [ 33, 104, - 198 ], to: [ 33, 20, - 188 ] },
		{ name: 'toes', parent: 'foot', from: [ 33, 20, - 188 ], to: [ 33, 7, - 158 ] },
	],
	// (between the eyes, with the palate level)
	frames: { head: { at: [ 0, 376.8, 349.3 ], pitch: 15 } },
	coat: FOX_COAT,
	eyes: [ { bone: 'eye', in: 'head', at: EYE, radius: 8.2, look: [ 0.22, - 0.02, 0.97 ], iris: [ 0.15, 0.07, 0.018 ], inner: [ 0.27, 0.15, 0.045 ], broad: 0.74, pupil: [ 0.1, 0.32 ], white: [ 0.02, 0.014, 0.012 ] } ],
	whiskers: whiskers(),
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
