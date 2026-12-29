// What all the makings of things held in a hand have in common: a stuff, an ornament by its name, and what is hung on.
//
// A making ( the other files of this folder ) knows how one kind of thing is put together: a vessel, a disc, a tablet, a
// blade on its hilt, something on a long shaft, a ring, a chest, a sheet, a book of slips. What it is made of and what
// is drawn on it are given, and never known by it. So a stuff says two things besides how it looks: how fine and how
// deep a drawing goes in it, and with what one draws on it; and the ornament of a list is only a name ( Patterns.ts ),
// for the stuff it lies on gives it its lines. The same band of clouds is cast on bronze, cut in jade, painted blue
// under a glaze and burnt into a gourd.
import { type Carved, type Carving, type Colour, type DrawnStroke as Stroke, type HeldItem as Item, type MadeVec as Vec, type Placed, type Point, type Traced } from '../../../../packages/render/making.ts';
import { type Motif, patterned } from '../../buildings/Patterns.ts';
import { wire } from '../../buildings/cultivation/Looks.ts';
import { joined, silkCord, tassel, outlined } from '../Looks.ts';

/** The pieces of an item while it is put together. */
export type Pieces = Record<string, Item[ 'pieces' ][ string ]>;
export interface Stuff {
	look: Omit<Carved, 'form' | 'carved'>;
	/** how far a carving stands out of it and half the width of its finest line, metres */
	up: number;
	line: number;
	/** what one draws on it with where nothing is carved: gold, cobalt, a hot needle */
	ink: Traced;
	/** a painter's way: every shape filled pale and its rim drawn, half as broad as said, metres */
	outline?: number;
}

/** A wood of the catalogue, or a stuff. */
export type Look = Parameters<typeof joined>[ 0 ] | Stuff;
/** A form of either, as a piece. `room`: how large the wood is it is cut out of, x along its grain; `net`: how fine it is grown, metres; `edge`: how much rounder than a stuff's own its edges are; `weighs`: by the name of a surface, what a stuff is only the skin of. */
export const made = ( of: Look, form: Placed[ 'form' ], { room = [ 0.4, 0.1, 0.1 ], net, edge = 1, carved, weighs }: { room?: Vec; net?: number; edge?: number; carved?: readonly Carving[]; weighs?: string } = {} ): Pieces[ string ] => typeof of === 'string'
	? { by: 'joinery', old: 0.45, of: joined( of, { size: room, fine: [ 1.5 * ( net ?? 0.001 ), net ?? 0.001 ], edge: [ 0.0006 * edge, 0.0014 * edge ], form, carved } ) }
	: { by: 'forming', weighs, of: { ...of.look, fine: net ?? of.look.fine, edge: of.look.edge * edge, form, carved } };

/** An ornament: its name alone, or with something of it told otherwise than its stuff has it. */
export type Ornament = Motif[ 'as' ] | ( { as: Motif[ 'as' ] } & Partial<Motif> );
/** How an ornament comes on its stuff: cut or cast in it; let in with gold wire; drawn on it. */
export type By = 'carved' | 'wire' | 'drawn';

/** A ground lies lower than what stands on it. */
const RISES: Partial<Record<Motif[ 'as' ], number>> = { thunder: 0.75, mask: 1.35, dragons: 1.1, hooks: 1.1 };
export const motifOf = ( { up, line }: Stuff, n: Ornament ): Motif => { const m = typeof n === 'string' ? { as: n } : n; return { up: up * ( RISES[ m.as ] ?? 1 ), line, ...m }; };
/** What fills a box so wide and so high, one ornament over the other. */
export const filling = ( stuff: Stuff, of: readonly Ornament[], box: Point ): Stroke[] => of.flatMap( ( n ) => patterned( motifOf( stuff, n ), box ) );

/** The same laid on as said, by what may be carved in a form and what has to be a piece of its own. */
export function put( strokes: readonly Stroke[], by: By, on: Carving[ 'on' ], more: Partial<Carving> = {} ): Carving[] {

	return ! strokes.length || by === 'drawn' ? [] : [ by === 'wire' ? wire( on, strokes, more ) : { on, of: strokes, ...more } ];

}
/** Strokes as its ink draws them. */
export const inked = ( stuff: Stuff, strokes: readonly Stroke[] ): Stroke[] => stuff.outline ? outlined( strokes.filter( ( s ) => ! s.cut ), stuff.outline ) : strokes.filter( ( s ) => ! s.cut ).map( ( s ) => ( { ...s, high: 0.0001, on: undefined, lift: undefined, round: undefined } ) );

// ---- lines

export const twice = ( ...points: readonly Point[] ): Point[] => points.flatMap( ( p ) => [ p, p ] );
export const TAU = 2 * Math.PI, STAND: Vec = [ 0, 0, Math.PI / 2 ], FORWARD: Vec = [ 0, - Math.PI / 2, 0 ];
/** How far a line of heights and radii lies from its axis at a height: the outermost. */
export function reach( line: readonly Point[], h: number ): number {

	let r = 0;
	for ( let i = 1; i < line.length; i ++ ) { const [ [ a, p ], [ b, q ] ] = [ line[ i - 1 ], line[ i ] ]; if ( ( h - a ) * ( h - b ) <= 0 ) r = Math.max( r, a === b ? Math.max( p, q ) : p + ( q - p ) * ( h - a ) / ( b - a ) ); }
	return r;

}
/** What is taken out of something round to make it hollow, a line from the axis to the axis: `line` is its outside from its closed end to its open rim, a place given twice an edge; `wall` how thick it is left, `floor` where its inside begins. It is a form of its own, so that nothing carved outside shows within. */
export function hollowed( line: readonly Point[], wall: number, floor: number ): Point[] {

	const own = line.filter( ( p, i ) => ! i || p[ 0 ] !== line[ i - 1 ][ 0 ] || p[ 1 ] !== line[ i - 1 ][ 1 ] ), rim = own[ own.length - 1 ], unit = ( [ x, y ]: Point ): Point => { const l = Math.hypot( x, y ) || 1; return [ x / l, y / l ]; };
	const sharp = ( p: Point ) => line.filter( ( q ) => q[ 0 ] === p[ 0 ] && q[ 1 ] === p[ 1 ] ).length > 1;
	const all = own.flatMap( ( p, i ): Array<{ at: Point; twice: boolean }> => {

		if ( i === own.length - 1 ) return [];
		const a = unit( i ? [ p[ 0 ] - own[ i - 1 ][ 0 ], p[ 1 ] - own[ i - 1 ][ 1 ] ] : [ 0, 1 ] ), b = unit( [ own[ i + 1 ][ 0 ] - p[ 0 ], own[ i + 1 ][ 1 ] - p[ 1 ] ] ), t = unit( [ a[ 0 ] + b[ 0 ], a[ 1 ] + b[ 1 ] ] ), k = wall / Math.max( 0.5, t[ 0 ] * a[ 0 ] + t[ 1 ] * a[ 1 ] );
		return [ { at: [ p[ 0 ] + t[ 1 ] * k, p[ 1 ] - t[ 0 ] * k ], twice: sharp( p ) } ];

	} ).filter( ( { at: p } ) => p[ 1 ] > 0.3 * wall && p[ 0 ] < rim[ 0 ] - 0.2 * wall ), inner = all.filter( ( { at: p } ) => p[ 0 ] > floor + 0.4 * wall ), lip: Point = [ rim[ 0 ], rim[ 1 ] - wall ];
	// ( where its floor meets its wall, which may lie between two places of the line )
	const foot = Math.max( 0.4 * wall, reach( [ ...all[ 0 ] ? [ [ floor - 1, all[ 0 ].at[ 1 ] ] as Point ] : [], ...all.map( ( n ) => n.at ), lip ], floor ) );
	return [ [ floor, 0 ], ...twice( [ floor, foot ] ), ...inner.flatMap( ( n ) => n.twice ? twice( n.at ) : [ n.at ] ), ...twice( lip, [ rim[ 0 ] + wall, lip[ 1 ] ] ), [ rim[ 0 ] + wall, 0 ] ];

}

/** Outlines for a radius of 1, seen from the end of the axis, across and toward y. */
export type Outline = { sides: number; /** how far its corners are taken in, a share of a side */ soft?: number } | { petals: number; deep: number } | { teeth: number; deep: number } | 'almond';
export function outlineOf( n: Outline ): Point[] {

	if ( n === 'almond' ) { const k = 0.74, r = ( 1 + k * k ) / 2 / k, a = Math.asin( 1 / r ), bow = Array.from( { length: 24 }, ( _, i ) => ( i / 24 * 2 - 1 ) * a ).map( ( t ): Point => [ r * Math.cos( t ) - r + k, r * Math.sin( t ) ] ); return [ ...bow, ...bow.map( ( [ x, y ] ): Point => [ - x, - y ] ) ].map( ( [ x, y ] ): Point => [ y, x ] ); }
	const polar = ( r: number, a: number ): Point => [ r * Math.cos( a ), r * Math.sin( a ) ];
	if ( 'petals' in n ) return Array.from( { length: 16 * n.petals }, ( _, i ) => i / 16 / n.petals ).map( ( t ) => polar( 1 - n.deep + n.deep * Math.sqrt( Math.abs( Math.sin( Math.PI * n.petals * t ) ) ), TAU * t + Math.PI / 2 ) );
	if ( 'teeth' in n ) return Array.from( { length: n.teeth }, ( _, i ) => [ [ 0, 1 - n.deep ], [ 0.3, 1 - 0.86 * n.deep ], [ 0.6, 1 - 0.55 * n.deep ], [ 0.86, 1 - 0.1 * n.deep ], [ 0.98, 1 ], [ 0.985, 1 - 0.3 * n.deep ] ].map( ( [ t, r ] ) => polar( r, TAU * ( i + t ) / n.teeth ) ) ).flat();
	const { sides, soft = 0 } = n, corner = ( k: number ) => polar( 1 / Math.cos( Math.PI / sides ), TAU * ( k + 0.5 ) / sides + Math.PI / 2 );
	return Array.from( { length: sides }, ( _, k ) => { const [ a, b, c ] = [ corner( k - 1 ), corner( k ), corner( k + 1 ) ]; return soft ? [ a, c ].map( ( q ): Point => [ b[ 0 ] + ( q[ 0 ] - b[ 0 ] ) * soft, b[ 1 ] + ( q[ 1 ] - b[ 1 ] ) * soft ] ) : [ b ]; } ).flat();

}
/** Something made as if before one, its x up, put on what is round about x: so far round, so far from the axis. */
export const about = ( a: number, out: number, form: Placed ): Placed => ( { form: { kind: 'joined', of: [ { ...form, less: false } ] }, turn: [ a, 0, 0 ], at: [ 0, - out * Math.sin( a ), out * Math.cos( a ) ], less: form.less, soft: form.soft } );

// ---- what is hung on

/** A cord of silk with its tassel. */
export interface Hung { dye: Colour; long?: number; thick?: number; bead?: Omit<Carved, 'form' | 'carved'> }
/** Hung through something and laid out from there: it leaves `from` the way `way` and comes to lie at the height of `down`, across a z that is up. */
export function trailing( name: string, { dye, long = 0.075, thick = 0.0016, bead }: Hung, from: Vec, way: number, down: number ): Pieces {

	const c = Math.cos( way ), s = Math.sin( way ), at = ( t: number, aside: number, z: number ): Vec => [ from[ 0 ] + ( c * t - s * aside ) * long, from[ 1 ] + ( s * t + c * aside ) * long, z ], low = down + 1.1 * thick, wide = 0.0034 + 0.03 * long;
	return tassel( name, { dye, thick, wide, bead, cord: [ [ from[ 0 ] - 0.02 * c * long, from[ 1 ] - 0.02 * s * long, from[ 2 ] - 0.5 * ( from[ 2 ] - low ) ], from, at( 0.12, 0.01, from[ 2 ] - 0.35 * ( from[ 2 ] - low ) ), at( 0.3, 0.05, low ), at( 0.46, 0.05, low ) ], ends: [ at( 0.64, 0.02, low + 0.2 * wide ), at( 0.85, 0.03, low + 0.2 * wide ), at( 1.05, 0.08, low + 0.2 * wide ) ] } );

}
/** Tied round something upright and hanging down before it: `line` heights and radii of that, `at` the height of the cord, `turns` how often it goes round. */
export function hanging( name: string, on: string, { dye, long = 0.07, thick = 0.0022, bead }: Hung, line: readonly Point[], at: number, turns = 3 ): Pieces {

	const wide = 0.0034 + 0.045 * long, stands = ( h: number, off: number, a: number ): Vec => { const r = Math.max( ...[ 0, 0.5, 1 ].map( ( k ) => reach( line, h + k * 0.12 * long ) ) ) + off; return [ r * Math.sin( a ), h, r * Math.cos( a ) ]; };
	return {
		[ `${ name }Round` ]: { by: 'winding', of: silkCord( dye, thick ), on: [ on ], round: { from: [ 0, at - 0.5 * turns * thick, 0 ], to: [ 0, at + 0.1, 0 ], up: [ 0, 0, 1 ], passes: [ { at: 0, step: thick, turns } ] } },
		...tassel( name, { dye, thick, wide, bead, cord: [ stands( at, 1.2 * thick, 0.25 ), stands( at - 0.05 * long, 2.2 * thick, 0.3 ), stands( at - 0.16 * long, 1.4 * thick + 0.3 * wide, 0.34 ), stands( at - 0.3 * long, 0.75 * wide, 0.36 ) ], ends: [ stands( at - 0.55 * long, 0.95 * wide, 0.37 ), stands( at - 0.8 * long, 1.0 * wide, 0.37 ), stands( at - long, 1.05 * wide, 0.37 ) ] } ),
	};

}
