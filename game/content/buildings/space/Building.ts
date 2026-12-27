// A building of the working future: a skeleton with things, flat sides, pipes and heaped earth ( plan/Outfit.ts ) and
// a list of what it is made of. What this kind has of its own is laid here; what iron, glass and stairs it shares with
// the age of steam goes on to that one ( ../europe1500/Building.ts ).
//
// A list is asked for a name as it is and then for its last word, so "tower lift door" is laid as a "door" where the
// list knows no better, and one list serves many skeletons.
import type { Bearing, StructureBuild as Build } from '../../../../packages/render/making.ts';
import type { Outfit } from '../../../../packages/render/building.ts';
import { type HeapKit, heaped } from '../Heaped.ts';
import { type Wrap, wrappedFacet, wrappedShell } from '../Wrapped.ts';
import type { By } from '../europe/Building.ts';
import { type SurfaceKit, surfaced } from '../Surfaced.ts';
import { type Kit1500, raised } from '../europe1500/Building.ts';
import type { Palette } from './Stuffs.ts';
import { type Made, set } from './Things.ts';

export interface SpaceKit extends Kit1500 {
	/** what shells and flat sides are covered with; a shell that is named among `vessels` is of plate instead */
	wraps: By<Wrap>;
	/** what the parts of a thing are made of, by the thing's name */
	things: By<Palette>;
	heaps?: By<HeapKit>;
	/** what is laid on surfaces bent both ways */
	surfaces?: By<SurfaceKit>;
	/** things that only this list has */
	made?: Readonly<Record<string, Made>>;
}
const last = ( name: string ) => name.slice( name.lastIndexOf( ' ' ) + 1 );
/** the name under which a list knows it: its own, its last word's, or none */
const known = ( of: By<unknown> | undefined, name: string | undefined ): string | undefined => { if ( ! of || name === undefined ) return undefined; return of[ name ] !== undefined ? name : of[ last( name ) ] !== undefined ? last( name ) : undefined; };
const got = <T>( of: By<T> | undefined, name: string | undefined ): T | null => of?.[ known( of, name ) ?? 'other' ] ?? null;

export function assembled( build: Build, bearing: Bearing, seed: number, { things, facets, mounds, ...house }: Outfit, kit: SpaceKit ): void {

	let k = 0;
	const next = () => build.structure( bearing, ( seed + 20480 ) * 64 + k ++ ), { wraps, vessels = {} } = kit;
	const isWrapped = ( v: Outfit[ 'vessels' ][ number ] ) => v.as === 'shell' && ( v.of === undefined || ( vessels[ v.of ] === undefined && ( wraps[ v.of ] !== undefined || vessels[ last( v.of ) ] === undefined ) ) );
	{ const s = next(); for ( const v of house.vessels ) if ( v.as === 'shell' && isWrapped( v ) ) { const one = got( wraps, v.of ); if ( one ) wrappedShell( s, v, one ); } }
	{ const s = next(); for ( const f of facets ) { const one = got( wraps, f.of ); if ( one ) wrappedFacet( s, f, one ); } }
	{ const s = next(); for ( const t of things ) { const one = got( kit.things, t.of ); if ( one ) set( s, t, one, kit.made ); } }
	for ( const c of house.surfaces ) { const s = next(), one = got( kit.surfaces, c.of ); if ( one ) surfaced( s, c, one ); }
	if ( kit.heaps ) { const s = next(); for ( const m of mounds ) { const one = got( kit.heaps, m.of ); if ( one ) heaped( s, m, one ); } }
	// ( the older lists know a name only as it stands: each is called what this list calls it )
	const named = <T extends { of?: string }>( all: readonly T[], by: By<unknown> | undefined ): T[] => all.map( ( one ) => { const of = known( by, one.of ); return of === undefined || of === one.of ? one : { ...one, of }; } );
	raised( build, bearing, seed, { ...house, bars: named( house.bars, kit.bars ), posts: named( house.posts, kit.posts ), rails: named( house.rails, kit.rails ), floors: named( house.floors, kit.floors ), flights: named( house.flights, kit.flights ), vessels: named( house.vessels.filter( ( v ) => ! isWrapped( v ) ), vessels ) }, kit );

}
