// What is put round an opening so that it reads as a small front of its own: a frame, a sill, a hood on brackets
// or on columns, a gable over it, straight or round or broken open.
//
// It is a set of numbers, and all of them are shares of one length, the breadth of the opening: whoever says how
// wide a window is has said how broad its frame is and how far its hood stands out. So one table serves the
// great windows of a palace and the dormers on its roof, and two hoods by turns are two names by turns.
//
// Its mouldings are rows of members as an order's are ( Orders.ts ). For what lies over or under the opening they
// go from below upward; for the frame they are read from the opening's edge outward, each how broad it is and how
// far it stands out of the wall where it ends.
//
// Nothing here is a material and nothing is a form in space: that is game/content/buildings/Windows.ts.
import type { Point } from '../../making/Drawing.ts';
import type { Vec } from '../../vegetation/grown/Axis.ts';
import { type ArchShape, outlineOf } from './Arches.ts';
import { type Member, ORDERS, farOf, highOf } from './Orders.ts';

/** What closes it above. `level`: a cornice; `gable`: two slopes on one, `bow`: an arc on one; `rise`: how high that is, a share of its breadth; `open`: how much of it is left out in its middle, a share, and `lifted`: the ends beside the gap curl up. */
export interface Hood { as: 'level' | 'gable' | 'bow'; members: readonly Member[]; rise?: number; open?: number }
export interface Dressing {
	/** how high the opening is, where nothing else is said */
	high: number;
	frame?: readonly Member[];
	/** its upper corners go so far further out, and so far down */
	ears?: readonly [ out: number, down: number ];
	/** blocks that lie across the frame at its sides, so many to a side: how broad, how far they stand out, how much of the height they take */
	blocks?: { n: number; wide: number; out: number; share: number };
	/** what lies at its foot, how far it goes past the frame, and the feet it stands on */
	sill?: { members: readonly Member[]; past: number; feet?: readonly [ wide: number, high: number, out: number ] };
	/** a flat strip between the frame and the hood */
	frieze?: number;
	hood?: Hood;
	/** what carries the hood: scrolls beside the frieze, or columns to both sides: their order, how thick, how far their axes are from the opening's edge, half as deep as broad if `flat` */
	scrolls?: readonly [ wide: number, high: number, out: number ];
	columns?: { order: keyof typeof ORDERS; d: number; off: number; flat?: boolean };
	/** the stone in the middle of its head: how broad below, how high, how far it stands out */
	key?: readonly [ wide: number, high: number, out: number ];
	/** a field under the sill down to so far */
	apron?: number;
}

const CORNICE = [ [ 'reversa', 0.03, 0.035 ], [ 'fillet', 0.03, 0.045 ], [ 'ovolo', 0.03, 0.08 ], [ 'fillet', 0.045, 0.15 ], [ 'cyma', 0.045, 0.195 ], [ 'fillet', 0.012, 0.2 ] ] as const satisfies readonly Member[];
const FRAME = [ [ 'fillet', 0.06, 0.03 ], [ 'fillet', 0.055, 0.045 ], [ 'reversa', 0.04, 0.075 ], [ 'fillet', 0.015, 0.08 ] ] as const satisfies readonly Member[];
const SILL = [ [ 'reversa', 0.03, 0.05 ], [ 'fillet', 0.065, 0.11 ], [ 'cavetto', 0.02, 0.09 ] ] as const satisfies readonly Member[];
const FEET = [ 0.13, 0.16, 0.09 ] as const, SCROLLS = [ 0.12, 0.42, 0.13 ] as const;
/** The dressings by their numbers: the plain ones first. */
export const DRESSINGS = {
	/** a flat strip and nothing else */
	band: { high: 1.9, frame: [ [ 'fillet', 0.15, 0.035 ] ], sill: { members: SILL, past: 0.04 } },
	/** a frame with its mouldings */
	framed: { high: 1.9, frame: FRAME, sill: { members: SILL, past: 0.05 } },
	/** the same with a stone in the middle of its head */
	keyed: { high: 1.8, frame: FRAME, sill: { members: SILL, past: 0.05 }, key: [ 0.16, 0.3, 0.13 ] },
	eared: { high: 1.8, frame: FRAME, ears: [ 0.07, 0.28 ], sill: { members: SILL, past: 0.05, feet: FEET } },
	/** a cornice over a strip */
	level: { high: 1.95, frame: FRAME, frieze: 0.13, hood: { as: 'level', members: CORNICE }, sill: { members: SILL, past: 0.05 } },
	/** the same on scrolls */
	scrolled: { high: 2, frame: FRAME, frieze: 0.17, hood: { as: 'level', members: CORNICE }, scrolls: SCROLLS, sill: { members: SILL, past: 0.05, feet: FEET } },
	gabled: { high: 2, frame: FRAME, frieze: 0.15, hood: { as: 'gable', members: CORNICE, rise: 0.21 }, scrolls: SCROLLS, sill: { members: SILL, past: 0.05, feet: FEET } },
	bowed: { high: 2, frame: FRAME, frieze: 0.15, hood: { as: 'bow', members: CORNICE, rise: 0.2 }, scrolls: SCROLLS, sill: { members: SILL, past: 0.05, feet: FEET } },
	/** a small temple's front: columns to both sides */
	templed: { high: 2, frame: FRAME, frieze: 0.2, hood: { as: 'gable', members: CORNICE, rise: 0.21 }, columns: { order: 'ionic', d: 0.2, off: 0.3 }, sill: { members: SILL, past: 0.3 }, apron: 0.42 },
	templedbow: { high: 2, frame: FRAME, frieze: 0.2, hood: { as: 'bow', members: CORNICE, rise: 0.2 }, columns: { order: 'ionic', d: 0.2, off: 0.3 }, sill: { members: SILL, past: 0.3 }, apron: 0.42 },
	/** broken open for what stands in its middle */
	broken: { high: 1.9, frame: FRAME, ears: [ 0.07, 0.3 ], frieze: 0.1, hood: { as: 'bow', members: CORNICE, rise: 0.24, open: 0.36 }, key: [ 0.2, 0.34, 0.16 ], sill: { members: SILL, past: 0.05, feet: FEET } },
	/** great blocks across a plain frame */
	blocked: { high: 1.9, frame: [ [ 'fillet', 0.2, 0.04 ] ], blocks: { n: 3, wide: 0.3, out: 0.09, share: 0.55 }, key: [ 0.24, 0.32, 0.14 ], sill: { members: SILL, past: 0.05 } },
	/** a dormer's: its frame is all of its front */
	dormer: { high: 1.35, frame: [ [ 'fillet', 0.2, 0.06 ] ], frieze: 0.05, hood: { as: 'bow', members: CORNICE, rise: 0.2 }, sill: { members: SILL, past: 0.02 } },
	dormergable: { high: 1.35, frame: [ [ 'fillet', 0.2, 0.06 ] ], frieze: 0.05, hood: { as: 'gable', members: CORNICE, rise: 0.24 }, sill: { members: SILL, past: 0.02 } },
} as const satisfies Readonly<Record<string, Dressing>>;

/** What a dressing is for one opening, in metres from the middle of the opening's foot: along the wall, up, out of its face. */
export interface Dressed {
	/** mouldings drawn along a line. `round`: about the opening, whose edge the line follows from its right foot over its head; the others lie level or climb. `ends`: how much further a piece's end goes for each metre up, so that it is cut upright */
	runs: Array<{ of: 'frame' | 'sill' | 'hood' | 'rake'; members: readonly Member[]; size: number; line: Vec[]; ends?: readonly [ number, number ] }>;
	/** flat pieces: an outline in the wall's plane, from how far out to how far */
	plates: Array<{ of: 'frieze' | 'field' | 'ear' | 'block' | 'apron'; line: Point[]; from: number; to: number }>;
	/** what is carved: the middle of its upper edge on the wall's face ( a key: of its lower ), and how broad, how high and how far out it is */
	pieces: Array<{ of: 'scroll' | 'foot' | 'key'; at: Vec; size: Vec }>;
	columns: Array<{ order: keyof typeof ORDERS; d: number; flat: boolean; foot: Vec; head: Vec }>;
	/** from where to where it goes: half its breadth, its foot, its head */
	half: number;
	foot: number;
	top: number;
}
const oblong = ( x0: number, x1: number, y0: number, y1: number ): Point[] => [ [ x0, y0 ], [ x1, y0 ], [ x1, y1 ], [ x0, y1 ] ];
/** `high`: up to where its arch springs, if it has one. `door`: nothing lies at its foot. */
export function dressed( { frame = [], ears, blocks, sill, frieze = 0, hood, scrolls, columns, key, apron }: Dressing, { wide, high, arch, rise = arch ? wide / 2 : 0, door = false }: { wide: number; high: number; arch?: ArchShape; rise?: number; door?: boolean } ): Dressed {

	const out: Dressed = { runs: [], plates: [], pieces: [], columns: [], half: 0, foot: 0, top: 0 }, size = wide, h = wide / 2, broad = highOf( frame ) * size, deep = frame.length ? farOf( frame ) * size : 0, crown = high + ( arch ? rise : 0 );
	const over = arch && rise ? outlineOf( { as: arch, wide, rise }, 0, wide / 9 ).map( ( [ x, y ] ): Point => [ x, high + y ] ) : [ [ h, high ] as Point ], head = [ ...over, ...[ ...over ].reverse().filter( ( [ x ] ) => x > 1e-4 ).map( ( [ x, y ] ): Point => [ - x, y ] ) ];
	if ( frame.length ) out.runs.push( { of: 'frame', members: frame, size, line: [ [ h, 0, 0 ], ...head.map( ( [ x, y ] ): Vec => [ x, y, 0 ] ), [ - h, 0, 0 ] ] } );
	if ( ears ) for ( const e of [ - 1, 1 ] ) { const a = h + broad - 0.002, b = h + broad + ears[ 0 ] * size, x = [ a, b ].map( ( v ) => e * v ).sort( ( p, q ) => p - q ); out.plates.push( { of: 'ear', line: oblong( x[ 0 ], x[ 1 ], crown + broad - ears[ 1 ] * size, crown + broad ), from: 0, to: deep } ); }
	if ( blocks ) for ( const e of [ - 1, 1 ] ) for ( let k = 0; k < blocks.n; k ++ ) { const each = high / blocks.n, y = ( k + 0.5 ) * each, x = [ e * h, e * ( h + blocks.wide * size ) ].sort( ( p, q ) => p - q ); out.plates.push( { of: 'block', line: oblong( x[ 0 ], x[ 1 ], y - blocks.share * each / 2, y + blocks.share * each / 2 ), from: 0, to: blocks.out * size } ); }
	// ---- columns stand on what lies at its foot, and what they carry goes from one to the other
	const side = h + ( columns ? ( columns.off + columns.d * 0.62 ) * size : broad + ( scrolls ? 0.2 * scrolls[ 0 ] * size : 0 ) ), z0 = columns ? 0.66 * columns.d * size : scrolls ? 0.55 * scrolls[ 2 ] * size : 0.7 * deep, up = crown + broad + 0.001, low = up + frieze * size;
	if ( columns ) for ( const e of [ - 1, 1 ] ) { const x = e * ( h + columns.off * size ), z = ( columns.flat ? 0.02 : 0.12 ) * columns.d * size; out.columns.push( { order: columns.order, d: columns.d * size, flat: columns.flat ?? false, foot: [ x, 0, z ], head: [ x, up, z ] } ); }
	if ( sill && ! door ) {

		const under = highOf( sill.members ) * size, far = h + broad + sill.past * size;
		out.runs.push( { of: 'sill', members: sill.members, size, line: [ [ - far, - under, - 0.02 ], [ - far, - under, columns ? 0.5 * z0 : 0 ], [ far, - under, columns ? 0.5 * z0 : 0 ], [ far, - under, - 0.02 ] ] } );
		if ( sill.feet ) for ( const e of [ - 1, 1 ] ) out.pieces.push( { of: 'foot', at: [ e * ( far - 0.6 * sill.feet[ 0 ] * size ), - under, 0 ], size: [ sill.feet[ 0 ] * size, sill.feet[ 1 ] * size, sill.feet[ 2 ] * size ] } );
		out.foot = - under - ( sill.feet?.[ 1 ] ?? 0 ) * size;
		if ( apron ) { out.plates.push( { of: 'apron', line: oblong( - side, side, - apron * size, - under ), from: 0, to: 0.5 * z0 } ); out.foot = - apron * size; }

	}
	if ( key ) out.pieces.push( { of: 'key', at: [ 0, crown - 0.01, 0 ], size: [ key[ 0 ] * size, key[ 1 ] * size, key[ 2 ] * size ] } );
	out.half = side;
	out.top = up;
	if ( frieze ) out.plates.push( { of: 'frieze', line: oblong( - side, side, up, low ), from: 0, to: z0 } );
	if ( scrolls ) for ( const e of [ - 1, 1 ] ) out.pieces.push( { of: 'scroll', at: [ e * ( side + 0.1 * scrolls[ 0 ] * size ), low, 0 ], size: [ scrolls[ 0 ] * size, scrolls[ 1 ] * size, scrolls[ 2 ] * size ] } );
	if ( ! hood ) return out;
	const { members, as, rise: climbs = 0.2, open = 0 } = hood, thick = highOf( members ) * size, far = farOf( members ) * size, b = side + ( scrolls ? 0.6 * scrolls[ 0 ] * size : 0 ), y1 = low + thick;
	out.runs.push( { of: 'hood', members, size, line: [ [ - b, low, - 0.02 ], [ - b, low, z0 ], [ b, low, z0 ], [ b, low, - 0.02 ] ] } );
	out.half = b + far;
	out.top = y1;
	if ( as === 'level' ) return out;
	// ---- the gable or the bow on it: its own mouldings begin over the corners of the level one
	const end = b + far, top = 2 * end * climbs, R = ( end * end + top * top ) / 2 / top, n = 7, y = ( x: number ) => as === 'gable' ? top * ( 1 - x / end ) : Math.sqrt( Math.max( 0, R * R - x * x ) ) - R + top, steep = ( x: number ) => as === 'gable' ? top / end : x / Math.sqrt( R * R - x * x ), gap = open * end;
	const half = as === 'gable' ? [ end, gap ] : Array.from( { length: n + 1 }, ( _, k ) => end + ( gap - end ) * k / n ), left = half.map( ( x ): Vec => [ - x, y1 + y( x ), z0 ] ), right = [ ...half ].reverse().map( ( x ): Vec => [ x, y1 + y( x ), z0 ] );
	// ( `ends`: on the left slope a piece goes further along by its slope for each metre up )
	if ( open ) out.runs.push( { of: 'rake', members, size, line: left, ends: [ steep( end ), steep( gap ) ] }, { of: 'rake', members, size, line: right, ends: [ - steep( gap ), - steep( end ) ] } );
	else out.runs.push( { of: 'rake', members, size, line: [ ...left, ...right.slice( 1 ) ], ends: [ steep( end ), - steep( end ) ] } );
	const field = half.filter( ( x ) => x < end - 1e-6 );
	out.plates.push( { of: 'field', line: [ [ - end + 0.3 * far, y1 - 0.004 ], [ end - 0.3 * far, y1 - 0.004 ], ...[ ...field ].reverse().sort( ( p, q ) => q - p ).map( ( x ): Point => [ x, y1 + y( x ) + 0.002 ] ), ...field.filter( ( x ) => x > 1e-4 ).sort( ( p, q ) => p - q ).map( ( x ): Point => [ - x, y1 + y( x ) + 0.002 ] ) ], from: 0, to: 0.75 * z0 } );
	out.top = y1 + top + thick;
	return out;

}
