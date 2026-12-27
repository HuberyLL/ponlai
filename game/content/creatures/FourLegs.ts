// What every beast on four legs is moved by, whichever sculpted body it was pulled from: they all have the
// same bones ( game/tools/creatures/joints.mjs ).
import type { Build } from '../../../packages/render/creatures.ts';

export const FOUR_LEGS: Build = {
	trunk: [ 'pelvis', 'loin', 'back', 'chest' ], neck: [ 'neck1', 'neck2', 'neck3', 'neck4' ], head: 'head', jaw: 'jaw', ears: 'ear', eyes: 'eye',
	legs: [ { upper: 'femur', lower: 'tibia', foot: 'foot', toes: 'toes' }, { blade: 'scapula', upper: 'humerus', lower: 'radius', foot: 'hand', toes: 'fingers' } ],
	swells: { loin: [ 0.02, 0.014 ], back: [ 0.034, 0.02 ], chest: [ 0.02, 0.012 ] },
};
