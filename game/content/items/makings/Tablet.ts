// What is flat and longer than broad, and is read or shown: a slip of jade with a method in it, the token of a house, a
// rule, a plaque for a belt, a brick of gold, the small plate that cracks when its owner dies.
//
// A slab, cut at both ends to one of a few outlines. Its face is divided like the leaf of a door ( Patterns.ts, `spread` )
// into a border and fields one over the other; the whole field may be let in, or be a plate of another stuff.
import { type HeldItem as Item, type Placed, type Point, type DrawnStroke as Stroke, arc, laid } from '../../../../packages/render/making.ts';
import { box, sharp } from '../../buildings/Making.ts';
import { spread } from '../../buildings/Patterns.ts';
import { type By, type Hung, type Ornament, type Pieces, type Stuff, TAU, filling, inked, motifOf, put, trailing } from './Kit.ts';

/** How an end is cut: half of its outline from the corner to the middle, for half a width of 1. */
const ENDS = {
	straight: [ ...sharp( [ 1, 0 ] ), [ 0, 0 ] ],
	round: [ [ 1, 0 ], [ 0.92, 0.4 ], [ 0.7, 0.71 ], [ 0.38, 0.92 ], [ 0, 1 ] ],
	point: [ ...sharp( [ 1, 0 ], [ 0, 0.62 ] ) ],
	notched: [ ...sharp( [ 1, 0 ] ), [ 0.84, 0.05 ], [ 0.76, 0.14 ], ...sharp( [ 0.72, 0.28 ] ), [ 0, 0.28 ] ],
	cloud: [ ...sharp( [ 1, 0 ], [ 1.09, 0 ] ), [ 1.11, 0.31 ], ...sharp( [ 0.97, 0.56 ] ), [ 0.98, 0.83 ], [ 0.75, 1.02 ], ...sharp( [ 0.54, 0.98 ] ), [ 0.37, 1.24 ], [ 0, 1.36 ] ],
	roof: [ ...sharp( [ 1, 0 ], [ 1, 0.12 ] ), [ 1.12, 0.17 ], ...sharp( [ 1.27, 0.36 ] ), [ 1.02, 0.4 ], [ 0.7, 0.52 ], ...sharp( [ 0.4, 0.72 ], [ 0.4, 0.84 ] ), [ 0.2, 0.9 ], [ 0, 0.92 ] ],
	lotus: [ ...sharp( [ 1, 0 ] ), [ 1.06, 0.22 ], [ 0.92, 0.5 ], ...sharp( [ 0.7, 0.54 ] ), [ 0.62, 0.8 ], [ 0.42, 0.98 ], ...sharp( [ 0.27, 0.92 ] ), [ 0.14, 1.14 ], ...sharp( [ 0, 1.26 ] ) ],
} as const satisfies Record<string, readonly Point[]>;
export type End = keyof typeof ENDS;
const deepOf = ( end: End ) => ENDS[ end ][ ENDS[ end ].length - 1 ][ 1 ];

/** Its face: a border so broad, and fields from the head down. */
export interface Face { border?: { wide: number; of: readonly Ornament[] }; fields: ReadonlyArray<{ share: number; of: readonly Ornament[] }>; /** how far the whole of it is let in */ sunk?: number; by?: By }
export interface Tablet {
	stuff: Stuff;
	/** over its straight part and both its ends, metres */
	size: readonly [ wide: number, high: number, thick: number ];
	head?: End;
	foot?: End;
	/** what is on its head and its foot */
	crest?: readonly Ornament[];
	base?: readonly Ornament[];
	front: Face;
	back?: Face;
	/** the field is a plate of its own, that stands so far out of the rest */
	plate?: { stuff: Stuff; out: number };
	/** how far its long edges are rounded, a share of its thickness */
	soft?: number;
	hung?: Hung;
	/** stones let into its face: across and up from its middle, shares of its width and height */
	stones?: ReadonlyArray<{ at: Point; r: number; of: Stuff }>;
}

/** The drawing of a face for a field so wide and so high. */
export function faceOf( stuff: Stuff, { border, fields, sunk, by }: Face, [ w, h ]: Point ): Stroke[] {

	const own = spread( { border: border && { wide: border.wide, of: border.of.map( ( n ) => motifOf( stuff, n ) ) }, fields: fields.map( ( f ) => ( { share: f.share, of: f.of.map( ( n ) => motifOf( stuff, n ) ) } ) ), fillet: [ 1.3 * stuff.line, stuff.up ] }, [ w, h ] );
	// ( what stands in a field that is let in stands on its floor )
	return sunk && by !== 'drawn' ? [ { line: [ [ - w / 2, - h / 2 ], [ w / 2, - h / 2 ], [ w / 2, h / 2 ], [ - w / 2, h / 2 ] ], straight: true, filled: true, high: sunk, over: 0.6 * sunk, cut: true, swell: 'flat' }, ...own.map( ( s ) => ( { ...s, on: s.cut ? undefined : true } ) ) ] : own;

}

export function tabletOf( { stuff, size: [ wide, high, thick ], head = 'straight', foot = 'straight', crest = [], base = [], front, back, plate, soft = 0.12, hung, stones = [] }: Tablet ): Item {

	const w = wide / 2, h = high / 2, H = deepOf( head ) * w, F = deepOf( foot ) * w, half = ( end: End, at: number, s: 1 | - 1 ): Point[] => ENDS[ end ].map( ( [ x, y ] ): Point => [ w * x, s * ( at + w * y ) ] );
	const right: Point[] = [ ...half( foot, h - F, - 1 ).reverse(), ...half( head, h - H, 1 ) ], line = [ ...right, ...right.slice( head === 'straight' || head === 'notched' ? 0 : 1, right.length - 1 ).map( ( [ x, y ] ): Point => [ - x, y ] ).reverse() ];
	const room: Point = [ wide - 5 * stuff.line, high - H - F - ( H ? 2.5 : 5 ) * stuff.line - ( F ? 2.5 : 5 ) * stuff.line ], mid = ( F - H ) / 2, hole = hung && Math.max( 0.0014, 0.07 * w ), through = h - Math.max( 0.0034, 0.3 * H );
	const crested = ( of: readonly Ornament[], deep: number, end: 1 | - 1 ): Stroke[] => deep && of.length ? laid( filling( stuff, of, [ 1.62 * w, 0.8 * deep ] ), { at: [ 0, end * ( h - 0.56 * deep ) ] } ) : [];
	const face = ( f: Face ) => [ ...laid( faceOf( plate && f === front ? plate.stuff : stuff, f, room ), { at: [ 0, mid ] } ) ], ends = [ ...crested( crest, H, 1 ), ...crested( base, F, - 1 ) ];
	// ( what is drawn with a brush is a piece of its own, and only the ends are cut )
	const by = front.by ?? 'carved', cut = ( f: Face | undefined, on: 'front' | 'back' ) => put( f && f.by !== 'drawn' && ! ( plate && f === front ) ? [ ...face( f ), ...ends ] : ends, f?.by === 'wire' ? 'wire' : 'carved', on );
	const pieces: Pieces = {
		slab: { by: 'forming', of: { ...stuff.look, edge: soft * thick, form: { kind: 'joined', of: [
			{ form: { kind: 'sawn', line, thick, holes: hole ? [ arc( 0, through, hole, 0, TAU, 14 ).slice( 0, - 1 ) ] : undefined } },
			...plate ? [ box( [ room[ 0 ] - 0.24 * w, room[ 1 ] - 0.24 * w, 0.5 * thick ], [ 0, mid, thick / 2 ], true ) ] : [],
			...stones.map( ( { at: [ x, y ], r } ): Placed => ( { form: { kind: 'turned', line: [ [ - 0.3 * r, 0 ], [ - 0.3 * r, 1.4 * r ], [ 0.2 * r, 1.26 * r ], [ 0.26 * r, 1.1 * r ], [ - 0.1 * r, 0.96 * r ], [ - 0.1 * r, 0 ] ] }, at: [ x * wide, y * high, thick / 2 ], turn: [ 0, - Math.PI / 2, 0 ] } ) ),
		] }, carved: [ ...cut( front, 'front' ), ...cut( back, 'back' ) ] } },
		...plate && { plate: { by: 'forming', at: [ 0, mid, thick / 2 + plate.out - 0.2 * thick ], of: { ...plate.stuff.look, edge: 0.0006, form: { kind: 'box', size: [ room[ 0 ] - 0.25 * w, room[ 1 ] - 0.25 * w, 0.4 * thick ] }, carved: put( faceOf( plate.stuff, front, [ room[ 0 ] - 0.34 * w, room[ 1 ] - 0.34 * w ] ), by === 'drawn' ? 'wire' : by, 'front' ) } } },
		...by === 'drawn' && ! plate && { drawn: { by: 'tracing', of: stuff.ink, onto: [ 'slab' ], at: [ 0, 0, thick ], strokes: inked( stuff, face( front ) ) } },
		...back?.by === 'drawn' && { drawnBehind: { by: 'tracing', of: stuff.ink, onto: [ 'slab' ], at: [ 0, 0, - thick ], turn: [ 0, Math.PI, 0 ], strokes: inked( stuff, face( back ) ) } },
		...Object.fromEntries( stones.map( ( { at: [ x, y ], r, of }, k ) => [ `stone${ k }`, { by: 'forming', at: [ x * wide, y * high, thick / 2 - 0.1 * r ], of: { ...of.look, form: { kind: 'ball', size: [ 2 * r, 2 * r, 1.5 * r ] } } } as const ] ) ),
		...hung && trailing( 'tassel', hung, [ 0, through, thick / 2 ], Math.PI / 2 - 0.5, - thick / 2 ),
	};
	return { pieces, down: [ 0, 0, - 1 ], grips: { fingers: { from: [ 0, - 0.3 * high, 0 ], to: [ 0, 0.1 * high, 0 ], palm: [ 0, 0, - 1 ], worn: 0.15 } } };

}
