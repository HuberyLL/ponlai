import type { PlantGround } from '../world/IslandPlants.ts';
import { edgeShade, shade } from './arranged/Shade.ts';
import { meadowIslands } from './arranged/MeadowIslands.ts';
import { skirt } from './arranged/Skirt.ts';
import { bamboo } from './bamboo/Place.ts';
import { banana } from './banana/Place.ts';
import { broadleaf } from './broadleaf/Place.ts';
import { elephantEar } from './elephantEar/Place.ts';
import { fern } from './fern/Place.ts';
import { heliconia } from './heliconia/Place.ts';
import { monstera } from './monstera/Place.ts';
import { palm } from './palm/Place.ts';
import { pine } from './pine/Place.ts';
import type { Grown, Range } from './Planting.ts';
import { shrub } from './shrub/Place.ts';
import { strelitzia } from './strelitzia/Place.ts';

// The island's things as data: what each says of where it stands, and the order they take the ground in.
//
// A thing is one folder here (`things/palm/`) and its line in two lists: `PLACED` below, for where
// it stands, and `DRAWN` (things/Drawn.ts), for how it is drawn. Nobody else names it. Whoever needs
// something of the plants asks every thing for it through `standing`: the outcrops the ground each
// keeps clear (`room`), the birds what stands over the land (`crown`), the crabs what they live
// under (`trunk`), the roster what people may take (`resource`), the plant bed its plants (`bed`).
// So a thing is added or removed without a change to any of them.
//
// A thing has to give a name and a room; the rest only where it holds for it. One that stands by
// itself gives `place`. Several that stand mixed, each keeping clear of the others as they come, are
// placed by an arrangement (things/arranged/), which names the things it is made of: `ARRANGED`.
//
// This half runs in the world's workers and in node, so it holds plain data and imports no three.js,
// and it is part of the generator: a change here or in a thing's Place.ts generates the island again
// (world/WorldSeed.ts). What only the drawing reads belongs in the drawing's half.

/** Where one of a thing stands: its foot (m), and its scale over its prototype's (1 if not given). A
 * thing adds the numbers it is drawn with. */
export interface ThingFoot { x: number; y: number; z: number; scale?: number }
/** The numbers of most things: a foot, its turn, its scale, its prototype and its seed (0..1). */
export interface ThingSite extends ThingFoot { yaw: number; scale: number; prototype: number; tint: number }

/** Every thing's sites, by its name. A land without its plants holds none. */
export type ThingSites = Partial<Record<string, readonly ThingFoot[]>>;

/** What everything is placed on: the land (IslandPlants.ts `PlantGround`) and the steps of one
 * placement. */
interface Ground extends PlantGround {
	/** whether ( x, z ) lies on the land's top, `inset` m in from the cliff's edge */
	onTop( x: number, z: number, inset: number ): boolean;
	/** visits every cell of a world lattice of `cell` m over the land, in row order */
	lattice( cell: number, visit: ( i: number, j: number ) => void ): void;
}

/** What a thing is placed on. */
export interface ThingGround extends Ground {
	/** takes the ground at ( x, z ) for one of the thing, by its room; false where something placed
	 * before it holds it */
	keep( x: number, z: number ): boolean;
}

/** What an arrangement is placed on, with everything placed before it. */
export interface ArrangedGround extends Ground {
	/** the sites so far, each kind's list growing as it is planted */
	sites: ThingSites;
	/** the crowns the woods are made of (`PlacedThing.canopy`), in the things' order */
	canopies: readonly Canopy[];
	/** stands one of `thing` at ( x, z ) with its `own` numbers; false where something holds the ground */
	plant( thing: AnyThing, x: number, z: number, own: Grown ): boolean;
	/** plants a group whole: where `place` answers that too little of it stood, all of it is taken back */
	group( place: () => boolean ): boolean;
}
/** A crown over the ground: its trunk's place, how far it reaches (m) and the shade's plants under it. */
export interface Canopy { x: number; z: number; reach: number; under: { count: Range; ring: Range } }

/** Several things placed mixed, in one pass. */
export type Arrangement<G = ArrangedGround> = ( ground: G ) => void;
/** What the page's own arrangements are placed on (IslandPlants.ts `plantIsland`). */
export type PageGround = Omit<ArrangedGround, 'sand' | 'walk'>;

/** A thing's plants on the plant bed (world/PlantBed.ts) and in its stand. */
export interface ThingBed<S extends ThingFoot> {
	/** the row it stands in, counted out from the bed's middle, and the width of its slot there (m) */
	row: 0 | 1 | 2;
	width: number;
	/** the room each keeps in the stand (m, a crown's width), planted by the thing's `grow`; none if not
	 * given */
	spacing?: number;
	/** the single at `one`, then the patch about `patch`; `seat` gives a point's foot, `toward` the
	 * way to the coast, `stream( i, j )` a generator of its own for each pair */
	lay( at: { one: Point; patch: Point; toward: Point; seat: ( x: number, z: number ) => Foot; stream: ( i: number, j: number ) => () => number } ): S[];
}
interface Point { x: number; z: number }
interface Foot extends Point { y: number }

/** What people may take of a thing: how its plants make up the resources the game's rules count
 * (world/Resources.ts). */
export interface ThingResource<S extends ThingFoot> {
	/** how large one is, as the rules read it */
	size( site: S ): number;
	/** the resources the plants at `feet` make, in the roster's order */
	gather( feet: readonly Point[] ): Gathered[];
	/** whether a resource is a clump of a stand: clumps side by side are one patch
	 * (world/ResourcePatches.ts) */
	clumped: boolean;
}
/** One resource: its cell of a world lattice, which names it, and its plants (their places in the feet
 * given), the last of them the first to go. */
export interface Gathered { i: number; j: number; members: number[] }

export interface PlacedThing<S extends ThingFoot = ThingSite> {
	/** its name: its sites' key, and its resource's kind */
	name: string;
	/** the room it keeps clear of what else is placed (m): two plants stand at least half the sum of
	 * their rooms apart; 0 holds no ground at all */
	room: number;
	/** where it stands by itself, from the land and the seeded fields alone, each foot on
	 * `ground.height` */
	place?( ground: ThingGround ): S[];
	/** the numbers of one drawn from `rng`, for whoever plants it elsewhere; its scale at `size` (0..1)
	 * of its range, drawn if not given */
	grow?( rng: () => number, size?: number ): Grown<S>;
	/** how deep its foot is sunk into the ground (m) */
	sink?( site: S ): number;
	/** given where the game's rules may take it */
	resource?: ThingResource<S>;
	/** a crown the woods are made of: how far it reaches from the trunk at scale 1 (m), and the shade's
	 * plants under it, so many in a ring of so many metres round the trunk. The woods' skirt runs
	 * round it (arranged/Skirt.ts), the outcrops and the meadow's islands keep off it */
	canopy?: { reach: number; under: { count: Range; ring: Range } };
	/** what stands over the land where a bird flies: the crown's middle, its top over the foot and
	 * its reach (m) */
	crown?( site: S ): { x: number; z: number; height: number; reach: number };
	/** a trunk the crabs live at: its radius with the roots' flare (m), and whether it grows on the
	 * beaches' sand, where the small crabs live round its foot */
	trunk?: { r: number; beach: boolean };
	bed?: ThingBed<S>;
}

/** A thing, whatever its sites hold beside a foot. */
export type AnyThing = PlacedThing<ThingFoot>;

/** The things in the order they take the ground: each keeps clear of those before it, so the order
 * is part of the world. Those without a `place` of their own stand in the arrangements, and their
 * order here is the roster's alone (world/Resources.ts). */
export const PLACED: readonly AnyThing[] = [
	bamboo,
	broadleaf,
	pine,
	palm,
	banana,
	monstera,
	elephantEar,
	heliconia,
	strelitzia,
	shrub,
	fern,
];

/** The arrangements, after the things and in this order, part of the world too. */
export const ARRANGED: readonly Arrangement[] = [
	skirt,
	meadowIslands,
	shade,
];

/** The arrangements that need the cliff's real edge, which only the page has: placed there, after the
 * outcrops (IslandPlants.ts `plantIsland`). Nothing the game's rules read stands in them. */
export const ARRANGED_ON_PAGE: readonly Arrangement<PageGround>[] = [
	edgeShade,
];

/** Every site of `sites` with its thing, in the things' order. */
export function standing( sites: ThingSites ): [ AnyThing, ThingFoot ][] {

	return PLACED.flatMap( ( thing ) => ( sites[ thing.name ] ?? [] ).map( ( site ): [ AnyThing, ThingFoot ] => [ thing, site ] ) );

}

/** The ground the plants of `sites` hold, each its room, in the things' order. */
export function rooms( sites: ThingSites ): { x: number; z: number; room: number }[] {

	return standing( sites ).flatMap( ( [ { room }, { x, z } ] ) => room > 0 ? [ { x, z, room } ] : [] );

}

/** The crowns the woods of `sites` are made of, in the things' order. */
export function canopies( sites: ThingSites ): Canopy[] {

	return standing( sites ).flatMap( ( [ { canopy }, { x, z, scale = 1 } ] ) => canopy ? [ { x, z, reach: canopy.reach * scale, under: canopy.under } ] : [] );

}

/** `site` of `thing`, whose foot is on the ground's height, sunk as the thing asks. */
export function sunk( thing: AnyThing, site: ThingFoot ): ThingFoot {

	return thing.sink ? { ...site, y: site.y - thing.sink( site ) } : site;

}
