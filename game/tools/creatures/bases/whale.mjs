// The humpback whale: a model of one in a museum, on a stand, rolled a little to its left. Its flippers and its flukes are left out: they are made as fins.
import { fishBase } from '../fishbase.mjs';

export default fishBase( 'whale', {
	credit: '"humpbacked whale (Megaptera novaeangliae)" by Museo [UV] Historia Natural, CC BY 4.0', turn: [ 0, - 90, 0 ], x: - 290, up: [ 0.42, 0.9, 0 ],
	knots: { snout: [ - 27, - 174 ], eye: [ - 31, - 230 ], gape: [ - 31, - 250 ], nape: [ - 30, - 290 ], breast: [ - 29, - 325 ], waist: [ - 27, - 375 ], vent: [ - 27, - 425 ], tip: [ - 48, - 484 ] },
	reach: { snout: 20, eye: 50, gape: 54, nape: 56, breast: 56, waist: 54, vent: 40, tip: 17 },
	eye: { at: [ - 260, - 37, - 233 ], r: 3 }, odd: [ 'waist', 0.5 ], rise: 1, plain: [ [ 'vent', 'tip' ] ],
	without: [ ...[ [ - 262, - 66, - 268, 19 ], [ - 256, - 90, - 285, 22 ], [ - 250, - 115, - 305, 28 ], [ - 340, - 30, - 276, 19 ], [ - 358, - 45, - 300, 22 ], [ - 380, - 58, - 325, 28 ] ].map( ( [ x, y, z, r ] ) => ( { at: [ x, y, z ], r, over: true } ) ), { at: [ - 315, - 100, - 325 ], r: [ 58, 33, 100 ], over: true } ],
} );
