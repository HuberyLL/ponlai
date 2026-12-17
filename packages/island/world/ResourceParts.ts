import { outcropId } from './Resources.ts';
import type { Outcrop } from './Outcrops.ts';

// The parts of the land's resources: what of each goes, one thing at a time, in units.
//
// A resource's parts are the units of each thing of it that goes, in the order they go
// (Resources.ts on the order), listed where they are not all of one unit: an outcrop's stones (a
// piece 1, a block its units: Outcrops.ts). They are read from the outcrops a record keeps, so a
// saved island's parts are the ones it was played with. Every other resource is its `full` parts
// of one unit each (a culm, a tree, a shrub). The game's rules read them to tell the pieces one
// takes by hand from the blocks (game/sim/resources.ts). This module is the game's reading of the
// roster, apart from the generator's own files, so the world generator's sources stay as they are.

/** The parts of the outcrops' resources by id: each stone's units in the order the stones go (see
 * the header); a resource not listed is parts of one unit each. */
export function resourceParts( outcrops: readonly Outcrop[] ): Record<string, number[]> {

	const parts: Record<string, number[]> = {};
	for ( const o of outcrops ) parts[ outcropId( o ) ] = o.stones.map( ( st ) => st.units );
	return parts;

}
