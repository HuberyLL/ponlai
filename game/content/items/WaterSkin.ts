// A water skin of two pieces of oiled leather, sewn edge to edge and filled while wet, so that it dried in the form the
// water gave it: 2.2 litres. A plug of wood in its neck, tied in with cord, which also carries it over a shoulder.
import type { HeldItem as Item, Point, SewnCut as Cut, MadeVec as Vec } from '../../../packages/render/making.ts';
import { cord, joined, leather, waxed } from './Looks.ts';

/** one side of the cut, from the foot up: how far from its middle, how high */
const SIDE: Point[] = [ [ 0, 0 ], [ 0.036, 0.004 ], [ 0.068, 0.02 ], [ 0.099, 0.056 ], [ 0.115, 0.105 ], [ 0.105, 0.17 ], [ 0.07, 0.225 ], [ 0.034, 0.26 ], [ 0.026, 0.3 ] ], NECK = 0.0165, UP = 0.285;
const cut = ( front: number ): Cut => ( {
	foot: [ [ - 0.001, 0 ], [ 0.001, 0 ] ], right: SIDE.map( ( [ x, y ] ) => [ x + 0.001, y ] ), left: SIDE.map( ( [ x, y ] ) => [ - x - 0.001, y ] ), head: [ [ - 0.027, 0.3 ], [ 0.027, 0.3 ] ],
	starts: { along: 'up', line: [ [ 0, 0, front * 0.01 ], [ 0, 0.3, front * 0.01 ] ], other: [ 1, 0, 0 ] }, turned: front < 0,
} );
/** half the way round the plug */
const half = ( front: number ): Vec[] => Array.from( { length: 13 }, ( _, i ) => { const a = Math.PI * ( 1 - i / 12 ); return [ NECK * Math.cos( a ), UP, front * NECK * Math.sin( a ) ]; } );
const CORD = cord( 0.0048, { age: 0.3, frayed: 0 } );

export const waterSkin: Item = {
	pieces: {
		skin: { by: 'sewing', of: {
			of: leather( 0.0024, { fine: 0.0016 } ), pieces: { front: cut( 1 ), back: cut( - 1 ) }, seams: [ [ [ 'front', 'foot', 0, 1 ], [ 'back', 'foot', 0, 1 ] ], [ [ 'front', 'left', 0, 1 ], [ 'back', 'left', 0, 1 ] ], [ [ 'front', 'right', 0, 1 ], [ 'back', 'right', 0, 1 ] ] ],
			held: [ { edge: [ 'front', 'head', 0, 1 ], line: half( 1 ) }, { edge: [ 'back', 'head', 0, 1 ], line: half( - 1 ) } ], fills: { air: 300, water: 0.26 }, weight: 2.3, stiff: 0.4, firm: 1, net: 0.004,
		}, finish: [ { of: [ 1, 0, 2 ], as: 'welted', wide: 0.0085, at: 0.5, stitches: waxed( 0.001, 0.0062 ) } ] },
		plug: { by: 'joinery', old: 0.4, of: joined( 'oak', { size: [ 0.055, 0.032, 0.032 ], form: { kind: 'turned', line: [ [ - 0.03, 0 ], [ - 0.03, 0.0128 ], [ - 0.029, 0.0138 ], [ 0.0, 0.0148 ], [ 0.006, 0.0125 ], [ 0.0085, 0.0118 ], [ 0.012, 0.0135 ], [ 0.018, 0.0172 ], [ 0.0235, 0.0158 ], [ 0.026, 0.009 ], [ 0.0265, 0 ] ] }, edge: [ 0.0004, 0.001 ], fine: [ 0.0009, 0.0007 ] } ), at: [ 0, 0.3, 0 ], turn: [ 0, 0, Math.PI / 2 ] },
		// (it lies on the ground beside the skin as it was let go)
		sling: { by: 'laying', of: CORD, on: [ 'skin' ], lies: { taut: 0, stiff: 0.6, rounds: 60 }, line: [ [ 0.012, 0.25, 0.026 ], [ 0.016, 0.284, 0.026 ], [ 0.05, 0.3, 0.006 ], [ 0.1, 0.295, - 0.035 ], [ 0.17, 0.25, - 0.041 ], [ 0.2, 0.13, - 0.041 ], [ 0.17, 0.0, - 0.041 ], [ 0.08, - 0.05, - 0.041 ], [ - 0.06, - 0.045, - 0.041 ], [ - 0.17, 0.01, - 0.041 ], [ - 0.19, 0.14, - 0.041 ], [ - 0.15, 0.26, - 0.041 ], [ - 0.09, 0.297, - 0.035 ], [ - 0.05, 0.3, 0.006 ], [ - 0.016, 0.284, 0.026 ], [ - 0.012, 0.25, 0.026 ] ] },
		tie: { by: 'winding', of: cord( 0.0024, { age: 0.3, frayed: 0 } ), on: [ 'skin', 'plug', 'sling' ], round: { within: 0.036, from: [ 0, 0.24, 0 ], to: [ 0, 0.33, 0 ], up: [ 0, 0, 1 ], passes: [ { at: 0.02, step: 0.0024, turns: 7 }, { at: 0.031, step: - 0.0024, turns: 3 } ] } },
	},
	grips: { neck: { from: [ 0, 0.245, 0 ], to: [ 0, 0.29, 0 ], palm: [ 0, 0, 1 ], worn: 0.6 }, body: { from: [ - 0.05, 0.12, 0 ], to: [ 0.05, 0.12, 0 ], palm: [ 0, 0, - 1 ], worn: 0.3, between: true } },
	holds: { of: 'water', room: 0.0022 },
	down: [ 0, 0, - 1 ],
};
