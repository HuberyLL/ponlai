// What people have made of a land: where they live, what stands there, the ways between and the ground they work.
//
// Places are found on a land ( `LivedSite` ), each may be laid out on the ground it has ( `LivedPlan` ), and all of it is written down
// for the page as plain numbers ( format.ts ). Everything is a function of the land and the seed, never of the clock.
//
// Lengths are metres, x to the east, z to the south, y up. A thing turned by 0 has its front to + z; turned by `a` its own
// place ( u to its right, v to its front ) lies at x + u cos a + v sin a, z - u sin a + v cos a.

/** What a place is. */
export type SiteKind = 'village' | 'town' | 'capital' | 'nation' | 'city' | 'market' | 'sect' | 'hermitage' | 'ruin' | 'shrine' | 'hidden' | 'landmark';
/** One place where somebody lives or something stands. */
export interface LivedSite {
	kind: SiteKind;
	x: number; z: number;
	/** how far it reaches from its middle, about */
	size: number;
	/** what it is called, where it has a name; and which way of building is its own ( game/content/places ) */
	name?: string; style?: string;
	/** how much spirit energy there is, 0 to 1, and how much of it is of metal, wood, water, fire and earth, together 1 */
	qi: number; five: readonly [ number, number, number, number, number ];
	/** its own lot: what differs from one to the next comes of it */
	seed: number;
}

/** One thing that stands somewhere: a kind that things.json tells of. Without `y` it stands on the ground under its middle. */
export interface Stand { kind: string; x: number; z: number; y?: number; turn: number; size?: number }
/** A way: trodden earth, a road with ruts, one laid with stone, and the broad one of a city. `half`: half its width. */
export type WayKind = 'path' | 'road' | 'paved' | 'great';
export interface Way { kind: WayKind; half: number; line: readonly ( readonly [ number, number ] )[] }
/** Ground that is worked: trodden bare, paved with stone, under water for rice, ploughed, sown with herbs in beds, or only kept free of trees. */
export type PlotKind = 'yard' | 'paving' | 'paddy' | 'field' | 'herbs' | 'clear';
/** A plot is a rectangle, `half` of it to its right and to its front, turned as a thing is. */
export interface Plot { kind: PlotKind; x: number; z: number; half: readonly [ number, number ]; turn: number }
/** What a place comes to once it is laid out. */
export interface LivedPlan { stands: Stand[]; ways: Way[]; plots: Plot[] }
