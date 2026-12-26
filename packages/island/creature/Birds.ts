// What every bird is moved by, whichever sculpted body it was pulled from ( tools/island/creature/joints.mjs, `winged` ),
// and what every bird does besides going somewhere.
import type { Act, Hold } from '../../render/creature/Act.ts';
import type { Flight } from '../../render/creature/Flight.ts';
import type { Build } from '../../render/creature/Stance.ts';

/** `out`: how far its folded wing stands off its flank, and `stack`: each long feather on the next, the kind's unit; `slope`: how far the folded wing slopes down to the rear, degrees. */
export const bird = ( { out = 4, stack = 0.7, slope = 24 } = {} ): Build => ( {
	trunk: [ 'pelvis', 'loin', 'back', 'chest' ], neck: [ 1, 2, 3, 4, 5, 6 ].map( ( k ) => `neck${ k }` ), head: 'head', jaw: 'jaw', eyes: 'eye',
	legs: [ { upper: 'femur', lower: 'tibia', foot: 'foot', toes: 'toes' } ],
	wings: [ { arm: [ 'wing1', 'wing2', 'wing3' ], quills: [ 'primary', 'secondary', 'tertial' ], shut: { arm: [ 99, - 60, 84 ], quills: [ 87, 96 ], roll: 80, slope, out, stack } } ],
	fan: { on: 'tail1', quill: 'rectrix' },
	swells: { back: [ 0.02, 0.016 ], chest: [ 0.024, 0.02 ] },
} );

/** How a bird carries itself: its hips, its breast, its neck and its head, nose down, degrees; and what it trails. */
export interface Carries { hips?: number; trunk?: number; neck?: number; nose?: number; trail?: Hold['trail'] }

/** It stands with its wings shut and looks about as birds do: the head turns at one stroke and is still between. */
export const perch = ( { hips = 0, trunk = - 4, neck = - 6, nose = 2, trail }: Carries = {} ): Act => ( { seconds: 6, loop: true, keys: [
	[ 0, { move: [ 0, 0, 0 ], hips: [ hips, 0, 0 ], shoulders: [ trunk, 0, 0 ], neck: [ neck, 0, 0 ], head: [ nose, 8, 0 ], tail: [ 0, 0, 1 ], ...( trail && { trail } ) } ],
	[ 1.3, { head: [ nose, 9, 0 ] } ], [ 1.45, { neck: [ neck - 2, 16, 0 ], head: [ nose - 4, 48, 4 ] } ], [ 2.6, { neck: [ neck - 2, 16, 0 ], head: [ nose - 4, 50, 5 ] } ],
	[ 2.75, { neck: [ neck, 4, 0 ], head: [ nose + 4, 20, - 10 ] } ], [ 3.8, { head: [ nose + 5, 19, - 12 ] } ], [ 3.95, { neck: [ neck - 2, - 10, 0 ], head: [ nose - 2, - 30, 0 ] } ],
	[ 5.1, { neck: [ neck - 2, - 10, 0 ], head: [ nose - 2, - 32, 0 ], tail: [ 3, 0, 1.1 ] } ], [ 5.3, { neck: [ neck, 0, 0 ], head: [ nose, 7, 0 ], tail: [ - 2, 0, 1 ] } ],
] } );

/** It lifts its wings, spreads them wide and shuts them again. `tall`: its hips' height. */
export const spread = ( tall: number, { hips = 0, trunk = - 4, neck = - 6, nose = 2, trail }: Carries = {} ): Act => ( { seconds: 5, loop: true, keys: [
	[ 0, { move: [ 0, 0, 0 ], hips: [ hips, 0, 0 ], shoulders: [ trunk, 0, 0 ], neck: [ neck, 0, 0 ], head: [ nose, 6, 0 ], wings: [ 0, 0, 0, 0, 0 ], tail: [ 0, 0, 1 ], ...( trail && { trail } ) } ],
	[ 0.8, { wings: [ 0.1, 0, 0, 0, 0 ] } ], [ 1.7, { move: [ 0, 0.02 * tall, 0 ], shoulders: [ trunk - 8, 0, 0 ], neck: [ neck - 8, 0, 0 ], head: [ nose - 2, 10, 0 ], wings: [ 1, 22, 10, - 6, 0 ], tail: [ 6, 0, 1.7 ] } ],
	[ 3, { wings: [ 1, 26, 12, - 6, 0 ], head: [ nose - 2, 14, 0 ], tail: [ 6, 0, 1.7 ] } ], [ 4.1, { wings: [ 0.06, 0, 0, 0, 0 ], tail: [ 0, 0, 1 ] } ],
] } );

/** On a slow, wide beat. The lengths go with its hips' height, `tall`; `speed` in metres a second. */
export const fly = ( tall: number, unit: number, { speed = 4, beats = 1.2, high = 2.4, ...but }: Partial<Flight> = {} ): Flight => ( {
	speed: speed / unit, high: high / unit, beats, down: 0.56, lift: [ 8, 40 ], tip: 16, shut: 0.42, twist: 10, sweep: 8, heave: 0.11 * tall,
	body: [ - 4, 22, 4 ], feet: { at: [ 0.2 * tall, - 0.3 * tall, - 0.72 * tall ], slope: 100, toes: 125 }, tail: [ 2, 1.15 ], ...but,
} );
