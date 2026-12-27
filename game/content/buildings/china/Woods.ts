// The carpenter's parts: round columns, brackets that carry an eave, rafters and what lies on them, joints
// that hold without a nail, lattices, rails, carving, and the woods they are chosen from.
//
// A bracket is measured in parts, a fifteenth of the height of one of its arms, as the Song rules
// have it; a lattice's sticks are 19 by 26 mm and stand three breadths apart, as the Qing rules have it.
import type { Form, PartMaterial, Placed, Point, DrawnStroke as Stroke, Structure, Timber, BuildingVec as Vec } from '../../../../packages/render/building.ts';
import { cloud, disc, laid, lobedPetal, peony, peonyLeaf, ringed, scroll } from '../../../../packages/render/building.ts';
import { COMMON } from '../Common.ts';
import { type Line, type Plane, type Sample, X, Y, Z, block, boarded, framed, jog, spot, standing, timber } from '../Laying.ts';
import { ADZED, GREAT_STEM, JOINER, PLANED, SAWN, type Wood, box, kept, sharp, wood } from '../Making.ts';
import { peonyBranch } from './Patterns.ts';

const { plank } = COMMON;
const pine = COMMON.materials.timber as Wood, pineEnd = COMMON.materials.timberEnd as Wood;

const SPECIES = {
	pine: [ pine, pineEnd ] as [ Wood, Wood ],
	// a red heart in white sapwood, light and straight: columns and boards
	fir: wood( [ 0.66, 0.5, 0.34 ], [ 0.42, 0.21, 0.115 ], [ 0.6, 0.38, 0.25 ], [ 0.13, 0.05, 0.026 ], { late: 0.3, streaks: 0.35 } ),
	cypress: wood( [ 0.68, 0.53, 0.33 ], [ 0.56, 0.37, 0.18 ], [ 0.72, 0.54, 0.34 ], [ 0.2, 0.09, 0.04 ], { late: 0.22, proud: 0.7, streaks: 0.25, gloss: 0.52, shine: 0.38 } ),
	// gold that shifts to green: the columns of palaces
	nanmu: wood( [ 0.46, 0.335, 0.17 ], [ 0.3, 0.205, 0.092 ], [ 0.42, 0.31, 0.16 ], [ 0.11, 0.06, 0.03 ], { late: 0.28, proud: 0.6, streaks: 0.5, fibres: 140, gloss: 0.45, shine: 0.42 } ),
	elm: wood( [ 0.54, 0.38, 0.22 ], [ 0.3, 0.165, 0.08 ], [ 0.44, 0.27, 0.15 ], [ 0.11, 0.052, 0.028 ], { late: 0.52, proud: 1.4, streaks: 0.6, fibres: 70 } ),
	// so heavy that it sinks: polished with rushes and wax
	rosewood: wood( [ 0.34, 0.16, 0.07 ], [ 0.115, 0.032, 0.017 ], [ 0.17, 0.055, 0.028 ], [ 0.03, 0.01, 0.007 ], { late: 0.4, proud: 0.4, streaks: 0.9, fibres: 180, gloss: 0.3, shine: 0.5 } ),
} as const;
/** Wood with a colour brushed on thin, long ago, so that it has gone dull: an earth red; the red, green and blue of a palace, and the gold leaf of what hangs over a throne. */
const STAINED = {
	red: wood( [ 0.34, 0.05, 0.028 ], [ 0.26, 0.034, 0.02 ], [ 0.3, 0.043, 0.025 ], [ 0.09, 0.02, 0.013 ], { late: 0.1, streaks: 0.3 } ),
	green: wood( [ 0.05, 0.17, 0.11 ], [ 0.034, 0.125, 0.08 ], [ 0.045, 0.15, 0.098 ], [ 0.02, 0.045, 0.03 ], { late: 0.1, streaks: 0.4 } ),
	blue: wood( [ 0.045, 0.105, 0.24 ], [ 0.032, 0.075, 0.18 ], [ 0.04, 0.09, 0.21 ], [ 0.017, 0.03, 0.06 ], { late: 0.1, streaks: 0.4 } ),
	gilt: wood( [ 0.6, 0.315, 0.085 ], [ 0.48, 0.235, 0.058 ], [ 0.55, 0.28, 0.072 ], [ 0.16, 0.075, 0.03 ], { late: 0.05, streaks: 0.25, gloss: 0.36, shine: 0.55 } ),
	washed: wood( [ 0.27, 0.128, 0.072 ], [ 0.17, 0.07, 0.04 ], [ 0.24, 0.112, 0.064 ], [ 0.055, 0.022, 0.013 ], { late: 0.16, streaks: 0.5 } ),
} as const;
const MATERIALS: Record<string, PartMaterial> = { ...Object.fromEntries( Object.entries( { ...SPECIES, ...STAINED } ).flatMap( ( [ name, [ side, end ] ] ) => [ [ name, kept( side ) ], [ `${ name }End`, end ] ] ) ), stone: COMMON.materials.stone, clay: COMMON.materials.clay };

export const of = ( name: keyof typeof SPECIES | keyof typeof STAINED ) => ( { wood: name, end: `${ name }End` } );
export const PIECE: Timber = { ...JOINER, ...of( 'fir' ) };
/** A squared beam with the heart of its tree inside it: the thicker it is, the greater the tree. */
export function beamOf( long: number, high: number, wide: number, n: Timber = PIECE ): Timber {

	const radius = ( Math.hypot( high, wide ) / 2 + 0.05 ) / 0.88, k = Math.max( 1, Math.min( 1.8, Math.hypot( high, wide ) / 0.3 ) );
	return { ...n, size: [ Math.ceil( 20 * long - 1e-6 ) / 20, high, wide ], stem: { ...n.stem, radius: Math.max( n.stem.radius, radius ) }, heart: { up: [ - 0.03, 0.03 ], across: [ - 0.03, 0.03 ] }, fine: [ n.fine[ 0 ] * k, n.fine[ 1 ] * k ] };

}

/** A column: drying has opened it from top to foot; its upper end draws in. */
const COLUMN: Timber = {
	...PIECE, stem: { ...GREAT_STEM, radius: 0.19, year: 0.0031, knots: { per: 3, radius: [ 0.008, 0.022 ], slope: [ 0.15, 0.5 ] } }, heart: { up: [ - 0.012, 0.012 ], across: [ - 0.012, 0.012 ] }, broad: { ...ADZED, deep: 0.0008 }, ends: SAWN, bowed: 0.003, form: { kind: 'turned', line: [ [ - 0.75, 0.15 ], [ - 0.75, 0.15 ], [ 0.35, 0.147 ], [ 0.62, 0.143 ], [ 0.72, 0.136 ], [ 0.75, 0.126 ], [ 0.75, 0.126 ] ] },
	edge: [ 0.0015, 0.005 ], checks: { per: 6, long: [ 0.3, 1.5 ], wide: [ 0.001, 0.0075 ], deep: [ 0.4, 0.95 ] }, fine: [ 0.0034, 0.0015 ],
};

/** The parts of a set of brackets, all of them so many of its `FEN`: a fifteenth of the height of an arm by the Song rules, a tenth of the width of the mouth by the Qing ones, metres. `finish`: gives every one of them a coat, or anything else of its own. */
export function bracketsOf( FEN: number, finish: ( n: Timber, as: 'arm' | 'block' ) => Timber = ( n ) => n ) {

	const fen = ( ...p: Array<readonly [ number, number ]> ): Point[] => p.map( ( [ x, y ] ): Point => [ x * FEN, y * FEN ] );
	/** A bearing block: ears, waist and a foot hollowed in on all sides, a mouth cut through it one way or both. */
	function bearing( long: number, broad: number, high: number, mouths: 1 | 2, wide = 10 ): Form {

		const u = high / 20, h = high * FEN, foot = 8 * u * FEN, waist = 12 * u, inset = 4 * u * FEN, R = foot * 1.55, l = long * FEN, b = broad * FEN;
		// (a round bar taken out along each lower edge: what is left curves in to the foot)
		const bite = ( along: number, half: number, turned: boolean ): Placed[] => [ 1, - 1 ].map( ( e ): Placed => {

			const mid = half + R * Math.cos( Math.atan2( foot, inset ) - Math.acos( Math.hypot( foot, inset ) / 2 / R ) ) - inset, y = - 0.06 * R;
			return { less: true, form: { kind: 'limb', line: turned ? [ [ e * mid, y, - along, R ], [ e * mid, y, along, R ] ] : [ [ - along, y, e * mid, R ], [ along, y, e * mid, R ] ] } };

		} );
		return { kind: 'joined', of: [ box( [ l, h, b ], [ 0, h / 2, 0 ] ), ...bite( l, b / 2, false ), ...bite( b, l / 2, true ), box( [ 2 * l, h, wide * FEN ], [ 0, waist * FEN + h / 2, 0 ], true ), ...mouths === 2 ? [ box( [ wide * FEN, h, 2 * b ], [ 0, waist * FEN + h / 2, 0 ], true ) ] : [] ] };

	}
	/** An arm: its ends cut to the round in so many straight strokes, a hollow scooped along its top between the places of the blocks. */
	function arm( long: number, cuts: number, each: number, { high = 15, seat = 16, back }: { high?: number; seat?: number; back?: number } = {} ): Form {

		const half = long / 2, end = ( e: 1 | - 1, reach: number ): Array<readonly [ number, number ]> => {

			const at: Array<readonly [ number, number ]> = [];
			// (from the underside out and up to the upright of the end)
			for ( let k = 0; k <= cuts; k ++ ) { const t = k / cuts; at.push( [ e * ( reach - ( cuts * each ) * ( 1 - t ) ** 1.35 ), 9 * ( 1 - ( 1 - t ) ** 0.62 ) ] ); }
			return at.flatMap( ( p ) => [ p, p ] );

		}, right = back ?? half, top = 15, eye = 3;
		const line = [ ...end( 1, half ), [ half, top ], [ half, top ], [ half - seat + 1, top ], [ half - seat + 1, top ], [ half - seat - 1.5, top - eye ], [ 6.5, top - eye ], [ 5.5, high ], [ 5.5, high ], [ - 5.5, high ], [ - 5.5, high ], [ - 6.5, top - eye ], [ - right + seat + 1.5, top - eye ], [ - right + seat - 1, top ], [ - right + seat - 1, top ], [ - right, top ], [ - right, top ], ...end( - 1, right ).reverse() ] as Array<readonly [ number, number ]>;
		return { kind: 'sawn', line: fen( ...line ), thick: 10 * FEN };

	}
	/** The slanting arm whose beak shows under the eave: the block it carries stands `reach` out, and behind it goes `back` in. */
	const beak = ( reach = 30, back = 40 ): Form => { const m = reach - 30; return { kind: 'sawn', thick: 10 * FEN, line: fen( [ - back, 0 ], [ - back, 0 ], [ - back, 21 ], [ - back, 21 ], [ m + 40, 21 ], [ m + 40, 21 ], [ m + 46, 15 ], [ m + 46, 15 ], [ m + 54, 8 ], [ m + 63, 1.2 ], [ m + 71, - 5 ], [ m + 71, - 5 ], [ m + 70.4, - 7.4 ], [ m + 70.4, - 7.4 ], [ m + 34, 0 ], [ m + 34, 0 ] ) }; };
	/** The nose of the beam on the topmost arm, its block's place `reach` out. */
	const nose = ( reach = 60, back = 60 ): Form => { const m = reach - 60; return { kind: 'sawn', thick: 10 * FEN, line: fen( [ - back, 0 ], [ - back, 0 ], [ - back, 21 ], [ - back, 21 ], [ m + 72, 21 ], [ m + 72, 21 ], [ m + 79, 15 ], [ m + 79, 15 ], [ m + 85, 12.5 ], [ m + 85, 12.5 ], [ m + 80, 0 ], [ m + 80, 0 ] ) }; };
	// (what is twice as large is looked at from twice as far)
	const larger = FEN > 0.01 ? { fine: PIECE.fine.map( ( f ) => f * FEN / 0.0078 ) as unknown as Timber[ 'fine' ] } : {}, known = new Map<string, Timber>();
	const bare: Timber = finish( PIECE, 'arm' ), blocky: Timber = finish( PIECE, 'block' ), piece = ( form: Form, of = bare ): Timber => ( { ...of, form, edge: [ 0.0011, 0.004 ], checks: { per: 3, long: [ 0.04, 0.35 ], wide: [ 0.0006, 0.0028 ], deep: [ 0.1, 0.6 ] }, ...larger } );
	const made = ( name: string, form: () => Form ): Timber => { let one = known.get( name ); if ( ! one ) known.set( name, one = piece( form() ) ); return one; };
	return {
		great: piece( bearing( 32, 32, 20, 2 ), blocky ), small: piece( bearing( 16, 14, 10, 1 ), blocky ), cross: piece( bearing( 18, 16, 10, 2 ), blocky ), short: piece( arm( 62, 4, 4 ) ), long: piece( arm( 92, 4, 3 ) ), top: piece( arm( 72, 5, 4 ) ), first: piece( arm( 72, 4, 4, { high: 21 } ) ), second: piece( arm( 132, 4, 4, { high: 21 } ) ), beak: piece( beak() ), nose: piece( nose() ), wall: { ...bare, size: [ 1.15, 15 * FEN, 10 * FEN ] } as Timber, plate: { ...bare, size: [ 1.15, 22 * FEN, 10 * FEN ] } as Timber, lintel: { ...PIECE, size: [ 1.15, 0.16, 0.11 ] } as Timber, cap: { ...PIECE, size: [ 1.15, 0.05, 0.26 ] } as Timber,
		/** an arm that goes `out` to one side and `back` to the other; the other two so far */
		armOf: ( out: number, back: number, high = 21 ) => made( `arm ${ out } ${ back } ${ high }`, () => arm( 2 * out, 4, 4, { high, back } ) ), beakOf: ( reach: number, back: number ) => made( `beak ${ reach } ${ back }`, () => beak( reach, back ) ), noseOf: ( reach: number, back: number ) => made( `nose ${ reach } ${ back }`, () => nose( reach, back ) ),
	} as const;

}
export type BracketParts = ReturnType<typeof bracketsOf>;
// (a table holds numbers alone: what works out others stays outside)
const { armOf: _arm, beakOf: _beak, noseOf: _nose, ...BRACKET } = bracketsOf( 0.0078 );

/** What an eave is made of: round rafters, square ones on them that reach further, boards, the strips that hold their ends, the board the tiles sit in. */
const RAFTER = 0.1, WAVE = 0.2;
const EAVE = {
	round: { ...PIECE, stem: { ...GREAT_STEM, radius: 0.075, year: 0.0032, knots: { per: 5, radius: [ 0.004, 0.012 ], slope: [ 0.15, 0.5 ] } }, heart: { up: [ - 0.006, 0.006 ], across: [ - 0.006, 0.006 ] }, broad: { ...ADZED, deep: 0.0007 }, bowed: 0.003, form: { kind: 'turned', straight: true, line: [ [ - 0.55, RAFTER / 2 ], [ 0.55, RAFTER / 2 ] ] }, checks: { per: 4, long: [ 0.1, 0.8 ], wide: [ 0.0008, 0.0045 ], deep: [ 0.3, 0.9 ] }, fine: [ 0.003, 0.0014 ] } as Timber,
	square: { ...PIECE, stem: { ...GREAT_STEM, radius: 0.12 }, heart: { up: [ - 0.03, 0.03 ], across: [ - 0.03, 0.03 ] }, size: [ 0.9, 0.092, 0.092 ], broad: { ...ADZED, deep: 0.0006 }, narrow: { ...ADZED, deep: 0.0006 }, checks: { per: 4, long: [ 0.08, 0.6 ], wide: [ 0.0007, 0.0035 ], deep: [ 0.2, 0.8 ] } } as Timber,
	board: { ...plank, ...of( 'fir' ), size: [ 1.3, 0.02, 0.16 ], broad: SAWN, narrow: SAWN, differ: [ 0, 0.05, 0 ] } as Timber,
	strip: { ...PIECE, size: [ 1.3, 0.035, 0.1 ] } as Timber,
	great: { ...PIECE, form: { kind: 'run', long: 1.3, straight: true, line: [ [ - 0.06, 0 ], [ 0.05, 0 ], [ 0.05, 0.06 ], [ - 0.02, 0.095 ], [ - 0.06, 0.06 ] ] } } as Timber,
	// (cut to the round of the hollow tiles)
	seat: { ...PIECE, form: { kind: 'sawn', thick: 0.026, line: [ ...sharp( [ - 0.65, 0 ], [ 0.65, 0 ], [ 0.65, 0.066 ] ), ...Array.from( { length: 6 }, ( _, i ) => 0.5 - i * WAVE ).flatMap( ( x ): Point[] => [ [ x + 0.093, 0.066 ], [ x + 0.093, 0.066 ], [ x + 0.055, 0.04 ], [ x, 0.03 ], [ x - 0.055, 0.04 ], [ x - 0.093, 0.066 ], [ x - 0.093, 0.066 ] ] ), ...sharp( [ - 0.65, 0.066 ] ) ] } } as Timber,
	purlin: { ...COLUMN, form: { kind: 'turned', straight: true, line: [ [ - 0.65, 0.12 ], [ 0.65, 0.12 ] ] } } as Timber,
};

/** Two joints taken apart: a dovetail let down into a column's head, a tenon that goes in whole and comes out half. */
const JOINTS = ( () => {

	const r = 0.12, fresh = { ...PIECE, checks: { per: 1, long: [ 0.05, 0.2 ], wide: [ 0.0004, 0.0012 ], deep: [ 0.1, 0.4 ] } } as Timber, tail = ( grow: number ): Point[] => [ [ - r - 0.05, - 0.03 - grow ], [ - 0.045 - grow, - 0.042 - grow ], [ - 0.045 - grow, 0.042 + grow ], [ - r - 0.05, 0.03 + grow ] ], post = { ...fresh, stem: { ...GREAT_STEM, radius: 0.18 }, heart: { up: [ - 0.01, 0.01 ], across: [ - 0.01, 0.01 ] }, broad: { ...ADZED, deep: 0.0006 } } as Timber;
	const column = ( line: Point[], cut: Placed[] ): Form => ( { kind: 'joined', of: [ { form: { kind: 'turned', straight: true, line } }, ...cut ] } );
	return {
		// (it stands along x, its head at 0)
		head: { ...post, form: column( [ [ - 0.42, r ], [ 0, r ] ], [ { form: { kind: 'sawn', straight: true, thick: 0.2, line: tail( 0.0006 ) }, at: [ - 0.05, 0, 0 ], turn: [ Math.PI / 2, 0, Math.PI / 2 ], less: true }, { form: { kind: 'sawn', straight: true, thick: 0.2, line: tail( 0.0006 ) }, at: [ - 0.05, 0, 0 ], turn: [ - Math.PI / 2, 0, - Math.PI / 2 ], less: true } ] ) } as Timber,
		tie: { ...fresh, form: { kind: 'joined', of: [ { form: { kind: 'sawn', straight: true, thick: 0.149, line: tail( 0 ) } }, box( [ 0.4, 0.09, 0.149 ], [ - r - 0.05 - 0.2, 0, 0 ] ) ] } } as Timber,
		through: { ...post, form: column( [ [ - 0.42, r ], [ 0, r ] ], [ box( [ 0.15, 0.2, 0.0412 ], [ - 0.16, - 0.1, 0 ], true ), box( [ 0.0745, 0.4, 0.0412 ], [ - 0.16 + 0.0378, 0.1, 0 ], true ) ] ) } as Timber,
		tenon: { ...fresh, form: { kind: 'joined', of: [ box( [ 0.4, 0.149, 0.09 ], [ - r - 0.2, 0, 0 ] ), box( [ 2 * r, 0.149, 0.04 ], [ - r, 0, 0 ] ), box( [ 2 * r + 0.12, 0.0735, 0.04 ], [ 0.06, 0.0377, 0 ] ) ] } } as Timber,
		peg: { ...fresh, form: { kind: 'turned', straight: true, line: [ [ 0, 0.0085 ], [ 0.13, 0.0065 ] ] } } as Timber,
	} as const;

} )();

/** The sticks of a lattice, and its frame. */
const STICK: Timber = { ...PIECE, stem: { ...GREAT_STEM, knots: { ...GREAT_STEM.knots, per: 0.2, radius: [ 0.002, 0.006 ] } }, size: [ 1, 0.019, 0.026 ], edge: [ 0.0009, 0.0034 ], wears: 0.06, bowed: 0.0012, checks: { per: 1.2, long: [ 0.03, 0.2 ], wide: [ 0.0003, 0.0013 ], deep: [ 0.1, 0.5 ] }, fine: [ 0.0024, 0.0008 ] };
const STILE: Timber = { ...PIECE, size: [ 1, 0.06, 0.07 ], edge: [ 0.0014, 0.005 ] };
const SHEET: Timber = { ...plank, ...of( 'fir' ), stem: { ...plank.stem, radius: 0.3, knots: { per: 1, radius: [ 0.008, 0.02 ], slope: [ 0.15, 0.5 ] } }, broad: PLANED, narrow: PLANED, fine: [ 0.0026, 0.0011 ] };

/** The part of a line inside a rectangle about 0, if there is one. */
function within( [ [ ax, ay ], [ bx, by ] ]: Line, w: number, h: number ): Line | null {

	let from = 0, to = 1;
	const dx = bx - ax, dy = by - ay;
	for ( const [ p, q ] of [ [ - dx, ax + w ], [ dx, w - ax ], [ - dy, ay + h ], [ dy, h - ay ] ] ) {

		if ( Math.abs( p ) < 1e-9 ) { if ( q < 0 ) return null; continue; }
		if ( p < 0 ) from = Math.max( from, q / p );
		else to = Math.min( to, q / p );

	}
	return to - from < 1e-6 ? null : [ [ ax + from * dx, ay + from * dy ], [ ax + to * dx, ay + to * dy ] ];

}
/** Step by step inward, each level's rails between the last one's posts, small pegs across the gaps. */
export function stepped( w: number, h: number, levels: number, gap: number ): Line[] {

	const out: Line[] = [];
	for ( let i = 1; i <= levels; i ++ ) {

		const x = w - i * gap, y = h - i * gap, before = w - ( i - 1 ) * gap, own = h - i * gap;
		for ( const e of [ 1, - 1 ] ) {

			out.push( [ [ - before, e * y ], [ before, e * y ] ], [ [ e * x, - own ], [ e * x, own ] ] );
			// (the pegs, one or two to a gap)
			for ( const k of i % 2 ? [ 0 ] : [ - 0.45, 0.45 ] ) out.push( [ [ k * x, e * y ], [ k * x, e * ( y + gap ) ] ], [ [ e * x, k * own ], [ e * ( x + gap ), k * own ] ] );

		}

	}
	return out;

}
/** Cracks in ice: a field split again and again, no line running on past the one it meets. */
export function cracked( w: number, h: number, rng: () => number, least: number ): Line[] {

	const out: Line[] = [], area = ( p: Point[] ) => Math.abs( p.reduce( ( s, [ x, y ], i ) => { const [ u, v ] = p[ ( i + 1 ) % p.length ]; return s + x * v - u * y; }, 0 ) ) / 2;
	const split = ( field: Point[] ): void => {

		if ( area( field ) < least * ( 0.75 + 0.9 * rng() ) ) return;
		// (across its longer way, a little askew, from a place near the middle of two of its sides)
		const lengths = field.map( ( p, i ) => { const q = field[ ( i + 1 ) % field.length ]; return Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ); } ), a = lengths.indexOf( Math.max( ...lengths ) );
		let b = - 1, best = - Infinity;
		field.forEach( ( _, i ) => { if ( i === a ) return; const apart = Math.min( ( i - a + field.length ) % field.length, ( a - i + field.length ) % field.length ), v = lengths[ i ] * ( apart > 1 || field.length < 4 ? 1.5 : 0.8 ) * ( 0.7 + 0.6 * rng() ); if ( v > best ) { best = v; b = i; } } );
		const place = ( i: number ): Point => { const t = 0.3 + 0.4 * rng(), p = field[ i ], q = field[ ( i + 1 ) % field.length ]; return [ p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * t, p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * t ]; }, u = place( a ), v = place( b );
		out.push( [ u, v ] );
		const round = ( i: number, j: number, first: Point, last: Point ): Point[] => { const part: Point[] = [ first ]; for ( let k = ( i + 1 ) % field.length; ; k = ( k + 1 ) % field.length ) { part.push( field[ k ] ); if ( k === j ) break; } return [ ...part, last ]; };
		split( round( a, b, u, v ) );
		split( round( b, a, v, u ) );

	};
	split( [ [ - w, - h ], [ w, - h ], [ w, h ], [ - w, h ] ] );
	return out;

}
/** The back of a tortoise: six-sided meshes, `a` a side. */
export function tortoise( w: number, h: number, a: number ): Line[] {

	const out: Line[] = [], wide = a * Math.sqrt( 3 ), up = Math.max( 8, Math.ceil( h / 1.5 / a ) + 1 ), far = Math.max( 8, Math.ceil( w / wide ) + 1 );
	for ( let j = - up; j <= up; j ++ ) for ( let i = - far; i <= far; i ++ ) {

		const x = ( i + ( j % 2 ? 0.5 : 0 ) ) * wide, y = j * 1.5 * a, top: Point = [ x, y + a ], right: Point = [ x + wide / 2, y + a / 2 ];
		for ( const l of [ [ top, right ], [ right, [ x + wide / 2, y - a / 2 ] ], [ top, [ x - wide / 2, y + a / 2 ] ] ] as Line[] ) { const c = within( l, w, h ); if ( c && Math.hypot( c[ 1 ][ 0 ] - c[ 0 ][ 0 ], c[ 1 ][ 1 ] - c[ 0 ][ 1 ] ) > 0.2 * a ) out.push( c ); }

	}
	return out;

}
/** A lantern in a frame: a tall empty field held by short ties, a small square in each corner. */
export const lantern = ( w: number, h: number ): Line[] => {

	const x = 0.52 * w, y = 0.6 * h, c = 0.68;
	return [ ...[ 1, - 1 ].flatMap( ( e ): Line[] => [ [ [ - w, e * y ], [ w, e * y ] ], [ [ e * x, - h ], [ e * x, h ] ], [ [ e * x, 0.35 * y ], [ e * w, 0.35 * y ] ], [ [ e * x, - 0.35 * y ], [ e * w, - 0.35 * y ] ], [ [ 0.4 * x, e * y ], [ 0.4 * x, e * h ] ], [ [ - 0.4 * x, e * y ], [ - 0.4 * x, e * h ] ] ] ), ...[ 1, - 1 ].flatMap( ( e ): Line[] => [ [ [ - c * x, e * c * y ], [ c * x, e * c * y ] ], [ [ e * c * x, - c * y ], [ e * c * x, c * y ] ], [ [ 0, e * c * y ], [ 0, e * y ] ], [ [ e * c * x, 0 ], [ e * x, 0 ] ] ] ) ];

};
/** Three rows of sticks crossed, cut so that a flower of six petals opens at every crossing: the windows of a palace. */
export function sixPetals( w: number, h: number, a: number ): Stroke[] {

	const out: Stroke[] = [], petal: Stroke[] = [ { line: [ [ 0, 0 ], [ 0.13, 0.055 ], [ 0.26, 0.11 ], [ 0.38, 0.085 ], [ 0.5, 0.034 ], [ 0.5, - 0.034 ], [ 0.38, - 0.085 ], [ 0.26, - 0.11 ], [ 0.13, - 0.055 ] ], filled: true, high: 0.075, over: 0.09 }, { line: [ [ 0.1, 0 ], [ 0.46, 0 ] ], wide: 0.012, high: 0.03, cut: true, swell: 'crest' } ];
	const up = Math.max( 12, Math.ceil( h / a / 0.86 ) + 1 ), far = Math.max( 12, Math.ceil( w / a ) + 1 );
	for ( let j = - up; j <= up; j ++ ) for ( let i = - far; i <= far; i ++ ) {

		const x = ( i + ( j % 2 ? 0.5 : 0 ) ) * a, y = j * a * Math.sqrt( 3 ) / 2;
		if ( Math.abs( x ) > w + 0.3 * a || Math.abs( y ) > h + 0.3 * a ) continue;
		out.push( ...laid( [ ...ringed( petal, 6, 0 ), disc( 0, 0, 0.075, { high: 0.12, over: 0.075 } ) ], { at: [ x, y ], size: a } ) );

	}
	return out;

}

/** A brace under a beam's end, cut through: a peony on its stem in a rolled border. */
const wing = ( long: number, high: number ): Point[] => [ ...sharp( [ 0, 0 ], [ long, 0 ], [ long, - 0.05 ] ), [ 0.93 * long, - 0.085 ], [ 0.83 * long, - 0.075 ], [ 0.79 * long, - 0.115 ], [ 0.68 * long, - 0.15 ], [ 0.58 * long, - 0.14 ], [ 0.52 * long, - 0.185 ], [ 0.38 * long, - 0.215 ], [ 0.28 * long, - 0.2 ], [ 0.2 * long, - 0.235 ], [ 0.1 * long, - high ], ...sharp( [ 0, - high ] ) ];
const BRACE_LINE = wing( 0.62, 0.27 );
const BRACE: Timber = { ...PIECE, ...of( 'pine' ), form: { kind: 'pierced', thick: 0.04, of: [
	{ line: [ ...BRACE_LINE, BRACE_LINE[ 0 ] ], straight: false, wide: 0.0075, high: 0.006, swell: 'flat' }, ...( [ [ [ 0.02, - 0.24 ], [ 0.07, - 0.16 ], [ 0.16, - 0.13 ], [ 0.27, - 0.155 ], [ 0.36, - 0.11 ], [ 0.46, - 0.075 ], [ 0.6, - 0.03 ] ], [ [ 0.05, - 0.19 ], [ 0.045, - 0.1 ], [ 0.06, - 0.02 ] ], [ [ 0.22, - 0.14 ], [ 0.24, - 0.07 ], [ 0.21, - 0.01 ] ], [ [ 0.33, - 0.125 ], [ 0.36, - 0.05 ], [ 0.4, - 0.01 ] ] ] as Point[][] ).map( ( line ): Stroke => ( { line, wide: 0.0075, high: 0.008 } ) ),
	...( [ [ 0.05, - 0.075, 2.2, 0.095 ], [ 0.05, - 0.06, 0.4, 0.09 ], [ 0.05, - 0.145, - 2.4, 0.075 ], [ 0.2, - 0.155, - 1.8, 0.085 ], [ 0.23, - 0.06, 2.4, 0.085 ], [ 0.24, - 0.055, 0.7, 0.08 ], [ 0.3, - 0.15, - 1.4, 0.075 ], [ 0.36, - 0.07, 2.3, 0.075 ], [ 0.4, - 0.09, - 1.1, 0.07 ], [ 0.44, - 0.075, 1.2, 0.075 ], [ 0.49, - 0.065, - 0.7, 0.07 ], [ 0.52, - 0.05, 0.25, 0.08 ], [ 0.12, - 0.2, - 0.7, 0.08 ], [ 0.04, - 0.21, 0.6, 0.06 ] ] as Array<[ number, number, number, number ]> ).flatMap( ( [ x, y, turn, size ] ) => laid( peonyLeaf( 0.14 ), { at: [ x, y ], turn, size } ) ),
	...laid( peony( 1, 0.26, 3 ), { at: [ 0.135, - 0.085 ], size: 0.066 } ), ...laid( peony( 1, 0.26, 8 ), { at: [ 0.315, - 0.09 ], size: 0.05 } ), ...laid( peony( 1, 0.26, 6 ), { at: [ 0.075, - 0.215 ], size: 0.036 } ),
] }, edge: [ 0.0012, 0.003 ], bowed: 0, wound: 0, checks: { per: 2, long: [ 0.05, 0.3 ], wide: [ 0.0005, 0.0016 ], deep: [ 0.1, 0.5 ] }, fine: [ 0.0014, 0.0011 ] };
/** A panel for the waist of a door, and the end of a post that hangs, a lotus not yet open. */
const WAIST: Timber = { ...PIECE, ...of( 'pine' ), form: { kind: 'box', size: [ 0.56, 0.4, 0.034 ] }, carved: [ { on: 'front', of: [ { line: [ [ - 0.255, - 0.175 ], [ 0.255, - 0.175 ], [ 0.255, 0.175 ], [ - 0.255, 0.175 ] ], straight: true, filled: true, high: 0.013, over: 0.004, cut: true, swell: 'flat' }, ...laid( peonyBranch( 0.036 ), { size: 0.46 } ) ] } ], bowed: 0, wound: 0, heart: { up: [ - 0.05, 0.05 ], across: [ - 0.16, - 0.1 ] }, checks: { per: 2, long: [ 0.05, 0.3 ], wide: [ 0.0004, 0.0013 ], deep: [ 0.1, 0.4 ] }, fine: [ 0.0014, 0.0011 ] };
const HANGING: Timber = { ...COLUMN, ...of( 'pine' ), stem: { ...COLUMN.stem, radius: 0.11 }, broad: PLANED, form: { kind: 'turned', line: [ [ - 0.03, 0 ], [ - 0.026, 0.02 ], [ - 0.01, 0.034 ], [ 0.01, 0.045 ], [ 0.02, 0.047 ], [ 0.03, 0.055 ], [ 0.05, 0.078 ], [ 0.085, 0.091 ], [ 0.125, 0.086 ], [ 0.15, 0.066 ], [ 0.158, 0.056 ], [ 0.158, 0.056 ], [ 0.166, 0.062 ], [ 0.176, 0.064 ], [ 0.186, 0.058 ], [ 0.188, 0.05 ], [ 0.188, 0.05 ], [ 0.2, 0.05 ], [ 0.2, 0.05 ], [ 0.42, 0.05 ], [ 0.42, 0.05 ] ] }, carved: [
	{ on: 'round', times: 8, of: [ ...laid( lobedPetal( 0, 1, 0.42, 0.1 ), { at: [ Math.PI * 0.091 / 8, 0.158 ], turn: Math.PI, size: 0.11 } ), ...laid( lobedPetal( 0, 1, 0.42, 0.1 ), { at: [ - Math.PI * 0.091 / 8, 0.158 ], turn: Math.PI, size: 0.11 } ), ...laid( lobedPetal( 0, 1, 0.4, 0.16 ), { at: [ 0, 0.158 ], turn: Math.PI, size: 0.115 } ) ] }, { on: 'round', times: 16, of: [ disc( 0, 0.177, 0.012, { high: 0.005 } ) ] },
], edge: [ 0.001, 0.003 ], checks: { per: 5, long: [ 0.05, 0.3 ], wide: [ 0.0005, 0.0018 ], deep: [ 0.2, 0.7 ] }, bowed: 0, fine: [ 0.0014, 0.0012 ] };

/** Beams end as their rank allows: in a fist of round knuckles, in a rolled cloud, or bent like the moon with a line cut along the cheek. */
const ENDS = ( () => {

	const h = 0.19, knuckles: Point[] = [ [ 0.3, h / 2 ], [ 0.3, h / 2 ] ];
	for ( let k = 0; k < 3; k ++ ) for ( let i = 0; i <= 6; i ++ ) { const a = Math.PI / 2 - i / 6 * Math.PI, m = 0.058 - k * 0.046; knuckles.push( [ 0.37 - 0.045 * k * k * 0.35 + 0.024 * Math.cos( a ), m + 0.0215 * Math.sin( a ) ] ); }
	const fist: Point[] = [ ...sharp( [ - 0.3, h / 2 ] ), ...knuckles.slice( 0, 2 ), [ 0.31, 0.083 ], [ 0.345, 0.0795 ], ...knuckles.slice( 2 ), [ 0.29, - 0.062 ], [ 0.265, - 0.08 ], [ 0.262, - h / 2 ], [ 0.262, - h / 2 ], ...sharp( [ - 0.3, - h / 2 ] ) ];
	const roll: Point[] = [ ...sharp( [ - 0.3, h / 2 ] ), [ 0.12, h / 2 ], [ 0.2, h / 2 + 0.004 ], [ 0.29, h / 2 - 0.008 ], [ 0.345, 0.055 ], [ 0.355, 0.012 ], [ 0.33, - 0.022 ], [ 0.3, - 0.03 ], [ 0.3, - 0.03 ], [ 0.31, - 0.055 ], [ 0.285, - 0.082 ], [ 0.245, - 0.085 ], [ 0.215, - 0.066 ], [ 0.215, - 0.066 ], [ 0.195, - 0.09 ], [ 0.16, - h / 2 ], ...sharp( [ - 0.3, - h / 2 ] ) ];
	const both = ( of: Stroke[] ) => ( [ 'front', 'back' ] as const ).map( ( on ) => ( { on, of: on === 'front' ? of : of.map( ( s ): Stroke => ( { ...s, line: s.line.map( ( [ x, y ] ): Point => [ - x, y ] ) } ) ) } ) ), cut = { high: 0.006, cut: true, swell: 'crest' } as const;
	const piece = { ...PIECE, ...of( 'pine' ), stem: { ...GREAT_STEM, radius: 0.17 }, heart: { up: [ - 0.02, 0.02 ], across: [ - 0.02, 0.02 ] }, checks: { per: 4, long: [ 0.1, 0.5 ], wide: [ 0.0008, 0.0045 ], deep: [ 0.3, 0.9 ] }, fine: [ 0.0022, 0.0013 ] } as Timber;
	return [
		{ ...piece, form: { kind: 'sawn', line: fist, thick: 0.13 }, carved: both( [ { line: [ [ - 0.29, 0.07 ], [ 0.25, 0.07 ] ], wide: 0.003, ...cut }, { line: [ [ - 0.29, - 0.07 ], [ 0.23, - 0.07 ] ], wide: 0.003, ...cut } ] ) },
		{ ...piece, form: { kind: 'sawn', line: roll, thick: 0.13 }, carved: both( [ { line: scroll( 0.275, 0.032, 0.05, 0.008, 1.9, - 1.6 ), wide: 0.0045, ...cut, high: 0.009 }, { line: scroll( 0.262, - 0.05, 0.022, 0.006, 0.9, - 1.2 ), wide: 0.0038, ...cut, high: 0.008 }, { line: [ [ 0.26, 0.082 ], [ 0.19, 0.06 ], [ 0.15, 0.0 ], [ 0.17, - 0.05 ], [ 0.21, - 0.062 ] ], wide: 0.0042, ...cut, high: 0.008 }, { line: [ [ 0.13, 0.085 ], [ 0.1, 0.03 ], [ 0.1, - 0.04 ], [ 0.13, - 0.085 ] ], wide: 0.004, ...cut, high: 0.008 } ] ) },
		{ ...piece, form: { kind: 'sawn', thick: 0.15, line: [ ...sharp( [ - 0.3, 0.115 ] ), [ 0.02, 0.112 ], [ 0.14, 0.1 ], [ 0.23, 0.075 ], [ 0.29, 0.035 ], ...sharp( [ 0.31, 0.012 ], [ 0.4, 0.012 ], [ 0.4, - 0.1 ], [ 0.24, - 0.1 ] ), [ 0.18, - 0.09 ], [ 0.08, - 0.078 ], [ - 0.06, - 0.07 ], ...sharp( [ - 0.3, - 0.066 ] ) ] }, carved: both( [ { line: [ [ 0.27, 0.03 ], [ 0.2, - 0.02 ], [ 0.1, - 0.035 ], [ 0.0, - 0.01 ], [ - 0.06, 0.03 ], ...scroll( - 0.045, 0.06, 0.03, 0.006, - 2.0, - 1.2 ) ], wide: [ 0.009, 0.007, 0.005, 0.004, 0.004, ...Array.from( { length: 21 }, () => 0.0035 ) ], ...cut, high: 0.008 }, ...laid( cloud( 0.16, 0.035, 0 ), { at: [ - 0.17, 0.02 ], size: 0.1 } ) ] ) },
	] as Timber[];

} )();

/** A bench along a gallery: its back leans out over the water in long slow bends. */
const BENCH = {
	seat: { ...plank, ...of( 'fir' ), size: [ 1.3, 0.045, 0.32 ], stem: { ...plank.stem, radius: 0.34 }, broad: PLANED, edge: [ 0.003, 0.011 ] } as Timber, rail: { ...PIECE, size: [ 1.36, 0.05, 0.06 ], edge: [ 0.005, 0.013 ] } as Timber,
	rib: { ...PIECE, size: [ 1, 1, 1 ], edge: [ 0.0016, 0.005 ], form: { kind: 'sawn', thick: 0.026, line: ( () => { const mid: Array<readonly [ number, number, number ]> = [ [ 0, 0, 0.02 ], [ 0.02, 0.08, 0.02 ], [ 0.055, 0.17, 0.018 ], [ 0.07, 0.26, 0.017 ], [ 0.1, 0.35, 0.017 ], [ 0.16, 0.43, 0.018 ], [ 0.2, 0.47, 0.018 ] ]; return [ ...sharp( [ mid[ 0 ][ 0 ] + 0.02, 0 ] ), ...mid.slice( 1, - 1 ).map( ( [ x, y, r ] ): Point => [ x + r, y - 0.25 * r ] ), ...sharp( [ 0.214, 0.459 ], [ 0.188, 0.483 ] ), ...mid.slice( 1, - 1 ).reverse().map( ( [ x, y, r ] ): Point => [ x - r, y + 0.25 * r ] ), ...sharp( [ - 0.02, 0 ] ) ]; } )() } } as Timber,
};

const BOARDS = ( Object.keys( SPECIES ) as Array<keyof typeof SPECIES> ).map( ( name, k ): Timber => ( { ...SHEET, ...of( name ), size: [ 0.62, 0.026, 0.15 ], differ: [ 0, 0, 0 ], stem: { ...plank.stem, radius: 0.24, year: [ 0.003, 0.0034, 0.0014, 0.0022, 0.0042, 0.0016 ][ k ], knots: { per: [ 3, 2, 3, 0.6, 1, 0.5 ][ k ], radius: [ 0.004, 0.012 ], slope: [ 0.15, 0.5 ] } }, heart: { up: [ - 0.07, - 0.05 ], across: [ - 0.03, 0.03 ] }, checks: { ...plank.checks, per: 1 } } ) );

export const WOODS = { materials: MATERIALS, column: COLUMN, bracket: BRACKET, eave: EAVE, joints: JOINTS, stick: STICK, stile: STILE, sheet: SHEET, flowers: { ...STICK, ...of( 'pine' ), form: { kind: 'pierced', thick: 0.016, of: sixPetals( 0.2, 0.26, 0.083 ) }, edge: [ 0.0008, 0.0022 ], bowed: 0, wound: 0, fine: [ 0.0013, 0.001 ] } as Timber, brace: BRACE, waist: WAIST, hanging: HANGING, ends: ENDS, bench: BENCH, boards: BOARDS, brick: { ...COMMON.greyBrick, size: [ 0.21, 0.015, 0.105 ], chips: { ...COMMON.greyBrick.chips, broken: 0, per: 10 } } as typeof COMMON.greyBrick, base: { ...COMMON.dressed, size: [ 0.5, 0.09, 0.5 ] } as typeof COMMON.dressed };

/** A set of brackets of two steps on a lintel, looking toward z. */
const FEN = 0.0078;
function brackets( s: Structure, n: typeof BRACKET, foot: number ): void {

	const y = ( k: number ) => foot + k * FEN, put = ( name: string, part: Timber, at: Vec, along: Vec = X, up: Vec = Y ) => s.place( timber( s, name, part, 3 ), at, along, up, { older: jog( s, 0.1 ) } ), blocks = ( z: number, reach: number, h: number ) => { for ( const e of [ - 1, 1 ] ) put( 'small block', n.small, [ e * reach * FEN, y( h ), z * FEN ] ); };
	put( 'lintel', n.lintel, [ 0, foot - 0.13, 0 ] );
	put( 'cap', n.cap, [ 0, foot - 0.025, 0 ] );
	put( 'great block', n.great, [ 0, y( 0 ), 0 ] );
	put( 'short arm', n.short, [ 0, y( 12 ), 0 ] );
	put( 'first arm', n.first, [ 0, y( 12 ), 0 ], [ 0, 0, 1 ] );
	blocks( 0, 24, 27 );
	put( 'cross block', n.cross, [ 0, y( 27 ), 30 * FEN ] );
	put( 'long arm', n.long, [ 0, y( 33 ), 0 ] );
	put( 'short arm', n.short, [ 0, y( 33 ), 30 * FEN ] );
	put( 'second arm', n.second, [ 0, y( 33 ), 0 ], [ 0, 0, 1 ] );
	blocks( 0, 39, 48 );
	blocks( 30, 24, 48 );
	put( 'cross block', n.cross, [ 0, y( 48 ), 60 * FEN ] );
	put( 'wall beam', n.wall, [ 0, y( 61.5 ), 0 ] );
	put( 'long arm', n.long, [ 0, y( 54 ), 30 * FEN ] );
	put( 'top arm', n.top, [ 0, y( 54 ), 60 * FEN ] );
	put( 'nose', n.nose, [ 0, y( 54 ), 0 ], [ 0, 0, 1 ] );
	blocks( 30, 39, 69 );
	blocks( 60, 29, 69 );
	put( 'small block', n.small, [ 0, y( 69 ), 60 * FEN ] );
	put( 'wall beam', n.wall, [ 0, y( 82.5 ), 30 * FEN ] );
	put( 'wall beam', n.wall, [ 0, y( 82.5 ), 0 ] );
	put( 'plate', n.plate, [ 0, y( 86 ), 60 * FEN ] );

}

export const WOOD_SAMPLES: Readonly<Record<string, Sample<typeof WOODS>>> = {
	// a column long out in the weather, on its stone
	oldwood: ( build, { column, base }, seed ) => {

		const s = build.structure( { age: 0.85, damp: 0.12 }, seed );
		s.place( block( s, 'base', base, 1 ), [ 0, 0.045, 0 ], X, Y );
		s.place( timber( s, 'column', column, 1 ), [ 0, 0.09 + 0.75, 0 ], Y, Z );

	},
	bracket: ( build, { bracket }, seed ) => brackets( build.structure( { age: 0.42, damp: 0.02 }, seed ), bracket, 0.24 ),
	// under an eave, looking up
	rafters: ( build, { eave, brick }, seed ) => {

		const s = build.structure( { age: 0.55, damp: 0.08 }, seed ), pitch = 0.46, less = 0.3, y0 = 0.5, D: Vec = [ 0, - Math.sin( pitch ), Math.cos( pitch ) ], O: Vec = [ 0, Math.cos( pitch ), Math.sin( pitch ) ], F: Vec = [ 0, - Math.sin( less ), Math.cos( less ) ], P: Vec = [ 0, Math.cos( less ), Math.sin( less ) ], at = ( x: number, d: number, o: number, a = D, b = O, from: Vec = [ 0, y0, 0 ] ): Vec => [ from[ 0 ] + x, from[ 1 ] + a[ 1 ] * d + b[ 1 ] * o, from[ 2 ] + a[ 2 ] * d + b[ 2 ] * o ];
		const end = at( 0, 0, RAFTER + 0.02 );
		s.place( timber( s, 'purlin', eave.purlin, 1 ), at( 0, - 0.78, - 0.12 ), X, Y );
		for ( let i = 0; i < 6; i ++ ) {

			const x = ( i - 2.5 ) * WAVE;
			s.place( timber( s, 'round rafter', eave.round, 5 ), at( x + jog( s, 0.003 ), - 0.55 + jog( s, 0.003 ), RAFTER / 2 ), [ jog( s, 0.004 ), D[ 1 ], D[ 2 ] ], O, { older: jog( s, 0.12 ) } );
			s.place( timber( s, 'square rafter', eave.square, 5 ), at( x + jog( s, 0.003 ), - 0.1 + jog( s, 0.003 ), 0.05, F, P, end ), [ jog( s, 0.004 ), F[ 1 ], F[ 2 ] ], P, { older: jog( s, 0.12 ) } );

		}
		s.place( timber( s, 'strip', eave.strip, 2 ), at( 0, - 0.06, RAFTER + 0.0175 ), X, O );
		// (bricks laid over the round ones further in, boards over the square ones)
		for ( let row = 0; row < 5; row ++ ) for ( let i = 0; i < 5; i ++ ) s.place( block( s, 'roof brick', brick, 9 ), at( ( i - 2 ) * WAVE + jog( s, 0.002 ), - 0.18 - row * 0.107, RAFTER + 0.0085 ), [ s.rng() < 0.5 ? 1 : - 1, 0, 0 ], O, { older: jog( s, 0.2 ) } );
		boarded( s, { at: at( 0, 0.345, 0.099, F, P, end ), along: X, up: [ 0, - F[ 1 ], - F[ 2 ] ], out: P }, 'board', { ...eave.board, size: [ 0.45, 0.02, 0.16 ] }, { wide: 1.3, long: 0.45, breadth: [ 0.13, 0.19 ] } );
		s.place( timber( s, 'great strip', eave.great, 1 ), at( 0, 0.29, 0.097, F, P, end ), X, P );
		s.place( timber( s, 'tile seat', eave.seat, 1 ), at( 0, 0.27, 0.165, F, P, end ), X, Y );

	},
	tenons: ( build, { joints }, seed ) => {

		const s = build.structure( { age: 0.1, damp: 0 }, seed ), { head, tie, through, tenon, peg } = joints, h = 0.43;
		s.place( timber( s, 'head', head, 1 ), [ - 0.48, h, 0 ], Y, Z );
		// (a tie slides down into it from above: the one on the right is in, that on the left is on its way)
		s.place( timber( s, 'tie', tie, 2 ), [ - 0.48, h - 0.0755, 0 ], [ - 1, 0, 0 ], [ 0, 0, 1 ] );
		s.place( timber( s, 'tie', tie, 2 ), [ - 0.48, h + 0.09, 0 ], X, [ 0, 0, - 1 ] );
		s.place( timber( s, 'through', through, 1 ), [ 0.36, h, 0 ], Y, [ 1, 0, 0 ] );
		s.place( timber( s, 'tenon', tenon, 1 ), [ 0.36 - 0.15, h - 0.16, 0 ], X, Y );
		s.place( timber( s, 'peg', peg, 1 ), [ 0.36 + 0.24, 0.0085, 0.2 ], [ 0.8, 0, 0.6 ], Y );

	},
	lattice: ( build, { stile, stick }, seed ) => {

		const s = build.structure( { age: 0.5, damp: 0.02 }, seed ), w = 0.27, h = 0.46;
		for ( const e of [ - 1, 1 ] ) framed( s, { ...standing(), at: [ e * ( w + 0.064 ), h + 0.09, 0 ] }, w, h, stepped( w, h, 3, 0.076 ), { stile, stick } );

	},
	icewindow: ( build, { stile, stick }, seed ) => {

		const s = build.structure( { age: 0.4, damp: 0.03 }, seed ), w = 0.46, h = 0.36;
		framed( s, { ...standing(), at: [ 0, h + 0.1, 0 ] }, w, h, cracked( w, h, s.rng, 0.0105 ), { stile, stick: { ...stick, size: [ 1, 0.015, 0.024 ] } } );

	},
	// three more ways to fill a frame
	patterns: ( build, { stile, stick, flowers }, seed ) => {

		const s = build.structure( { age: 0.3, damp: 0.02 }, seed ), w = 0.2, h = 0.26, slim = { ...stile, size: [ 1, 0.045, 0.055 ] as Vec }, at = ( k: number ): Plane => ( { ...standing(), at: [ ( k - 1 ) * 0.52, h + 0.07, 0 ] } );
		framed( s, at( 0 ), w, h, tortoise( w, h, 0.062 ), { stile: slim, stick: { ...stick, size: [ 1, 0.013, 0.02 ] } } );
		framed( s, at( 1 ), w, h, lantern( w, h ), { stile: slim, stick: { ...stick, size: [ 1, 0.015, 0.022 ] } } );
		framed( s, at( 2 ), w, h, [], { stile: slim, stick } );
		s.place( timber( s, 'flowers', flowers, 1 ), spot( at( 2 ), 0, 0, - 0.03 ), X, Y );

	},
	railing: ( build, { bench }, seed ) => {

		const s = build.structure( { age: 0.6, damp: 0.1 }, seed ), y = 0.42, z = 0.02;
		s.place( timber( s, 'seat', bench.seat, 1 ), [ 0, y, - 0.16 ], X, Y );
		for ( const e of [ - 0.55, 0.55 ] ) s.place( timber( s, 'leg', bench.rail, 2, 0.4 ), [ e, 0.2, - 0.16 ], Y, X );
		s.place( timber( s, 'low rail', bench.rail, 1, 1.24 ), [ 0, 0.16, - 0.16 ], X, Y );
		for ( let i = 0; i < 13; i ++ ) s.place( timber( s, 'rib', bench.rib, 5 ), [ ( i - 6 ) * 0.103 + jog( s, 0.0015 ), y + 0.02, z - 0.03 ], [ jog( s, 0.01 ), 0, 1 ], Y, { older: jog( s, 0.12 ) } );
		s.place( timber( s, 'top rail', bench.rail, 1, 1.36 ), [ 0, y + 0.02 + 0.475, z - 0.03 + 0.205 ], X, [ 0, 0.8, 0.6 ] );
		s.place( timber( s, 'tie', { ...bench.rail, size: [ 1.3, 0.026, 0.02 ] }, 1, 1.3 ), [ 0, y + 0.02 + 0.2, z - 0.03 + 0.036 ], X, Y );

	},
	woodcarving: ( build, { brace, waist, hanging, stile }, seed ) => {

		const s = build.structure( { age: 0.38, damp: 0.02 }, seed ), y = 0.62;
		s.place( timber( s, 'beam over', { ...stile, size: [ 1.5, 0.1, 0.09 ] }, 1, 1.5 ), [ 0, y + 0.05, - 0.02 ], X, Y );
		s.place( timber( s, 'brace', brace, 1 ), [ - 0.7, y, 0 ], X, Y );
		s.place( timber( s, 'hanging', hanging, 1 ), [ 0.03, y - 0.35, 0.0 ], Y, Z );
		s.place( timber( s, 'waist', waist, 1 ), [ 0.43, y - 0.235, - 0.01 ], X, Y );

	},
	beamends: ( build, { ends }, seed ) => {

		const s = build.structure( { age: 0.45, damp: 0.03 }, seed );
		ends.forEach( ( part, k ) => s.place( timber( s, `beam end ${ k }`, part, 1 ), [ - 0.1 + 0.02 * k, 0.12 + 0.215 * ( 2 - k ), - 0.03 * ( 2 - k ) ], X, Y ) );

	},
	woods: ( build, { boards }, seed ) => {

		const s = build.structure( { age: 0.08, damp: 0 }, seed );
		boards.forEach( ( part, k ) => s.place( timber( s, `board ${ k }`, part, 1 ), [ ( k - 2.5 ) * 0.168, 0.028, jog( s, 0.012 ) ], [ jog( s, 0.02 ), 0.03, - 1 ], Y ) );

	},
};
