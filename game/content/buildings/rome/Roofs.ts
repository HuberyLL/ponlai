// The roof of the ancients: large flat tiles with a raised edge on both sides, side by side in rows from the eave
// to the ridge, and over every joint a row of narrow ones, round or with a crest. At the eave each of these rows
// ends in a small upright shield. In clay on houses; on temples the same in marble.
import type { Carved, Point, DrawnStroke as Stroke } from '../../../../packages/render/making.ts';
import { disc } from '../../../../packages/render/making.ts';
import { roofed } from '../../../../packages/render/building.ts';
import { COMMON } from '../Common.ts';
import { type Look, type Member, strip } from '../Drawn.ts';
import type { Sample } from '../Laying.ts';
import { type PitchedKit, pitched } from '../Pitched.ts';
import { EUROPE_ROOFS } from '../europe/Roofs.ts';
import { ROME_STONES } from './Stones.ts';

const { brick } = COMMON, SHOWS = 0.47;
const CLAY: Look = { surface: 'tile', skin: { ...brick.skin, beds: [ [ 0.38, 0.17, 0.09 ], [ 0.34, 0.135, 0.07 ], [ 0.43, 0.225, 0.13 ], [ 0.3, 0.12, 0.068 ], [ 0.4, 0.2, 0.115 ] ], differ: 0.15, drift: [ 0.09, 0.16 ], grime: { colour: [ 0.08, 0.06, 0.045 ], most: 0.7, from: 0.14 }, edge: 0.12, coats: [ { colour: [ [ 0.18, 0.135, 0.1 ], [ 0.11, 0.09, 0.072 ] ], share: 0.5, cover: 0.55, length: 0.12, gather: [ 0.2, 0.6 ], roughness: 0.93 }, { colour: [ [ 0.4, 0.36, 0.27 ], [ 0.47, 0.42, 0.3 ] ], share: 0.14, cover: 0.55, length: 0.04, sharp: 2.4, gather: [ 0.12, 0.8 ], roughness: 0.95 } ] } };
const { marble } = ROME_STONES, WHITE: Look = { surface: marble.cut.surface, skin: { ...marble.cut.skin, coats: [ ...marble.cut.skin.coats ?? [], { colour: [ [ 0.3, 0.28, 0.23 ], [ 0.2, 0.19, 0.16 ] ], share: 0.34, cover: 0.5, length: 0.12, roughness: 0.94 } ] } };
/** The flat one with its edges, and the narrow one over its left edge: the first number up from the roof's outer side, the second to the left. */
const pair = ( look: Look, crested: boolean ): Member => {

	const rise = 0.1, up = ( line: readonly Point[] ): Point[] => line.map( ( [ x, y ] ): Point => [ y - rise, x ] ), over: Point[] = crested ? [ [ - 0.085, 0.022 ], [ - 0.085, 0.05 ], [ - 0.07, 0.056 ], [ 0, 0.1 ], [ 0.07, 0.056 ], [ 0.085, 0.05 ], [ 0.085, 0.022 ] ] : [ [ - 0.084, 0.022 ], [ - 0.08, 0.05 ], [ - 0.06, 0.078 ], [ - 0.03, 0.095 ], [ 0, 0.1 ], [ 0.03, 0.095 ], [ 0.06, 0.078 ], [ 0.08, 0.05 ], [ 0.084, 0.022 ], [ 0.066, 0.022 ], [ 0.05, 0.058 ], [ 0, 0.08 ], [ - 0.05, 0.058 ], [ - 0.066, 0.022 ] ];
	const own = { fine: 0.012, along: 0.07 };
	return [ strip( look, up( [ [ 0.008, 0 ], [ 0.008, 0.052 ], [ 0.034, 0.052 ], [ 0.04, 0.024 ], [ SHOWS - 0.04, 0.024 ], [ SHOWS - 0.034, 0.052 ], [ SHOWS - 0.008, 0.052 ], [ SHOWS - 0.008, 0 ] ] ), undefined, 0.004, own ), strip( look, up( over ), undefined, 0.004, own ) ];

};
/** A palmette on a small shield: leaves that fan out over two scrolls. */
const shield = ( stone: Omit<Carved, 'form'> ): Carved => {

	const h = 0.24, w = 0.19, line: Point[] = [ [ - w / 2, 0 ], [ w / 2, 0 ], [ w / 2, 0.09 ], [ 0.42 * w, 0.15 ], [ 0.24 * w, 0.21 ], [ 0, h ], [ - 0.24 * w, 0.21 ], [ - 0.42 * w, 0.15 ], [ - w / 2, 0.09 ] ], leaf = ( a: number, l: number ): Stroke => ( { line: [ [ 0, 0.075 ], [ 0.55 * l * Math.sin( a ), 0.075 + 0.6 * l * Math.cos( a ) ], [ l * Math.sin( a ) * 0.92, 0.075 + l * Math.cos( a ) ] ], wide: [ 0.004, 0.01, 0.005 ], high: 0.007 } );
	const drawn: Stroke[] = [ ...[ - 1.05, - 0.7, - 0.35, 0, 0.35, 0.7, 1.05 ].map( ( a ) => leaf( a, 0.075 + 0.065 * Math.cos( a ) ) ), ...[ - 1, 1 ].map( ( e ): Stroke => ( { line: [ [ e * 0.07, 0.02 ], [ e * 0.055, 0.045 ], [ e * 0.03, 0.035 ], [ e * 0.04, 0.017 ] ], wide: [ 0.004, 0.006, 0.005 ], high: 0.006 } ) ), disc( 0, 0.065, 0.013, { high: 0.008 } ) ];
	return { ...stone, edge: 0.003, fine: 0.0022, form: { kind: 'joined', of: [ { form: { kind: 'sawn', thick: 0.03, line }, at: [ 0, - 0.095, 0.02 ] } ] }, carved: [ { on: 'front', of: drawn.map( ( k ): Stroke => ( { ...k, line: k.line.map( ( [ x, y ] ): Point => [ x, y - 0.095 ] ) } ) ) } ] };

};
const FIRED: Omit<Carved, 'form'> = ( () => { const { form: _form, ...own } = EUROPE_ROOFS.plain.tile; return { ...own, skin: CLAY.skin, marks: [] }; } )();
const round = ( look: Look, r = 0.13 ): Member => [ strip( look, [ ...Array.from( { length: 9 }, ( _, k ): Point => { const a = Math.PI * k / 8; return [ r * Math.cos( a ), 0.02 + 0.8 * r * Math.sin( a ) ]; } ), [ - r, - 0.06 ], [ r, - 0.06 ] ], undefined, 0.004, { fine: 0.014, along: 0.08 } ) ];
const kit = ( look: Look, stone: Omit<Carved, 'form'>, crested: boolean, ends = true ): PitchedKit => ( { cover: { as: 'lines', name: crested ? 'marble tile' : 'roof tile', member: pair( look, crested ), thick: 0.1, shows: SHOWS, most: 0.66, lap: 0.07, step: 0.026, older: 0.22, variants: 6 }, ridge: round( look ), hip: round( look ), most: 0.6, ...ends ? { heads: { of: shield( stone ), apart: SHOWS } } : {} } );

export const ROME_ROOFS = { materials: { ...EUROPE_ROOFS.materials, ...ROME_STONES.materials }, clay: kit( CLAY, FIRED, false ), plain: kit( CLAY, FIRED, false, false ), marble: kit( WHITE, marble.cut, true ), shield: shield( FIRED ) };
type Numbers = typeof ROME_ROOFS;

const eave = ( of: 'clay' | 'marble' ): Sample<Numbers> => ( build, n, seed ) => { const s = build.structure( { age: 0.55, damp: 0.12 }, seed ); for ( const r of roofed( [ [ - 1.2, 1.2 ], [ 1.2, 1.2 ], [ 1.2, - 1.2 ], [ - 1.2, - 1.2 ] ], 0.5, { closing: { as: 'gables', over: 0.02 }, pitch: 22, eave: 0.2, rafter: 0.08, cover: 0.1 } ).roofs ) pitched( s, r, n[ of ] ); };
export const ROME_ROOF_SAMPLES: Readonly<Record<string, Sample<Numbers>>> = {
	rometiles: ( build, n, seed ) => eave( 'clay' )( build, n, seed ),
	romemarbletiles: ( build, n, seed ) => eave( 'marble' )( build, n, seed ),
};
