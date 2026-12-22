import { PLACED, type ThingSites } from '../things/Placed.ts';

// The roster of what the land holds that the game's rules may take: one entry per resource.
//
// - A resource's id is its kind and the cell of a world lattice that holds at most one of the kind, so it
//   names the same resource on every load and never depends on a list's order (`resourceId`).
// - Each thing people may take (things/Placed.ts `resource`) gathers its plants into resources of its
//   name as kind, by the cells of a lattice of its own: a tree or a shrub stands singly
//   (things/Planting.ts `single`), a stand too dense to list plant by plant is counted in clumps (the
//   bamboo's culms), a block per plant at its foot, `over` its place in the resource's order, so the
//   plants go from the last.
// - The stones: one resource per outcrop (things/outcrop/Place.ts `outcropResource`), its stones going in
//   their order; a loose piece blocks no ground, as people step over it.
// Every world holds at least a few of each kind where people walk to them: the palms' and the pines'
// `assured` (their Place.ts), the shrubs' (things/arranged/MeadowIslands.ts), the outcrops' `least` with
// loose pieces, and a grove (things/bamboo/Groves.ts GROVES `narrow`);
// tools/island/verify-world-minimums.mjs counts them over many worlds.
//
// A drawn plant names its resource by its foot alone, gathered by the same rule, so whatever a page adds
// to or leaves out of a thing's list (a plant bed's come after the land's), an instance finds its
// resource and a resource its instances (ResourceView.ts, ResourceHighlight.ts).
// Plain data and no three.js: the land's job builds it with the land (LandPlacement.ts), and node
// builds the same with `worldLand` (WorldLand.ts), with no chunk.

export interface Resource {
	/** its kind and its cell: 'pine:212,87' */
	id: string;
	/** 'stone', or a thing's name (the sea's kinds are left open) */
	kind: string;
	/** where it stands (m): a foot, a clump's middle, an outcrop's middle */
	x: number; z: number;
	/** how much of it there is untouched: culms in a clump; 1 for a tree or a shrub; an outcrop's units */
	full: number;
	/** how large one of it is: a tree's scale, a culm's mean height (m), an outcrop's largest block's width (m) */
	size: number;
	/** the ground it blocks: each stands while more than `over` of it is left */
	blocks?: ResourceBlock[];
}

/** Ground a resource blocks: a disc of radius `r` (m; 0 the cell under its middle). */
export interface ResourceBlock { x: number; z: number; r: number; over: number }

// the things whose resources are clumps of a stand
const CLUMPED = new Set( PLACED.flatMap( ( { name, resource } ) => resource?.clumped ? [ name ] : [] ) );

/** The id of the resource of `kind` in the cell ( i, j ) of its lattice. */
export function resourceId( kind: string, { i, j }: { i: number; j: number } ): string {

	return `${ kind }:${ i },${ j }`;

}

/** The cell of the clumps' lattice a clump of a stand has, or null for a resource that stands singly. */
export function clumpCell( r: Resource ): { i: number; j: number } | null {

	if ( ! CLUMPED.has( r.kind ) ) return null;
	const [ i, j ] = r.id.slice( r.kind.length + 1 ).split( ',' ).map( Number );
	return { i, j };

}

/** The roster of a land's `plants`; the outcrops follow it (LandPlacement.ts). */
export function rosterOf( plants: ThingSites ): Resource[] {

	const roster: Resource[] = [];
	for ( const { name, resource } of PLACED ) {

		const sites = plants[ name ] ?? [];
		for ( const gathered of resource?.gather( sites ) ?? [] ) {

			const own = gathered.members.map( ( n ) => sites[ n ] ), n = own.length;
			roster.push( {
				id: resourceId( name, gathered ), kind: name,
				x: own.reduce( ( s, p ) => s + p.x, 0 ) / n, z: own.reduce( ( s, p ) => s + p.z, 0 ) / n,
				full: n, size: own.reduce( ( s, p ) => s + resource!.size( p ), 0 ) / n,
				blocks: own.map( ( { x, z }, over ) => ( { x, z, r: 0, over } ) ),
			} );

		}

	}
	return roster;

}
