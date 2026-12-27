// A building of bent surfaces: a skeleton and a list of what it is made of. Its surfaces are laid by what the list
// says of each by its name ( Surfaced.ts ); its floors, posts, rails, stairs and straight fronts are those of any
// building of the city.
import type { Bearing, StructureBuild as Build } from '../../../../packages/render/making.ts';
import type { Skeleton } from '../../../../packages/render/building.ts';
import { type NetKit, type SurfaceKit, netted, surfaced } from '../Surfaced.ts';
import { type By } from '../Named.ts';
import { type StoreyedKit, built } from '../Storeyed.ts';

export interface FlowingKit extends StoreyedKit { surfaces?: By<SurfaceKit>; /** nets that lie on no surface */ nets?: By<NetKit> }

/** Puts it up. What a list has nothing for is left out. */
export function flowed( build: Build, bearing: Bearing, seed: number, house: Skeleton, kit: FlowingKit ): void {

	// ( each surface draws its own lots, so that one more changes nothing in the others )
	house.surfaces.forEach( ( c, k ) => { const of = c.of ?? 'other', n = kit.surfaces?.[ of ] === undefined ? kit.surfaces?.other : kit.surfaces[ of ]; if ( n ) surfaced( build.structure( bearing, seed * 64 + 1000 + k ), c, n ); } );
	house.nets.forEach( ( c, k ) => { const of = c.of ?? 'other', n = kit.nets?.[ of ] === undefined ? kit.nets?.other : kit.nets[ of ]; if ( n ) netted( build.structure( bearing, seed * 64 + 2000 + k ), c, n, of ); } );
	built( build, bearing, seed, house, kit );

}
