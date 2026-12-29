// What is on a long shaft: a spear, a trident, a hammer, a staff that holds a stone, a brush, a whisk, a sceptre, a
// flag, a needle.
//
// The shaft lies along x, its foot behind and its head ahead, and is told by how thick it is along its length: straight,
// swelling, or with the knots of a bamboo. Everything on it is one of three things: a ring somewhere round it, something
// wound over a stretch of it, or what it was made to carry at its head and to end in at its foot.
import { type Colour, type HeldItem as Item, type MadeVec as Vec, type Placed, type Point, type ItemTuft as Tuft, type DrawnStroke as Stroke, crystalOf, doubled, laid, scroll } from '../../../../packages/render/making.ts';
import { sharp } from '../../buildings/Making.ts';
import { braid, joined, silk, silkCord } from '../Looks.ts';
import { type Bladed, bladePieces } from './Blade.ts';
import { type Hung, type Ornament, type Pieces, type Stuff, TAU, filling, inked, put, trailing } from './Kit.ts';

type Wood = Parameters<typeof joined>[ 0 ];
export type Head =
	| { as: 'blade'; blade: Pick<Bladed, 'long' | 'half' | 'thick' | 'edge' | 'ground' | 'along' | 'bends'>; stuff: Stuff; /** a tuft of hair under it */ plume?: Colour }
	| { as: 'prongs'; stuff: Stuff; long: number; count: number; wide: number }
	| { as: 'hoe'; stuff: Stuff; long: number; wide: number }
	| { as: 'hammer'; stuff: Stuff; size: readonly [ long: number, wide: number ]; sides?: number; of?: readonly Ornament[] }
	| { as: 'stone'; stuff: Stuff; claws: Stuff; r: number; cut?: boolean }
	| { as: 'cloud'; stuff: Stuff; wide: number }
	| { as: 'hair'; colours: readonly Colour[]; long: number; r: number; dipped?: Colour; /** it hangs and is not drawn to a point */ loose?: boolean }
	| { as: 'flag'; dye: Colour; border: Colour; size: Point; /** it runs to a point */ pointed?: boolean; of: readonly Ornament[]; stuff: Stuff };
export interface Shafted {
	/** its foot at x = 0 */
	long: number;
	/** of a wood of the catalogue, or a stuff */
	of: Wood | Stuff;
	/** radii at shares of its length */
	line: readonly Point[];
	/** it does not run straight: how far up it bends, at even steps along it, metres */
	bends?: readonly number[];
	/** ornament round it */
	bands?: ReadonlyArray<{ between: Point; of: readonly Ornament[]; times?: number }>;
	/** rings round it: where, how long, how far out */
	rings?: ReadonlyArray<{ at: number; long: number; out: number; stuff: Stuff; of?: readonly Ornament[] }>;
	bound?: { between: Point; dye: Colour; corded?: boolean };
	head?: Head;
	/** what it stands on: so long */
	foot?: { stuff: Stuff; long: number; as: 'spike' | 'cap' };
	hung?: Hung & { at?: number };
	/** where it is held, shares of its length */
	held?: Point;
}

const hair = ( colours: readonly Colour[], more: Partial<Tuft> ): Tuft => ( { surface: 'floss', colours, rough: 0.5, count: 220, thick: 0.0005, tapers: 0.6, ends: [ 0.9, 1 ], loose: 0.12, rows: 9, round: [ [ 0, 0.003 ], [ 1, 0.003 ] ], ...more } );

export function shaftedOf( { long, of, line, bends, bands = [], rings = [], bound, head, foot, hung, held = [ 0.35, 0.55 ] }: Shafted ): Item {

	const r = ( t: number ) => { const i = Math.max( 1, line.findIndex( ( p ) => p[ 0 ] >= t ) ), [ a, b ] = [ line[ i - 1 ], line[ i ] ?? line[ line.length - 1 ] ]; return a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * Math.max( 0, Math.min( 1, ( t - a[ 0 ] ) / ( b[ 0 ] - a[ 0 ] || 1 ) ) ); };
	const up = ( t: number ) => { if ( ! bends ) return 0; const s = Math.max( 0, Math.min( 1, t ) ) * ( bends.length - 1 ), i = Math.min( bends.length - 2, Math.floor( s ) ), k = s - i, e = k * k * ( 3 - 2 * k ); return bends[ i ] * ( 1 - e ) + bends[ i + 1 ] * e; };
	const turned: Point[] = [ [ 0, 0 ], ...sharp( [ 0, 0.85 * line[ 0 ][ 1 ] ] ), ...line.map( ( [ t, w ] ): Point => [ Math.max( 0.0012, Math.min( long - 0.0012, t * long ) ), w ] ), ...sharp( [ long, 0.85 * line[ line.length - 1 ][ 1 ] ] ), [ long, 0 ] ];
	const path = bends && Array.from( { length: 4 * bends.length + 1 }, ( _, k ): Vec => { const t = k / 4 / bends.length; return [ t * long, up( t ), 0 ]; } ), pieces: Pieces = {}, thickest = Math.max( ...line.map( ( p ) => p[ 1 ] ) );
	const form = ( path ? { kind: 'joined', of: [ { form: { kind: 'turned', line: turned }, at: [ - long / 2, 0, 0 ] } ] } : { kind: 'turned', line: turned } ) as Placed[ 'form' ];
	if ( typeof of === 'string' ) pieces.shaft = { by: 'joinery', old: 0.5, ...path && { along: path }, of: joined( of, { size: [ long + 0.01, 2.2 * thickest, 2.2 * thickest ], fine: [ 0.004, Math.max( 0.0006, 0.1 * thickest ) ], form } ) };
	else pieces.shaft = { by: 'forming', ...path && { along: path }, of: { ...of.look, fine: Math.min( of.look.fine, 0.16 * thickest ), form, carved: bands.flatMap( ( { between: [ a, b ], of: list, times = 2 } ) => put( laid( filling( of, list, [ TAU * thickest / times, ( b - a ) * long ] ), { at: [ 0, ( a + b ) / 2 * long - ( path ? long / 2 : 0 ) ] } ), 'carved', 'round', { times } ) ) } };
	rings.forEach( ( { at, long: l, out, stuff, of: list }, k ) => {

		const R = r( at ), o = R + out, half = l / 2, times = Math.max( 1, Math.round( TAU * o / ( 1.6 * l ) ) );
		pieces[ `ring${ k }` ] = { by: 'forming', at: [ at * long, up( at ), 0 ], turn: path ? [ 0, 0, Math.atan2( up( at + 0.02 ) - up( at - 0.02 ), 0.04 * long ) ] : undefined, of: { ...stuff.look, fine: Math.min( stuff.look.fine, list ? 0.00042 : 0.0006 ), form: { kind: 'turned', hollow: true, line: [ ...sharp( [ - half, 0.8 * R ], [ - half, R + 0.7 * out ] ), [ - 0.9 * half, o ], [ - 0.72 * half, R + 0.6 * out ], ...sharp( [ - 0.66 * half, R + 0.75 * out ], [ 0.66 * half, R + 0.75 * out ] ), [ 0.72 * half, R + 0.6 * out ], [ 0.9 * half, o ], ...sharp( [ half, R + 0.7 * out ], [ half, 0.8 * R ] ) ] }, carved: list && put( filling( stuff, list, [ TAU * o / times, 1.2 * half ] ), 'carved', 'round', { times } ) } };

	} );
	if ( bound ) { const [ a, b ] = bound.between, ribbon = bound.corded ? silkCord( bound.dye, 0.0024 ) : braid( bound.dye, 0.0052, 0.001 ), step = bound.corded ? 0.0024 : 0.0048; pieces.bound = { by: 'winding', of: ribbon, on: [ 'shaft' ], round: { from: [ a * long, up( a ), 0 ], to: [ b * long, up( b ), 0 ], up: [ 0, - 1, 0 ], passes: [ { at: 0.5 * step, step, turns: Math.floor( ( b - a ) * long / step ) - 1 } ] } }; }
	if ( foot ) { const R = r( 0 ), { stuff, long: l, as } = foot; pieces.foot = { by: 'forming', of: { ...stuff.look, form: { kind: 'turned', line: as === 'spike' ? [ [ - l, 0 ], [ - 0.98 * l, 0.0012 ], [ - 0.3 * l, 0.95 * R ], ...sharp( [ 0, 1.3 * R ], [ 0.003, 1.42 * R ], [ 0.008, 1.42 * R ], [ 0.01, 1.22 * R ], [ 0.028, 1.2 * R ] ), [ 0.028, 0 ] ] : [ [ - 0.4 * l, 0 ], [ - 0.36 * l, 0.6 * R ], [ - 0.2 * l, 1.15 * R ], ...sharp( [ 0, 1.3 * R ], [ 0.52 * l, 1.24 * R ], [ 0.52 * l, 1.42 * R ], [ 0.6 * l, 1.42 * R ], [ 0.6 * l, 1.15 * R ] ), [ 0.6 * l, 0 ] ] } } }; }
	if ( head ) Object.assign( pieces, headOf( head, long, r( 1 ), up( 1 ), bends ? Math.atan2( up( 1 ) - up( 0.94 ), 0.06 * long ) : 0 ) );
	if ( hung ) { const at = hung.at ?? 0.012, x = at * long; Object.assign( pieces, { knot: { by: 'laying', of: silkCord( hung.dye, hung.thick ?? 0.0016 ), line: Array.from( { length: 15 }, ( _, k ): Vec => { const a = TAU * k / 14; return [ x, up( at ) - 1.16 * r( at ) * Math.cos( a ), 1.16 * r( at ) * Math.sin( a ) ]; } ) } } satisfies Pieces, trailing( 'tassel', hung, [ x, up( at ) - r( at ), 0 ], at > 0.5 ? - 0.5 : Math.PI + 0.5, - thickest ) ); }
	return { pieces, down: head?.as === 'cloud' ? [ 0, - 1, 0 ] : [ 0, 0, - 1 ], grips: { hand: { from: [ held[ 0 ] * long, up( held[ 0 ] ), 0 ], to: [ held[ 1 ] * long, up( held[ 1 ] ), 0 ], palm: [ 0, 1, 0 ], worn: 0.2 } } };

}

/** What it carries, its root at the end of the shaft. */
function headOf( n: Head, x: number, r: number, y: number, lean: number ): Pieces {

	const socket = ( stuff: Stuff, l: number, to: number ): Placed => ( { form: { kind: 'turned', line: [ [ - 0.55 * l, 0 ], ...sharp( [ - 0.55 * l, 1.18 * r ], [ - 0.5 * l, 1.45 * r ], [ - 0.4 * l, 1.45 * r ], [ - 0.36 * l, 1.24 * r ] ), [ 0.1 * l, 1.2 * r ], [ 0.3 * l, 0.8 * r + 0.3 * to ], [ 0.45 * l, to ], [ 0.45 * l, 0 ] ] }, soft: stuff.up } );
	const moved = ( pieces: Pieces, by: number ): Pieces => Object.fromEntries( Object.entries( pieces ).map( ( [ k, p ] ) => { const shift = ( q: Vec ): Vec => [ q[ 0 ] + by, q[ 1 ], q[ 2 ] ]; return [ `head${ k }`, { ...p, ...p.by === 'tracing' && { onto: p.onto?.map( ( o ) => `head${ o }` ) }, ...p.times ? { times: p.times.map( ( t ) => ( { ...t, at: shift( t.at as Vec ) } ) ) } : { at: shift( ( p.at ?? [ 0, 0, 0 ] ) as Vec ) } } ]; } ) );
	switch ( n.as ) {

		case 'blade': {

			const l = Math.max( 0.05, 7 * r ), root = n.blade.half[ 0 ][ 1 ];
			return {
				...moved( bladePieces( { ...n.blade, stuff: n.stuff }, - 0.01 ).pieces, x + 0.42 * l ), socket: { by: 'forming', at: [ x, 0, 0 ], of: { ...n.stuff.look, form: { kind: 'joined', of: [ socket( n.stuff, l, Math.min( root, 0.9 * r ) ) ] } } },
				...n.plume && { plume: { by: 'tufting', up: [ 0, 0, 1 ], of: hair( [ n.plume, n.plume.map( ( c ) => 0.7 * c ) as unknown as Colour ], { count: 420, thick: 0.0007, loose: 0.34, round: [ [ 0, 1.6 * r ], [ 0.25, 2.6 * r ], [ 0.7, 3 * r ], [ 1, 2.6 * r ] ], ends: [ 0.7, 1 ], rows: 8, flat: 0.7 } ), line: [ [ x - 0.2 * l, 0, 0 ], [ x - 0.2 * l - 0.03, - 0.003, - 0.2 * r ], [ x - 0.2 * l - 0.075, - 0.012, - 0.7 * r ] ] } },
			};

		}
		case 'prongs': {

			const { stuff, long, count, wide } = n, l = Math.max( 0.05, 6 * r ), tine = ( t: number ): Placed => { const o = t * wide / 2, e = Math.abs( t ) * 0.14 * long; return { form: { kind: 'limb', flat: 1.5, line: ( Math.abs( t ) < 0.01 ? [ [ 0, 0, 0.0065 ], [ 0.3, 0, 0.0058 ], [ 0.72, 0, 0.0048 ], [ 0.86, 0, 0.0072 ], [ 1, 0, 0.0006 ] ] : [ [ 0, 0, 0.006 ], [ 0.09, 0.62 * o, 0.0058 ], [ 0.26, 1.04 * o, 0.0054 ], [ 0.62, o, 0.0046 ], [ 0.8, 0.97 * o, 0.0068 ], [ 0.97 - e / long, 0.95 * o, 0.0006 ] ] ).map( ( [ a, b, w ] ) => [ a * long + 0.3 * l, b, 0, w ] as const ) } }; };
			return { head: { by: 'forming', at: [ x, 0, 0 ], of: { ...stuff.look, form: { kind: 'joined', soft: 0.003, of: [ socket( stuff, l, 0.0075 ), ...Array.from( { length: count }, ( _, k ) => tine( count > 1 ? 2 * k / ( count - 1 ) - 1 : 0 ) ) ] } } } };

		}
		case 'hoe': {

			// ( a blade that looks back at whoever draws it, on a neck that comes over the shaft's end )
			const { stuff, long, wide } = n, l = Math.max( 0.05, 5 * r ), bend: Placed = { form: { kind: 'limb', line: [ [ - 0.1 * l, 0, 0, 1.2 * r ], [ 0.5 * l, 0.004, 0, 0.9 * r ], [ 0.74 * l, - 0.1 * long, 0, 0.62 * r ], [ 0.62 * l, - 0.4 * long, 0, 0.42 * r ] ] }, soft: 0.004 };
			return { head: { by: 'forming', at: [ x, 0, 0 ], of: { ...stuff.look, form: { kind: 'joined', soft: 0.003, of: [ socket( stuff, l, r ), bend, { form: { kind: 'lofted', side: [ 0, 0, 1 ], square: 3.4, ends: [ 'round', 'cut' ], line: [ [ 0.68 * l, - 0.24 * long, 0, 0.2 * wide, 0.0045, 0.0045 ], [ 0.62 * l, - 0.42 * long, 0, 0.36 * wide, 0.0042, 0.0042 ], [ 0.52 * l, - 0.7 * long, 0, 0.45 * wide, 0.003, 0.003 ], [ 0.38 * l, - long, 0, 0.5 * wide, 0.0008, 0.0008 ] ] } } ] } } } };

		}
		case 'hammer': {

			// ( a block across the shaft, drawn in at its waist, its two faces a little domed )
			const { stuff, size: [ long, wide ], sides = 8, of = [] } = n, h = long / 2, w = wide / 2, q = 1 / Math.cos( Math.PI / sides ), section = Array.from( { length: sides }, ( _, k ): Point => [ q * Math.cos( TAU * ( k + 0.5 ) / sides ), q * Math.sin( TAU * ( k + 0.5 ) / sides ) ] );
			return { head: { by: 'forming', at: [ x, 0, 0 ], turn: [ 0, 0, Math.PI / 2 ], of: { ...stuff.look, form: { kind: 'joined', soft: 0.002, of: [ { form: { kind: 'turned', section, line: [ [ - h, 0 ], [ - 0.985 * h, 0.7 * w ], ...sharp( [ - 0.94 * h, 0.95 * w ], [ - 0.9 * h, w ], [ - 0.62 * h, w ] ), ...sharp( [ - 0.55 * h, 0.8 * w ], [ 0.55 * h, 0.8 * w ] ), ...sharp( [ 0.62 * h, w ], [ 0.9 * h, w ], [ 0.94 * h, 0.95 * w ] ), [ 0.985 * h, 0.7 * w ], [ h, 0 ] ] }, carved: put( filling( stuff, of, [ TAU * 0.8 * w / 4, 0.98 * h ] ), 'carved', 'round', { times: 4 } ) }, { form: { kind: 'turned', line: [ [ - 0.95 * w, 0 ], ...sharp( [ - 0.95 * w, 1.3 * r ], [ - 1.7 * w, 1.3 * r ] ), [ - 1.7 * w, 0 ] ].map( ( [ a, b ] ): Point => [ - a, b ] ).reverse() }, turn: [ 0, 0, Math.PI / 2 ] } ] } } } };

		}
		case 'stone': {

			const { stuff, claws, r: R, cut } = n, l = Math.max( 0.04, 5 * r ), mid = 0.3 * l + 0.86 * R;
			return {
				claws: { by: 'forming', at: [ x, y, 0 ], turn: [ 0, 0, lean ], of: { ...claws.look, form: { kind: 'joined', soft: 0.0025, of: [ socket( claws, l, 1.25 * r ), ...[ 0, 1, 2, 3 ].map( ( k ): Placed => ( { turn: [ TAU * ( k + 0.5 ) / 4, 0, 0 ], form: { kind: 'limb', flat: 1.2, line: ( [ [ - 1, 0.35, 0.2 ], [ - 0.72, 0.86, 0.17 ], [ - 0.1, 1.1, 0.14 ], [ 0.5, 0.96, 0.11 ], [ 0.86, 0.6, 0.05 ] ] as const ).map( ( [ a, b, w ] ) => [ mid + a * R, 0, b * R, w * R ] as const ) } } ) ) ] } } },
				stone: { by: 'forming', at: [ x + mid * Math.cos( lean ) - ( cut ? 0.4 * R : 0 ), y + mid * Math.sin( lean ), 0 ], turn: [ 0, 0, lean ], of: { ...stuff.look, form: cut ? crystalOf( { long: 1.5 * R, thick: 1.9 * R, both: true, uneven: 0.4, steep: 1.2 }, 5 ) : { kind: 'ball', size: [ 2 * R, 2 * R, 2 * R ] } } },
			};

		}
		case 'cloud': {

			// ( a head like a cloud, that looks at whoever holds it )
			const { stuff, wide } = n, half: Point[] = [ ...sharp( [ 0, - 0.34 ] ), [ 0.12, - 0.42 ], [ 0.34, - 0.42 ], [ 0.52, - 0.26 ], [ 0.52, - 0.04 ], ...sharp( [ 0.4, 0.07 ] ), [ 0.42, 0.22 ], [ 0.32, 0.4 ], [ 0.14, 0.5 ], [ 0, 0.52 ] ], whole = [ ...half, ...half.slice( 2, - 1 ).map( ( [ a, b ] ): Point => [ - a, b ] ).reverse() ];
			// ( its rim, and three curls that roll into its lobes )
			const face: Stroke[] = [ { line: [ ...whole, whole[ 0 ] ].map( ( [ a, b ] ): Point => [ 0.86 * a * wide, ( 0.86 * b + 0.005 ) * wide ] ), wide: 0.016 * wide, high: 1.3 * stuff.up }, ...doubled( [ { line: scroll( 0.26 * wide, - 0.19 * wide, 0.14 * wide, 0.02 * wide, - 1.9, 1.6 ), wide: [ 0.018 * wide, 0.014 * wide, 0.022 * wide ], high: 1.5 * stuff.up } ] ), ...doubled( [ { line: [ [ 0, - 0.06 * wide ], [ 0.17 * wide, 0.04 * wide ], ...scroll( 0.15 * wide, 0.22 * wide, 0.1 * wide, 0.02 * wide, 0.1, 1.2 ) ], wide: 0.015 * wide, high: 1.5 * stuff.up } ] ) ];
			return { head: { by: 'forming', at: [ x + 0.3 * wide * Math.cos( lean ), y + 0.3 * wide * Math.sin( lean ), 0 ], turn: [ - Math.PI / 2, 0, lean ], of: { ...stuff.look, edge: 0.0022, form: { kind: 'sawn', line: whole.map( ( [ a, b ] ): Point => [ b * wide, - a * wide ] ), thick: 0.17 * wide }, carved: [ { on: 'front', of: laid( face, { turn: - Math.PI / 2 } ) }, { on: 'back', of: laid( face, { turn: Math.PI / 2 } ) } ] } } };

		}
		case 'hair': {

			const { colours, long, r: R, dipped, loose } = n, tuft = loose ? hair( colours, { count: 700, thick: 0.0006, loose: 0.3, ends: [ 0.86, 1 ], rows: 14, tapers: 0.5, flat: 0.55, round: [ [ 0, 0.55 * R ], [ 0.12, R ], [ 0.6, 1.3 * R ], [ 1, 1.5 * R ] ] } ) : hair( colours, { count: 260, thick: 0.00034, loose: 0.08, round: [ [ 0, 0.86 * R ], [ 0.3, R ], [ 0.62, 0.72 * R ], [ 0.86, 0.3 * R ], [ 1, 0.05 * R ] ], ...dipped && { dipped: { colour: dipped, from: 0.42, fades: 0.12 } } } );
			return { hair: { by: 'tufting', up: [ 0, 0, 1 ], of: tuft, line: loose ? [ [ x - 0.004, y, 0 ], [ x + 0.12 * long, y - 0.02 * long, - 0.2 * r ], [ x + 0.4 * long, y - 0.12 * long, - 0.6 * r ], [ x + 0.72 * long, y - 0.18 * long, - 0.6 * r ], [ x + long, y - 0.14 * long, - 0.6 * r ] ] : [ [ x - 0.002, y, 0 ], [ x + 0.5 * long, y, 0 ], [ x + long, y - 0.02 * long, 0 ] ] } };

		}
		case 'flag': return flagOf( n, x, r );

	}

}

/** Silk that flies from a staff, its upper corner at the staff's head: sewn, and embroidered so that it is read from both sides. */
function flagOf( { dye, border, size: [ long, tall ], pointed = false, of, stuff }: Extract<Head, { as: 'flag' }>, x: number, r: number ): Pieces {

	const N = 13, top = x - 0.012, low = top - tall, tip = pointed ? 0.02 : tall, hang = ( f: number ): Vec => [ 0, - ( r + 0.001 + 0.99 * long * f ), 0.05 * long * f * Math.sin( 4.6 * f ) ], edge = ( a: number, b: number ): Vec[] => Array.from( { length: N }, ( _, i ) => { const f = i / ( N - 1 ), [ p, q, z ] = hang( f ); return [ a + ( b - a ) * f + p, q, z ]; } );
	// ( the cut is told with x away from the staff and y up it, and starts where it is to hang: from a square a pointed one would shrink into folds )
	const mid = low + tall / 2, box: Point = pointed ? [ 0.36 * long, 0.42 * tall ] : [ 0.66 * long, 0.66 * tall ], sign = laid( inked( stuff, filling( stuff, of, box ) ), { at: [ pointed ? 0.27 * long : 0.5 * long, 0 ] } );
	// ( its border of narrow strips side by side, which go along with every fold of the silk )
	const wide = 0.055 * Math.min( long, tall ) + 0.003, rows = Math.ceil( wide / 0.0025 ), strip = wide / rows, hem: Stroke[] = Array.from( { length: rows }, ( _, k ) => ( k + 0.5 ) * strip ).flatMap( ( q ): Stroke[] => ( [ [ [ 0, - tall / 2 + q ], [ long, - tip / 2 + q ] ], [ [ 0, tall / 2 - q ], [ long, tip / 2 - q ] ], ...pointed ? [] : [ [ [ long - q, - tall / 2 ], [ long - q, tall / 2 ] ] ] ] as unknown as Point[][] ).map( ( line ) => ( { line, straight: true, wide: 0.56 * strip, high: 0.0003, swell: 'flat' } ) ) );
	return {
		silk: { by: 'sewing', of: {
			of: silk( dye, 0.0006, { fine: 0.0026 } ), weight: 0.12, stiff: 0.05, fills: { air: 0 }, seams: [], net: 0.006,
			pieces: { field: { foot: [ [ 0, - tall / 2 ], [ long, - tip / 2 ] ], right: [ [ long, - tip / 2 ], [ long, tip / 2 ] ], head: [ [ 0, tall / 2 ], [ long, tip / 2 ] ], left: [ [ 0, - tall / 2 ], [ 0, tall / 2 ] ], starts: { along: 'across', line: edge( mid, mid ), other: [ 1, 0, 0 ] } } },
			held: [ { edge: [ 'field', 'left', 0, 1 ], line: [ [ low, - r - 0.001, 0 ], [ top, - r - 0.001, 0 ] ] }, { edge: [ 'field', 'foot', 0, 1 ], line: edge( low, mid - tip / 2 ) }, { edge: [ 'field', 'head', 0, 1 ], line: edge( top, mid + tip / 2 ) } ],
		} },
		sleeve: { by: 'laying', of: { ...braid( border, 4 * r, 0.0013 ), section: ( [ [ - 1.25, - 1.1 ], [ 0.8, - 1.25 ], [ 1.7, - 0.24 ], [ 1.7, 0.24 ], [ 0.8, 1.25 ], [ - 1.25, 1.1 ] ] as const ).map( ( [ a, b ] ): Point => [ a * r, b * r ] ) }, line: [ [ low - 0.001, 0, 0 ], [ top + 0.001, 0, 0 ] ], out: [ 0, 0, 1 ] },
		...Object.fromEntries( [ false, true ].map( ( behind ) => [ `hem${ behind ? 'Behind' : '' }`, { by: 'tracing', of: { surface: 'dyedSilk', colours: [ border ], rough: 0.6, high: 0.0003, fine: 0.0024 }, on: 'silk', behind, strokes: laid( hem, { at: [ 0, 0 ], flip: behind } ) } as const ] ) ),
		...Object.fromEntries( [ false, true ].map( ( behind ) => [ `gold${ behind ? 'Behind' : '' }`, { by: 'tracing', of: stuff.ink, on: 'silk', behind, strokes: behind ? laid( sign, { flip: true } ) : sign } as const ] ) ),
	};

}
