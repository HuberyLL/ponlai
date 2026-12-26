// The dragon: the cat's body drawn out from behind its skull to thirty times its own depth, neck, trunk and tail one long
// winding whole on short strong legs with an eagle's toes. Its head has a long muzzle that sinks behind a raised nose, a
// brow like a shelf over its eyes, fangs, two antlers, a row of spikes behind either jaw and a barbel from either
// side of its upper lip.
import { branch } from '../antler.mjs';
import cat from '../bases/cat.mjs';
import { buildOf } from '../build.mjs';
import { fourLegged, standing } from '../joints.mjs';

const TAIL = 18, MANY = { spine: 16, neck: 8 };

// Drawn out first, with the head where it was: the skin is made fine only then. The trunk is laid straight, and the neck rises out of it in one bow
const BONES = fourLegged( cat.joints, TAIL, MANY ), slope = ( b ) => Math.atan2( b.to[ 1 ] - b.from[ 1 ], b.to[ 2 ] - b.from[ 2 ] ) * 180 / Math.PI;
const FIRST = { hold: 'head', free: true, long: { spine: 8.6, neck: 5.4, tail: 3.7, chest: 1.6, pelvis: 1.2 }, lean: { pelvis: - 8, ...Object.fromEntries( BONES.filter( ( b ) => /^(spine|chest|neck)/.test( b.name ) ).map( ( b ) => [ b.name, b.name.startsWith( 'neck' ) ? slope( b ) * ( 1 - Number( b.name.slice( 4 ) ) / MANY.neck ) : slope( b ) ] ) ) } };
const drawn = buildOf( BONES, FIRST ), paw = ( bone, at ) => drawn.carry( bone, 1, at );

// Long, half shut by the brow, its outer corner higher.
const EYE = { at: [ 35.2, 474.9, 439 ], ball: 16.3, lid: 17.2, out: [ 0.42, 0.08, 0.9 ], across: [ 0.88, 0.1, - 0.42 ], edge: [
	{ at: - 15, top: - 4.6, bottom: - 4.6 }, { at: - 11, top: 0.8, bottom: - 7.8 }, { at: - 5, top: 5.6, bottom: - 8.4 }, { at: 1, top: 7.4, bottom: - 7.4 }, { at: 7, top: 7.2, bottom: - 4.4 }, { at: 12, top: 5.8, bottom: - 0.4 }, { at: 16, top: 3.4, bottom: 3.4 },
] };

const BEAM = { path: [ [ 21, 524, 396 ], [ 25, 556, 372 ], [ 33, 590, 344 ], [ 46, 622, 308 ], [ 50, 652, 268 ], [ 66, 684, 224 ], [ 72, 706, 176 ] ], r: [ 12, 10, 8.4, 6.8, 5.2, 3.6, 0.9 ] };
const ANTLER = [ BEAM, branch( BEAM, 0.24, [ 6.6, 5, 3.4, 0.8 ], [ 7, 22, 12 ], [ 9, 46, 18 ], [ 15, 72, 16 ] ), branch( BEAM, 0.42, [ 6.4, 5, 3.4, 0.8 ], [ 19, 14, 4 ], [ 36, 34, 4 ], [ 44, 62, - 8 ] ), branch( BEAM, 0.62, [ 5, 3.8, 2.4, 0.7 ], [ 3, 24, - 2 ], [ 0, 50, - 14 ], [ 6, 74, - 36 ] ), branch( BEAM, 0.8, [ 3.8, 2.6, 0.6 ], [ 15, 8, - 12 ], [ 28, 20, - 30 ] ) ];

/** Behind the jaw and the cheek: curved spikes laid back, the middle ones the longest. */
const SPIKES = [ [ 47, 506, 392, 34, 16 ], [ 54, 484, 386, 46, 12 ], [ 56, 462, 382, 54, 4 ], [ 52, 441, 384, 46, - 6 ], [ 42, 424, 392, 32, - 12 ] ].map( ( [ x, y, z, long, up ] ) => ( { path: [ [ x - 5, y, z + 6 ], [ x + 0.22 * long, y + 0.2 * up, z - 0.36 * long ], [ x + 0.34 * long, y + 0.6 * up, z - 0.76 * long ], [ x + 0.34 * long, y + 1.3 * up, z - 1.16 * long ] ], r: [ 5.4, 4.4, 2.8, 0.5 ] } ) );

export default standing( cat, {
	name: 'loong', links: TAIL, many: MANY, eye: EYE, first: FIRST,
	// ( thickest in the middle of the trunk; the tail runs out to a whip )
	round: { by: 0.94, keys: { end: [ 0, 5, 5 ], tail14: [ 0, 30, 32 ], tail8: [ 2, 62, 64 ], tail2: [ 12, 90, 90 ], spine1: [ 44, 101, 97 ], spine8: [ 50, 110, 105 ], spine16: [ 50, 108, 105 ], neck1: [ 34, 102, 102 ], neck4: [ 12, 88, 92 ], skull: [ 2, 78, 82 ] } },
	cell: 11,
	fine: [ ...cat.fine.filter( ( f ) => f.at[ 2 ] > 300 ), { at: [ 0, 440, 330 ], reach: 60, cell: 4 }, { at: paw( 'hand', [ 57, 14, 232 ] ), reach: 46, cell: 1.8 }, { at: paw( 'foot', [ 61, 14, - 244 ] ), reach: 46, cell: 1.8 }, { at: paw( 'radius', [ 52, 150, 190 ] ), reach: 110, cell: 5 }, { at: paw( 'tibia', [ 60, 190, - 230 ] ), reach: 130, cell: 5 } ],
	horns: [
		{ stuff: 'antler', bone: 'head', beams: ANTLER, cell: 1.6, furrow: 0.16, many: 7, long: 6, burr: 0.14, at: 0.07 },
		{ stuff: 'spike', bone: 'head', beams: SPIKES, cell: 1.3, furrow: 0.1, many: 5, long: 5 },
		// ( fangs: the upper pair shows below the lip with the mouth shut )
		{ stuff: 'tooth', bone: 'head', beams: [ { path: [ [ 14, 440, 458 ], [ 16.4, 428, 461 ], [ 17.4, 414, 461 ], [ 16.6, 401, 456 ] ], r: [ 3.8, 3.8, 2.8, 0.4 ] } ], cell: 0.7, furrow: 0 },
		{ stuff: 'tooth', bone: 'jaw', beams: [ { path: [ [ 11.6, 417, 457.5 ], [ 13, 427, 461 ], [ 14, 437, 461 ], [ 14.4, 446, 458 ] ], r: [ 3.4, 3.1, 2.1, 0.35 ] } ], cell: 0.7, furrow: 0 },
	],
	limbs: [ { name: 'barbel', parent: 'head', from: [ 17, 433, 472 ], way: [ 1, 0.15, 0.3 ], rest: [ 0.66, 0.06, - 0.75 ], long: 330, links: 14, r: [ 6.4, 6, 5.6, 5.2, 4.9, 4.6, 4.2, 3.8, 3.4, 3, 2.6, 2.2, 1.7, 1.2, 0.7 ], hole: 6.4, step: 3.6 } ],
	build: {
		even: 40, free: true,
		swells: [
			// the eyes smaller and set high and aside, the brow a shelf over them that runs on up and back
			{ at: [ 35.2, 474.9, 439 ], reach: [ 40, 40, 40 ], by: [ 0.66, 0.66, 0.66 ], move: [ 1, 5, - 3 ] },
			{ at: [ 20, 500, 450 ], reach: [ 26, 18, 28 ], by: [ 1.1, 1, 1 ], move: [ 3, - 2, 15 ] },
			{ at: [ 42, 504, 432 ], reach: [ 30, 20, 30 ], by: [ 1.1, 1, 1 ], move: [ 10, 8, 10 ] },
			// the muzzle: long and deep, its bridge sunk, the nose raised and broad at the end of it, the nostrils flared, the lip full
			{ at: [ 0, 436, 470 ], reach: [ 62, 56, 52 ], by: [ 1.3, 1.26, 1.3 ], move: [ 0, 0, 10 ], both: false },
			{ at: [ 0, 472, 466 ], reach: [ 30, 24, 30 ], move: [ 0, - 9, 0 ], both: false },
			{ at: [ 0, 448, 484 ], reach: [ 30, 24, 28 ], by: [ 1.5, 1.35, 1.1 ], move: [ 0, 8, 3 ], both: false },
			{ at: [ 10, 440, 484 ], reach: [ 11, 10, 14 ], by: [ 1.25, 1.2, 1 ], move: [ 4, 2, 2 ] },
			{ at: [ 0, 430, 468 ], reach: [ 48, 26, 42 ], by: [ 1.2, 1.1, 1 ], both: false },
			{ at: [ 0, 412, 452 ], reach: [ 38, 22, 34 ], by: [ 1.2, 1.2, 1.1 ], move: [ 0, - 2, 5 ], both: false },
			{ at: [ 46, 452, 400 ], reach: [ 34, 40, 44 ], by: [ 1.15, 1.05, 1 ], move: [ 5, 0, - 4 ] },
		],
		creases: [
			{ path: [ [ 8, 512, 446 ], [ 6, 499, 452 ], [ 9, 487, 456 ] ], wide: 3.2, deep: 2.6, heart: [ 0, 458, 420 ] },
			{ path: [ [ 5, 474, 466 ], [ 13, 470, 462 ], [ 23, 467, 454 ] ], wide: 2.4, deep: 2, heart: [ 0, 458, 420 ] },
			{ path: [ [ 5, 465, 472 ], [ 13, 461, 468 ], [ 24, 457, 459 ] ], wide: 2.4, deep: 2.2, heart: [ 0, 458, 420 ] },
			{ path: [ [ 11, 449, 479 ], [ 20, 447, 472 ], [ 28, 440, 461 ], [ 33, 430, 447 ] ], wide: 3, deep: 2.6, heart: [ 0, 450, 420 ] },
			{ path: [ [ 24, 460, 455 ], [ 35, 455, 448 ], [ 47, 461, 436 ] ], wide: 3, deep: 1.8, heart: [ 0, 458, 420 ] },
		],
		long: { head: 2.9, jaw: 2.9, ear: 1.05, humerus: 0.86, radius: 0.8, hand: 1.05, fingers: 2.5, femur: 0.86, tibia: 0.82, foot: 0.7, toes: 2.5 },
		girth: {
			head: [ 2, 1.8 ], jaw: [ 2, 1.8 ], ear: [ 0.8, 0.9 ], 
			scapula: 1.25, humerus: 1.6, radius: 1.75, hand: 1.6, fingers: [ 1.7, 1.5 ], femur: 1.45, tibia: 1.6, foot: 1.6, toes: [ 1.7, 1.5 ],
		},
	},
} );
