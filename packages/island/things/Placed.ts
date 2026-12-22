import type { PlantGround } from '../world/IslandPlants.ts';
import { palm } from './palm/Place.ts';

// The island's things as data: what each says of where it stands, and the order they take the ground in.
//
// A thing is one folder here (`things/palm/`) and its line in two lists: `PLACED` below, for where
// it stands, and `DRAWN` (things/Drawn.ts), for how it is drawn. Nobody else names it. Whoever needs
// something of the plants asks every thing for it through `standing`: the outcrops the ground each
// keeps clear (`room`), the birds what stands over the land (`crown`), the crabs what they live
// under (`trunk`), the roster what people may take (`resource`), the plant bed its plants (`bed`).
// So a thing is added or removed without a change to any of them.
//
// A thing has to give a name, a room and `place`; the rest only where it holds for it.
//
// This half runs in the world's workers and in node, so it holds plain data and imports no three.js,
// and it is part of the generator: a change here or in a thing's Place.ts generates the island again
// (world/WorldSeed.ts). What only the drawing reads belongs in the drawing's half.

/** Where one of a thing stands: its foot (m), its turn, its scale over its prototype's, its
 * prototype and its seed (0..1). A thing may add numbers of its own. */
export interface ThingSite { x: number; y: number; z: number; yaw: number; scale: number; prototype: number; tint: number }

/** Every thing's sites, by its name. A land without its plants holds none. */
export type ThingSites = Partial<Record<string, readonly ThingSite[]>>;

/** What a thing is placed on: the land (IslandPlants.ts `PlantGround`) and the steps of one
 * placement. */
export interface ThingGround extends PlantGround {
	/** whether ( x, z ) lies on the land's top, `inset` m in from the cliff's edge */
	onTop( x: number, z: number, inset: number ): boolean;
	/** visits every cell of a world lattice of `cell` m over the land, in row order */
	lattice( cell: number, visit: ( i: number, j: number ) => void ): void;
	/** takes the ground at ( x, z ) for one of the thing, by its room; false where something placed
	 * before it holds it */
	keep( x: number, z: number ): boolean;
}

/** A thing's plants on the plant bed (world/PlantBed.ts) and in its stand. */
export interface ThingBed<S extends ThingSite> {
	/** the width of its slot along the row and its patch's radius (m) */
	width: number;
	patch: number;
	/** the room each keeps in the stand (m, a crown's width) */
	spacing: number;
	/** the single at `one`, then the patch about `patch`; `seat` gives a point's foot, `toward` the
	 * way to the coast, `stream( i, j )` a generator of its own for each pair */
	lay( at: { one: Point; patch: Point; toward: Point; seat: ( x: number, z: number ) => Foot; stream: ( i: number, j: number ) => () => number } ): S[];
	/** one of the thing at `foot`, drawn from `rng` */
	grow( foot: Foot, rng: () => number ): S;
}
interface Point { x: number; z: number }
interface Foot extends Point { y: number }

export interface PlacedThing<S extends ThingSite = ThingSite> {
	/** its name: its sites' key, and its resource's kind */
	name: string;
	/** the room it keeps clear of what else is placed (m): two plants stand at least half the sum of
	 * their rooms apart */
	room: number;
	/** where it stands, from the land and the seeded fields alone, each foot on `ground.height` */
	place( ground: ThingGround ): S[];
	/** whether each is a resource the game's rules may take (world/Resources.ts) */
	resource?: boolean;
	/** what stands over the land where a bird flies: the crown's middle, its top over the foot and
	 * its reach (m) */
	crown?( site: S ): { x: number; z: number; height: number; reach: number };
	/** a trunk the crabs live at: its radius with the roots' flare (m), and whether it grows on the
	 * beaches' sand, where the small crabs live round its foot */
	trunk?: { r: number; beach: boolean };
	bed?: ThingBed<S>;
}

/** The things in the order they take the ground: each keeps clear of those before it, so the order
 * is part of the world. They stand after the pines and before the bananas (world/IslandPlants.ts
 * `plantLand`, which places the kinds that are not things yet). */
export const PLACED: readonly PlacedThing[] = [
	palm,
];

/** Every site of `sites` with its thing, in the things' order. */
export function standing( sites: ThingSites ): [ PlacedThing, ThingSite ][] {

	return PLACED.flatMap( ( thing ) => ( sites[ thing.name ] ?? [] ).map( ( site ): [ PlacedThing, ThingSite ] => [ thing, site ] ) );

}
