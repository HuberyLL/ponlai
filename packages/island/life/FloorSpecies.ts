// The colours of the sea floor's fixed life.
//
// The sea floor's fixed life: each kind's colours (sRGB hex albedo) and roughness, as it looks
// under clear water in daylight close up, before the water's own absorption (the light under the
// water takes that: Underwater.ts).
//
// The values: the tape seagrass's leaves are a dark green, the old ones brown at their tips where
// epiphytes settle. The Acropora tables and thickets of a reef flat are the browns of their
// zooxanthellae, from a golden brown through olive to tan, and dark beside the sand: a brown coral
// reflects about a tenth of the light at its green-yellow peak and less in the blue, a third of
// what the sand does (Hochberg, Atkinson and Andréfouët 2003, "Spectral reflectance of coral reef
// bottom-types worldwide"). Only the growing edge is paler, where the young skeleton has few
// zooxanthellae yet: a table's thin rim is a cream, a branch's tip a tan. A table's colonies differ
// more than a thicket's, within the browns: a golden, an olive, a grey, a reddish and a pale tan
// one beside the plain brown, none of them a clear hue (and each a little warmer than it reads in
// the hand: the water takes the red out of what lies under it). Sargassum is an olive brown, golden
// only on its young upper laterals, which the light reaches. Each kind has a few morphs; a
// stand of corals is mostly of one (FloorLife.ts). The animals that lie on the floor (the giant
// clam, the sea cucumber, the sea stars) have their values beside their palettes.

export interface FloorPalette {
	// the morphs' main colours, and their tips' or rims' (the same index)
	main: readonly number[];
	tip: readonly number[];
	rough: number;
}

/** How much of the light the seagrass's and the Sargassum's leaves let through (Underwater.ts
 * `translucency`): thin leaves, as the bamboo's on the land (things/bamboo/Materials.ts
 * LEAF_TRANSLUCENCY); a coral lets none. */
export const LEAF_TRANSLUCENCY = 0.5;

export const ENHALUS: FloorPalette = { main: [ 0x46682a, 0x4e6e2c, 0x56702a ], tip: [ 0x5a5636, 0x5e5a38, 0x565234 ], rough: 0.5 };
export const SARGASSUM: FloorPalette = { main: [ 0x4a3c1c, 0x50401e, 0x463e20 ], tip: [ 0x786230, 0x806832, 0x6e6032 ], rough: 0.5 };
export const TABLE_CORAL: FloorPalette = {
	main: [ 0x5a4226, 0x54472a, 0x664a28, 0x4c3e28, 0x6e5230, 0x594834, 0x564a2a, 0x786240, 0x5e402c ],
	tip: [ 0xa08a62, 0x9a8e68, 0xa8926a, 0x8a7c5e, 0xb09868, 0x9e8e74, 0x9c9266, 0xbca880, 0xa8886a ],
	rough: 0.85,
};
// A giant clam's mantle is a blue, a turquoise green, a golden brown or an olive (`main`), spotted and
// rimmed with a second colour (`tip`): the colours are its pigment cells' over the brown of its
// symbiotic algae. Its shell is a grey cream, patched with the pink of coralline crusts.
export const GIANT_CLAM: FloorPalette = { main: [ 0x2a5c9a, 0x2c7868, 0x7a6232, 0x5a5030 ], tip: [ 0x62b4d4, 0xb49a3c, 0x3e9c9a, 0x4ea6c8 ], rough: 0.35 };
/** The giant clam's shell: its colours (one picked per clam), its coralline crusts' and its
 * roughness. */
export const CLAM_SHELL = { colours: [ 0xa29a8a, 0x928e84, 0xaaa08c ], crust: 0x8a6c72, rough: 0.7 } as const;
// The black sea cucumber is black, browner on its sole.
export const SEA_CUCUMBER: FloorPalette = { main: [ 0x161411, 0x1b1814 ], tip: [ 0x30281e, 0x342a20 ], rough: 0.45 };
// The slender sea stars (Linckia): a royal blue (Linckia laevigata's commonest colour), an orange, a
// red, a khaki or a violet, each mottled a little paler (`tip`). The horned sea star (Protoreaster
// nodosus) is a cream, a tan or a red orange with dark brown horns (`tip`).
export const SEA_STAR: FloorPalette = { main: [ 0x1c4aa8, 0x2056b4, 0xc0602a, 0xb23a2a, 0x8a7650, 0x6a4a96 ], tip: [ 0x3a6cc8, 0x4078d0, 0xd88a4a, 0xd0604a, 0xa89468, 0x8c6cb4 ], rough: 0.6 };
export const HORNED_STAR: FloorPalette = { main: [ 0xc4ac84, 0xb48c5c, 0xb04a2c, 0xa8683c ], tip: [ 0x2a1c16, 0x2e2018, 0x1e1410, 0x3a2418 ], rough: 0.7 };
export const BRANCHING_CORAL: FloorPalette ={ main: [ 0x653e20, 0x5e4224, 0x70441f, 0x543a22 ], tip: [ 0xae7e4c, 0xa87a52, 0xb4844a, 0x9e7450 ], rough: 0.85 };
