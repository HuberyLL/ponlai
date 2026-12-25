// What every bird is moved by, whichever sculpted body it was pulled from ( tools/island/creature/joints.mjs, `winged` ),
// and what every bird does besides going somewhere. The lengths of the acts grow with its hips' height, `tall`.
import type { Act } from '../../render/creature/Act.ts';
import type { Build } from '../../render/creature/Stance.ts';

/** `out`: how far its folded wing stands off its flank, and `stack`: each long feather on the next, the kind's unit. */
export const bird = ( { out = 4, stack = 0.7 } = {} ): Build => ( {
	trunk: [ 'pelvis', 'loin', 'back', 'chest' ], neck: [ 1, 2, 3, 4, 5, 6 ].map( ( k ) => `neck${ k }` ), head: 'head', jaw: 'jaw', eyes: 'eye',
	legs: [ { upper: 'femur', lower: 'tibia', foot: 'foot', toes: 'toes' } ],
	wing: { arm: [ 'wing1', 'wing2', 'wing3' ], quills: [ 'primary', 'secondary', 'tertial' ], shut: { arm: [ 99, - 60, 84 ], quills: [ 87, 96 ], roll: 80, slope: 24, out, stack } },
	fan: { on: 'tail1', quill: 'rectrix' },
	swells: { back: [ 0.02, 0.016 ], chest: [ 0.024, 0.02 ] },
} );

/** It stands with its wings shut, and looks about as birds do: the head turns at one stroke and is still between. */
export const PERCH: Act = { seconds: 6, loop: true, keys: [
	[ 0, { move: [ 0, 0, 0 ], shoulders: [ - 4, 0, 0 ], neck: [ - 6, 0, 0 ], head: [ 2, 8, 0 ], tail: [ 0, 0, 1 ] } ],
	[ 1.3, { head: [ 2, 9, 0 ] } ], [ 1.45, { neck: [ - 8, 16, 0 ], head: [ - 2, 48, 4 ] } ], [ 2.6, { neck: [ - 8, 16, 0 ], head: [ - 2, 50, 5 ] } ],
	[ 2.75, { neck: [ - 6, 4, 0 ], head: [ 6, 20, - 10 ] } ], [ 3.8, { head: [ 7, 19, - 12 ] } ], [ 3.95, { neck: [ - 8, - 10, 0 ], head: [ 0, - 30, 0 ] } ], [ 5.1, { neck: [ - 8, - 10, 0 ], head: [ 0, - 32, 0 ], tail: [ 3, 0, 1.1 ] } ], [ 5.3, { neck: [ - 6, 0, 0 ], head: [ 2, 7, 0 ], tail: [ - 2, 0, 1 ] } ],
] };

/** It lifts its wings, spreads them wide and shuts them again. */
export const spread = ( tall: number ): Act => ( { seconds: 5, loop: true, keys: [
	[ 0, { move: [ 0, 0, 0 ], shoulders: [ - 4, 0, 0 ], neck: [ - 6, 0, 0 ], head: [ 2, 6, 0 ], wings: [ 0, 0, 0, 0, 0 ], tail: [ 0, 0, 1 ] } ],
	[ 0.8, { wings: [ 0.1, 0, 0, 0, 0 ] } ], [ 1.7, { move: [ 0, 0.02 * tall, 0 ], shoulders: [ - 12, 0, 0 ], neck: [ - 14, 0, 0 ], head: [ 0, 10, 0 ], wings: [ 1, 22, 10, - 6, 0 ], tail: [ 6, 0, 1.9 ] } ], [ 3, { wings: [ 1, 26, 12, - 6, 0 ], head: [ 0, 14, 0 ], tail: [ 6, 0, 1.9 ] } ], [ 4.1, { wings: [ 0.06, 0, 0, 0, 0 ], tail: [ 0, 0, 1 ] } ],
] } );
