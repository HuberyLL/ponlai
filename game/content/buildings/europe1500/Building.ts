// A building of Europe from 1500 to 1900: a skeleton and a list of what it is made of, laid as the other small kinds
// are ( ../others/Building.ts ), with what this age has of its own: openings with their dressings, balustrades and
// railings of cast iron, bars rolled or riveted, fronts and roofs of glass between bars, vessels of plate.
//
// What a list names one of these for is laid here; everything else in the skeleton, walls of brick and stone,
// columns, roofs of slate, is laid the way the older ages' is.
import type { Bearing, StructureBuild as Build } from '../../../../packages/render/making.ts';
import type { Decay, Led, Skeleton } from '../../../../packages/render/building.ts';
import { type FrontKit, fronted } from '../Fronts.ts';
import { type LedKit, ledIn } from '../Led.ts';
import { type Balustrade, type CastRail, balustered, castRailed } from '../Railings.ts';
import { type IronKit, type PlateKit, ironed, vesselled } from '../Riveted.ts';
import { type Dressings, type Paned, dressedIn, paned } from '../Windows.ts';
import type { By } from '../europe/Building.ts';
import { type OthersKit, stood } from '../others/Building.ts';

/** A house with what is led along its walls. */
export interface Piped extends Skeleton { leads?: readonly Led[] }
export interface Kit1500 extends Omit<OthersKit, 'openings' | 'bars' | 'rails' | 'framed'> {
	openings?: By<NonNullable<NonNullable<OthersKit[ 'openings' ]>[ string ]> | Dressings | Paned>;
	bars?: By<NonNullable<NonNullable<OthersKit[ 'bars' ]>[ string ]> | IronKit>;
	rails?: By<NonNullable<NonNullable<OthersKit[ 'rails' ]>[ string ]> | Balustrade | CastRail>;
	fronts?: By<FrontKit>;
	vessels?: By<PlateKit>;
	/** a piece that is of several stuffs, by the names of what it is put together of: a lamp of iron, its panes, its flame */
	several?: Readonly<Record<string, readonly string[]>>;
	/** pipes led along walls, and what holds them */
	leads?: LedKit;
}
const named = <T>( of: By<T> | undefined, ...names: ReadonlyArray<string | undefined> ): T | null => { if ( ! of ) return null; for ( const n of names ) if ( n !== undefined && of[ n ] !== undefined ) return of[ n ]; return of.other ?? null; };
const IRON = [ 'flat', 'angle', 'tee', 'beam', 'box', 'rod' ], isOwn = <T extends object>( k: object | null, as: readonly string[] ): k is T => k !== null && 'as' in k && as.includes( k.as as string );

/** Lays a building; `seed` and `decay` as in the older ages. */
export function raised( build: Build, bearing: Bearing, seed: number, { leads = [], ...house }: Piped, kit: Kit1500, decay?: Decay ): void {

	let k = 0;
	// ( each sort of thing draws its own lots: with other windows every brick stays where it was )
	const next = () => build.structure( bearing, ( seed + 12288 ) * 64 + k ++ ), { openings, bars, rails, fronts, vessels, several = {} } = kit;
	const isDressed = ( o: Skeleton[ 'openings' ][ number ] ) => isOwn<Dressings | Paned>( named( openings, o.as ), [ 'dressed', 'paned' ] ), isIron = ( b: Skeleton[ 'bars' ][ number ] ) => isOwn<IronKit>( named( bars, b.of, b.as ), IRON ), isRow = ( r: Skeleton[ 'rails' ][ number ] ) => isOwn<Balustrade | CastRail>( named( rails, r.of, r.as ), [ 'balusters', 'cast' ] );
	{ const s = next(); for ( const o of house.openings ) { const one = named( openings, o.as ); if ( isOwn<Dressings>( one, [ 'dressed' ] ) ) dressedIn( s, o, one ); else if ( isOwn<Paned>( one, [ 'paned' ] ) ) paned( s, o, one ); } }
	{ const s = next(); for ( const b of house.bars ) { const one = named( bars, b.of, b.as ); if ( isOwn<IronKit>( one, IRON ) ) ironed( s, b.of ?? b.as, b, one ); } }
	{ const s = next(); for ( const r of house.rails ) { const one = named( rails, r.of, r.as ); if ( isOwn<Balustrade>( one, [ 'balusters' ] ) ) balustered( s, r, one ); else if ( isOwn<CastRail>( one, [ 'cast' ] ) ) castRailed( s, r, one ); } }
	{ const s = next(); for ( const f of house.fronts ) { const one = named( fronts, f.of ); if ( one ) fronted( s, f, one ); } }
	{ const s = next(); for ( const v of house.vessels ) { const one = named( vessels, v.of, v.as ); if ( one ) vesselled( s, v, one ); } }
	if ( leads.length ) { const s = next(); if ( ! kit.leads ) throw new Error( 'pipes are led here, the list says nothing of them' ); for ( const l of leads ) ledIn( s, l, kit.leads ); }
	stood( build, bearing, seed, { ...house, corbels: house.corbels.flatMap( ( c ) => several[ c.of ]?.map( ( of ) => ( { ...c, of } ) ) ?? [ c ] ), openings: house.openings.filter( ( o ) => ! isDressed( o ) ), bars: house.bars.filter( ( b ) => ! isIron( b ) ), rails: house.rails.filter( ( r ) => ! isRow( r ) ), fronts: [], vessels: [] }, kit as unknown as OthersKit, decay );

}
