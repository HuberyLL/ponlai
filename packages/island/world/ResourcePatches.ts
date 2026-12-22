import { clumpCell } from './Resources.ts';
import type { Resource } from './Resources.ts';

// The patches of the land's resources: what grows as one stand, though the roster counts it in clumps.
//
// What the generator gathers into clumps (things/Placed.ts `clumped`: a stand too dense to list
// plant by plant, today the bamboo) is many resources for the rules to take from, yet people see one
// grove. A patch is that grove: the clumps of a kind that stand next to each other, side or corner,
// on the clumps' lattice, joined as far as they go. The generator's groves (things/bamboo/Groves.ts
// `groveAt`) lie metres of meadow apart, so each comes out as one patch, the few culms that run ahead
// of it included, and a culm standing far off alone is a patch of its own. It is read from the roster
// a record keeps, so a saved island's patches are the ones it was played with, and whatever else is
// ever listed in clumps grows in patches by the same rule. What stands singly (a tree, a shrub, an
// outcrop) is in none.

/** The patches of a roster: the ids of each one's clumps, in the roster's order, the patches in the
 * order of their first. */
export function resourcePatches( roster: readonly Resource[] ): string[][] {

	const cells = new Map<string, number>();
	roster.forEach( ( r, n ) => {

		const cell = clumpCell( r );
		if ( cell ) cells.set( `${ r.kind }:${ cell.i },${ cell.j }`, n );

	} );
	const patches: string[][] = [], seen = new Set<number>();
	for ( const first of cells.values() ) {

		if ( seen.has( first ) ) continue;
		seen.add( first );
		const members = [ first ];
		for ( let at = 0; at < members.length; at ++ ) {

			const r = roster[ members[ at ] ], cell = clumpCell( r )!;
			for ( let j = - 1; j <= 1; j ++ ) for ( let i = - 1; i <= 1; i ++ ) {

				const next = cells.get( `${ r.kind }:${ cell.i + i },${ cell.j + j }` );
				if ( next === undefined || seen.has( next ) ) continue;
				seen.add( next );
				members.push( next );

			}

		}

		patches.push( members.sort( ( a, b ) => a - b ).map( ( n ) => roster[ n ].id ) );

	}

	return patches;

}
