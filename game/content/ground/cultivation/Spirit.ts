// Before a vein of spirit jade: dark grit, and crystal broken off the wall.
import type { StoneSet, SurfaceNumbers } from '../../../../packages/render/ground.ts';
import { CRUMBLY, LOOSE, earthy } from './Basis.ts';

export const SPIRIT: readonly SurfaceNumbers[] = [ {
	...LOOSE, name: 'jade-grit', swell: [ [ 2.2, 0.06 ] ], relief: { dishes: [ { size: 0.3, deep: 0.014, worn: 0.8 }, { size: 0.09, deep: 0.005, worn: 0.6 } ], grain: { length: 0.4, high: 0.02, fall: 0.85, least: 0.005 } },
	skin: earthy( [ [ 0.115, 0.13, 0.108 ], [ 0.085, 0.1, 0.084 ], [ 0.15, 0.165, 0.135 ] ], { coats: [ { colour: [ [ 0.16, 0.25, 0.185 ], [ 0.28, 0.37, 0.28 ] ], share: 0.32, cover: 0.65, length: 0.02, gather: [ 0.6, 0.8 ], roughness: 0.4 } ] } ),
	grain: { ...CRUMBLY, grains: [ { size: 0.002, high: 0.0007, differ: 0.4, share: 0.8 }, { size: 0.006, high: 0.002, differ: 0.6, share: 0.4 } ] },
} ];

export const SPIRIT_STONES: readonly StoneSet[] = [
	{ kind: 'jade-bit', on: [ 'jade-grit' ], grown: [ 0.14, 0.06, 0.025 ], each: 12, size: [ 0.2, 0.009 ], cover: 0.03, more: 4.6, gather: [ 0.9, 1.1 ], sunk: [ 0.2, 0.6 ], heaped: 0.6 },
];
