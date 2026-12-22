// The bamboo's colours that the ambient light's probes see as well as the eye.
//
// The material draws them (Materials.ts) and the groves scatter them (Medium.ts), so that what the
// groves send to the probes stays the bamboo the eye sees. The probes are baked in the world's
// workers, so an edit here generates the island again; the colours the drawing alone reads are
// Materials.ts's, which an open page takes without a reload.

/** The culms' colours (linear albedo): new green, the age's end, the brown mottle of old culms. The
 * green is a warm olive (red about three quarters of green, blue about a quarter as the leaves', a
 * linear luminance about 0.08); an old culm keeps that lightness and turns yellower and duller (red
 * about nine tenths of green), the mottle a dull light brown of the same lightness, so age and mottle
 * change the hue, not the lightness. The groves' mean is about 0.08, under the leaves' 0.12 and the
 * grove floor's 0.1. A culm is kept no darker than the grove floor: one darker than the floor beside
 * it reads near black and blue-grey in shade, the sky's blue specular outweighing its olive diffuse. */
export const CULM = { green: [ 0.068, 0.092, 0.024 ], old: [ 0.08, 0.088, 0.028 ], mottle: [ 0.098, 0.082, 0.026 ] } as const;
/** The culms' mottle: its cover of an old culm's foot (it grows with the culm's age from none on a
 * new one), and the share of that cover left at the culm's top. */
export const MOTTLE = { cover: 0.3, top: 0.25 } as const;
/** The crowns' mean albedo (linear): red about 0.6 of green, below the meadow blades' 0.7, so the
 * crowns stay a little cooler than the meadow in every light, and blue about a quarter of it,
 * which keeps their hue on a cool green under the sun. The leaves' band is laid about it
 * (Materials.ts LEAF_BAND). */
export const LEAF_MEAN = [ 0.081, 0.137, 0.034 ] as const;
