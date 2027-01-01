// A blade on a hilt: swords and sabres of every breadth, daggers, small knives that are thrown.
//
// It lies along x, its hand behind 0 and its point ahead. A blade is told by half its width at shares of its length, by
// how it is ground, and by what its smith left on it; the rest are fittings, each of a few forms: a guard, a grip with
// its rings and what is wound between them, a pommel, a tassel, and a sheath it slides out of.
import { type Colour, type DrawnStroke as Stroke, type Form, type HeldItem as Item, type MadeVec as Vec, type Placed, type Point, hooks, laid, mask, sealOf } from '../../../../packages/render/making.ts';
import { sharp } from '../../buildings/Making.ts';
import { FLAT, braid, silkCord } from '../Looks.ts';
import { type By, type Hung, type Ornament, type Outline, type Pieces, type Stuff, TAU, filling, inked, outlineOf, put, trailing, twice } from './Kit.ts';

export interface Bladed {
	stuff: Stuff;
	long: number;
	/** half its width at shares of its length, from the guard to the point */
	half: readonly Point[];
	thick: number;
	/** `double`: a ridge down its middle and two edges; `single`: one edge, below, and a back; how broad the ground part is, a share of its width there */
	edge?: 'double' | 'single';
	ground?: number;
	keen?: number;
	/** it bends up toward its point by so much, a share of its length */
	bends?: number;
	/** what runs along it, over which shares of its length */
	along?: ReadonlyArray<{ of: readonly Ornament[]; between: Point; /** how much of its width */ wide?: number; by?: By }>;
	/** so many seal signs in gold behind the guard, in two columns */
	signs?: { count: number; first: number };
	guard?: { as: 'horns' | 'cloud' | 'disc' | 'beast'; wide: number; stuff?: Stuff; outline?: Outline };
	grip: { long: number; thick: number; stuff?: Stuff; rings?: number; bound?: Colour; /** wound crosswise, as a cord, and not as a band */ corded?: boolean; carved?: readonly Ornament[] };
	pommel?: { as: 'disc' | 'ring' | 'bud' | 'cloud' | 'cap'; stuff?: Stuff; size?: number };
	hung?: Hung;
	sheath?: { stuff: Stuff; fitted: Stuff; of?: readonly Ornament[]; by?: By; bands?: readonly number[] };
}

const UP = Math.PI / 2, mirror = ( line: readonly Point[] ): Point[] => line.map( ( [ x, y ] ): Point => [ x, - y ] );
/** Half of a guard's outline, from its middle ahead round to its middle behind, for half a width of 1. */
const GUARDS: Record<'horns' | 'cloud' | 'beast', readonly Point[]> = {
	horns: [ ...sharp( [ - 0.42, 0 ] ), [ - 0.42, 0.42 ], [ - 0.38, 0.72 ], ...sharp( [ - 0.25, 1 ], [ 0.04, 1 ] ), [ 0.06, 0.7 ], [ 0.11, 0.37 ], ...sharp( [ 0.27, 0 ] ) ],
	cloud: [ ...sharp( [ - 0.3, 0 ] ), [ - 0.3, 0.3 ], [ - 0.22, 0.52 ], [ - 0.3, 0.68 ], [ - 0.24, 0.9 ], [ - 0.02, 1 ], [ 0.2, 0.92 ], [ 0.27, 0.72 ], ...sharp( [ 0.16, 0.56 ] ), [ 0.2, 0.4 ], [ 0.16, 0.2 ], ...sharp( [ 0.3, 0 ] ) ],
	beast: [ ...sharp( [ - 0.46, 0 ] ), [ - 0.44, 0.34 ], ...sharp( [ - 0.3, 0.6 ] ), [ - 0.12, 0.84 ], [ 0.16, 1 ], ...sharp( [ 0.4, 0.98 ] ), [ 0.22, 0.78 ], [ 0.16, 0.52 ], ...sharp( [ 0.24, 0.34 ] ), [ 0.42, 0.2 ], ...sharp( [ 0.5, 0 ] ) ],
};
const both = ( x: number, off: number ) => [ 1, - 1 ].map( ( s ) => ( { at: [ x, 0, s * off ] as Vec, turn: ( s > 0 ? [ 0, 0, 0 ] : [ Math.PI, 0, 0 ] ) as Vec } ) );

/** A blade by itself, its root at `root`: for a sword, for the head of a spear. */
export function bladePieces( { stuff, long, half, thick, edge = 'double', ground = 0.92, keen = 0.0004, bends = 0, along = [], signs }: Pick<Bladed, 'stuff' | 'long' | 'half' | 'thick' | 'edge' | 'ground' | 'keen' | 'bends' | 'along' | 'signs'>, root = - 0.006 ): { pieces: Pieces; at: ( x: number ) => number } {

	const side: Point[] = [ [ root, half[ 0 ][ 1 ] ], ...half.map( ( [ t, w ] ): Point => [ t * long, w ] ) ], tip: Point = [ long, 0 ], at = ( x: number ) => { const i = Math.max( 1, side.findIndex( ( p ) => p[ 0 ] > x ) ), [ a, b ] = [ side[ i - 1 ], side[ i ] ?? tip ]; return a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * Math.max( 0, Math.min( 1, ( x - a[ 0 ] ) / ( b[ 0 ] - a[ 0 ] || 1 ) ) ); };
	const last = side[ side.length - 1 ], blunt = last[ 1 ] > 0.25 * half[ 0 ][ 1 ] && last[ 0 ] > 0.985 * long, lower = mirror( side ), broad = Math.max( ...half.map( ( p ) => p[ 1 ] ) ), end = blunt ? [] : sharp( tip );
	// ( one with a back is as straight there as its edge is full: what a double one has above, it has below )
	const top = edge === 'single' ? side.map( ( [ x, y ], i ): Point => [ x, i < side.length - 2 ? half[ 0 ][ 1 ] : y ] ) : side;
	const form: Form = { kind: 'blade', line: [ ...sharp( lower[ 0 ] ), ...lower.slice( 1 ), ...end, ...top.slice( 1 ).reverse(), ...sharp( top[ 0 ] ) ], thick, thins: 0.3, round: edge === 'single' ? 0.2 * thick : undefined, edge: { line: edge === 'single' ? [ ...lower, ...blunt ? [] : [ tip ] ] : [ ...lower, ...blunt ? [] : [ tip ], ...[ ...side ].reverse() ], wide: ground * ( edge === 'single' ? 1.1 : 1 ) * broad, as: 'flat', keen } };
	const path = bends ? Array.from( { length: 9 }, ( _, k ): Vec => { const t = k / 8, x = root + ( long - root ) * t; return [ x, bends * long * t * t, 0 ]; } ) : undefined, middle = ( root + long ) / 2;
	const bands = along.map( ( { of, between: [ a, b ], wide = 0.7, by = 'drawn' } ) => ( { by, x: ( a + b ) / 2 * long, strokes: filling( stuff, of, [ ( b - a ) * long, 2 * wide * at( ( a + b ) / 2 * long ) ] ) } ) );
	const written = signs && Array.from( { length: signs.count }, ( _, k ) => laid( sealOf( signs.first + k, { size: [ 0.42 * broad, 0.66 * broad ], wide: 0.024 * broad, look: FLAT } ), { at: [ broad * ( 0.7 + 0.82 * Math.floor( k / 2 ) ), ( k % 2 ? - 0.33 : 0.33 ) * broad ], turn: - UP } ) ).flat();
	return { at, pieces: {
		blade: { by: 'forming', ...path && { along: path }, of: { ...stuff.look, edge: 0.0003, form: path ? { kind: 'joined', of: [ { form, at: [ - middle, 0, 0 ] } ] } : form, carved: bands.filter( ( b ) => b.by !== 'drawn' ).flatMap( ( b ) => ( [ 'front', 'back' ] as const ).flatMap( ( on ) => put( laid( b.strokes, { at: [ ( on === 'front' ? 1 : - 1 ) * ( b.x - ( path ? middle : 0 ) ), 0 ], flip: on === 'back' } ), b.by, on ) ) ) } },
		...Object.fromEntries( bands.map( ( b, k ) => [ b, k ] as const ).filter( ( [ b ] ) => b.by === 'drawn' ).map( ( [ b, k ] ) => [ `along${ k }`, { by: 'tracing', of: stuff.ink, strokes: inked( stuff, b.strokes ), onto: [ 'blade' ], times: both( b.x, 3 * thick ) } as const ] ) ),
		...written && { signs: { by: 'tracing', of: { ...stuff.ink, surface: 'gilt', colours: [ [ 0.88, 0.56, 0.2 ] ], rough: 0.3, fine: 0.0005, high: 0.00008 }, strokes: written, onto: [ 'blade' ], times: both( 0, 3 * thick ) } },
	} };

}

/** A grip that lies behind `from`: turned, with its rings, bound between them; `narrows`: it runs on over what it holds till it is so thin. */
export function gripPieces( { long, thick: r, stuff, rings = 0, bound, corded, carved = [] }: Bladed[ 'grip' ] & { stuff: Stuff }, from = - 0.008, tail: readonly Point[] = [], narrows?: number ): Pieces {

	const end = from - long, at = Array.from( { length: rings }, ( _, k ) => from - long * ( k + 1 ) / ( rings + 1 ) ), hoop = ( x: number ): Point[] => [ ...sharp( [ x - 0.0042, r ], [ x - 0.0042, 1.38 * r ] ), [ x - 0.002, 1.48 * r ], [ x, 1.37 * r ], [ x + 0.002, 1.48 * r ], ...sharp( [ x + 0.0042, 1.38 * r ], [ x + 0.0042, r ] ) ];
	const line: Point[] = [ ...tail.length ? tail : [ [ end, 0 ] as Point, ...sharp( [ end, r ] ) ], ...[ ...at ].reverse().flatMap( hoop ), ...narrows ? [ ...sharp( [ from - 0.004, r ], [ from - 0.004, 1.2 * r ], [ from - 0.001, 1.2 * r ] ), [ from + 0.4 * r, 1.05 * r ], [ from + 1.6 * r, narrows ], [ from + 1.6 * r, 0 ] ] as Point[] : [ [ from - 0.012, r ], [ from, 1.04 * r ], [ from, 0 ] ] as Point[] ], between = [ from, ...at, end ].flatMap( ( x, k, all ): Array<readonly [ number, number ]> => k ? [ [ x + ( k === all.length - 1 ? 0.0015 : 0.0048 ), all[ k - 1 ] - ( k === 1 ? 0.0055 : 0.0048 ) ] ] : [] );
	const ribbon = bound && ( corded ? silkCord( bound, 0.0021 ) : braid( bound, 0.0042, 0.0009 ) ), step = corded ? 0.0021 : 0.0039;
	return {
		grip: { by: 'forming', of: { ...stuff.look, edge: 0.0003, fine: Math.min( 0.0006, stuff.look.fine ), form: { kind: 'turned', line }, carved: carved.length ? put( between.flatMap( ( [ a, b ] ) => laid( filling( stuff, carved, [ TAU * r / 2, b - a ] ), { at: [ 0, ( a + b ) / 2 ] } ) ), 'carved', 'round', { times: 2 } ) : rings ? put( at.flatMap( ( x ) => laid( hooks( { wide: 0.02, high: 0.0062, up: 0.0004, line: 0.00025 }, 1 ), { at: [ 0, x ] } ) ), 'carved', 'round', { times: Math.max( 3, Math.round( TAU * 1.4 * r / 0.0145 ) ) } ) : undefined } },
		...ribbon && Object.fromEntries( between.map( ( [ a, b ], k ) => [ `bound${ k }`, { by: 'winding', of: ribbon, on: [ 'grip' ], round: { from: [ b, 0, 0 ], to: [ a, 0, 0 ], up: [ 0, - 1, 0 ], passes: [ { at: 0.5 * step, step, turns: Math.max( 1, Math.floor( ( b - a - 0.4 * step ) / step ) ) } ] } } as const ] ) ),
	};

}

/** What a grip ends in: its line from the very end up to the grip, turned. */
function tailOf( as: 'disc' | 'bud' | 'cap', end: number, r: number, size: number ): Point[] {

	const s = size, x = ( u: number ) => end - s * u;
	if ( as === 'cap' ) return [ [ x( 0.5 ), 0 ], ...sharp( [ x( 0.5 ), 0.9 * s ] ), [ x( 0.4 ), 1.05 * s ], [ x( 0.1 ), 1.05 * s ], ...sharp( [ x( 0 ), 0.95 * s ], [ x( 0 ), r ] ) ];
	if ( as === 'bud' ) return [ [ x( 2 ), 0 ], [ x( 1.96 ), 0.1 * s ], [ x( 1.7 ), 0.5 * s ], [ x( 1.25 ), 1 * s ], [ x( 0.8 ), 1.02 * s ], [ x( 0.42 ), 0.62 * s ], ...sharp( [ x( 0.3 ), 0.6 * s ], [ x( 0.3 ), 0.95 * s ], [ x( 0.05 ), 0.95 * s ], [ x( 0.05 ), r ] ) ];
	const rings = [ 0.13, 0.245, 0.36, 0.47, 0.585, 0.7 ].flatMap( ( q ): Point[] => [ [ x( 0.76 ), ( q - 0.033 ) * s ], [ x( 0.81 ), q * s ], [ x( 0.76 ), ( q + 0.033 ) * s ] ] );
	return [ [ x( 0.76 ), 0 ], ...rings, ...sharp( [ x( 0.76 ), 0.78 * s ], [ x( 0.83 ), 0.84 * s ], [ x( 0.83 ), 0.97 * s ] ), [ x( 0.76 ), s ], ...sharp( [ x( 0.69 ), 0.98 * s ] ), [ x( 0.54 ), 0.68 * s ], [ x( 0.3 ), 0.48 * s ], [ x( 0 ), r ] ];

}

export function bladedOf( n: Bladed ): Item {

	const { stuff, long, half, thick, guard, grip, pommel, hung, sheath } = n, made = grip.stuff ?? stuff, { pieces: blade, at } = bladePieces( n ), root = Math.max( half[ 0 ][ 1 ], 0.6 * at( 0.5 * long ) );
	const g = guard?.stuff ?? made, from = guard ? - 0.3 * Math.min( guard.wide, 0.03 ) : 0, end = from - grip.long, as = pommel?.as, size = pommel?.size ?? ( as === 'ring' ? 0.021 : as === 'disc' ? 0.0212 : 1.3 * grip.thick ), own = pommel?.stuff, pieces: Pieces = { ...blade };
	const turned = as === 'disc' || as === 'bud' || as === 'cap' ? tailOf( as, end, own ? 0 : grip.thick, size ) : [];
	// ( without a guard a collar runs down onto the blade )
	Object.assign( pieces, gripPieces( { ...grip, stuff: made }, from, own ? [] : turned, guard ? undefined : 0.62 * thick ) );
	if ( own && turned.length ) pieces.pommel = { by: 'forming', of: { ...own.look, form: { kind: 'turned', line: [ ...turned, [ end + 0.0002, 0 ] ] } } };
	// ( a ring at its end, as the straight swords had them that were worn for five hundred years )
	if ( as === 'ring' ) pieces.pommel = { by: 'forming', of: { ...( own ?? made ).look, form: { kind: 'joined', soft: 0.002, of: [ { form: { kind: 'limb', line: Array.from( { length: 33 }, ( _, k ) => { const a = Math.PI + TAU * k / 32; return [ end - size + 0.0015 - 0.86 * size * Math.cos( a ), size * Math.sin( a ), 0, 0.19 * size ] as const; } ) } }, { form: { kind: 'turned', line: [ [ end - 0.003, 0 ], ...sharp( [ end - 0.003, 1.25 * grip.thick ], [ end + 0.007, 1.2 * grip.thick ] ), [ end + 0.007, 0 ] ] } } ] } } };
	if ( as === 'cloud' ) { const s = 1.5 * size, half_: Point[] = [ ...sharp( [ 0.1, 0.42 ] ), [ - 0.2, 0.62 ], [ - 0.5, 1 ], [ - 0.95, 1.08 ], [ - 1.2, 0.8 ], ...sharp( [ - 1.12, 0.52 ] ), [ - 1.42, 0.5 ], ...sharp( [ - 1.66, 0 ] ) ].map( ( [ x, y ] ): Point => [ end + s * x, s * y ] ); pieces.pommel = { by: 'forming', of: { ...( own ?? made ).look, form: { kind: 'sawn', line: [ ...half_, ...mirror( half_.slice( 0, - 2 ) ).reverse() ], thick: 1.5 * grip.thick }, carved: ( [ 'front', 'back' ] as const ).map( ( on ) => ( { on, of: [ { line: [ ...half_, ...mirror( half_.slice( 0, - 2 ) ).reverse() ].map( ( [ x, y ] ): Point => { const q: Point = [ end - 0.7 * s + 0.8 * ( x - end + 0.7 * s ), 0.8 * y ]; return on === 'front' ? q : [ - q[ 0 ], q[ 1 ] ]; } ), wide: 0.05 * s, high: 0.05 * s, swell: 'round' as const } ] } ) ) } }; }
	if ( guard ) {

		const { as: kind, wide, outline } = guard, deep = 2.6 * thick, w = wide / 2;
		if ( kind === 'disc' ) pieces.guard = { by: 'forming', of: { ...g.look, form: { kind: 'turned', section: outline && outlineOf( outline ), line: [ [ from, 0 ], ...sharp( [ from, 0.5 * w ] ), [ 0.5 * from - 0.001, 0.62 * w ], ...twice( [ 0.5 * from - 0.0018, w ], [ 0.5 * from + 0.0018, w ] ), [ 0.5 * from + 0.001, 0.62 * w ], ...sharp( [ 0.0015, 0.55 * w ] ), [ 0.0015, 0 ] ] }, carved: put( [ ...Array.from( { length: 8 }, ( _, k ) => laid( filling( g, [ 'hooks' ], [ TAU * 0.8 * w / 8, 0.3 * w ] ), { at: [ 0.8 * w * Math.sin( TAU * k / 8 ), 0.8 * w * Math.cos( TAU * k / 8 ) ], turn: - TAU * k / 8 } ) ).flat() ], 'carved', 'far' ) } };
		else {

			const line = GUARDS[ kind ].map( ( [ x, y ] ): Point => [ x * w, y * w ] ), face: Stroke[] = kind === 'cloud' ? [ 1, - 1 ].flatMap( ( s ) => laid( filling( g, [ { as: 'coil' } ], [ 0.62 * w, 0.42 * w ] ), { at: [ 0, s * 0.7 * w ] } ) ) : mask( { wide: 1.78 * w, high: ( kind === 'beast' ? 0.62 : 0.4 ) * w, up: 0.021 * w, line: 0.0092 * w } ), mid = kind === 'cloud' ? 0 : ( kind === 'beast' ? - 0.06 : - 0.17 ) * w;
			pieces.guard = { by: 'forming', of: { ...g.look, fine: Math.min( g.look.fine, 0.00045 ), edge: 0.0007, form: { kind: 'sawn', line: [ ...line, ...mirror( line.slice( 1, - 2 ) ).reverse() ], thick: Math.max( deep, 0.02 ) }, carved: [ { on: 'front', of: laid( face, { turn: - UP, at: [ mid, 0 ] } ) }, { on: 'back', of: laid( face, { turn: UP, at: [ - mid, 0 ] } ) } ] } };

		}

	}
	// ( with a round guard it lies on that and on its point, and what hangs from its other end hangs lower )
	const tilt = guard?.as === 'disc' ? guard.wide / 2 / long : 0, low = tilt ? - tilt * ( long + grip.long + 0.05 ) : - Math.max( root * 0.12, thick / 2, sheath ? 0.8 * thick + 0.002 : 0 );
	if ( hung ) {

		const x = as === 'ring' ? end - 1.8 * size : as === 'cloud' ? end - 1.4 * size : end + 0.004, r = as === 'ring' || as === 'cloud' ? 0 : 1.05 * grip.thick;
		if ( r ) pieces.knot = { by: 'laying', of: silkCord( hung.dye, hung.thick ?? 0.0017 ), line: Array.from( { length: 15 }, ( _, k ): Vec => { const a = k / 14 * TAU; return [ x, - 1.12 * r * Math.cos( a ), 1.12 * r * Math.sin( a ) ]; } ) };
		Object.assign( pieces, trailing( 'tassel', { long: 0.1, ...hung }, [ x, - r, 0 ], Math.PI + 0.42, Math.min( low, - 0.5 * grip.thick ) ) );

	}
	let moves: Item[ 'moves' ];
	if ( sheath ) {

		// ( two shells of wood glued together: an oval that keeps a finger's breadth from the edge )
		const { stuff: wood, fitted, of = [], by = 'carved', bands = [ 0.3, 0.62 ] } = sheath, w = 1.16 * Math.max( ...half.map( ( p ) => p[ 1 ] ) ), t = 0.85 * thick + 0.0035, oval = ( k: number ): Point[] => Array.from( { length: 36 }, ( _, i ): Point => { const a = TAU * i / 36, c = Math.cos( a ), s = Math.sin( a ); return [ ( t * k + 0.0002 ) * Math.sign( c ) * Math.abs( c ) ** 0.8, ( w + t * ( k - 1 ) ) * Math.sign( s ) * Math.abs( s ) ** 0.86 ]; } );
		const run = long + 0.016, first = 0.0035, piece = ( a: number, b: number, k: number ): Placed => ( { form: { kind: 'run', line: oval( k ), long: b - a }, at: [ ( a + b ) / 2, 0, 0 ] } ), cap = 1.15 * w, face = laid( filling( wood, of, [ run - 0.09, 1.7 * w ] ), {} );
		pieces.sheath = { by: 'forming', moves: 'sheath', at: [ first + run / 2, 0, 0 ], of: { ...wood.look, form: { kind: 'joined', of: [ piece( - run / 2, run / 2, 1 ) ] }, carved: by === 'drawn' ? undefined : ( [ 'front', 'back' ] as const ).flatMap( ( on ) => put( face, by, on ) ) } };
		if ( by === 'drawn' ) pieces.sheathDrawn = { by: 'tracing', moves: 'sheath', of: wood.ink, onto: [ 'sheath' ], strokes: inked( wood, face ), times: both( first + run / 2, 3 * t ) };
		pieces.fittings = { by: 'forming', moves: 'sheath', at: [ first + run / 2, 0, 0 ], of: { ...fitted.look, form: { kind: 'joined', of: [ piece( - run / 2 - 0.0006, - run / 2 + cap, 1.24 ), piece( run / 2 - 1.2 * cap, run / 2 + 0.003, 1.24 ), ...bands.flatMap( ( b ) => [ piece( ( b - 0.5 ) * run - 0.0055, ( b - 0.5 ) * run + 0.0055, 1.24 ), { form: { kind: 'limb', line: Array.from( { length: 17 }, ( _, i ) => { const a = Math.PI * i / 16; return [ ( b - 0.5 ) * run + 0.0075 * Math.cos( a ), w + 0.0085 * Math.sin( a ), 0, 0.0014 ] as const; } ) } } as Placed ] ) ] }, carved: ( [ 'front', 'back' ] as const ).map( ( on ) => ( { on, of: [ - run / 2 + cap / 2, run / 2 - 0.6 * cap ].flatMap( ( x ) => laid( filling( fitted, [ 'hooks' ], [ 1.7 * w, 0.62 * cap ] ), { at: [ on === 'front' ? x : - x, 0 ], turn: - UP } ) ) } ) ) } };
		moves = { sheath: { about: [ 0, 0, 0 ], way: [ 1, 0, 0 ], by: long + 0.03, slides: true } };

	}
	return { pieces, moves, down: [ tilt, 0, - 1 ], grips: { hand: { from: [ from - 0.1 * grip.long, 0, 0 ], to: [ from - 0.85 * grip.long, 0, 0 ], palm: [ 0, 1, 0 ], worn: 0.12 } } };

}
