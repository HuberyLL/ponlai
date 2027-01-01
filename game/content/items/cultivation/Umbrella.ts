// An umbrella of oiled paper, 74 cm high and 88 cm across, that is opened against more than rain: thirty-six ribs of split
// bamboo on a shaft of rosewood, a sign in cinnabar on every third field between them, a red line round its rim, a head
// of old bronze and a foot of jade.
import { type DrawnStroke as Stroke, type HeldItem as Item, brushed, laid } from '../../../../packages/render/making.ts';
import { sharp } from '../../buildings/Making.ts';
import { jade } from '../../buildings/cultivation/Looks.ts';
import { DRAWN, DYES, FLAT, HANDLED_BRONZE, joined, papered, splitBamboo, tassel } from '../Looks.ts';

const UP = Math.PI / 2, COUNT = 36, HIGH = 0.67, WHOLE = 0.445, FIELDS = Array.from( { length: COUNT }, ( _, k ) => `${ k }` );
/** half as broad as a field is, so high over the rim */
const half = ( y: number ) => ( 0.017 + 0.94 * ( WHOLE - y ) ) * Math.sin( Math.PI / COUNT );
const line = ( y: number, wide: number ): Stroke => ( { ...FLAT, line: [ [ - 1.03 * half( y ), y ], [ 0, y ], [ 1.03 * half( y ), y ] ], wide } );
const WOOD = joined( 'rosewood' );

export const umbrella: Item = {
	pieces: {
		shaft: { by: 'joinery', old: 0.4, turn: [ 0, 0, UP ], of: { ...WOOD, size: [ 0.7, 0.016, 0.016 ], fine: [ 0.006, 0.0014 ], form: { kind: 'turned', line: [ [ 0.018, 0 ], [ 0.018, 0.0078 ], [ 0.12, 0.0084 ], [ 0.2, 0.0074 ], [ HIGH + 0.02, 0.0066 ], [ HIGH + 0.02, 0 ] ] } } },
		foot: { by: 'forming', turn: [ 0, 0, UP ], of: { ...jade( 'sea' ), form: { kind: 'joined', of: [ { form: { kind: 'turned', line: [ [ 0, 0 ], [ 0.0005, 0.006 ], [ 0.006, 0.0106 ], [ 0.016, 0.0112 ], [ 0.024, 0.0096 ], ...sharp( [ 0.028, 0.0102 ] ), [ 0.028, 0 ] ] } }, { form: { kind: 'limb', line: [ [ 0.01, 0, - 0.02, 0.0019 ], [ 0.01, 0, 0.02, 0.0019 ] ] }, less: true } ] } } },
		canopy: { by: 'unfolding', open: 1, of: {
			high: HIGH, long: 0.425, count: COUNT, angles: [ 1.2, 0.055 ], bows: 0.012, hinged: [ 0.017, 0.0155 ], strut: { at: 0.19, long: 0.21 }, rib: splitBamboo( 0.0046, 0.0032 ), prop: splitBamboo( 0.004, 0.0026 ),
			cover: papered( [ 0.66, 0.5, 0.27 ], { thick: 0, fine: 0.0085, waves: [ { long: 0.03, wide: 0.05, high: 0.0005 } ] } ), real: 0.00024, over: WHOLE - 0.425, slack: 0.02,
			hub: { ...HANDLED_BRONZE, fine: 0.0012, form: { kind: 'turned', line: [ [ - 0.013, 0 ], ...sharp( [ - 0.013, 0.0155 ] ), [ 0, 0.0172 ], [ 0.007, 0.0195 ], [ 0.0105, 0.017 ], [ 0.015, 0.0105 ], [ 0.024, 0.0085 ], [ 0.032, 0.0095 ], [ 0.041, 0.0055 ], [ 0.047, 0 ] ] } },
			ring: { ...jade( 'spinach' ), fine: 0.0012, form: { kind: 'turned', hollow: true, line: [ [ - 0.028, 0.0085 ], [ - 0.029, 0.0115 ], [ - 0.02, 0.012 ], [ - 0.008, 0.0135 ], [ 0.004, 0.0162 ], [ 0.007, 0.0145 ], [ 0.006, 0.0085 ] ] } },
		} },
		signs: { by: 'tracing', of: DRAWN.cinnabar, on: 'canopy', part: FIELDS.filter( ( _, k ) => k % 3 === 0 ), strokes: laid( brushed( 461, { size: [ 0.044, 0.056 ], weight: 0.05, look: FLAT } ), { at: [ 0, 0.128 ] } ) },
		rim: { by: 'tracing', of: { ...DRAWN.cinnabar, fine: 0.006, ragged: 0.03 }, on: 'canopy', part: FIELDS, strokes: [ line( 0.016, 0.0042 ), line( 0.028, 0.0009 ), line( 0.335, 0.0012 ) ] },
		...tassel( 'tassel', { dye: DYES.crimson, thick: 0.0018, wide: 0.0064, cord: [ [ 0, 0.01, - 0.0105 ], [ 0, 0.01, 0.0105 ], [ 0.002, 0.004, 0.016 ], [ 0.004, - 0.012, 0.0165 ], [ 0.004, - 0.028, 0.016 ] ], ends: [ [ 0.005, - 0.055, 0.0165 ], [ 0.004, - 0.085, 0.016 ], [ 0.003, - 0.118, 0.015 ] ] } ),
	},
	grips: { hand: { from: [ 0, 0.06, 0 ], to: [ 0, 0.16, 0 ], palm: [ 0, 0, 1 ], worn: 0.4 } },
	down: [ 0, - 0.42, 0.52 ],
};
