import { PLACED } from '../things/Placed.ts';
import { GROVES, type CulmSite } from './BambooGroves.ts';
import type { IslandPlants } from './IslandPlants.ts';
import { LAND } from './LandLattice.ts';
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
// - The bamboo: a clump is CLUMP x CLUMP cells of the culms' lattice (BambooGroves.ts GROVES
//   `cell`), one resource per clump that holds a culm (`culmClump`, id `bamboo:I,J`, the clump's
//   cell); `full` its culms, `size` their mean height (m), `x`, `z` the mean of their feet, a block
//   per culm at its foot (`r` 0: its own cell), `over` its place in the clump in the lattice's row
//   order, so the culms go from the last.
// - The pines, the things that are resources (things/Placed.ts `resource`) and the shrubs (the
//   understory's kind `shrub`; the other herbs are not resources): one each, its kind the thing's name, id by its foot's cell of the game's ground grid (GROUND_CELL, anchored
//   at -LAND.half: game/sim/grid.ts), `full` 1, `size` its scale, one block at its foot (`r` 0,
//   `over` 0). Every plant keeps a room clear of the others (IslandPlants.ts PLANTS `room`), wider
//   than a cell, so a cell holds at most one of a kind.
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
// palms' `assured` (things/palm/Place.ts), the pines' and the shrubs' (IslandPlants.ts PLANTS), OUTCROPS `least` outcrops
// with loose pieces, the first near the land's middle (Outcrops.ts), and a grove (BambooGroves.ts GROVES
// `narrow`); tools/island/verify-world-minimums.mjs counts them over many worlds.
// The roster's order: the clumps in their cells' row order, then the pines, the things and the
// shrubs in the placement's order, then the outcrops in the order they were placed.
//
// How the island's draw lists map to it: each draw list's sites are the placement's (the culms
// Bamboo.ts draws, the pines Pine.ts draws, each thing's its folder draws, the shrubs Shrub.ts draws,
// each the land's list first, a plant bed's after it), and a site names its resource by its foot
// alone: a culm's is `culmClump( x, z )` and its block the one at its foot, a pine's, a thing's or a
// shrub's `resourceId( kind, x, z )`. So whatever a page adds to or leaves out of a list, an
// instance finds its resource, and a resource its instances, from the feet.
// Plain data and no three.js: the land's job builds it with the land (LandPlacement.ts), and node
// builds the same with `worldLand` (WorldLand.ts), with no chunk.

/** A resource of the land (see the header). */
export interface Resource {
	/** its kind and its cell (see the header): 'pine:212,87' */
	id: string;
	/** 'bamboo' | 'pine' | 'shrub' | 'stone', or a thing's name (the sea's kinds are left open) */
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

/** A bamboo clump's side, in cells of the culms' lattice (GROVES `cell`). */
export const CLUMP = 3;
/** The kind the roster gathers into clumps (`rosterOf`): the culms. */
const CLUMPED = 'bamboo';
/** The game's ground cell (m), anchored at -LAND.half (game/sim/grid.ts). */
export const GROUND_CELL = 0.5;

// the culms' lattice cell of a foot (a culm stands within its cell's middle two thirds:
// BambooGroves.ts `culmAt`)
const culmCell = ( v: number ) => Math.floor( v / GROVES.cell );
const groundCell = ( v: number ) => Math.floor( ( v + LAND.half ) / GROUND_CELL );

/** The id of the bamboo clump a culm whose foot is at ( x, z ) belongs to. */
export function culmClump( x: number, z: number ): string {

	return `${ CLUMPED }:${ Math.floor( culmCell( x ) / CLUMP ) },${ Math.floor( culmCell( z ) / CLUMP ) }`;

}

/** The cell of the clumps' lattice a clump of a stand has (its id's), or null for a resource that
 * stands singly (ResourcePatches.ts joins the clumps into patches). */
export function clumpCell( r: Resource ): { i: number; j: number } | null {

	if ( r.kind !== CLUMPED ) return null;
	const [ i, j ] = r.id.slice( CLUMPED.length + 1 ).split( ',' ).map( Number );
	return { i, j };

}

/** The id of the resource of `kind` (a tree's or a shrub's) whose foot is at ( x, z ). */
export function resourceId( kind: string, x: number, z: number ): string {

	return `${ kind }:${ groundCell( x ) },${ groundCell( z ) }`;

}

/** The id of an outcrop's resource. */
export function outcropId( outcrop: Outcrop ): string {

	return `stone:${ outcrop.i },${ outcrop.j }`;

}

/** The roster of a land's `culms`, `plants` and `outcrops` (see the header). */
export function rosterOf( culms: readonly CulmSite[], plants: IslandPlants, outcrops: readonly Outcrop[] ): Resource[] {

	// the clumps, each with its culms and their cells
	const clumps = new Map<string, { I: number; J: number; culms: { c: CulmSite; i: number; j: number }[] }>();
	for ( const c of culms ) {

		const i = culmCell( c.x ), j = culmCell( c.z ), id = culmClump( c.x, c.z );
		let clump = clumps.get( id );
		if ( ! clump ) clumps.set( id, clump = { I: Math.floor( i / CLUMP ), J: Math.floor( j / CLUMP ), culms: [] } );
		clump.culms.push( { c, i, j } );

	}
	const roster: Resource[] = [];
	for ( const [ id, { culms: members } ] of [ ...clumps ].sort( ( [ , a ], [ , b ] ) => a.J - b.J || a.I - b.I ) ) {

		members.sort( ( a, b ) => a.j - b.j || a.i - b.i );
		const n = members.length;
		roster.push( {
			id, kind: CLUMPED,
			x: members.reduce( ( s, m ) => s + m.c.x, 0 ) / n, z: members.reduce( ( s, m ) => s + m.c.z, 0 ) / n,
			full: n, size: members.reduce( ( s, m ) => s + m.c.height, 0 ) / n,
			blocks: members.map( ( m, over ) => ( { x: m.c.x, z: m.c.z, r: 0, over } ) ),
		} );

	}
	const one = ( kind: string, sites: readonly { x: number; z: number; scale: number }[] ) => {

		for ( const p of sites ) roster.push( { id: resourceId( kind, p.x, p.z ), kind, x: p.x, z: p.z, full: 1, size: p.scale, blocks: [ { x: p.x, z: p.z, r: 0, over: 0 } ] } );

	};
	one( 'pine', plants.pines );
	for ( const { name, resource } of PLACED ) if ( resource ) one( name, plants.things[ name ] ?? [] );
	one( 'shrub', plants.understory.shrub );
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
