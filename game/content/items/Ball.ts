// A basketball: a bladder in a carcass of rubber, 23.9 cm across, and on that eight panels of pebbled leather with the
// channels between them, by which fingers find their hold. The panels are one shell that is cut through where the
// channels run, so what one sees in them is the rubber below.
import type { Carved, Form, HeldItem as Item } from '../../../packages/render/making.ts';
import { plainSkin } from '../buildings/Making.ts';

const R = 0.1195, DEEP = 0.0021, CUT = 0.0034;
/** A channel right round it: how far from the middle of its upper pole at each angle. */
const channel = ( at: ( a: number ) => readonly [ number, number, number ] ): Form => ( { kind: 'limb', line: Array.from( { length: 50 }, ( _, k ) => { const [ x, y, z ] = at( k / 48 * 2 * Math.PI ), l = ( R + 0.0006 ) / Math.hypot( x, y, z ); return [ x * l, y * l, z * l, CUT ] as const; } ) } );
/** two of them are great circles, and the other two come near the first where they cross the second, and keep away from it between */
const saddle = ( side: 1 | - 1 ) => channel( ( a ) => { const up = 0.74 - 0.22 * Math.cos( 2 * a ); return [ Math.cos( up ) * Math.sin( a ), side * Math.sin( up ), Math.cos( up ) * Math.cos( a ) ]; } );
const FACE: Omit<Carved, 'form' | 'surface' | 'skin'> = { face: {}, torn: {}, marks: [], fresh: { colour: [ 0.1, 0.05, 0.03 ], share: 0 }, edge: 0.0006, wears: 0.02, fine: 0.0011 };

export const ball: Item = {
	pieces: {
		carcass: { by: 'forming', wall: 0.0019, of: { ...FACE, surface: 'rubber', form: { kind: 'ball', size: [ 2 * ( R - DEEP ), 2 * ( R - DEEP ), 2 * ( R - DEEP ) ] }, skin: plainSkin( [ [ 0.018, 0.017, 0.017 ], [ 0.024, 0.023, 0.022 ] ], { grime: { colour: [ 0.09, 0.075, 0.06 ], most: 0.3, from: 0.2 }, roughness: [ 0.6, 0.25 ] } ), fine: 0.0022 } },
		panels: { by: 'forming', wall: 0.0014, of: { ...FACE, surface: 'pebbled', edge: 0.0012,
			form: { kind: 'joined', of: [ { form: { kind: 'ball', size: [ 2 * R, 2 * R, 2 * R ] } }, ...[ channel( ( a ) => [ Math.sin( a ), 0, Math.cos( a ) ] ), channel( ( a ) => [ 0, Math.sin( a ), Math.cos( a ) ] ), saddle( 1 ), saddle( - 1 ) ].map( ( form ) => ( { form, less: true, soft: 0.0008 } ) ) ] },
			skin: plainSkin( [ [ 0.35, 0.105, 0.034 ], [ 0.31, 0.088, 0.029 ], [ 0.39, 0.125, 0.042 ] ], {
				differ: 0.04, drift: [ 0.12, 0.12 ], mottle: [ [ 0.03, 0.06 ], [ 0.006, 0.05 ] ], grime: { colour: [ 0.07, 0.03, 0.018 ], most: 0.55, from: 0.1 }, edge: 0.05, roughness: [ 0.5, 0.25 ],
				coats: [ { colour: [ [ 0.2, 0.062, 0.026 ], [ 0.155, 0.05, 0.024 ] ], share: 0.35, cover: 0.5, length: 0.06, roughness: 0.42 }, { colour: [ [ 0.46, 0.2, 0.09 ], [ 0.42, 0.17, 0.075 ] ], share: 0.08, cover: 0.4, length: 0.016, streak: 4, roughness: 0.62 } ],
			} ),
		} },
	},
	grips: { hands: { from: [ - 0.03, 0, 0 ], to: [ 0.03, 0, 0 ], palm: [ 1, 0, 0 ], between: true } },
};
