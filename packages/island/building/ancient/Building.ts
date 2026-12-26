// A building of the first ages of stone, Egypt and Mesopotamia on the one hand, the Maya and the Inca on the other:
// a skeleton and a list of what it is made of, as in medieval Europe ( ../europe/Building.ts ) and the desert
// ( ../desert/Building.ts ), with what only these ages have.
//
// Most of what they built is no house of walls and roofs but a body with a face: masses, walls that lean, stairs
// of blocks ( ../Masses.ts ). Beside those only columns drawn in one line from foot to slab, long round things in
// the air ( a mast, a bundle of reeds, a cable ), and mouldings that run round a body's head. Everything else in a
// skeleton is laid as the desert or Europe lays it.
import { type Bar, type Bearing, type Build, type Carved, type Decay, type Ground, type Panel, type Placed, type Point, type Post, type Skeleton, type Structure, type Vec, type Wall, boundsOf } from '../../../render/building.ts';
import { aged } from '../Aged.ts';
import { X, Y, carved, from, jog, moulded } from '../Laying.ts';
import { type BlockStair, type GroundKit, type LeaningKit, blockSteps, leaningWalls, massed } from '../Masses.ts';
import type { By } from '../europe/Building.ts';
import { type DesertKit, erected } from '../desert/Building.ts';
import type { Lay } from '../desert/Fields.ts';

type Look = Omit<Carved, 'form'>;
/** A column of stones turned to one line: places up it with their radii, both a share of what the skeleton gives, straight between two where they are named twice. `ribs`: it is a bundle of so many stalks, `under` and `over` them round; `slab`: what lies on its head, how far that goes out and how high it is; `drums`: how many stones it is of; `carved`: what is cut into its face, unrolled. */
export interface Stacked { as: 'stacked'; look: Look; line: readonly Point[]; ribs?: { count: number; deep: number; from: number; to: number }; slab?: { half: number; high: number }; drums: number; carved?: Carved[ 'carved' ] }
/** A pillar with four sides, or eight. */
export interface Pillar { as: 'pillar'; look: Look; sides: 4 | 8; drums: number; slab?: Stacked[ 'slab' ]; carved?: Carved[ 'carved' ] }
/** Something long and round: `ribs`: a bundle, `bands`: ropes about it, so far apart; `tapers`: how much thinner its far end is, a share. */
export interface Rod { as: 'rod'; look: Look; ribs?: { count: number; deep: number }; band?: { look: Look; apart: number; wide: number; proud: number }; tapers?: number; long?: number }
/** A beam cut from one stone. */
export interface Beam { as: 'beam'; look: Look; carved?: Carved[ 'carved' ] }
/** Courses of moulded stone round the head of a body: each a section as it is seen from the side, out of the face and up. All of them together are laid as high as the skeleton says. */
export interface Crown { as: 'crown'; courses: ReadonlyArray<{ part: Carved; high: number }>; long: number; reach: number }
/** What covers a panel with whole pieces, each as it is drawn so wide and high: one that fills the panel's width, or as many as go into it side by side and over one another. */
export interface Relief { as: 'relief'; of: Carved; wide: number; high: number; fits: 'whole' | 'repeat'; proud?: number; variants?: number }
export interface AncientKit extends Omit<DesertKit, 'walls' | 'flights' | 'posts' | 'bars' | 'bands' | 'panels'> {
	grounds?: By<GroundKit>;
	walls: By<NonNullable<DesertKit[ 'walls' ][ string ]> | LeaningKit>;
	flights?: By<NonNullable<NonNullable<DesertKit[ 'flights' ]>[ string ]> | BlockStair>;
	posts?: By<NonNullable<NonNullable<DesertKit[ 'posts' ]>[ string ]> | Stacked | Pillar>;
	bars?: By<NonNullable<NonNullable<DesertKit[ 'bars' ]>[ string ]> | Rod | Beam>;
	bands?: By<NonNullable<NonNullable<DesertKit[ 'bands' ]>[ string ]> | Crown>;
	panels?: By<Lay | Relief>;
}
const named = <T>( of: By<T> | undefined, ...names: ReadonlyArray<string | undefined> ): T | null => { if ( ! of ) return null; for ( const n of names ) if ( n !== undefined && of[ n ] !== undefined ) return of[ n ]; return of.other ?? null; };
const is = <K extends string>( k: object | null, ...as: K[] ): boolean => k !== null && 'as' in k && as.includes( k.as as K );
const tidy = ( v: number, by = 0.001 ) => Math.round( v / by ) * by;
/** The things of one sort by what is taken for them, in the order they come. */
function sorted<T, K extends object>( all: readonly T[], kitOf: ( one: T ) => K | null ): Map<K, T[]> { const out = new Map<K, T[]>(); for ( const one of all ) { const kit = kitOf( one ); if ( ! kit ) continue; const has = out.get( kit ); if ( has ) has.push( one ); else out.set( kit, [ one ] ); } return out; }

/** What of a line lies between two places along it. */
function between( line: readonly Point[], a: number, b: number ): Point[] {

	const at = ( x: number ): number => { let i = 1; while ( i < line.length - 1 && line[ i ][ 0 ] < x ) i ++; const [ u, p ] = line[ i - 1 ], [ v, q ] = line[ i ]; return v - u < 1e-9 ? q : p + ( q - p ) * ( x - u ) / ( v - u ); };
	return [ [ a, at( a + 1e-6 ) ], ...line.filter( ( [ x ] ) => x > a + 1e-6 && x < b - 1e-6 ), [ b, at( b - 1e-6 ) ] ];

}
function stackedUp( s: Structure, { of = 'post', foot, head, radius: R, way = X }: Post, kit: Stacked | Pillar ): void {

	const high = head[ 1 ] - foot[ 1 ], slab = kit.slab ? kit.slab.high * high : 0, tall = high - slab, joint = 0.004, cuts = Array.from( { length: kit.drums + 1 }, ( _, k ) => k / kit.drums ), side: Vec = [ way[ 2 ], 0, - way[ 0 ] ];
	for ( let k = 1; k < cuts.length; k ++ ) {

		const [ a, b ] = [ cuts[ k - 1 ], cuts[ k ] ], y0 = tidy( a * tall ), y1 = tidy( b * tall - joint );
		if ( kit.as === 'pillar' ) {

			const r = kit.sides === 8 ? R / Math.cos( Math.PI / 8 ) : R * Math.SQRT2, line = Array.from( { length: kit.sides }, ( _, i ): Point => { const t = ( i + 0.5 ) * 2 * Math.PI / kit.sides; return [ tidy( r * Math.cos( t ) ), tidy( r * Math.sin( t ) ) ]; } ).flatMap( ( p ) => [ p, p ] );
			s.place( carved( s, `${ of } block`, { ...kit.look, form: { kind: 'run', straight: true, long: tidy( y1 - y0 ), line }, carved: kit.carved }, 2 ), from( foot, Y, ( y0 + y1 ) / 2 ), Y, side, { older: jog( s, 0.08 ) } );
			continue;

		}
		const { line, ribs } = kit, own = between( line, a, b ).map( ( [ x, r ] ): Point => [ tidy( Math.min( y1, x * tall ) - y0 ), tidy( r * R ) ] ), part: Point[] = [ [ 0, 0 ], own[ 0 ], ...own, own[ own.length - 1 ], [ own[ own.length - 1 ][ 0 ], 0 ] ], ribbed = ribs && b > ribs.from + 1e-6 && a < ribs.to - 1e-6 ? { ribs: { count: ribs.count, deep: tidy( ribs.deep * R ) } } : {};
		s.place( carved( s, `${ of } drum ${ k }`, { ...kit.look, form: { kind: 'turned', straight: true, line: part, ...ribbed }, carved: kit.carved?.map( ( c ) => c ) }, 1 ), from( foot, Y, y0 ), Y, side, { older: jog( s, 0.08 ) } );

	}
	if ( kit.slab ) { const w = tidy( 2 * kit.slab.half * R ); s.place( carved( s, `${ of } slab`, { ...kit.look, form: { kind: 'box', size: [ w, tidy( slab ), w ] } }, 2 ), from( foot, Y, tall + slab / 2 ), way, Y, { older: jog( s, 0.08 ) } ); }

}

function laidOver( s: Structure, { from: a, to: b, high, wide, of = 'beam' }: Bar, { look, carved: cut }: Beam ): void {

	const d: Vec = [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ], l = Math.hypot( ...d );
	s.place( carved( s, of, { ...look, form: { kind: 'box', size: [ tidy( l - 0.006, 0.01 ), tidy( high ), tidy( wide ) ] }, carved: cut }, 2 ), from( a, d, 0.5 ), d, Y, { older: jog( s, 0.08 ) } );

}
/** Lays something long and round from one place to another, in pieces no longer than `long`. */
function rodded( s: Structure, { from: a, to: b, high, wide, of = 'rod' }: Bar, { look, ribs, band, tapers = 0, long = 6 }: Rod ): void {

	const d: Vec = [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ], l = Math.hypot( ...d ), n = Math.max( 1, Math.ceil( l / long - 1e-6 ) ), up: Vec = Math.abs( d[ 1 ] ) > 0.9 * l ? X : Y, each = l / n, r = ( high + wide ) / 4;
	for ( let k = 0; k < n; k ++ ) {

		const p = tidy( r * ( 1 - tapers * k / n ) ), q = tidy( r * ( 1 - tapers * ( k + 1 ) / n ) ), m = tidy( each, 0.01 ), body: Placed = { form: { kind: 'turned', straight: true, line: [ [ - m / 2, 0 ], [ - m / 2, p ], [ - m / 2, p ], [ m / 2, q ], [ m / 2, q ], [ m / 2, 0 ] ], ...ribs ? { ribs: { count: ribs.count, deep: tidy( ribs.deep ) } } : {} } }, mid: Vec = [ a[ 0 ] + d[ 0 ] * ( k + 0.5 ) / n, a[ 1 ] + d[ 1 ] * ( k + 0.5 ) / n, a[ 2 ] + d[ 2 ] * ( k + 0.5 ) / n ];
		s.place( carved( s, of, { ...look, form: body.form }, 3 ), mid, d, up, { older: jog( s, 0.12 ) } );
		if ( band ) for ( let u = band.apart / 2 - each / 2; u < each / 2; u += band.apart ) { const R = tidy( p + ( q - p ) * ( u / each + 0.5 ) + band.proud, 0.002 ), w = band.wide; s.place( carved( s, `${ of } band`, { ...band.look, form: { kind: 'turned', straight: true, hollow: true, line: [ [ - w / 2, R - 0.012 ], [ - w / 2, R ], [ 0, R + 0.4 * band.proud ], [ w / 2, R ], [ w / 2, R - 0.012 ] ] } }, 2 ), from( mid, d, u / l ), d, up, { older: jog( s, 0.12 ) } ); }

	}

}

function relieved( s: Structure, { of, at, along, out, area }: Panel, { of: piece, wide, high, fits, proud = 0, variants = 2 }: Relief ): void {

	const [ a0, a1, b0, b1 ] = boundsOf( area ), across = fits === 'whole' ? 1 : Math.max( 1, Math.round( ( a1 - a0 ) / wide ) ), size = ( a1 - a0 ) / across / wide, up = fits === 'whole' ? 1 : Math.max( 1, Math.round( ( b1 - b0 ) / high / size ) ), kind = carved( s, of, piece, variants );
	for ( let i = 0; i < across; i ++ ) for ( let k = 0; k < up; k ++ ) s.place( kind, from( from( at, along, a0 + ( i + 0.5 ) * wide * size, Y, b0 + ( k + 0.5 ) * ( fits === 'whole' ? high * size : ( b1 - b0 ) / up ) ), out, proud ), along, Y, { size: tidy( size, 0.0005 ), older: jog( s, 0.08 ) } );

}

/** Lays a building; `seed` and `decay` as in Europe. */
export function raised( build: Build, bearing: Bearing, seed: number, house: Skeleton, kit: AncientKit, decay?: Decay ): void {

	let k = 0;
	const old = decay && aged( house, decay, seed ), next = ( sort: 'grounds' | 'walls' | 'flights' | 'posts' | 'bars' | 'bands' ) => build.structure( old ? old.bearing( bearing, sort ) : bearing, ( seed + 8192 ) * 64 + k ++ ), { grounds, walls, flights, posts, bars, bands, panels } = kit;
	const groundOf = ( g: Ground ) => named( grounds, g.of ), wallOf = ( w: Wall ) => { const one = named( walls, w.of, w.as ); return is( one, 'leaning' ) ? one as LeaningKit : null; }, flightOf = ( f: Skeleton[ 'flights' ][ number ] ) => { const one = named( flights, f.of ); return is( one, 'blocks' ) ? one as BlockStair : null; }, postOf = ( p: Post ) => { const one = named( posts, p.of ); return is( one, 'stacked', 'pillar' ) ? one as Stacked | Pillar : null; }, barOf = ( b: Bar ) => { const one = named( bars, b.of, b.as ); return is( one, 'rod', 'beam' ) ? one as Rod | Beam : null; }, bandOf = ( b: Skeleton[ 'bands' ][ number ] ) => { const one = named( bands, b.of ); return is( one, 'crown' ) ? one as Crown : null; };
	const reliefOf = ( p: Panel ) => { const one = named( panels, p.of ); return is( one, 'relief' ) ? one as Relief : null; };
	for ( const [ one, all ] of sorted( house.grounds, groundOf ) ) massed( next( 'grounds' ), all[ 0 ].of ?? 'ground', all, one, house.grounds );
	for ( const [ one, all ] of sorted( house.walls, wallOf ) ) leaningWalls( next( 'walls' ), all, one );
	for ( const [ one, all ] of sorted( house.flights, flightOf ) ) { const s = next( 'flights' ); for ( const f of all ) blockSteps( s, f, one ); }
	for ( const [ one, all ] of sorted( house.posts, postOf ) ) { const s = next( 'posts' ); for ( const p of all ) stackedUp( s, p, one ); }
	for ( const [ one, all ] of sorted( house.bars, barOf ) ) { const s = next( 'bars' ); for ( const b of all ) if ( one.as === 'beam' ) laidOver( s, b, one ); else rodded( s, b, one ); }
	for ( const [ one, all ] of sorted( house.bands, bandOf ) ) { const s = next( 'bands' ); for ( const { of, on } of all ) { const line = on.map( ( r ) => r.from ), last = on[ on.length - 1 ].to, closed = Math.hypot( last[ 0 ] - line[ 0 ][ 0 ], last[ 2 ] - line[ 0 ][ 2 ] ) < 0.02; moulded( s, of, closed ? line : [ ...line, last ], one.courses, { long: one.long, size: tidy( on[ 0 ].head[ 0 ][ 1 ] / one.courses.reduce( ( t, c ) => t + c.high, 0 ) ), closed, reach: one.reach, variants: 2 } ); } }
	for ( const [ one, all ] of sorted( house.panels, reliefOf ) ) { const s = next( 'bands' ); for ( const p of all ) relieved( s, p, one ); }
	erected( build, bearing, seed, { ...house, grounds: [], walls: house.walls.filter( ( w ) => ! wallOf( w ) ), flights: house.flights.filter( ( f ) => ! flightOf( f ) ), posts: house.posts.filter( ( p ) => ! postOf( p ) ), bars: house.bars.filter( ( b ) => ! barOf( b ) ), bands: house.bands.filter( ( b ) => ! bandOf( b ) ), panels: house.panels.filter( ( p ) => ! reliefOf( p ) ) }, kit as unknown as DesertKit, decay );

}
