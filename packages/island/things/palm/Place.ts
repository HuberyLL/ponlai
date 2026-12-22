import { hash3i } from '../../../render/data.ts';
import { range, stream } from '../../world/PlantSites.ts';
import { beachShare, inlandDepth, swellFacing } from '../../world/Terrain.ts';
import type { PlacedThing, ThingGround, ThingSite } from '../Placed.ts';

// Where the coconut palms stand, and what the rest of the island asks of them.
//
// On a beach, above its swash, alone or in groups of a few, leaning out to the sea. Each cell of a
// world lattice (`cell`) looks for a point on a beach's sand (`sand`, at least `above` m over the
// sea, where the coast is beach: Terrain.ts `beachShare`) and, by its own draw (`chance`), starts a
// group there, so their count follows the beach's length, up to `most` (the groups first by a hash
// of their cell) where a beach runs all the way round; `above` keeps them over the swash, on the
// beach's upper half. A land that holds fewer than `assured` palms that way (a short beach) takes
// the groups of the beach's cells that lost their draw, and where that is still too few (a very
// short beach, or none) groups on the top of its coast in the lee (`coast`: between the cliff's edge
// and the coast's walk, where people walk, leaning out over the sea), until it holds them.

/** The palms' placement (see the header). */
export const PALMS = {
	cell: 8, tries: 12, sand: 0.6, above: 0.45, beach: 0.5, chance: 0.5, group: [ 1, 4 ] as const, spread: 2.6, most: 12,
	// the palms every world holds at least (the first islanders drink their coconuts), and where
	// more stand while it holds fewer: the top of the coast `inset` m in from the cliff's edge and
	// under `inland` m in from the coast, where it faces the swell less than `lee` (Terrain.ts
	// `swellFacing`: the lee, where a beach would be)
	assured: 4, coast: { salt: 5507, inset: 1.2, inland: 5, lee: 0 },
	// what each is drawn from: its trunk's height (m), its crown's and girth's scale, the share of its
	// height its top leans out and its prototype (Draw.ts PALM.seeds): tidewater's beach palms halfway
	// up the beach
	height: [ 7, 13.5 ] as const, scale: [ 0.85, 1.17 ] as const, lean: [ 0.14, 0.34 ] as const, prototypes: 2,
	// how far the crown's fronds reach from its axis (m, at scale 1): its longest arching out, about
	reach: 5,
};

/** A palm: `scale` its crown's and girth's, `yaw` the way it leans, `tint` its seed, with its
 * trunk's height (m), the share of it its top leans out and its curve (0 straight, 1 upright at the
 * top: Draw.ts `palmBend`). */
export type PalmSite = ThingSite & { height: number; lean: number; curve: number };

// a palm's own numbers, in the order they are drawn
const drawn = ( rng: () => number ) => ( {
	prototype: Math.floor( rng() * PALMS.prototypes ), tint: rng(),
	height: range( PALMS.height, rng() ), scale: range( PALMS.scale, rng() ), lean: range( PALMS.lean, rng() ), curve: rng(),
} );

type Group = { at: { x: number; z: number }; rng: () => number; rank: number };

function place( ground: ThingGround ): PalmSite[] {

	const P = PALMS, g = ground.terrain, top = ground.height, palms: PalmSite[] = [];
	const onBeach = ( x: number, z: number ) => beachShare( g, x, z ) >= P.beach && ground.sand( x, z ) >= P.sand && top( x, z ) >= P.above;
	// a group's first palm: the first of a cell's `tries` points where `fits` lets it, from its stream
	const found = ( i: number, j: number, rng: () => number, fits: ( x: number, z: number ) => boolean ): Group | null => {

		for ( let t = 0; t < P.tries; t ++ ) {

			const x = ( i + rng() ) * P.cell, z = ( j + rng() ) * P.cell;
			if ( fits( x, z ) ) return { at: { x, z }, rng, rank: hash3i( i, j, 5503 ) };

		}
		return null;

	};
	const groups: Group[] = [], lost: { i: number; j: number; rng: () => number }[] = [];
	ground.lattice( P.cell, ( i, j ) => {

		const rng = stream( i, j, 5501 );
		if ( rng() >= P.chance ) return void lost.push( { i, j, rng } );
		const group = found( i, j, rng, onBeach );
		if ( group ) groups.push( group );

	} );
	// the groups in their ranks' order while `more` holds, each palm where `fits` lets it
	const plantGroups = ( list: ( Group | null )[], fits: ( x: number, z: number ) => boolean, more: () => boolean ) => {

		const sorted = list.filter( ( q ) => q !== null ).sort( ( a, b ) => a.rank - b.rank );
		for ( const { at, rng } of sorted ) {

			if ( ! more() ) break;
			const n = Math.round( range( P.group, rng() ) );
			for ( let k = 0; k < n && palms.length < P.most; k ++ ) {

				const a = rng() * Math.PI * 2, r = k === 0 ? 0 : P.spread * ( 0.6 + 0.8 * rng() );
				const x = at.x + Math.cos( a ) * r, z = at.z + Math.sin( a ) * r;
				// out to the sea: down the land's distance, turned a little
				const e = 1, out = Math.atan2( inlandDepth( g, x, z - e ) - inlandDepth( g, x, z + e ), inlandDepth( g, x - e, z ) - inlandDepth( g, x + e, z ) ) + ( rng() - 0.5 ) * 0.8;
				const own = drawn( rng );
				if ( ! fits( x, z ) || ! ground.keep( x, z ) ) continue;
				palms.push( { x, y: top( x, z ), z, yaw: out, ...own } );

			}

		}

	};
	plantGroups( groups, onBeach, () => true );
	// too few palms (a short beach): the groups of the beach's cells that lost their draw
	const few = () => palms.length < P.assured;
	if ( few() ) plantGroups( lost.map( ( c ) => found( c.i, c.j, c.rng, onBeach ) ), onBeach, few );
	// still too few (no beach, or a very short one): the top of the coast in its lee, between the
	// cliff's edge and the coast's walk, where people walk
	if ( few() ) {

		const C = P.coast;
		const onCoast = ( x: number, z: number ) => ground.onTop( x, z, C.inset ) && inlandDepth( g, x, z ) < C.inland && swellFacing( g, x, z ) < C.lee && ground.walk( x, z );
		const sites: ( Group | null )[] = [];
		ground.lattice( P.cell, ( i, j ) => void sites.push( found( i, j, stream( i, j, C.salt ), onCoast ) ) );
		plantGroups( sites, onCoast, few );

	}
	return palms;

}

export const palm: PlacedThing<PalmSite> = {
	name: 'palm',
	room: 5,
	place,
	resource: true,
	// the trunk's top `lean` of its height out along its turn and its height over the foot (Draw.ts
	// `palmBend`'s curve ends there), and the fronds' reach round it
	crown( site ) {

		const out = site.lean * site.height;
		return { x: site.x + Math.cos( site.yaw ) * out, z: site.z + Math.sin( site.yaw ) * out, height: site.height, reach: PALMS.reach * site.scale };

	},
	trunk: { r: 0.35, beach: true },
	bed: {
		width: 10, patch: 3, spacing: 6,
		// the single the first prototype at 10 m, leaning toward the coast; the patch a ring of the
		// prototypes in turn, each leaning out from the ring's middle, as palms in a clump do
		lay( { one, patch, toward, seat, stream } ) {

			const palms: PalmSite[] = [ { ...seat( one.x, one.z ), yaw: Math.atan2( toward.z, toward.x ), scale: 1, prototype: 0, tint: 0.5, height: 10, lean: 0.2, curve: 0.6 } ];
			for ( let k = 0, count = 4; k < count; k ++ ) {

				const rng = stream( k, 5000 );
				const a = k / count * Math.PI * 2 + rng();
				palms.push( {
					...seat( patch.x + Math.cos( a ) * this.patch, patch.z + Math.sin( a ) * this.patch ), yaw: a, prototype: k % PALMS.prototypes, tint: rng(),
					height: range( PALMS.height, rng() ), scale: range( PALMS.scale, rng() ), lean: range( PALMS.lean, rng() ), curve: rng(),
				} );

			}
			return palms;

		},
		grow: ( foot, rng ) => ( { ...foot, yaw: rng() * Math.PI * 2, ...drawn( rng ) } ),
	},
};
