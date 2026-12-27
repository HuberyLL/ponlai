// A building of the first ages of stone, Egypt and Mesopotamia on the one hand, the Maya and the Inca on the other:
// a skeleton and a list of what it is made of, as in medieval Europe ( ../europe/Building.ts ) and the desert
// ( ../desert/Building.ts ), with what only these ages have.
//
// Most of what they built is no house of walls and roofs but a body with a face: masses, walls that lean, stairs
// of blocks ( ../Masses.ts ). Beside those only beams of one stone, long round things in the air ( a mast, a
// bundle of reeds, a cable ), and pieces that fill a panel. Columns and mouldings are tables ( Columns.ts ) and laid
// as every order is; everything else in a skeleton is laid as the desert or Europe lays it.
import type { Bearing, StructureBuild as Build, Carved, Placed, Structure, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Bar, type Decay, type Ground, type Panel, type Skeleton, type Wall, boundsOf } from '../../../../packages/render/building.ts';
import { aged } from '../Aged.ts';
import { X, Y, carved, from, jog } from '../Laying.ts';
import { type Picture, alongBeam } from '../Pictures.ts';
import { type BlockStair, type Fill, type GroundKit, type LeaningKit, type MassKit, blockSteps, filled, isStone, leaningWalls, massed, wedgeOf } from '../Masses.ts';
import type { By } from '../europe/Building.ts';
import { CORE } from '../europe/Masonries.ts';
import { EUROPE_WOODS } from '../europe/Woods.ts';
import { type DesertKit, erected } from '../desert/Building.ts';
import type { Lay } from '../desert/Fields.ts';

type Look = Omit<Carved, 'form'>;
/** Something long and round: `ribs`: a bundle, `bands`: ropes about it, so far apart; `tapers`: how much thinner its far end is, a share. */
export interface Rod { as: 'rod'; look: Look; ribs?: { count: number; deep: number }; band?: { look: Look; apart: number; wide: number; proud: number }; tapers?: number; long?: number }
/** A beam cut from one stone. */
export interface Beam { as: 'beam'; look: Look; picture?: Picture }
/** What covers a panel with whole pieces, each as it is drawn so wide and high: one that fills the panel's width, or as many as go into it side by side and over one another. */
export interface Relief { as: 'relief'; of: Carved; wide: number; high: number; fits: 'whole' | 'repeat'; proud?: number; variants?: number }
export interface AncientKit extends Omit<DesertKit, 'walls' | 'flights' | 'bars' | 'panels'> {
	grounds?: By<GroundKit>;
	walls: By<NonNullable<DesertKit[ 'walls' ][ string ]> | LeaningKit>;
	flights?: By<NonNullable<NonNullable<DesertKit[ 'flights' ]>[ string ]> | BlockStair>;
	bars?: By<NonNullable<NonNullable<DesertKit[ 'bars' ]>[ string ]> | Rod | Beam>;
	panels?: By<Lay | Relief>;
	/** what its bodies are filled with, seen where one has fallen in */
	fill?: Fill;
}
const named = <T>( of: By<T> | undefined, ...names: ReadonlyArray<string | undefined> ): T | null => { if ( ! of ) return null; for ( const n of names ) if ( n !== undefined && of[ n ] !== undefined ) return of[ n ]; return of.other ?? null; };
const is = <K extends string>( k: object | null, ...as: K[] ): boolean => k !== null && 'as' in k && as.includes( k.as as K );
const tidy = ( v: number, by = 0.001 ) => Math.round( v / by ) * by;
/** The things of one sort by what is taken for them, in the order they come. */
function sorted<T, K extends object>( all: readonly T[], kitOf: ( one: T ) => K | null ): Map<K, T[]> { const out = new Map<K, T[]>(); for ( const one of all ) { const kit = kitOf( one ); if ( ! kit ) continue; const has = out.get( kit ); if ( has ) has.push( one ); else out.set( kit, [ one ] ); } return out; }

function laidOver( s: Structure, { from: a, to: b, high, wide, of = 'beam' }: Bar, { look, picture }: Beam ): void {

	const d: Vec = [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ], l = Math.hypot( ...d );
	s.place( carved( s, of, { ...look, form: { kind: 'box', size: [ tidy( l - 0.006, 0.01 ), tidy( high ), tidy( wide ) ] }, ...picture && { carved: [ alongBeam( picture, 'front' ), alongBeam( picture, 'back', 2 ) ] } }, 2 ), from( a, d, 0.5 ), d, Y, { older: jog( s, 0.08 ) } );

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

	const [ a0, a1, b0, b1 ] = boundsOf( area ), upward: Vec = [ out[ 1 ] * along[ 2 ] - out[ 2 ] * along[ 1 ], out[ 2 ] * along[ 0 ] - out[ 0 ] * along[ 2 ], out[ 0 ] * along[ 1 ] - out[ 1 ] * along[ 0 ] ], across = fits === 'whole' ? 1 : Math.max( 1, Math.round( ( a1 - a0 ) / wide ) ), size = ( a1 - a0 ) / across / wide, up = fits === 'whole' ? 1 : Math.max( 1, Math.round( ( b1 - b0 ) / high / size ) ), kind = carved( s, of, piece, variants );
	for ( let i = 0; i < across; i ++ ) for ( let k = 0; k < up; k ++ ) s.place( kind, from( from( at, along, a0 + ( i + 0.5 ) * wide * size, upward, b0 + ( k + 0.5 ) * ( fits === 'whole' ? high * size : ( b1 - b0 ) / up ) ), out, proud ), along, upward, { size: tidy( size, 0.0005 ), older: jog( s, 0.08 ) } );

}

/** Lays a building; `seed` and `decay` as in Europe. */
export function raised( build: Build, bearing: Bearing, seed: number, house: Skeleton, kit: AncientKit, decay?: Decay ): void {

	let k = 0;
	// (where bodies have a fill the stairs on them are bodies too)
	const known = kit.fill && decay?.fallen ? { ...house, grounds: [ ...house.grounds, ...house.flights.filter( ( f ) => ! f.open ).map( wedgeOf ) ] } : house, old = decay && aged( known, decay, seed ), next = ( sort: 'grounds' | 'walls' | 'flights' | 'bars' | 'bands' ) => build.structure( old ? old.bearing( bearing, sort ) : bearing, ( seed + 8192 ) * 64 + k ++ ), { grounds, walls, flights, bars, panels } = kit;
	const groundOf = ( g: Ground ) => named( grounds, g.of ), wallOf = ( w: Wall ) => { const one = named( walls, w.of, w.as ); return is( one, 'leaning' ) ? one as LeaningKit : null; }, flightOf = ( f: Skeleton[ 'flights' ][ number ] ) => { const one = named( flights, f.of ); return is( one, 'blocks' ) ? one as BlockStair : null; }, barOf = ( b: Bar ) => { const one = named( bars, b.of, b.as ); return is( one, 'rod', 'beam' ) ? one as Rod | Beam : null; };
	const reliefOf = ( p: Panel ) => { const one = named( panels, p.of ); return is( one, 'relief' ) ? one as Relief : null; };
	// (a coat on a terrace is the first thing to go)
	const falls = old && decay?.fallen ? kit.fill : undefined, coated = ( one: GroundKit ): one is MassKit => one.as === 'mass' && !! one.top && ! isStone( one.top );
	for ( const [ one, all ] of sorted( house.grounds, groundOf ) ) massed( next( 'grounds' ), all[ 0 ].of ?? 'ground', all, falls && coated( one ) ? { ...one, top: null } : one, house.grounds );
	// (what fills a body goes more slowly than its face: it shows where that has come off, and slides after it)
	if ( old && falls ) filled( build.structure( bearing, ( seed + 8192 ) * 64 + 40 ), known.grounds, old.aging, aged( known, { ...decay, fallen: 0.8 * old.aging.decay.fallen }, seed ).aging, house.grounds.some( ( g ) => { const one = groundOf( g ); return !! one && coated( one ); } ), falls );
	for ( const [ one, all ] of sorted( house.walls, wallOf ) ) leaningWalls( next( 'walls' ), all, one );
	for ( const [ one, all ] of sorted( house.flights, flightOf ) ) { const s = next( 'flights' ); for ( const f of all ) blockSteps( s, f, one ); }
	for ( const [ one, all ] of sorted( house.bars, barOf ) ) { const s = next( 'bars' ); for ( const b of all ) if ( one.as === 'beam' ) laidOver( s, b, one ); else rodded( s, b, one ); }
	for ( const [ one, all ] of sorted( house.panels, reliefOf ) ) { const s = next( 'bands' ); for ( const p of all ) relieved( s, p, one ); }
	const rest: Skeleton = { ...house, grounds: [], walls: house.walls.filter( ( w ) => ! wallOf( w ) ), flights: house.flights.filter( ( f ) => ! flightOf( f ) ), bars: house.bars.filter( ( b ) => ! barOf( b ) ), panels: house.panels.filter( ( p ) => ! reliefOf( p ) ) }, bare = old && house.grounds.some( ( g ) => g.in !== undefined ) && ! rest.walls.length && ! rest.posts.length && ! rest.roofs.length;
	// (where nothing else stands, what lies on the bodies goes with them)
	erected( build, bare ? old.bearing( bearing, 'bands' ) : bearing, seed, rest, kit as unknown as DesertKit, bare ? undefined : decay );
	old?.settled( build, bearing, ( seed + 8192 ) * 64 + 56, { ...EUROPE_WOODS.frame.beam, size: [ 1, 0.024, 0.18 ] }, CORE );

}
