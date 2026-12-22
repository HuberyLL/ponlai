import { declareSceneEvents, type PlantInstances } from '../../render/index.ts';
import type { AnyThing } from '../things/Placed.ts';
import type { OutcropView } from '../things/outcrop/Draw.ts';
import { resourceId } from './Resources.ts';

// The island's resources drawn at the amounts the game's rules leave of them.
//
// `show( left, size )` draws every resource of the roster (Resources.ts) at an amount: `left`, the
// units left of each by its id, an id not listed full; `size`, a tree's or a shrub's size while it
// grows back (0 to 1 of its grown size, an id not listed grown), which the rules step a few times
// as it grows. What it draws is a function of the two alone, whatever was shown before, so a page
// shown some amounts and then others draws what a fresh load given those amounts draws (the
// `amounts` URL option, IslandStages.ts). After a `show` that changed what stands, the sun's map and
// the rain's collision map (which the haze's cover reads) are drawn again and the haze's shadow
// history dropped (the caller's `changed`, IslandStages.ts), and
// a scene event says the scene changed (`resources`: the temporal modes' history follows it, as it
// follows anything moving, and a paused page's rest starts again).
//
// The outcrops lose their stones one by one (things/outcrop/Draw.ts).
//
// The plants (`plantView`): the things people may take (things/Placed.ts `resource`), each kind's
// instances (render's vegetation/PlantInstances.ts) sized in place (`resize`: 0 hides a plant), so
// their draws, the culls and the levels, the sun's map and the highlight's copies
// (ResourceHighlight.ts) follow. The plants find their resources by their feet, as the thing gathers
// them: a resource at `left` keeps its first `left` plants in the roster's order, at `size`, and hides
// the rest, so a clump's go from the last and a tree's one stands while its `left` is above 0. A cut
// plant leaves nothing behind. What was baked from the plants as
// they were placed stays: the groves' ambient light and floor, the meadow's thinning under
// the groves, the seabirds' crowns
// (life/birds/BirdAir.ts: no bird perches on a crown, and every perch keeps clear of every crown
// placed, so none lies under a tree that grows back).

/** The scene event a `show` that changed what stands raises (render's post/SceneEvents.ts). */
const resourceEvent = declareSceneEvents( { 'resources': false } );

/** The island's resources as the game's rules leave them (see the header). */
export interface IslandResources {
	/** Draws each resource at the units `left` of it by its id, an id not listed full, and each tree
	 * and shrub at its `size` (0 to 1) by its id, an id not listed grown. */
	show( left: Readonly<Record<string, number>>, size?: Readonly<Record<string, number>> ): void;
}

/** A part of the island's resources: `show` true when it changed what stands. */
export interface ResourcePart {
	show( left: Readonly<Record<string, number>>, size: Readonly<Record<string, number>> ): boolean;
}

/** The island's resources and the outcrops' parts the highlight draws (ResourceHighlight.ts). */
export interface ResourceView extends IslandResources {
	outcrops: OutcropView;
}

/** The island's resources: the outcrops and the plants, shown together; `changed` runs after a
 * `show` that changed what stands (see the header). */
export function resourceView( outcrops: OutcropView, plants: ResourcePart, changed: () => void ): ResourceView {

	return {
		outcrops,
		show( left, size = {} ) {

			// (both shown: each part keeps its own state)
			const stones = outcrops.show( left, size ), standing = plants.show( left, size );
			if ( ! stones && ! standing ) return;
			changed();
			resourceEvent( 'resources' );

		},
	};

}

/** A thing people may take and its instances. */
export interface PlantResources { thing: AnyThing; plants: PlantInstances }

/** The plants of `kinds` shown at the amounts (see the header). */
export function plantView( kinds: readonly PlantResources[] ): ResourcePart {

	const groups = kinds.map( ( { thing: { name, resource }, plants } ) => ( {
		plants, resources: resource!.gather( plants.plants ).map( ( gathered ) => ( { id: resourceId( name, gathered ), members: gathered.members } ) ),
	} ) );
	const sizes: [ number, number ][] = [];
	return {
		show( left, size ) {

			let changed = false;
			for ( const { plants, resources } of groups ) {

				sizes.length = 0;
				for ( const { id, members } of resources ) {

					const units = left[ id ] ?? members.length, grown = size[ id ] ?? 1;
					members.forEach( ( i, k ) => sizes.push( [ i, k < units ? grown : 0 ] ) );

				}
				if ( plants.resize( sizes ) ) changed = true;

			}
			return changed;

		},
	};

}

/** The amounts the `amounts` option names (`<id>=<left>[@<size>]`, `;` between them:
 * `pine:212,87=0;bamboo:40,12=3;pine:200,90=1@0.5`), as `show` takes them. */
export function readAmounts( text: string ): [ Record<string, number>, Record<string, number> ] {

	const left: Record<string, number> = {}, size: Record<string, number> = {};
	for ( const entry of text.split( ';' ).filter( ( e ) => e.trim() !== '' ) ) {

		const m = /^\s*([a-z]+:-?\d+,-?\d+)=(\d+(?:\.\d+)?)(?:@(\d+(?:\.\d+)?))?\s*$/.exec( entry );
		if ( ! m ) throw new RangeError( `amounts: '${ entry }' is not <id>=<left>[@<size>]` );
		left[ m[ 1 ] ] = Number( m[ 2 ] );
		if ( m[ 3 ] !== undefined ) size[ m[ 1 ] ] = Number( m[ 3 ] );

	}
	return [ left, size ];

}
