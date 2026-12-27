// What a roof is laid of in medieval Europe: flat and hollow tiles, stone, oak, straw, and what lies along the ridge.
// ( how it is laid: ../Coverings.ts )
import type { Carved } from '../../../../packages/render/making.ts';
import type { Crest, RoofKit } from '../Coverings.ts';
import { EUROPE_ROOFS } from './Roofs.ts';

const { plain, monks, riven, slates, cleft, straw, ridge } = EUROPE_ROOFS, formless = ( { form: _form, ...look }: Carved ): Omit<Carved, 'form'> => look;
const LIME = formless( ridge.lime.bed ), CLAY = formless( plain.tile );
/** What a roof is laid of in medieval Europe, by what it was called. */
export const COVERS = {
	plain: { as: 'scales', name: 'plain tile', piece: { tile: CLAY, camber: 0.003 }, courses: [ [ 0.267, 0.163, 0.0125, 0.1 ] ], gap: 0.0032, variants: 18 },
	stone: { as: 'scales', name: 'stone slate', piece: { stone: { ...riven, surface: 'roofStone' } }, courses: slates.map( ( [ l, w, t ] ) => [ l, w, t, ( 0.88 * l - 0.05 ) / 2 ] as const ), breadths: [ 0.62, 0.8, 0.95, 1.12, 1.3 ], gap: 0.006, variants: 3 },
	shingle: { as: 'scales', name: 'shingle', piece: { wood: { ...cleft, wood: 'roofOak', end: 'roofOakEnd' } }, courses: [ [ 0.41, 0.104, 0.0125, 0.132 ] ], breadths: [ 0.79, 0.9, 1, 1.1, 1.21 ], gap: 0.005, variants: 6 },
	hollow: { as: 'hollow', nun: formless( monks.nun ), monk: formless( monks.monk ), fill: LIME, pair: { long: 0.4, shown: 0.295, apart: 0.262, nun: { low: 0.108, high: 0.1245, arc: 2.1 }, monk: { low: 0.096, high: 0.079 }, thick: 0.0125, lifted: 0.036 } },
	straw: { as: 'straw', of: straw.roof, ridge: straw.ridge, hazel: straw.hazel, band: 0.95 },
} as const satisfies Readonly<Record<string, RoofKit[ 'cover' ]>>;
export const CRESTS = {
	/** wings of red clay, a half-round back of the same, slabs of stone */
	clay: { look: CLAY, long: 0.31, leg: 0.17, thick: 0.014, bed: LIME },
	round: { look: CLAY, round: true, long: 0.36, leg: 0.125, thick: 0.015, bed: LIME },
} as const satisfies Readonly<Record<string, Crest>>;
