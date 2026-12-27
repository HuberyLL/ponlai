// The lushu: a horse by its shape, a sturdy one: its neck a little shorter and stronger than the racer's that it is made
// of, its legs too, its hooves broader.
import horse from '../bases/horse.mjs';
import { standing } from '../joints.mjs';

export default standing( horse, {
	name: 'lushu',
	build: {
		even: 40,
		long: { neck: 0.95, radius: 0.95, hand: 0.92, tibia: 0.95, foot: 0.93, ear: 1.06, tail: 1.05 },
		girth: { neck: [ 1.2, 1.1 ], chest: [ 1.08, 1.03 ], back: [ 1.07, 1.03 ], loin: [ 1.07, 1.02 ], pelvis: [ 1.05, 1.03 ], humerus: 1.06, radius: 1.12, hand: 1.18, fingers: 1.14, femur: 1.04, tibia: 1.08, foot: 1.14, toes: 1.14, tail: 1.5 },
	},
} );
