// Whatever has one section all along and is cut to length: rails, mullions, copings, gutters, skirtings, beams,
// treads. A list of materials says a section and what it is made of ( a `Member` ), a structure says from where to
// where; along a line that turns, every corner comes out as a mitre.
//
// A section is drawn as one sees it at the end of the piece: its first number goes out of the wall, toward who
// stands before it, its second up. For something that stands upright the second goes to the left.
import { type Carved, type Point, type Structure, type ThinSheet, type BuildingVec as Vec, growCarved, growDrawn, oblongSection, seedOf, touched } from '../../../packages/render/building.ts';
import { X, Y, Z, jog } from './Laying.ts';
import { type Wear, weathered } from './Wear.ts';

/** One of the strips a member is made of: what it is of, its section, how far its corners are rounded, what the years have left on it. */
export interface Strip { look: ThinSheet; line: readonly Point[]; round?: number; wear?: Wear }
export type Member = readonly Strip[];
/** What a surface is by its colours and what lies on it, without a form. */
export type Look = Pick<Carved, 'surface' | 'skin' | 'layers'>;

/** A strip for things as large as a building's: a few hundred points to a metre and no more. */
export const strip = ( look: Look, line: readonly Point[], wear?: Wear, round = 0.001, more: Partial<ThinSheet> = {} ): Strip => ( { look: { face: {}, torn: {}, marks: [], fresh: { colour: [ 0.4, 0.4, 0.39 ], share: 0 }, thick: 0, waves: [], fine: 0.007, along: 0.035, ...look, ...more }, line, round, wear } );
export const oblong = oblongSection;
/** The section of a tube or a rod, its middle at a place. */
export const tube = ( r: number, a = 0, b = 0, sides = 14 ): Point[] => Array.from( { length: sides }, ( _, k ): Point => [ a + r * Math.cos( ( k + 0.5 ) / sides * 2 * Math.PI ), b + r * Math.sin( ( k + 0.5 ) / sides * 2 * Math.PI ) ] );
/** The section of a rolled beam: `h` high and `b` broad, its web and its flanges so thick; its middle at 0. */
export const rolled = ( h: number, b: number, web: number, flange: number ): Point[] => { const [ H, B, w, f ] = [ h / 2, b / 2, web / 2, h / 2 - flange ]; return [ [ - B, - H ], [ B, - H ], [ B, - f ], [ w, - f ], [ w, f ], [ B, f ], [ B, H ], [ - B, H ], [ - B, f ], [ - w, f ], [ - w, - f ], [ - B, - f ] ]; };
/** A channel, open toward where its first number grows. */
export const channel = ( h: number, b: number, web: number, flange: number ): Point[] => [ [ 0, - h / 2 ], [ b, - h / 2 ], [ b, - h / 2 + flange ], [ web, - h / 2 + flange ], [ web, h / 2 - flange ], [ b, h / 2 - flange ], [ b, h / 2 ], [ 0, h / 2 ] ];
/** The same section elsewhere: moved, and mirrored where a factor is - 1. */
export const shifted = ( line: readonly Point[], a: number, b = 0, ka = 1, kb = 1 ): Point[] => line.map( ( [ p, q ] ) => [ a + ka * p, b + kb * q ] );
export const memberAt = ( m: Member, a: number, b = 0, ka = 1, kb = 1 ): Member => m.map( ( s ) => ( { ...s, line: shifted( s.line, a, b, ka, kb ) } ) );

const TOLD = new WeakMap<object, number>();
/** A number for the numbers something is made from, so that two of one name and other numbers are two parts. */
export const keyOf = ( of: object ): number => { let k = TOLD.get( of ); if ( k === undefined ) TOLD.set( of, k = seedOf( JSON.stringify( of ) ) ); return k; };
export const coarseOf = ( s: Structure ) => s.bearing.coarse ?? 1;
/** The numbers of a sheet for a structure seen from further away. */
export const seen = ( s: Structure, n: ThinSheet, k = coarseOf( s ) ): ThinSheet => k === 1 ? n : { ...n, fine: n.fine * k, along: ( n.along ?? n.fine ) * k };
const tidy = ( v: number ) => Math.round( v * 1000 ) / 1000, unit = ( v: Readonly<Vec> ): Vec => { const l = Math.hypot( ...v ) || 1; return [ v[ 0 ] / l, v[ 1 ] / l, v[ 2 ] / l ]; }, cross = ( a: Readonly<Vec>, b: Readonly<Vec> ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ], dot = ( a: Readonly<Vec>, b: Readonly<Vec> ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];

export interface Cut { cuts?: readonly [ Point, Point ]; older?: number; variants?: number; /** pieces no longer than this, metres, with a joint between two */ most?: number; joint?: number }
/** A length of a member from one place to another. `out`: which way the first number of its section goes, as near as it can be square to it. */
export function drawn( s: Structure, name: string, m: Member, from: Readonly<Vec>, to: Readonly<Vec>, out: Readonly<Vec>, { cuts = [ [ 0, 0 ], [ 0, 0 ] ], older = 0.08, variants = 3, most = 1e9, joint = 0.004 }: Cut = {} ): void {

	const d: Vec = [ to[ 0 ] - from[ 0 ], to[ 1 ] - from[ 1 ], to[ 2 ] - from[ 2 ] ], long = Math.hypot( ...d );
	if ( long < 0.004 || ! m.length ) return;
	const u = unit( d ), k = dot( out, u ), a = unit( [ out[ 0 ] - k * u[ 0 ], out[ 1 ] - k * u[ 1 ], out[ 2 ] - k * u[ 2 ] ] ), up = cross( a, u ), n = Math.max( 1, Math.ceil( long / most - 1e-6 ) ), coarse = coarseOf( s ), key = keyOf( m );
	for ( let i = 0; i < n; i ++ ) {

		const l = tidy( long / n - ( n > 1 ? joint : 0 ) ), c = [ i ? [ 0, 0 ] : cuts[ 0 ], i < n - 1 ? [ 0, 0 ] : cuts[ 1 ] ] as const, mid = ( i + 0.5 ) * long / n, form = [ l, ...c.flat().map( ( v ) => Math.round( v * 200 ) / 200 ), key, coarse ];
		s.place( s.kind( name, form, variants, ( mesh, own ) => m.forEach( ( { look, line, round, wear }, j ) => {

			const first = mesh.surface( look.surface ).count;
			growDrawn( mesh, seen( s, look, coarse ), line, { from: [ - l / 2, 0, 0 ], to: [ l / 2, 0, 0 ], a: Z, b: Y, cuts: [ c[ 0 ] as Point, c[ 1 ] as Point ] }, own + j, round );
			// (an upright piece has no upper side to lie dust on, and its rain runs along it)
			if ( wear ) touched( mesh, look.surface, ( p ) => weathered( p, wear, own % 97, Math.abs( u[ 1 ] ) > 0.8 ? 0 : p.ny * Math.hypot( u[ 0 ], u[ 2 ] ) ), first );

		} ) ), [ from[ 0 ] + u[ 0 ] * mid, from[ 1 ] + u[ 1 ] * mid, from[ 2 ] + u[ 2 ] * mid ], u, up, { older: jog( s, older ) } );

	}

}

/** A member along a line of places, a mitre at every turn. `up`: which way the second number of its section goes; the first goes to the right of its way, out of a wall whose front one walks along from left to right. */
export function drawnAlong( s: Structure, name: string, m: Member, line: readonly Vec[], { up = Y, closed = false, ...more }: Omit<Cut, 'cuts'> & { up?: Readonly<Vec>; closed?: boolean } = {} ): void {

	const n = line.length, legs = Array.from( { length: closed ? n : n - 1 }, ( _, i ) => { const [ p, q ] = [ line[ i ], line[ ( i + 1 ) % n ] ], d = unit( [ q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ], q[ 2 ] - p[ 2 ] ] ), a = unit( cross( d, up ) ); return { p, q, d, a, b: cross( a, d ) }; } );
	legs.forEach( ( { p, q, d, a, b }, i ) => {

		const cut = ( other: typeof legs[ 0 ] | undefined ): Point => {

			if ( ! other || dot( other.d, d ) > 0.9999 || dot( other.d, d ) < - 0.98 ) return [ 0, 0 ];
			const w = unit( [ d[ 0 ] + other.d[ 0 ], d[ 1 ] + other.d[ 1 ], d[ 2 ] + other.d[ 2 ] ] ), k = dot( d, w );
			return [ - dot( a, w ) / k, - dot( b, w ) / k ];

		}, m1 = legs.length;
		drawn( s, name, m, p, q, a, { ...more, cuts: [ cut( i ? legs[ i - 1 ] : closed ? legs[ m1 - 1 ] : undefined ), cut( i < m1 - 1 ? legs[ i + 1 ] : closed ? legs[ 0 ] : undefined ) ] } );

	} );

}

/** Something moulded, cast or cut, put in its place: its z out of the wall, its y up. What the years have left on it is said beside it. */
export interface Fitting { of: Carved; wear?: Wear }
export function fitted( s: Structure, name: string, { of, wear }: Fitting, at: Readonly<Vec>, along: Readonly<Vec> = X, up: Readonly<Vec> = Y, variants = 2, size = 1 ): void {

	const coarse = coarseOf( s ), n = coarse === 1 ? of : { ...of, fine: of.fine * coarse };
	s.place( s.kind( name, [ keyOf( of ), coarse ], variants, ( mesh, own ) => { growCarved( mesh, n, own ); if ( wear ) touched( mesh, of.surface, ( p ) => weathered( p, wear, own % 97 ) ); } ), at, along, up, { older: jog( s, 0.1 ), size } );

}
