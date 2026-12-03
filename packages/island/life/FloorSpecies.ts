// The colours of the sea floor's fixed life.
//
// The sea floor's fixed life: each kind's colours (sRGB hex albedo) and roughness, as it looks
// under clear water in daylight close up, before the water's own absorption (the light under the
// water takes that: Underwater.ts), so a red sea fan reads dark at depth as a real one does.
//
// The values: the seagrasses' leaves are a bright to olive green, the old ones brown at their tips
// where epiphytes settle, Cymodocea's a little paler and yellower than Thalassia's; the Acropora
// tables and bushes and the Porites domes of a fringing reef are mostly the tan and olive browns of their
// zooxanthellae, the growing rims and tips paler, and dark beside the sand: a brown coral reflects
// about a tenth of the light at its green-yellow peak and less in the blue, a third of what the
// sand does (Hochberg, Atkinson and Andréfouët 2003, "Spectral reflectance of coral reef
// bottom-types worldwide"). A reef seen from above is a mosaic, though: some morphs are greener,
// the Porites often cream to yellow-brown, and many Acropora carry blue or purple host pigments at
// their growing tips and rims, which reflect up to about twice a brown colony's;
// Dendronephthya's polyps are pink, red, orange or purple on a pale translucent stalk; the gorgonian
// fans red, orange or yellow; Diadema black, with an orange ring round its anus. The rock of an
// outcrop is grown over: olive-brown algal turf and fine silt on its top, the pink to mauve crusts
// of coralline algae on its sides (a crust reflects about as little as a brown coral, Hochberg et
// al. 2003), and on its shaded sides patches of encrusting sponge, purple, orange or yellow.
// Sargassum is a golden to yellow brown, paler still, more golden, on its young upper laterals; Holothuria leucospilota is black, a little browner on its
// sole. Each kind has a few morphs, one picked per individual. The stony corals' last morph is a
// dead colony, standing and grown over with a grey-brown turf of filamentous algae, no paler at its
// tips (FloorLife.ts `dead`). The small giant clam's mantle is a blue, a turquoise green or a
// golden brown (the blues and greens the light its iridophores scatter, the browns its symbiotic
// algae), spotted with another of these and banded with it along its rim; its shell, where it shows
// over the rock, a grey-cream grown over with the pink of coralline crusts.

export interface FloorPalette {
	// the morphs' main colours, and their tips', rims' or polyps' (the same index)
	main: readonly number[];
	tip: readonly number[];
	rough: number;
}

export const THALASSIA: FloorPalette = { main: [ 0x4f6a33, 0x5b6c35, 0x657038 ], tip: [ 0x6c6240, 0x71663f, 0x6a5f3d ], rough: 0.55 };
export const CYMODOCEA: FloorPalette = { main: [ 0x5c7136, 0x667539, 0x6f7a3c ], tip: [ 0x726a42, 0x786e40, 0x6e6640 ], rough: 0.55 };
export const TABLE_CORAL: FloorPalette = { main: [ 0x5e5036, 0x56603c, 0x7c6e4e, 0x5e5460, 0x5f5a49 ], tip: [ 0x9c9478, 0x94a084, 0xb4a888, 0x968c9e, 0x67624f ], rough: 0.82 };
export const BRANCHING_CORAL: FloorPalette = { main: [ 0x5c4c36, 0x56606c, 0x66586a, 0x70663e, 0x5c5847 ], tip: [ 0x9a8e88, 0x8aa2bc, 0xa490a8, 0xb8ac80, 0x65604d ], rough: 0.8 };
export const MASSIVE_CORAL: FloorPalette = { main: [ 0x6a5c3e, 0x5c6440, 0x8c7c50, 0x665248, 0x5e5947 ], tip: [ 0x80744f, 0x74804e, 0xa4945e, 0x7c685c, 0x64604c ], rough: 0.86 };
export const SOFT_CORAL: FloorPalette = { main: [ 0xe1d3cc, 0xe3d6c8, 0xdcd0d4 ], tip: [ 0xd8486e, 0xe0783a, 0xa84c9c, 0xc8344c ], rough: 0.6 };
export const SEA_FAN: FloorPalette = { main: [ 0xa8282c, 0xc6642e, 0xd2ac40 ], tip: [ 0xb83a36, 0xd27a3c, 0xdcbc58 ], rough: 0.72 };
export const URCHIN: FloorPalette = { main: [ 0x17151a ], tip: [ 0xd0602a ], rough: 0.38 };
export const SARGASSUM: FloorPalette = { main: [ 0x6a5424, 0x725a26, 0x62501f ], tip: [ 0x88722f, 0x907632, 0x7c6c2c ], rough: 0.5 };
export const SEA_CUCUMBER: FloorPalette = { main: [ 0x161411, 0x1b1814 ], tip: [ 0x30281e, 0x342a20 ], rough: 0.45 };
/** The encrusting sponges' colours on an outcrop's blocks. */
export const SPONGE = [ 0x5e3a6c, 0xb4602e, 0xbc9a3a ] as const;
export const GIANT_CLAM: FloorPalette = { main: [ 0x2a5c9a, 0x2c7868, 0x7a6232, 0x5a5030 ], tip: [ 0x62b4d4, 0xb49a3c, 0x3e9c9a, 0x4ea6c8 ], rough: 0.35 };
/** The giant clam's shell: its colours (one picked per clam), its coralline crusts' and its
 * roughness. */
export const CLAM_SHELL = { colours: [ 0xa29a8a, 0x928e84, 0xaaa08c ], crust: 0x8a6c72, rough: 0.7 } as const;
export const ROCK: FloorPalette = { main: [ 0x5c5646, 0x544f3e, 0x605849 ], tip: [ 0x86686e, 0x7a626c, 0x8e6c72 ], rough: 0.9 };
