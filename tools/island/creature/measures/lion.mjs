// The lion as the old masons cut it to guard a gate: the cat's body on legs like posts, short and sloping down to a
// small rump, a head two thirds as high as its shoulder, a brow that weighs on its eyes, a broad blunt muzzle, and
// a pair of tusks that come out at the corners of its upper lip, down and outward, and turn up.
import { lidLines } from '../lids.ts';
import cat from '../bases/cat.mjs';
import { standing } from '../joints.mjs';

// Narrow, under a heavy lid: the inner corner low, the outer one a little higher.
const EYE = { at: [ 35.2, 474.9, 439 ], ball: 16.3, lid: 17.2, out: [ 0.2, 0, 0.98 ], across: [ 0.975, 0.12, - 0.19 ], edge: [
	{ at: - 15, top: - 5.4, bottom: - 5.4 }, { at: - 11, top: - 1.4, bottom: - 7.4 }, { at: - 6, top: 2.2, bottom: - 7.8 }, { at: 0, top: 4.3, bottom: - 7 }, { at: 5, top: 4.8, bottom: - 5.4 }, { at: 10, top: 4.4, bottom: - 2.8 }, { at: 15.4, top: 2.2, bottom: 2.2 },
] }, LID = lidLines( EYE );

export default standing( cat, {
	name: 'lion', eye: EYE,
	bare: { nose: [ { kind: 'ball', name: 'nose', at: [ 0, 438.4, 485 ], r: [ 8.8, 5, 7.4 ], base: true }, { kind: 'ball', name: 'wings', at: [ 0, 434.5, 482 ], r: [ 12.4, 4.6, 8 ], base: true }, { kind: 'ball', name: 'foot', at: [ 0, 429, 481 ], r: [ 4, 6, 7 ], base: true } ], nostril: [ { kind: 'ball', name: 'nostril', at: [ 8.4, 434.6, 478 ], r: [ 4.4, 1.7, 7 ], base: true } ], lid: [ { kind: 'cord', name: 'upper', in: 'head', points: LID.above, r: LID.above.map( () => 0.9 ) }, { kind: 'cord', name: 'lower', in: 'head', points: LID.below, r: LID.below.map( () => 1.1 ) } ] },
	horns: [
		{ stuff: 'tusk', bone: 'head', beams: [ { path: [ [ 20, 430, 444 ], [ 28, 425, 449 ], [ 35.5, 420, 453 ], [ 42, 420, 455.5 ], [ 46.5, 426, 456 ], [ 48.5, 435, 453 ], [ 47, 444, 449 ] ], r: [ 4.6, 5, 4.7, 4.1, 3.2, 2.1, 0.3 ] } ], cell: 0.9, furrow: 0.04 },
		// ( the fangs of so big a head: the upper ones show below the lip, the lower ones stand before them )
		{ stuff: 'tooth', bone: 'head', beams: [ { path: [ [ 14.4, 438, 456 ], [ 15.2, 428, 459 ], [ 15.6, 418, 458 ], [ 15.2, 409.5, 453.6 ] ], r: [ 3.8, 3.7, 2.6, 0.4 ] } ], cell: 0.7, furrow: 0 },
		{ stuff: 'tooth', bone: 'jaw', beams: [ { path: [ [ 11.6, 417, 457.5 ], [ 12.8, 425, 461 ], [ 13.6, 433, 461 ], [ 13.8, 439.5, 458.6 ] ], r: [ 3.4, 3.1, 2, 0.35 ] } ], cell: 0.7, furrow: 0 },
	],
	build: {
		even: 70,
		swells: [
			// the eyes a lion's: half as large in so big a head, deep under a brow that comes down over their inner corners and swells above
			{ at: [ 35.2, 474.9, 439 ], reach: [ 40, 40, 40 ], by: [ 0.56, 0.56, 0.56 ], move: [ - 3, 2, 0 ] },
			{ at: [ 17, 497, 452 ], reach: [ 26, 20, 28 ], by: [ 1.15, 1, 1 ], move: [ 0, - 9, 17 ] },
			{ at: [ 40, 502, 436 ], reach: [ 32, 20, 30 ], by: [ 1.1, 1, 1 ], move: [ 4, - 3, 16 ] },
			{ at: [ 0, 522, 420 ], reach: [ 46, 40, 48 ], by: [ 1.1, 1, 1 ], move: [ 0, 8, 8 ], both: false },
			// ( the muzzle no longer than it is broad: a mask's )
			{ at: [ 0, 436, 474 ], reach: [ 62, 58, 60 ], move: [ 0, 3, - 9 ], both: false },
			// the nose broad and short, the lip full, the chin strong, the cheeks heavy
			{ at: [ 0, 444, 484 ], reach: [ 26, 24, 26 ], by: [ 1.42, 1.16, 0.96 ], move: [ 0, 1, - 3 ], both: false },
			{ at: [ 0, 432, 468 ], reach: [ 48, 30, 42 ], by: [ 1.34, 1.18, 1.02 ], both: false },
			{ at: [ 0, 412, 452 ], reach: [ 38, 22, 34 ], by: [ 1.4, 1.25, 1.1 ], move: [ 0, - 1, 4 ], both: false },
			{ at: [ 46, 452, 404 ], reach: [ 34, 40, 44 ], by: [ 1.2, 1.1, 1 ], move: [ 5, 0, 0 ] },
		],
		creases: [
			// the frown between its brows, the folds that go from the nose's bridge to the cheeks, the one that parts the lip from the cheek, one under the eye
			{ path: [ [ 8, 512, 446 ], [ 6, 499, 452 ], [ 9, 487, 456 ] ], wide: 3.2, deep: 2.6, heart: [ 0, 458, 420 ] },
			{ path: [ [ 5, 474, 466 ], [ 13, 470, 462 ], [ 23, 467, 454 ] ], wide: 2.6, deep: 1.8, heart: [ 0, 458, 420 ] },
			{ path: [ [ 5, 464, 472 ], [ 13, 460, 468 ], [ 24, 456, 459 ] ], wide: 2.6, deep: 2, heart: [ 0, 458, 420 ] },
			{ path: [ [ 11, 449, 479 ], [ 20, 447, 472 ], [ 28, 440, 461 ], [ 33, 430, 447 ] ], wide: 3.2, deep: 2.6, heart: [ 0, 450, 420 ] },
			{ path: [ [ 24, 460, 455 ], [ 35, 455, 448 ], [ 47, 461, 436 ] ], wide: 3.2, deep: 1.8, heart: [ 0, 458, 420 ] },
		],
		long: { pelvis: 0.95, loin: 0.86, back: 0.9, chest: 0.95, humerus: 0.84, radius: 0.76, hand: 0.8, fingers: 1.7, femur: 0.88, tibia: 0.78, foot: 0.78, toes: 1.66, neck1: 1, neck2: 1, neck3: 1, neck4: 1, head: 2.14, jaw: 2.14, ear: 0.96, ...Object.fromEntries( [ 1, 2, 3, 4, 5, 6 ].map( ( k ) => [ `tail${ k }`, 0.72 ] ) ) },
		girth: {
			pelvis: [ 1.4, 1.25 ], loin: [ 1.45, 1.34 ], back: [ 1.68, 1.55 ], chest: [ 1.95, 1.76 ], neck1: [ 2.2, 2 ], neck2: [ 2.36, 2.1 ], neck3: [ 2.44, 2.2 ], neck4: [ 2.44, 2.24 ], head: [ 2.42, 2.24 ], jaw: [ 2.42, 2.24 ], ear: [ 1.15, 1.15 ],
			scapula: 1.7, humerus: [ 2.1, 1.9 ], radius: [ 2.5, 2.05 ], hand: [ 2.6, 2.2 ], fingers: [ 2.5, 2.3 ], femur: [ 1.9, 1.5 ], tibia: [ 2, 1.4 ], foot: [ 2.3, 1.75 ], toes: [ 2.3, 2.1 ], ...Object.fromEntries( [ 1, 2, 3, 4, 5, 6 ].map( ( k ) => [ `tail${ k }`, 1.8 ] ) ),
		},
		// ( the back falls away from the shoulders to the rump )
		lean: { pelvis: - 10, loin: - 12, back: - 12, chest: - 8 },
	},
} );
