// What buildings of India and of the lands east of it are made of: one list for each way of building. A list says
// nothing of a building's size or shape ( India.ts, East.ts ). The two halves share no list.
import type { Carved, Member, Placed, Point } from '../../../render/building.ts';
import type { Hewn } from '../Fitted.ts';
import type { MassKit } from '../Masses.ts';
import type { MouldBand, PieceKit } from '../Orders.ts';
import { PAVINGS } from '../desert/Patterns.ts';
import type { BlockStair } from '../Masses.ts';
import type { Frieze, IndiaKit, Several } from './Building.ts';
import { cushion, gablet, spire, upright, vase } from './Copies.ts';
import { type Look, crowd, cut, elephants, procession } from './Figures.ts';
import { BUFFSTONE, INDIA_MATERIALS } from './Stones.ts';
import type { Quarry } from '../ancient/Stones.ts';

const hewn = ( name: string, { block }: Quarry, courses: readonly number[], long: readonly number[], more: Partial<Hewn> = {} ): Hewn => ( { as: 'hewn', name, block: { ...block, fine: 0.004 }, thick: 0.35, joint: [ 0.003, 0.003 ], courses, long, ...more } );
const mass = ( face: MassKit[ 'face' ], more: Partial<MassKit> = {} ): MassKit => ( { as: 'mass', face, top: face, ...more } ), stair = ( step: BlockStair[ 'step' ], more: Partial<BlockStair> = {} ): BlockStair => ( { as: 'blocks', step, side: step, ...more } );
/** A moulding by its members, drawn one high in all. */
const band = ( { cut: stone }: Quarry, members: readonly Member[], deep = 0.35 ): MouldBand => ( { as: 'moulding', members, deep, stone: { ...stone, fine: 0.012, chips: undefined }, long: 2.4 } );
const piece = ( of: Carved, variants = 1 ): PieceKit => ( { as: 'piece', of, variants } ), frieze = ( of: readonly Carved[], wide: number, more: Partial<Frieze> = {} ): Frieze => ( { as: 'frieze', of, wide, ...more } ), several = ( of: readonly Carved[], more: Partial<Several> = {} ): Several => ( { as: 'several', of, ...more } );

/** Lines that every tower of the first half has round it. */
const LINES = {
	slab: [ [ 'fillet', 0.08, 0.02 ], [ 'fillet', 0.72, 0.16 ], [ 'cyma', 0.2, 0.04 ] ], ledge: [ [ 'fillet', 0.3, 0.1 ], [ 'cavetto', 0.3, 0.3 ], [ 'fillet', 0.4, 0.34 ] ], roll: [ [ 'fillet', 0.14, 0.06 ], [ 'torus', 0.72, 0.3 ], [ 'fillet', 0.14, 0.06 ] ], lotus: [ [ 'fillet', 0.14, 0.4 ], [ 'reversa', 0.72, 0.06 ], [ 'fillet', 0.14, 0.04 ] ], groove: [ [ 'fillet', 1, 0.02 ] ],
	eave: [ [ 'cavetto', 0.2, 0.2 ], [ 'fillet', 0.1, 0.95 ], [ 'cyma', 0.6, 0.35 ], [ 'fillet', 0.1, 0.25 ] ], seat: [ [ 'fillet', 0.12, 0.1 ], [ 'slope', 0.72, 0.42 ], [ 'torus', 0.16, 0.48 ] ],
} as const satisfies Readonly<Record<string, readonly Member[]>>;
const lines = ( of: Quarry ) => Object.fromEntries( Object.entries( LINES ).map( ( [ k, m ] ) => [ k, band( of, m ) ] ) );
/** A square pillar with its foot, an eight-sided middle, a vase of leaves and brackets: 3 high. */
const pillar = ( look: Look ): Carved => cut( look, [ box( [ 0.62, 0.3, 0.62 ], [ 0, 0.15, 0 ] ), box( [ 0.46, 0.7, 0.46 ], [ 0, 0.6, 0 ] ), upright( shut( [ [ 0.92, 0.25 ], [ 1.75, 0.24 ] ] ), [ 0, 0, 0 ], { straight: true, section: OCTAGON } ), upright( shut( [ [ 1.72, 0.27 ], [ 1.8, 0.27 ], [ 1.86, 0.2 ], [ 2.02, 0.3 ], [ 2.18, 0.31 ], [ 2.3, 0.22 ], [ 2.36, 0.22 ] ] ) ), box( [ 0.62, 0.12, 0.62 ], [ 0, 2.42, 0 ] ), ...[ 0, 1 ].map( ( k ): Placed => ( { form: { kind: 'sawn', thick: 0.3, line: [ [ - 0.25, 2.46 ], [ 0.25, 2.46 ], [ 0.62, 2.78 ], [ 0.66, 3 ], [ - 0.66, 3 ], [ - 0.62, 2.78 ] ] }, turn: [ 0, k * Math.PI / 2, 0 ] } ) ) ], 0.014 );
const box = ( size: readonly [ number, number, number ], at: readonly [ number, number, number ] ): Placed => ( { form: { kind: 'box', size: [ ...size ] }, at: [ ...at ], soft: 0 } ), shut = ( line: readonly Point[] ): Point[] => [ [ line[ 0 ][ 0 ], 0 ], ...line, [ line[ line.length - 1 ][ 0 ], 0 ] ], OCTAGON: Point[] = Array.from( { length: 8 }, ( _, k ): Point => { const a = ( k + 0.5 ) * Math.PI / 4, r = 1 / Math.cos( Math.PI / 8 ); return [ r * Math.sin( a ), r * Math.cos( a ) ]; } );
/** A gable of horseshoes, one over another, with a figure's place in it: 2.4 wide, 3.6 high. */
const TOWER_GABLE: Placed[] = [ box( [ 2.2, 0.5, 0.5 ], [ 0, 0.25, 0 ] ), box( [ 1.7, 1, 0.4 ], [ 0, 0.9, 0 ] ), gablet( 1, 0.36, [ 0, 1.75, 0.05 ] ), gablet( 0.46, 0.3, [ - 0.88, 0.95, 0.12 ] ), gablet( 0.46, 0.3, [ 0.88, 0.95, 0.12 ] ), gablet( 0.42, 0.44, [ 0, 0.72, 0.14 ] ) ];

const list = ( kit: Omit<IndiaKit, 'walls'> & Partial<Pick<IndiaKit, 'walls'>> ): IndiaKit => ( { walls: { other: null as never }, openings: { other: null }, floors: { other: { as: 'paving', over: { of: PAVINGS.stone }, under: { of: PAVINGS.stone } } }, ...kit } );

/** the warm sandstone of the north */
const buff = ( () => {

	const look: Look = { ...BUFFSTONE.cut, chips: undefined }, small = hewn( 'buff block', BUFFSTONE, [ 0.42, 0.5, 0.38 ], [ 0.7, 0.95, 1.2 ] ), course = hewn( 'spire block', BUFFSTONE, [ 0.8 ], [ 0.7, 0.9, 1.1 ] );
	return list( {
		grounds: { other: mass( small ), spire: mass( course ), 'spire groove': mass( course ), 'roof slab': mass( course ), shade: { ...mass( small ), backs: {} } }, flights: { other: stair( small ) },
		bands: { ...lines( BUFFSTONE ), figures: frieze( crowd( 'graces', look ), 0.47, { least: 0.6 } ), elephants: frieze( elephants( look ), 1.42, { uneven: 0.5, least: 0.5 } ), procession: frieze( procession( look ), 0.86, { uneven: 0.5, least: 0.4 } ) },
		corbels: { 'half spire': piece( cut( look, spire( { half: 1, high: 4.7, courses: 15 } ), 0.014 ) ), spirelet: piece( cut( look, spire( { half: 1, high: 4.4, courses: 9 } ), 0.022 ) ), 'small arch': piece( cut( look, [ gablet( 0.34, 0.2, [ 0, 0.24, 0 ] ) ], 0.014 ) ), 'small roof': piece( cut( look, [ box( [ 1.5, 0.3, 1.5 ], [ 0, 0.15, 0 ] ), box( [ 1.15, 0.26, 1.15 ], [ 0, 0.42, 0 ] ), box( [ 0.8, 0.22, 0.8 ], [ 0, 0.66, 0 ] ), cushion( 0.42, 0.24, 0.8, 16 ), vase( 0.5, 1 ) ], 0.018 ) ), 'tower gable': piece( cut( look, TOWER_GABLE, 0.018 ) ), pillar: piece( pillar( look ) ), 'short pillar': piece( cut( look, [ box( [ 0.4, 0.24, 0.4 ], [ 0, 0.12, 0 ] ), box( [ 0.3, 1.1, 0.3 ], [ 0, 0.75, 0 ] ), box( [ 0.46, 0.12, 0.46 ], [ 0, 1.34, 0 ] ), box( [ 0.8, 0.26, 0.36 ], [ 0, 1.52, 0 ] ) ], 0.014 ) ),
			'tower head': piece( cut( look, [ upright( shut( [ [ - 0.1, 1.5 ], [ 0.1, 1.5 ], [ 0.14, 1.12 ], [ 0.5, 1.1 ] ] ), [ 0, 0, 0 ], { straight: true } ), cushion( 1.9, 0.95, 0.42, 34 ), upright( shut( [ [ 1.3, 1 ], [ 1.46, 1.1 ], [ 1.6, 0.7 ] ] ) ), cushion( 0.9, 0.4, 1.56, 22 ), vase( 1.7, 1.92 ) ], 0.03 ) ), 'roof bell': piece( cut( look, [ upright( shut( [ [ - 0.1, 0.8 ], [ 0.1, 0.8 ] ] ), [ 0, 0, 0 ], { straight: true } ), upright( [ [ 0.08, 0 ], [ 0.08, 0.95 ], [ 0.3, 0.98 ], [ 0.55, 0.8 ], [ 0.72, 0.4 ], [ 0.74, 0 ] ], [ 0, 0, 0 ], { ribs: { count: 26, deep: 0.08 } } ), cushion( 0.5, 0.24, 0.74, 18 ), vase( 0.8, 0.94 ) ], 0.022 ) ) },
	} );

} )();

export const INDIA = { materials: INDIA_MATERIALS, buff };
