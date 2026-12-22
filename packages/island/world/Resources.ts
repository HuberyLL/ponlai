import { PLACED, type ThingSites } from '../things/Placed.ts';
import type { Outcrop } from './Outcrops.ts';

// The roster of what the land holds that the game's rules may take: one entry per resource.
//
// What the land holds that people may take, as plain data the game's rules read (the roster): the
// same shape for every kind, so the rules count and block them alike. Only the plants that are
// resources are listed (the land's placement's, LandPlacement.ts), and the stone outcrops
// (Outcrops.ts); the sea's kinds are kinds the shape leaves open.
// - A resource (`Resource`): its kind, where it stands (a foot, a clump's middle), how much of it
//   there is untouched (`full`), how large one of it is (`size`) and the ground it blocks
//   (`blocks`), each block standing while more than its `over` of the resource is left.
// - Its id is its kind and the cell of a world lattice that holds at most one of the kind, so it
//   names the same resource on every load and never depends on a list's order (`resourceId`).
// - The things people may take (things/Placed.ts `resource`): each gathers its plants into resources of
//   its name as kind, by the cells of a lattice of its own: a tree or a shrub stands singly
//   (things/Planting.ts `single`), a stand too dense to list plant by plant is counted in clumps (the
//   bamboo's culms). `full` is its plants, `size` their mean size as the thing gives it, `x`, `z` the
//   mean of their feet, with a block per plant at its foot (`r` 0: its own cell), `over` its place in
//   the resource's order, so the plants go from the last.
// - The stones: one resource per outcrop (Outcrops.ts), id `stone:I,J` (its cell of the outcrops'
//   lattice, OUTCROPS `lattice`), `x`, `z` its middle, `full` the units of its stones (a piece 1, a
//   block by its volume), `size` its largest block's width (m). Its stones go in a fixed order as
//   the amount falls, the outcrop's own (Outcrops.ts): the pieces first, in the order they were
//   laid, then the blocks from the smallest to the largest. Stone k of n in that order stands while
//   more than the units of the stones after it are left (`over`), so at `left` units the first
//   `stonesGone( outcrop, left )` stones have gone and the rest stand: a piece goes with each unit
//   taken, a block when the last of its units is (at 0 left the largest block, the last to go,
//   has gone). The island draws an outcrop at an amount by that order
//   (ResourceView.ts) and the rules block and count by it. A block blocks the ground it covers while
//   it stands (`r` half its width, `over` as above); a piece blocks nothing, people step over it.
// Every world holds at least a few of each kind where people walk to them: the
// palms' and the pines' `assured` (their Place.ts), the shrubs' (things/arranged/MeadowIslands.ts), OUTCROPS `least` outcrops
// with loose pieces, the first near the land's middle (Outcrops.ts), and a grove
// (things/bamboo/Groves.ts GROVES `narrow`); tools/island/verify-world-minimums.mjs counts them over
// many worlds. The roster's order: the things' in their order (things/Placed.ts `PLACED`), each
// kind's as the thing gathers them, then the outcrops in the order they were placed.
//
// A drawn plant names its resource by its foot alone, gathered by the same rule, so whatever a page
// adds to or leaves out of a thing's list (a plant bed's come after the land's), an instance finds its
// resource and a resource its instances (ResourceView.ts, ResourceHighlight.ts).
// Plain data and no three.js: the land's job builds it with the land (LandPlacement.ts), and node
// builds the same with `worldLand` (WorldLand.ts), with no chunk.

/** A resource of the land (see the header). */
export interface Resource {
	/** its kind and its cell (see the header): 'pine:212,87' */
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

/** Ground a resource blocks: a disc of radius `r` (m; 0 the cell under its middle), which stands
 * while more than `over` of the resource is left. */
export interface ResourceBlock { x: number; z: number; r: number; over: number }

// the things whose resources are clumps of a stand
const CLUMPED = new Set( PLACED.flatMap( ( { name, resource } ) => resource?.clumped ? [ name ] : [] ) );

/** The id of the resource of `kind` in the cell ( i, j ) of its lattice (things/Placed.ts
 * `Gathered`). */
export function resourceId( kind: string, { i, j }: { i: number; j: number } ): string {

	return `${ kind }:${ i },${ j }`;

}

/** The cell of the clumps' lattice a clump of a stand has (its id's), or null for a resource that
 * stands singly (ResourcePatches.ts joins the clumps into patches). */
export function clumpCell( r: Resource ): { i: number; j: number } | null {

	if ( ! CLUMPED.has( r.kind ) ) return null;
	const [ i, j ] = r.id.slice( r.kind.length + 1 ).split( ',' ).map( Number );
	return { i, j };

}

/** The id of an outcrop's resource. */
export function outcropId( outcrop: Outcrop ): string {

	return resourceId( 'stone', outcrop );

}

/** The roster of a land's `plants` and `outcrops` (see the header). */
export function rosterOf( plants: ThingSites, outcrops: readonly Outcrop[] ): Resource[] {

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
	for ( const o of outcrops ) {

		const full = o.stones.reduce( ( n, st ) => n + st.units, 0 ), blocks: ResourceBlock[] = [];
		let after = full;
		for ( const st of o.stones ) {

			after -= st.units;
			if ( st.block ) blocks.push( { x: st.x, z: st.z, r: st.size / 2, over: after } );

		}
		roster.push( { id: outcropId( o ), kind: 'stone', x: o.x, z: o.z, full, size: Math.max( ...o.stones.filter( ( st ) => st.block ).map( ( st ) => st.size ) ), blocks } );

	}
	return roster;

}
