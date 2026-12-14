// The plant kinds' sites and the numbers each kind's form is drawn from (the plant bed's too).
//
// The site each plant kind is drawn at (a foot, a turn, a scale, a prototype, a tint; a palm's
// trunk too) and the numbers a site of each kind is drawn from: the plant bed lays its rows and
// patches by them (PlantBed.ts), and the island's own placement (IslandPlants.ts) takes each kind's
// scales, prototypes and sink from them, so a kind looks alike wherever it stands. Plain numbers
// and no three.js: the world's workers place the island's plants with them (LandPlacement.ts).

export const BED = {
	radius: 24, // the bed's disc (m): every plant of it stands inside
	clear: 30, // the disc cleared of the island's culms (m): a ring of open meadow round the bed, so its plants read against the meadow and not a grove's
	inset: 1, // the disc's least distance in from the cliff's edge (m)
	lattice: 2, // the candidates' spacing (m)
	rows: 6, // the rows' distance either side of the centre along the bearing (m)
	defaultSpacing: 1.2, // the default plant's spacing in its patch (m)
	// the kinds in their order along the rows: each slot's width along the row and its patch's
	// radius (m), the broadleaf's wide enough for a crown; every patch inside the bed's disc
	kinds: [
		{ kind: 'default', width: 5, patch: 2 },
		{ kind: 'bamboo', width: 7, patch: 3 },
		{ kind: 'fern', width: 5, patch: 2 },
		{ kind: 'banana', width: 6, patch: 2.5 },
		{ kind: 'broadleaf', width: 11, patch: 4 },
		{ kind: 'palm', width: 10, patch: 3 },
	] as const,
	// the broadleaf patch: its trees on a ring of the patch's radius, the prototypes in turn, each
	// turned and scaled by a hash of its number (scale from the first to the second)
	trees: { count: 3, scale: [ 0.85, 1.1 ] as const },
	// the fern patch: a jittered lattice of `spacing` (m) in the patch's disc, each fern of a
	// prototype, turn, scale (tidewater's range) and tint by a hash of its cell; sunk `sink` (m) into
	// the ground (as tidewater's); its prototypes (Fern.ts FERN.seeds)
	ferns: { spacing: 1.1, scale: [ 0.75, 1.45 ] as const, sink: 0.03, prototypes: 3 },
	// the banana patch: a jittered lattice of `spacing` (m) in the patch's disc, each clump of a
	// prototype, turn, scale and seed by a hash of its cell; its prototypes (Banana.ts BANANA.seeds)
	bananas: { spacing: 2.2, scale: [ 0.85, 1.15 ] as const, prototypes: 2 },
	// the understory's rows: their distance either side of the centre along the bearing (m), and the
	// kinds in their order along the rows as `kinds`; each patch a jittered lattice of `spacing` (m),
	// each plant scaled from `scale[ 0 ]` to `scale[ 1 ]` (tidewater's ranges) and sunk `sink` (m, at
	// scale 1) into the ground; its prototypes (Herbs.ts HERBS seeds, Shrub.ts SHRUB variants)
	understory: {
		rows: 14,
		kinds: [
			{ kind: 'monstera', width: 6, patch: 2, spacing: 1.3, scale: [ 0.8, 1.4 ] as const, sink: 0.04, prototypes: 2 },
			{ kind: 'elephantEar', width: 6, patch: 2, spacing: 1.4, scale: [ 0.95, 1.5 ] as const, sink: 0.04, prototypes: 2 },
			{ kind: 'heliconia', width: 6, patch: 2, spacing: 1.1, scale: [ 0.85, 1.2 ] as const, sink: 0.04, prototypes: 2 },
			{ kind: 'strelitzia', width: 6, patch: 2, spacing: 1.1, scale: [ 0.85, 1.15 ] as const, sink: 0.03, prototypes: 2 },
			{ kind: 'shrub', width: 7, patch: 2.5, spacing: 2, scale: [ 0.75, 1.3 ] as const, sink: 0.08, prototypes: 2 },
		] as const,
	},
	// the pines: their distance behind the centre along the bearing, their places across it (m, the
	// middle one first), and the others' scales
	pines: { behind: 21, across: [ 0, - 7, 7 ] as const, scale: [ 0.85, 1.1 ] as const },
	// the palms: the single's trunk height (m), the share of it its top leans out (Palm.ts palmBend)
	// and its curve; the grove's palms on a ring of the patch's radius, the prototypes in turn, each
	// leaning out from the ring's middle, its height, crown scale, lean and curve by a hash of its
	// number (tidewater's beach palms halfway up the beach: their heights, scales and leans); its
	// prototypes (Palm.ts PALM.seeds)
	palms: {
		single: { height: 10, lean: 0.2, curve: 0.6 },
		count: 4, height: [ 7, 13.5 ] as const, scale: [ 0.85, 1.17 ] as const, lean: [ 0.14, 0.34 ] as const, prototypes: 2,
	},
};

export type BedKind = typeof BED.kinds[ number ][ 'kind' ];
export type UnderstoryKind = typeof BED.understory.kinds[ number ][ 'kind' ];

/** A broadleaf tree of the bed (Broadleaf.ts): its foot, its turn, its height's scale over the
 * prototype's, its prototype and its place on the leaves' tint (0..1). */
export interface BroadleafSite { x: number; y: number; z: number; yaw: number; scale: number; prototype: number; tint: number }

/** A fern of the bed (Fern.ts), as a broadleaf tree's site. */
export type FernSite = BroadleafSite;

/** A banana clump of the bed (Banana.ts), as a broadleaf tree's site, its `tint` the clump's seed
 * (0..1). */
export type BananaSite = BroadleafSite;

/** A palm of the bed (Palm.ts), as a broadleaf tree's site (`scale` its crown's and girth's, `yaw`
 * the way it leans, `tint` its seed), with its trunk's height (m), the share of it its top leans
 * out and its curve (0 straight, 1 upright at the top: Palm.ts palmBend). */
export type PalmSite = BroadleafSite & { height: number; lean: number; curve: number };
