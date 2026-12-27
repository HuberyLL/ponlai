// The orders in stone: a shaft of drums that swells and is fluted, its base, its capital with a pad, with
// scrolls or with leaves, and the mouldings of what it carries, drawn along any line.
//
// What an order is stands in packages/render/building/plan/Orders.ts, as numbers. Here each of its parts is a
// form drawn for a column one metre thick at its foot and laid as large as the skeleton says. So the same
// capital serves a porch and a temple, and the mouldings of any order run along a wall, round a drum, up a
// gable or round a base without being drawn anew.
import type { Carved, Placed, Point, Structure, MadeVec as Vec } from '../../../packages/render/making.ts';
import { type Member, type Order, type Post, type Stretch, alongRun, farOf, highOf, longOf, mouldingLine, swelling } from '../../../packages/render/building.ts';
import { X, Y, carved, from, jog, leaned } from './Laying.ts';
import { type Picture, roundDrum } from './Pictures.ts';

export type Stone = Omit<Carved, 'form'>;
type At = readonly [ number, number, number, number ];
/** A column of an order: the stone of its shaft and that of its base and capital, whether its flutes are left out, of how many stones its shaft is if not as its order says. */
export interface OrderKit { as: 'order'; of: Order; stone: Stone; shaft?: Stone; plain?: boolean; drums?: number; variants?: number; /** what is cut round its drums, from the foot up and again: a picture drawn for a column one metre thick, so many times about; `null` leaves a drum bare */ pictures?: { of: ReadonlyArray<Picture | null>; times: number } }
/** A moulding of an order: which of them, how long a stone is at most, drawn. */
export interface OrderBand { as: 'order'; of: Order; part: 'architrave' | 'frieze' | 'cornice' | 'sima' | 'rake'; stone: Stone; long?: number; variants?: number }
/** A moulding of its own along a wall, `members` measured out from the wall's face, in metres where it is laid as large as drawn; `deep`: how far it goes into the wall. */
export interface MouldBand { as: 'moulding'; members: readonly Member[]; deep: number; stone: Stone; long?: number; variants?: number }
/** What stands under a column, or a square pillar, a block left for a figure: a die between mouldings, each measured out from the die's faces and laid `size` times as large as drawn. */
export interface PedestalKit { as: 'pedestal'; stone: Stone; base: readonly Member[]; cap: readonly Member[]; size?: number; variants?: number }
/** A piece laid at places along a wall as large as they say: a triglyph, a bracket, the end of a beam. */
export interface PieceKit { as: 'piece'; of: Carved; variants?: number }

const tidy = ( v: number ) => Math.round( v * 1000 ) / 1000, UPWARD: Vec = [ 0, 0, Math.PI / 2 ], QUARTER = Math.PI / 2;
const limb = ( line: readonly At[], more: Partial<Placed> = {}, flat = 1 ): Placed => ( { form: { kind: 'limb', line, flat }, ...more } );
const slab = ( size: Vec, at: Vec, turn?: Vec, soft?: number ): Placed => ( { form: { kind: 'box', size }, at, turn, soft } );
/** A profile turned about the upright: how far out and how far up it goes. */
const turnedUp = ( line: readonly Point[], y = 0, ribs?: { count: number; deep: number; as?: 'edge' | 'fillet' } ): Placed => { const own = line.map( ( [ r, h ] ): Point => [ tidy( h ), tidy( r ) ] ); return { form: { kind: 'turned', straight: true, line: [ [ own[ 0 ][ 0 ], 0 ], ...own, [ own[ own.length - 1 ][ 0 ], 0 ] ], ribs }, at: [ 0, y, 0 ], turn: UPWARD }; };
/** Takes away whatever lies beyond an upright plane through a place along x; `slant`: how much further out the piece goes there for each metre toward z. */
const cutAt = ( x: number, e: 1 | - 1, slant: number, size = 8 ): Placed => { const w = Math.atan( slant ); return { form: { kind: 'box', size: [ size, size, size ] }, at: [ x + e * size / 2 * Math.cos( w ), 0, - size / 2 * Math.sin( w ) ], turn: [ 0, e * w, 0 ], less: true, soft: 0.001 }; };
/** A profile run round a square, mitred at its corners: the foot or the head of a square post. `half`: half its breadth and half its depth, from which the profile is measured. */
const squared = ( line: readonly Point[], [ a, b ]: readonly [ number, number ], y = 0 ): Placed[] => [ [ 0, a, b ], [ QUARTER, b, a ], [ Math.PI, a, b ], [ - QUARTER, b, a ] ].map( ( [ turn, half, deep ] ): Placed => {

	const own = line.map( ( [ o, h ] ): Point => [ tidy( deep + o ), tidy( h ) ] ), far = Math.max( ...own.map( ( p ) => p[ 0 ] ) );
	return { form: { kind: 'joined', of: [ { form: { kind: 'run', straight: true, long: 2 * ( half + far ), line: [ [ 0, own[ 0 ][ 1 ] ], ...own, [ 0, own[ own.length - 1 ][ 1 ] ] ] } }, cutAt( half - deep, 1, 1 ), cutAt( deep - half, - 1, 1 ) ] }, at: [ 0, y, 0 ], turn: [ 0, turn, 0 ] };

} );

// ---- the scrolls
/** A scroll in x and y about 0, its line from the outer edge to the eye: `r`: how far out it begins, `turns`: how often it goes round, `hand`: which way it goes. */
const scroll = ( r: number, eye: number, hand: 1 | - 1, z: number, thick: number, turns = 2.4, n = Math.round( turns * 14 ) ): At[] => Array.from( { length: n + 1 }, ( _, k ): At => { const t = k / n, a = QUARTER - hand * t * turns * 2 * Math.PI, far = eye + ( r - eye ) * ( 1 - t ) ** 1.25; return [ far * Math.cos( a ), far * Math.sin( a ), z, thick * ( 1 - 0.45 * t ) ]; } );
/** Two scrolls before and behind with the rolls between them; the slab lies on them. */
const twoScrolls = ( foot: number, top: number ): Placed[] => {

	const r = 0.29, x = 0.47, y = top - r + 0.01, deep = 0.45, thin = 0.19;
	return [
		slab( [ 2 * x, top - foot, 2 * deep - 0.06 ], [ 0, ( top + foot ) / 2, 0 ] ),
		...( [ 1, - 1 ] as const ).flatMap( ( e ): Placed[] => [
			// ( the roll is thin in its middle, with a band round it )
			{ form: { kind: 'turned', line: [ [ - deep, 0 ], [ - deep, 0 ], [ - deep, r - 0.015 ], [ - deep, r - 0.015 ], [ - deep + 0.04, r - 0.01 ], [ - 0.2, thin + 0.03 ], [ - 0.06, thin ], [ 0.06, thin ], [ 0.2, thin + 0.03 ], [ deep - 0.04, r - 0.01 ], [ deep, r - 0.015 ], [ deep, r - 0.015 ], [ deep, 0 ], [ deep, 0 ] ] }, at: [ e * x, y, 0 ], turn: [ 0, QUARTER, 0 ] },
			...[ - 0.045, 0.045 ].map( ( z ): Placed => ( { form: { kind: 'turned', line: [ [ - 0.018, 0 ], [ - 0.018, thin + 0.012 ], [ 0, thin + 0.024 ], [ 0.018, thin + 0.012 ], [ 0.018, 0 ] ] }, at: [ e * x, y, z ], turn: [ 0, QUARTER, 0 ] } ) ),
			...[ 1, - 1 ].flatMap( ( q ): Placed[] => [ limb( scroll( r - 0.012, 0.04, e, 0, 0.024 ).map( ( [ u, v, , w ] ): At => [ e * x + u, y + v, q * ( deep + 0.004 ), w ] ), { soft: 0.004 } ), { form: { kind: 'ball', size: [ 0.085, 0.085, 0.07 ] }, at: [ e * x, y, q * ( deep + 0.008 ) ] } ] ),
		] ),
		// ( the edge of the band between two scrolls runs on into them )
		...[ 1, - 1 ].flatMap( ( q ) => [ limb( [ [ - x, top - 0.014, q * ( deep - 0.015 ), 0.022 ], [ 0, top - 0.018, q * ( deep - 0.015 ), 0.022 ], [ x, top - 0.014, q * ( deep - 0.015 ), 0.022 ] ] ), limb( [ [ - x + 0.12, foot + 0.006, q * ( deep - 0.02 ), 0.016 ], [ 0, foot - 0.02, q * ( deep - 0.015 ), 0.018 ], [ x - 0.12, foot + 0.006, q * ( deep - 0.02 ), 0.016 ] ] ) ] ),
	];

};
/** A scroll on each corner, seen from both its sides: it hangs from the slab's corner. */
/** A scroll on each corner of the slab. `grown`: its two stems rise from the stalks beside it, each so far to a side; else they lie under the slab. */
const fourScrolls = ( top: number, r: number, far: number, thick: number, grown?: Vec ): Placed[] => [ 0, 1, 2, 3 ].flatMap( ( k ): Placed[] => {

	const a = QUARTER * ( k + 0.5 ), turn: Vec = [ 0, - a, 0 ], one: Placed[] = [
		{ form: { kind: 'turned', line: [ [ - thick, 0 ], [ - thick, 0 ], [ - thick, r - 0.01 ], [ - thick, r - 0.01 ], [ 0, r - 0.03 ], [ thick, r - 0.01 ], [ thick, r - 0.01 ], [ thick, 0 ], [ thick, 0 ] ] }, at: [ far - r, top - r, 0 ], turn: [ 0, QUARTER, 0 ] },
		...grown ? [ 1, - 1 ].map( ( e ) => limb( [ [ grown[ 0 ], grown[ 1 ], e * grown[ 2 ], 0.036 ], [ grown[ 0 ] + 0.05, top - 0.19, e * 0.8 * grown[ 2 ], 0.034 ], [ far - 2.4 * r, top - 0.065, e * 0.4 * grown[ 2 ], 0.034 ], [ far - r, top - 0.024, e * 0.4 * thick, 0.03 ] ], { soft: 0.01 }, 1.2 ) ) : [ limb( [ [ 0.3, top - 0.05, 0, 0.045 ], [ 0.5 * far, top - 0.035, 0, 0.045 ], [ far - r, top - 0.03, 0, 0.035 ] ], { soft: 0.01 }, 1.4 ) ],
		...[ 1, - 1 ].flatMap( ( q ) => [ limb( scroll( r - 0.01, 0.16 * r, 1, 0, 0.085 * r ).map( ( [ u, v, , w ] ): At => [ far - r + u, top - r + v, q * ( thick + 0.002 ), w ] ), { soft: 0.003 } ), { form: { kind: 'ball' as const, size: [ 0.34 * r, 0.34 * r, 0.05 ] as Vec }, at: [ far - r, top - r, q * ( thick + 0.004 ) ] as Vec } ] ),
	];
	return [ { form: { kind: 'joined', of: one, soft: 0.004 }, turn } ];

} );
/** A square slab with its four sides hollowed and its corners cut off, `high` over `y`, its edge a hollow under a round. */
const hollowSlab = ( y: number, high: number, half: number ): Placed[] => {

	const ring = ( by: number ): Point[] => [ 0, 1, 2, 3 ].flatMap( ( k ) => { const a = QUARTER * k, c = Math.cos( a ), s = Math.sin( a ), far = half * by, cut = 0.1 * half, bow = 0.2 * half; return Array.from( { length: 9 }, ( _, i ): Point => { const t = i / 4 - 1, u = t * ( far - cut ), v = far - bow * ( 1 - t * t ); return [ u * c - v * s, u * s + v * c ]; } ).reverse(); } );
	return [ [ 0, 0.55, 0.93 ], [ 0.55, 0.45, 1 ] ].map( ( [ low, part, by ] ): Placed => ( { form: { kind: 'sawn', straight: true, thick: tidy( part * high + 0.004 ), line: ring( by ) }, at: [ 0, y + ( low + part / 2 ) * high, 0 ], turn: [ QUARTER, 0, 0 ] } ) );

};
/** A leaf of acanthus against a bell: a rib that rises, leans out and turns over at its top, and lobes to both sides that do the same. In x out, y up, z along the bell. */
const acanthus = ( r: number, y: number, high: number, wide: number, over: number ): Placed[] => {

	// ( so high up a leaf: how far out it stands there and how high )
	const way = ( t: number ): readonly [ number, number ] => t < 0.72 ? [ r + 0.03 + 0.05 * t + 0.09 * over * t ** 3, y + high * t * 1.22 ] : [ r + 0.03 + 0.05 * t + 0.09 * over * t ** 3 + over * 0.55 * Math.sin( ( t - 0.72 ) / 0.28 * 1.75 ), y + high * ( 0.878 + 0.122 * Math.sin( ( t - 0.72 ) / 0.28 * 2.7 ) ) ], broad = ( t: number ) => wide * ( 0.62 + 0.75 * t - 0.95 * t ** 3 );
	const rib = [ 0, 0.2, 0.4, 0.6, 0.74, 0.84, 0.93, 1 ], n = Math.max( 5, Math.round( high / 0.075 ) );
	return [
		// ( the body of the leaf, broad and thin; the rib on it )
		limb( rib.map( ( t ): At => { const [ x, h ] = way( t ); return [ x - 0.006, h, 0, 0.026 * ( 1 - 0.3 * t ) ]; } ), { soft: 0.01 }, 0.62 * wide / 0.026 ),
		limb( rib.map( ( t ): At => { const [ x, h ] = way( t ); return [ x + 0.024, h, 0, 0.021 * ( 1 - 0.4 * t ) ]; } ), { soft: 0.008 } ),
		...Array.from( { length: n }, ( _, k ) => 0.04 + 0.82 * k / ( n - 1 ) ).flatMap( ( t, k ) => [ 1, - 1 ].map( ( e ) => {

			const [ x, h ] = way( t ), [ u, v ] = way( Math.min( 1, t + 0.12 ) ), [ p, q ] = way( Math.min( 1, t + 0.2 ) ), w = broad( Math.min( 1, t + 0.15 ) ), thick = 0.038 * ( 1 - 0.3 * t );
			return limb( [ [ x, h, 0, thick ], [ u, v, e * 0.55 * w, 1.15 * thick ], [ p + 0.012 * ( k % 2 ), q + ( t > 0.6 ? - 0.03 : 0.02 ), e * w, 0.55 * thick ] ], { soft: 0.007 }, 1.25 );

		} ) ),
	];

};
/** Two rows of eight leaves about the bell, stalks between them, and what they carry. */
const leaves = ( high: number, slabHigh: number, large: boolean ): Placed[] => {

	const top = high - slabHigh, ring = ( n: number, first: number, one: Placed[] ): Placed[] => Array.from( { length: n }, ( _, k ) => ( { form: { kind: 'joined' as const, of: one, soft: 0.004 }, turn: [ 0, first + k * 2 * Math.PI / n, 0 ] as Vec } ) );
	const low = acanthus( 0.41, 0.05, 0.36, 0.165, 0.1 ), tall = acanthus( 0.415, 0.05, 0.66, 0.16, 0.12 ), 
		// ( a stalk between two tall leaves, and the small leaves it opens into, out of which the scrolls rise )
		stalk: Placed[] = [ limb( [ [ 0.45, 0.36, 0, 0.034 ], [ 0.462, 0.52, 0, 0.032 ], [ 0.472, 0.62, 0, 0.044 ] ], { soft: 0.01 } ), ...[ 1, - 1 ].flatMap( ( e ) => [ limb( [ [ 0.462, 0.6, e * 0.01, 0.034 ], [ 0.492, 0.7, e * 0.06, 0.046 ], [ 0.53, 0.775, e * 0.125, 0.034 ], [ 0.57, 0.765, e * 0.17, 0.014 ] ], { soft: 0.008 }, 1.3 ), limb( [ [ 0.48, 0.64, e * 0.012, 0.024 ], [ 0.52, 0.72, e * 0.035, 0.026 ], [ 0.56, 0.755, e * 0.05, 0.012 ] ], { soft: 0.008 }, 1.2 ) ] ) ];
	return [
		// ( a tall leaf under each corner and in the middle of each side )
		...ring( 8, 0, tall ), ...ring( 8, Math.PI / 8, low ), ...ring( 8, Math.PI / 8, stalk ),
		// ( the bell goes up to the slab; where the scrolls are large a round moulding lies between them )
		turnedUp( large ? [ [ 0.5, 0.84 ], [ 0.56, 0.86 ], [ 0.6, 0.91 ], [ 0.605, 0.95 ], [ 0.58, 0.985 ], [ 0.5, top + 0.01 ] ] : [ [ 0.52, 0.93 ], [ 0.52, top + 0.01 ] ] ),
		...large ? fourScrolls( top, 0.2, 0.98, 0.075 ) : fourScrolls( top, 0.13, 0.95, 0.05, [ 0.44, 0.63, 0.17 ] ),
		// ( the small scrolls that meet under the flower in the middle of each side )
		...large ? [] : [ 0, 1, 2, 3 ].map( ( k ): Placed => ( { form: { kind: 'joined', of: [ 1, - 1 ].flatMap( ( e ): Placed[] => [ limb( [ [ 0.445, 0.63, e * 0.17, 0.034 ], [ 0.5, 0.8, e * 0.155, 0.031 ], ...scroll( 0.075, 0.016, 1, 0, 0.028, 1.4 ).map( ( [ u, v, , w ] ): At => [ 0.555, top - 0.105 + v, e * ( 0.095 - u ), w ] ) ] ) ] ), soft: 0.004 }, turn: [ 0, k * QUARTER, 0 ] } ) ),
		...[ 0, 1, 2, 3 ].map( ( k ): Placed => ( { form: { kind: 'joined', soft: 0.01, of: [ ...Array.from( { length: 6 }, ( _, i ): Placed => { const a = i * Math.PI / 3; return { form: { kind: 'ball', size: [ 0.05, 0.085, 0.085 ] }, at: [ 0.585, high - slabHigh / 2 + 0.05 * Math.cos( a ), 0.05 * Math.sin( a ) ] }; } ), { form: { kind: 'ball', size: [ 0.07, 0.05, 0.05 ] }, at: [ 0.6, high - slabHigh / 2, 0 ] } ] }, turn: [ 0, k * QUARTER, 0 ] } ) ),
	];

};

const FORMS = new WeakMap<Order, Map<string, Placed[]>>();
const once = ( order: Order, key: string, build: () => Placed[] ): Placed[] => { let all = FORMS.get( order ); if ( ! all ) FORMS.set( order, all = new Map() ); let out = all.get( key ); if ( ! out ) all.set( key, out = build() ); return out; };
/** The capital of an order, standing on 0, upright. `square`: that of a flat post so broad and so deep. `corner`: a scroll on each corner, where the row of columns turns. */
export const capitalOf = ( order: Order, square?: readonly [ number, number ], corner = false ): Placed[] => once( order, `head ${ square ?? '' } ${ corner }`, () => {

	const { as, high, round, slab: [ thick, half ], corners } = order.capital, top = high - thick, up = highOf( round ), { flutes, top: narrow } = order.shaft;
	if ( square ) {

		// ( a flat post has the mouldings of the pad, however rich the round one's capital is: leaves lie flat on it )
		const base = 0.5 * narrow, line = mouldingLine( as === 'leaves' ? [ [ 'torus', 0.05, 0.05 ], [ 'fillet', 0.7, 0 ], [ 'cavetto', 0.24, 0.14 ], [ 'fillet', 0.02, 0.15 ] ] : round.map( ( [ kind, h, o ] ): Member => [ kind, h, o - base ] ) ), cap: Placed[] = squared( [ ...line, [ line[ line.length - 1 ][ 0 ], top ] ], square );
		const flat = as === 'leaves' ? [ - 1, 1 ].flatMap( ( q ) => [ [ - 0.72, 0.36, 0.05 ], [ 0, 0.36, 0.05 ], [ 0.72, 0.36, 0.05 ], [ - 0.36, 0.66, 0.05 ], [ 0.36, 0.66, 0.05 ] ].map( ( [ u, h, y ] ): Placed => ( { form: { kind: 'joined', of: acanthus( 0, y, h, 0.32 * square[ 0 ], 0.09 ), soft: 0.004 }, at: [ u * square[ 0 ], 0, q * square[ 1 ] ], turn: [ 0, - q * QUARTER, 0 ] } ) ) ) : [];
		return [ ...cap, ...flat, slab( [ 2 * square[ 0 ] + 2 * ( half - base ), thick, 2 * square[ 1 ] + 2 * ( half - base ) ], [ 0, high - thick / 2, 0 ] ) ];

	}
	if ( as === 'cushion' ) return [ turnedUp( mouldingLine( round.slice( 0, 1 ) ), 0, flutes ), turnedUp( mouldingLine( round.slice( 1 ), { from: round[ 0 ][ 2 ], foot: round[ 0 ][ 1 ] - 0.002 } ), 0, order.capital.stalks === true ? flutes : order.capital.stalks || undefined ), ...top - up > 0.004 ? [ turnedUp( [ [ round[ round.length - 1 ][ 2 ] - 0.02, up - 0.01 ], [ round[ round.length - 1 ][ 2 ] - 0.02, top + 0.01 ] ] ) ] : [], slab( [ 2 * half, thick, 2 * half ], [ 0, high - thick / 2, 0 ] ) ];
	const bell = turnedUp( mouldingLine( round ) );
	if ( as === 'leaves' ) return [ bell, ...leaves( high, thick, corners ?? false ), ...hollowSlab( top, thick, half ) ];
	if ( corners || corner ) return [ bell, turnedUp( [ [ 0.46, up - 0.01 ], [ 0.46, top + 0.01 ] ] ), ...fourScrolls( top, 0.25, 0.86, 0.09 ), ...hollowSlab( top, thick, 1.2 * half ) ];
	return [ bell, ...twoScrolls( up - 0.02, top ), slab( [ 2 * half, thick, 2 * half - 0.06 ], [ 0, high - thick / 2, 0 ] ) ];

} );
/** Its base, standing on 0. */
export const baseOf = ( order: Order, square?: readonly [ number, number ] ): Placed[] => once( order, `foot ${ square ?? '' }`, () => {

	const { plinth, round } = order.base!, high = plinth?.[ 0 ] ?? 0, half = plinth?.[ 1 ] ?? 0;
	if ( square ) return [ ...plinth ? [ slab( [ 2 * square[ 0 ] + 2 * half - 1, high, 2 * square[ 1 ] + 2 * half - 1 ], [ 0, high / 2, 0 ] ) ] : [], ...squared( mouldingLine( round.map( ( [ kind, h, o ] ): Member => [ kind, h, o - 0.5 ] ), { foot: high } ), square ) ];
	return [ ...plinth ? [ slab( [ 2 * half, high, 2 * half ], [ 0, high / 2, 0 ] ) ] : [], turnedUp( mouldingLine( round, { foot: high } ) ) ];

} );

/** Stands a column of an order: from the skeleton come its place, how thick and how high it is. */
export function ordered( s: Structure, { foot, head, radius, wide, way = X, of: name = 'column', corner }: Post, { of: order, stone, shaft = stone, plain, drums = order.shaft.drums, variants = 2, pictures }: OrderKit ): void {

	const size = 2 * radius, high = ( head[ 1 ] - foot[ 1 ] ) / size, low = order.base ? ( order.base.plinth?.[ 0 ] ?? 0 ) + highOf( order.base.round ) : 0, room = high - low - order.capital.high, square = wide && [ tidy( wide[ 0 ] / size ), tidy( wide[ 1 ] / size ) ] as const, { flutes } = order.shaft, soft = 0.004;
	const own = ( part: string, of: Placed[], look: Stone, y: number, count = variants ) => s.place( carved( s, `${ name } ${ part }`, { ...look, form: { kind: 'joined', of, soft } }, count ), from( foot, Y, y * size ), way, Y, { size, older: jog( s, 0.1 ) } );
	if ( order.base ) own( 'base', baseOf( order, square ), stone, 0 );
	// ( a drum's own numbers are rounded, so that columns alike have the same )
	const each = room / drums, turned = corner && order.capital.as === 'scrolls';
	for ( let k = 0; k < drums; k ++ ) {

		const t0 = k / drums, t1 = ( k + 1 ) / drums, long = tidy( each - 0.0025 ), at = from( foot, Y, ( low + k * each ) * size );
		if ( square ) { s.place( carved( s, `${ name } drum`, { ...shaft, form: { kind: 'box', size: [ 2 * square[ 0 ], long, 2 * square[ 1 ] ] } }, 3 ), from( at, Y, each * size / 2 ), way, Y, { size, older: jog( s, 0.1 ) } ); continue; }
		const line: Point[] = [ [ 0, 0 ], ...[ 0, 0.25, 0.5, 0.75, 1 ].map( ( t ): Point => [ tidy( long * t ), Math.round( 1e4 * swelling( order, t0 + ( t1 - t0 ) * t ) ) / 1e4 ] ), [ long, 0 ] ];
		const drawn = pictures?.of[ k % pictures.of.length ];
		// (a picture is worked out fine enough to be read from however far the column is made to be seen)
		s.place( carved( s, `${ name } drum`, { ...shaft, form: { kind: 'turned', straight: true, line, ribs: plain ? undefined : flutes }, ...drawn && { fine: Math.min( shaft.fine, 0.005 / ( s.bearing.coarse ?? 1 ) ), carved: [ roundDrum( drawn, long, pictures!.times, 1 + k % 5 ) ] } }, drawn ? 1 : 3 ), at, Y, [ way[ 2 ], 0, - way[ 0 ] ], { size, older: jog( s, 0.12 ) } );

	}
	own( turned ? 'corner head' : 'head', capitalOf( order, square, turned ), stone, high - order.capital.high );

}

/** Stands a square block with mouldings at its foot and its head. */
export function pedestalled( s: Structure, { foot, head, radius, wide = [ radius, radius ], way = X, of: name = 'pedestal' }: Post, { stone, base, cap, size = 1, variants = 2 }: PedestalKit ): void {

	const high = ( head[ 1 ] - foot[ 1 ] ) / size, half = [ tidy( wide[ 0 ] / size ), tidy( wide[ 1 ] / size ) ] as const, low = highOf( base ), top = highOf( cap ), room = tidy( high - low - top - 0.004 ), put = ( part: string, of: Placed[], y: number ) => s.place( carved( s, `${ name } ${ part }`, { ...stone, form: { kind: 'joined', of, soft: 0.003 } }, variants ), from( foot, Y, y * size ), way, Y, { size, older: jog( s, 0.1 ) } );
	if ( low ) put( 'base', squared( mouldingLine( base ), half ), 0 );
	put( 'die', [ slab( [ 2 * half[ 0 ], room, 2 * half[ 1 ] ], [ 0, room / 2, 0 ] ) ], low + 0.002 );
	if ( top ) put( 'cap', squared( mouldingLine( cap, { from: 0 } ), half ), high - top );

}

/** The section of a moulding, closed: how far out from the columns' axis and how far up. `both`: the same on its other side. */
function sectionOf( order: Order, part: OrderBand[ 'part' ], both: boolean ): Point[] {

	const { face } = order, raking = part === 'rake', members: readonly Member[] = part === 'architrave' ? order.architrave : part === 'frieze' ? [ [ 'fillet', order.frieze.high, 0 ] ] : part === 'sima' ? order.sima : raking ? cornerOf( order ) : order.cornice;
	const line = mouldingLine( members, { from: part === 'sima' ? members[ 0 ][ 2 ] : undefined, foot: raking ? - highOf( members ) : 0 } ).map( ( [ o, y ] ): Point => [ tidy( face + o ), tidy( y ) ] ), [ low, top ] = [ line[ 0 ][ 1 ], line[ line.length - 1 ][ 1 ] ];
	if ( both && ( part === 'architrave' || part === 'frieze' ) ) return [ ...line, ...line.map( ( [ z, y ] ): Point => [ - z, y ] ).reverse() ];
	// ( a cornice goes in under the roof; a gutter is no thicker than it must be )
	const back = part === 'sima' ? face + farOf( order.cornice ) - 0.2 : raking ? 0 : - face;
	return [ ...line, [ back, top ], [ back, low ] ];

}
/** What of a cornice climbs a gable: its corona and what is over it. */
function cornerOf( order: Order ): readonly Member[] { const far = farOf( order.cornice ), k = order.cornice.findIndex( ( m ) => m[ 0 ] === 'fillet' && m[ 2 ] > 0.7 * far ), [ , , last ] = order.cornice[ Math.max( 0, k - 1 ) ]; return [ [ 'reversa', 0.05, Math.min( last, 0.12 ) ], ...order.cornice.slice( k ) ]; }

const WHOLE = new WeakMap<object, Map<string, Point[]>>();
/** Lays a moulding of an order over a chain of stretches, a stone to each, mitred where they turn: round a ring, along a line, about a drum. */
export function entabled( s: Structure, name: string, kit: OrderBand | MouldBand, runs: readonly Stretch[], y: number, { size, inside = false, rakes = false, past = 0 }: { size: number; inside?: boolean; rakes?: boolean; past?: number } ): void {

	const { stone, long: most = 5, variants = 2 } = kit, order = kit.as === 'order' ? kit.of : null, part = kit.as === 'order' ? kit.part : null, owner = order ?? kit, half = kit.as === 'moulding' ? tidy( runs[ 0 ].thick / 2 / size ) : 0, key = `${ part } ${ inside } ${ half }`;
	let all = WHOLE.get( owner );
	if ( ! all ) WHOLE.set( owner, all = new Map() );
	const line = all.get( key ) ?? ( kit.as === 'order' ? sectionOf( kit.of, kit.part, inside ) : [ ...mouldingLine( kit.members ).map( ( [ o, y ] ): Point => [ tidy( half + o ), tidy( y ) ] ), [ tidy( half - kit.deep ), tidy( highOf( kit.members ) ) ] as Point, [ tidy( half - kit.deep ), 0 ] as Point ] ), face = order?.face ?? half;
	all.set( key, line );
	const n = runs.length, far = Math.max( ...line.map( ( p ) => Math.abs( p[ 0 ] ) ) ), meets = ( a: Stretch, b: Stretch ) => Math.hypot( a.to[ 0 ] - b.from[ 0 ], a.to[ 1 ] - b.from[ 1 ], a.to[ 2 ] - b.from[ 2 ] ) < 0.01, closed = n > 1 && meets( runs[ n - 1 ], runs[ 0 ] ), teeth = part === 'cornice' && order?.teeth || [];
	/** the tangent of half the turn from one stretch to the next, more than 0 where the outside is further round */
	const turn = ( a: Stretch | undefined, b: Stretch | undefined ) => { if ( ! a || ! b || a.about || b.about || ! meets( a, b ) ) return 0; const p = alongRun( a, 0 ).along, q = alongRun( b, 0 ).along, t = - Math.tan( Math.atan2( p[ 0 ] * q[ 2 ] - p[ 2 ] * q[ 0 ], p[ 0 ] * q[ 0 ] + p[ 2 ] * q[ 2 ] ) / 2 ); return Math.abs( t ) < 0.002 ? 0 : tidy( t ); };
	const joint = 0.003;
	runs.forEach( ( run, i ) => {

		const l = longOf( run ) / size, before = i || closed ? runs[ ( i + n - 1 ) % n ] : undefined, after = i < n - 1 || closed ? runs[ ( i + 1 ) % n ] : undefined;
		if ( rakes ) { climbing( s, `${ name } rake`, stone, line, run, y, size, ( part === 'sima' && order ? order.face + farOf( order.cornice ) : Math.max( ...line.map( ( p ) => p[ 0 ] ) ) ), variants ); return; }
		const ends = [ before && meets( before, run ) ? turn( before, run ) : 0, after && meets( run, after ) ? turn( run, after ) : 0 ], open = [ ! before || ! meets( before, run ) ? past : 0, ! after || ! meets( run, after ) ? past : 0 ], whole = l + open[ 0 ] + open[ 1 ], m = Math.max( 1, Math.ceil( whole / most - 0.05 ) ), each = whole / m;
		for ( let k = 0; k < m; k ++ ) {

			const [ a, b ] = [ k ? 0 : ends[ 0 ], k < m - 1 ? 0 : ends[ 1 ] ], own = tidy( each - joint ), mid = ( k + 0.5 ) * each - open[ 0 ], older = jog( s, 0.12 );
			if ( run.about ) {

				const { at: [ x, z ], turn: round } = run.about, R = Math.hypot( run.from[ 0 ] - x, run.from[ 2 ] - z ) / size, arc = Math.round( ( Math.abs( round ) / m - joint / R ) * 1e4 ) / 1e4, { at } = alongRun( run, mid * size ), out: Vec = [ ( at[ 0 ] - x ) / R / size, 0, ( at[ 2 ] - z ) / R / size ], sign = round < 0 ? 1 : - 1;
				const pieces: Placed[] = [ { form: { kind: 'turned', straight: true, line: line.map( ( [ o, h ] ): Point => [ h, tidy( R + sign * o ) ] ), arc } } ];
				for ( const t of teeth ) { const r = R + sign * ( face + ( t.from + t.to ) / 2 ), c = Math.max( 1, Math.round( arc * R / t.every ) ); for ( let j = 0; j < c; j ++ ) { const f = ( ( j + 0.5 ) / c - 0.5 ) * arc; pieces.push( slab( [ t.high, t.to - t.from, t.wide ], [ t.foot + t.high / 2, r * Math.cos( f ), r * Math.sin( f ) ], [ f, 0, 0 ] ) ); } }
				s.place( carved( s, `${ name } round`, { ...stone, form: { kind: 'joined', of: pieces } }, variants ), [ x, run.from[ 1 ] + y, z ], Y, out, { size, older } );
				continue;

			}
			const { at, along } = alongRun( run, mid * size ), reach = far * Math.max( Math.abs( a ), Math.abs( b ) ), pieces: Placed[] = [ { form: { kind: 'run', straight: true, line, long: tidy( own + 2 * reach ) } } ];
			for ( const t of teeth ) {

				// ( at a corner one stands on the slant of both sides; those that stand over the columns begin at an axis, or as far out as the corner's triglyph )
				const z = face + ( t.from + t.to ) / 2, end = ( e: number ) => t.over ? e > 0 ? face - t.wide / 2 : 0 : e * ( face + t.to ) - ( e > 0 ? t.wide / 2 : 0 ), lo = - own / 2 - end( a ), hi = own / 2 + end( b ), [ u, v ] = [ t.over || a > 0 ? 0 : 0.5, b > 0 ? 0 : t.over ? 1 : 0.5 ], c = Math.max( 1, Math.round( ( hi - lo ) / t.every - u - v ) + 1 ), each = ( hi - lo ) / Math.max( 1, c - 1 + u + v );
				for ( let j = 0; j < c; j ++ ) pieces.push( slab( [ t.wide, t.high, t.to - t.from ], [ tidy( lo + ( u + j ) * each ), t.foot + t.high / 2, z ] ) );

			}
			// ( it is longer by the reach of its mitre at both ends: a free end is cut square, or it would lie in the next stone )
			if ( a || b ) pieces.push( cutAt( - own / 2, - 1, a ), cutAt( own / 2, 1, b ) );
			s.place( carved( s, a || b ? `${ name } corner` : name, pieces.length > 1 ? { ...stone, form: { kind: 'joined', of: pieces } } : { ...stone, form: pieces[ 0 ].form }, a || b ? 1 : variants ), from( at, Y, y ), along, Y, { size, older } );

		}

	} );

}
/** A moulding up one side of a gable and down the other: its stones climb and their ends stand upright, so they meet over the middle and are cut off at the eaves as the roof is. */
function climbing( s: Structure, name: string, stone: Stone, line: Point[], run: Stretch, y: number, size: number, past: number, variants: number ): void {

	const { along } = alongRun( run, 0 ), all = longOf( run );
	for ( let i = 1; i < run.head.length; i ++ ) {

		const [ [ a0, h0 ], [ b0, h1 ] ] = [ run.head[ i - 1 ], run.head[ i ] ], slope = ( h1 - h0 ) / ( b0 - a0 ), a = i === 1 ? a0 - past * size : a0, b = i === run.head.length - 1 ? Math.min( b0, all ) + past * size : b0, n = Math.max( 1, Math.round( ( b - a ) / size / 1.9 ) ), each = ( b - a ) / n;
		for ( let k = 0; k < n; k ++ ) { const m = a + ( k + 0.5 ) * each; s.place( leaned( s, name, { ...stone, form: { kind: 'run', straight: true, line, long: tidy( each / size - 0.003 ) } }, tidy( slope ), variants ), from( from( run.from, along, m ), Y, y + h0 + ( m - a0 ) * slope ), along, Y, { size, older: jog( s, 0.12 ) } ); }

	}

}

/** A triglyph with the strip and the pegs under it, drawn for its order: its foot is the frieze's, its back the frieze's face. */
export function glyphOf( order: Order ): Placed[] {

	const { wide: w, out } = order.frieze.glyphs!, h = order.frieze.high, cap = 0.12 * h, groove = ( x: number, part: number ): Placed => ( { form: { kind: 'box', size: [ part * w, h - cap - 0.05, part * w ] }, at: [ x, ( h - cap - 0.05 ) / 2 - 0.001, out + 0.012 ], turn: [ 0, Math.PI / 4, 0 ], less: true, soft: 0.001 } );
	return [
		slab( [ w, h - 0.002, out + 0.05 ], [ 0, h / 2, ( out - 0.05 ) / 2 ] ), groove( - w / 6, 0.12 ), groove( w / 6, 0.12 ), groove( - w / 2, 0.12 ), groove( w / 2, 0.12 ), slab( [ w + 0.012, cap, out + 0.065 ], [ 0, h - cap / 2, ( out - 0.035 ) / 2 ] ),
		// ( under the architrave's upper edge )
		slab( [ w, 0.04, 0.085 ], [ 0, - highOf( order.architrave.slice( - 1 ) ) - 0.02, 0.0 ] ),
		...Array.from( { length: 6 }, ( _, k ): Placed => ( { form: { kind: 'turned', straight: true, line: [ [ 0, 0 ], [ 0, 0.024 ], [ 0.032, 0.018 ], [ 0.032, 0 ] ] }, at: [ ( k - 2.5 ) * w / 6, - highOf( order.architrave.slice( - 1 ) ) - 0.074, 0.018 ], turn: UPWARD } ) ),
	];

}
/** Puts pieces at their places, each as large as it is said. */
export function pieced( s: Structure, name: string, { of, variants = 3 }: PieceKit, places: ReadonlyArray<{ at: Vec; along: Vec }>, size = 1 ): void { for ( const { at, along } of places ) s.place( carved( s, name, of, variants ), at, along, Y, { size, older: jog( s, 0.12 ) } ); }
/** What a list says for one order all through: its columns, its mouldings, its triglyphs, by the names a skeleton gives them. */
export function inOrder( order: Order, stone: Stone, more: Partial<Omit<OrderKit, 'as' | 'of' | 'stone'>> & { called?: string } = {} ): { posts: Record<string, OrderKit>; bands: Record<string, OrderBand>; corbels: Record<string, PieceKit> } {

	const { called = order.name, ...column } = more;
	return {
		posts: { [ called ]: { as: 'order', of: order, stone, ...column } }, bands: Object.fromEntries( ( [ 'architrave', 'frieze', 'cornice', 'sima', 'rake' ] as const ).map( ( part ) => [ `${ order.name } ${ part }`, { as: 'order' as const, of: order, part, stone } ] ) ),
		corbels: order.frieze.glyphs ? { [ `${ order.name } glyph` ]: { as: 'piece', of: { ...stone, form: { kind: 'joined', of: glyphOf( order ), soft: 0.002 } } } } : {},
	};

}
