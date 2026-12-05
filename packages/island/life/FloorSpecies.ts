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
// zooxanthellae yet: a table's thin rim is a cream, a branch's tip a tan. Sargassum is a golden to
// olive brown, paler, more golden, on its young upper laterals. Each kind has a few morphs; a
// stand of corals is mostly of one (FloorLife.ts).

export interface FloorPalette {
	// the morphs' main colours, and their tips' or rims' (the same index)
	main: readonly number[];
	tip: readonly number[];
	rough: number;
}

/** How much of the light the seagrass's and the Sargassum's leaves let through (Underwater.ts
 * `translucency`): thin leaves, as the bamboo's on the land (world/BambooMaterials.ts
 * LEAF_TRANSLUCENCY); a coral lets none. */
export const LEAF_TRANSLUCENCY = 0.5;

export const ENHALUS:FloorPalette = { main: [ 0x46682a, 0x4e6e2c, 0x56702a ], tip: [ 0x5a5636, 0x5e5a38, 0x565234 ], rough: 0.5 };
export const SARGASSUM: FloorPalette = { main: [ 0x74521f, 0x7c5a22, 0x6a5226 ], tip: [ 0x96722a, 0xa07a2e, 0x866c30 ], rough: 0.5 };
export const TABLE_CORAL: FloorPalette = { main: [ 0x5a4226, 0x54472a, 0x664a28, 0x4c3e28, 0x6e5230 ], tip: [ 0xa08a62, 0x9a8e68, 0xa8926a, 0x8a7c5e, 0xb09868 ], rough: 0.85 };
export const BRANCHING_CORAL: FloorPalette = { main: [ 0x653e20, 0x5e4224, 0x70441f, 0x543a22 ], tip: [ 0xae7e4c, 0xa87a52, 0xb4844a, 0x9e7450 ], rough: 0.85 };
