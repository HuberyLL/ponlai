// What the red fox is measured on, and where its parts run there. Millimetres, for a fox whose skull is
// 147 long. Lines pass the same joints in every scan and picture: a scan's in x to the left, y up, z
// ahead, a picture's in its pixels.
//
// The skeleton ( two mounted ones, from the side, scaled by the skull ): shoulder blade 80, humerus
// 119 to 124, radius 116 to 123, femur 132 to 135, tibia 143 to 145, heel to toes 99 to 105, neck 129 to
// 145, shoulder joint to hip joint 335 to 360. The tape: round the chest 349 to 381 on seven bare forms;
// weight 6.5 kg, round the neck 226 over its fur, skull 152, for 77 grown males ( Csányi and others 2023 ).
import dog from '../bases/dog.mjs';
import { linksOf } from '../cuts.mjs';
import { lidLines } from '../lids.ts';
import { EAR, EYE, LIDS, MOUTH, NOSE } from './fox-head.mjs';

const scans = {
	dog,
	specimen: { file: 'scans/test_scan_of_taxidermy_fox.glb', credit: '"Test scan of taxidermy fox" by Jakob.Normand ( CC BY 4.0 )', scale: 1000, move: [ 0, 700, 1010 ], keep: { low: [ - 200, 3, - 600 ], high: [ 200, 600, 450 ] } },
	// ( laid into the head's own frame by the middle of the orbit, its palate level )
	skull: { file: 'scans/red_fox_vulpes_vulpes.glb', credit: '"Red Fox (Vulpes vulpes)" by rasmus_allesoee ( CC BY 4.0 )', turn: [ - 9, 180, 0 ], scale: 59.5, move: [ 0.9, - 8.6, - 14.3 ] },
};

// bare forms that taxidermists stretch a skin over, seen from the side; the sizes of a pixel are their bones' to the skeleton's
const pictures = {
	stalking: { file: 'forms/RFX1.png', size: 1.18 },
	walking: { file: 'forms/RF-V7-CM.png', size: 1.31 },
};

const TAIL = [ [ 0, 322, - 235 ], [ 0, 298, - 269 ], [ 0, 268, - 299 ], [ 0, 236, - 326 ], [ 0, 204, - 353 ], [ 0, 174, - 383 ], [ 0, 147, - 415 ], [ 0, 123, - 449 ], [ 0, 102, - 486 ], [ 0, 84, - 524 ] ];

// the skin along the back [ z, y ], over the hip joint at [ -185, 325 ] and the shoulder joint at [ 165, 290 ]:
// the tips of the spines on two skeletons and 5 of flesh over them, and the bare form's back
const back = [ [ - 245, 332 ], [ - 223, 345 ], [ - 190, 362 ], [ - 157, 374 ], [ - 93, 384 ], [ - 29, 383 ], [ 10, 377.5 ], [ 59, 371.6 ], [ 130, 371.5 ], [ 200, 372 ] ];

// What no scan shows of the head is read on two living foxes in profile, laid into the head's frame by the
// eye's middle and the nose's tip ( they differ by 2 at most: the mean, less the hair ), and its widths on
// two from the front, their eyes 49 apart as the orbits are.
const photographs = [ `photographs by Peter Trimming ( 'Flo', CC BY 2.0; 'Frodo', CC BY-SA 2.0 )` ];

const LID = lidLines( LIDS );

export default {
	name: 'fox', base: 'dog', scans, pictures, photographs,
	// the middle's and the left side's: the joints are measured on two mounted skeletons, for a skull of 147
	bones: [
		{ name: 'pelvis', from: [ 0, 351, - 160 ], to: [ 0, 324, - 233 ] },
		{ name: 'loin', parent: 'pelvis', from: [ 0, 351, - 160 ], to: [ 0, 357, - 60 ] },
		{ name: 'back', parent: 'loin', from: [ 0, 357, - 60 ], to: [ 0, 347, 50 ] },
		{ name: 'chest', parent: 'back', from: [ 0, 347, 50 ], to: [ 0, 326, 172 ] },
		...linksOf( 'neck', 4, [ [ 0, 326, 172 ], [ 0, 352, 222 ], [ 0, 378, 263 ], [ 0, 392, 285 ] ], 'chest' ),
		{ name: 'head', parent: 'neck4', from: [ 0, 392, 285 ], to: [ 0, 340, 421 ] },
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
	// ( between the eyes, with the palate level )
	frames: { head: { at: [ 0, 376.8, 349.3 ], pitch: 15 } },
	marks: { nose: [ 'head', 0, - 22, 81 ], chin: [ 'head', 0, - 45, 65 ], corner: [ 'head', ...MOUTH[ MOUTH.length - 1 ] ], tail: [ '', ...TAIL[ TAIL.length - 1 ] ], head: [ 'head', 0, 0, 0 ] },
	// ( the neck's foot, from the withers to the breastbone's point, and its top, from behind the skull to behind the jaw )
	neck: { withers: [ 0, 372, 128 ], breast: [ 0, 268, 186 ], poll: [ 0, 404, 281 ], throat: [ 0, 338, 303 ] },
	look: [ 0.22, - 0.02, 0.97 ],
	// its own bare skin, by its parts
	bare: {
		nose: [ { kind: 'patch', name: 'nose', in: 'head', from: [ 0, - 24, 62 ], line: NOSE } ],
		nostril: [ { kind: 'ball', name: 'nostril', in: 'head', at: [ 6.4, - 25.6, 76 ], r: [ 2.1, 1.7, 3 ], turn: [ 0, 35, 0 ] } ],
		lip: [ { kind: 'cord', name: 'lip', in: 'head', points: MOUTH, r: [ 0.7, 0.7, 0.6, 0.6, 0.6, 0.7, 0.8, 0.9, 0.9, 0.6 ] } ],
		lid: [ { kind: 'cord', name: 'upper', in: 'head', points: LID.above, r: LID.above.map( () => 0.15 ) }, { kind: 'cord', name: 'lower', in: 'head', points: LID.below, r: LID.below.map( ( _, i ) => i === 0 ? 0.8 : 0.3 ) } ],
		pad: [ { kind: 'ball', name: 'palm', at: [ 32, 2, 106 ], r: [ 10, 5, 8 ] }, { kind: 'ball', name: 'sole', at: [ 33, 2, - 186 ], r: [ 9, 5, 7.5 ] } ],
	},
	// the edges of the skin's triangles: everywhere, and where the eye looks
	cell: 2.6,
	fine: [
		{ in: 'head', at: [ 0, - 16, 30 ], reach: 52, cell: 1.1 },
		{ in: 'head', at: [ 25.5, 0, 0 ], reach: 14, cell: 0.42 },
		{ in: 'head', at: [ 0, - 26, 71 ], reach: 14, cell: 0.45 },
		{ in: 'head', at: [ 54, 44, - 56 ], reach: 52, cell: 1 },
		{ at: [ 32, 8, 118 ], reach: 26, cell: 1.2 },
		{ at: [ 33, 8, - 174 ], reach: 26, cell: 1.2 },
	],
	// ( the lids arch over the eyeball, `lid` from its middle, and their edge turns in to `ball` )
	eye: LIDS,
	ear: EAR,
	// how short a wave of the measures the skin follows in each part; what is shorter stays the base's own
	wave: { parts: 40, trunk: 48, foreleg: 24, shank: 24, tail: 26, paws: 24, head: 18, muzzle: 14, crest: 14, chin: 14, furrow: 9, mouth: 8, ear: 12, earInner: 12, earOuter: 12, tragus: 12, earRoot: 12, earBack: 16, palate: 12, tongue: 12, brow: 14, lidAbove: 4.5, lidBelow: 4.5, nose: 8, lips: 10, chinSides: 10 },
	turns: 4,
	lines: {
		crest: [ [ 0, - 22, 81 ], [ 0, - 17, 75 ], [ 0, - 15.2, 70 ], [ 0, - 11.5, 60 ], [ 0, - 5, 44 ], [ 0, 1.5, 30 ], [ 0, 7.5, 20 ], [ 0, 13.5, 8 ], [ 0, 20.5, - 10 ], [ 0, 25, - 26 ], [ 0, 27.3, - 45 ], [ 0, 26, - 72 ] ],
		furrow: [ [ 0, - 22, 81 ], [ 0, - 28, 79.2 ], [ 0, - 34, 75.8 ], [ 0, - 38, 72.3 ], [ 0, - 40.5, 68.5 ] ],
		chin: [ [ 0, - 41.5, 67.3 ], [ 0, - 45, 65 ], [ 0, - 49, 55 ], [ 0, - 52, 38 ], [ 0, - 53, 20 ], [ 0, - 51.5, 0 ] ],
		palate: [ [ 0, - 40.5, 68.5 ], [ 0, - 36, 63.5 ], [ 0, - 31, 52 ], [ 0, - 28.5, 38 ], [ 0, - 28, 30 ], [ 0, - 27, 0 ], [ 0, - 27, - 8 ], [ 0, - 30, - 14 ], [ 0, - 36, - 17 ] ],
		tongue: [ [ 0, - 40, - 16 ], [ 0, - 43, 2 ], [ 0, - 44.5, 22 ], [ 0, - 45, 40 ], [ 0, - 45.5, 50 ], [ 0, - 46, 55.5 ], [ 0, - 44, 61 ], [ 0, - 41.5, 67.3 ] ],
		earInner: [ [ 0.4, 1 ], [ 28.5, 35.5, - 43 ], [ 32.5, 29, - 43.5 ], [ 38, 23.5, - 45.5 ], [ 46, 20, - 50 ] ],
		earOuter: [ [ 0.4, - 1 ], [ 71, 21.5, - 62.5 ], [ 65, 17, - 58.5 ], [ 57, 16.5, - 54 ], [ 46, 20, - 50 ] ],
		tragus: [ [ 46, 18, - 49 ], [ 47, 11, - 48 ], [ 47.5, 3, - 47 ], [ 47, - 6, - 46 ], [ 46, - 14, - 46 ] ],
		// (as the ear's sheet goes on below its opening: fox-head.mjs)
		earRoot: [ [ 70.5, 17.5, - 65 ], [ 66, 9.5, - 62 ], [ 60, 3, - 60 ], [ 55, - 2.5, - 59 ], [ 50.5, - 9, - 57 ], [ 46, - 18, - 53 ] ],
		earBack: [ [ 0.3, - 0.5 ], [ 0.2, - 0.5 ], [ 0.1, - 0.5 ], [ 0, - 0.5 ] ],
		brow: [ [ 9.5, 7.2, 16 ], [ 16.5, 12.2, 7 ], [ 23.6, 13, - 4 ], [ 28.6, 8.3, - 13 ] ],
		mouth: MOUTH,
	},
	// read on a fox in profile, and its widths on one from the front
	nose: [ [ 0, - 22, 81 ], [ 0, - 18.7, 79 ], [ 0, - 17, 75 ], [ 0, - 15.2, 70 ], [ 0, - 28, 79.2 ], [ 0, - 34, 75.8 ], [ 0, - 38, 72.3 ], [ 8.9, - 24.5, 69 ], [ 4.3, - 24, 80 ], [ 4.6, - 30.6, 76.6 ], [ 7.3, - 28, 74 ], [ 1.8, - 27, 78.6 ], [ 9.2, - 21.5, 75.5 ], [ 9.3, - 20.5, 69.5 ], [ 8.6, - 30, 71 ] ],
	paws: { fore: { at: [ 32, 0, 104 ], scale: 0.8 }, hind: { at: [ 33, 0, - 188 ], scale: 0.8 } },
	parts: {
		// tail's root, hip, crest of the hip bone, loin, last rib, eighth rib, withers, foot of the neck
		trunk: {
			middle: true, every: 22, back,
			onto: [ [ 0, 315, - 227 ], [ 0, 322, - 185 ], [ 0, 325, - 150 ], [ 0, 327, - 80 ], [ 0, 315, - 10 ], [ 0, 303, 60 ], [ 0, 304, 130 ], [ 0, 312, 172 ] ],
			form: { of: 'dog', limit: [ [ 0, 130 ] ], line: [ [ 0, 305, - 177 ], [ 0, 300, - 138 ], [ 0, 302, - 106 ], [ 0, 294, - 41 ], [ 0, 280, 23.5 ], [ 0, 279, 88 ], [ 0, 288, 153 ], [ 0, 305, 192 ] ],
				free: [ [ 0, 20, 90, - 90, - 80 ], [ 0.4, 10, 90, - 90, - 86 ], [ 1.2, 20, 90, - 90, - 86 ], [ 2, 20, 90, - 90, - 86 ], [ 2.3, - 10, 90, - 90, - 80 ], [ 2.6, - 90, 90, 0, 0 ], [ 5.1, - 90, 90, 0, 0 ], [ 5.3, 40, 90, 0, 0 ], [ 7, 60, 90, 0, 0 ] ] },
			side: [
				{ of: 'stalking', from: 3.3, to: 4.3, line: [ [ 28, 52 ], [ 56, 70 ], [ 82, 72 ], [ 131, 78 ], [ 183, 93 ], [ 234, 108 ], [ 286, 110 ], [ 320, 108 ] ] },
				{ of: 'walking', from: 3.3, to: 5.1, line: [ [ 150, 158 ], [ 180, 180 ], [ 205, 180 ], [ 255, 180 ], [ 305, 190 ], [ 352, 204 ], [ 400, 226 ], [ 437, 235 ] ] },
			],
			broad: [ [ 2, 1 ] ], girth: [ [ 5, 352 ] ],
			bones: [ [ 0, 'pelvis' ], [ 2.4, 'loin' ], [ 3.7, 'back' ], [ 5.2, 'chest' ] ],
		},
		// first rib, two of its bones, the skull's foot
		neck: {
			middle: true, stations: [ 0, 0.14, 0.28, 0.42, 0.56, 0.7, 0.84 ],
			onto: [ [ 0, 330, 173 ], [ 0, 352, 214 ], [ 0, 374, 252 ], [ 0, 392, 285 ] ],
			form: { of: 'dog', limit: [ [ 0, 130 ] ], line: [ [ 0, 319, 176 ], [ 0, 333, 207 ], [ 0, 348, 238 ], [ 0, 362, 268 ] ],
				// (its foot runs into the withers above and into the breast below, and its top into the head)
				free: [ [ 0, - 40, 40 ], [ 0.5, - 60, 50 ], [ 0.8, - 90, 90 ], [ 2.2, - 90, 90 ], [ 3, 0, 90 ] ] },
			// (the stalking form's head hangs, and its neck's foot with it: its picture counts from the second bone on)
			high: [ [ 0, 98 ], [ 0.6, 86 ] ],
			side: [ { of: 'stalking', from: 1.1, line: [ [ 319, 84 ], [ 355, 104 ], [ 392, 120 ], [ 428, 137 ] ] } ],
			girth: [ [ 1.5, 205 ] ],
			bones: [ [ 0, 'chest' ], [ 0.6, 'neck1' ], [ 1.6, 'neck2' ], [ 2.7, 'head' ] ],
		},
		// top of the shoulder blade, its middle, the shoulder's point
		blade: {
			up: [ 0, 0, 1 ], every: 15, hold: [ [ 0, 1 ] ],
			onto: [ [ 26, 352, 124 ], [ 31, 325, 141 ], [ 37, 290, 165 ] ],
			form: { of: 'dog', beside: 2, limit: [ [ 0, 90 ] ], line: [ [ 30, 346, 140 ], [ 36, 318, 158 ], [ 41, 282, 172 ] ], free: [ [ 0, - 60, 0 ], [ 1.6, - 60, 25 ] ] },
			like: [ [ 0, 0.87 ] ],
			bones: [ [ 0, 'scapula' ] ],
		},
		// over the shoulder joint, the joint, half way, elbow
		arm: {
			up: [ 0, 0, 1 ], stations: [ 0, 0.12, 0.24, 0.36, 0.48, 0.6, 0.72, 0.84 ], hold: [ [ 0, 1 ] ],
			onto: [ [ 37, 299, 173 ], [ 37, 290, 165 ], [ 37, 245, 127 ], [ 36, 200, 88 ] ],
			form: { of: 'dog', beside: 2, limit: [ [ 0, 90 ] ], line: [ [ 41, 293, 179 ], [ 41, 282, 172 ], [ 42, 240, 150 ], [ 41, 197, 128 ] ], free: [ [ 0, - 60, 60 ], [ 3, - 75, 75 ] ] },
			like: [ [ 0, 0.87 ] ],
			bones: [ [ 0, 'scapula' ], [ 0.9, 'humerus' ], [ 2.9, 'radius' ] ],
		},
		// down the front of the chest, from the neck to between the forelegs
		breast: {
			middle: true, keep: true, up: [ 0, 0, 1 ], stations: [ 0.3, 0.45, 0.6, 0.8, 1 ],
			onto: [ [ 0, 304, 168 ], [ 0, 264, 154 ], [ 0, 234, 129 ] ],
			form: { of: 'dog', limit: [ [ 0, 90 ] ], line: [ [ 0, 293, 172 ], [ 0, 250, 160 ], [ 0, 218, 136 ] ], free: [ [ 0, 50, 90 ], [ 2, 50, 90 ] ] },
			like: [ [ 0, 0.87 ] ],
			bones: [ [ 0, 'chest' ] ],
		},
		// elbow, half way, wrist, knuckles
		foreleg: {
			up: [ 0, 0, 1 ], stations: [ 0.07, 0.14, 0.22, 0.32, 0.45, 0.56, 0.64, 0.7, 0.78, 0.86, 0.92 ], hold: [ [ 0, 1 ], [ 0.1, 1 ], [ 0.2, 0 ] ],
			onto: [ [ 36, 200, 88 ], [ 34, 138, 91.5 ], [ 32, 77, 95 ], [ 32, 20, 104 ] ],
			form: { of: 'dog', beside: 2, limit: [ [ 0, 45 ] ], line: [ [ 41, 197, 131 ], [ 32.5, 128, 128 ], [ 28.5, 62, 129 ], [ 30, 24, 141 ] ], free: [ [ 0, - 80, 0 ], [ 0.35, - 90, 40 ], [ 0.6, - 90, 270 ] ] },
			side: [ { of: 'walking', from: 0.25, to: 2.8, limit: [ [ 0, 30 ] ], line: [ [ 360, 276 ], [ 376, 321 ], [ 389, 366 ], [ 402, 398 ] ] } ],
			bones: [ [ 0, 'radius' ], [ 1.95, 'hand' ], [ 2.8, 'fingers' ] ],
		},
		// hip, half way, knee ( the dog stands with its thigh 30 degrees steeper: the cuts at the hip turn with it by half )
		thigh: {
			up: [ 0, 0, 1 ], every: 15, hold: [ [ 0, 1 ], [ 0.9, 1 ], [ 1.1, 0 ] ], lean: [ [ 0, - 16 ], [ 0.7, 0 ], [ 1.5, 0 ], [ 2, - 14 ] ],
			onto: [ [ 26, 325, - 185 ], [ 28, 270, - 148 ], [ 33, 218, - 108 ] ],
			form: { of: 'dog', beside: 2, limit: [ [ 0, 90 ] ], line: [ [ 37, 302, - 138 ], [ 36, 245, - 131 ], [ 40, 188, - 126 ] ], free: [ [ 0, - 90, 40 ], [ 0.7, - 90, 60 ], [ 0.95, - 90, 90 ], [ 1.1, - 120, 240 ], [ 1.5, - 90, 230 ], [ 1.6, - 90, 60 ], [ 2, - 60, 20 ] ] },
			like: [ [ 2, 0.93 ] ],
			side: [ { of: 'walking', from: 0.4, to: 1.4, limit: [ [ 0, 80 ] ], line: [ [ 180, 170 ], [ 213, 209 ], [ 245, 248 ] ], up: [ [ 225, 150 ], [ 238, 185 ], [ 250, 205 ], [ 258, 222 ], [ 259, 240 ], [ 254, 262 ] ] } ],
			bones: [ [ 0, 'pelvis' ], [ 0.6, 'femur' ], [ 1.95, 'tibia' ] ],
		},
		// knee, half way, ankle, half way, knuckles
		shank: {
			up: [ 0, 0, 1 ], stations: [ 0, 0.06, 0.12, 0.18, 0.24, 0.3, 0.36, 0.42, 0.48, 0.54, 0.6, 0.67, 0.76, 0.86, 0.92 ],
			onto: [ [ 33, 218, - 108 ], [ 34, 161, - 153 ], [ 33, 104, - 198 ], [ 33, 62, - 193 ], [ 33, 20, - 188 ] ],
			form: { of: 'dog', beside: 2, limit: [ [ 0, 70 ], [ 1, 60 ], [ 2, 40 ] ], line: [ [ 40, 188, - 126 ], [ 43, 140, - 167 ], [ 42.5, 94, - 206 ], [ 45, 57, - 206 ], [ 49, 20, - 196 ] ], free: [ [ 0, - 40, 220 ], [ 0.4, - 90, 270 ], [ 3.7, - 90, 270 ], [ 4, 0, 180 ] ] },
			side: [ { of: 'walking', from: 0.4, to: 3.7, limit: [ [ 0, 60 ], [ 1, 40 ], [ 2, 30 ] ], line: [ [ 245, 248 ], [ 215, 289 ], [ 187, 329 ], [ 198, 363 ], [ 210, 398 ] ] } ],
			bones: [ [ 0, 'femur' ], [ 0.12, 'tibia' ], [ 1.95, 'foot' ], [ 3.85, 'toes' ] ],
		},
		// the tail's bones, from its root to its tip: a fox's hangs, and is half as long again as the dog's
		tail: {
			middle: true, stations: Array.from( { length: 20 }, ( _, i ) => 0.03 + i * 0.05 ),
			onto: TAIL, high: TAIL.map( ( _, i ) => [ i, [ 25, 22, 19.6, 17.4, 15.4, 13.6, 11.8, 10.2, 8.6, 6 ][ i ] ] ),
			form: { of: 'dog', beside: 2, limit: [ [ 0, 22 ] ], line: TAIL.map( ( _, i ) => [ 0, 313.5 - i * 0.9, - 200 - i * 25.6 ] ) },
			bones: TAIL.slice( 1 ).map( ( _, i ) => [ i, `tail${ i + 1 }` ] ),
		},
		// back of the skull to the stop: 4 of skin on the crown, and the temple's muscle filling the hollow down to the cheek's arch
		cranium: {
			in: 'head', middle: true, keep: true, every: 10.5,
			onto: [ [ 0, 2, - 70 ], [ 0, 2, - 45 ], [ 0, 1, - 20 ], [ 0, - 2, 6 ], [ 0, - 10, 30 ] ],
			form: { of: 'skull', outer: true, beside: 2, limit: [ [ 0, 50 ] ], line: [ [ 0, 2, - 70 ], [ 0, 2, - 45 ], [ 0, 1, - 20 ], [ 0, - 2, 6 ], [ 0, - 10, 30 ] ],
				taut: [ [ 0, 0.5 ], [ 1, 0.75 ], [ 2.1, 0.9 ], [ 2.5, 0.3 ], [ 3, 0 ] ], free: [ [ 0, 55, 90 ], [ 0.7, 50, 90 ], [ 1, 35, 90 ], [ 1.3, 0, 90 ], [ 2.1, 0, 90 ], [ 2.4, 40, 90 ], [ 4, 35, 90 ] ],
				flesh: [ [ 0, 5, 4, 0 ], [ 1, 3.5, 4, 0 ], [ 2, 3.5, 4.5, 0 ], [ 3.4, 4, 4, 0 ], [ 4, 4, 3.5, 0 ] ] },
			bones: [ [ 0, 'head' ] ],
		},
		// the cheek's arch from under the eye back to the jaw's joint
		arch: {
			in: 'head', middle: true, keep: true, every: 7,
			onto: [ [ 0, - 9, - 4 ], [ 0, - 8, - 20 ], [ 0, - 8, - 36 ] ],
			form: { of: 'skull', outer: true, beside: 1.5, limit: [ [ 0, 46 ] ], line: [ [ 0, - 9, - 4 ], [ 0, - 8, - 20 ], [ 0, - 8, - 36 ] ], taut: [ [ 0, 0.9 ] ], free: [ [ 0, - 7, 9 ] ], flesh: [ [ 0, 3, 0, 0 ], [ 2, 3.2, 0, 0 ] ] },
			bones: [ [ 0, 'head' ] ],
		},
		// the cheek behind the mouth: the chewing muscle from the arch down to the jaw's edge
		jowl: {
			in: 'head', middle: true, keep: true, every: 11,
			onto: [ [ 0, - 16, - 38 ], [ 0, - 19, - 20 ], [ 0, - 21, - 4 ], [ 0, - 23, 8 ] ],
			form: { of: 'skull', outer: true, beside: 1.5, limit: [ [ 0, 46 ] ], line: [ [ 0, - 16, - 38 ], [ 0, - 19, - 20 ], [ 0, - 21, - 4 ], [ 0, - 23, 8 ] ], taut: [ [ 0, 1 ], [ 1.5, 0.9 ], [ 3, 0.8 ] ], free: [ [ 0, - 90, - 3 ], [ 1.4, - 90, - 3 ], [ 3, - 90, - 3 ] ],
				flesh: [ [ 0, 9.5, 0, 5 ], [ 1, 9.5, 0, 5 ], [ 2, 8, 0, 4 ], [ 3, 5, 0, 3.5 ] ] },
			blind: [ [ 0, 16 ], [ 3, 13 ] ],
			bones: [ [ 0, 'head' ] ],
		},
		// before the eyes to the end of the nose's bone; the lips and the whiskers' pads lie over its sides
		muzzle: {
			in: 'head', middle: true, keep: true, every: 10,
			onto: [ [ 0, - 14.5, 9 ], [ 0, - 16, 24 ], [ 0, - 18, 40 ], [ 0, - 20, 54 ] ],
			form: { of: 'skull', outer: true, beside: 1.5, limit: [ [ 0, 32 ] ], line: [ [ 0, - 14.5, 9 ], [ 0, - 16, 24 ], [ 0, - 18, 40 ], [ 0, - 20, 54 ] ], free: [ [ 0, 0, 40 ], [ 0.7, 0, 70 ], [ 1.1, 0, 90 ] ],
				flesh: [ [ 0, 4, 3.5, 0 ], [ 3, 4, 3.5, 0 ] ] },
			blind: [ [ 0, 16 ], [ 3, 13.5 ] ],
			bones: [ [ 0, 'head' ] ],
		},
		// read on the photographs: the upper lips with the whiskers' pads, which hang over the lower jaw down to where the lips meet, and the chin
		lips: { in: 'head', free: [ - 50, 5 ], bones: [ [ 0, 'head' ] ], read: [ [ - 31, 18, 20, 11, 13, 3.1 ], [ - 31.5, 28, 18.8, 12, 14.1, 3.3 ], [ - 32, 38, 18.4, 12.5, 15, 3.4 ], [ - 32.5, 47, 18.6, 12.5, 14.6, 3.4 ], [ - 32.5, 55, 18, 12.5, 13.3, 3.3 ], [ - 31.6, 62, 15.6, 12, 12.2, 3 ] ] },
		chinSides: { in: 'head', free: [ - 80, - 25 ], bones: [ [ 0, 'jaw' ] ], read: [ [ - 40.8, 54, 10.4, 7, 9.8, 2.2 ], [ - 42.4, 59.5, 8, 4.6, 5, 2.1 ] ] },
		// the lower jaw to the chin
		mandible: {
			in: 'head', middle: true, keep: true, every: 11.5,
			onto: [ [ 0, - 28, - 10 ], [ 0, - 34, 15 ], [ 0, - 37, 45 ] ],
			form: { of: 'skull', outer: true, beside: 1.5, limit: [ [ 0, 40 ] ], line: [ [ 0, - 28, - 10 ], [ 0, - 34, 15 ], [ 0, - 37, 45 ] ], taut: [ [ 0, 1 ] ], free: [ [ 0, - 90, - 12 ], [ 0.6, - 90, - 25 ], [ 1, - 90, - 38 ], [ 2, - 90, - 52 ] ],
				flesh: [ [ 0, 3, 0, 4.5 ], [ 1, 3, 0, 4.5 ], [ 2, 3, 0, 5 ] ] },
			blind: [ [ 0, 15 ], [ 2, 7 ] ],
			bones: [ [ 0, 'head' ], [ 0.4, 'jaw' ] ],
		},
	},
};
