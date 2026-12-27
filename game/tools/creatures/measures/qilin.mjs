// The qilin: the goat's body as a big deer bears it, on longer and stronger legs, its neck longer and arched, its head
// short and broad; the goat's scut drawn out to an ox's tail. Out of its upper lip grow two barbels, longer than its
// head, and on its skull stand two branched antlers, dark and furrowed, in one line with its face; from under its lip
// a musk deer's tusks.
import goat from '../bases/goat.mjs';
import { branch } from '../antler.mjs';
import { standing } from '../joints.mjs';

const LINKS = 9, tail = ( f ) => Object.fromEntries( Array.from( { length: LINKS }, ( _, k ) => [ `tail${ k + 1 }`, f( k ) ] ) );

// An antler forks half way up: one beam goes on outward in waves, the other, thinner, stands up beside it; a spur leaves it outward at the fork, and another looks ahead near its foot.
const BEAM = { path: [ [ 27, 842, 516 ], [ 32, 896, 474 ], [ 43, 944, 432 ], [ 62, 990, 404 ], [ 66, 1040, 374 ], [ 86, 1096, 334 ] ], r: [ 17, 14.5, 11.5, 8.4, 5.8, 1.4 ] };
const ANTLER = [ BEAM, branch( BEAM, 0.36, [ 10.5, 9, 7, 4.6, 1.2 ], [ 4, 44, - 26 ], [ - 9, 90, - 56 ], [ 4, 136, - 84 ], [ - 5, 184, - 128 ] ), branch( BEAM, 0.44, [ 7.6, 5.6, 3.6, 1 ], [ 20, 14, - 8 ], [ 39, 38, - 14 ], [ 43, 66, - 28 ] ), branch( BEAM, 0.17, [ 6.6, 4.6, 1 ], [ 9, 22, 16 ], [ 10, 48, 24 ] ) ];

export default standing( goat, {
	name: 'qilin', links: LINKS,
	horns: [
		{ stuff: 'antler', bone: 'head', beams: ANTLER, cell: 2.2, furrow: 0.2, many: 7, long: 6, burr: 0.16, at: 0.09 },
		{ stuff: 'tusk', bone: 'head', beams: [ { path: [ [ 25, 743, 627 ], [ 29, 726, 626 ], [ 32, 711, 620 ], [ 31.5, 700, 611 ] ], r: [ 4.6, 4, 2.7, 0.5 ] } ], cell: 1, furrow: 0.05 },
	],
	limbs: [ { name: 'barbel', parent: 'head', from: [ 24, 746, 630 ], way: [ 1, 0.1, 0.1 ], rest: [ 0.62, 0.1, - 0.78 ], long: 340, links: 10, r: [ 8.4, 7.4, 6.6, 6, 5.4, 4.8, 4.2, 3.6, 2.9, 2.2, 1.4 ], hole: 8.6, step: 5 } ],
	first: { long: tail( () => 10 ), girth: tail( ( k ) => { const w = [ 4, 4.8, 4.7, 4.2, 3.7, 3.3, 2.9, 2.6, 2.4 ][ k ]; return [ w, w * [ 1.2, 1.7, 2, 2.1, 2.1, 2.1, 2.1, 2.1, 2.1 ][ k ] ]; } ), lean: tail( ( k ) => - 6 * ( k + 1 ) ) },
	build: {
		// ( a broad muzzle, full lips and a deep chin under a heavy brow )
		swells: [
			{ at: [ 0, 722, 640 ], reach: [ 74, 60, 80 ], by: [ 1.52, 1.2, 1 ], both: false },
			{ at: [ 0, 742, 668 ], reach: [ 42, 30, 34 ], by: [ 1.34, 1.2, 1 ], move: [ 0, 5, 2 ], both: false },
			{ at: [ 40, 866, 566 ], reach: [ 34, 24, 44 ], move: [ 6, 8, 12 ] },
			{ at: [ 0, 800, 600 ], reach: [ 60, 40, 50 ], by: [ 1.2, 1, 1 ], both: false },
			// ( what a runner's body shows under any coat: the blade and the upper arm, the haunch, the hollow of the flank before it )
			{ at: [ 82, 640, 150 ], reach: [ 50, 80, 60 ], move: [ 6, 3, 0 ] },
			{ at: [ 86, 505, 262 ], reach: [ 50, 100, 80 ], move: [ 11, 0, 5 ] },
			{ at: [ 96, 530, - 306 ], reach: [ 54, 120, 100 ], move: [ 12, 4, - 5 ] },
			{ at: [ 84, 540, - 176 ], reach: [ 56, 100, 64 ], move: [ - 14, 6, 0 ] },
		],
		long: { humerus: 1.1, radius: 1.26, hand: 1.36, fingers: 1.12, femur: 1.12, tibia: 1.26, foot: 1.36, toes: 1.12, pelvis: 1.06, loin: 1.22, back: 1.24, chest: 1.12, neck1: 1.36, neck2: 1.4, neck3: 1.38, neck4: 1.26, head: 1.42, jaw: 1.42, ear: 2.1 },
		girth: { pelvis: [ 1.16, 1.1 ], loin: [ 1.12, 1.06 ], back: [ 1.18, 1.16 ], chest: [ 1.28, 1.3 ], neck1: [ 1.66, 1.62 ], neck2: [ 1.72, 1.62 ], neck3: [ 1.74, 1.56 ], neck4: [ 1.72, 1.5 ], head: [ 1.66, 1.5 ], jaw: [ 1.66, 1.5 ], ear: [ 1.8, 1.2 ], scapula: 1.12, humerus: 1.28, radius: 1.34, hand: 1.22, fingers: 1.24, femur: 1.24, tibia: 1.32, foot: 1.2, toes: 1.22 },
		// ( the ears stand up beside the antlers )
		lean: { ear: [ 0, - 34, 0 ] },
		even: 24,
	},
} );
